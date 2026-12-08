import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { PolicyModule } from '../policy/policy.module.js';
import { GradingJob } from './grading.job.js';
import { GradingService } from './grading.service.js';
import { ResultsController } from './results.controller.js';
import { ResultsExportService } from './results-export.service.js';
import { ResultsService } from './results.service.js';

@Module({
  imports: [PolicyModule, NotificationsModule],
  controllers: [ResultsController],
  providers: [GradingService, GradingJob, ResultsService, ResultsExportService],
  exports: [GradingService],
})
export class ResultsModule {}
