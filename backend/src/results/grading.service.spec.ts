import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createFinalizedAttempt,
  finalizeAttemptRow,
  type GradingItem,
} from '../../test/helpers/factories.js';
import { ruleIdOf } from '../prisma/db-error.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { GradingService } from './grading.service.js';

describe('GradingService.grade', () => {
  const prisma = new PrismaService(new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }));
  const grading = new GradingService(prisma);

  beforeAll(() => prisma.$connect());
  afterAll(() => prisma.$disconnect());

  /** The results of an attempt with their item marks in the order of the items. */
  const resultsOf = (attemptId: string) =>
    prisma.results.findMany({
      where: { attempt_id: attemptId },
      include: {
        result_item_marks: { orderBy: { assessment_items: { position: 'asc' } } },
      },
    });
  const marksOf = (results: Awaited<ReturnType<typeof resultsOf>>) =>
    results[0].result_item_marks.map((row) => row.awarded_mark.toFixed(2));

  const choiceItems: GradingItem[] = [
    { type: 'single_choice', maxMark: 2, key: { correct: [1] }, answer: { option: 1 } },
    { type: 'true_false', maxMark: 1, key: { correct: [1] }, answer: { option: 2 } },
  ];

  it('AC-008-US1-01 AC-008-US3-07 graded: one result version 1 by the system, a mark per item, total = sum, not published', async () => {
    const { attempt, assessment } = await createFinalizedAttempt(prisma, { items: choiceItems });

    await expect(grading.grade(attempt.id)).resolves.toBe('graded');

    const results = await resultsOf(attempt.id);
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({
      version_no: 1,
      status: 'graded',
      basis: 'auto',
      created_by: null,
      change_reason: null,
      regrade_decision_id: null,
      review_request_id: null,
      reviewed_by: null,
      reviewed_at: null,
      published_by: null,
      published_at: null,
    });
    expect(results[0].total_marks?.toFixed(2)).toBe('2.00');
    expect(marksOf(results)).toEqual(['2.00', '0.00']);
    expect(results[0].result_item_marks.map((row) => row.marking_version_id)).toEqual(
      assessment.items.map((item) => item.versionId),
    );
  });

  it('AC-008-US1-02 auto_submitted: an attempt submitted at its deadline is graded the same way', async () => {
    const { attempt } = await createFinalizedAttempt(prisma, {
      items: choiceItems,
      status: 'auto_submitted',
    });
    expect(attempt.status).toBe('auto_submitted');

    await expect(grading.grade(attempt.id)).resolves.toBe('graded');

    const results = await resultsOf(attempt.id);
    expect(results[0].total_marks?.toFixed(2)).toBe('2.00');
    expect(marksOf(results)).toEqual(['2.00', '0.00']);
  }, 15_000);

  it('AC-008-US1-03 no response at all: total 0.00 and a mark of 0.00 for every item', async () => {
    const { attempt } = await createFinalizedAttempt(prisma, {
      items: choiceItems.map((item) => ({ ...item, answer: undefined })),
    });

    await expect(grading.grade(attempt.id)).resolves.toBe('graded');

    const results = await resultsOf(attempt.id);
    expect(results[0]).toMatchObject({ status: 'graded' });
    expect(results[0].total_marks?.toFixed(2)).toBe('0.00');
    expect(marksOf(results)).toEqual(['0.00', '0.00']);
  });

  it('AC-008-US1-04 marks 2.50 + 0.25 give a total of exactly 2.75', async () => {
    const { attempt } = await createFinalizedAttempt(prisma, {
      items: [
        { type: 'single_choice', maxMark: 2.5, answer: { option: 1 } },
        { type: 'true_false', maxMark: 0.25, answer: { option: 1 } },
      ],
    });

    await grading.grade(attempt.id);

    const results = await resultsOf(attempt.id);
    expect(results[0].total_marks?.toFixed(2)).toBe('2.75');
    expect(marksOf(results)).toEqual(['2.50', '0.25']);
  });

  it('AC-008-US1-07 skipped: an attempt in progress is not graded', async () => {
    const { attempt } = await createFinalizedAttempt(prisma, {
      items: choiceItems,
      status: 'in_progress',
    });

    await expect(grading.grade(attempt.id)).resolves.toBe('skipped');
    await expect(resultsOf(attempt.id)).resolves.toEqual([]);
  });

  it('AC-008-US3-03 cancelled skipped: an attempt cancelled before grading gets no result', async () => {
    const { attempt } = await createFinalizedAttempt(prisma, {
      items: choiceItems,
      status: 'cancelled',
    });

    await expect(grading.grade(attempt.id)).resolves.toBe('skipped');
    await expect(resultsOf(attempt.id)).resolves.toEqual([]);
  });

  it('AC-008-US3-09 graded, then set to cancelled: nothing is written or changed', async () => {
    const { attempt } = await createFinalizedAttempt(prisma, { items: choiceItems });
    await grading.grade(attempt.id);
    const before = await resultsOf(attempt.id);
    await finalizeAttemptRow(prisma, { attemptId: attempt.id, status: 'cancelled' });

    await expect(grading.grade(attempt.id)).resolves.toBe('skipped');

    const after = await resultsOf(attempt.id);
    expect(after).toEqual(before);
    expect(after).toHaveLength(1);
    expect(after[0].status).toBe('graded');
  });

  it('AC-008-US1-06 already_graded: a second call writes nothing', async () => {
    const { attempt } = await createFinalizedAttempt(prisma, { items: choiceItems });
    await grading.grade(attempt.id);
    const before = await resultsOf(attempt.id);

    await expect(grading.grade(attempt.id)).resolves.toBe('already_graded');

    await expect(resultsOf(attempt.id)).resolves.toEqual(before);
  });

  it('AC-008-US1-05 retired: the mark follows the frozen version 1 after a version 2 with another correct option is approved', async () => {
    const { attempt, assessment } = await createFinalizedAttempt(prisma, {
      items: [
        {
          type: 'single_choice',
          maxMark: 2,
          key: { correct: [1] },
          newerKey: { correct: [2] },
          answer: { option: 1 },
        },
      ],
    });

    await grading.grade(attempt.id);

    const results = await resultsOf(attempt.id);
    expect(marksOf(results)).toEqual(['2.00']);
    expect(results[0].result_item_marks[0].marking_version_id).toBe(assessment.items[0].versionId);
  });

  it('AC-008-US1-09 refused: an automatic result and its marks cannot be changed or deleted', async () => {
    const { attempt } = await createFinalizedAttempt(prisma, { items: choiceItems });
    await grading.grade(attempt.id);
    const [result] = await resultsOf(attempt.id);
    const refusal = (statement: Promise<unknown>) =>
      statement.then(
        () => undefined,
        (error: unknown) => ruleIdOf(error),
      );

    await expect(
      refusal(prisma.$executeRaw`UPDATE results SET total_marks = 5 WHERE id = ${result.id}::uuid`),
    ).resolves.toBe('results_immutable');
    await expect(
      refusal(prisma.$executeRaw`DELETE FROM results WHERE id = ${result.id}::uuid`),
    ).resolves.toBe('results_no_delete');
    await expect(
      refusal(
        prisma.$executeRaw`UPDATE result_item_marks SET awarded_mark = 1 WHERE result_id = ${result.id}::uuid`,
      ),
    ).resolves.toBe('result_item_marks_append_only');
    await expect(resultsOf(attempt.id)).resolves.toEqual([result]);
  });

  describe('fill in the blank', () => {
    const fillItem = (answer: string, newerKey?: GradingItem['newerKey']): GradingItem => ({
      type: 'fill_blank',
      maxMark: 2,
      key: { accepted: ['Scrum'], caseSensitive: false, normalizeWhitespace: true },
      newerKey,
      answer: { text: answer },
    });

    it('AC-008-US2-01 fill-in: "  scrum " with match case off and ignore extra spaces on gets the full marks', async () => {
      const { attempt } = await createFinalizedAttempt(prisma, { items: [fillItem('  scrum ')] });

      await grading.grade(attempt.id);

      expect(marksOf(await resultsOf(attempt.id))).toEqual(['2.00']);
    });

    it('AC-008-US2-08 newer version with match case on: the rules of the frozen version apply', async () => {
      const { attempt, assessment } = await createFinalizedAttempt(prisma, {
        items: [fillItem('  scrum ', { accepted: ['Scrum'], caseSensitive: true })],
      });

      await grading.grade(attempt.id);

      const results = await resultsOf(attempt.id);
      expect(marksOf(results)).toEqual(['2.00']);
      expect(results[0].result_item_marks[0].marking_version_id).toBe(
        assessment.items[0].versionId,
      );
    });

    it('AC-008-US2-05 fill-in: "scrum master" for "Scrum" gets 0', async () => {
      const { attempt } = await createFinalizedAttempt(prisma, {
        items: [fillItem('scrum master')],
      });

      await grading.grade(attempt.id);

      expect(marksOf(await resultsOf(attempt.id))).toEqual(['0.00']);
    });

    it('FR-020 logger: no accepted answer and no typed text appears in a log line', async () => {
      const secret = `Kanban${randomBytes(4).toString('hex')}`;
      const { attempt } = await createFinalizedAttempt(prisma, {
        items: [
          {
            type: 'fill_blank',
            maxMark: 1,
            key: { accepted: [secret] },
            answer: { text: `typed-${secret}` },
          },
        ],
      });
      const methods = ['log', 'error', 'warn', 'debug', 'verbose', 'fatal'] as const;
      const spies = methods.map((method) =>
        jest.spyOn(Logger.prototype, method).mockImplementation(() => undefined),
      );
      try {
        await grading.grade(attempt.id);
      } finally {
        spies.forEach((spy) => spy.mockRestore());
      }

      const logged = JSON.stringify(spies.flatMap((spy) => spy.mock.calls));
      expect(logged).not.toContain(secret);
      expect(marksOf(await resultsOf(attempt.id))).toEqual(['0.00']);
    });
  });

  it('AC-008-US4-07 one item of each of the four types: one result, four marks, total = their sum', async () => {
    const { attempt, assessment } = await createFinalizedAttempt(prisma, {
      items: [
        { type: 'single_choice', maxMark: 2, key: { correct: [3] }, answer: { option: 3 } },
        { type: 'true_false', maxMark: 1, key: { correct: [1] }, answer: { option: 2 } },
        {
          type: 'fill_blank',
          maxMark: 1.5,
          key: { accepted: ['Scrum'] },
          answer: { text: 'SCRUM' },
        },
        {
          type: 'multiple_choice',
          maxMark: 2.25,
          key: { correct: [1, 3] },
          answer: { options: [3, 1] },
        },
      ],
    });

    await expect(grading.grade(attempt.id)).resolves.toBe('graded');

    const results = await resultsOf(attempt.id);
    expect(results).toHaveLength(1);
    expect(marksOf(results)).toEqual(['2.00', '0.00', '1.50', '2.25']);
    expect(results[0].total_marks?.toFixed(2)).toBe('5.75');
    expect(results[0].result_item_marks.map((row) => row.marking_version_id)).toEqual(
      assessment.items.map((item) => item.versionId),
    );
  });
});
