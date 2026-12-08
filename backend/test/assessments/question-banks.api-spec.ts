import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { createBankGrant, createCourse, createQuestionBank } from '../helpers/factories.js';
import { codeOf, createBankScenario } from './helpers.js';

type Scenario = Awaited<ReturnType<typeof createBankScenario>>;
interface BankBody {
  id: string;
  name: string;
  course: { code: string };
  myPermission: string | null;
}

describe('question banks (US-3.1, feature 005)', () => {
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

  const create = (body: object) => admin.post('/api/question-banks', body);

  describe('create and list (Admin)', () => {
    it('AC-005-US1-01 create: the Admin creates a bank, it is listed with its course and no lecturer sees it', async () => {
      const course = await createCourse(prisma, scenario.department.id);
      const created = await create({
        courseId: course.id,
        name: '  SE101 exam questions  ',
        description: 'Midterm and final',
      }).expect(201);
      expect(created.body.data).toMatchObject({
        name: 'SE101 exam questions',
        description: 'Midterm and final',
        course: { id: course.id, code: course.code, title: course.title },
        myPermission: null,
      });
      expect(created.body.data.createdAt).toEqual(expect.any(String));

      const listed = await admin
        .get(`/api/question-banks?courseId=${course.id}`)
        .expect(200)
        .expect(({ body }) => expect(body.meta).toEqual({ total: 1, page: 1, limit: 20 }));
      expect(listed.body.data).toEqual([created.body.data]);

      for (const person of [scenario.manage, scenario.outsider]) {
        const mine = await person.session.get('/api/question-banks?mine=true').expect(200);
        expect((mine.body.data as BankBody[]).map(({ id }) => id)).not.toContain(
          created.body.data.id,
        );
      }
    });

    it('AC-005-US1-02 uq_question_banks_course_name: the same name in the same course is refused', async () => {
      const course = await createCourse(prisma, scenario.department.id);
      await create({ courseId: course.id, name: 'SE101 exam questions' }).expect(201);
      const again = await create({ courseId: course.id, name: 'SE101 exam questions' }).expect(409);
      expect(again.body.error).toEqual({
        code: 'uq_question_banks_course_name',
        message: 'This course already has a question bank with this name.',
      });
    });

    it('AC-005-US1-02 other course: the same name in another course is accepted', async () => {
      const [first, second] = [
        await createCourse(prisma, scenario.department.id),
        await createCourse(prisma, scenario.department.id),
      ];
      await create({ courseId: first.id, name: 'Shared name' }).expect(201);
      await create({ courseId: second.id, name: 'Shared name' }).expect(201);
    });

    it('refuses an unknown course (400), an archived course (409 course_archived) and invalid fields', async () => {
      expect(codeOf(await create({ courseId: randomUUID(), name: 'Bank' }).expect(400))).toBe(
        'validation_failed',
      );
      const archived = await createCourse(prisma, scenario.department.id);
      await prisma.courses.update({
        where: { id: archived.id },
        data: { archived_at: new Date() },
      });
      expect(codeOf(await create({ courseId: archived.id, name: 'Bank' }).expect(409))).toBe(
        'course_archived',
      );
      const course = await createCourse(prisma, scenario.department.id);
      for (const body of [
        { courseId: course.id, name: '   ' },
        { courseId: course.id, name: 'x'.repeat(151) },
        { courseId: course.id, name: 'Bank', description: 'x'.repeat(2001) },
        { courseId: 'not-a-uuid', name: 'Bank' },
      ]) {
        expect(codeOf(await create(body).expect(400))).toBe('validation_failed');
      }
      await create({ courseId: course.id, name: 'x'.repeat(150) }).expect(201);
    });

    it('AC-005-US1-10 only an Admin creates a bank or lists all banks', async () => {
      const course = await createCourse(prisma, scenario.department.id);
      for (const person of [scenario.manage, scenario.student]) {
        await person.session
          .post('/api/question-banks', { courseId: course.id, name: 'Not mine' })
          .expect(403);
        expect(codeOf(await person.session.get('/api/question-banks').expect(403))).toBe(
          'not_allowed',
        );
      }
      expect(codeOf(await admin.get('/api/question-banks?mine=true').expect(403))).toBe(
        'not_allowed',
      );
    });

    it('lists all banks for the Admin ordered by course code, then name', async () => {
      const course = await createCourse(prisma, scenario.department.id);
      await createQuestionBank(prisma, {
        courseId: course.id,
        createdBy: admin.user.id,
        name: 'B',
      });
      await createQuestionBank(prisma, {
        courseId: course.id,
        createdBy: admin.user.id,
        name: 'A',
      });
      const listed = await admin.get(`/api/question-banks?courseId=${course.id}`).expect(200);
      expect((listed.body.data as BankBody[]).map(({ name }) => name)).toEqual(['A', 'B']);

      // The seeded bank, found by its course: the whole API run creates many courses, so a
      // first page of all banks ordered by course code need not reach SE101.
      const se101 = await prisma.courses.findFirstOrThrow({ where: { code: 'SE101' } });
      const all = await admin.get(`/api/question-banks?courseId=${se101.id}`).expect(200);
      expect(all.body.data).toContainEqual(
        expect.objectContaining({
          name: 'SE101 question bank',
          course: expect.objectContaining({ code: 'SE101' }),
        }),
      );
      const every = await admin.get('/api/question-banks?limit=100').expect(200);
      expect(every.body.meta.total).toBeGreaterThanOrEqual(3);
    });
  });

  describe('lecturers see only their banks', () => {
    it('AC-005-US1-04 mine=true lists only the banks with a current grant, with myPermission', async () => {
      const listed = await scenario.author.session.get('/api/question-banks?mine=true').expect(200);
      expect(listed.body.data).toEqual([
        expect.objectContaining({ id: scenario.bank.id, myPermission: 'author' }),
      ]);
      const none = await scenario.outsider.session.get('/api/question-banks?mine=true').expect(200);
      expect(none.body).toMatchObject({ data: [], meta: { total: 0 } });
      expect(
        codeOf(await scenario.student.session.get('/api/question-banks?mine=true').expect(403)),
      ).toBe('not_allowed');
    });

    it('AC-005-US1-04 403: a lecturer without a grant gets the same answer for an existing and an unknown bank', async () => {
      const own = await scenario.use.session.get(`/api/question-banks/${scenario.bank.id}`);
      expect(own.status).toBe(200);
      expect(own.body.data).toMatchObject({ id: scenario.bank.id, myPermission: 'use' });

      const existing = await scenario.outsider.session
        .get(`/api/question-banks/${scenario.bank.id}`)
        .expect(403);
      const unknown = await scenario.outsider.session
        .get(`/api/question-banks/${randomUUID()}`)
        .expect(403);
      const malformed = await scenario.outsider.session
        .get('/api/question-banks/not-a-uuid')
        .expect(403);
      expect(existing.body).toEqual(unknown.body);
      expect(malformed.body).toEqual(unknown.body);
      await scenario.student.session.get(`/api/question-banks/${scenario.bank.id}`).expect(403);
    });

    it('AC-005-US1-09 the Admin reads the bank data and grants but not its questions; 404 for an unknown bank', async () => {
      const bank = await admin.get(`/api/question-banks/${scenario.bank.id}`).expect(200);
      expect(bank.body.data).toMatchObject({ id: scenario.bank.id, myPermission: null });
      await admin.get(`/api/question-banks/${scenario.bank.id}/grants`).expect(200);
      expect(
        codeOf(await admin.get(`/api/question-banks/${scenario.bank.id}/questions`).expect(403)),
      ).toBe('not_allowed');
      expect(codeOf(await admin.get(`/api/question-banks/${randomUUID()}`).expect(404))).toBe(
        'not_found',
      );
      await admin.get('/api/question-banks/not-a-uuid').expect(404);
    });
  });

  describe('a lecturer with manage grants and revokes (decided 13 Nov 2026)', () => {
    it('AC-005-US1-11 manage grants: a lecturer with manage lists, grants and revokes on that bank', async () => {
      const { manage } = scenario;
      const target = await scenario.lecturer();
      const granted = await manage.session
        .post(`/api/question-banks/${scenario.bank.id}/grants`, {
          lecturerId: target.user.id,
          permission: 'use',
        })
        .expect(201);
      expect(granted.body.data).toMatchObject({
        lecturer: { id: target.user.id },
        permission: 'use',
        grantedBy: { id: manage.user.id },
      });
      const listed = await manage.session
        .get(`/api/question-banks/${scenario.bank.id}/grants`)
        .expect(200);
      expect(listed.body.data).toContainEqual(granted.body.data);

      const revoked = await manage.session
        .post(`/api/question-banks/${scenario.bank.id}/grants/${granted.body.data.id}/revoke`)
        .expect(200);
      expect(revoked.body.data).toMatchObject({ revokedBy: { id: manage.user.id } });
      expect(revoked.body.data.revokedAt).toEqual(expect.any(String));
      const audit = await prisma.audit_logs.findMany({
        where: { entity_id: granted.body.data.id },
        orderBy: { occurred_at: 'asc' },
      });
      expect(audit.map((row) => [row.action, row.actor_id])).toEqual([
        ['question_bank.grant', manage.user.id],
        ['question_bank.revoke', manage.user.id],
      ]);
    });

    it('AC-005-US1-11 other bank 403: the same lecturer has no such right on another bank', async () => {
      const other = await createQuestionBank(prisma, {
        courseId: scenario.course.id,
        createdBy: admin.user.id,
      });
      const target = await scenario.lecturer();
      const otherGrant = await createBankGrant(prisma, {
        bankId: other.id,
        lecturerId: target.user.id,
        permission: 'use',
        grantedBy: admin.user.id,
      });
      const { session } = scenario.manage;
      await session.get(`/api/question-banks/${other.id}/grants`).expect(403);
      await session
        .post(`/api/question-banks/${other.id}/grants`, {
          lecturerId: target.user.id,
          permission: 'author',
        })
        .expect(403);
      await session
        .post(`/api/question-banks/${other.id}/grants/${otherGrant.id}/revoke`)
        .expect(403);
      // A grant of another bank is not found through this bank.
      await session
        .post(`/api/question-banks/${scenario.bank.id}/grants/${otherGrant.id}/revoke`)
        .expect(404);
    });

    it('AC-005-US1-11 own_grant: a holder of manage cannot revoke the own grant', async () => {
      const manage = await scenario.lecturer('manage');
      const grants = await manage.session
        .get(`/api/question-banks/${scenario.bank.id}/grants`)
        .expect(200);
      const own = (grants.body.data as { id: string; lecturer: { id: string } }[]).find(
        (grant) => grant.lecturer.id === manage.user.id,
      )!;
      const refused = await manage.session
        .post(`/api/question-banks/${scenario.bank.id}/grants/${own.id}/revoke`)
        .expect(409);
      expect(codeOf(refused)).toBe('own_grant');
      await manage.session.get(`/api/question-banks/${scenario.bank.id}`).expect(200);
    });

    it('AC-005-US1-10 a lecturer with author cannot manage grants', async () => {
      const { session } = scenario.author;
      await session.get(`/api/question-banks/${scenario.bank.id}/grants`).expect(403);
      await session
        .post(`/api/question-banks/${scenario.bank.id}/grants`, {
          lecturerId: scenario.outsider.user.id,
          permission: 'use',
        })
        .expect(403);
    });
  });
});
