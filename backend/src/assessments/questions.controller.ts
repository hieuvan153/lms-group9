import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { notAllowed } from '../common/api-error.js';
import { CreateQuestionDto } from './dto/create-question.dto.js';
import { ListQuestionsDto } from './dto/list-questions.dto.js';
import { SaveQuestionVersionDto } from './dto/save-question-version.dto.js';
import { QuestionsService } from './questions.service.js';

/** An id that is not a UUID answers 403, as an unknown bank, question or version does. */
const Id = (name: string) =>
  Param(name, new ParseUUIDPipe({ exceptionFactory: () => notAllowed() }));

/**
 * `QuestionsController` of contracts/api.md (US-3.2, US-3.3). Lecturers only: an Admin
 * without the Lecturer role never reads questions (BR12). The bank permission is checked by
 * `QuestionsService` with `BankPolicy`.
 */
@Roles('LECTURER')
@Controller()
export class QuestionsController {
  constructor(private readonly questions: QuestionsService) {}

  @Get('question-banks/:bankId/questions')
  list(
    @Id('bankId') bankId: string,
    @Query() query: ListQuestionsDto,
    @CurrentUser() user: CurrentUser,
  ) {
    return this.questions.listForBank(bankId, user, query);
  }

  @Post('question-banks/:bankId/questions')
  create(
    @Id('bankId') bankId: string,
    @Body() body: CreateQuestionDto,
    @CurrentUser() user: CurrentUser,
  ) {
    return this.questions.create(bankId, body, user);
  }

  @Get('questions/:questionId')
  get(@Id('questionId') questionId: string, @CurrentUser() user: CurrentUser) {
    return this.questions.get(questionId, user);
  }

  @Post('questions/:questionId/versions')
  addVersion(
    @Id('questionId') questionId: string,
    @Body() body: SaveQuestionVersionDto,
    @CurrentUser() user: CurrentUser,
  ) {
    return this.questions.addVersion(questionId, body, user);
  }

  @Post('question-versions/:versionId/approve')
  @HttpCode(200)
  approve(@Id('versionId') versionId: string, @CurrentUser() user: CurrentUser) {
    return this.questions.approve(versionId, user);
  }

  @Post('question-versions/:versionId/retire')
  @HttpCode(200)
  retire(@Id('versionId') versionId: string, @CurrentUser() user: CurrentUser) {
    return this.questions.retire(versionId, user);
  }

  @Post('questions/:questionId/archive')
  @HttpCode(200)
  archive(@Id('questionId') questionId: string, @CurrentUser() user: CurrentUser) {
    return this.questions.archive(questionId, user);
  }
}
