import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import { createUser } from '../../test/helpers/factories.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { NotificationsService } from './notifications.service.js';

describe('NotificationsService', () => {
  const prisma = new PrismaService(new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }));
  const notifications = new NotificationsService();
  let actorId: string;
  let a: string;
  let b: string;

  beforeAll(async () => {
    await prisma.$connect();
    actorId = (await createUser(prisma, { roles: ['ADMIN'] })).id;
    a = (await createUser(prisma, { roles: ['STUDENT'], grantedBy: actorId })).id;
    b = (await createUser(prisma, { roles: ['STUDENT'], grantedBy: actorId })).id;
  });
  afterAll(() => prisma.$disconnect());

  const event = (entityId: string) => ({
    eventType: 'assessment_change' as const,
    entityType: 'assessment',
    entityId,
    payload: { change: 'published', title: 'Week 4 quiz' },
    actorId,
  });

  it('AC-006-US2-01 notify writes one event and one notification per distinct recipient', async () => {
    const entityId = randomUUID();
    await prisma.transaction((tx) => notifications.notify(tx, event(entityId), [a, b, a]));
    const events = await prisma.notification_events.findMany({
      where: { entity_id: entityId },
      include: { notifications: true },
    });
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      event_type: 'assessment_change',
      entity_type: 'assessment',
      payload: { change: 'published', title: 'Week 4 quiz' },
      actor_id: actorId,
    });
    expect(events[0].notifications.map((row) => row.recipient_id).sort()).toEqual([a, b].sort());
  });

  it('AC-006-US2-01 notify writes nothing for an empty recipient list', async () => {
    const entityId = randomUUID();
    await prisma.transaction((tx) => notifications.notify(tx, event(entityId), []));
    await expect(
      prisma.notification_events.count({ where: { entity_id: entityId } }),
    ).resolves.toBe(0);
  });

  it('AC-006-US2-01 a rollback of the transaction leaves no row', async () => {
    const entityId = randomUUID();
    await expect(
      prisma.transaction(async (tx) => {
        await notifications.notify(tx, event(entityId), [a]);
        throw new Error('roll back');
      }),
    ).rejects.toThrow('roll back');
    await expect(
      prisma.notification_events.count({ where: { entity_id: entityId } }),
    ).resolves.toBe(0);
    await expect(
      prisma.notifications.count({ where: { notification_events: { entity_id: entityId } } }),
    ).resolves.toBe(0);
  });
});
