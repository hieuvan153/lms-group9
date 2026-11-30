import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GradingService } from './grading.service.js';

/**
 * The timer that grades finalized attempts without a result (feature 008, plan.md D4): one run
 * when the module starts, then one every GRADING_INTERVAL_MS; 0 switches the job off. A run is
 * not started while the previous one is still running.
 */
@Injectable()
export class GradingJob implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(GradingJob.name);
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(
    private readonly grading: GradingService,
    private readonly config: ConfigService,
  ) {}

  onModuleInit() {
    const interval = this.config.getOrThrow<number>('GRADING_INTERVAL_MS');
    if (interval <= 0) return;
    void this.tick();
    this.timer = setInterval(() => void this.tick(), interval);
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  async tick(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const { graded, failed } = await this.grading.gradePending();
      if (graded || failed) this.logger.log(`Graded ${graded} attempts; ${failed} failed.`);
    } catch (error) {
      this.logger.error(`Grading run failed: ${(error as Error).message}`);
    } finally {
      this.running = false;
    }
  }
}
