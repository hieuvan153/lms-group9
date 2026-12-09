import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { notAllowed } from '../common/api-error.js';
import { lowerCasePipe } from '../common/lower-case.js';
import { ListExceptionsDto } from './dto/list-exceptions.dto.js';
import { RecordExceptionDto } from './dto/record-exception.dto.js';
import { ExceptionsService } from './exceptions.service.js';

/** An id that is not a UUID answers 403, as an unknown assessment does; upper case enters as lower. */
const Id = (name: string) =>
  Param(name, new ParseUUIDPipe({ exceptionFactory: () => notAllowed() }), lowerCasePipe);

/**
 * `ExceptionsController` of contracts/api.md. The role is checked here; whether the caller is a
 * lecturer of the class, and which one, is decided in `ExceptionsService`.
 */
@Roles('LECTURER')
@Controller()
export class ExceptionsController {
  constructor(private readonly exceptions: ExceptionsService) {}

  @Get('assessments/:assessmentId/exceptions')
  list(
    @Id('assessmentId') assessmentId: string,
    @Query() query: ListExceptionsDto,
    @CurrentUser() user: CurrentUser,
  ) {
    return this.exceptions.listForAssessment(assessmentId, user, query);
  }

  @Post('assessments/:assessmentId/exceptions')
  record(
    @Id('assessmentId') assessmentId: string,
    @Body() dto: RecordExceptionDto,
    @CurrentUser() user: CurrentUser,
  ) {
    return this.exceptions.record(assessmentId, dto, user);
  }
}
