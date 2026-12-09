import { randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { hashPassword } from '../../src/auth/password.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import {
  createClass,
  createCourse,
  createEnrollment,
  createTeachingAssignment,
  createTerm,
  createUser,
} from '../helpers/factories.js';

const PASSWORD = 'factory-password-1';
const unique = (prefix: string) => prefix + randomBytes(3).toString('hex');
const codeOf = ({ body }: { body: { error: { code: string } } }) => body.error.code;

describe('classes (US-1.2)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: SignedIn;
  let adminId: string;
  let passwordHash: string;
  let classA: string;
  let classB: string;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    admin = await loginAs(app, 'admin@lms.test');
    adminId = admin.user.id;
    passwordHash = await hashPassword(PASSWORD);
    const seedClasses = await prisma.classes.findMany({
      where: { class_code: { in: ['SE101-A', 'SE101-B'] } },
      select: { id: true, class_code: true },
    });
    classA = seedClasses.find((row) => row.class_code === 'SE101-A')!.id;
    classB = seedClasses.find((row) => row.class_code === 'SE101-B')!.id;
  });
  afterAll(() => app.close());

  const factoryUser = (roles: ('LECTURER' | 'STUDENT')[]) =>
    createUser(prisma, { roles, passwordHash, grantedBy: adminId });

  describe('administration', () => {
    it('creates a draft class and refuses a duplicate code in the same term (T-1.2-1, T-1.2-5)', async () => {
      const course = await createCourse(prisma);
      const term = await createTerm(prisma);
      const otherTerm = await createTerm(prisma);
      const classCode = unique('SE-');

      const created = await admin
        .post('/api/classes', { courseId: course.id, termId: term.id, classCode })
        .expect(201);
      expect(created.body.data).toMatchObject({
        classCode,
        status: 'draft',
        course: { id: course.id, code: course.code },
        term: { id: term.id },
        myRole: null,
        readOnly: false,
        responsibleLecturer: null,
        rosterDelegated: false,
      });

      const duplicate = await admin
        .post('/api/classes', { courseId: course.id, termId: term.id, classCode })
        .expect(409);
      expect(codeOf(duplicate)).toBe('uq_classes_term_code');
      await admin
        .post('/api/classes', { courseId: course.id, termId: otherTerm.id, classCode })
        .expect(201);
    });

    it('refuses an unknown course or term and an archived course', async () => {
      const course = await createCourse(prisma);
      const term = await createTerm(prisma);
      for (const body of [
        { courseId: randomUUID(), termId: term.id, classCode: unique('X') },
        { courseId: course.id, termId: randomUUID(), classCode: unique('X') },
      ]) {
        expect(codeOf(await admin.post('/api/classes', body).expect(400))).toBe(
          'validation_failed',
        );
      }
      await admin.post(`/api/courses/${course.id}/archive`).expect(200);
      const archived = await admin
        .post('/api/classes', { courseId: course.id, termId: term.id, classCode: unique('X') })
        .expect(409);
      expect(codeOf(archived)).toBe('course_archived');
    });

    it('activates a draft class only with a responsible lecturer, then closes it (T-1.2-2)', async () => {
      const draft = await createClass(prisma, { createdBy: adminId });
      const refused = await admin.post(`/api/classes/${draft.id}/activate`).expect(409);
      expect(codeOf(refused)).toBe('classes_active_has_responsible');

      const lecturer = await factoryUser(['LECTURER']);
      await createTeachingAssignment(prisma, {
        classId: draft.id,
        lecturerId: lecturer.id,
        assignedBy: adminId,
        role: 'responsible',
      });
      const active = await admin.post(`/api/classes/${draft.id}/activate`).expect(200);
      expect(active.body.data).toMatchObject({
        status: 'active',
        responsibleLecturer: { id: lecturer.id },
      });
      const twice = await admin.post(`/api/classes/${draft.id}/activate`).expect(409);
      expect(codeOf(twice)).toBe('class_status_transition');

      const closed = await admin.post(`/api/classes/${draft.id}/close`).expect(200);
      expect(closed.body.data).toMatchObject({ status: 'closed', readOnly: true });
      const closeAgain = await admin.post(`/api/classes/${draft.id}/close`).expect(409);
      expect(codeOf(closeAgain)).toBe('class_status_transition');
      await admin.post(`/api/classes/${randomUUID()}/close`).expect(404);
    });

    it('lists classes for the Admin with the responsible lecturer', async () => {
      const lecturer = await factoryUser(['LECTURER']);
      const active = await createClass(prisma, {
        status: 'active',
        responsibleLecturerId: lecturer.id,
        createdBy: adminId,
      });
      const listed = await admin.get(`/api/classes?search=${active.class_code}`).expect(200);
      expect(listed.body.data).toEqual([
        expect.objectContaining({
          id: active.id,
          status: 'active',
          myRole: null,
          responsibleLecturer: { id: lecturer.id, fullName: 'Test user' },
        }),
      ]);
      expect(listed.body.meta).toMatchObject({ total: 1, page: 1 });
    });

    it('refuses the administration routes to lecturers and students', async () => {
      const lecturer = await loginAs(app, 'l1@lms.test');
      const student = await loginAs(app, 's1@lms.test');
      for (const user of [lecturer, student]) {
        expect(codeOf(await user.get('/api/classes').expect(403))).toBe('not_allowed');
        await user.post('/api/classes', {}).expect(403);
        await user.post(`/api/classes/${classB}/activate`).expect(403);
        await user.post(`/api/classes/${classA}/close`).expect(403);
      }
      await request(app.getHttpServer()).get('/api/classes').expect(401);
    });
  });

  describe('my classes and the class page (T-1.2-3, T-7.3-2, T-7.3-3, T-7.3-5)', () => {
    it('lists the own classes with the role in each', async () => {
      const s1 = await loginAs(app, 's1@lms.test');
      const mine = await s1.get('/api/me/classes').expect(200);
      expect(mine.body.data).toEqual([
        expect.objectContaining({ id: classA, classCode: 'SE101-A', myRole: 'student' }),
      ]);

      const l1 = await loginAs(app, 'l1@lms.test');
      const l2 = await loginAs(app, 'l2@lms.test');
      expect((await l1.get('/api/me/classes')).body.data).toContainEqual(
        expect.objectContaining({ id: classA, myRole: 'responsible' }),
      );
      expect((await l2.get('/api/me/classes')).body.data).toContainEqual(
        expect.objectContaining({ id: classA, myRole: 'supporting' }),
      );
      for (const email of ['s3@lms.test', 'l3@lms.test', 'admin@lms.test']) {
        const user = await loginAs(app, email);
        expect((await user.get('/api/me/classes').expect(200)).body.data).toEqual([]);
      }
    });

    it('opens a class to its members and refuses everyone else with the same answer', async () => {
      const s1 = await loginAs(app, 's1@lms.test');
      const page = await s1.get(`/api/classes/${classA}`).expect(200);
      expect(page.body.data).toMatchObject({
        id: classA,
        myRole: 'student',
        canManageRoster: false,
        responsibleLecturer: { fullName: 'Lecturer One' },
      });

      const l1 = await loginAs(app, 'l1@lms.test');
      expect((await l1.get(`/api/classes/${classA}`).expect(200)).body.data.myRole).toBe(
        'responsible',
      );

      const s3 = await loginAs(app, 's3@lms.test');
      const notMember = await s3.get(`/api/classes/${classA}`).expect(403);
      const unknown = await s3.get(`/api/classes/${randomUUID()}`).expect(403);
      const malformed = await s3.get('/api/classes/not-a-uuid').expect(403);
      expect(notMember.body).toEqual(unknown.body);
      expect(malformed.body).toEqual(unknown.body);
      expect(codeOf(notMember)).toBe('not_allowed');

      const l2 = await loginAs(app, 'l2@lms.test');
      await l2.get(`/api/classes/${classB}`).expect(403);

      await admin.get(`/api/classes/${classA}`).expect(200);
      await admin.get(`/api/classes/${randomUUID()}`).expect(404);
      await request(app.getHttpServer()).get(`/api/classes/${classA}`).expect(401);
    });

    it('reports the teaching assignment for an Admin who teaches the class', async () => {
      const lecturerAdmin = await createUser(prisma, {
        roles: ['ADMIN', 'LECTURER'],
        passwordHash,
        grantedBy: adminId,
      });
      const klass = await createClass(prisma, {
        status: 'active',
        responsibleLecturerId: lecturerAdmin.id,
        createdBy: adminId,
      });
      const member = await loginAs(app, lecturerAdmin.email, PASSWORD);

      expect((await member.get(`/api/classes/${klass.id}`).expect(200)).body.data.myRole).toBe(
        'responsible',
      );
      expect((await admin.get(`/api/classes/${klass.id}`).expect(200)).body.data.myRole).toBeNull();
    });

    it('hides a draft class from its lecturer and shows a closed class read-only', async () => {
      const lecturer = await factoryUser(['LECTURER']);
      const student = await factoryUser(['STUDENT']);
      const draft = await createClass(prisma, { createdBy: adminId });
      await createTeachingAssignment(prisma, {
        classId: draft.id,
        lecturerId: lecturer.id,
        assignedBy: adminId,
        role: 'responsible',
      });
      const lecturerIn = await loginAs(app, lecturer.email, PASSWORD);
      expect((await lecturerIn.get('/api/me/classes')).body.data).toEqual([]);
      await lecturerIn.get(`/api/classes/${draft.id}`).expect(403);

      await admin.post(`/api/classes/${draft.id}/activate`).expect(200);
      await prisma.transaction((tx) =>
        createEnrollment(tx, { classId: draft.id, studentId: student.id, approvedBy: adminId }),
      );
      await admin.post(`/api/classes/${draft.id}/close`).expect(200);

      const studentIn = await loginAs(app, student.email, PASSWORD);
      expect((await studentIn.get('/api/me/classes')).body.data).toEqual([
        expect.objectContaining({ id: draft.id, status: 'closed', readOnly: true }),
      ]);
      expect((await studentIn.get(`/api/classes/${draft.id}`).expect(200)).body.data.readOnly).toBe(
        true,
      );
    });
  });

  it('keeps a class draft when activation is refused and filters the Admin list', async () => {
    const term = await createTerm(prisma);
    const draft = await createClass(prisma, { termId: term.id, createdBy: adminId });
    await admin.post(`/api/classes/${draft.id}/activate`).expect(409);
    expect((await admin.get(`/api/classes/${draft.id}`)).body.data.status).toBe('draft');
    const closeDraft = await admin.post(`/api/classes/${draft.id}/close`).expect(409);
    expect(codeOf(closeDraft)).toBe('class_status_transition');

    const active = await createClass(prisma, {
      termId: term.id,
      status: 'active',
      createdBy: adminId,
    });
    const byTerm = await admin.get(`/api/classes?termId=${term.id}`).expect(200);
    expect(byTerm.body.data.map((row: { id: string }) => row.id).sort()).toEqual(
      [draft.id, active.id].sort(),
    );
    const activeOnly = await admin.get(`/api/classes?termId=${term.id}&status=active`).expect(200);
    expect(activeOnly.body.data.map((row: { id: string }) => row.id)).toEqual([active.id]);
  });

  it('lists only active enrollments and current assignments, for each role the user holds', async () => {
    const both = await factoryUser(['LECTURER', 'STUDENT']);
    const [taught, studied, ended, suspended, withdrawn, completed] = await Promise.all(
      Array.from({ length: 6 }, () =>
        createClass(prisma, { status: 'active', createdBy: adminId }),
      ),
    );
    await createTeachingAssignment(prisma, {
      classId: taught.id,
      lecturerId: both.id,
      assignedBy: adminId,
    });
    const endedRow = await createTeachingAssignment(prisma, {
      classId: ended.id,
      lecturerId: both.id,
      assignedBy: adminId,
    });
    await admin.post(`/api/teaching-assignments/${endedRow.id}/end`).expect(200);
    for (const classroom of [studied, suspended, withdrawn, completed]) {
      await prisma.transaction((tx) =>
        createEnrollment(tx, { classId: classroom.id, studentId: both.id, approvedBy: adminId }),
      );
    }
    for (const [classroom, status] of [
      [suspended, 'suspended'],
      [withdrawn, 'withdrawn'],
      [completed, 'completed'],
    ] as const) {
      const enrollment = await prisma.enrollments.findFirstOrThrow({
        where: { class_id: classroom.id, student_id: both.id },
      });
      await admin
        .post(`/api/enrollments/${enrollment.id}/status`, { status, reason: 'Test' })
        .expect(200);
    }

    const signedIn = await loginAs(app, both.email, PASSWORD);
    const mine = (await signedIn.get('/api/me/classes').expect(200)).body.data as {
      id: string;
      myRole: string;
    }[];
    expect(mine.map(({ id, myRole }) => [id, myRole]).sort()).toEqual(
      [
        [taught.id, 'supporting'],
        [studied.id, 'student'],
      ].sort(),
    );
  });

  it('refuses the class page to a lecturer whose Lecturer role was revoked', async () => {
    const lecturer = await factoryUser(['LECTURER']);
    const active = await createClass(prisma, {
      status: 'active',
      responsibleLecturerId: lecturer.id,
      createdBy: adminId,
    });
    const signedIn = await loginAs(app, lecturer.email, PASSWORD);
    await signedIn.get(`/api/classes/${active.id}`).expect(200);
    await admin.delete(`/api/users/${lecturer.id}/roles/LECTURER`).expect(204);
    await signedIn.get(`/api/classes/${active.id}`).expect(403);
    expect((await signedIn.get('/api/me/classes')).body.data).toEqual([]);
  });
});
