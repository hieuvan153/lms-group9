import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { createEnrollment, createUser } from '../helpers/factories.js';
import { codeOf, createAssessmentScenario } from './helpers.js';

type Scenario = Awaited<ReturnType<typeof createAssessmentScenario>>;

describe('assessment publication (US-3.6, feature 006)', () => {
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

  const publishOf = (id: string) => `/api/assessments/${id}/publish`;
  const publish = (id: string, session = scenario.responsible.session) =>
    session.post(publishOf(id));
  const stored = (id: string) => prisma.assessments.findUniqueOrThrow({ where: { id } });
  const eventsOf = (id: string) =>
    prisma.notification_events.findMany({
      where: { entity_id: id },
      include: { notifications: { select: { recipient_id: true } } },
    });

  describe('publish', () => {
    it('AC-006-US2-01 the responsible lecturer publishes a complete quiz; the time comes from the database (publish)', async () => {
      const quiz = await scenario.draftWithItems(2);
      const response = await scenario.responsible.session
        .post(publishOf(quiz.id), { publishedAt: '2000-01-01T00:00:00Z' })
        .expect(200);
      const [{ now }] = await prisma.$queryRaw<{ now: Date }[]>`SELECT now()`;
      expect(response.body.data).toMatchObject({
        id: quiz.id,
        status: 'published',
        publishedBy: { id: scenario.responsible.user.id },
        myClassRole: 'responsible',
        itemCount: 2,
      });
      const publishedAt = new Date(response.body.data.publishedAt).getTime();
      expect(Math.abs(now.getTime() - publishedAt)).toBeLessThan(5000);
      await expect(stored(quiz.id)).resolves.toMatchObject({
        status: 'published',
        published_by: scenario.responsible.user.id,
        published_at: new Date(response.body.data.publishedAt),
      });
    });

    it('AC-006-US2-02 the supporting lecturer, a lecturer of another class, a student and an Admin are refused (403)', async () => {
      const quiz = await scenario.draftWithItems(1);
      const sessions = [
        scenario.supporting.session,
        scenario.outsider.session,
        scenario.lead.session,
        scenario.student.session,
        admin,
      ];
      for (const session of sessions) {
        const response = await publish(quiz.id, session).expect(403);
        expect(codeOf(response)).toBe('not_allowed');
      }
      await expect(stored(quiz.id)).resolves.toMatchObject({ status: 'draft', published_at: null });
    });

    it('AC-006-US2-03 a draft without an opening time, a closing time or a duration is refused (ck_assessments_publish_ready)', async () => {
      const missing = [{ openAt: null }, { closeAt: null }, { durationMinutes: null }];
      for (const options of missing) {
        const quiz = await scenario.draftWithItems(1, options);
        const response = await publish(quiz.id).expect(409);
        expect(response.body.error).toEqual({
          code: 'ck_assessments_publish_ready',
          message: 'The assessment needs an opening time, a closing time and a duration.',
        });
        await expect(stored(quiz.id)).resolves.toMatchObject({ status: 'draft' });
      }
    });

    it('AC-006-US2-03 a draft without any question is refused (assessments_have_items)', async () => {
      const quiz = await scenario.draft();
      const response = await publish(quiz.id).expect(409);
      expect(response.body.error).toEqual({
        code: 'assessments_have_items',
        message: 'The assessment needs at least one question.',
      });
      await expect(stored(quiz.id)).resolves.toMatchObject({ status: 'draft' });
    });

    it('AC-006-US2-05 a midterm that is a draft or pending approval is refused (assessments_need_approval)', async () => {
      const draft = await scenario.draftWithItems(1, {
        purpose: 'midterm',
        window: { recordedBy: admin.user.id },
      });
      const pending = await scenario.assessmentIn('pending_approval');
      for (const exam of [draft, pending]) {
        const response = await publish(exam.id).expect(409);
        expect(codeOf(response)).toBe('assessments_need_approval');
        await expect(stored(exam.id)).resolves.toMatchObject({ status: exam.status });
      }
    });

    it('AC-006-US2-06 a draft of a closed class is refused (assessments_class_closed)', async () => {
      const closed = await scenario.newClass(scenario.responsible.user.id);
      const quiz = await scenario.draftWithItems(1, { classId: closed.id });
      await prisma.classes.update({ where: { id: closed.id }, data: { status: 'closed' } });
      const response = await publish(quiz.id).expect(409);
      expect(codeOf(response)).toBe('assessments_class_closed');
      await expect(stored(quiz.id)).resolves.toMatchObject({ status: 'draft' });
    });

    it('AC-006-US2-07 a second publication is refused and keeps the first time (assessments_status_transition)', async () => {
      const quiz = await scenario.draftWithItems(1);
      const first = await publish(quiz.id).expect(200);
      const again = await publish(quiz.id).expect(409);
      expect(codeOf(again)).toBe('assessments_status_transition');
      const row = await stored(quiz.id);
      expect(row.published_at?.toISOString()).toBe(first.body.data.publishedAt);
      expect(row.published_by).toBe(scenario.responsible.user.id);
      const cancelled = await scenario.assessmentIn('cancelled');
      expect(codeOf(await publish(cancelled.id).expect(409))).toBe('assessments_status_transition');
    });
  });

  describe('at the same moment', () => {
    it('AC-006-US2-07 two publications at the same moment give one 200, one 409 and one set of notifications (assessments_status_transition)', async () => {
      for (let round = 0; round < 20; round += 1) {
        const quiz = await scenario.draftWithItems(1);
        const responses = await Promise.all([publish(quiz.id), publish(quiz.id)]);
        const outcome = responses
          .map(({ status, body }) => [status, body.error?.code ?? null])
          .sort(([a], [b]) => Number(a) - Number(b));
        expect(outcome).toEqual([
          [200, null],
          [409, 'assessments_status_transition'],
        ]);
        const events = await eventsOf(quiz.id);
        expect(events).toHaveLength(1);
        expect(events[0].notifications).toHaveLength(1);
        await expect(
          prisma.audit_logs.count({ where: { entity_id: quiz.id, action: 'assessment.publish' } }),
        ).resolves.toBe(1);
      }
    });
  });

  describe('frozen', () => {
    it('AC-006-US2-04 after publication every change of settings or items is refused (frozen)', async () => {
      const quiz = await scenario.draftWithItems(2);
      await publish(quiz.id).expect(200);
      const session = scenario.supporting.session;
      const before = await session.get(`/api/assessments/${quiz.id}`).expect(200);
      const [first] = before.body.data.items as { id: string }[];
      const settings = [
        { title: 'Changed' },
        { instructions: 'New' },
        { openAt: '2026-12-20T08:00:00Z' },
        { closeAt: '2027-12-20T08:00:00Z' },
        { durationMinutes: 30 },
        { maxAttempts: 2 },
      ];
      for (const body of settings) {
        const response = await session.patch(`/api/assessments/${quiz.id}`, body).expect(409);
        expect(codeOf(response)).toBe('assessment_not_draft');
      }
      const version = await scenario.approvedVersion();
      const itemCalls = [
        session.post(`/api/assessments/${quiz.id}/items`, {
          questionVersionId: version.id,
          maxMark: 1,
        }),
        session.patch(`/api/assessments/${quiz.id}/items/${first.id}`, { maxMark: 5 }),
        session.delete(`/api/assessments/${quiz.id}/items/${first.id}`),
      ];
      for (const call of itemCalls) {
        const response = await call.expect(409);
        expect(codeOf(response)).toBe('assessment_items_locked');
      }
      const after = await session.get(`/api/assessments/${quiz.id}`).expect(200);
      expect(after.body.data).toEqual(before.body.data);
    });

    it('AC-006-US2-08 a version retired after publication is still the item version with its content (retired after publication)', async () => {
      const quiz = await scenario.draftWithItems(1);
      await publish(quiz.id).expect(200);
      const read = async () =>
        (await scenario.supporting.session.get(`/api/assessments/${quiz.id}`).expect(200)).body.data
          .items[0];
      const before = await read();
      await prisma.$executeRaw`
        UPDATE question_versions SET status = 'retired' WHERE id = ${before.version.id}::uuid`;
      const after = await read();
      expect(after.version.id).toBe(before.version.id);
      expect(after.version).toMatchObject({
        prompt: before.version.prompt,
        options: before.version.options,
        status: 'retired',
      });
    });

    it('AC-006-US2-04 an item added at the same moment as the publication is either in the published set or refused (parallel add)', async () => {
      for (let round = 0; round < 10; round += 1) {
        const quiz = await scenario.draftWithItems(1);
        const version = await scenario.approvedVersion();
        const [published, added] = await Promise.all([
          publish(quiz.id),
          scenario.supporting.session.post(`/api/assessments/${quiz.id}/items`, {
            questionVersionId: version.id,
            maxMark: 1,
          }),
        ]);
        expect(published.status).toBe(200);
        const items = await prisma.assessment_items.findMany({ where: { assessment_id: quiz.id } });
        if (added.status === 201) {
          expect(items.map(({ question_version_id }) => question_version_id)).toContain(version.id);
        } else {
          expect([added.status, codeOf(added)]).toEqual([409, 'assessment_items_locked']);
          expect(items).toHaveLength(1);
        }
      }
    });
  });

  describe('notifications', () => {
    it('AC-006-US2-01 one event and one notification per active student, none for a suspended student or a lecturer (notifications)', async () => {
      const own = await scenario.newClass(scenario.responsible.user.id);
      const newStudent = () => createUser(prisma, { roles: ['STUDENT'], grantedBy: admin.user.id });
      const active = [await newStudent(), await newStudent()];
      for (const student of active) {
        await createEnrollment(prisma, {
          classId: own.id,
          studentId: student.id,
          approvedBy: admin.user.id,
        });
      }
      const suspended = await newStudent();
      const enrollment = await createEnrollment(prisma, {
        classId: own.id,
        studentId: suspended.id,
        approvedBy: admin.user.id,
      });
      await admin
        .post(`/api/enrollments/${enrollment.id}/status`, { status: 'suspended', reason: 'Test' })
        .expect(200);
      const quiz = await scenario.draftWithItems(1, { classId: own.id });
      await publish(quiz.id).expect(200);

      const events = await eventsOf(quiz.id);
      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({
        event_type: 'assessment_change',
        entity_type: 'assessment',
        actor_id: scenario.responsible.user.id,
        payload: {
          change: 'published',
          title: quiz.title,
          classId: own.id,
          openAt: quiz.open_at?.toISOString(),
          closeAt: quiz.close_at?.toISOString(),
          replacesAssessmentId: null,
        },
      });
      expect(events[0].notifications.map(({ recipient_id }) => recipient_id).sort()).toEqual(
        active.map(({ id }) => id).sort(),
      );
    });

    it('AC-006-US2-03 a refused publication writes no notification', async () => {
      const quiz = await scenario.draft();
      await publish(quiz.id).expect(409);
      await expect(eventsOf(quiz.id)).resolves.toEqual([]);
    });
  });
});
