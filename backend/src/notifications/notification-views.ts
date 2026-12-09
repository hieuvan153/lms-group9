/*
 * Rows → the shared objects of specs/011-notifications-progress/contracts/api.md. Times are Date
 * objects here (ISO strings in JSON); the sentence of a notification is built by the client.
 */
import type { Prisma } from '../generated/prisma/client.js';

export const notificationInclude = {
  notification_events: true,
  announcements: true,
} as const satisfies Prisma.notificationsInclude;
export type NotificationRow = Prisma.notificationsGetPayload<{
  include: typeof notificationInclude;
}>;

export const announcementInclude = {
  users: { select: { id: true, full_name: true } },
} as const satisfies Prisma.announcementsInclude;
export type AnnouncementRow = Prisma.announcementsGetPayload<{
  include: typeof announcementInclude;
}>;

type Payload = Record<string, unknown>;

function payloadOf(value: Prisma.JsonValue | undefined): Payload {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value : {};
}

const text = (value: unknown): string | null => (typeof value === 'string' ? value : null);

/** The class ids a page of rows refers to, to read their codes with one query. */
export function classIdsOf(rows: readonly NotificationRow[]): string[] {
  const ids = rows.map(
    (row) =>
      row.announcements?.class_id ?? text(payloadOf(row.notification_events?.payload).classId),
  );
  return [...new Set(ids.filter((id): id is string => id !== null))];
}

/** The Notification object; `classCodes` maps class id → class code. */
export function toNotification(row: NotificationRow, classCodes: ReadonlyMap<string, string>) {
  const announcement = row.announcements;
  const event = row.notification_events;
  const payload = payloadOf(event?.payload);
  const classId = announcement?.class_id ?? text(payload.classId);
  return {
    id: row.id,
    kind: announcement ? ('announcement' as const) : ('event' as const),
    eventType: event?.event_type ?? null,
    title: announcement?.title ?? text(payload.title) ?? '',
    classId,
    classCode: classId ? (classCodes.get(classId) ?? null) : null,
    entityType: event?.entity_type ?? null,
    entityId: announcement?.id ?? event?.entity_id ?? null,
    payload: announcement ? {} : payload,
    createdAt: row.created_at,
    readAt: row.read_at,
  };
}

/** The Announcement object, with the author's name. */
export function toAnnouncement(row: AnnouncementRow) {
  return {
    id: row.id,
    classId: row.class_id,
    title: row.title,
    body: row.body,
    author: { id: row.users.id, fullName: row.users.full_name },
    publishedAt: row.published_at,
  };
}
