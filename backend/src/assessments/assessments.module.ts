import { Module } from '@nestjs/common';
import { PolicyModule } from '../policy/policy.module.js';
import { QuestionBanksController } from './question-banks.controller.js';
import { QuestionBanksService } from './question-banks.service.js';
import { QuestionsController } from './questions.controller.js';
import { QuestionsService } from './questions.service.js';

@Module({
  imports: [PolicyModule],
  controllers: [QuestionBanksController, QuestionsController],
  providers: [QuestionBanksService, QuestionsService],
})
export class AssessmentsModule {}
