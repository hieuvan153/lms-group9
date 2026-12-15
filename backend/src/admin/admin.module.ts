import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { AccountsController } from './accounts.controller.js';
import { AuditLogController } from './audit-log.controller.js';
import { AuditLogService } from './audit-log.service.js';
import { BackupRunner } from './backup-runner.js';
import { BackupController } from './backup.controller.js';
import { BackupService } from './backup.service.js';
import { DepartmentsController } from './departments.controller.js';

@Module({
  imports: [AuthModule],
  controllers: [AccountsController, DepartmentsController, AuditLogController, BackupController],
  providers: [AuditLogService, BackupService, BackupRunner],
})
export class AdminModule {}
