import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import type { assessment_status } from '../../src/generated/prisma/client.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { codeOf, createAssessmentScenario } from './helpers.js';

type Scenario = Awaited<ReturnType<typeof createAssessmentScenario>>;

const week4 = {
  title: 'Week 4 quiz',
  kind: 'practice',
  purpose: 'weekly_quiz',
  openAt: '2026-12-01T08:00:00+07:00',
  closeAt: '2026-12-03T22:00:00+07:00',
  durationMinutes: 20,
  maxAttempts: 3,
  scorePolicy: 'highest',
};

describe('assessment drafts (US-3.4, feature 006)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: SignedIn;
  let scenario: Scenario;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    admin = await loginAs(app, 'admin@lms.test');
    scenario = await createAssessmentScenario(app, prisma, admin);
  });
  afterAll(() => app.close());

  const listOf = (classId: string) => `/api/classes/${classId}/assessments`;
  const create = (session: SignedIn, body: object, classId = scenario.klass.id) =>
    session.post(listOf(classId), body);
  const minimal = { title: 'Draft', kind: 'practice', purpose: 'weekly_quiz' };

  describe('create', () => {
    it('AC-006-US1-01 the supporting and the responsible lecturer create a draft with the defaults', async () => {
      for (const person of [scenario.supporting, scenario.responsible]) {
        const created = await create(person.session, minimal).expect(201);
        expect(created.body.data).toMatchObject({
          classId: scenario.klass.id,
          title: 'Draft',
          kind: 'practice',
          purpose: 'weekly_quiz',
          status: 'draft',
          openAt: null,
          closeAt: null,
          durationMinutes: null,
          maxAttempts: 1,
          scorePolicy: 'highest',
          instructions: null,
          itemCount: 0,
          maxTotal: 0,
          items: [],
          approvals: [],
          examWindow: null,
          createdBy: { id: person.user.id, fullName: 'Test user' },
          publishedBy: null,
          publishedAt: null,
          replacesAssessmentId: null,
          replacedByAssessmentId: null,
          canDecideApproval: false,
        });
      }
      const mine = await create(scenario.supporting.session, minimal).expect(201);
      expect(mine.body.data.myClassRole).toBe('supporting');
    });

    it('AC-006-US1-01 "Week 4 quiz" is a draft listed for the lecturers of the class and for no student', async () => {
      const created = await create(scenario.supporting.session, week4).expect(201);
      const id = created.body.data.id as string;
      expect(created.body.data).toMatchObject({
        ...week4,
        openAt: '2026-12-01T01:00:00.000Z',
        closeAt: '2026-12-03T15:00:00.000Z',
        status: 'draft',
      });
      for (const person of [scenario.responsible, scenario.supporting]) {
        const list = await person.session.get(listOf(scenario.klass.id)).expect(200);
        expect(list.body.data.map(({ id: listed }: { id: string }) => listed)).toContain(id);
        await person.session.get(`/api/assessments/${id}`).expect(200);
      }
      const student = scenario.student.session;
      await student.get(listOf(scenario.klass.id)).expect(403);
      await student.get(`/api/assessments/${id}`).expect(403);
    });

    it('AC-006-US1-07 each invalid setting is refused with 400 and its reason', async () => {
      const invalid: [object, RegExp | undefined][] = [
        [{ ...week4, closeAt: '2026-11-30T08:00:00+07:00' }, /closing time must be after/],
        [{ ...week4, closeAt: week4.openAt }, /closing time must be after/],
        [{ ...week4, durationMinutes: 0 }, /duration/],
        [{ ...week4, durationMinutes: 601 }, /duration/],
        [{ ...week4, durationMinutes: 1.5 }, /duration/],
        [{ ...week4, maxAttempts: 0 }, /attempts/],
        [{ ...week4, maxAttempts: 101 }, /attempts/],
        [{ ...minimal, purpose: 'midterm' }, /must be of kind assessed/],
        [{ ...minimal, purpose: 'final' }, /must be of kind assessed/],
        [{ ...minimal, title: '   ' }, undefined],
        [{ ...minimal, title: 'x'.repeat(201) }, undefined],
        [{ ...minimal, instructions: 'x'.repeat(10_001) }, undefined],
        [{ ...minimal, kind: 'exam' }, undefined],
        [{ ...minimal, purpose: 'quiz' }, undefined],
        [{ ...minimal, scorePolicy: 'average' }, undefined],
        [{ ...minimal, openAt: '2026-12-01T08:00:00' }, undefined],
        [{ ...minimal, openAt: 'tomorrow' }, undefined],
        [{ kind: 'practice', purpose: 'weekly_quiz' }, undefined],
        [{ ...minimal, status: 'published' }, undefined],
      ];
      for (const [body, reason] of invalid) {
        const response = await create(scenario.supporting.session, body);
        expect({ body, status: response.status, code: response.body.error?.code }).toEqual({
          body,
          status: 400,
          code: 'validation_failed',
        });
        if (reason) expect(response.body.error.message).toMatch(reason);
      }
    });

    it('AC-006-US1-08 an assessed weekly quiz or midterm with two attempts is refused (assessed attempts)', async () => {
      for (const purpose of ['weekly_quiz', 'midterm', 'other']) {
        const response = await create(scenario.supporting.session, {
          ...minimal,
          kind: 'assessed',
          purpose,
          maxAttempts: 2,
        }).expect(400);
        expect(response.body.error.message).toMatch(/allow one attempt/);
      }
      const exam = await create(scenario.supporting.session, {
        ...minimal,
        kind: 'assessed',
        purpose: 'midterm',
      }).expect(201);
      expect(exam.body.data).toMatchObject({ maxAttempts: 1, scorePolicy: 'highest' });
    });

    it('AC-006-US1-12 a practice assessment keeps 1 to 100 attempts and refuses the score rule latest (practice attempts, practice score rule)', async () => {
      const hundred = await create(scenario.supporting.session, {
        ...minimal,
        maxAttempts: 100,
      }).expect(201);
      expect(hundred.body.data).toMatchObject({ maxAttempts: 100, scorePolicy: 'highest' });
      const latest = await create(scenario.supporting.session, {
        ...minimal,
        scorePolicy: 'latest',
      }).expect(400);
      expect(latest.body.error.message).toMatch(/highest score of a practice assessment counts/);
      const assessed = await create(scenario.supporting.session, {
        ...minimal,
        kind: 'assessed',
        scorePolicy: 'latest',
      }).expect(201);
      expect(assessed.body.data.scorePolicy).toBe('latest');
    });

    it('AC-006-US1-10 a closed class refuses a new assessment (assessments_class_closed)', async () => {
      const closed = await scenario.newClass(scenario.responsible.user.id);
      await prisma.classes.update({ where: { id: closed.id }, data: { status: 'closed' } });
      const response = await create(scenario.responsible.session, minimal, closed.id).expect(409);
      expect(codeOf(response)).toBe('assessments_class_closed');
      await expect(prisma.assessments.count({ where: { class_id: closed.id } })).resolves.toBe(0);
    });
  });

  describe('list and read', () => {
    it('AC-006-US1-01 the list of a class shows every state with totals, filters by status and pages', async () => {
      const own = await scenario.newClass(scenario.responsible.user.id);
      const options = { classId: own.id };
      const draft = await scenario.draftWithItems(2, options);
      const published = await scenario.draftWithItems(1, options);
      await prisma.assessments.update({
        where: { id: published.id },
        data: { status: 'published', published_by: scenario.responsible.user.id },
      });
      const cancelled = await scenario.draft(options);
      await prisma.assessments.update({
        where: { id: cancelled.id },
        data: { status: 'cancelled' },
      });
      const list = await scenario.responsible.session.get(listOf(own.id)).expect(200);
      expect(list.body.meta).toEqual({ total: 3, page: 1, limit: 20 });
      expect(
        list.body.data.map((row: { id: string; status: string; itemCount: number }) => [
          row.id,
          row.status,
          row.itemCount,
        ]),
      ).toEqual([
        [cancelled.id, 'cancelled', 0],
        [published.id, 'published', 1],
        [draft.id, 'draft', 2],
      ]);
      expect(list.body.data[2]).toMatchObject({ maxTotal: 2, classId: own.id });
      expect(list.body.data[2]).not.toHaveProperty('items');

      const drafts = await scenario.responsible.session
        .get(`${listOf(own.id)}?status=draft`)
        .expect(200);
      expect(drafts.body.data.map(({ id }: { id: string }) => id)).toEqual([draft.id]);
      const second = await scenario.responsible.session
        .get(`${listOf(own.id)}?page=2&limit=2`)
        .expect(200);
      expect(second.body.meta).toEqual({ total: 3, page: 2, limit: 2 });
      expect(second.body.data.map(({ id }: { id: string }) => id)).toEqual([draft.id]);
      await scenario.responsible.session.get(`${listOf(own.id)}?status=open`).expect(400);
    });

    it('AC-006-US1-02 the detail lists the items with their answer keys and the totals', async () => {
      const assessment = await scenario.draftWithItems(2);
      const detail = await scenario.supporting.session
        .get(`/api/assessments/${assessment.id}`)
        .expect(200);
      expect(detail.body.data).toMatchObject({ itemCount: 2, maxTotal: 2 });
      expect(detail.body.data.items.map(({ position }: { position: number }) => position)).toEqual([
        1, 2,
      ]);
      expect(detail.body.data.items[0].version.options[0]).toHaveProperty('isCorrect');
    });
  });

  describe('patch', () => {
    it('AC-006-US1-11 every setting of a draft can be changed by any lecturer of the class (patch)', async () => {
      const assessment = await scenario.draft();
      const changes = {
        title: '  Week 5 quiz ',
        instructions: 'Closed book.',
        kind: 'assessed',
        purpose: 'other',
        openAt: '2026-12-10T08:00:00Z',
        closeAt: '2026-12-10T10:00:00Z',
        durationMinutes: 45,
        maxAttempts: 1,
        scorePolicy: 'latest',
      };
      const updated = await scenario.responsible.session
        .patch(`/api/assessments/${assessment.id}`, changes)
        .expect(200);
      expect(updated.body.data).toMatchObject({
        ...changes,
        title: 'Week 5 quiz',
        openAt: '2026-12-10T08:00:00.000Z',
        closeAt: '2026-12-10T10:00:00.000Z',
        status: 'draft',
      });
      const cleared = await scenario.supporting.session
        .patch(`/api/assessments/${assessment.id}`, {
          openAt: null,
          closeAt: null,
          durationMinutes: null,
          instructions: null,
        })
        .expect(200);
      expect(cleared.body.data).toMatchObject({
        openAt: null,
        closeAt: null,
        durationMinutes: null,
        instructions: null,
      });
      expect(new Date(cleared.body.data.updatedAt).getTime()).toBeGreaterThanOrEqual(
        new Date(updated.body.data.updatedAt).getTime(),
      );
    });

    it('AC-006-US1-07 a closing time before the stored opening time is refused on the merged row', async () => {
      const assessment = await scenario.draft();
      const response = await scenario.supporting.session
        .patch(`/api/assessments/${assessment.id}`, { closeAt: '2000-01-01T00:00:00Z' })
        .expect(400);
      expect(response.body.error.message).toMatch(/closing time must be after/);
      await scenario.supporting.session
        .patch(`/api/assessments/${assessment.id}`, { title: '' })
        .expect(400);
      await scenario.supporting.session
        .patch(`/api/assessments/${assessment.id}`, { kind: null })
        .expect(400);
    });

    it('AC-006-US1-08 AC-006-US1-12 a PATCH that changes only the kind or the score rule is checked on the stored row (assessed attempts, practice score rule)', async () => {
      const assessment = await scenario.draft({ maxAttempts: 3 });
      const path = `/api/assessments/${assessment.id}`;
      const assessed = await scenario.supporting.session
        .patch(path, { kind: 'assessed' })
        .expect(400);
      expect(codeOf(assessed)).toBe('validation_failed');
      await scenario.supporting.session.patch(path, { scorePolicy: 'latest' }).expect(400);
      await expect(
        prisma.assessments.findUniqueOrThrow({ where: { id: assessment.id } }),
      ).resolves.toMatchObject({ kind: 'practice', max_attempts: 3, score_policy: 'highest' });
      const both = await scenario.supporting.session
        .patch(path, { kind: 'assessed', maxAttempts: 1 })
        .expect(200);
      expect(both.body.data).toMatchObject({ kind: 'assessed', maxAttempts: 1 });
      await scenario.supporting.session.patch(path, { purpose: 'midterm' }).expect(200);
      await scenario.supporting.session.patch(path, { kind: 'practice' }).expect(400);
    });

    it('AC-006-US1-11 AC-006-US2-04 a published, pending, approved or cancelled assessment answers 409 assessment_not_draft', async () => {
      const states: assessment_status[] = [
        'published',
        'pending_approval',
        'approved',
        'cancelled',
      ];
      for (const status of states) {
        const assessment = await scenario.assessmentIn(status);
        const response = await scenario.responsible.session.patch(
          `/api/assessments/${assessment.id}`,
          { title: 'Changed' },
        );
        expect({ status, http: response.status, code: codeOf(response) }).toEqual({
          status,
          http: 409,
          code: 'assessment_not_draft',
        });
        await expect(
          prisma.assessments.findUniqueOrThrow({ where: { id: assessment.id } }),
        ).resolves.toMatchObject({ title: assessment.title, status });
      }
    });

    it('AC-006-US1-08 AC-006-US1-12 two PATCHes at the same moment never store an assessed draft with more than one attempt (assessed attempts)', async () => {
      for (let round = 0; round < 20; round += 1) {
        const assessment = await scenario.draft();
        const path = `/api/assessments/${assessment.id}`;
        const responses = await Promise.all([
          scenario.supporting.session.patch(path, { kind: 'assessed' }),
          scenario.responsible.session.patch(path, { maxAttempts: 5 }),
        ]);
        const outcome = responses.map(({ status, body }) => [status, body.error?.code ?? null]);
        expect(outcome.filter(([status]) => status === 200)).toHaveLength(1);
        expect(outcome.filter(([status]) => status !== 200)).toEqual([[400, 'validation_failed']]);
        const row = await prisma.assessments.findUniqueOrThrow({ where: { id: assessment.id } });
        expect(row.kind === 'practice' || row.max_attempts === 1).toBe(true);
      }
    });
  });

  describe('403', () => {
    it('AC-006-US1-09 a lecturer of another class, the lead lecturer, a student and an Admin are refused exactly as for a made-up id', async () => {
      const assessment = await scenario.draft();
      const people = {
        outsider: scenario.outsider.session,
        lead: scenario.lead.session,
        student: scenario.student.session,
        admin,
      };
      const calls = (classId: string, id: string) => [
        (session: SignedIn) => session.post(listOf(classId), minimal),
        (session: SignedIn) => session.get(listOf(classId)),
        (session: SignedIn) => session.get(`/api/assessments/${id}`),
        (session: SignedIn) => session.patch(`/api/assessments/${id}`, { title: 'x' }),
      ];
      const real = calls(scenario.klass.id, assessment.id);
      const madeUp = calls(randomUUID(), randomUUID());
      for (const [who, session] of Object.entries(people)) {
        for (const [index, call] of real.entries()) {
          const response = await call(session);
          const other = await madeUp[index](session);
          expect({ who, index, status: response.status, body: response.body }).toEqual({
            who,
            index,
            status: 403,
            body: {
              success: false,
              data: null,
              error: { code: 'not_allowed', message: 'Not allowed' },
            },
          });
          expect({ who, index, status: other.status, body: other.body }).toEqual({
            who,
            index,
            status: response.status,
            body: response.body,
          });
        }
      }
      await scenario.supporting.session.get('/api/assessments/not-a-uuid').expect(403);
      await expect(
        prisma.assessments.findUniqueOrThrow({ where: { id: assessment.id } }),
      ).resolves.toMatchObject({ title: assessment.title });
    });
  });
});
