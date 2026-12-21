import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NotificationsService } from './notifications.service.js';

@Injectable()
export class DeadlineReminderJob implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DeadlineReminderJob.name);
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(
    private readonly notifications: NotificationsService,
    private readonly config: ConfigService,
  ) {}

  onModuleInit() {
    const interval = this.config.getOrThrow<number>('DEADLINE_REMINDER_INTERVAL_MS');
    if (interval <= 0) return;
    void this.tick();
    this.timer = setInterval(() => void this.tick(), interval);
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  async tick() {
    if (this.running) return;
    this.running = true;
    try {
      const count = await this.notifications.createDeadlineReminders();
      if (count) this.logger.log(`Created deadline reminders for ${count} assessments.`);
    } catch (error) {
      this.logger.error(`Deadline reminder run failed: ${String(error)}`);
    } finally {
      this.running = false;
    }
  }
}
