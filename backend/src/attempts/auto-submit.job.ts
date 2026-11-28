/*
 * AutoSubmitJob: the `Scheduler` of Sequence 5 (plan.md D6, D11)
 * ---------------------------------------------------------------
 * A `setInterval` inside the API process (research.md R4): one tick at the start of the API,
 * then one every AUTO_SUBMIT_INTERVAL_MS (0 = off). Each tick first cancels the attempts of
 * cancelled assessments, then finalizes the overdue ones; a failure of one step does not skip
 * the other, and the next tick tries again. `FOR UPDATE SKIP LOCKED` in S4 makes runs of several
 * processes harmless; the `running` flag keeps one process from overlapping itself.
 */
import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AttemptsService } from './attempts.service.js';

@Injectable()
export class AutoSubmitJob implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AutoSubmitJob.name);
  private timer: NodeJS.Timeout | undefined;
  private running: Promise<void> | undefined;

  constructor(
    private readonly attempts: AttemptsService,
    private readonly config: ConfigService,
  ) {}

  onModuleInit() {
    const interval = this.config.getOrThrow<number>('AUTO_SUBMIT_INTERVAL_MS');
    if (interval <= 0) return;
    void this.tick();
    this.timer = setInterval(() => void this.tick(), interval);
  }

  /** Stops the timer and waits for a tick that is still running. */
  async onModuleDestroy() {
    clearInterval(this.timer);
    this.timer = undefined;
    await this.running;
  }

  /** Returns at once while the previous tick is still running. */
  async tick(): Promise<void> {
    if (this.running) return;
    this.running = this.run();
    try {
      await this.running;
    } finally {
      this.running = undefined;
    }
  }

  private async run() {
    await this.step('cancelled with their assessment', () =>
      this.attempts.cancelAttemptsOfCancelledAssessments(),
    );
    await this.step('submitted automatically', () => this.attempts.finalizeOverdueAttempts());
  }

  private async step(what: string, work: () => Promise<number>) {
    try {
      const count = await work();
      if (count > 0) this.logger.log(`${count} attempt(s) ${what}`);
    } catch (error) {
      this.logger.error(
        `Attempts ${what}: the run failed`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }
}
