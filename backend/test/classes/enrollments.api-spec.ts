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
  createEnrollment,
  createTeachingAssignment,
  createUser,
} from '../helpers/factories.js';

const PASSWORD = 'factory-password-1';
const codeOf = ({ body }: { body: { error: { code: string } } }) => body.error.code;

describe('enrollments (US-1.4 roster page, US-1.5)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: SignedIn;
  let adminId: string;
  let passwordHash: string;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    admin = await loginAs(app, 'admin@lms.test');
    adminId = admin.user.id;
    passwordHash = await hashPassword(PASSWORD);
  });
  afterAll(() => app.close());

  async function scenario() {
    const responsible = await createUser(prisma, {
      roles: ['LECTURER'],
      passwordHash,
      grantedBy: adminId,
    });
    const supporting = await createUser(prisma, {
      roles: ['LECTURER'],
      passwordHash,
      grantedBy: adminId,
    });
    const classroom = await createClass(prisma, {
      status: 'active',
      responsibleLecturerId: responsible.id,
      createdBy: adminId,
    });
    await createTeachingAssignment(prisma, {
      classId: classroom.id,
      lecturerId: supporting.id,
      assignedBy: adminId,
    });
    const prefix = 'E' + randomBytes(3).toString('hex');
    const students = [];
    for (const suffix of ['1', '2']) {
      const student = await createUser(prisma, {
        roles: ['STUDENT'],
        studentCode: prefix + suffix,
        passwordHash,
        grantedBy: adminId,
      });
      const enrollment = await prisma.transaction((tx) =>
        createEnrollment(tx, { classId: classroom.id, studentId: student.id, approvedBy: adminId }),
      );
      students.push({ student, enrollment });
    }
    return { classroom, responsible, supporting, prefix, students };
  }

  it('lists the enrollments of a class with filters and pages', async () => {
    const { classroom, prefix, students } = await scenario();
    const listed = await admin.get(`/api/classes/${classroom.id}/enrollments`).expect(200);
    expect(listed.body.data).toHaveLength(2);
    expect(listed.body.data[0]).toMatchObject({
      id: students[0].enrollment.id,
      classId: classroom.id,
      student: {
        studentCode: `${prefix}1`,
        fullName: 'Test user',
        email: students[0].student.email,
      },
      status: 'active',
      endedAt: null,
    });
    expect(listed.body.data[0].statusSince).toEqual(expect.any(String));
    expect(listed.body.meta).toMatchObject({ total: 2, page: 1 });

    const searched = await admin
      .get(`/api/classes/${classroom.id}/enrollments?search=${prefix}2`)
      .expect(200);
    expect(searched.body.data.map((row: { id: string }) => row.id)).toEqual([
      students[1].enrollment.id,
    ]);
    const paged = await admin
      .get(`/api/classes/${classroom.id}/enrollments?limit=1&page=2`)
      .expect(200);
    expect(paged.body.data).toHaveLength(1);
    const suspendedOnly = await admin
      .get(`/api/classes/${classroom.id}/enrollments?status=suspended`)
      .expect(200);
    expect(suspendedOnly.body.data).toEqual([]);
  });

  it('suspends, reactivates and withdraws with a reason and keeps the history (T-1.5-1, T-1.5-3)', async () => {
    const { classroom, students } = await scenario();
    const { student, enrollment } = students[0];
    const studentIn = await loginAs(app, student.email, PASSWORD);
    const change = (status: string, reason = 'Reason for the change') =>
      admin.post(`/api/enrollments/${enrollment.id}/status`, { status, reason });

    const suspended = await change('suspended', 'Unpaid fees').expect(200);
    expect(suspended.body.data).toMatchObject({ status: 'suspended', endedAt: null });
    expect(suspended.body.data.history).toHaveLength(2);
    expect(suspended.body.data.history[0]).toMatchObject({
      status: 'suspended',
      changedBy: { id: adminId, fullName: 'Admin One' },
      reason: 'Unpaid fees',
    });
    expect((await studentIn.get('/api/me/classes')).body.data).toEqual([]);
    await studentIn.get(`/api/classes/${classroom.id}`).expect(403);

    await change('active').expect(200);
    expect((await studentIn.get('/api/me/classes')).body.data).toEqual([
      expect.objectContaining({ id: classroom.id }),
    ]);

    const withdrawn = await change('withdrawn').expect(200);
    expect(withdrawn.body.data.endedAt).not.toBeNull();
    const detail = await admin.get(`/api/enrollments/${enrollment.id}`).expect(200);
    expect(detail.body.data.history.map((row: { status: string }) => row.status)).toEqual([
      'withdrawn',
      'active',
      'suspended',
      'active',
    ]);
  });

  it('refuses an empty reason, an unchanged status and a person who teaches the class (T-1.5-2)', async () => {
    const { classroom, students } = await scenario();
    const { enrollment } = students[0];
    const empty = await admin
      .post(`/api/enrollments/${enrollment.id}/status`, { status: 'suspended', reason: '   ' })
      .expect(400);
    expect(codeOf(empty)).toBe('validation_failed');
    const unchanged = await admin
      .post(`/api/enrollments/${enrollment.id}/status`, { status: 'active', reason: 'Again' })
      .expect(409);
    expect(codeOf(unchanged)).toBe('enrollment_status_unchanged');

    const both = await createUser(prisma, { roles: ['LECTURER', 'STUDENT'], grantedBy: adminId });
    const withdrawn = await prisma.transaction((tx) =>
      createEnrollment(tx, { classId: classroom.id, studentId: both.id, approvedBy: adminId }),
    );
    await admin
      .post(`/api/enrollments/${withdrawn.id}/status`, { status: 'withdrawn', reason: 'Left' })
      .expect(200);
    await admin
      .post(`/api/classes/${classroom.id}/teaching-assignments`, {
        lecturerId: both.id,
        teachingRole: 'supporting',
      })
      .expect(201);
    const teaches = await admin
      .post(`/api/enrollments/${withdrawn.id}/status`, { status: 'active', reason: 'Back' })
      .expect(409);
    expect(codeOf(teaches)).toBe('membership_exclusive');
  });

  it('lets only roster managers read and change enrollments', async () => {
    const { classroom, responsible, supporting, students } = await scenario();
    const { student, enrollment } = students[0];
    const responsibleIn = await loginAs(app, responsible.email, PASSWORD);
    const supportingIn = await loginAs(app, supporting.email, PASSWORD);
    const studentIn = await loginAs(app, student.email, PASSWORD);
    const body = { status: 'suspended', reason: 'Lecturer decision' };

    for (const user of [responsibleIn, supportingIn, studentIn]) {
      expect(codeOf(await user.get(`/api/classes/${classroom.id}/enrollments`).expect(403))).toBe(
        'not_allowed',
      );
      await user.get(`/api/enrollments/${enrollment.id}`).expect(403);
      await user.post(`/api/enrollments/${enrollment.id}/status`, body).expect(403);
    }
    await responsibleIn.get(`/api/enrollments/${randomUUID()}`).expect(403);
    await admin.get(`/api/enrollments/${randomUUID()}`).expect(404);
    await admin.post(`/api/enrollments/${randomUUID()}/status`, body).expect(404);
    await request(app.getHttpServer()).get(`/api/enrollments/${enrollment.id}`).expect(401);

    await admin
      .put(`/api/classes/${classroom.id}/roster-delegation`, { allowed: true })
      .expect(200);
    await responsibleIn.get(`/api/enrollments/${enrollment.id}`).expect(200);
    const changed = await responsibleIn
      .post(`/api/enrollments/${enrollment.id}/status`, body)
      .expect(200);
    expect(changed.body.data.history[0].changedBy.id).toBe(responsible.id);
  });

  it('changes any status to any other and sets endedAt only for withdrawn and completed', async () => {
    const { classroom, students } = await scenario();
    const { student, enrollment } = students[0];
    const studentIn = await loginAs(app, student.email, PASSWORD);
    const change = (status: string) =>
      admin.post(`/api/enrollments/${enrollment.id}/status`, { status, reason: 'Change' });

    const completed = await change('completed').expect(200);
    expect(completed.body.data.endedAt).not.toBeNull();
    expect((await studentIn.get('/api/me/classes')).body.data).toEqual([]);
    const suspended = await change('suspended').expect(200);
    expect(suspended.body.data.endedAt).toBeNull();
    await change('withdrawn').expect(200);
    const back = await change('active').expect(200);
    expect(back.body.data.endedAt).toBeNull();
    expect((await studentIn.get('/api/me/classes')).body.data).toEqual([
      expect.objectContaining({ id: classroom.id }),
    ]);

    const unknown = await admin
      .post(`/api/enrollments/${enrollment.id}/status`, { status: 'paused', reason: 'x' })
      .expect(400);
    expect(codeOf(unknown)).toBe('validation_failed');
    expect((await admin.get(`/api/enrollments/${enrollment.id}`)).body.data.status).toBe('active');
  });

  it('lets the Admin change a status in a closed class', async () => {
    const { classroom, students } = await scenario();
    await admin.post(`/api/classes/${classroom.id}/close`).expect(200);
    await admin
      .post(`/api/enrollments/${students[0].enrollment.id}/status`, {
        status: 'completed',
        reason: 'Course finished',
      })
      .expect(200);
  });
});
