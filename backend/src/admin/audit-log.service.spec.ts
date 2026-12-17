import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import { createAuditRow, createUser } from '../../test/helpers/factories.js';
import type { audit_logs } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditLogService } from './audit-log.service.js';

describe('AuditLogService.list', () => {
  const prisma = new PrismaService(new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }));
  const service = new AuditLogService(prisma);
  const entityId = randomUUID();
  const page = { entityId, page: 1, limit: 20 };
  const start = new Date('2026-12-14T01:00:00.000Z');
  const end = new Date('2026-12-14T02:00:00.000Z');
  const before = { status: 'draft', flags: ['one', 'two'] };
  const after = { status: 'published', flags: ['two'] };
  let rowAtStart: audit_logs;
  let tied: audit_logs;
  let rowAtEnd: audit_logs;
  let actor: { id: string; fullName: string; email: string };

  beforeAll(async () => {
    const user = await createUser(prisma, { fullName: 'Audit actor' });
    actor = { id: user.id, fullName: user.full_name, email: user.email };
    const entry = { entityId, entityType: 'assessment', actorId: user.id };
    rowAtStart = await createAuditRow(prisma, {
      ...entry,
      action: 'assessment.publish',
      occurredAt: start,
      oldData: before,
      newData: after,
    });
    tied = await createAuditRow(prisma, {
      ...entry,
      action: 'result.publish',
      occurredAt: start,
    });
    rowAtEnd = await createAuditRow(prisma, {
      ...entry,
      action: 'assessment.exam_window',
      occurredAt: end,
    });
  });

  afterAll(() => prisma.$disconnect());

  it('AC-012-US1-02 includes the start and excludes the end', async () => {
    const result = await service.list({
      ...page,
      from: start.toISOString(),
      to: end.toISOString(),
    });
    expect(result.total).toBe(2);
    expect(result.items.map(({ id }) => id)).toEqual(
      expect.arrayContaining([rowAtStart.id, tied.id]),
    );
  });

  it('AC-012-US1-01 orders by timestamp and breaks ties by descending id', async () => {
    const result = await service.list(page);
    expect(result.items.map(({ id }) => id)).toEqual([
      rowAtEnd.id,
      ...[rowAtStart.id, tied.id].sort().reverse(),
    ]);
  });

  it('AC-012-US1-01 AC-012-US1-04 returns the requested actions, actor fields and stored JSON', async () => {
    const result = await service.list({
      ...page,
      action: ['assessment.publish', 'result.publish'],
    });
    expect(result.items.map(({ id }) => id)).toEqual([rowAtStart.id, tied.id].sort().reverse());
    const entry = result.items.find(({ id }) => id === rowAtStart.id);
    expect(entry?.actor).toEqual(actor);
    expect(entry?.oldData).toEqual(before);
    expect(entry?.newData).toEqual(after);
  });
});
