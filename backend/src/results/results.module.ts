import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { PolicyModule } from '../policy/policy.module.js';
import { GradingJob } from './grading.job.js';
import { GradingService } from './grading.service.js';
import { RegradeService } from './regrade.service.js';
import { RegradesController } from './regrades.controller.js';
import { ResultCorrectionService } from './result-correction.service.js';
import { ResultsController } from './results.controller.js';
import { ResultsExportService } from './results-export.service.js';
import { ResultsService } from './results.service.js';
import { ReviewRequestsController } from './review-requests.controller.js';
import { ReviewRequestsService } from './review-requests.service.js';

@Module({
  imports: [PolicyModule, NotificationsModule],
  controllers: [ResultsController, ReviewRequestsController, RegradesController],
  providers: [
    GradingService,
    GradingJob,
    ResultsService,
    ResultsExportService,
    ResultCorrectionService,
    ReviewRequestsService,
    RegradeService,
  ],
  exports: [GradingService],
})
export class ResultsModule {}
