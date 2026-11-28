import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  addGradingAttempt,
  createFinalizedAttempt,
  createGradingAssessment,
  finalizeAttemptRow,
  type GradingAssessment,
  type GradingItem,
} from '../../test/helpers/factories.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { GradingService } from './grading.service.js';

describe('GradingService.gradePending', () => {
  const prisma = new PrismaService(new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }));
  const grading = new GradingService(prisma);
  const items: GradingItem[] = [
    { type: 'single_choice', maxMark: 2, key: { correct: [1] } },
    { type: 'fill_blank', maxMark: 1, key: { accepted: ['Scrum'] } },
  ];
  const right = [{ option: 1 }, { text: 'scrum' }];
  const wrong = [{ option: 2 }, { text: 'Kanban' }];
  let assessment: GradingAssessment;

  const resultsOf = (attemptId: string) =>
    prisma.results.findMany({
      where: { attempt_id: attemptId },
      include: { result_item_marks: true },
    });
  /** Grades what other tests left, so that every count below is of this test's attempts. */
  const drain = async () => {
    while ((await grading.gradePending()).graded > 0);
  };

  beforeAll(async () => {
    await prisma.$connect();
    assessment = await createGradingAssessment(prisma, { items });
  });
  beforeEach(drain);
  afterEach(async () => {
    // FR-022: no run of grading writes a result in the state "cancelled".
    await expect(prisma.results.count({ where: { status: 'cancelled' } })).resolves.toBe(0);
  });
  afterAll(() => prisma.$disconnect());

  it('AC-008-US3-01 AC-008-US3-02 all answers wrong gives a result with total 0.00; before the run there is no row', async () => {
    const attempt = await addGradingAttempt(prisma, { assessment, answers: wrong });
    await expect(resultsOf(attempt.id)).resolves.toEqual([]);

    await expect(grading.gradePending()).resolves.toEqual({ graded: 1, failed: 0 });

    const [result, ...others] = await resultsOf(attempt.id);
    expect(others).toEqual([]);
    expect(result.status).toBe('graded');
    expect(result.total_marks?.toFixed(2)).toBe('0.00');
    expect(result.result_item_marks.map((row) => row.awarded_mark.toFixed(2))).toEqual([
      '0.00',
      '0.00',
    ]);
  });

  it('AC-008-US1-07 AC-008-US3-03 grades submitted and auto_submitted attempts, not in_progress or cancelled ones; a second run grades nothing', async () => {
    const submitted = await addGradingAttempt(prisma, { assessment, answers: right });
    const { attempt: automatic } = await createFinalizedAttempt(prisma, {
      items: items.map((item, index) => ({ ...item, answer: right[index] })),
      status: 'auto_submitted',
    });
    const running = await addGradingAttempt(prisma, {
      assessment,
      answers: right,
      status: 'in_progress',
    });
    const cancelled = await addGradingAttempt(prisma, {
      assessment,
      answers: right,
      status: 'cancelled',
    });

    await expect(grading.gradePending()).resolves.toEqual({ graded: 2, failed: 0 });
    await expect(grading.gradePending()).resolves.toEqual({ graded: 0, failed: 0 });

    for (const { id } of [submitted, automatic]) {
      const [result] = await resultsOf(id);
      expect(result.total_marks?.toFixed(2)).toBe('3.00');
    }
    await expect(resultsOf(running.id)).resolves.toEqual([]);
    await expect(resultsOf(cancelled.id)).resolves.toEqual([]);
  }, 20_000);

  it('AC-008-US3-09 cancelled afterwards: a graded attempt that is then cancelled is not touched; no result with status cancelled', async () => {
    const attempt = await addGradingAttempt(prisma, { assessment, answers: right });
    await grading.gradePending();
    const before = await resultsOf(attempt.id);
    await finalizeAttemptRow(prisma, { attemptId: attempt.id, status: 'cancelled' });

    await expect(grading.gradePending()).resolves.toEqual({ graded: 0, failed: 0 });

    await expect(resultsOf(attempt.id)).resolves.toEqual(before);
    expect(before).toHaveLength(1);
    await expect(prisma.results.count({ where: { status: 'cancelled' } })).resolves.toBe(0);
  });

  it('AC-008-US3-04 failed 1: a fault with one attempt does not stop the others, is logged with the attempt, and the next run grades it', async () => {
    const [first, faulty, last] = [
      await addGradingAttempt(prisma, { assessment, answers: right }),
      await addGradingAttempt(prisma, { assessment, answers: right }),
      await addGradingAttempt(prisma, { assessment, answers: right }),
    ];
    const grade = grading.grade.bind(grading);
    const fault = jest
      .spyOn(grading, 'grade')
      .mockImplementation((id) =>
        id === faulty.id ? Promise.reject(new Error('Simulated fault')) : grade(id),
      );
    const logger = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    let logged: unknown[][];
    try {
      await expect(grading.gradePending()).resolves.toEqual({ graded: 2, failed: 1 });
    } finally {
      logged = [...logger.mock.calls];
      fault.mockRestore();
      logger.mockRestore();
    }

    expect(logged).toHaveLength(1);
    expect(String(logged[0][0])).toContain(faulty.id);
    expect(String(logged[0][0])).toContain('Simulated fault');
    await expect(resultsOf(faulty.id)).resolves.toEqual([]);
    for (const { id } of [first, last]) await expect(resultsOf(id)).resolves.toHaveLength(1);

    await expect(grading.gradePending()).resolves.toEqual({ graded: 1, failed: 0 });
    await expect(resultsOf(faulty.id)).resolves.toHaveLength(1);
  });

  it('plan D4: takes attempts in the order of finalized_at, at most limit per run', async () => {
    const attempts: { id: string }[] = [];
    for (let index = 0; index < 5; index += 1) {
      attempts.push(await addGradingAttempt(prisma, { assessment, answers: right }));
    }
    const graded = async () => {
      const rows = await prisma.results.findMany({
        where: { attempt_id: { in: attempts.map(({ id }) => id) } },
        select: { attempt_id: true },
      });
      return attempts.map(({ id }) => rows.some((row) => row.attempt_id === id));
    };

    await expect(grading.gradePending(2)).resolves.toEqual({ graded: 2, failed: 0 });
    await expect(graded()).resolves.toEqual([true, true, false, false, false]);
    await expect(grading.gradePending(2)).resolves.toEqual({ graded: 2, failed: 0 });
    await expect(graded()).resolves.toEqual([true, true, true, true, false]);
    await expect(grading.gradePending(2)).resolves.toEqual({ graded: 1, failed: 0 });
  });
});
