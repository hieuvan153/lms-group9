import { Controller, Get, Query } from '@nestjs/common';
import { Roles } from '../auth/decorators.js';
import { AuditLogService } from './audit-log.service.js';
import { ListAuditLogsDto } from './dto/list-audit-logs.dto.js';

@Roles('ADMIN')
@Controller('audit-logs')
export class AuditLogController {
  constructor(private readonly auditLog: AuditLogService) {}

  @Get()
  list(@Query() query: ListAuditLogsDto) {
    return this.auditLog.list(query);
  }
}
