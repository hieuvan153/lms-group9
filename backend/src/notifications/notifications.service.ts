/*
 * The write path of notifications (feature 006, plan.md D11). Feature 011 adds reading,
 * read state and the screen; features 007 and 009 to 011 call the same operation.
 */
import { Injectable } from '@nestjs/common';
import { notAllowed } from '../common/api-error.js';
import type { Page } from '../common/pagination.js';
import type { notification_event_type, Prisma } from '../generated/prisma/client.js';
import { DbClock } from '../prisma/db-clock.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ListNotificationsDto } from './dto/list-notifications.dto.js';
import {
  classIdsOf,
  notificationInclude,
  toNotification,
  type NotificationRow,
} from './notification-views.js';

export interface NotificationEvent {
  eventType: notification_event_type;
  entityType: string;
  entityId: string;
  payload: Prisma.InputJsonObject;
  /** null when the system acts (for example a job). */
  actorId: string | null;
}

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: DbClock,
  ) {}

  /** One event and one notification per distinct recipient, inside the caller's transaction. */
  async notify(
    tx: Prisma.TransactionClient,
    event: NotificationEvent,
    recipientIds: readonly string[],
  ): Promise<void> {
    const recipients = [...new Set(recipientIds)];
    if (!recipients.length) return;
    const { id } = await tx.notification_events.create({
      data: {
        event_type: event.eventType,
        entity_type: event.entityType,
        entity_id: event.entityId,
        payload: event.payload,
        actor_id: event.actorId,
      },
      select: { id: true },
    });
    await tx.notifications.createMany({
      data: recipients.map((recipient_id) => ({ recipient_id, event_id: id })),
    });
  }

  /** The caller's notifications, newest first; `unread: true` keeps the unread ones. */
  async listForUser(
    userId: string,
    query: Pick<ListNotificationsDto, 'page' | 'limit' | 'unread'>,
  ): Promise<Page<ReturnType<typeof toNotification>>> {
    const where: Prisma.notificationsWhereInput = {
      recipient_id: userId,
      ...(query.unread ? { read_at: null } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.notifications.findMany({
        where,
        include: notificationInclude,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.notifications.count({ where }),
    ]);
    const codes = await this.classCodes(rows);
    return {
      items: rows.map((row) => toNotification(row, codes)),
      total,
      page: query.page,
      limit: query.limit,
    };
  }

  countUnread(userId: string): Promise<number> {
    return this.prisma.notifications.count({ where: { recipient_id: userId, read_at: null } });
  }

  /**
   * Marks the caller's notification as read and returns it (already read: unchanged). The
   * database sets the time (`now()`), so it is never before `created_at` (`ck_notifications_read`).
   * A foreign or unknown id gives the same answer.
   */
  async markRead(userId: string, notificationId: string) {
    await this.prisma.$executeRaw`
      UPDATE notifications SET read_at = now()
       WHERE id = ${notificationId}::uuid AND recipient_id = ${userId}::uuid AND read_at IS NULL
    `;
    const row = await this.prisma.notifications.findFirst({
      where: { id: notificationId, recipient_id: userId },
      include: notificationInclude,
    });
    if (!row) throw notAllowed();
    return toNotification(row, await this.classCodes([row]));
  }

  /** Class id → class code for the classes the rows refer to, in one query. */
  private async classCodes(rows: readonly NotificationRow[]): Promise<Map<string, string>> {
    const classes = await this.prisma.classes.findMany({
      where: { id: { in: classIdsOf(rows) } },
      select: { id: true, class_code: true },
    });
    return new Map(classes.map((row) => [row.id, row.class_code]));
  }
}
