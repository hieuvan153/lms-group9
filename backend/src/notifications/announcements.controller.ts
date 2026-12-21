import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { PageQueryDto } from '../common/pagination.js';
import { AnnouncementsService } from './announcements.service.js';
import { PostAnnouncementDto } from './dto/post-announcement.dto.js';
import { ResourceId } from './resource-id.js';

@Controller('classes/:classId/announcements')
export class AnnouncementsController {
  constructor(private readonly announcements: AnnouncementsService) {}

  @Get()
  list(
    @ResourceId('classId') classId: string,
    @CurrentUser() user: CurrentUser,
    @Query() query: PageQueryDto,
  ) {
    return this.announcements.listForClass(classId, user, query);
  }

  @Post()
  @Roles('LECTURER')
  post(
    @ResourceId('classId') classId: string,
    @CurrentUser() user: CurrentUser,
    @Body() input: PostAnnouncementDto,
  ) {
    return this.announcements.post(classId, input, user);
  }
}
