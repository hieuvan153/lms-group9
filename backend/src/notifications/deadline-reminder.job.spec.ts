import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DeadlineReminderJob } from './deadline-reminder.job.js';
import type { NotificationsService } from './notifications.service.js';

describe('DeadlineReminderJob', () => {
  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  function jobWith(interval: number, run: () => Promise<number>) {
    const createDeadlineReminders = jest.fn(run);
    const service = { createDeadlineReminders } as unknown as NotificationsService;
    const job = new DeadlineReminderJob(
      service,
      new ConfigService({ DEADLINE_REMINDER_INTERVAL_MS: interval }),
    );
    return { job, createDeadlineReminders };
  }

  it('accepts zero to turn the timer off', async () => {
    jest.useFakeTimers();
    const { job, createDeadlineReminders } = jobWith(0, async () => 0);
    job.onModuleInit();
    await jest.advanceTimersByTimeAsync(300_000);
    expect(createDeadlineReminders).not.toHaveBeenCalled();
  });

  it('skips overlapping ticks, retries on the next interval after a failure and clears the timer', async () => {
    jest.useFakeTimers();
    const error = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    let failRun!: (reason: Error) => void;
    const pending = new Promise<number>((_resolve, reject) => {
      failRun = reject;
    });
    const { job, createDeadlineReminders } = jobWith(1000, async () => 0);
    createDeadlineReminders.mockReturnValueOnce(pending);
    job.onModuleInit();
    await jest.advanceTimersByTimeAsync(2000);
    expect(createDeadlineReminders).toHaveBeenCalledTimes(1);
    failRun(new Error('database unavailable'));
    await jest.advanceTimersByTimeAsync(1000);
    expect(error).toHaveBeenCalledTimes(1);
    expect(createDeadlineReminders).toHaveBeenCalledTimes(2);
    job.onModuleDestroy();
    await jest.advanceTimersByTimeAsync(2000);
    expect(createDeadlineReminders).toHaveBeenCalledTimes(2);
  });
});
