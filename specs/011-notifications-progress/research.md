# Research: Notifications and progress

Only decisions that had a real alternative.

## 1. How the open page learns of a new notification

- **Decision**: the client asks `GET /api/notifications/unread-count` every 60 seconds with `refetchInterval` of TanStack Query, only while the tab is visible, and again when the tab gets the focus.
- **Rationale**: the architecture decides "polling for notifications, no WebSocket" (section 8), the constitution forbids WebSocket without a measured need, and the Database Design sized the index `ix_notifications_unread` for "polling every 60 seconds". With 30 users this is one indexed count per user per minute.
- **Alternatives considered**: WebSocket or server-sent events: a permanent connection through the proxy for an event that may wait a minute; polling the whole list: more data for the same information; a shorter interval: no requirement asks for it.

## 2. Where the sentence of a notification is built

- **Decision**: the server returns the kind, the display values (`title`, `classId`, `payload`) and the record; the client's `notification-text.ts` holds one sentence template and one link target per kind.
- **Rationale**: the interface text is English for the MVP and lives in the client everywhere else; a wording change or a new target page needs no API change; the payload stays small and free of text that could go stale.
- **Alternatives considered**: storing the final sentence in `payload` when the event is created: every caller in four modules would write user-facing text, and old notifications could never be reworded; building the sentence in `NotificationsService`: same information, but then the server must also know the client's routes for the link.

## 3. Announcements and `notification_events`

- **Decision**: an announcement creates `notifications` rows that point to the announcement (`announcement_id`), and no `notification_events` row.
- **Rationale**: this is what the schema models: `ck_notifications_source` demands exactly one source, and `notification_event_type` has no value for announcements. ER12: "each personal Notification has one recipient and a business event or announcement reference".
- **Alternatives considered**: an event row per announcement: there is no fitting event kind, and the title would be stored twice.

## 4. A helper for "the students of a class"

- **Decision**: `NotificationsService.classRecipients(tx, classId)` returns the students with an active enrollment; `materials` and the announcements use it.
- **Rationale**: the rule "only active enrollments receive class notifications" (BR2) is then written once inside the module that owns notifications; `notifications` may read `enrollments` through `prisma` (Architecture 3.3 rule 4).
- **Alternatives considered**: each caller queries `enrollments` (as feature 006 does for one call): three copies of the same rule; `EnrollmentsService` of module `classes`: `notifications` may not depend on `classes`.

## 5. Views in queries

- **Decision**: `v_enrollment_progress`, `v_published_assessment_scores` and `v_assessment_totals` are read with `prisma.$queryRaw` and typed by a small interface next to the query, always filtered by a constant array of ids.
- **Rationale**: feature 001 does not introspect views, and `schema.prisma` is never edited by hand. The Database Design notes that these views are fast only with a constant `= ANY(array)` or `=` filter, which a raw query states exactly.
- **Alternatives considered**: enabling view introspection in `schema.prisma`: a change to the skeleton's generator settings for three read queries; recomputing the selected score in TypeScript: would re-implement `score_policy` and the exception rules outside the database (Constitution II).

## 6. Progress states

- **Decision**: four states computed in the service from the student's attempts and the database time: `submitted`, `in_progress`, `missing`, `upcoming`.
- **Rationale**: US-6.1 names submitted, missing and upcoming; a running attempt fits none of them, so it gets its own label. `v_enrollment_progress` gives the two totals of the card header and is used as it is.
- **Alternatives considered**: a new view for the per-assessment state: a schema change; deciding the state in the browser: the browser's clock must not decide (constitution).

## 7. How deadline reminders are created (decision D17 of 14 Nov 2026)

- **Decision**: a timer in the API process (`DeadlineReminderJob`, every 5 minutes) calls `NotificationsService.createDeadlineReminders()`. One query finds the published assessments that close within 24 hours and have no `deadline_reminder` event yet, with their students who have not submitted; one `notify` call per assessment writes the event and the notifications. "Already reminded" is read from `notification_events`; nothing else is stored.
- **Rationale**: it is the pattern the project already has for timed work (the auto-submit job of feature 007), needs no package and no schema change, and stays inside the dependency rules: `notifications` reads the other modules' tables through `prisma` (Architecture 3.3 rule 4) and writes only its own. A restart loses nothing, because the next run finds every assessment that is still due.
- **Alternatives considered**: creating the reminder at publication with a "show from" time: `notifications` has no column for a later delivery, and the recipients must be those who have not submitted 24 hours before closing, which is not known at publication; a timer per assessment (`setTimeout` at `close_at` minus 24 hours): lost at a restart and wrong after a cancellation; the package `@nestjs/schedule` with a cron expression: a new dependency for one `setInterval`; a reminder per student with its own bookkeeping table: a schema change; calling `AssessmentsService` or `AttemptsService` for the data: `notifications` may not depend on feature modules.
