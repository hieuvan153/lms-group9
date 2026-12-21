import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PolicyModule } from '../policy/policy.module.js';
import { AnnouncementsController } from './announcements.controller.js';
import { AnnouncementsService } from './announcements.service.js';
import { DeadlineReminderJob } from './deadline-reminder.job.js';
import { NotificationsController } from './notifications.controller.js';
import { NotificationsService } from './notifications.service.js';
import { ProgressController } from './progress.controller.js';
import { ProgressService } from './progress.service.js';

@Module({
  imports: [AuthModule, PolicyModule],
  controllers: [NotificationsController, AnnouncementsController, ProgressController],
  providers: [NotificationsService, AnnouncementsService, ProgressService, DeadlineReminderJob],
  exports: [NotificationsService],
})
export class NotificationsModule {}
