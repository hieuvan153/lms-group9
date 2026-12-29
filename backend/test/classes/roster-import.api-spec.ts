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
import { buildRoster } from './roster-fixtures.js';

const PASSWORD = 'factory-password-1';
const studentCode = () => 'R' + randomBytes(4).toString('hex');
const email = () => `${randomBytes(4).toString('hex')}@example.test`;
const codeOf = ({ body }: { body: { error: { code: string } } }) => body.error.code;

describe('roster import (US-1.4)', () => {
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

  const upload = (user: SignedIn, classId: string, buffer: Buffer, name = 'roster.xlsx') =>
    user.agent
      .post(`/api/classes/${classId}/roster`)
      .set('X-CSRF-Token', user.csrfToken)
      .attach('file', buffer, name);

  /** An active class shaped like seed class A: a responsible and a supporting lecturer. */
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
    return { classroom, responsible, supporting };
  }

  it('imports valid rows and reports every other row with its reason (T-1.4-1 to T-1.4-4, T-1.4-7, T-1.4-8)', async () => {
    const { classroom, responsible } = await scenario();
    const enrolledCode = studentCode();
    const enrolled = await createUser(prisma, {
      roles: ['STUDENT'],
      studentCode: enrolledCode,
      grantedBy: adminId,
    });
    await prisma.transaction((tx) =>
      createEnrollment(tx, { classId: classroom.id, studentId: enrolled.id, approvedBy: adminId }),
    );
    const existingCode = studentCode();
    const existing = await createUser(prisma, {
      roles: ['STUDENT'],
      studentCode: existingCode,
      grantedBy: adminId,
    });
    const newCode = studentCode();
    const newEmail = email();

    const roster = await buildRoster([
      [newCode, 'New Student', newEmail], // row 2: created and enrolled
      [existingCode, 'Ignored', existing.email], // row 3: enrolled
      [enrolledCode, 'Student', enrolled.email], // row 4: skipped
      [studentCode(), 'No Email', ''], // row 5: missing_email
      [studentCode(), 'Lecturer', responsible.email], // row 6: teaches_class
      [studentCode(), 'Bad', 'not-an-email'], // row 7: invalid_email
      [studentCode(), 'Other', existing.email], // row 8: email_belongs_to_other_student
      [existingCode, 'Mismatch', email()], // row 9: email_mismatch
    ]);
    const response = await upload(admin, classroom.id, roster).expect(200);
    expect(response.body.data).toMatchObject({
      totalRows: 8,
      enrolled: 2,
      created: 1,
      skipped: 1,
      rejected: 5,
    });
    expect(
      (response.body.data.details as { row: number; outcome: string; reason: string }[]).map(
        ({ row, outcome, reason }) => [row, outcome, reason],
      ),
    ).toEqual([
      [4, 'skipped', 'already_enrolled'],
      [5, 'rejected', 'missing_email'],
      [6, 'rejected', 'teaches_class'],
      [7, 'rejected', 'invalid_email'],
      [8, 'rejected', 'email_belongs_to_other_student'],
      [9, 'rejected', 'email_mismatch'],
    ]);
    expect(response.body.data.details[0].message).toMatch(/^Row 4: /);

    const created = await prisma.users.findUniqueOrThrow({
      where: { email: newEmail },
      include: { student_profiles: true, user_roles_user_roles_user_idTousers: true },
    });
    expect(created.password_hash).toBeNull();
    expect(created.student_profiles?.student_code).toBe(newCode);
    expect(created.user_roles_user_roles_user_idTousers.map((row) => row.role_code)).toEqual([
      'STUDENT',
    ]);
    const students = await prisma.enrollments.findMany({
      where: { class_id: classroom.id, status: 'active' },
      select: { student_id: true },
    });
    expect(students.map((row) => row.student_id).sort()).toEqual(
      [enrolled.id, existing.id, created.id].sort(),
    );
    // The lecturer row was rolled back: no student profile was added to the lecturer.
    expect(
      await prisma.student_profiles.findUnique({ where: { user_id: responsible.id } }),
    ).toBeNull();
  });

  it('lets only the Admin and a delegated responsible lecturer import (T-1.4-5, T-1.4-6)', async () => {
    const { classroom, responsible, supporting } = await scenario();
    const roster = () => buildRoster([[studentCode(), 'Delegated', email()]]);

    const lecturerIn = await loginAs(app, responsible.email, PASSWORD);
    expect(codeOf(await upload(lecturerIn, classroom.id, await roster()).expect(403))).toBe(
      'not_allowed',
    );
    expect(await prisma.enrollments.count({ where: { class_id: classroom.id } })).toBe(0);

    await admin
      .put(`/api/classes/${classroom.id}/roster-delegation`, { allowed: true })
      .expect(200);
    const delegated = await upload(lecturerIn, classroom.id, await roster()).expect(200);
    expect(delegated.body.data).toMatchObject({ enrolled: 1, created: 1 });

    const supportingIn = await loginAs(app, supporting.email, PASSWORD);
    await upload(supportingIn, classroom.id, await roster()).expect(403);
    const student = await loginAs(app, 's1@lms.test');
    await upload(student, classroom.id, await roster()).expect(403);
    await upload(lecturerIn, randomUUID(), await roster()).expect(403);
    await request(app.getHttpServer())
      .post(`/api/classes/${classroom.id}/roster`)
      .attach('file', await roster(), 'roster.xlsx')
      .expect(401);
  });

  it('refuses a missing, unreadable, malformed or too large file and a closed class', async () => {
    const { classroom } = await scenario();
    const noFile = await admin.post(`/api/classes/${classroom.id}/roster`).expect(400);
    expect(codeOf(noFile)).toBe('validation_failed');

    const notXlsx = await upload(admin, classroom.id, Buffer.from('plain text'), 'roster.csv');
    expect(notXlsx.status).toBe(422);
    expect(codeOf(notXlsx)).toBe('roster_file_invalid');
    const badHeader = await upload(
      admin,
      classroom.id,
      await buildRoster([[studentCode(), 'x', email()]], ['code', 'name', 'email']),
    ).expect(422);
    expect(codeOf(badHeader)).toBe('roster_file_invalid');

    const tooLarge = await upload(admin, classroom.id, Buffer.alloc(5_242_881), 'big.xlsx');
    expect(tooLarge.status).toBe(413);
    expect(codeOf(tooLarge)).toBe('file_too_large');
    expect(await prisma.enrollments.count({ where: { class_id: classroom.id } })).toBe(0);

    await admin.post(`/api/classes/${classroom.id}/close`).expect(200);
    const closed = await upload(
      admin,
      classroom.id,
      await buildRoster([[studentCode(), 'Late', email()]]),
    ).expect(409);
    expect(codeOf(closed)).toBe('class_closed');
  });

  it('skips a repeated row and a withdrawn student, enrolls a lecturer of another class, creates nothing for rejected rows', async () => {
    const { classroom } = await scenario();
    const withdrawnCode = studentCode();
    const withdrawn = await createUser(prisma, {
      roles: ['STUDENT'],
      studentCode: withdrawnCode,
      grantedBy: adminId,
    });
    const enrollment = await prisma.transaction((tx) =>
      createEnrollment(tx, { classId: classroom.id, studentId: withdrawn.id, approvedBy: adminId }),
    );
    await admin
      .post(`/api/enrollments/${enrollment.id}/status`, { status: 'withdrawn', reason: 'Left' })
      .expect(200);
    const otherLecturer = await createUser(prisma, { roles: ['LECTURER'], grantedBy: adminId });
    const twiceCode = studentCode();
    const twiceEmail = email();
    const rejectedCodes = [studentCode(), studentCode()];

    const response = await upload(
      admin,
      classroom.id,
      await buildRoster([
        [twiceCode, 'Twice', twiceEmail],
        [twiceCode, 'Twice', twiceEmail],
        [withdrawnCode, 'Withdrawn', withdrawn.email],
        [studentCode(), 'Lecturer Elsewhere', otherLecturer.email],
        [rejectedCodes[0], 'No Email', ''],
        [rejectedCodes[1], 'Bad Email', 'not-an-email'],
      ]),
    ).expect(200);
    expect(
      (response.body.data.details as { row: number; reason: string }[]).map(({ row, reason }) => [
        row,
        reason,
      ]),
    ).toEqual([
      [3, 'already_enrolled'],
      [4, 'enrollment_not_active'],
      [6, 'missing_email'],
      [7, 'invalid_email'],
    ]);
    expect(response.body.data).toMatchObject({ enrolled: 2, created: 1, skipped: 2, rejected: 2 });
    expect(
      (await prisma.enrollments.findUniqueOrThrow({ where: { id: enrollment.id } })).status,
    ).toBe('withdrawn');
    const lecturerRoles = await prisma.user_roles.findMany({
      where: { user_id: otherLecturer.id, revoked_at: null },
    });
    expect(lecturerRoles.map((row) => row.role_code).sort()).toEqual(['LECTURER', 'STUDENT']);
    expect(
      await prisma.student_profiles.count({ where: { student_code: { in: rejectedCodes } } }),
    ).toBe(0);
  });

  it('rejects the row of an Admin account sent by a delegated lecturer and imports the others', async () => {
    const { classroom, responsible } = await scenario();
    await admin
      .put(`/api/classes/${classroom.id}/roster-delegation`, { allowed: true })
      .expect(200);
    const lecturer = await loginAs(app, responsible.email, PASSWORD);
    const otherAdmin = await createUser(prisma, { roles: ['ADMIN'] });
    const adminCode = studentCode();

    const response = await upload(
      lecturer,
      classroom.id,
      await buildRoster([
        [adminCode, 'Some Admin', otherAdmin.email],
        [studentCode(), 'New Student', email()],
      ]),
    ).expect(200);

    expect(response.body.data).toMatchObject({
      enrolled: 1,
      created: 1,
      rejected: 1,
      details: [{ row: 2, outcome: 'rejected', reason: 'admin_account' }],
    });
    const roles = await prisma.user_roles.findMany({ where: { user_id: otherAdmin.id } });
    expect(roles.map((row) => row.role_code)).toEqual(['ADMIN']);
    expect(await prisma.student_profiles.count({ where: { student_code: adminCode } })).toBe(0);
    expect(await prisma.enrollments.count({ where: { student_id: otherAdmin.id } })).toBe(0);
  });

  it('imports into a draft class', async () => {
    const draft = await createClass(prisma, { createdBy: adminId });
    const response = await upload(
      admin,
      draft.id,
      await buildRoster([[studentCode(), 'Early', email()]]),
    ).expect(200);
    expect(response.body.data).toMatchObject({ enrolled: 1, created: 1 });
  });
});
