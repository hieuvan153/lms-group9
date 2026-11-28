import { randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import {
  createClass,
  createEnrollment,
  createQuestionBank,
  createQuestionVersion,
  createUser,
} from '../helpers/factories.js';
import { codeOf, createBankScenario } from './helpers.js';

type Scenario = Awaited<ReturnType<typeof createBankScenario>>;
interface GrantBody {
  id: string;
  lecturer: { id: string };
  permission: string;
  revokedAt: string | null;
}

describe('bank grants (US-3.1, feature 005)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: SignedIn;
  let scenario: Scenario;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    admin = await loginAs(app, 'admin@lms.test');
    scenario = await createBankScenario(app, prisma, admin);
  });
  afterAll(() => app.close());

  const grantsOf = (bankId: string) => `/api/question-banks/${bankId}/grants`;
  const grant = (bankId: string, lecturerId: string, permission = 'author') =>
    admin.post(grantsOf(bankId), { lecturerId, permission });
  const newBank = () =>
    createQuestionBank(prisma, { courseId: scenario.course.id, createdBy: admin.user.id });
  const lecturerUser = (options: { email?: string; staffCode?: string } = {}) =>
    createUser(prisma, {
      roles: ['LECTURER'],
      departmentId: scenario.department.id,
      grantedBy: admin.user.id,
      ...options,
    });

  it('AC-005-US1-03 grant: the lecturer then sees the bank, and the grant shows who granted it and when', async () => {
    const bank = await newBank();
    const target = await scenario.lecturer();
    const granted = await grant(bank.id, target.user.id).expect(201);
    expect(granted.body.data).toMatchObject({
      lecturer: { id: target.user.id, fullName: 'Test user', email: target.user.email },
      permission: 'author',
      grantedBy: { id: admin.user.id, fullName: 'Admin One' },
      revokedBy: null,
      revokedAt: null,
    });
    expect(granted.body.data.lecturer.staffCode).toEqual(expect.any(String));
    expect(granted.body.data.grantedAt).toEqual(expect.any(String));

    const mine = await target.session.get('/api/question-banks?mine=true').expect(200);
    expect(mine.body.data).toEqual([
      expect.objectContaining({ id: bank.id, myPermission: 'author' }),
    ]);
    await target.session.get(`/api/question-banks/${bank.id}`).expect(200);
  });

  it('AC-005-US1-06 uq_question_bank_grants_active: a second grant is refused until the first is revoked', async () => {
    const bank = await newBank();
    const target = await lecturerUser();
    const first = await grant(bank.id, target.id, 'author').expect(201);
    const second = await grant(bank.id, target.id, 'manage').expect(409);
    expect(second.body.error).toEqual({
      code: 'uq_question_bank_grants_active',
      message: 'This lecturer already has a permission on the bank. Revoke it first.',
    });
    await admin.post(`${grantsOf(bank.id)}/${first.body.data.id}/revoke`).expect(200);
    await grant(bank.id, target.id, 'manage').expect(201);
  });

  it('AC-005-US1-07 lecturer_role_required: a user without an active Lecturer role gets no grant', async () => {
    const bank = await newBank();
    const student = await createUser(prisma, { roles: ['STUDENT'], grantedBy: admin.user.id });
    const otherAdmin = await createUser(prisma, { roles: ['ADMIN'] });
    const suspended = await lecturerUser();
    await prisma.users.update({ where: { id: suspended.id }, data: { status: 'suspended' } });
    const revoked = await lecturerUser();
    await prisma.$executeRaw`
      UPDATE user_roles SET revoked_at = now(), revoked_by = ${admin.user.id}::uuid
       WHERE user_id = ${revoked.id}::uuid AND role_code = 'LECTURER'`;
    for (const id of [student.id, otherAdmin.id, suspended.id, revoked.id, randomUUID()]) {
      const refused = await grant(bank.id, id).expect(409);
      expect(refused.body.error).toEqual({
        code: 'lecturer_role_required',
        message: 'The user must hold the Lecturer role.',
      });
    }
    expect(await prisma.question_bank_grants.count({ where: { bank_id: bank.id } })).toBe(0);
    expect(codeOf(await grant(bank.id, 'not-a-uuid').expect(400))).toBe('validation_failed');
    expect(
      codeOf(
        await admin
          .post(grantsOf(bank.id), { lecturerId: student.id, permission: 'owner' })
          .expect(400),
      ),
    ).toBe('validation_failed');
  });

  it('AC-005-US1-08 grant_conflict_of_interest: an active student of the course gets no grant; a withdrawn one does', async () => {
    const bank = await newBank();
    const classroom = await createClass(prisma, {
      courseId: scenario.course.id,
      createdBy: admin.user.id,
    });
    const both = await createUser(prisma, {
      roles: ['LECTURER', 'STUDENT'],
      departmentId: scenario.department.id,
      grantedBy: admin.user.id,
    });
    const enrollment = await prisma.transaction((tx) =>
      createEnrollment(tx, {
        classId: classroom.id,
        studentId: both.id,
        approvedBy: admin.user.id,
      }),
    );
    const refused = await grant(bank.id, both.id).expect(409);
    expect(codeOf(refused)).toBe('grant_conflict_of_interest');

    await prisma.$transaction([
      prisma.enrollments.update({
        where: { id: enrollment.id },
        data: { status: 'withdrawn', ended_at: new Date() },
      }),
      prisma.enrollment_status_history.create({
        data: {
          enrollment_id: enrollment.id,
          status: 'withdrawn',
          changed_by: admin.user.id,
          reason: 'Test',
        },
      }),
    ]);
    await grant(bank.id, both.id).expect(201);
  });

  it('AC-005-US1-05 revoke: the next request is refused and the grant stays in the list with who revoked it', async () => {
    const bank = await newBank();
    const target = await scenario.lecturer();
    const older = await grant(bank.id, (await lecturerUser()).id, 'use').expect(201);
    const granted = await grant(bank.id, target.user.id, 'author').expect(201);
    const [author, reviewer] = [await lecturerUser(), await lecturerUser()];
    const approved = await createQuestionVersion(prisma, {
      bankId: bank.id,
      authorId: author.id,
      type: 'single_choice',
      approvedBy: reviewer.id,
    });
    const draft = await createQuestionVersion(prisma, {
      bankId: bank.id,
      authorId: author.id,
      type: 'true_false',
    });
    const newVersion = { prompt: 'Saved by the grant holder', correctAnswer: true };
    // The endpoints that carry answer keys, before and after the revocation.
    const keyEndpoints = () => [
      target.session.get(`/api/question-banks/${bank.id}`),
      target.session.get(`/api/question-banks/${bank.id}/questions`),
      target.session.get(`/api/questions/${approved.question_id}`),
      target.session.post(`/api/questions/${draft.question_id}/versions`, newVersion),
    ];
    expect((await Promise.all(keyEndpoints())).map(({ status }) => status)).toEqual([
      200, 200, 200, 201,
    ]);

    const revoked = await admin
      .post(`${grantsOf(bank.id)}/${granted.body.data.id}/revoke`)
      .expect(200);
    expect(revoked.body.data).toMatchObject({
      id: granted.body.data.id,
      revokedBy: { id: admin.user.id, fullName: 'Admin One' },
    });
    expect(revoked.body.data.revokedAt).toEqual(expect.any(String));
    for (const response of await Promise.all([
      ...keyEndpoints(),
      target.session.post(`/api/question-versions/${draft.id}/approve`),
    ])) {
      expect(response.status).toBe(403);
      expect(codeOf(response)).toBe('not_allowed');
    }
    expect(
      await prisma.question_versions.count({ where: { question_id: draft.question_id } }),
    ).toBe(2);
    const mine = await target.session.get('/api/question-banks?mine=true').expect(200);
    expect(mine.body.data).toEqual([]);

    const again = await admin
      .post(`${grantsOf(bank.id)}/${granted.body.data.id}/revoke`)
      .expect(409);
    expect(codeOf(again)).toBe('question_bank_grants_revoked_once');

    const latest = await grant(bank.id, (await lecturerUser()).id, 'manage').expect(201);
    const listed = await admin.get(grantsOf(bank.id)).expect(200);
    expect((listed.body.data as GrantBody[]).map(({ id }) => id)).toEqual([
      latest.body.data.id,
      older.body.data.id,
      granted.body.data.id,
    ]);
    expect((listed.body.data as GrantBody[])[2].revokedAt).toEqual(revoked.body.data.revokedAt);
  });

  it('audit: one question_bank.grant and one question_bank.revoke row with bank, lecturer and permission only', async () => {
    const bank = await newBank();
    const target = await lecturerUser();
    const granted = await grant(bank.id, target.id, 'use').expect(201);
    await admin.post(`${grantsOf(bank.id)}/${granted.body.data.id}/revoke`).expect(200);
    const rows = await prisma.audit_logs.findMany({
      where: { entity_type: 'question_bank_grant', entity_id: granted.body.data.id },
      orderBy: { occurred_at: 'asc' },
    });
    const data = { bank_id: bank.id, lecturer_id: target.id, permission: 'use' };
    expect(rows).toMatchObject([
      { action: 'question_bank.grant', actor_id: admin.user.id, new_data: data, old_data: null },
      { action: 'question_bank.revoke', actor_id: admin.user.id, old_data: data, new_data: null },
    ]);
  });

  it('AC-005-US1-10 403: a student, a lecturer without a grant and a lecturer with author or use cannot list, grant or revoke', async () => {
    const { bank } = scenario;
    const target = await lecturerUser();
    const existing = await grant(bank.id, target.id, 'use').expect(201);
    for (const person of [scenario.student, scenario.outsider, scenario.author, scenario.use]) {
      const { session } = person;
      await session.get(grantsOf(bank.id)).expect(403);
      await session
        .post(grantsOf(bank.id), { lecturerId: target.id, permission: 'use' })
        .expect(403);
      expect(
        codeOf(
          await session.post(`${grantsOf(bank.id)}/${existing.body.data.id}/revoke`).expect(403),
        ),
      ).toBe('not_allowed');
    }
    const current = await prisma.question_bank_grants.findUniqueOrThrow({
      where: { id: existing.body.data.id },
    });
    expect(current.revoked_at).toBeNull();
  });

  it('answers 404 to the Admin for an unknown bank or grant', async () => {
    const unknown = randomUUID();
    await admin.get(grantsOf(unknown)).expect(404);
    await grant(unknown, (await lecturerUser()).id).expect(404);
    await admin.post(`${grantsOf(unknown)}/${randomUUID()}/revoke`).expect(404);
    await admin.post(`${grantsOf(scenario.bank.id)}/${randomUUID()}/revoke`).expect(404);
    await admin.post(`${grantsOf(scenario.bank.id)}/not-a-uuid/revoke`).expect(404);
  });

  describe('grant candidates (decided 22 Nov 2026, F11)', () => {
    const tag = `cand${randomBytes(4).toString('hex')}`;
    const candidatesOf = (bankId: string, search: string) =>
      `/api/question-banks/${bankId}/grant-candidates?search=${encodeURIComponent(search)}`;
    const named = async (fullName: string, suffix: string) => {
      const user = await lecturerUser({ email: `${tag}-${suffix}@example.test` });
      return prisma.users.update({ where: { id: user.id }, data: { full_name: fullName } });
    };

    it('grant-candidates (F11): active lecturers whose name, e-mail or staff code contains the search, by name', async () => {
      const zoe = await named('Zoe Candidate', 'z');
      const anna = await named('Anna Candidate', 'a');
      const byCode = await lecturerUser({ staffCode: `${tag.toUpperCase()}X`.slice(0, 20) });
      const suspended = await named('Suspended Candidate', 's');
      await prisma.users.update({ where: { id: suspended.id }, data: { status: 'suspended' } });
      const withoutRole = await named('Former Candidate', 'f');
      await prisma.$executeRaw`
        UPDATE user_roles SET revoked_at = now(), revoked_by = ${admin.user.id}::uuid
         WHERE user_id = ${withoutRole.id}::uuid AND role_code = 'LECTURER'`;
      await createUser(prisma, {
        roles: ['STUDENT'],
        grantedBy: admin.user.id,
        email: `${tag}-student@example.test`,
      });
      await createUser(prisma, { roles: ['ADMIN'], email: `${tag}-admin@example.test` });

      const byEmail = await admin
        .get(candidatesOf(scenario.bank.id, tag.toUpperCase()))
        .expect(200);
      expect(byEmail.body.data).toEqual([
        {
          id: anna.id,
          fullName: 'Anna Candidate',
          staffCode: expect.any(String),
          email: anna.email,
        },
        expect.objectContaining({ id: byCode.id, fullName: 'Test user' }),
        { id: zoe.id, fullName: 'Zoe Candidate', staffCode: expect.any(String), email: zoe.email },
      ]);
      expect(Object.keys(byEmail.body.data[0]).sort()).toEqual([
        'email',
        'fullName',
        'id',
        'staffCode',
      ]);
      const byName = await scenario.manage.session
        .get(candidatesOf(scenario.bank.id, 'anna cand'))
        .expect(200);
      expect(byName.body.data).toContainEqual(expect.objectContaining({ id: anna.id }));
      const code = (
        await prisma.lecturer_profiles.findUniqueOrThrow({ where: { user_id: zoe.id } })
      ).staff_code;
      const byStaffCode = await admin.get(candidatesOf(scenario.bank.id, code)).expect(200);
      expect(byStaffCode.body.data).toEqual([expect.objectContaining({ id: zoe.id })]);
    });

    it('grant-candidates (F11) lists at most 20 rows and lists a lecturer who already holds a grant', async () => {
      const many = `${tag}many`;
      for (let index = 0; index < 21; index += 1) {
        await lecturerUser({ email: `${many}-${index}@example.test` });
      }
      const listed = await admin.get(candidatesOf(scenario.bank.id, many)).expect(200);
      expect(listed.body.data).toHaveLength(20);
      const holder = await admin
        .get(candidatesOf(scenario.bank.id, scenario.author.user.email))
        .expect(200);
      expect(holder.body.data).toEqual([expect.objectContaining({ id: scenario.author.user.id })]);
    });

    it('grant-candidates (F11) 403 for author, no grant, student and manage of another bank; 400 for a short search', async () => {
      const other = await newBank();
      const otherManage = await scenario.lecturer('manage', other.id);
      for (const person of [scenario.author, scenario.outsider, scenario.student, otherManage]) {
        expect(
          codeOf(await person.session.get(candidatesOf(scenario.bank.id, tag)).expect(403)),
        ).toBe('not_allowed');
      }
      await otherManage.session.get(candidatesOf(other.id, tag)).expect(200);
      for (const search of ['a', ' a ', 'x'.repeat(101)]) {
        expect(codeOf(await admin.get(candidatesOf(scenario.bank.id, search)).expect(400))).toBe(
          'validation_failed',
        );
      }
      await admin.get(`/api/question-banks/${scenario.bank.id}/grant-candidates`).expect(400);
      await admin.get(candidatesOf(randomUUID(), tag)).expect(404);
      await scenario.manage.session.get(candidatesOf(randomUUID(), tag)).expect(403);
      // The account list of feature 002 stays closed to lecturers.
      await scenario.manage.session.get('/api/users?role=LECTURER&search=Test').expect(403);
    });
  });
});
