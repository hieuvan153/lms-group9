import {
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { notAllowed } from '../common/api-error.js';
import { ListOwnResultsDto } from './dto/list-own-results.dto.js';
import { ListResultsDto } from './dto/list-results.dto.js';
import { ResultsExportService } from './results-export.service.js';
import { ResultsService } from './results.service.js';

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/**
 * An id that is not a UUID answers 403, as an unknown id does. Declared here because a module
 * does not import an internal file of another module (Architecture 3.3 rule 1).
 */
const Id = (name: string) =>
  Param(name, new ParseUUIDPipe({ exceptionFactory: () => notAllowed() }));

/**
 * `ResultsController` of contracts/api.md: review and publication for the lecturers of a class.
 * The role is checked here; the class role and the responsible lecturer in `ResultsService`.
 */
@Controller()
export class ResultsController {
  constructor(
    private readonly results: ResultsService,
    private readonly exports: ResultsExportService,
  ) {}

  @Roles('LECTURER')
  @Get('classes/:classId/results')
  listForClass(@Id('classId') classId: string, @CurrentUser() user: CurrentUser) {
    return this.results.listForClass(classId, user);
  }

  @Roles('LECTURER')
  @Get('assessments/:assessmentId/results')
  listForAssessment(
    @Id('assessmentId') assessmentId: string,
    @Query() query: ListResultsDto,
    @CurrentUser() user: CurrentUser,
  ) {
    return this.results.listForAssessment(assessmentId, user, query);
  }

  @Roles('LECTURER')
  @Get('attempts/:attemptId/result')
  getAttemptResult(@Id('attemptId') attemptId: string, @CurrentUser() user: CurrentUser) {
    return this.results.getAttemptResult(attemptId, user);
  }

  @Roles('LECTURER')
  @Post('assessments/:assessmentId/results/publish')
  @HttpCode(200)
  publish(@Id('assessmentId') assessmentId: string, @CurrentUser() user: CurrentUser) {
    return this.results.publish(assessmentId, user);
  }

  @Roles('STUDENT')
  @Get('me/results')
  listOwnResults(@Query() query: ListOwnResultsDto, @CurrentUser() user: CurrentUser) {
    return this.results.listOwnResults(user, query);
  }

  @Roles('STUDENT')
  @Get('me/results/:attemptId')
  getOwnResult(@Id('attemptId') attemptId: string, @CurrentUser() user: CurrentUser) {
    return this.results.getOwnResult(attemptId, user);
  }

  /** The workbook is not wrapped in the envelope: the interceptor passes a StreamableFile on. */
  @Roles('LECTURER')
  @Get('classes/:classId/results/export')
  async exportClassResults(@Id('classId') classId: string, @CurrentUser() user: CurrentUser) {
    const { fileName, buffer } = await this.exports.exportClassResults(classId, user);
    return new StreamableFile(buffer, {
      type: XLSX_TYPE,
      disposition: `attachment; filename="${fileName}"`,
    });
  }
}
