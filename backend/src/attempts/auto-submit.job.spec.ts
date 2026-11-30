import { describe, expect, it, jest } from '@jest/globals';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AttemptsService } from './attempts.service.js';
import { AutoSubmitJob } from './auto-submit.job.js';

/** A stand-in for the two service operations that records the order of the calls. */
function fakeService(behaviour: {
  cancel?: () => Promise<number>;
  finalize?: () => Promise<number>;
}) {
  const calls: string[] = [];
  const service = {
    cancelAttemptsOfCancelledAssessments: () => {
      calls.push('cancel');
      return behaviour.cancel?.() ?? Promise.resolve(0);
    },
    finalizeOverdueAttempts: () => {
      calls.push('finalize');
      return behaviour.finalize?.() ?? Promise.resolve(0);
    },
  } as unknown as AttemptsService;
  return { service, calls };
}
const jobOf = (service: AttemptsService, interval = 0) =>
  new AutoSubmitJob(service, new ConfigService({ AUTO_SUBMIT_INTERVAL_MS: interval }));

describe('AutoSubmitJob', () => {
  it('AC-007-US3-12 cancels before it submits', async () => {
    const { service, calls } = fakeService({});
    await jobOf(service).tick();
    expect(calls).toEqual(['cancel', 'finalize']);
  });

  it('AC-007-US3-04 is not re-entrant: a tick while one runs returns at once', async () => {
    let finish: ((count: number) => void) | undefined;
    const { service, calls } = fakeService({
      // The first run waits until the test lets it finish; later runs end at once.
      finalize: () =>
        finish ? Promise.resolve(0) : new Promise<number>((resolve) => (finish = resolve)),
    });
    const job = jobOf(service);
    const first = job.tick();
    await new Promise((resolve) => setImmediate(resolve));
    await job.tick();
    expect(calls).toEqual(['cancel', 'finalize']);
    finish!(3);
    await first;
    await job.tick();
    expect(calls).toEqual(['cancel', 'finalize', 'cancel', 'finalize']);
  });

  it('AC-007-US3-04 survives an error: a failing step does not skip the other or stop the next tick', async () => {
    const { service, calls } = fakeService({
      cancel: () => Promise.reject(new Error('database gone')),
    });
    const logged = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    try {
      const job = jobOf(service);
      await expect(job.tick()).resolves.toBeUndefined();
      await expect(job.tick()).resolves.toBeUndefined();
      expect(calls).toEqual(['cancel', 'finalize', 'cancel', 'finalize']);
      expect(logged).toHaveBeenCalledTimes(2);
    } finally {
      logged.mockRestore();
    }
  });

  it('AC-007-US3-11 runs once at the start, then on its interval, and not at all with 0', async () => {
    const off = fakeService({});
    jobOf(off.service, 0).onModuleInit();
    expect(off.calls).toEqual([]);

    const on = fakeService({});
    const job = jobOf(on.service, 50);
    job.onModuleInit();
    await new Promise((resolve) => setTimeout(resolve, 130));
    await job.onModuleDestroy();
    const ticks = on.calls.filter((call) => call === 'finalize').length;
    expect(ticks).toBeGreaterThanOrEqual(2);
    expect(on.calls[0]).toBe('cancel');
    await new Promise((resolve) => setTimeout(resolve, 120));
    expect(on.calls.filter((call) => call === 'finalize')).toHaveLength(ticks);
  });
});
