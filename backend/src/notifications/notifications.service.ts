/*
 * The write path of notifications (feature 006, plan.md D11). Feature 011 adds reading,
 * read state and the screen; features 007 and 009 to 011 call the same operation.
 */
import { Injectable, Logger } from '@nestjs/common';
import { notAllowed } from '../common/api-error.js';
import type { Page } from '../common/pagination.js';
import type { notification_event_type, Prisma } from '../generated/prisma/client.js';
import { DbClock } from '../prisma/db-clock.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { dueReminderRecipients } from './deadline-reminder-queries.js';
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

export async function activeClassRecipients(tx: Prisma.TransactionClient, classId: string) {
  const rows = await tx.enrollments.findMany({
    where: { class_id: classId, status: 'active' },
    select: { student_id: true },
  });
  return rows.map(({ student_id }) => student_id);
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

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

  async createDeadlineReminders(): Promise<number> {
    const due = await dueReminderRecipients(this.prisma, await this.clock.now());
    let count = 0;
    for (const assessmentId of new Set(due.map((row) => row.assessment_id))) {
      try {
        if (await this.writeReminder(assessmentId)) count++;
      } catch (error) {
        this.logger.error(`Deadline reminder for ${assessmentId} failed: ${String(error)}`);
      }
    }
    return count;
  }

  private async writeReminder(assessmentId: string) {
    return this.prisma.transaction(async (tx) => {
      // Serialize the existence check and creation, including across concurrent job runs.
      const [assessment] = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM assessments
         WHERE id = ${assessmentId}::uuid AND status = 'published'
         FOR NO KEY UPDATE
      `;
      if (!assessment) return false;
      // The scan may be stale after the lock wait. Read eligibility again before sending.
      const recipients = await dueReminderRecipients(tx, await this.clock.now(tx), assessmentId);
      if (!recipients.length) return false;
      const { title, class_id, open_at, close_at } = recipients[0];
      await this.notify(
        tx,
        {
          eventType: 'deadline_reminder',
          entityType: 'assessment',
          entityId: assessmentId,
          actorId: null,
          payload: {
            title,
            classId: class_id,
            openAt: open_at.toISOString(),
            closeAt: close_at.toISOString(),
          },
        },
        recipients.map((row) => row.student_id),
      );
      return true;
    });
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
