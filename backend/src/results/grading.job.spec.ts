import { afterAll, afterEach, beforeAll, describe, expect, it, jest } from '@jest/globals';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createFinalizedAttempt } from '../../test/helpers/factories.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { GradingJob } from './grading.job.js';
import { GradingService } from './grading.service.js';

type Run = { graded: number; failed: number };

const settings = (interval: number) => new ConfigService({ GRADING_INTERVAL_MS: interval });

/** A GradingService whose gradePending is the given mock. */
const stubbed = (gradePending: () => Promise<Run>) =>
  ({ gradePending: jest.fn(gradePending) }) as unknown as GradingService & {
    gradePending: jest.Mock<() => Promise<Run>>;
  };

describe('GradingJob with the real service', () => {
  const prisma = new PrismaService(new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }));
  const job = new GradingJob(new GradingService(prisma), settings(1000));

  beforeAll(() => prisma.$connect());
  afterAll(async () => {
    job.onModuleDestroy();
    await prisma.$disconnect();
  });

  it('AC-008-US1-08 interval: with GRADING_INTERVAL_MS 1000 a waiting attempt is graded without a direct call', async () => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    job.onModuleInit();
    await new Promise((resolve) => setTimeout(resolve, 200));
    const { attempt } = await createFinalizedAttempt(prisma, {
      items: [{ type: 'single_choice', maxMark: 1, answer: { option: 1 } }],
    });

    const deadline = Date.now() + 5000;
    while ((await prisma.results.count({ where: { attempt_id: attempt.id } })) === 0) {
      expect(Date.now()).toBeLessThan(deadline);
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    jest.restoreAllMocks();
  }, 10_000);
});

describe('GradingJob timing', () => {
  beforeAll(() => {
    jest.useFakeTimers();
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => jest.clearAllTimers());
  afterAll(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('AC-008-US3-05 tick at start: one run immediately when the module starts', async () => {
    const grading = stubbed(() => Promise.resolve({ graded: 0, failed: 0 }));
    const job = new GradingJob(grading, settings(10_000));

    job.onModuleInit();
    await jest.advanceTimersByTimeAsync(0);
    expect(grading.gradePending).toHaveBeenCalledTimes(1);

    await jest.advanceTimersByTimeAsync(10_000);
    expect(grading.gradePending).toHaveBeenCalledTimes(2);
    job.onModuleDestroy();
  });

  it('AC-008-US1-08 does not start a second run while one is running', async () => {
    let finish: (run: Run) => void = () => undefined;
    const grading = stubbed(() => new Promise<Run>((resolve) => (finish = resolve)));
    const job = new GradingJob(grading, settings(1000));

    job.onModuleInit();
    await jest.advanceTimersByTimeAsync(3500);
    expect(grading.gradePending).toHaveBeenCalledTimes(1);

    finish({ graded: 1, failed: 0 });
    await jest.advanceTimersByTimeAsync(500);
    expect(grading.gradePending).toHaveBeenCalledTimes(2);
    job.onModuleDestroy();
  });

  it('AC-008-US3-04 keeps ticking after a run threw', async () => {
    const grading = stubbed(() => Promise.resolve({ graded: 0, failed: 0 }));
    grading.gradePending.mockRejectedValueOnce(new Error('database unavailable'));
    const job = new GradingJob(grading, settings(1000));

    job.onModuleInit();
    await jest.advanceTimersByTimeAsync(2000);

    expect(grading.gradePending).toHaveBeenCalledTimes(3);
    job.onModuleDestroy();
  });

  it('AC-008-US3-05 stops on module destroy', async () => {
    const grading = stubbed(() => Promise.resolve({ graded: 0, failed: 0 }));
    const job = new GradingJob(grading, settings(1000));

    job.onModuleInit();
    await jest.advanceTimersByTimeAsync(0);
    job.onModuleDestroy();
    await jest.advanceTimersByTimeAsync(5000);

    expect(grading.gradePending).toHaveBeenCalledTimes(1);
  });

  it('AC-008-US3-05 with GRADING_INTERVAL_MS 0 the job never runs', async () => {
    const grading = stubbed(() => Promise.resolve({ graded: 0, failed: 0 }));
    const job = new GradingJob(grading, settings(0));

    job.onModuleInit();
    await jest.advanceTimersByTimeAsync(60_000);

    expect(grading.gradePending).not.toHaveBeenCalled();
    job.onModuleDestroy();
  });
});
