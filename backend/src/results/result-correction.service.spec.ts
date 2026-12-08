import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { createTestApp } from '../../test/helpers/app.js';
import {
  addGradingAttempt,
  createGradingAssessment,
  createResult,
  createReviewRequest,
} from '../../test/helpers/factories.js';
import type { CurrentUser } from '../auth/current-user.js';
import { ApiError } from '../common/api-error.js';
import { ruleIdOf } from '../prisma/db-error.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ResultCorrectionService } from './result-correction.service.js';

/** The rule id of a refusal: the code of an ApiError of the service, or the rule of the database. */
const ruleOf = (error: unknown) => (error instanceof ApiError ? error.code : ruleIdOf(error));

describe('ResultCorrectionService.correct (feature 010, T015)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let service: ResultCorrectionService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    service = app.get(ResultCorrectionService);
  }, 60_000);
  afterAll(() => app.close());

  /**
   * An assessment of three items of 3 marks (single choice, true/false, fill in the blank; the
   * third has an approved version 2 after publication) and one submitted attempt whose first
   * result version has the marks 0, 3, 0, published by the responsible lecturer unless
   * `publish` is false.
   */
  const scenario = async (options: { publish?: boolean } = {}) => {
    const assessment = await createGradingAssessment(prisma, {
      items: [
        { type: 'single_choice', maxMark: 3 },
        { type: 'true_false', maxMark: 3 },
        { type: 'fill_blank', maxMark: 3, newerKey: { accepted: ['answer', 'other'] } },
      ],
    });
    const { lecturer_id: lecturerId } = await prisma.teaching_assignments.findFirstOrThrow({
      where: { class_id: assessment.classId, teaching_role: 'responsible', valid_to: null },
    });
    const actor: CurrentUser = {
      id: lecturerId,
      email: 'lecturer@example.test',
      fullName: 'Test lecturer',
      roles: ['LECTURER'],
      mustChangePassword: false,
      hasLocalPassword: false,
      ip: null,
    };
    const attempt = await addGradingAttempt(prisma, { assessment, answers: [] });
    const first =
      options.publish === false
        ? await createResult(prisma, { attemptId: attempt.id, marksByPosition: [0, 3, 0] })
        : await createResult(prisma, {
            attemptId: attempt.id,
            marksByPosition: [0, 3, 0],
            publishedBy: lecturerId,
          });
    return { assessment, actor, lecturerId, attemptId: attempt.id, first };
  };
  type Scenario = Awaited<ReturnType<typeof scenario>>;

  const correct = (input: Parameters<ResultCorrectionService['correct']>[1]) =>
    prisma.$transaction((tx) => service.correct(tx, input));
  const refusal = async (work: Promise<unknown>) => {
    try {
      await work;
    } catch (error) {
      return error;
    }
    throw new Error('The correction was not refused.');
  };
  const versionsOf = (attemptId: string) =>
    prisma.results.findMany({
      where: { attempt_id: attemptId },
      orderBy: { version_no: 'asc' },
      include: {
        result_item_marks: { orderBy: { assessment_items: { position: 'asc' } } },
      },
    });
  const marksOf = (version: Awaited<ReturnType<typeof versionsOf>>[number]) =>
    version.result_item_marks.map((row) => row.awarded_mark.toFixed(2));
  const reviewInput = async (s: Scenario, overrides: Record<string, unknown> = {}) => ({
    attemptId: s.attemptId,
    changes: [{ assessmentItemId: s.assessment.items[2].id, awardedMark: 3 }],
    baseVersionNo: 1,
    basis: 'review' as const,
    reviewRequestId: (await createReviewRequest(prisma, { attemptId: s.attemptId })).id,
    reason: 'The answer is accepted.',
    actor: s.actor,
    requireChange: true,
    ...overrides,
  });
  /** A regrade decision of item 3 (version 1 to version 2), as feature 010 stores it. */
  const decisionOf = async (s: Scenario) => {
    const item = s.assessment.items[2];
    return prisma.regrade_decisions.create({
      data: {
        assessment_item_id: item.id,
        from_question_version_id: item.versionId,
        to_question_version_id: item.newerVersionId!,
        reason: 'Another answer is accepted.',
        decided_by: s.lecturerId,
      },
    });
  };

  it('AC-010-US2-02 from a published version 1 with the marks 0, 3, 0 a change of item 3 to 3 creates the published version 2 with total 6, basis review, the request, the reason and the author; the other marks and all marking versions are copied', async () => {
    const s = await scenario();
    const input = await reviewInput(s);

    const outcome = await correct(input);

    expect(outcome.previous).toMatchObject({ versionNo: 1, totalMarks: 3, published: true });
    expect(outcome.created).toMatchObject({ versionNo: 2, totalMarks: 6, published: true });
    const [v1, v2] = await versionsOf(s.attemptId);
    expect(v2).toMatchObject({
      version_no: 2,
      status: 'graded',
      basis: 'review',
      review_request_id: input.reviewRequestId,
      regrade_decision_id: null,
      change_reason: 'The answer is accepted.',
      created_by: s.lecturerId,
      published_by: s.lecturerId,
    });
    expect(v2.total_marks?.toFixed(2)).toBe('6.00');
    expect(v2.published_at).toBeInstanceOf(Date);
    expect(marksOf(v2)).toEqual(['0.00', '3.00', '3.00']);
    expect(v2.result_item_marks.map((row) => row.marking_version_id)).toEqual(
      v1.result_item_marks.map((row) => row.marking_version_id),
    );
    expect(v2.result_item_marks.map((row) => row.marking_version_id)).toEqual(
      s.assessment.items.map((item) => item.versionId),
    );
  });

  it('AC-010-US2-09 version 1 is unchanged after a correction (version 1 unchanged)', async () => {
    const s = await scenario();
    const before = (await versionsOf(s.attemptId))[0];

    await correct(await reviewInput(s));

    const [v1] = await versionsOf(s.attemptId);
    expect(v1).toEqual(before);
    expect(v1.total_marks?.toFixed(2)).toBe('3.00');
    expect(marksOf(v1)).toEqual(['0.00', '3.00', '0.00']);
  });

  it('AC-010-US2-02 a correction of an unpublished version gives an unpublished version, stores markingVersionId for that item only and, with audit false, writes no result.correct row (regrade basis)', async () => {
    const s = await scenario({ publish: false });
    const decision = await decisionOf(s);

    const outcome = await correct({
      attemptId: s.attemptId,
      changes: [
        {
          assessmentItemId: s.assessment.items[2].id,
          awardedMark: 3,
          markingVersionId: s.assessment.items[2].newerVersionId!,
        },
      ],
      basis: 'regrade',
      regradeDecisionId: decision.id,
      reason: 'Another answer is accepted.',
      actor: s.actor,
      requireChange: false,
      audit: false,
    });

    expect(outcome.created).toMatchObject({ versionNo: 2, totalMarks: 6, published: false });
    const [, v2] = await versionsOf(s.attemptId);
    expect(v2).toMatchObject({
      basis: 'regrade',
      regrade_decision_id: decision.id,
      review_request_id: null,
      published_by: null,
      published_at: null,
    });
    expect(v2.result_item_marks.map((row) => row.marking_version_id)).toEqual([
      s.assessment.items[0].versionId,
      s.assessment.items[1].versionId,
      s.assessment.items[2].newerVersionId,
    ]);
    await expect(
      prisma.audit_logs.count({
        where: { entity_id: outcome.created.id, action: 'result.correct' },
      }),
    ).resolves.toBe(0);
  });

  it('AC-010-US3-02 a regrade correction without requireChange creates a version also when no mark changes (version without change)', async () => {
    const s = await scenario();
    const decision = await decisionOf(s);

    const outcome = await correct({
      attemptId: s.attemptId,
      changes: [{ assessmentItemId: s.assessment.items[2].id, awardedMark: 0 }],
      basis: 'regrade',
      regradeDecisionId: decision.id,
      reason: 'Another answer is accepted.',
      actor: s.actor,
      requireChange: false,
      audit: false,
    });

    expect(outcome.created).toMatchObject({ versionNo: 2, totalMarks: 3, published: true });
    await expect(versionsOf(s.attemptId)).resolves.toHaveLength(2);
  });

  it('AC-010-US2-08 without the flag audit one result.correct row is written with the old and new version numbers and the reason, and no mark', async () => {
    const s = await scenario();

    const outcome = await correct(await reviewInput(s));

    const rows = await prisma.audit_logs.findMany({
      where: { entity_id: outcome.created.id, action: 'result.correct' },
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      actor_id: s.lecturerId,
      entity_type: 'result',
      old_data: { result_id: outcome.previous.id, version_no: 1 },
      new_data: { version_no: 2, basis: 'review' },
      reason: 'The answer is accepted.',
    });
    expect(JSON.stringify([rows[0].old_data, rows[0].new_data])).not.toMatch(/mark|total/i);
  });

  it('AC-010-US2-08 with audit false no result.correct row is written (audit: false)', async () => {
    const s = await scenario();

    const outcome = await correct(await reviewInput(s, { audit: false }));

    await expect(
      prisma.audit_logs.count({ where: { entity_id: outcome.created.id } }),
    ).resolves.toBe(0);
  });

  it('AC-010-US2-04 an acceptance with marks equal to the current ones is refused with review_no_change and writes nothing (no change)', async () => {
    const s = await scenario();
    const input = await reviewInput(s, {
      changes: [
        { assessmentItemId: s.assessment.items[0].id, awardedMark: 0 },
        { assessmentItemId: s.assessment.items[1].id, awardedMark: 3 },
      ],
    });

    const error = await refusal(correct(input));

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ code: 'review_no_change' });
    expect((error as ApiError).getStatus()).toBe(409);
    await expect(versionsOf(s.attemptId)).resolves.toHaveLength(1);
  });

  it('AC-010-US2-02 an attempt without a result version is refused with result_not_graded', async () => {
    const s = await scenario();
    const ungraded = await addGradingAttempt(prisma, { assessment: s.assessment, answers: [] });

    const error = await refusal(
      correct({
        attemptId: ungraded.id,
        changes: [{ assessmentItemId: s.assessment.items[0].id, awardedMark: 1 }],
        basis: 'regrade',
        reason: 'No result yet.',
        actor: s.actor,
        requireChange: false,
        audit: false,
      }),
    );

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ code: 'result_not_graded' });
    expect((error as ApiError).getStatus()).toBe(409);
  });

  it('AC-010-US2-05 a mark above the maximum of its question is refused by the database rule result_item_marks_valid and no version is added', async () => {
    const s = await scenario();

    const error = await refusal(
      correct(
        await reviewInput(s, {
          changes: [{ assessmentItemId: s.assessment.items[0].id, awardedMark: 4 }],
        }),
      ),
    );

    expect(ruleOf(error)).toBe('result_item_marks_valid');
    await expect(versionsOf(s.attemptId)).resolves.toHaveLength(1);
  });

  it('AC-010-US2-05 an item of another assessment is refused by the service with result_item_marks_valid before any insert, also next to a valid change of another item', async () => {
    const s = await scenario();
    const other = await createGradingAssessment(prisma, {
      items: [{ type: 'single_choice', maxMark: 3 }],
    });
    const foreignItem = { assessmentItemId: other.items[0].id, awardedMark: 1 };
    const ownChange = { assessmentItemId: s.assessment.items[2].id, awardedMark: 3 };

    // One open request per attempt (uq_review_requests_open): both refusals use the same one.
    const input = await reviewInput(s);
    for (const changes of [[foreignItem], [ownChange, foreignItem]]) {
      const error = await refusal(correct({ ...input, changes }));
      expect(error).toBeInstanceOf(ApiError);
      expect(error).toMatchObject({ code: 'result_item_marks_valid' });
      expect((error as ApiError).getStatus()).toBe(409);
    }
    await expect(versionsOf(s.attemptId)).resolves.toHaveLength(1);
  });

  it('AC-010-US2-02 a baseVersionNo that is no longer the current version is refused with result_changed and no row; the current one creates the next version (stale version)', async () => {
    const s = await scenario();
    await createResult(prisma, {
      attemptId: s.attemptId,
      marksByPosition: [0, 3, 1],
      createdBy: s.lecturerId,
      changeReason: 'A regrading came first.',
      publishedBy: s.lecturerId,
    });
    const stale = await reviewInput(s, { baseVersionNo: 1 });

    const error = await refusal(correct(stale));

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      code: 'result_changed',
      message: 'The result was changed. Reload the page.',
    });
    expect((error as ApiError).getStatus()).toBe(409);
    await expect(versionsOf(s.attemptId)).resolves.toHaveLength(2);

    const outcome = await correct({ ...stale, baseVersionNo: 2 });
    expect(outcome.created).toMatchObject({ versionNo: 3, totalMarks: 6 });
    const [, v2, v3] = await versionsOf(s.attemptId);
    expect(marksOf(v2)).toEqual(['0.00', '3.00', '1.00']);
    expect(marksOf(v3)).toEqual(['0.00', '3.00', '3.00']);
  });
});
