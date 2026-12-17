import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { ruleIdOf } from '../../src/prisma/db-error.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { createAssessment, addAssessmentItem, createReviewRequest } from '../helpers/factories.js';
import { codeOf, createResultsClass, type ResultsClass } from './helpers.js';
import {
  furtherVersion,
  gradedAttempt,
  marksOf,
  regradeBody,
  versionsOf,
} from './regrade-helpers.js';

const REASON = 'The answer key of question 3 was wrong.';

describe('regrading after an answer-key correction (US-5.9, feature 010)', () => {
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

  const regrade = (
    assessmentId: string,
    body: object,
    session: SignedIn = cls.responsible.session,
  ) => session.post(`/api/assessments/${assessmentId}/regrades`, body);
  const listOf = (assessmentId: string) =>
    cls.responsible.session.get(`/api/assessments/${assessmentId}/regrades`);
  const decisionsOf = (assessmentId: string) =>
    prisma.regrade_decisions.findMany({
      where: { assessment_items: { assessment_id: assessmentId } },
      orderBy: { decided_at: 'asc' },
    });

  /**
   * An assessment of three items of 2 marks (single choice, true/false, fill in the blank
   * "answer") with an approved version 2 of the fill-in question that also accepts "stand up",
   * and four attempts: a (published; answered "answer"), b (published; "stand up"), c
   * (result not published; "stand up") and d (cancelled; "stand up"). All answered "stand up"
   * wrongly under version 1.
   */
  const scenario = async () => {
    const assessment = await cls.exam.publish();
    const items = assessment.assessment_items;
    const v2 = await furtherVersion(prisma, cls, assessment, 3, {
      accepted: ['answer', 'stand up'],
    });
    const a = await gradedAttempt(prisma, cls, assessment, {
      marks: [2, 0, 2],
      answers: [{ position: 3, text: 'answer' }],
    });
    const b = await gradedAttempt(prisma, cls, assessment, {
      marks: [2, 0, 0],
      answers: [{ position: 3, text: 'stand up' }],
    });
    const c = await gradedAttempt(prisma, cls, assessment, {
      marks: [0, 2, 0],
      answers: [{ position: 3, text: 'stand up' }],
      publish: false,
    });
    const d = await gradedAttempt(prisma, cls, assessment, {
      marks: [2, 2, 0],
      answers: [{ position: 3, text: 'stand up' }],
      status: 'cancelled',
    });
    return { assessment, items, v2, a, b, c, d };
  };

  describe('one regrading of the fill-in question', () => {
    let f: Awaited<ReturnType<typeof scenario>>;
    let before: {
      list: { items: Record<string, unknown>[]; decisions: unknown[] };
      options: object;
    };
    let outcome: Awaited<ReturnType<typeof regrade>>;

    beforeAll(async () => {
      f = await scenario();
      before = {
        list: (await listOf(f.assessment.id).expect(200)).body.data,
        options: (
          await cls.responsible.session
            .get(`/api/assessment-items/${f.items[2].id}/regrade-options`)
            .expect(200)
        ).body.data,
      };
      outcome = await regrade(f.assessment.id, regradeBody(f.items[2].id, f.v2.id, REASON));
    }, 60_000);

    it('AC-010-US3-01 the list shows the three items with the version in use 1 and no decision (list)', () => {
      const { items, decisions } = before.list;
      expect(decisions).toEqual([]);
      expect(items).toHaveLength(3);
      expect(items.map((item) => item.position)).toEqual([1, 2, 3]);
      expect(items[0]).toEqual({
        assessmentItemId: f.items[0].id,
        position: 1,
        maxMark: 2,
        questionType: 'single_choice',
        prompt: f.items[0].question_versions.prompt,
        deliveredVersionNo: 1,
        versionInUseNo: 1,
      });
      expect(items.map((item) => item.questionType)).toEqual([
        'single_choice',
        'true_false',
        'fill_blank',
      ]);
      for (const item of items)
        expect(item).toMatchObject({ deliveredVersionNo: 1, versionInUseNo: 1 });
    });

    it('AC-010-US3-01 the options of the fill-in item show the version in use and one candidate with their keys (options)', () => {
      const data = before.options as {
        item: { assessmentItemId: string; position: number };
        inUse: Record<string, unknown>;
        candidates: Record<string, unknown>[];
      };
      expect(data.item).toMatchObject({ assessmentItemId: f.items[2].id, position: 3 });
      expect(data.inUse).toMatchObject({
        questionVersionId: f.items[2].question_version_id,
        versionNo: 1,
        questionType: 'fill_blank',
        prompt: f.items[2].question_versions.prompt,
        options: [],
        acceptedAnswers: ['answer'],
        caseSensitive: expect.any(Boolean),
        normalizeWhitespace: expect.any(Boolean),
        reviewedAt: expect.any(String),
      });
      expect(data.candidates).toHaveLength(1);
      expect(data.candidates[0]).toMatchObject({
        questionVersionId: f.v2.id,
        versionNo: 2,
        questionType: 'fill_blank',
        options: [],
      });
      expect([...(data.candidates[0].acceptedAnswers as string[])].sort()).toEqual([
        'answer',
        'stand up',
      ]);
    });

    it('AC-010-US3-01 the options of a choice item show the key with the correct option marked and no candidate (choice options)', async () => {
      const { body } = await cls.responsible.session
        .get(`/api/assessment-items/${f.items[0].id}/regrade-options`)
        .expect(200);
      expect(body.data.candidates).toEqual([]);
      const options = body.data.inUse.options as { position: number; isCorrect: boolean }[];
      expect(options).toHaveLength(4);
      expect(options.filter((option) => option.isCorrect).map((option) => option.position)).toEqual(
        [1],
      );
      expect(body.data.inUse.acceptedAnswers).toEqual([]);
    });

    it('AC-010-US3-01 AC-010-US3-02 the answer is 201 with the decision and the counts (decision row)', async () => {
      expect(outcome.status).toBe(201);
      const [row] = await decisionsOf(f.assessment.id);
      expect(outcome.body.data).toEqual({
        decision: {
          id: row.id,
          item: { assessmentItemId: f.items[2].id, position: 3 },
          fromVersionNo: 1,
          toVersionNo: 2,
          reason: REASON,
          decidedBy: { id: cls.responsible.user.id, fullName: 'Test user' },
          decidedAt: row.decided_at.toISOString(),
          resultsCreated: 3,
        },
        resultsCreated: 3,
        totalsChanged: 2,
      });
    });

    it('AC-010-US3-01 the decision is recorded with the version in use, the corrected version, the reason and the lecturer (decision row)', async () => {
      const rows = await decisionsOf(f.assessment.id);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        assessment_item_id: f.items[2].id,
        from_question_version_id: f.items[2].question_version_id,
        to_question_version_id: f.v2.id,
        reason: REASON,
        decided_by: cls.responsible.user.id,
      });
    });

    it('AC-010-US3-02 each graded attempt gets version 2 with the regrade cause, the reason and the corrected version for that question only (versions)', async () => {
      const [decision] = await decisionsOf(f.assessment.id);
      for (const attempt of [f.a, f.b, f.c]) {
        const [v1, v2] = await versionsOf(prisma, attempt.attemptId);
        expect(v2).toMatchObject({
          version_no: 2,
          status: 'graded',
          basis: 'regrade',
          regrade_decision_id: decision.id,
          review_request_id: null,
          change_reason: REASON,
          created_by: cls.responsible.user.id,
        });
        expect(v2.result_item_marks.map((row) => row.marking_version_id)).toEqual([
          f.items[0].question_version_id,
          f.items[1].question_version_id,
          f.v2.id,
        ]);
        expect(v2.result_item_marks.slice(0, 2).map((row) => row.awarded_mark.toFixed(2))).toEqual(
          v1.result_item_marks.slice(0, 2).map((row) => row.awarded_mark.toFixed(2)),
        );
      }
      expect(await marksOf(prisma, f.a.attemptId, 2)).toEqual([2, 0, 2]);
      expect(await marksOf(prisma, f.b.attemptId, 2)).toEqual([2, 0, 2]);
      expect(await marksOf(prisma, f.c.attemptId, 2)).toEqual([0, 2, 2]);
    });

    it('AC-010-US3-02 the totals of b and c rise and the total of a stays, also with a new version (versions)', async () => {
      const totals = async (attemptId: string) =>
        (await versionsOf(prisma, attemptId)).map((row) => row.total_marks?.toFixed(2));
      expect(await totals(f.a.attemptId)).toEqual(['4.00', '4.00']);
      expect(await totals(f.b.attemptId)).toEqual(['2.00', '4.00']);
      expect(await totals(f.c.attemptId)).toEqual(['2.00', '4.00']);
    });

    it('AC-010-US3-03 the new versions of the published results are published at once and the new version of the unpublished result is not (published)', async () => {
      for (const attempt of [f.a, f.b]) {
        const [, v2] = await versionsOf(prisma, attempt.attemptId);
        expect(v2.published_by).toBe(cls.responsible.user.id);
        expect(v2.published_at).toBeInstanceOf(Date);
      }
      const [, c2] = await versionsOf(prisma, f.c.attemptId);
      expect(c2.published_by).toBeNull();
      expect(c2.published_at).toBeNull();
    });

    it('AC-010-US3-05 the cancelled attempt gets no new version (cancelled attempt)', async () => {
      const rows = await versionsOf(prisma, f.d.attemptId);
      expect(rows).toHaveLength(1);
      expect(rows[0].total_marks?.toFixed(2)).toBe('4.00');
    });

    it('AC-010-US3-03 only the student whose published total changed is notified, without a mark (notification)', async () => {
      const events = await prisma.notification_events.findMany({
        where: {
          event_type: 'result_corrected',
          entity_id: { in: [f.a, f.b, f.c, f.d].map((attempt) => attempt.attemptId) },
        },
        include: { notifications: true },
      });
      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({
        entity_type: 'attempt',
        entity_id: f.b.attemptId,
        actor_id: cls.responsible.user.id,
      });
      expect(events[0].payload).toEqual({
        title: f.assessment.title,
        classId: cls.klass.id,
        assessmentId: f.assessment.id,
        attemptId: f.b.attemptId,
        cause: 'regrade',
      });
      expect(events[0].notifications.map((n) => n.recipient_id)).toEqual([f.b.student.user.id]);
    });

    it('AC-010-US3-10 one audit row regrade.decide without a mark, and no result.correct row (audit)', async () => {
      const [decision] = await decisionsOf(f.assessment.id);
      const rows = await prisma.audit_logs.findMany({
        where: { entity_id: decision.id, action: 'regrade.decide' },
      });
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        actor_id: cls.responsible.user.id,
        entity_type: 'regrade_decision',
        new_data: {
          assessment_item_id: f.items[2].id,
          from_question_version_id: f.items[2].question_version_id,
          to_question_version_id: f.v2.id,
          results_created: 3,
        },
        reason: REASON,
      });
      expect(JSON.stringify([rows[0].old_data, rows[0].new_data])).not.toMatch(
        /mark|total|awarded/i,
      );
      const newResults = await prisma.results.findMany({
        where: {
          attempt_id: { in: [f.a, f.b, f.c].map((attempt) => attempt.attemptId) },
          version_no: 2,
        },
        select: { id: true },
      });
      await expect(
        prisma.audit_logs.count({
          where: { action: 'result.correct', entity_id: { in: newResults.map(({ id }) => id) } },
        }),
      ).resolves.toBe(0);
    });

    it('AC-010-US3-01 afterwards the version in use is 2 and the decision is listed with the number of results (list after)', async () => {
      const { body } = await listOf(f.assessment.id).expect(200);
      expect(
        body.data.items.map((item: { versionInUseNo: number }) => item.versionInUseNo),
      ).toEqual([1, 1, 2]);
      expect(body.data.decisions).toHaveLength(1);
      expect(body.data.decisions[0]).toMatchObject({
        item: { assessmentItemId: f.items[2].id, position: 3 },
        fromVersionNo: 1,
        toVersionNo: 2,
        reason: REASON,
        decidedBy: { id: cls.responsible.user.id },
        decidedAt: expect.any(String),
        resultsCreated: 3,
      });
      const options = await cls.responsible.session
        .get(`/api/assessment-items/${f.items[2].id}/regrade-options`)
        .expect(200);
      expect(options.body.data.inUse.versionNo).toBe(2);
      expect(options.body.data.candidates.map((c: { versionNo: number }) => c.versionNo)).toEqual([
        1,
      ]);
    });

    it('AC-010-US3-06 the lecturer sees the delivered question text and the accepted answers of the corrected version (attempt view)', async () => {
      const { body } = await cls.responsible.session
        .get(`/api/attempts/${f.b.attemptId}/result`)
        .expect(200);
      const item = body.data.items[2];
      expect(item).toMatchObject({
        position: 3,
        prompt: f.items[2].question_versions.prompt,
        markingVersionNo: 2,
        awardedMark: 2,
      });
      expect(item.prompt).not.toBe(f.v2.prompt);
      expect([...item.acceptedAnswers].sort()).toEqual(['answer', 'stand up']);
      expect(body.data.versions[0]).toMatchObject({
        versionNo: 2,
        basis: 'regrade',
        changeReason: REASON,
        totalMarks: 4,
      });
    });
  });

  describe('refusals and the chain of regradings', () => {
    it('AC-010-US3-07 the version already in use answers 409 ck_regrade_decisions_versions and nothing is written (refusals: same version)', async () => {
      const assessment = await cls.exam.publish();
      const [item] = assessment.assessment_items;
      await gradedAttempt(prisma, cls, assessment, { marks: [2, 0, 0] });

      const response = await regrade(
        assessment.id,
        regradeBody(item.id, item.question_version_id),
      ).expect(409);

      expect(codeOf(response)).toBe('ck_regrade_decisions_versions');
      expect(response.body.error.message).toBe('This version is already used for marking.');
      await expect(decisionsOf(assessment.id)).resolves.toEqual([]);
    });

    it('AC-010-US3-07 a draft version, a retired version and a version of another question answer 409 regrade_decisions_versions, whatever the type of the other question (refusals: not approved or another question)', async () => {
      const assessment = await cls.exam.publish();
      const [choice] = assessment.assessment_items;
      const attempt = await gradedAttempt(prisma, cls, assessment, { marks: [2, 0, 0] });
      const draft = await prisma.question_versions.create({
        data: {
          question_id: choice.question_id,
          version_no: 2,
          question_type: 'single_choice',
          prompt: 'A draft version',
          created_by: cls.responsible.user.id,
        },
      });
      const retired = await furtherVersion(prisma, cls, assessment, 1, { correct: [2] });
      await prisma.question_versions.update({
        where: { id: retired.id },
        data: { status: 'retired' },
      });
      const otherQuestion = await furtherVersion(prisma, cls, assessment, 3, {
        accepted: ['answer', 'stand up'],
      });

      for (const toId of [draft.id, retired.id, otherQuestion.id]) {
        const response = await regrade(assessment.id, regradeBody(choice.id, toId)).expect(409);
        expect({ toId, code: codeOf(response) }).toEqual({
          toId,
          code: 'regrade_decisions_versions',
        });
        expect(response.body.error.message).toBe(
          'The corrected version must be an approved version of the same question.',
        );
      }
      await expect(decisionsOf(assessment.id)).resolves.toEqual([]);
      await expect(versionsOf(prisma, attempt.attemptId)).resolves.toHaveLength(1);
    });

    it('AC-010-US3-07 an approved version of the question with another type or another number of options answers 409 regrade_version_mismatch (refusals: mismatch)', async () => {
      const assessment = await cls.exam.publish();
      const [choice, , fill] = assessment.assessment_items;
      await gradedAttempt(prisma, cls, assessment, { marks: [2, 0, 0] });
      const otherType = await furtherVersion(
        prisma,
        cls,
        assessment,
        1,
        { correct: [1] },
        {
          type: 'true_false',
        },
      );
      const fiveOptions = await furtherVersion(
        prisma,
        cls,
        assessment,
        1,
        { correct: [2] },
        {
          options: 5,
        },
      );
      const choiceForFill = await furtherVersion(
        prisma,
        cls,
        assessment,
        3,
        { correct: [1] },
        {
          type: 'single_choice',
        },
      );

      for (const [item, version] of [
        [choice, otherType],
        [choice, fiveOptions],
        [fill, choiceForFill],
      ] as const) {
        const response = await regrade(assessment.id, regradeBody(item.id, version.id)).expect(409);
        expect(codeOf(response)).toBe('regrade_version_mismatch');
      }
      await expect(decisionsOf(assessment.id)).resolves.toEqual([]);
    });

    it('AC-010-US3-07 a draft assessment and a cancelled assessment answer 409 assessment_not_published and nothing is written (refusals: not published)', async () => {
      const source = await cls.exam.publish();
      const [item] = source.assessment_items;
      const further = await furtherVersion(prisma, cls, source, 1, { correct: [2] });
      const draft = await createAssessment(prisma, {
        classId: cls.klass.id,
        createdBy: cls.responsible.user.id,
      });
      const draftItem = await addAssessmentItem(prisma, {
        assessmentId: draft.id,
        questionVersionId: item.question_version_id,
        maxMark: 2,
      });
      const draftResponse = await regrade(draft.id, regradeBody(draftItem.id, further.id)).expect(
        409,
      );
      expect(codeOf(draftResponse)).toBe('assessment_not_published');

      const cancelled = await cls.exam.publish();
      const cancelledItem = cancelled.assessment_items[0];
      const cancelledVersion = await furtherVersion(prisma, cls, cancelled, 1, { correct: [2] });
      await cls.responsible.session
        .post(`/api/assessments/${cancelled.id}/cancel`, { reason: 'The key was wrong.' })
        .expect(200);
      const cancelledResponse = await regrade(
        cancelled.id,
        regradeBody(cancelledItem.id, cancelledVersion.id),
      ).expect(409);
      expect(codeOf(cancelledResponse)).toBe('assessment_not_published');

      await expect(decisionsOf(draft.id)).resolves.toEqual([]);
      await expect(decisionsOf(cancelled.id)).resolves.toEqual([]);
    });

    it('AC-010-US3-07 an item of another assessment answers 403 not_allowed and nothing is written (refusals: foreign item)', async () => {
      const assessment = await cls.exam.publish();
      const other = await cls.exam.publish();
      const further = await furtherVersion(prisma, cls, other, 1, { correct: [2] });

      const response = await regrade(
        assessment.id,
        regradeBody(other.assessment_items[0].id, further.id),
      ).expect(403);

      expect(codeOf(response)).toBe('not_allowed');
      await expect(decisionsOf(other.id)).resolves.toEqual([]);
    });

    it('AC-010-US3-07 a body that does not fit answers 400 validation_failed (refusals: 400)', async () => {
      const assessment = await cls.exam.publish();
      const [item] = assessment.assessment_items;
      const further = await furtherVersion(prisma, cls, assessment, 1, { correct: [2] });
      const valid = regradeBody(item.id, further.id);
      const bodies: object[] = [
        { assessmentItemId: item.id, toQuestionVersionId: further.id },
        { ...valid, reason: '   ' },
        { ...valid, reason: 'a'.repeat(2001) },
        { ...valid, assessmentItemId: 'not-a-uuid' },
        { ...valid, toQuestionVersionId: 'not-a-uuid' },
        { assessmentItemId: item.id, reason: 'No version.' },
      ];
      for (const body of bodies) {
        const response = await regrade(assessment.id, body);
        expect({ body, status: response.status }).toEqual({ body, status: 400 });
        expect(codeOf(response)).toBe('validation_failed');
      }
      await expect(decisionsOf(assessment.id)).resolves.toEqual([]);
    });

    it('AC-010-US3-02 an attempt that was submitted automatically and graded gets its version 2 with the corrected mark, as a submitted one does (auto_submitted)', async () => {
      const assessment = await cls.exam.publish({ closeInSeconds: 6 });
      const [, , fill] = assessment.assessment_items;
      const v2 = await furtherVersion(prisma, cls, assessment, 3, {
        accepted: ['answer', 'stand up'],
      });
      const answers = [{ position: 3, text: 'stand up' }];
      const manual = await gradedAttempt(prisma, cls, assessment, { marks: [0, 0, 0], answers });
      const automatic = await gradedAttempt(prisma, cls, assessment, {
        marks: [0, 0, 0],
        answers,
        status: 'auto_submitted',
      });

      const answer = await regrade(assessment.id, regradeBody(fill.id, v2.id)).expect(201);

      expect(answer.body.data.resultsCreated).toBe(2);
      expect(await marksOf(prisma, manual.attemptId, 2)).toEqual([0, 0, 2]);
      expect(await versionsOf(prisma, automatic.attemptId)).toHaveLength(2);
      expect(await marksOf(prisma, automatic.attemptId, 2)).toEqual([0, 0, 2]);
    }, 20_000);

    it('AC-010-US3-08 a second regrading starts from version 2 and gives every graded attempt version 3 (chain)', async () => {
      const assessment = await cls.exam.publish();
      const [, , fill] = assessment.assessment_items;
      const v2 = await furtherVersion(prisma, cls, assessment, 3, {
        accepted: ['answer', 'stand up'],
      });
      const v3 = await furtherVersion(prisma, cls, assessment, 3, {
        accepted: ['answer', 'stand up', 'standup'],
      });
      const a = await gradedAttempt(prisma, cls, assessment, {
        marks: [2, 0, 0],
        answers: [{ position: 3, text: 'standup' }],
      });
      const b = await gradedAttempt(prisma, cls, assessment, {
        marks: [0, 0, 0],
        answers: [{ position: 3, text: 'stand up' }],
      });
      await regrade(assessment.id, regradeBody(fill.id, v2.id, 'First correction.')).expect(201);
      expect(await marksOf(prisma, a.attemptId, 2)).toEqual([2, 0, 0]);

      const second = await regrade(
        assessment.id,
        regradeBody(fill.id, v3.id, 'Second correction.'),
      );

      expect(second.status).toBe(201);
      expect(second.body.data).toMatchObject({
        decision: { fromVersionNo: 2, toVersionNo: 3, reason: 'Second correction.' },
        resultsCreated: 2,
        totalsChanged: 1,
      });
      const [first, last] = await decisionsOf(assessment.id);
      expect(first).toMatchObject({
        from_question_version_id: fill.question_version_id,
        to_question_version_id: v2.id,
      });
      expect(last).toMatchObject({
        from_question_version_id: v2.id,
        to_question_version_id: v3.id,
      });
      for (const attempt of [a, b]) {
        const rows = await versionsOf(prisma, attempt.attemptId);
        expect(rows.map((row) => row.version_no)).toEqual([1, 2, 3]);
        expect(rows[2].result_item_marks[2].marking_version_id).toBe(v3.id);
      }
      expect(await marksOf(prisma, a.attemptId, 3)).toEqual([2, 0, 2]);
      expect(await marksOf(prisma, b.attemptId, 3)).toEqual([0, 0, 2]);
    });

    it('AC-010-US3-04 a choice question regraded to a version whose correct option is at another position changes the marks by position (choice by position)', async () => {
      const assessment = await cls.exam.publish();
      const [choice] = assessment.assessment_items;
      const v2 = await furtherVersion(prisma, cls, assessment, 1, { correct: [2] });
      const first = await gradedAttempt(prisma, cls, assessment, {
        marks: [2, 0, 0],
        answers: [{ position: 1, optionPosition: 1 }],
      });
      const second = await gradedAttempt(prisma, cls, assessment, {
        marks: [0, 0, 0],
        answers: [{ position: 1, optionPosition: 2 }],
      });
      const none = await gradedAttempt(prisma, cls, assessment, { marks: [0, 0, 0] });

      await regrade(assessment.id, regradeBody(choice.id, v2.id)).expect(201);

      expect(await marksOf(prisma, first.attemptId, 2)).toEqual([0, 0, 0]);
      expect(await marksOf(prisma, second.attemptId, 2)).toEqual([2, 0, 0]);
      expect(await marksOf(prisma, none.attemptId, 2)).toEqual([0, 0, 0]);
    });

    it('AC-010-US3-11 a direct update or delete of a decision is refused with regrade_decisions_append_only (append-only)', async () => {
      const assessment = await cls.exam.publish();
      const [item] = assessment.assessment_items;
      const v2 = await furtherVersion(prisma, cls, assessment, 1, { correct: [2] });
      await gradedAttempt(prisma, cls, assessment, { marks: [2, 0, 0] });
      await regrade(assessment.id, regradeBody(item.id, v2.id)).expect(201);
      const [row] = await decisionsOf(assessment.id);

      const caught = async (work: Promise<unknown>) =>
        work.then(
          () => undefined,
          (error: unknown) => ruleIdOf(error),
        );
      expect(
        await caught(
          prisma.$executeRaw`UPDATE regrade_decisions SET reason = 'x' WHERE id = ${row.id}::uuid`,
        ),
      ).toBe('regrade_decisions_append_only');
      expect(
        await caught(prisma.$executeRaw`DELETE FROM regrade_decisions WHERE id = ${row.id}::uuid`),
      ).toBe('regrade_decisions_append_only');
      await expect(decisionsOf(assessment.id)).resolves.toHaveLength(1);
    });
  });

  describe('multiple answers (T063)', () => {
    /** Single choice, then a multiple-answer item of four options; delivered key: positions 1 and 3. */
    const multipleScenario = async () => {
      const assessment = await cls.exam.publish({
        singleChoiceItems: 1,
        multipleChoiceItem: true,
      });
      const [, multiple] = assessment.assessment_items;
      const tick = (...optionPositions: number[]) => [{ position: 2, optionPositions }];
      const x = await gradedAttempt(prisma, cls, assessment, {
        marks: [0, 0],
        answers: tick(1, 2),
      });
      const y = await gradedAttempt(prisma, cls, assessment, {
        marks: [0, 2],
        answers: tick(1, 3),
      });
      const z = await gradedAttempt(prisma, cls, assessment, { marks: [0, 0], answers: tick(1) });
      return { assessment, multiple, x, y, z };
    };

    it('AC-010-US3-12 a corrected key at other positions gives the full mark to the attempt that ticked exactly the new set and 0 to the others, no partial mark (multiple answers)', async () => {
      const f = await multipleScenario();
      const v2 = await furtherVersion(prisma, cls, f.assessment, 2, { correct: [1, 2] });

      const response = await regrade(f.assessment.id, regradeBody(f.multiple.id, v2.id));

      expect(response.status).toBe(201);
      expect(response.body.data).toMatchObject({ resultsCreated: 3, totalsChanged: 2 });
      expect(await marksOf(prisma, f.x.attemptId, 2)).toEqual([0, 2]);
      expect(await marksOf(prisma, f.y.attemptId, 2)).toEqual([0, 0]);
      expect(await marksOf(prisma, f.z.attemptId, 2)).toEqual([0, 0]);
      const [, x2] = await versionsOf(prisma, f.x.attemptId);
      expect(x2.result_item_marks[1].marking_version_id).toBe(v2.id);
    });

    it('AC-010-US3-12 a corrected version with five options answers 409 regrade_version_mismatch and nothing is written (multiple answers: option count)', async () => {
      const f = await multipleScenario();
      const five = await furtherVersion(
        prisma,
        cls,
        f.assessment,
        2,
        { correct: [1, 2] },
        {
          options: 5,
        },
      );

      const response = await regrade(f.assessment.id, regradeBody(f.multiple.id, five.id)).expect(
        409,
      );

      expect(codeOf(response)).toBe('regrade_version_mismatch');
      await expect(decisionsOf(f.assessment.id)).resolves.toEqual([]);
      await expect(versionsOf(prisma, f.x.attemptId)).resolves.toHaveLength(1);
    });
  });

  describe('every version stays readable (SC-003)', () => {
    it('AC-010-US2-09 after a review correction and a regrading versions 1, 2 and 3 are readable with their totals and reasons and versions 1 and 2 are unchanged (versions)', async () => {
      const assessment = await cls.exam.publish();
      const [, , fill] = assessment.assessment_items;
      const v2 = await furtherVersion(prisma, cls, assessment, 3, {
        accepted: ['answer', 'stand up'],
      });
      const attempt = await gradedAttempt(prisma, cls, assessment, {
        marks: [0, 0, 0],
        answers: [{ position: 3, text: 'stand up' }],
      });
      const request = await createReviewRequest(prisma, {
        attemptId: attempt.attemptId,
        assessmentItemId: assessment.assessment_items[1].id,
      });
      await cls.responsible.session
        .post(`/api/review-requests/${request.id}/decision`, {
          decision: 'accepted',
          note: 'Question 2 was right.',
          itemMarks: [{ assessmentItemId: assessment.assessment_items[1].id, awardedMark: 2 }],
          baseVersionNo: 1,
        })
        .expect(200);
      const snapshot = await versionsOf(prisma, attempt.attemptId);
      expect(snapshot).toHaveLength(2);

      await regrade(assessment.id, regradeBody(fill.id, v2.id, REASON)).expect(201);

      const after = await versionsOf(prisma, attempt.attemptId);
      expect(after).toHaveLength(3);
      expect(after.slice(0, 2)).toEqual(snapshot);
      const { body } = await cls.responsible.session
        .get(`/api/attempts/${attempt.attemptId}/result`)
        .expect(200);
      expect(
        body.data.versions.map(
          (v: {
            versionNo: number;
            totalMarks: number;
            basis: string;
            changeReason: string | null;
          }) => [v.versionNo, v.totalMarks, v.basis, v.changeReason],
        ),
      ).toEqual([
        [3, 4, 'regrade', REASON],
        [2, 2, 'review', 'Question 2 was right.'],
        [1, 0, 'auto', null],
      ]);
    });
  });

  describe('thirty attempts (SC-004)', () => {
    it('AC-010-US3-02 a regrading of one question for 30 graded attempts finishes within 10 seconds and 30 of 30 current versions carry the corrected version (30 attempts)', async () => {
      const assessment = await cls.exam.publish();
      const [, , fill] = assessment.assessment_items;
      const v2 = await furtherVersion(prisma, cls, assessment, 3, {
        accepted: ['answer', 'stand up'],
      });
      const attempts = [];
      for (let index = 0; index < 30; index += 1) {
        attempts.push(
          await gradedAttempt(prisma, cls, assessment, {
            marks: [2, 0, 0],
            answers: [{ position: 3, text: 'stand up' }],
          }),
        );
      }

      const started = Date.now();
      const response = await regrade(assessment.id, regradeBody(fill.id, v2.id));
      const elapsed = Date.now() - started;

      expect(response.status).toBe(201);
      expect(response.body.data).toMatchObject({ resultsCreated: 30, totalsChanged: 30 });
      expect(elapsed).toBeLessThan(10_000);
      const current = await prisma.$queryRaw<{ marking_version_id: string }[]>`
        SELECT m.marking_version_id
          FROM v_current_results cr
          JOIN result_item_marks m ON m.result_id = cr.id
         WHERE cr.attempt_id = ANY(${attempts.map((a) => a.attemptId)}::uuid[])
           AND m.assessment_item_id = ${fill.id}::uuid`;
      expect(current).toHaveLength(30);
      expect(current.every((row) => row.marking_version_id === v2.id)).toBe(true);
    }, 120_000);
  });
});
