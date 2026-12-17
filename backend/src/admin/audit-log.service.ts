import { Injectable } from '@nestjs/common';
import type { Page } from '../common/pagination.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ListAuditLogsDto } from './dto/list-audit-logs.dto.js';

export interface AuditEntry {
  id: string;
  occurredAt: string;
  actor: { id: string; fullName: string; email: string } | null;
  action: string;
  entityType: string;
  entityId: string | null;
  oldData: Prisma.JsonValue;
  newData: Prisma.JsonValue;
  reason: string | null;
  ipAddress: string | null;
}

@Injectable()
export class AuditLogService {
  constructor(private readonly prisma: PrismaService) {}

  async list(filter: ListAuditLogsDto): Promise<Page<AuditEntry>> {
    const { from, to, actor, action, entityId, page, limit } = filter;
    const where: Prisma.audit_logsWhereInput = {
      occurred_at: {
        gte: from ? new Date(from) : undefined,
        lt: to ? new Date(to) : undefined,
      },
      action: action ? { in: action } : undefined,
      entity_id: entityId,
    };

    if (actor) {
      // Prisma uses ILIKE for insensitive substring matching. Treat the filter as literal text.
      const search = { contains: actor.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' as const };
      where.users = { is: { OR: [{ full_name: search }, { email: search }] } };
    }

    const skip = (page - 1) * limit;
    // The total and page need to see the same rows while other requests append entries.
    return this.prisma.$transaction(
      async (db) => {
        const total = await db.audit_logs.count({ where });
        if (skip >= total) return { items: [], total, page, limit };

        const rows = await db.audit_logs.findMany({
          where,
          orderBy: [{ occurred_at: 'desc' }, { id: 'desc' }],
          skip,
          take: limit,
          include: { users: { select: { id: true, full_name: true, email: true } } },
        });
        const items = rows.map((row) => ({
          id: row.id,
          occurredAt: row.occurred_at.toISOString(),
          actor: row.users
            ? { id: row.users.id, fullName: row.users.full_name, email: row.users.email }
            : null,
          action: row.action,
          entityType: row.entity_type,
          entityId: row.entity_id,
          oldData: row.old_data,
          newData: row.new_data,
          reason: row.reason,
          ipAddress: row.users ? row.ip_address : null,
        }));
        return { items, total, page, limit };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }
}
