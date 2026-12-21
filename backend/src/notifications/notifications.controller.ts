import { Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators.js';
import { ListNotificationsDto } from './dto/list-notifications.dto.js';
import { NotificationsService } from './notifications.service.js';
import { ResourceId } from './resource-id.js';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(@CurrentUser() user: CurrentUser, @Query() query: ListNotificationsDto) {
    return this.notifications.listForUser(user.id, query);
  }

  @Get('unread-count')
  async count(@CurrentUser() user: CurrentUser) {
    return { count: await this.notifications.countUnread(user.id) };
  }

  @Post(':id/read')
  @HttpCode(200)
  markRead(@ResourceId('id') id: string, @CurrentUser() user: CurrentUser) {
    return this.notifications.markRead(user.id, id);
  }
}
