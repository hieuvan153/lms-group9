import { Controller, Get, Post } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { BackupService } from './backup.service.js';

@Roles('ADMIN')
@Controller('backups')
export class BackupController {
  constructor(private readonly backups: BackupService) {}

  @Get()
  list() {
    return this.backups.list();
  }

  @Post()
  create(@CurrentUser() actor: CurrentUser) {
    return this.backups.create(actor);
  }
}
