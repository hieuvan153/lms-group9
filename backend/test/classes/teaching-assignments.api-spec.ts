import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { hashPassword } from '../../src/auth/password.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { createClass, createEnrollment, createUser } from '../helpers/factories.js';

const PASSWORD = 'factory-password-1';
const codeOf = ({ body }: { body: { error: { code: string } } }) => body.error.code;

describe('teaching assignments and roster delegation (US-1.3, US-1.5)', () => {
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

  const lecturer = () =>
    createUser(prisma, { roles: ['LECTURER'], passwordHash, grantedBy: adminId });
  const assign = (classId: string, lecturerId: string, teachingRole: string) =>
    admin.post(`/api/classes/${classId}/teaching-assignments`, { lecturerId, teachingRole });

  it('assigns supporting and responsible lecturers and refuses the invalid cases (T-1.3-1)', async () => {
    const draft = await createClass(prisma, { createdBy: adminId });
    const [supporting, responsible, second] = [
      await lecturer(),
      await lecturer(),
      await lecturer(),
    ];

    const one = await assign(draft.id, supporting.id, 'supporting').expect(201);
    expect(one.body.data).toMatchObject({
      lecturer: { id: supporting.id, fullName: 'Test user', email: supporting.email },
      teachingRole: 'supporting',
      canManageRoster: false,
      assignedBy: { id: adminId, fullName: 'Admin One' },
      validTo: null,
      endReason: null,
    });
    expect(one.body.data.validFrom).toEqual(expect.any(String));
    await assign(draft.id, responsible.id, 'responsible').expect(201);

    expect(codeOf(await assign(draft.id, second.id, 'responsible').expect(409))).toBe(
      'uq_teaching_assignments_responsible',
    );
    expect(codeOf(await assign(draft.id, supporting.id, 'supporting').expect(409))).toBe(
      'uq_teaching_assignments_current',
    );
    const student = await createUser(prisma, { roles: ['STUDENT'], grantedBy: adminId });
    expect(codeOf(await assign(draft.id, student.id, 'supporting').expect(409))).toBe(
      'lecturer_role_required',
    );
    expect(codeOf(await assign(draft.id, randomUUID(), 'supporting').expect(400))).toBe(
      'validation_failed',
    );
    await assign(randomUUID(), supporting.id, 'supporting').expect(404);

    const listed = await admin.get(`/api/classes/${draft.id}/teaching-assignments`).expect(200);
    expect(listed.body.data).toHaveLength(2);
  });

  it('refuses to assign a lecturer who is enrolled as a student in the class (T-1.3-3)', async () => {
    const active = await createClass(prisma, { status: 'active', createdBy: adminId });
    const both = await createUser(prisma, {
      roles: ['LECTURER', 'STUDENT'],
      passwordHash,
      grantedBy: adminId,
    });
    await prisma.transaction((tx) =>
      createEnrollment(tx, { classId: active.id, studentId: both.id, approvedBy: adminId }),
    );
    expect(codeOf(await assign(active.id, both.id, 'supporting').expect(409))).toBe(
      'membership_exclusive',
    );
  });

  it('replaces the responsible lecturer in one step and keeps the history (T-1.3-2)', async () => {
    const [oldResponsible, supporting] = [await lecturer(), await lecturer()];
    const active = await createClass(prisma, {
      status: 'active',
      responsibleLecturerId: oldResponsible.id,
      createdBy: adminId,
    });
    await assign(active.id, supporting.id, 'supporting').expect(201);

    const replaced = await admin
      .put(`/api/classes/${active.id}/responsible-lecturer`, { lecturerId: supporting.id })
      .expect(200);
    expect(replaced.body.data).toMatchObject({
      lecturer: { id: supporting.id },
      teachingRole: 'responsible',
      validTo: null,
    });

    const history = (await admin.get(`/api/classes/${active.id}/teaching-assignments`).expect(200))
      .body.data as { teachingRole: string; validTo: string | null; lecturer: { id: string } }[];
    expect(history).toHaveLength(3);
    expect(history[0]).toMatchObject({ teachingRole: 'responsible', validTo: null });
    expect(history.filter((row) => row.validTo === null)).toHaveLength(1);
    expect((await admin.get(`/api/classes/${active.id}`)).body.data).toMatchObject({
      status: 'active',
      responsibleLecturer: { id: supporting.id },
    });

    const again = await admin
      .put(`/api/classes/${active.id}/responsible-lecturer`, { lecturerId: supporting.id })
      .expect(409);
    expect(codeOf(again)).toBe('already_responsible');
  });

  it('ends a supporting assignment but not the responsible one of an active class', async () => {
    const [responsible, supporting] = [await lecturer(), await lecturer()];
    const active = await createClass(prisma, {
      status: 'active',
      responsibleLecturerId: responsible.id,
      createdBy: adminId,
    });
    const assigned = await assign(active.id, supporting.id, 'supporting').expect(201);
    const id = assigned.body.data.id as string;

    const ended = await admin
      .post(`/api/teaching-assignments/${id}/end`, { reason: 'Semester plan changed' })
      .expect(200);
    expect(ended.body.data).toMatchObject({ endReason: 'Semester plan changed' });
    expect(ended.body.data.validTo).not.toBeNull();
    expect(codeOf(await admin.post(`/api/teaching-assignments/${id}/end`).expect(409))).toBe(
      'teaching_assignments_period',
    );

    const current = (await admin.get(`/api/classes/${active.id}/teaching-assignments`)).body
      .data as { id: string; teachingRole: string; validTo: string | null }[];
    const responsibleRow = current.find(
      (row) => row.teachingRole === 'responsible' && row.validTo === null,
    )!;
    const refused = await admin
      .post(`/api/teaching-assignments/${responsibleRow.id}/end`)
      .expect(409);
    expect(codeOf(refused)).toBe('classes_active_has_responsible');
    await admin.post(`/api/teaching-assignments/${randomUUID()}/end`).expect(404);
  });

  it('grants and removes roster delegation for the responsible lecturer', async () => {
    const responsible = await lecturer();
    const active = await createClass(prisma, {
      status: 'active',
      responsibleLecturerId: responsible.id,
      createdBy: adminId,
    });
    const signedIn = await loginAs(app, responsible.email, PASSWORD);
    await signedIn.get(`/api/classes/${active.id}/enrollments`).expect(403);

    const granted = await admin
      .put(`/api/classes/${active.id}/roster-delegation`, { allowed: true })
      .expect(200);
    expect(granted.body.data).toMatchObject({ rosterDelegated: true });
    await signedIn.get(`/api/classes/${active.id}/enrollments`).expect(200);
    expect((await signedIn.get(`/api/classes/${active.id}`)).body.data.canManageRoster).toBe(true);

    await admin.put(`/api/classes/${active.id}/roster-delegation`, { allowed: false }).expect(200);
    await signedIn.get(`/api/classes/${active.id}/enrollments`).expect(403);

    const draft = await createClass(prisma, { createdBy: adminId });
    const none = await admin
      .put(`/api/classes/${draft.id}/roster-delegation`, { allowed: true })
      .expect(409);
    expect(codeOf(none)).toBe('no_responsible_lecturer');
  });

  it('refuses the assignment routes to lecturers', async () => {
    const l1 = await loginAs(app, 'l1@lms.test');
    const active = await createClass(prisma, { status: 'active', createdBy: adminId });
    await l1.get(`/api/classes/${active.id}/teaching-assignments`).expect(403);
    await l1
      .post(`/api/classes/${active.id}/teaching-assignments`, {
        lecturerId: l1.user.id,
        teachingRole: 'supporting',
      })
      .expect(403);
    await l1.put(`/api/classes/${active.id}/roster-delegation`, { allowed: true }).expect(403);
    await l1.post(`/api/teaching-assignments/${randomUUID()}/end`).expect(403);
  });

  it('assigns a lecturer whose enrollment in the class was withdrawn', async () => {
    const active = await createClass(prisma, { status: 'active', createdBy: adminId });
    const both = await createUser(prisma, { roles: ['LECTURER', 'STUDENT'], grantedBy: adminId });
    const enrollment = await prisma.transaction((tx) =>
      createEnrollment(tx, { classId: active.id, studentId: both.id, approvedBy: adminId }),
    );
    await admin
      .post(`/api/enrollments/${enrollment.id}/status`, { status: 'withdrawn', reason: 'Left' })
      .expect(200);
    await assign(active.id, both.id, 'supporting').expect(201);
  });

  it('replaces on a class without responsible, ends the responsible of a draft class, and ends access', async () => {
    const draft = await createClass(prisma, { createdBy: adminId });
    const [first, supporting] = [await lecturer(), await lecturer()];
    const replaced = await admin
      .put(`/api/classes/${draft.id}/responsible-lecturer`, { lecturerId: first.id })
      .expect(200);
    await admin.post(`/api/teaching-assignments/${replaced.body.data.id}/end`).expect(200);

    const active = await createClass(prisma, { status: 'active', createdBy: adminId });
    const assigned = await assign(active.id, supporting.id, 'supporting').expect(201);
    const signedIn = await loginAs(app, supporting.email, PASSWORD);
    await signedIn.get(`/api/classes/${active.id}`).expect(200);
    await admin.post(`/api/teaching-assignments/${assigned.body.data.id}/end`).expect(200);
    await signedIn.get(`/api/classes/${active.id}`).expect(403);

    const rows = (await admin.get(`/api/classes/${active.id}/teaching-assignments`)).body.data as {
      teachingRole: string;
      validTo: string | null;
    }[];
    const responsibleRow = rows.find((row) => row.teachingRole === 'responsible')!;
    expect(responsibleRow.validTo).toBeNull();
    expect(rows[0].validTo).toBeNull();
    expect(rows[rows.length - 1].validTo).not.toBeNull();
  });

  it('records delegation as an ended and a new row, and does not pass it to a new responsible', async () => {
    const [responsible, next] = [await lecturer(), await lecturer()];
    const active = await createClass(prisma, {
      status: 'active',
      responsibleLecturerId: responsible.id,
      createdBy: adminId,
    });
    await admin.put(`/api/classes/${active.id}/roster-delegation`, { allowed: true }).expect(200);
    const rows = await prisma.teaching_assignments.findMany({
      where: { class_id: active.id, lecturer_id: responsible.id },
      orderBy: { valid_from: 'asc' },
    });
    expect(
      rows.map((row) => [row.can_manage_roster, row.valid_to === null, row.end_reason]),
    ).toEqual([
      [false, false, 'Roster delegation granted'],
      [true, true, null],
    ]);
    await admin.put(`/api/classes/${active.id}/roster-delegation`, { allowed: true }).expect(200);
    expect(await prisma.teaching_assignments.count({ where: { class_id: active.id } })).toBe(2);
    expect((await admin.get(`/api/classes/${active.id}`)).body.data.status).toBe('active');

    await admin
      .put(`/api/classes/${active.id}/responsible-lecturer`, { lecturerId: next.id })
      .expect(200);
    const nextIn = await loginAs(app, next.email, PASSWORD);
    expect((await nextIn.get(`/api/classes/${active.id}`)).body.data).toMatchObject({
      canManageRoster: false,
      rosterDelegated: false,
    });
  });
});
