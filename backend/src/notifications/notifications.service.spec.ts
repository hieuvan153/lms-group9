import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import {
  createAnnouncement,
  createClass,
  createEnrollment,
  createNotification,
  createUser,
  setEnrollmentStatus,
} from '../../test/helpers/factories.js';
import { DbClock } from '../prisma/db-clock.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { activeClassRecipients, NotificationsService } from './notifications.service.js';

describe('NotificationsService', () => {
  const prisma = new PrismaService(new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }));
  const clock = new DbClock(prisma);
  const notifications = new NotificationsService(prisma, clock);
  let actorId: string;
  let classId: string;
  let classCode: string;
  let a: string;
  let b: string;

  beforeAll(async () => {
    await prisma.$connect();
    actorId = (await createUser(prisma, { roles: ['ADMIN'] })).id;
    a = (await createUser(prisma, { roles: ['STUDENT'], grantedBy: actorId })).id;
    b = (await createUser(prisma, { roles: ['STUDENT'], grantedBy: actorId })).id;
    const klass = await createClass(prisma, { createdBy: actorId });
    classId = klass.id;
    classCode = klass.class_code;
  });
  afterAll(() => prisma.$disconnect());

  const event = (entityId: string) => ({
    eventType: 'assessment_change' as const,
    entityType: 'assessment',
    entityId,
    payload: { change: 'published', title: 'Week 4 quiz' },
    actorId,
  });

  it('AC-011-US2-03 returns only active recipients and handles an empty class', async () => {
    const klass = await createClass(prisma, { createdBy: actorId, status: 'active' });
    const recipients = () => prisma.transaction((tx) => activeClassRecipients(tx, klass.id));
    expect(await recipients()).toEqual([]);
    for (const status of ['active', 'suspended', 'withdrawn', 'completed'] as const) {
      const id =
        status === 'active'
          ? a
          : (
              await createUser(prisma, {
                roles: ['STUDENT'],
                grantedBy: actorId,
              })
            ).id;
      const enrollment = await createEnrollment(prisma, {
        classId: klass.id,
        studentId: id,
        approvedBy: actorId,
      });
      if (status !== 'active')
        await setEnrollmentStatus(prisma, {
          enrollmentId: enrollment.id,
          status,
          changedBy: actorId,
        });
    }
    expect(await recipients()).toEqual([a]);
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

  it('AC-006-US2-01 AC-011-US2-06 a rollback of the transaction leaves no row', async () => {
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

  describe('reading (feature 011, plan.md D5)', () => {
    type Db = Prisma.TransactionClient;
    const query = { page: 1, limit: 20 };
    const newStudent = async () =>
      (await createUser(prisma, { roles: ['STUDENT'], grantedBy: actorId })).id;
    const at = (value: unknown) => new Date(value as Date | string).getTime();
    const eventFor = (
      recipientId: string,
      options: { db?: Db; title?: string; entityId?: string; readAt?: Date } = {},
    ) =>
      createNotification(options.db ?? prisma, {
        recipientId,
        eventType: 'assessment_change',
        entityType: 'assessment',
        entityId: options.entityId ?? randomUUID(),
        payload: { title: options.title ?? 'Week 4 quiz', classId, change: 'published' },
        readAt: options.readAt,
      });
    const announcementFor = async (
      recipientId: string,
      options: { db?: Db; title?: string } = {},
    ) => {
      const db = options.db ?? prisma;
      const announcement = await createAnnouncement(db, {
        classId,
        authorId: actorId,
        title: options.title ?? 'Room change',
      });
      return createNotification(db, { recipientId, announcementId: announcement.id });
    };
    const readAtOf = async (id: string) =>
      (await prisma.notifications.findUniqueOrThrow({ where: { id } })).read_at;

    it('AC-011-US1-01 listForUser returns the newest notification first', async () => {
      const user = await newStudent();
      const first = await eventFor(user);
      const second = await announcementFor(user);
      const third = await eventFor(user);

      const page = await notifications.listForUser(user, query);

      expect(page.items.map((item) => item.id)).toEqual([third.id, second.id, first.id]);
      expect(page).toMatchObject({ total: 3, page: 1, limit: 20 });
    });

    it('AC-011-US1-01 listForUser breaks a tie of created_at by id, descending', async () => {
      const user = await newStudent();
      const eventIds = await Promise.all(
        ['one', 'two', 'three'].map(
          async (title) => (await eventFor(await newStudent(), { title })).event_id as string,
        ),
      );
      // One statement: `created_at` is the database's now(), the same for all three rows.
      const rows = await prisma.$queryRaw<{ id: string; created_at: Date }[]>`
        INSERT INTO notifications (recipient_id, event_id)
        SELECT ${user}::uuid, id FROM notification_events WHERE id = ANY(${eventIds}::uuid[])
        RETURNING id, created_at`;
      expect(rows).toHaveLength(3);
      expect(new Set(rows.map((row) => row.created_at.getTime())).size).toBe(1);

      const page = await notifications.listForUser(user, query);

      expect(page.items.map((item) => item.id)).toEqual(
        rows.map((row) => row.id).sort((x, y) => (x < y ? 1 : -1)),
      );
    });

    it('AC-011-US1-01 listForUser pages the list and counts every row in total', async () => {
      const user = await newStudent();
      const first = await eventFor(user);
      const second = await eventFor(user);
      await eventFor(user);

      const page = await notifications.listForUser(user, { page: 2, limit: 1 });

      expect(page.items.map((item) => item.id)).toEqual([second.id]);
      expect(page).toMatchObject({ total: 3, page: 2, limit: 1 });
      const last = await notifications.listForUser(user, { page: 3, limit: 1 });
      expect(last.items.map((item) => item.id)).toEqual([first.id]);
    });

    it('AC-011-US1-01 listForUser with unread keeps only the unread notifications', async () => {
      const user = await newStudent();
      await eventFor(user, { readAt: new Date() });
      const unreadEvent = await eventFor(user);
      const unreadAnnouncement = await announcementFor(user);

      const unread = await notifications.listForUser(user, { ...query, unread: true });
      const all = await notifications.listForUser(user, { ...query, unread: false });

      expect(unread.items.map((item) => item.id)).toEqual([unreadAnnouncement.id, unreadEvent.id]);
      expect(unread.total).toBe(2);
      expect(all.total).toBe(3);
    });

    it('AC-011-US1-01 listForUser returns only the notifications of the user', async () => {
      const user = await newStudent();
      const other = await newStudent();
      const mine = await eventFor(user);
      await eventFor(other);
      await announcementFor(other);

      const page = await notifications.listForUser(user, query);

      expect(page.items.map((item) => item.id)).toEqual([mine.id]);
      await expect(notifications.listForUser(await newStudent(), query)).resolves.toEqual({
        items: [],
        total: 0,
        page: 1,
        limit: 20,
      });
    });

    it('AC-011-US1-01 an announcement notification maps to the announcement, its title and class', async () => {
      const user = await newStudent();
      const announcement = await createAnnouncement(prisma, {
        classId,
        authorId: actorId,
        title: 'Room change',
      });
      const row = await createNotification(prisma, {
        recipientId: user,
        announcementId: announcement.id,
      });

      const [item] = (await notifications.listForUser(user, query)).items;

      expect(item).toMatchObject({
        id: row.id,
        kind: 'announcement',
        eventType: null,
        title: 'Room change',
        classId,
        classCode,
        entityType: null,
        entityId: announcement.id,
        payload: {},
        readAt: null,
      });
      expect(at(item.createdAt)).toBe(row.created_at.getTime());
    });

    it('AC-011-US1-01 an event notification maps its title and class from the payload', async () => {
      const user = await newStudent();
      const entityId = randomUUID();
      const row = await eventFor(user, { title: 'Week 5 quiz', entityId });

      const [item] = (await notifications.listForUser(user, query)).items;

      expect(item).toMatchObject({
        id: row.id,
        kind: 'event',
        eventType: 'assessment_change',
        title: 'Week 5 quiz',
        classId,
        classCode,
        entityType: 'assessment',
        entityId,
        payload: { title: 'Week 5 quiz', classId, change: 'published' },
        readAt: null,
      });
      expect(at(item.createdAt)).toBe(row.created_at.getTime());
    });

    it('AC-011-US1-01 an event without a class in its payload has no class and no class code', async () => {
      const user = await newStudent();
      await createNotification(prisma, {
        recipientId: user,
        eventType: 'assessment_change',
        entityType: 'assessment',
        entityId: randomUUID(),
        payload: { title: 'No class' },
      });

      const [item] = (await notifications.listForUser(user, query)).items;

      expect(item).toMatchObject({ title: 'No class', classId: null, classCode: null });
    });

    it('AC-011-US1-01 a read notification lists its read time', async () => {
      const user = await newStudent();
      const row = await eventFor(user, { readAt: new Date() });

      const [item] = (await notifications.listForUser(user, query)).items;

      expect(at(item.readAt)).toBe((await readAtOf(row.id))?.getTime());
    });

    it('countUnread counts only the unread notifications of the user', async () => {
      const user = await newStudent();
      await expect(notifications.countUnread(user)).resolves.toBe(0);
      await eventFor(user, { readAt: new Date() });
      await eventFor(user);
      await announcementFor(user);
      await eventFor(await newStudent());

      await expect(notifications.countUnread(user)).resolves.toBe(2);
    });

    it('markRead stores a read time and returns the notification as read', async () => {
      const user = await newStudent();
      const row = await eventFor(user);

      const marked = await notifications.markRead(user, row.id);

      const stored = await readAtOf(row.id);
      expect(stored).not.toBeNull();
      expect(marked).toMatchObject({ id: row.id, kind: 'event' });
      expect(at(marked.readAt)).toBe(stored?.getTime());
      await expect(notifications.countUnread(user)).resolves.toBe(0);
    });

    it('markRead marks an announcement notification too', async () => {
      const user = await newStudent();
      const row = await announcementFor(user);

      const marked = await notifications.markRead(user, row.id);

      expect(marked).toMatchObject({ id: row.id, kind: 'announcement' });
      expect(await readAtOf(row.id)).not.toBeNull();
    });

    it('markRead leaves the notification of another user of the same event unread', async () => {
      const user = await newStudent();
      const other = await newStudent();
      const entityId = randomUUID();
      const mine = await eventFor(user, { entityId });
      const theirs = await eventFor(other, { entityId });
      expect(theirs.event_id).toBe(mine.event_id);

      await notifications.markRead(user, mine.id);

      expect(await readAtOf(theirs.id)).toBeNull();
      await expect(notifications.countUnread(other)).resolves.toBe(1);
    });

    it('markRead on a read notification changes nothing and returns it', async () => {
      const user = await newStudent();
      const row = await eventFor(user);
      const first = await notifications.markRead(user, row.id);
      const stored = await readAtOf(row.id);

      const again = await notifications.markRead(user, row.id);

      expect(at(again.readAt)).toBe(at(first.readAt));
      expect((await readAtOf(row.id))?.getTime()).toBe(stored?.getTime());
    });

    it('markRead right after notify stores a read time not earlier than created_at', async () => {
      const user = await newStudent();
      for (let i = 0; i < 10; i += 1) {
        const entityId = randomUUID();
        await prisma.transaction((tx) =>
          notifications.notify(tx, { ...event(entityId), payload: { title: 'Quick', classId } }, [
            user,
          ]),
        );
        const row = await prisma.notifications.findFirstOrThrow({
          where: { recipient_id: user, notification_events: { entity_id: entityId } },
        });

        const marked = await notifications.markRead(user, row.id);

        expect(at(marked.readAt)).toBeGreaterThanOrEqual(row.created_at.getTime());
        expect((await readAtOf(row.id))?.getTime()).toBeGreaterThanOrEqual(
          row.created_at.getTime(),
        );
      }
    });

    it('markRead takes the read time from the database statement, not from the clock', async () => {
      const staleClock = {
        now: () => Promise.resolve(new Date('2000-01-01T00:00:00Z')),
      } as unknown as DbClock;
      const service = new NotificationsService(prisma, staleClock);
      const user = await newStudent();
      const row = await eventFor(user);

      await service.markRead(user, row.id);

      const stored = await readAtOf(row.id);
      expect(stored?.getTime()).toBeGreaterThan(new Date('2001-01-01T00:00:00Z').getTime());
      expect(stored?.getTime()).toBeLessThanOrEqual(Date.now() + 5000);
    });

    it('markRead refuses a notification of another user and changes nothing', async () => {
      const user = await newStudent();
      const owner = await newStudent();
      const row = await eventFor(owner);

      await expect(notifications.markRead(user, row.id)).rejects.toMatchObject({
        status: 403,
        code: 'not_allowed',
      });
      expect(await readAtOf(row.id)).toBeNull();
    });

    it('markRead refuses an unknown id with the same answer as a foreign one', async () => {
      const user = await newStudent();

      await expect(notifications.markRead(user, randomUUID())).rejects.toMatchObject({
        status: 403,
        code: 'not_allowed',
      });
    });
  });
});
