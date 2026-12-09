import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { createAttempt, publishAssessment } from '../helpers/factories.js';
import { codeOf, createAssessmentScenario } from './helpers.js';

type Scenario = Awaited<ReturnType<typeof createAssessmentScenario>>;

interface ItemBody {
  position: number;
  maxMark: number;
  question: { id: string };
  version: { id: string };
}

const REPLACE_MESSAGE = 'Only a published assessment can be replaced.';
const CANCEL_REASON = 'Replaced by a corrected assessment';

describe('replacing a published assessment (US-3.8, feature 006)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: SignedIn;
  let scenario: Scenario;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    admin = await loginAs(app, 'admin@lms.test');
    scenario = await createAssessmentScenario(app, prisma, admin);
  }, 60_000);
  afterAll(() => app.close());

  const replace = (id: string, session: SignedIn = scenario.responsible.session) =>
    session.post(`/api/assessments/${id}/replacement`);
  const publish = (id: string) =>
    scenario.responsible.session.post(`/api/assessments/${id}/publish`);
  const read = async (id: string) =>
    (await scenario.responsible.session.get(`/api/assessments/${id}`).expect(200)).body.data;
  const stored = (id: string) => prisma.assessments.findUniqueOrThrow({ where: { id } });
  const auditOf = (ids: string[], action: string) =>
    prisma.audit_logs.findMany({ where: { entity_id: { in: ids }, action } });
  const eventsOf = (ids: string[]) =>
    prisma.notification_events.findMany({
      where: { entity_id: { in: ids }, event_type: 'assessment_change' },
    });

  /** A published weekly quiz of the class of the scenario with `count` items of 1 mark each. */
  const publishedQuiz = async (count = 2) => {
    const draft = await scenario.draftWithItems(count);
    return publishAssessment(prisma, {
      assessmentId: draft.id,
      publishedBy: scenario.responsible.user.id,
    });
  };

  describe('the replacement draft', () => {
    it('AC-006-US5-01 the responsible lecturer gets 201 with a draft linked to the original, with the same settings and items; the original stays published and points to it', async () => {
      const original = await publishedQuiz(2);
      const before = await read(original.id);
      const response = await replace(original.id).expect(201);
      const { assessment, skippedItems } = response.body.data as {
        assessment: Record<string, unknown> & { id: string; items: ItemBody[] };
        skippedItems: unknown[];
      };

      expect(skippedItems).toEqual([]);
      expect(assessment).toMatchObject({
        classId: scenario.klass.id,
        status: 'draft',
        replacesAssessmentId: original.id,
        replacedByAssessmentId: null,
        title: before.title,
        kind: before.kind,
        purpose: before.purpose,
        openAt: before.openAt,
        closeAt: before.closeAt,
        durationMinutes: before.durationMinutes,
        maxAttempts: before.maxAttempts,
        scorePolicy: before.scorePolicy,
        itemCount: 2,
        maxTotal: before.maxTotal,
        publishedAt: null,
      });
      expect(assessment.id).not.toBe(original.id);
      expect(
        assessment.items.map(({ position, maxMark, question, version }) => [
          position,
          maxMark,
          question.id,
          version.id,
        ]),
      ).toEqual(
        (before.items as ItemBody[]).map(({ position, maxMark, question, version }) => [
          position,
          maxMark,
          question.id,
          version.id,
        ]),
      );

      const after = await read(original.id);
      expect(after).toMatchObject({ status: 'published', replacedByAssessmentId: assessment.id });
      expect(after.items).toEqual(before.items);
      await expect(stored(assessment.id)).resolves.toMatchObject({
        replaces_assessment_id: original.id,
        created_by: scenario.responsible.user.id,
      });
    });

    it('AC-006-US5-01 writes one audit row assessment.replace on the original with the id of the replacement', async () => {
      const original = await publishedQuiz(1);
      const created = (await replace(original.id).expect(201)).body.data.assessment as {
        id: string;
      };
      const rows = await auditOf([original.id, created.id], 'assessment.replace');
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        actor_id: scenario.responsible.user.id,
        entity_type: 'assessment',
        entity_id: original.id,
        new_data: { replacement_id: created.id },
      });
    });

    it('AC-006-US5-03 a second replacement of the same original is refused (uq_assessments_replaces) and adds no draft and no audit row', async () => {
      const original = await publishedQuiz(1);
      const first = (await replace(original.id).expect(201)).body.data.assessment as { id: string };
      const second = await replace(original.id).expect(409);
      expect(codeOf(second)).toBe('uq_assessments_replaces');
      await expect(
        prisma.assessments.count({ where: { replaces_assessment_id: original.id } }),
      ).resolves.toBe(1);
      await expect(auditOf([original.id], 'assessment.replace')).resolves.toHaveLength(1);
      await expect(read(original.id)).resolves.toMatchObject({
        replacedByAssessmentId: first.id,
      });
    });
  });

  describe('what cannot be replaced, and by whom', () => {
    it('AC-006-US5-04 a draft, an approved exam and a cancelled assessment are refused with assessment_not_published', async () => {
      const draft = await scenario.draftWithItems(1);
      const approved = await scenario.assessmentIn('approved');
      const cancelled = await scenario.assessmentIn('cancelled');
      for (const target of [draft, approved, cancelled]) {
        const response = await replace(target.id).expect(409);
        expect(response.body.error).toEqual({
          code: 'assessment_not_published',
          message: REPLACE_MESSAGE,
        });
        await expect(
          prisma.assessments.count({ where: { replaces_assessment_id: target.id } }),
        ).resolves.toBe(0);
      }
    });

    it('AC-006-US5-05 the supporting lecturer, a lecturer of another class, a student and an Admin get 403 not_allowed and nothing is created', async () => {
      const original = await publishedQuiz(1);
      for (const session of [
        scenario.supporting.session,
        scenario.outsider.session,
        scenario.student.session,
        admin,
      ]) {
        const response = await replace(original.id, session).expect(403);
        expect(codeOf(response)).toBe('not_allowed');
      }
      await expect(
        prisma.assessments.count({ where: { replaces_assessment_id: original.id } }),
      ).resolves.toBe(0);
    });

    it('AC-006-US1-10 AC-006-US5-01 a published assessment of a class that was closed since is refused (assessments_class_closed; decided 5 Dec 2026, G21)', async () => {
      const own = await scenario.newClass(scenario.responsible.user.id);
      const draft = await scenario.draftWithItems(1, { classId: own.id });
      const original = await publishAssessment(prisma, {
        assessmentId: draft.id,
        publishedBy: scenario.responsible.user.id,
      });
      await prisma.classes.update({ where: { id: own.id }, data: { status: 'closed' } });
      const response = await replace(original.id).expect(409);
      expect(codeOf(response)).toBe('assessments_class_closed');
      await expect(
        prisma.assessments.count({ where: { replaces_assessment_id: original.id } }),
      ).resolves.toBe(0);
    });
  });

  describe('items whose question changed since the original was published', () => {
    it('AC-006-US5-06 an item whose version was retired is not copied and is listed in skippedItems', async () => {
      const original = await publishedQuiz(3);
      const items = (await read(original.id)).items as ItemBody[];
      const retired = await prisma.question_versions.findUniqueOrThrow({
        where: { id: items[1].version.id },
        include: { questions: true },
      });
      await prisma.$executeRaw`
        UPDATE question_versions SET status = 'retired' WHERE id = ${retired.id}::uuid`;

      const response = await replace(original.id).expect(201);
      const { assessment, skippedItems } = response.body.data as {
        assessment: { itemCount: number; items: ItemBody[] };
        skippedItems: { position: number; topic: string; versionNo: number }[];
      };
      expect(skippedItems).toEqual([
        { position: 2, topic: retired.questions.topic, versionNo: retired.version_no },
      ]);
      expect(assessment.itemCount).toBe(2);
      expect(assessment.items.map((item) => item.version.id)).toEqual([
        items[0].version.id,
        items[2].version.id,
      ]);
    });

    it('AC-006-US5-01 an item whose question was archived since is still copied (F7)', async () => {
      const original = await publishedQuiz(2);
      const items = (await read(original.id)).items as ItemBody[];
      await prisma.questions.update({
        where: { id: items[0].question.id },
        data: { archived_at: new Date() },
      });
      const response = await replace(original.id).expect(201);
      expect(response.body.data.skippedItems).toEqual([]);
      expect(
        (response.body.data.assessment.items as ItemBody[]).map((item) => item.question.id),
      ).toEqual(items.map((item) => item.question.id));
    });
  });

  describe('publishing the replacement', () => {
    it('AC-006-US5-02 cancels the original in the same step: exactly two audit rows, one notification about the replacement, and the attempt stays with the original', async () => {
      const original = await publishedQuiz(2);
      const enrollment = await prisma.enrollments.findFirstOrThrow({
        where: { class_id: scenario.klass.id, student_id: scenario.student.user.id },
      });
      const attempt = await createAttempt(prisma, {
        enrollmentId: enrollment.id,
        assessmentId: original.id,
      });
      const created = (await replace(original.id).expect(201)).body.data.assessment as {
        id: string;
      };

      const response = await publish(created.id).expect(200);
      expect(response.body.data).toMatchObject({ id: created.id, status: 'published' });
      await expect(stored(original.id)).resolves.toMatchObject({ status: 'cancelled' });

      const ids = [original.id, created.id];
      const publishRows = await auditOf(ids, 'assessment.publish');
      const cancelRows = await auditOf(ids, 'assessment.cancel');
      expect(publishRows.map((row) => row.entity_id)).toEqual([created.id]);
      expect(cancelRows).toHaveLength(1);
      expect(cancelRows[0]).toMatchObject({
        entity_id: original.id,
        actor_id: scenario.responsible.user.id,
        old_data: { status: 'published' },
        new_data: { status: 'cancelled' },
        reason: CANCEL_REASON,
      });

      const events = await eventsOf(ids);
      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({
        entity_id: created.id,
        payload: { change: 'published', replacesAssessmentId: original.id },
      });

      await expect(
        prisma.attempts.findUniqueOrThrow({ where: { id: attempt.id } }),
      ).resolves.toMatchObject({ assessment_id: original.id, enrollment_id: enrollment.id });
    });

    it('AC-006-US5-02 an original that was cancelled directly before is left as it is: the publication succeeds and writes no second assessment.cancel row', async () => {
      const original = await publishedQuiz(1);
      const created = (await replace(original.id).expect(201)).body.data.assessment as {
        id: string;
      };
      await scenario.responsible.session
        .post(`/api/assessments/${original.id}/cancel`, { reason: 'Wrong key' })
        .expect(200);

      await publish(created.id).expect(200);

      await expect(stored(original.id)).resolves.toMatchObject({ status: 'cancelled' });
      await expect(stored(created.id)).resolves.toMatchObject({ status: 'published' });
      const cancelRows = await auditOf([original.id, created.id], 'assessment.cancel');
      expect(cancelRows).toHaveLength(1);
      expect(cancelRows[0]).toMatchObject({ entity_id: original.id, reason: 'Wrong key' });
    });

    it('AC-006-US5-01 the replacement of a midterm copies the exam window: both times and the person who recorded it', async () => {
      const approved = await scenario.assessmentIn('approved', {
        window: { recordedBy: admin.user.id },
      });
      const original = await publishAssessment(prisma, {
        assessmentId: approved.id,
        publishedBy: scenario.responsible.user.id,
      });
      const before = await stored(original.id);
      expect(before.window_starts_at).not.toBeNull();
      expect(before.window_ends_at).not.toBeNull();
      expect(before.window_recorded_by).toBe(admin.user.id);

      const created = (await replace(original.id).expect(201)).body.data.assessment as {
        id: string;
      };

      const copy = await stored(created.id);
      expect(copy.window_starts_at).toEqual(before.window_starts_at);
      expect(copy.window_ends_at).toEqual(before.window_ends_at);
      expect(copy.window_recorded_by).toBe(admin.user.id);
    });

    it('AC-006-US5-07 the replacement of a midterm cannot be published before its own approval (assessments_need_approval), and the original stays published', async () => {
      const approved = await scenario.assessmentIn('approved', {
        window: { recordedBy: admin.user.id },
      });
      const original = await publishAssessment(prisma, {
        assessmentId: approved.id,
        publishedBy: scenario.responsible.user.id,
      });
      const created = (await replace(original.id).expect(201)).body.data.assessment as {
        id: string;
        status: string;
        purpose: string;
      };
      expect(created).toMatchObject({ status: 'draft', purpose: 'midterm' });

      const response = await publish(created.id).expect(409);
      expect(codeOf(response)).toBe('assessments_need_approval');
      await expect(stored(created.id)).resolves.toMatchObject({ status: 'draft' });
      await expect(stored(original.id)).resolves.toMatchObject({ status: 'published' });
      await expect(auditOf([original.id], 'assessment.cancel')).resolves.toEqual([]);
    });
  });
});
