import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { notAllowed, notFound } from '../common/api-error.js';
import { AssessmentsService } from './assessments.service.js';
import { AddAssessmentItemDto } from './dto/add-assessment-item.dto.js';
import { CancelAssessmentDto } from './dto/cancel-assessment.dto.js';
import { CreateAssessmentDto } from './dto/create-assessment.dto.js';
import { ListAssessmentsDto } from './dto/list-assessments.dto.js';
import { RecordExamWindowDto } from './dto/record-exam-window.dto.js';
import { ReorderAssessmentItemsDto } from './dto/reorder-assessment-items.dto.js';
import { UpdateAssessmentItemDto } from './dto/update-assessment-item.dto.js';
import { UpdateAssessmentDto } from './dto/update-assessment.dto.js';

/** An id that is not a UUID answers 403, as an unknown class or assessment does. */
export const Id = (name: string) =>
  Param(name, new ParseUUIDPipe({ exceptionFactory: () => notAllowed() }));
/** On the Admin's window endpoints an unknown class or assessment answers 404 (plan.md D2). */
const AdminId = (name: string) =>
  Param(name, new ParseUUIDPipe({ exceptionFactory: () => notFound() }));

/**
 * `AssessmentsController` of contracts/api.md. The role is checked here; the class role, the
 * lead-lecturer designation and the bank permission in `AssessmentsService` (plan.md D2).
 */
@Controller()
export class AssessmentsController {
  constructor(private readonly assessments: AssessmentsService) {}

  @Roles('LECTURER')
  @Post('classes/:classId/assessments')
  create(
    @Id('classId') classId: string,
    @Body() body: CreateAssessmentDto,
    @CurrentUser() user: CurrentUser,
  ) {
    return this.assessments.createDraft(classId, body, user);
  }

  @Roles('LECTURER')
  @Get('classes/:classId/assessments')
  listForClass(
    @Id('classId') classId: string,
    @Query() query: ListAssessmentsDto,
    @CurrentUser() user: CurrentUser,
  ) {
    return this.assessments.listForClass(classId, user, query);
  }

  @Roles('LECTURER')
  @Get('assessments/:assessmentId')
  get(@Id('assessmentId') assessmentId: string, @CurrentUser() user: CurrentUser) {
    return this.assessments.get(assessmentId, user);
  }

  @Roles('LECTURER')
  @Patch('assessments/:assessmentId')
  update(
    @Id('assessmentId') assessmentId: string,
    @Body() body: UpdateAssessmentDto,
    @CurrentUser() user: CurrentUser,
  ) {
    return this.assessments.updateDraft(assessmentId, body, user);
  }

  @Roles('LECTURER')
  @Post('assessments/:assessmentId/items')
  addItem(
    @Id('assessmentId') assessmentId: string,
    @Body() body: AddAssessmentItemDto,
    @CurrentUser() user: CurrentUser,
  ) {
    return this.assessments.addItem(assessmentId, body, user);
  }

  @Roles('LECTURER')
  @Put('assessments/:assessmentId/items/order')
  reorderItems(
    @Id('assessmentId') assessmentId: string,
    @Body() body: ReorderAssessmentItemsDto,
    @CurrentUser() user: CurrentUser,
  ) {
    return this.assessments.reorderItems(assessmentId, body.itemIds, user);
  }

  /** The item id is checked by the service, so that an unknown item answers 404 to a lecturer. */
  @Roles('LECTURER')
  @Patch('assessments/:assessmentId/items/:itemId')
  updateItem(
    @Id('assessmentId') assessmentId: string,
    @Param('itemId') itemId: string,
    @Body() body: UpdateAssessmentItemDto,
    @CurrentUser() user: CurrentUser,
  ) {
    return this.assessments.updateItem(assessmentId, itemId, body.maxMark, user);
  }

  @Roles('LECTURER')
  @Delete('assessments/:assessmentId/items/:itemId')
  @HttpCode(204)
  removeItem(
    @Id('assessmentId') assessmentId: string,
    @Param('itemId') itemId: string,
    @CurrentUser() user: CurrentUser,
  ) {
    return this.assessments.removeItem(assessmentId, itemId, user);
  }

  @Roles('LECTURER')
  @Post('assessments/:assessmentId/publish')
  @HttpCode(200)
  publish(@Id('assessmentId') assessmentId: string, @CurrentUser() user: CurrentUser) {
    return this.assessments.publish(assessmentId, user);
  }

  @Roles('LECTURER')
  @Post('assessments/:assessmentId/cancel')
  @HttpCode(200)
  cancel(
    @Id('assessmentId') assessmentId: string,
    @Body() body: CancelAssessmentDto,
    @CurrentUser() user: CurrentUser,
  ) {
    return this.assessments.cancel(assessmentId, body.reason, user);
  }

  @Roles('LECTURER')
  @Post('assessments/:assessmentId/replacement')
  replace(@Id('assessmentId') assessmentId: string, @CurrentUser() user: CurrentUser) {
    return this.assessments.replace(assessmentId, user);
  }

  @Roles('ADMIN')
  @Get('classes/:classId/exam-windows')
  listExamWindows(@AdminId('classId') classId: string) {
    return this.assessments.listExamWindows(classId);
  }

  @Roles('ADMIN')
  @Put('assessments/:assessmentId/exam-window')
  recordExamWindow(
    @AdminId('assessmentId') assessmentId: string,
    @Body() body: RecordExamWindowDto,
    @CurrentUser() user: CurrentUser,
  ) {
    return this.assessments.recordExamWindow(assessmentId, body, user);
  }
}
