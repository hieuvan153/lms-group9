import { Controller, Get, Query } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { PageQueryDto } from '../common/pagination.js';
import { ProgressService } from './progress.service.js';
import { ResourceId } from './resource-id.js';

@Controller()
export class ProgressController {
  constructor(private readonly progress: ProgressService) {}

  @Get('me/progress')
  @Roles('STUDENT')
  ownProgress(@CurrentUser() user: CurrentUser) {
    return this.progress.getOwnProgress(user);
  }

  @Get('classes/:classId/participation')
  @Roles('LECTURER')
  participation(@ResourceId('classId') id: string, @CurrentUser() user: CurrentUser) {
    return this.progress.getClassParticipation(id, user);
  }

  @Get('assessments/:assessmentId/participation/not-submitted')
  @Roles('LECTURER')
  notSubmitted(
    @ResourceId('assessmentId') id: string,
    @CurrentUser() user: CurrentUser,
    @Query() query: PageQueryDto,
  ) {
    return this.progress.listNotSubmitted(id, user, query);
  }
}
