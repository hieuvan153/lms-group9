import { Prisma } from '../generated/prisma/client.js';
import type { DbClient } from '../prisma/db-clock.js';

const REMINDER_LEAD_HOURS = 24;

export interface ReminderRecipient {
  assessment_id: string;
  title: string;
  class_id: string;
  open_at: Date;
  close_at: Date;
  student_id: string;
}

export function dueReminderRecipients(db: DbClient, now: Date, assessmentId?: string) {
  const assessment = assessmentId ? Prisma.sql`AND a.id = ${assessmentId}::uuid` : Prisma.empty;
  return db.$queryRaw<ReminderRecipient[]>`
    SELECT a.id AS assessment_id, a.title, a.class_id, a.open_at, a.close_at, en.student_id
      FROM assessments a
      JOIN classes c ON c.id = a.class_id AND c.status <> 'closed'
      JOIN enrollments en ON en.class_id = a.class_id AND en.status = 'active'
     WHERE a.status = 'published'
       AND a.close_at > ${now}::timestamptz
       AND a.close_at <= ${now}::timestamptz + ${REMINDER_LEAD_HOURS}::int * interval '1 hour'
       ${assessment}
       AND NOT EXISTS (
         SELECT 1 FROM notification_events e
          WHERE e.event_type = 'deadline_reminder'
            AND e.entity_type = 'assessment' AND e.entity_id = a.id
       )
       AND NOT EXISTS (
         SELECT 1 FROM attempts t
          WHERE t.enrollment_id = en.id AND t.assessment_id = a.id
            AND t.status IN ('submitted', 'auto_submitted')
       )
     ORDER BY a.close_at, a.id
  `;
}
