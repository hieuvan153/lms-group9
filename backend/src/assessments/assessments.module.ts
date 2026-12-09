import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { PolicyModule } from '../policy/policy.module.js';
import { AssessmentApprovalsController } from './assessment-approvals.controller.js';
import { AssessmentApprovalsService } from './assessment-approvals.service.js';
import { AssessmentReleaseController } from './assessment-release.controller.js';
import { AssessmentReleaseService } from './assessment-release.service.js';
import { AssessmentsController } from './assessments.controller.js';
import { AssessmentsService } from './assessments.service.js';
import { QuestionBanksController } from './question-banks.controller.js';
import { QuestionBanksService } from './question-banks.service.js';
import { QuestionsController } from './questions.controller.js';
import { QuestionsService } from './questions.service.js';

@Module({
  imports: [PolicyModule, NotificationsModule],
  controllers: [
    QuestionBanksController,
    QuestionsController,
    AssessmentsController,
    AssessmentApprovalsController,
    AssessmentReleaseController,
  ],
  providers: [
    QuestionBanksService,
    QuestionsService,
    AssessmentsService,
    AssessmentApprovalsService,
    AssessmentReleaseService,
  ],
})
export class AssessmentsModule {}
