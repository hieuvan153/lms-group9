/*
 * The write path of notifications (feature 006, plan.md D11). Feature 011 adds reading,
 * read state and the screen; features 007 and 009 to 011 call the same operation.
 */
import { Injectable } from '@nestjs/common';
import type { notification_event_type, Prisma } from '../generated/prisma/client.js';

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
}
