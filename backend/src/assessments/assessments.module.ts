import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PolicyModule } from '../policy/policy.module.js';
import { QuestionBanksController } from './question-banks.controller.js';
import { QuestionBanksService } from './question-banks.service.js';
import { QuestionsController } from './questions.controller.js';
import { QuestionsService } from './questions.service.js';

@Module({
  imports: [AuthModule, PolicyModule],
  controllers: [QuestionBanksController, QuestionsController],
  providers: [QuestionBanksService, QuestionsService],
})
export class AssessmentsModule {}
