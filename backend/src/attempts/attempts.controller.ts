import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { notAllowed } from '../common/api-error.js';
import { AttemptsService } from './attempts.service.js';
import { ListMyAssessmentsDto } from './dto/list-my-assessments.dto.js';
import { SaveResponseDto } from './dto/save-response.dto.js';
import { SubmitAttemptDto } from './dto/submit-attempt.dto.js';

/** An id that is not a UUID answers 403, as an unknown assessment or attempt does. */
const Id = (name: string) =>
  Param(name, new ParseUUIDPipe({ exceptionFactory: () => notAllowed() }));

/**
 * `AttemptsController` of specs/007-exam-taking/contracts/api.md. Students only (plan D2):
 * lecturers and Admins get 403 from the role guard. Whose attempt it is and whether the
 * assessment is visible is decided by `AttemptsService`.
 */
@Roles('STUDENT')
@Controller()
export class AttemptsController {
  constructor(private readonly attempts: AttemptsService) {}

  @Get('me/assessments')
  listMine(@Query() query: ListMyAssessmentsDto, @CurrentUser() user: CurrentUser) {
    return this.attempts.listMyAssessments(user, query);
  }

  @Get('me/assessments/:assessmentId')
  getMine(@Id('assessmentId') assessmentId: string, @CurrentUser() user: CurrentUser) {
    return this.attempts.getMyAssessment(assessmentId, user);
  }

  /** 201 when a new attempt was started, 200 when the attempt in progress was opened. */
  @Post('assessments/:assessmentId/attempts')
  async startOrResume(
    @Id('assessmentId') assessmentId: string,
    @CurrentUser() user: CurrentUser,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.attempts.startOrResume(assessmentId, user);
    response.status(result.resumed ? 200 : 201);
    return result;
  }

  @Get('attempts/:attemptId')
  get(@Id('attemptId') attemptId: string, @CurrentUser() user: CurrentUser) {
    return this.attempts.get(attemptId, user);
  }

  @Put('attempts/:attemptId/responses/:itemId')
  saveResponse(
    @Id('attemptId') attemptId: string,
    @Id('itemId') itemId: string,
    @Body() body: SaveResponseDto,
    @CurrentUser() user: CurrentUser,
  ) {
    return this.attempts.saveResponse(attemptId, itemId, body, user);
  }

  @Post('attempts/:attemptId/submit')
  @HttpCode(200)
  submit(
    @Id('attemptId') attemptId: string,
    @Body() body: SubmitAttemptDto,
    @CurrentUser() user: CurrentUser,
  ) {
    return this.attempts.submit(attemptId, user, body);
  }
}
