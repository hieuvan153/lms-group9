import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import type { Prisma } from '../../src/generated/prisma/client.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { lockAssessmentResults } from '../../src/results/result-locks.js';
import { GradingService } from '../../src/results/grading.service.js';
import { pause } from '../attempts/helpers.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import {
  createResult,
  createReviewRequest,
  createSubmittedAttempt,
  type SubmittedAnswer,
} from '../helpers/factories.js';
import { holdTransaction, waitForLockWaitersWhile } from '../helpers/locks.js';
import { codeOf, createResultsClass, type ResultsClass } from './helpers.js';
import {
  furtherVersion,
  gradedAttempt,
  marksOf,
  plainStudent,
  regradeBody,
  versionsOf,
} from './regrade-helpers.js';

const WAIT_MS = 15_000;

describe('regrading and the operations that run at the same moment (US-5.9, feature 010)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let grading: GradingService;
  let admin: SignedIn;
  let cls: ResultsClass;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    grading = app.get(GradingService);
    admin = await loginAs(app, 'admin@lms.test');
    cls = await createResultsClass(app, prisma, admin);
  }, 60_000);
  afterAll(() => app.close());

  const regrade = (assessmentId: string, body: object) =>
    cls.responsible.session.post(`/api/assessments/${assessmentId}/regrades`, body);
  const decide = (requestId: string, body: object) =>
    cls.responsible.session.post(`/api/review-requests/${requestId}/decision`, body);

  /**
   * An assessment of three items of 2 marks (single choice, true/false, fill in the blank
   * "answer") with a version 2 of the fill-in question that also accepts "stand up" and a
   * version 2 of the single-choice question whose correct option is at position 2.
   */
  const build = async () => {
    const assessment = await cls.exam.publish();
    const items = assessment.assessment_items;
    const fillV2 = await furtherVersion(prisma, cls, assessment, 3, {
      accepted: ['answer', 'stand up'],
    });
    const choiceV2 = await furtherVersion(prisma, cls, assessment, 1, { correct: [2] });
    return { assessment, items, fillV2, choiceV2 };
  };
  type Built = Awaited<ReturnType<typeof build>>;

  /** A submitted attempt of a new student that has no result yet (the grading has not run). */
  const ungraded = async (
    assessmentId: string,
    answers: SubmittedAnswer[] = [{ position: 3, text: 'stand up' }],
  ) => {
    const student = await plainStudent(prisma, cls);
    const attempt = await createSubmittedAttempt(prisma, {
      assessmentId,
      enrollmentId: student.enrollment.id,
      answers,
    });
    return { student, attemptId: attempt.id };
  };
  const decisionCount = (assessmentId: string) =>
    prisma.regrade_decisions.count({
      where: { assessment_items: { assessment_id: assessmentId } },
    });

  describe('attempts that are graded after a regrading', () => {
    it('AC-010-US3-04 an attempt submitted after the regrading and graded by feature 008 gets version 1 with basis auto, the mark of the corrected version and the corrected version as marking version (later attempt)', async () => {
      const f = await build();
      await gradedAttempt(prisma, cls, f.assessment, {
        marks: [2, 0, 0],
        answers: [{ position: 3, text: 'stand up' }],
      });
      await regrade(f.assessment.id, regradeBody(f.items[2].id, f.fillV2.id)).expect(201);
      const later = await ungraded(f.assessment.id);

      await expect(grading.grade(later.attemptId)).resolves.toBe('graded');

      const [version] = await versionsOf(prisma, later.attemptId);
      expect(version).toMatchObject({ version_no: 1, basis: 'auto', created_by: null });
      expect(version.result_item_marks.map((row) => row.awarded_mark.toNumber())).toEqual([
        0, 0, 2,
      ]);
      expect(version.result_item_marks.map((row) => row.marking_version_id)).toEqual([
        f.items[0].question_version_id,
        f.items[1].question_version_id,
        f.fillV2.id,
      ]);
    });

    it('AC-010-US3-04 a choice answer is translated by position: the attempt graded later is marked against the corrected option (later attempt: choice)', async () => {
      const f = await build();
      await gradedAttempt(prisma, cls, f.assessment, { marks: [2, 0, 0] });
      await regrade(f.assessment.id, regradeBody(f.items[0].id, f.choiceV2.id)).expect(201);
      const first = await ungraded(f.assessment.id, [{ position: 1, optionPosition: 1 }]);
      const second = await ungraded(f.assessment.id, [{ position: 1, optionPosition: 2 }]);

      await grading.grade(first.attemptId);
      await grading.grade(second.attemptId);

      expect(await marksOf(prisma, first.attemptId, 1)).toEqual([0, 0, 0]);
      expect(await marksOf(prisma, second.attemptId, 1)).toEqual([2, 0, 0]);
    });

    it('AC-010-US3-04 an attempt graded in an assessment without a decision is unchanged: version 1 with the delivered versions (no decision)', async () => {
      const f = await build();
      const attempt = await ungraded(f.assessment.id);

      await grading.grade(attempt.attemptId);

      const [version] = await versionsOf(prisma, attempt.attemptId);
      expect(version.result_item_marks.map((row) => row.awarded_mark.toNumber())).toEqual([
        0, 0, 0,
      ]);
      expect(version.result_item_marks.map((row) => row.marking_version_id)).toEqual(
        f.items.map((item) => item.question_version_id),
      );
    });

    it('AC-010-US3-04 a grading that waits for a regrading in progress is marked with the corrected version (at the same moment: grading waits)', async () => {
      const f = await build();
      const later = await ungraded(f.assessment.id);
      const held = await holdTransaction(prisma, async (tx) => {
        await lockAssessmentResults(tx, f.assessment.id);
        await tx.$queryRaw`
          SELECT id FROM assessment_items WHERE id = ${f.items[2].id}::uuid FOR NO KEY UPDATE`;
        await tx.regrade_decisions.create({
          data: {
            assessment_item_id: f.items[2].id,
            from_question_version_id: f.items[2].question_version_id,
            to_question_version_id: f.fillV2.id,
            reason: 'The answer key was wrong.',
            decided_by: cls.responsible.user.id,
          },
        });
      });
      const grading$ = grading.grade(later.attemptId);
      let outcome: Awaited<typeof grading$>;
      try {
        await waitForLockWaitersWhile(prisma, 1, [grading$], WAIT_MS);
      } finally {
        await held.commit();
        outcome = await grading$;
      }

      expect(outcome).toBe('graded');
      const [version] = await versionsOf(prisma, later.attemptId);
      expect(version.version_no).toBe(1);
      expect(version.result_item_marks[2]).toMatchObject({ marking_version_id: f.fillV2.id });
      expect(version.result_item_marks[2].awarded_mark.toNumber()).toBe(2);
    }, 60_000);

    it('AC-010-US3-02 a regrading that waits for a grading in progress gives the graded attempt its version 2 (at the same moment: regrading waits)', async () => {
      const f = await build();
      const later = await ungraded(f.assessment.id);
      let heldTx!: Prisma.TransactionClient;
      const held = await holdTransaction(prisma, async (tx) => {
        heldTx = tx;
        await tx.$queryRaw`
          SELECT id FROM assessment_items WHERE assessment_id = ${f.assessment.id}::uuid
           ORDER BY id FOR SHARE`;
      });
      const regrading = regrade(f.assessment.id, regradeBody(f.items[2].id, f.fillV2.id)).then(
        (response) => response,
      );
      let response: Awaited<typeof regrading>;
      try {
        await waitForLockWaitersWhile(prisma, 1, [regrading], WAIT_MS);
        await createResult(heldTx, { attemptId: later.attemptId, marksByPosition: [0, 0, 0] });
      } finally {
        await held.commit();
        response = await regrading;
      }

      expect(response.status).toBe(201);
      expect(response.body.data).toMatchObject({ resultsCreated: 1, totalsChanged: 1 });
      const rows = await versionsOf(prisma, later.attemptId);
      expect(rows.map((row) => row.version_no)).toEqual([1, 2]);
      expect(rows[1]).toMatchObject({ basis: 'regrade' });
      expect(rows[1].result_item_marks.map((row) => row.awarded_mark.toNumber())).toEqual([
        0, 0, 2,
      ]);
    }, 60_000);

    it('AC-010-US3-02 a regrading while a submitted attempt has no result yet: 201, the graded attempt gets version 2 and the ungraded one is left to the grading, which uses the corrected key (attempt not graded yet)', async () => {
      const f = await build();
      const graded = await gradedAttempt(prisma, cls, f.assessment, {
        marks: [2, 0, 0],
        answers: [{ position: 3, text: 'stand up' }],
      });
      const waiting = await ungraded(f.assessment.id);

      const response = await regrade(f.assessment.id, regradeBody(f.items[2].id, f.fillV2.id));

      expect(response.status).toBe(201);
      expect(response.body.data).toMatchObject({ resultsCreated: 1, totalsChanged: 1 });
      const gradedRows = await versionsOf(prisma, graded.attemptId);
      expect(gradedRows.map((row) => row.version_no)).toEqual([1, 2]);
      expect(gradedRows[1]).toMatchObject({ basis: 'regrade' });
      await expect(decisionCount(f.assessment.id)).resolves.toBe(1);
      await expect(versionsOf(prisma, waiting.attemptId)).resolves.toEqual([]);

      await expect(grading.grade(waiting.attemptId)).resolves.toBe('graded');
      const [first] = await versionsOf(prisma, waiting.attemptId);
      expect(first).toMatchObject({ version_no: 1, basis: 'auto' });
      expect(first.result_item_marks[2]).toMatchObject({ marking_version_id: f.fillV2.id });
      expect(first.result_item_marks[2].awarded_mark.toNumber()).toBe(2);
    }, 60_000);

    it('AC-010-US3-04 the save of an answer to the regraded item in an attempt in progress is not held up by the locks of a regrading (save not held up)', async () => {
      const f = await build();
      const student = await cls.student();
      const started = await student.session
        .post(`/api/assessments/${f.assessment.id}/attempts`)
        .expect(201);
      const attemptId = started.body.data.attempt.id as string;
      const held = await holdTransaction(prisma, async (tx) => {
        await lockAssessmentResults(tx, f.assessment.id);
        await tx.$queryRaw`
          SELECT id FROM assessment_items WHERE id = ${f.items[2].id}::uuid FOR NO KEY UPDATE`;
      });
      let outcome: unknown;
      try {
        outcome = await Promise.race([
          student.session
            .put(`/api/attempts/${attemptId}/responses/${f.items[2].id}`, {
              revision: 1,
              textAnswer: 'stand up',
            })
            .then((response) => response.status),
          pause(5000).then(() => 'held up'),
        ]);
      } finally {
        await held.commit();
      }

      expect(outcome).toBe(200);
    }, 60_000);

    it('AC-010-US3-04 the first save of an answer to the regraded item is not held up by a regrading that took its item lock and waits for an attempt row (save not held up by a regrading)', async () => {
      const f = await build();
      const graded = await gradedAttempt(prisma, cls, f.assessment, {
        marks: [0, 0, 0],
        answers: [{ position: 3, text: 'stand up' }],
      });
      const student = await cls.student();
      const started = await student.session
        .post(`/api/assessments/${f.assessment.id}/attempts`)
        .expect(201);
      const attemptId = started.body.data.attempt.id as string;
      // The regrading takes the lock of the item (step 2) and then waits for the graded attempt.
      const held = await holdTransaction(prisma, async (tx) => {
        await tx.$queryRaw`SELECT id FROM attempts WHERE id = ${graded.attemptId}::uuid FOR UPDATE`;
      });
      const regrading = regrade(f.assessment.id, regradeBody(f.items[2].id, f.fillV2.id)).then(
        (response) => response.status,
      );
      let outcome: unknown;
      try {
        await waitForLockWaitersWhile(prisma, 1, [regrading], WAIT_MS);
        outcome = await Promise.race([
          student.session
            .put(`/api/attempts/${attemptId}/responses/${f.items[2].id}`, {
              revision: 1,
              textAnswer: 'stand up',
            })
            .then((response) => response.status),
          pause(4000).then(() => 'held up'),
        ]);
      } finally {
        await held.commit();
      }

      expect(outcome).toBe(200);
      await expect(regrading).resolves.toBe(201);
    }, 60_000);
  });

  describe('operations of the same assessment run one after the other (Lock order)', () => {
    /** One attempt with the result [0, 2, 0] (published) and an open review request for question 1. */
    const reviewScenario = async () => {
      const f = await build();
      const attempt = await gradedAttempt(prisma, cls, f.assessment, {
        marks: [0, 2, 0],
        answers: [{ position: 3, text: 'stand up' }],
      });
      const request = await createReviewRequest(prisma, {
        attemptId: attempt.attemptId,
        assessmentItemId: f.items[0].id,
      });
      const accept = () =>
        decide(request.id, {
          decision: 'accepted',
          note: 'Question 1 is right.',
          itemMarks: [{ assessmentItemId: f.items[0].id, awardedMark: 2 }],
          baseVersionNo: 1,
        }).then((response) => response);
      const regrading = () =>
        regrade(f.assessment.id, regradeBody(f.items[2].id, f.fillV2.id)).then(
          (response) => response,
        );
      return { ...f, attempt, request, accept, regrading };
    };

    /** Sends `first` and then `second` while a test transaction holds the results lock. */
    const inOrder = async <A, B>(
      assessmentId: string,
      first: () => Promise<A>,
      second: () => Promise<B>,
    ): Promise<[A, B]> => {
      const held = await holdTransaction(prisma, (tx) => lockAssessmentResults(tx, assessmentId));
      let one!: Promise<A>;
      let two!: Promise<B>;
      try {
        one = first();
        await waitForLockWaitersWhile(prisma, 1, [one], WAIT_MS);
        two = second();
        await waitForLockWaitersWhile(prisma, 2, [one, two], WAIT_MS);
      } finally {
        await held.commit();
      }
      return [await one, await two];
    };
    const requestRows = async (requestId: string) => ({
      request: await prisma.review_requests.findUniqueOrThrow({ where: { id: requestId } }),
      events: await prisma.notification_events.count({ where: { entity_id: requestId } }),
      audit: await prisma.audit_logs.count({
        where: { entity_id: requestId, action: 'review_request.decide' },
      }),
    });

    it('AC-010-US2-02 AC-010-US3-02 regrading first: the regrading gives version 2 and the acceptance with baseVersionNo 1 answers 409 result_changed; its request stays open without a notification or an audit row (regrading first)', async () => {
      const f = await reviewScenario();

      const [regraded, accepted] = await inOrder(f.assessment.id, f.regrading, f.accept);

      expect(regraded.status).toBe(201);
      expect(regraded.body.data).toMatchObject({ resultsCreated: 1 });
      expect(accepted.status).toBe(409);
      expect(codeOf(accepted)).toBe('result_changed');
      const rows = await versionsOf(prisma, f.attempt.attemptId);
      expect(rows.map((row) => row.version_no)).toEqual([1, 2]);
      expect(rows[1].result_item_marks.map((row) => row.awarded_mark.toNumber())).toEqual([
        0, 2, 2,
      ]);
      const after = await requestRows(f.request.id);
      expect(after.request).toMatchObject({ status: 'open', decided_by: null, closed_at: null });
      expect(after.events).toBe(0);
      expect(after.audit).toBe(0);
    }, 60_000);

    it('AC-010-US2-02 AC-010-US3-02 acceptance first: the acceptance answers 200 with version 2, then the regrading gives version 3 built from it; the accepted mark is kept and no version number is used twice (acceptance first)', async () => {
      const f = await reviewScenario();

      const [accepted, regraded] = await inOrder(f.assessment.id, f.accept, f.regrading);

      expect(accepted.status).toBe(200);
      expect(accepted.body.data).toMatchObject({ status: 'accepted', resultingVersionNo: 2 });
      expect(regraded.status).toBe(201);
      expect(regraded.body.data).toMatchObject({ resultsCreated: 1 });
      const rows = await versionsOf(prisma, f.attempt.attemptId);
      expect(rows.map((row) => row.version_no)).toEqual([1, 2, 3]);
      expect(rows[1]).toMatchObject({ basis: 'review' });
      expect(rows[2]).toMatchObject({ basis: 'regrade' });
      expect(rows[2].result_item_marks.map((row) => row.awarded_mark.toNumber())).toEqual([
        2, 2, 2,
      ]);
      expect(rows[2].result_item_marks[2].marking_version_id).toBe(f.fillV2.id);
      expect(rows[2].result_item_marks[0].marking_version_id).toBe(f.items[0].question_version_id);
    }, 60_000);

    it('AC-010-US3-02 two regradings of two different items sent at the same moment both answer 201, one after the other: the attempts end with version 3 (two regradings at once)', async () => {
      const f = await build();
      const attempts = [];
      for (let index = 0; index < 3; index += 1) {
        attempts.push(
          await gradedAttempt(prisma, cls, f.assessment, {
            marks: [2, 0, 0],
            answers: [
              { position: 1, optionPosition: 1 },
              { position: 3, text: 'stand up' },
            ],
          }),
        );
      }

      const answers = await Promise.all([
        regrade(f.assessment.id, regradeBody(f.items[0].id, f.choiceV2.id, 'Key of question 1.')),
        regrade(f.assessment.id, regradeBody(f.items[2].id, f.fillV2.id, 'Key of question 3.')),
      ]);

      expect(answers.map((answer) => answer.status)).toEqual([201, 201]);
      expect(answers.map((answer) => answer.body.data.resultsCreated)).toEqual([3, 3]);
      for (const attempt of attempts) {
        const rows = await versionsOf(prisma, attempt.attemptId);
        expect(rows.map((row) => row.version_no)).toEqual([1, 2, 3]);
        expect(rows[2].result_item_marks.map((row) => row.awarded_mark.toNumber())).toEqual([
          0, 0, 2,
        ]);
      }
      await expect(decisionCount(f.assessment.id)).resolves.toBe(2);
    });
  });

  describe('thirty attempts (plan.md Performance Goals)', () => {
    let f: Built;
    let attemptIds: string[];

    beforeAll(async () => {
      f = await build();
      attemptIds = [];
      for (let index = 0; index < 30; index += 1) {
        const attempt = await gradedAttempt(prisma, cls, f.assessment, {
          marks: [2, 0, 0],
          answers: [
            { position: 1, optionPosition: 1 },
            { position: 3, text: 'stand up' },
          ],
        });
        attemptIds.push(attempt.attemptId);
      }
    }, 180_000);

    it('AC-010-US3-02 two regradings of two different items for 30 attempts sent at the same moment both answer 201, never 409 concurrent_change and never 500, and every attempt ends with version 3 (two regradings of 30 attempts at once)', async () => {
      const answers = await Promise.all([
        regrade(f.assessment.id, regradeBody(f.items[0].id, f.choiceV2.id, 'Key of question 1.')),
        regrade(f.assessment.id, regradeBody(f.items[2].id, f.fillV2.id, 'Key of question 3.')),
      ]);

      expect(answers.map((answer) => answer.status)).toEqual([201, 201]);
      expect(answers.map((answer) => answer.body.data.resultsCreated)).toEqual([30, 30]);
      const versions = await prisma.results.groupBy({
        by: ['attempt_id'],
        where: { attempt_id: { in: attemptIds } },
        _max: { version_no: true },
        _count: { _all: true },
      });
      expect(versions).toHaveLength(30);
      for (const row of versions) {
        expect(row._max.version_no).toBe(3);
        expect(row._count._all).toBe(3);
      }
    }, 60_000);
  });
});
