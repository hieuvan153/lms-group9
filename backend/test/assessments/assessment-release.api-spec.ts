import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import {
  closeAssessmentWindow,
  createAssessment,
  createSubmittedAttempt,
} from '../helpers/factories.js';
import { holdTransaction, waitForLockWaiters } from '../helpers/locks.js';
import { codeOf, createResultsClass, type ResultsClass } from '../results/helpers.js';

const NOT_PUBLISHED = 'Only a published assessment can release responses or answers.';
const AFTER_CLOSE =
  'The correct answers of an assessed assessment can be released only after its closing time.';
const SITTINGS_OPEN =
  'The answers cannot be released yet: an attempt is still in progress or a make-up sitting has not ended.';
const DAY_MS = 24 * 3600 * 1000;

type Which = 'responses' | 'answers';

describe('releasing the responses and the answers of an assessment (US-5.4, feature 009)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: SignedIn;
  let cls: ResultsClass;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    admin = await loginAs(app, 'admin@lms.test');
    cls = await createResultsClass(app, prisma, admin);
  }, 60_000);
  afterAll(() => app.close());

  const pathOf = (id: string, which: Which) => `/api/assessments/${id}/release-${which}`;
  const release = (id: string, which: Which, session: SignedIn = cls.responsible.session) =>
    session.post(pathOf(id, which));
  const stored = (id: string) => prisma.assessments.findUniqueOrThrow({ where: { id } });
  const auditOf = (id: string, which?: Which) =>
    prisma.audit_logs.findMany({
      where: {
        entity_id: id,
        action: which ? `assessment.release_${which}` : { startsWith: 'assessment.release_' },
      },
    });
  const events = (id: string) => prisma.notification_events.count({ where: { entity_id: id } });
  /** A published practice quiz of the class (open now, closes in seven days). */
  const practice = (target: ResultsClass = cls) => target.exam.publish();
  /** A published assessed assessment, one attempt submitted, the window moved into the past. */
  const closedAssessed = async (target: ResultsClass = cls) => {
    const assessment = await target.exam.publish({ kind: 'assessed' });
    const student = await target.student();
    await createSubmittedAttempt(prisma, {
      assessmentId: assessment.id,
      enrollmentId: student.enrollment.id,
    });
    await closeAssessmentWindow(prisma, { assessmentId: assessment.id });
    return { assessment, student };
  };

  describe('the release of the responses', () => {
    it('AC-009-US5-01 the responsible lecturer gets 200 with the release time; answers stay unreleased; the person and one audit row are recorded', async () => {
      const assessment = await practice();
      const response = await release(assessment.id, 'responses').expect(200);
      expect(response.body.data).toEqual({
        id: assessment.id,
        responsesReleasedAt: expect.any(String),
        answersReleasedAt: null,
      });
      const row = await stored(assessment.id);
      expect(row.responses_released_by).toBe(cls.responsible.user.id);
      expect(row.responses_released_at!.toISOString()).toBe(response.body.data.responsesReleasedAt);
      expect(row.answers_released_at).toBeNull();
      const audit = await auditOf(assessment.id);
      expect(audit).toHaveLength(1);
      expect(audit[0]).toMatchObject({
        actor_id: cls.responsible.user.id,
        action: 'assessment.release_responses',
        entity_type: 'assessment',
        entity_id: assessment.id,
        new_data: { responses_released_at: response.body.data.responsesReleasedAt },
      });
    });

    it('AC-009-US5-07 a second call answers 200 with the same time and adds no audit row; the first release person and time stay', async () => {
      const assessment = await practice();
      const first = await release(assessment.id, 'responses').expect(200);
      const before = await stored(assessment.id);
      const again = await release(assessment.id, 'responses').expect(200);
      expect(again.body.data).toEqual(first.body.data);
      const after = await stored(assessment.id);
      expect(after.responses_released_at).toEqual(before.responses_released_at);
      expect(after.responses_released_by).toBe(before.responses_released_by);
      await expect(auditOf(assessment.id, 'responses')).resolves.toHaveLength(1);
    });
  });

  describe('the release of the answers', () => {
    it('AC-009-US5-02 AC-009-US5-08 an assessed assessment whose window is in the past and whose attempts are all submitted: 200, the person is recorded, one audit row assessment.release_answers; a second call changes nothing', async () => {
      const { assessment } = await closedAssessed();
      const response = await release(assessment.id, 'answers').expect(200);
      expect(response.body.data).toEqual({
        id: assessment.id,
        responsesReleasedAt: null,
        answersReleasedAt: expect.any(String),
      });
      const row = await stored(assessment.id);
      expect(row.answers_released_by).toBe(cls.responsible.user.id);
      expect(row.responses_released_at).toBeNull();
      const audit = await auditOf(assessment.id);
      expect(audit).toHaveLength(1);
      expect(audit[0]).toMatchObject({
        actor_id: cls.responsible.user.id,
        action: 'assessment.release_answers',
        entity_id: assessment.id,
        new_data: { answers_released_at: response.body.data.answersReleasedAt },
      });

      const again = await release(assessment.id, 'answers').expect(200);
      expect(again.body.data).toEqual(response.body.data);
      await expect(auditOf(assessment.id, 'answers')).resolves.toHaveLength(1);
    });

    it('AC-009-US5-03 an assessed assessment that is still open is refused with 409 ck_assessments_answers_after_close and its message; nothing is written', async () => {
      const assessment = await cls.exam.publish({ kind: 'assessed' });
      const response = await release(assessment.id, 'answers').expect(409);
      expect(response.body.error).toEqual({
        code: 'ck_assessments_answers_after_close',
        message: AFTER_CLOSE,
      });
      await expect(stored(assessment.id)).resolves.toMatchObject({
        answers_released_at: null,
        answers_released_by: null,
      });
      await expect(auditOf(assessment.id)).resolves.toEqual([]);
    });

    it('AC-009-US5-04 a closed assessed assessment with an attempt in progress is refused with 409 assessments_answers_sittings_open', async () => {
      const assessment = await cls.exam.publish({ kind: 'assessed' });
      const student = await cls.student();
      await createSubmittedAttempt(prisma, {
        assessmentId: assessment.id,
        enrollmentId: student.enrollment.id,
        status: 'in_progress',
      });
      await closeAssessmentWindow(prisma, { assessmentId: assessment.id });
      const response = await release(assessment.id, 'answers').expect(409);
      expect(response.body.error).toEqual({
        code: 'assessments_answers_sittings_open',
        message: SITTINGS_OPEN,
      });
      await expect(stored(assessment.id)).resolves.toMatchObject({ answers_released_at: null });
      await expect(auditOf(assessment.id)).resolves.toEqual([]);
    });

    it('AC-009-US5-04 an extra-attempt exception that has not ended refuses the release (assessments_answers_sittings_open); an unused time extension does not', async () => {
      const withExtra = await closedAssessed();
      await prisma.assessment_exceptions.create({
        data: {
          assessment_id: withExtra.assessment.id,
          enrollment_id: withExtra.student.enrollment.id,
          exception_type: 'extra_attempt',
          reason: 'Network failure',
          score_policy: 'latest',
          effective_until: new Date(Date.now() + DAY_MS),
          approved_by: cls.responsible.user.id,
        },
      });
      const refused = await release(withExtra.assessment.id, 'answers').expect(409);
      expect(codeOf(refused)).toBe('assessments_answers_sittings_open');
      await expect(stored(withExtra.assessment.id)).resolves.toMatchObject({
        answers_released_at: null,
      });

      const withTime = await closedAssessed();
      await prisma.assessment_exceptions.create({
        data: {
          assessment_id: withTime.assessment.id,
          enrollment_id: withTime.student.enrollment.id,
          exception_type: 'time_extension',
          reason: 'Slow connection',
          extra_minutes: 10,
          approved_by: cls.responsible.user.id,
        },
      });
      await release(withTime.assessment.id, 'answers').expect(200);
    });

    it('AC-009-US5-05 an open practice quiz releases the answers: 200', async () => {
      const assessment = await practice();
      const response = await release(assessment.id, 'answers').expect(200);
      expect(response.body.data).toMatchObject({
        id: assessment.id,
        responsesReleasedAt: null,
        answersReleasedAt: expect.any(String),
      });
    });
  });

  describe('what refuses a release', () => {
    it('AC-009-US5-01 a draft and a cancelled assessment are refused with 409 assessment_not_published for both releases, and nothing is written', async () => {
      const draft = await createAssessment(prisma, {
        classId: cls.klass.id,
        createdBy: cls.responsible.user.id,
      });
      const cancelled = await practice();
      await cls.responsible.session
        .post(`/api/assessments/${cancelled.id}/cancel`, { reason: 'Wrong questions' })
        .expect(200);
      for (const target of [draft, cancelled]) {
        for (const which of ['responses', 'answers'] as const) {
          const response = await release(target.id, which).expect(409);
          expect(response.body.error).toEqual({
            code: 'assessment_not_published',
            message: NOT_PUBLISHED,
          });
        }
        await expect(auditOf(target.id)).resolves.toEqual([]);
      }
      await expect(stored(draft.id)).resolves.toMatchObject({
        responses_released_at: null,
        answers_released_at: null,
      });
    });

    it('AC-009-US5-06 a closed class refuses both releases with 409 class_closed', async () => {
      const own = await createResultsClass(app, prisma, admin);
      const assessment = await practice(own);
      await prisma.classes.update({ where: { id: own.klass.id }, data: { status: 'closed' } });
      for (const which of ['responses', 'answers'] as const) {
        const response = await release(assessment.id, which, own.responsible.session).expect(409);
        expect(response.body.error).toEqual({
          code: 'class_closed',
          message: 'The class is closed. It is read-only.',
        });
      }
      await expect(stored(assessment.id)).resolves.toMatchObject({
        responses_released_at: null,
        answers_released_at: null,
      });
      await expect(auditOf(assessment.id)).resolves.toEqual([]);
    });
  });

  describe('who may release (BR16)', () => {
    it('AC-009-US5-06 the supporting lecturer, a lecturer of another class, an ended assignment, a student and an Admin get 403 not_allowed and nothing changes; no session gets 401', async () => {
      const assessment = await practice();
      const student = await cls.student();
      const callers: [string, SignedIn][] = [
        ['supporting', cls.supporting.session],
        ['other class', cls.other.lecturer.session],
        ['ended assignment', cls.ended.session],
        ['student', student.session],
        ['admin', admin],
      ];
      for (const which of ['responses', 'answers'] as const) {
        for (const [name, session] of callers) {
          const response = await release(assessment.id, which, session).expect(403);
          expect({ name, code: codeOf(response) }).toEqual({ name, code: 'not_allowed' });
        }
        await request(app.getHttpServer()).post(pathOf(assessment.id, which)).send({}).expect(401);
      }
      await expect(stored(assessment.id)).resolves.toMatchObject({
        responses_released_at: null,
        answers_released_at: null,
      });
      await expect(auditOf(assessment.id)).resolves.toEqual([]);
    });

    it('AC-009-US5-06 a random id and an id that is not a UUID get 403 not_allowed, also for the responsible lecturer', async () => {
      for (const which of ['responses', 'answers'] as const) {
        for (const id of [randomUUID(), 'not-a-uuid']) {
          const response = await release(id, which).expect(403);
          expect(codeOf(response)).toBe('not_allowed');
        }
      }
    });
  });

  it('AC-009-US5-02 no release writes a notification: neither the responses nor the answers', async () => {
    const assessment = await practice();
    await release(assessment.id, 'responses').expect(200);
    await release(assessment.id, 'answers').expect(200);
    await expect(events(assessment.id)).resolves.toBe(0);
    await expect(
      prisma.notifications.count({ where: { notification_events: { entity_id: assessment.id } } }),
    ).resolves.toBe(0);
  });

  it('AC-009-US5-01 AC-009-US5-02 the two releases of one assessment sent at the same moment both succeed and do not deadlock (plan review of 9 Dec 2026)', async () => {
    const assessment = await practice();
    // Another transaction holds the assessment row, so that both requests reach the lock together.
    const held = await holdTransaction(
      prisma,
      (tx) => tx.$queryRaw`
      SELECT id FROM assessments WHERE id = ${assessment.id}::uuid FOR NO KEY UPDATE`,
    );
    const pending = [
      release(assessment.id, 'responses').then((response) => response),
      release(assessment.id, 'answers').then((response) => response),
    ];
    try {
      await waitForLockWaiters(prisma, 2);
    } finally {
      await held.commit();
    }
    const [responses, answers] = await Promise.all(pending);

    expect({ responses: responses.status, answers: answers.status }).toEqual({
      responses: 200,
      answers: 200,
    });
    await expect(stored(assessment.id)).resolves.toMatchObject({
      responses_released_by: cls.responsible.user.id,
      answers_released_by: cls.responsible.user.id,
    });
    const row = await stored(assessment.id);
    expect(row.responses_released_at).not.toBeNull();
    expect(row.answers_released_at).not.toBeNull();
    await expect(auditOf(assessment.id, 'responses')).resolves.toHaveLength(1);
    await expect(auditOf(assessment.id, 'answers')).resolves.toHaveLength(1);
  }, 30_000);
  describe('the check inside the transaction decides (plan.md D8 step 2)', () => {
    for (const which of ['responses', 'answers'] as const) {
      it(`AC-009-US5-06 a change of the responsible lecturer that holds the class row first: the former lecturer cannot release the ${which}, and nothing is written`, async () => {
        const own = await createResultsClass(app, prisma, admin);
        const assessment = await practice(own);
        // The change of the responsible lecturer of ClassesService locks the class row (FOR NO KEY UPDATE).
        const held = await holdTransaction(prisma, async (tx) => {
          await tx.$queryRaw`
            SELECT id FROM classes WHERE id = ${own.klass.id}::uuid FOR NO KEY UPDATE`;
          const at = new Date();
          await tx.teaching_assignments.updateMany({
            where: {
              class_id: own.klass.id,
              lecturer_id: { in: [own.responsible.user.id, own.supporting.user.id] },
              valid_to: null,
            },
            data: { valid_to: at, end_reason: 'Replaced as responsible lecturer' },
          });
          await tx.teaching_assignments.create({
            data: {
              class_id: own.klass.id,
              lecturer_id: own.supporting.user.id,
              teaching_role: 'responsible',
              assigned_by: admin.user.id,
              valid_from: at,
            },
          });
        });
        // The early check, before the transaction, still sees the former lecturer as responsible.
        const releasing = release(assessment.id, which, own.responsible.session).then((r) => r);
        const outcome = await waitForLockWaiters(prisma, 1, 3000)
          .then(
            () => 'waiting' as const,
            () => 'not waiting' as const,
          )
          .finally(() => held.commit());
        const answer = await releasing;

        expect(outcome).toBe('waiting');
        expect(answer.status).toBe(403);
        expect(codeOf(answer)).toBe('not_allowed');
        await expect(stored(assessment.id)).resolves.toMatchObject({
          responses_released_at: null,
          responses_released_by: null,
          answers_released_at: null,
          answers_released_by: null,
        });
        await expect(auditOf(assessment.id)).resolves.toEqual([]);
      }, 30_000);
    }
  });
});
