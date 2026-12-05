# Implementation Plan: Notifications and progress

**Branch**: `011-notifications-progress` | **Date**: 2026-11-12, revised 2026-12-01 against the code of Sprints 1 and 2, and 2026-12-05 after the answers to `Questions_Human.md` section G | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/011-notifications-progress/spec.md`

## Summary

Complete the module `notifications`. Feature 006 created `NotificationsService.notify(tx, event, recipientIds)` (the write path); this feature confirms that signature unchanged and adds the reading side: `NotificationsController` with the user's list, the unread count and "mark as read"; the event of BR20 that no feature creates yet (`material_update`, inside `MaterialsService`), a test that pins the `submission_confirmed` event of feature 007, and a sentence for every kind of event; `AnnouncementsController` / `AnnouncementsService` for class announcements with one notification per active student; and `ProgressController` / `ProgressService`, which read enrollments, assessments, attempts and the views `v_enrollment_progress`, `v_published_assessment_scores` and `v_assessment_totals` for "My progress" and for the participation of a class. The client gets a notification symbol with the unread count in `AppLayout`, polled every 60 seconds with TanStack Query, the pages "Notifications" and "My progress", and the class tabs "Announcements" and "Participation". Since the decision of 14 Nov 2026 (D17) the module also creates deadline reminders: `DeadlineReminderJob` calls `NotificationsService.createDeadlineReminders()` every 5 minutes, which writes one `deadline_reminder` event per published assessment that closes within 24 hours, for the students of the class who have not submitted (D10). The reminder has no endpoint and no screen of its own: it appears in the notification list. What Sprints 1 and 2 built, and what this plan therefore names differently from its first draft, is in "Changes of 1 Dec 2026" at the end.

## Technical Context

**Language/Version**: TypeScript (strict) on Node.js 24 LTS (feature 001)

**Primary Dependencies**: from 001 and 002. No new package. Polling uses `refetchInterval` of TanStack Query; the timer of the reminder job is `setInterval`, as in feature 007.

**Storage**: PostgreSQL 18; tables written: `announcements`, `notification_events`, `notifications`; read: `enrollments`, `classes`, `courses`, `teaching_assignments`, `assessments`, `attempts`, `student_profiles`, `users`, `material_publications`, `materials`; views read: `v_enrollment_progress`, `v_published_assessment_scores`, `v_assessment_totals`

**Testing**: Jest unit tests beside the code, Supertest API tests in `backend/test/notifications/`, Vitest with React Testing Library for the client logic (`*.test.ts` and `*.test.tsx` beside the client files), Playwright journeys in `e2e/tests/`

**Target Platform**: as feature 001

**Project Type**: Web application (API + client)

**Performance Goals**: unread count answered from the partial index `ix_notifications_unread` in a few milliseconds (it is asked by every open page once a minute); a class event for 30 students writes its 30 notifications in one statement (SC-003); the reminder check is one read-only statement every 5 minutes

**Constraints**: `notifications` may depend only on `auth`, `policy`, `prisma` and is called by `materials`, `assessments`, `attempts`, `results`; it calls no feature module and reads their tables through `prisma` (Architecture 3.3 rule 4); no WebSocket (Constitution III, Architecture section 8); no schema change; `notification_event_type` is fixed (its eight values are enough: `deadline_reminder` exists, and no event of the spec lacks a value); the reminder job reads `assessments`, `classes`, `enrollments` and `attempts` through `prisma` and imports no feature module (D10)

**Scale/Scope**: 4 stories of the backlog and 1 story added by decision D17, 6 stories in the spec, 8 endpoints, 1 timer job, 2 pages, 2 class tabs, 1 layout element; classes of about 30 students

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Result |
|---|---|
| I. Requirements come first | Pass. Traces to US-6.1 to US-6.4, F6.1 to F6.4, BR20, BR12, BR2, BR10, ER12, Use Case Diagram 3. No open point is left in the spec: D15 to D19 were answered on 14 Nov 2026. Deadline reminders trace to decision D17, to the "Done when" of US-6.4 in the product backlog and to UC-62 of SRS version 3 (accepted 5 Dec 2026, G20), not to a story of their own (open question 8). No e-mail and no editing of announcements is added. |
| II. The database guards data, the application guards access | Pass, with one rule kept by the application (Complexity Tracking): no announcement in a closed class. One source per notification, one notification per recipient and source, and immutable identity columns are the database's (`ck_notifications_source`, `uq_notifications_event`, `uq_notifications_announcement`, `notifications_immutable`). The services check who may read: own notifications only; class membership through `ClassPolicy`; the Admin role alone reads no progress. |
| III. Simplicity first | Pass. Polling with the query library already in use; no new dependency; progress and participation are plain queries on existing tables and views, with no stored statistics. The reminder job is one `setInterval` in one class and one query, the pattern of the auto-submit job; it has no queue, no stored schedule and no setting per assessment. |
| IV. Think before coding | Pass. Assumptions in the spec; decisions in research.md; open questions below. |
| V. Surgical changes | Pass. Outside `notifications`: two calls in `MaterialsService` (announced by the plan of 004) with one more constructor argument there, the seed, `factories.ts`, `AppLayout.tsx` and `router.tsx`, and one variable in `config/env.ts`, `.env.example`, `docker-compose.yml` and the test set-up for the reminder job. `NotificationsService.notify` keeps its signature; the constructor of the class gets two arguments, which changes one line in each of four unit test files of features 006 and 007 (D2). The events of features 006 and 007 are not touched. |
| VI. Goal-driven, test-first work | Pass. Every scenario maps to a test (tasks.md, last table); read access is tested per role; every event kind has a created and a not-created case. |

Re-check after design: no violation; Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/011-notifications-progress/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md, tasks.md
├── contracts/api.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
database/seed/seed-data.json               CHANGED: assessment AS4, announcement AN1 with its notifications (data-model.md section 6)
.env.example                               CHANGED: DEADLINE_REMINDER_INTERVAL_MS
docker-compose.yml                         CHANGED: DEADLINE_REMINDER_INTERVAL_MS in the `environment` list of the service `api`
backend/
├── scripts/seed.ts                        CHANGED: insert the rows above
├── src/
│   ├── config/env.ts, env.spec.ts         CHANGED: DEADLINE_REMINDER_INTERVAL_MS (default 300000; 0 = job off)
│   ├── notifications/                     (today: notifications.module.ts, notifications.service.ts, notifications.service.spec.ts)
│   │   ├── notifications.module.ts        CHANGED: imports AuthModule, PolicyModule; controllers, services and the job below
│   │   ├── notifications.service.ts       CHANGED: NotificationsService gets a constructor (PrismaService, DbClock) and classRecipients, listForUser, countUnread, markRead, createDeadlineReminders (notify unchanged)
│   │   ├── notifications.service.spec.ts  CHANGED: new cases; `new NotificationsService(prisma, clock)`
│   │   ├── deadline-reminder.job.ts       new: DeadlineReminderJob (timer; D10)
│   │   ├── notifications.controller.ts    new: NotificationsController
│   │   ├── notification-views.ts          new: rows → Notification, Announcement objects of the contract
│   │   ├── announcements.controller.ts    new: AnnouncementsController
│   │   ├── announcements.service.ts       new: AnnouncementsService
│   │   ├── progress.controller.ts         new: ProgressController
│   │   ├── progress.service.ts            new: ProgressService
│   │   ├── dto/list-notifications.dto.ts, post-announcement.dto.ts   new
│   │   └── *.spec.ts                      new, beside each new service and the job
│   ├── materials/
│   │   ├── materials.module.ts            CHANGED: imports NotificationsModule
│   │   ├── materials.service.ts           CHANGED: constructor gets NotificationsService; notify in publishInTransaction and switchVersion (D3)
│   │   └── materials.service.spec.ts      CHANGED: the three `new MaterialsService(…)` get the new argument
│   ├── assessments/assessments.service.spec.ts, assessment-approvals.service.spec.ts   CHANGED: one line each, `new NotificationsService(prisma, clock)` (D2)
│   └── attempts/attempts.service.spec.ts  CHANGED: the same line (D2)
└── test/
    ├── helpers/factories.ts               CHANGED: createNotification, createAnnouncement (new); attempts are built with the existing createAttempt and finalizeAttemptRow
    ├── helpers/global-setup.ts            CHANGED: DEADLINE_REMINDER_INTERVAL_MS = 0 for the Jest runs
    ├── jest-coverage.config.ts            CHANGED: `src/notifications/**` in `collectCoverageFrom`, with the 80% threshold for its services (T051)
    ├── prisma/seed.api-spec.ts            CHANGED: expects the new seed rows
    └── notifications/                     new folder
        ├── notifications.api-spec.ts, notification-events.api-spec.ts
        ├── announcements.api-spec.ts, progress.api-spec.ts, participation.api-spec.ts
        └── deadline-reminders.api-spec.ts
frontend/src/
├── app/AppLayout.tsx                      CHANGED: NotificationBell in the header, left of "View as"; `NavLink` "Notifications" in both blocks, `NavLink` "My progress" in the block of lecturers and students (Student view only); breadcrumb texts; leaving `/my-progress` when the view changes (D9)
├── app/router.tsx                         CHANGED: the routes and the `classRoutes` of this feature are added by hand
├── shared/api/mock-notifications.ts       new: answers of this feature for `npm run dev:mock` (D9), registered in mock-backend.ts
└── features/notifications/                new folder
    ├── routes.tsx                         new: `notificationRoutes` (/notifications, /my-progress) and `classRoutes` ("Announcements", "Participation")
    ├── api.ts                             types and hooks
    ├── notification-text.ts               sentence and link target per kind of notification
    ├── NotificationBell.tsx               symbol with unread count, polled
    ├── NotificationsPage.tsx              NotificationsPage
    ├── AnnouncementsTab.tsx               class tab: list; "Post announcement" for lecturers
    ├── PostAnnouncementDialog.tsx
    ├── MyProgressPage.tsx                 MyProgressPage
    ├── ParticipationTab.tsx               class tab for lecturers: counts and "Not submitted" list
    └── *.test.ts, *.test.tsx              client unit tests beside the files they test (Vitest)
e2e/
├── helpers/seed.ts                        CHANGED: `assessments.as4`, new `announcements.an1`
└── tests/notifications.spec.ts, announcements.spec.ts, progress.spec.ts   new; each calls `reloadSeed()` first
```

**Structure Decision**: module `notifications` and client folder `features/notifications`, as the architecture assigns announcements, notification events and progress to this module. `NotificationBell` lives in the feature folder and is used by `app/AppLayout.tsx` (`app` may import `features`). The backend module exists since feature 006 with the write path only; the client folder does not exist yet.

## Design decisions

### D1. Design classes

Class Diagram 3 gives the domain classes `Announcement` (`publish()`), `NotificationEvent`, `Notification` (`markRead()`). No sequence diagram covers this feature; the classes follow the pattern of diagrams 4a and 4b.

| Class | File | Operations |
|---|---|---|
| `NotificationBell` | `frontend/src/features/notifications/NotificationBell.tsx` | `refresh()` (every 60 seconds), `open()` |
| `NotificationsPage` | `…/NotificationsPage.tsx` | `load(page, unreadOnly)`, `markRead(notificationId)`, `openTarget(notification)` |
| `AnnouncementsTab` | `…/AnnouncementsTab.tsx` | `load()`, `post(title, body)` |
| `MyProgressPage` | `…/MyProgressPage.tsx` | `load()` |
| `ParticipationTab` | `…/ParticipationTab.tsx` | `load()`, `showNotSubmitted(assessmentId)` |
| `NotificationsController` | `backend/src/notifications/notifications.controller.ts` | `list(query)`, `unreadCount()`, `markRead(notificationId)` |
| `NotificationsService` | `…/notifications.service.ts` | from 006: `notify(tx, event, recipientIds)`; added: constructor `(prisma: PrismaService, clock: DbClock)`, `classRecipients(tx, classId): string[]`, `listForUser(userId, query): Page<Notification>`, `countUnread(userId): number`, `markRead(userId, notificationId): Notification`, `createDeadlineReminders(): number` |
| `DeadlineReminderJob` | `…/deadline-reminder.job.ts` | `onModuleInit()`, `onModuleDestroy()`, `tick()` (calls `createDeadlineReminders()` every 5 minutes); the same three operations as `AutoSubmitJob` and `GradingJob` |
| `AnnouncementsController` | `…/announcements.controller.ts` | `listForClass(classId, query)`, `post(classId, dto)` |
| `AnnouncementsService` | `…/announcements.service.ts` | `listForClass(classId, user, query)`, `post(classId, dto, actor)` (the `Announcement.publish()` of the class diagram) |
| `ProgressController` | `…/progress.controller.ts` | `getOwnProgress()`, `getClassParticipation(classId)`, `listNotSubmitted(assessmentId, query)` |
| `ProgressService` | `…/progress.service.ts` | `getOwnProgress(student)`, `getClassParticipation(classId, actor)`, `listNotSubmitted(assessmentId, actor, query)` |

`ClassPolicy` (feature 002, `backend/src/policy/class-policy.service.ts`) is used unchanged: `classRoleOf(user, classId)` returns `'responsible'`, `'supporting'`, `'student'` or `null`. `Page<T>` is `{ items, total, page, limit }` of `backend/src/common/pagination.ts`; the envelope turns it into `data` and `meta`.

### D2. `NotificationsService.notify`: the signature of feature 006 is confirmed

`notify(tx, event: { eventType, entityType, entityId, payload, actorId }, recipientIds: string[]): Promise<void>` stays exactly as feature 006 wrote it: one `notification_events` row, one `notifications` row per distinct recipient, inside the caller's transaction, nothing at all for an empty recipient list. This answers open question 7 of the plan of 006. As built (`backend/src/notifications/notifications.service.ts`): the event type is the exported interface `NotificationEvent`, `payload` is a `Prisma.InputJsonObject`, `recipientIds` is a `readonly string[]`, and three unit cases already pin the behaviour (`notifications.service.spec.ts`, titles `AC-006-US2-01 …`).

The class has no constructor today, and four unit test files create it with `new NotificationsService()`: `notifications.service.spec.ts`, `assessments/assessments.service.spec.ts`, `assessments/assessment-approvals.service.spec.ts` and `attempts/attempts.service.spec.ts`. The reading operations and the reminder need `PrismaService` and `DbClock` (both exported by the global `PrismaModule`), so the class gets the constructor `(prisma, clock)` and each of the four files passes the `prisma` and the clock it already has. `notify` and `classRecipients` use only the `tx` they are given. Putting the reading side into a second class would leave the four files alone; it is not done, to keep one service per table group (Decided 5 Dec 2026, G35). T009 makes this change and is merged in the first days of the sprint, before features 009 and 010 start to call `notify`; a unit test of 009 or 010 that creates the class by hand passes `(prisma, clock)` from then on.

Added: `classRecipients(tx, classId)` returns the `student_id` of the `enrollments` of the class with `status = 'active'`. Callers in `materials` use it instead of reading `enrollments` themselves. Feature 006 has the same query as the private `AssessmentsService.activeStudents(tx, classId)`; it stays as it is.

Rules for every caller (data-model.md section 3 has the table of kinds):

- `payload` always has `title` (what the sentence names) and `classId`; it never has a mark, an answer or a key. The four calls that exist today (publish and cancel in `AssessmentsService`, `afterFinalize` and `recordInactiveEnrollment` in `AttemptsService`) all follow this; data-model.md section 3 lists their payloads as they are stored.
- `actorId` is the acting user, or `null` for the auto-submit job and for the reminder job (ER12: "system-generated events have no invented staff author").
- The call is inside the transaction of the change, so FR-009 holds without further code.

### D3. Material updates (`MaterialsService`, feature 004)

No code of feature 004 notifies today. As built, `MaterialsService.publish(classId, dto: PublishMaterialDto, actor)` writes in the private `publishInTransaction(tx, classId, dto, actor, now)`, and `switchVersion(id, dto: SwitchVersionDto, actor)` writes in the callback `(tx, row, now)` that it gives to `writePublication`. The call goes into these two places, after the audit row of the change: when the publication row is shown to students now, which is `visibility(row, now) === 'shown'` of `publication-view.ts` (`status = 'published'`, `release_at` null or not after `now`, `available_until` null or after `now`; `now` is the `DbClock` value both operations already hold), call `notify(tx, { eventType: 'material_update', entityType: 'material_publication', entityId: row.id, payload: { change, title: row.material_versions.materials.title, classId: row.class_id }, actorId: actor.id }, await classRecipients(tx, row.class_id))` with `change` = `'published'` or `'version_switched'`. In `publishInTransaction` the call is made only when the entry was not published before (`existing` is null or its status was `draft`, the state of an entry that was only placed with `place`); publishing a `hidden` entry again through the same endpoint notifies nobody, like `show`. `MaterialsService` gets `NotificationsService` as a fifth constructor argument; `materials.service.spec.ts` creates the service three times by hand and passes it there. `hide`, `show` and changes of the release conditions notify nobody (spec FR-007). A publication with a `release_at` in the future notifies nobody, neither now nor when that time arrives (decided 14 Nov 2026, D16); the reminder job of D10 does not look at materials. `materials.module.ts` adds `NotificationsModule` to its `imports` (allowed: Architecture 3.3); the `withAccess` form of the module is not touched.

### D4. Events written by feature 007 (module `attempts`)

Feature 007 writes two events in the transaction that finalizes an attempt (`AttemptsService.afterFinalize` and `recordInactiveEnrollment`, `backend/src/attempts/attempts.service.ts`), and this feature writes neither of them again. Read on 1 Dec 2026, the code writes exactly these values:

- `submission_confirmed`: `entityType` `'attempt'`, `entityId` = attempt id, payload `{ title, classId, assessmentId, submittedAt, automatic }`, `actorId` = the student or `null` for the auto-submit job, recipient = the student. A repeated submit request finalizes nothing and creates no second notification. A submit request of the student that arrives after the deadline gives `automatic: true` with the student as `actorId`.
- BR23: when the enrollment of the finalized attempt is no longer active: `assessment_change` with `entityType` `'attempt'` and payload `{ change: 'enrollment_changed_during_attempt', title, classId, assessmentId, studentId, attemptNo, enrollmentStatus }`, `actorId` always `null`, recipient = the current responsible lecturer of the class (the teaching assignment with `teaching_role = 'responsible'` and `valid_to` null); a class without one gets the audit row and no notification.

This feature pins both with a test (T017) and gives each a sentence (D9). The code agrees with this section, so T020 is expected to close without a change. An attempt that is cancelled with its assessment gets no event of its own (decision F8 of 22 Nov 2026): the student has the `assessment_change` event of the cancellation.

### D5. Reading notifications (`NotificationsService`)

- `listForUser(userId, { page, limit, unread })`: `notifications` with `recipient_id = userId` (and `read_at IS NULL` when `unread` is true), joined to `notification_events` or `announcements`, order `created_at DESC, id DESC`. The class codes of one page are read with one more query on `classes`, by the class ids found in the payloads and in the announcements. `notification-views.ts` maps a row to the `Notification` of the contract: `kind` `'event'` or `'announcement'`; `eventType`; `title` = `payload.title` or the announcement's title; `classId` = `payload.classId` or the announcement's class; `entityType`, `entityId`, `payload` for events.
- `countUnread(userId)`: `count` with `recipient_id = userId AND read_at IS NULL` (index `ix_notifications_unread`).
- `markRead(userId, notificationId)`: one statement through `prisma.$executeRaw`: `UPDATE notifications SET read_at = now() WHERE id = … AND recipient_id = … AND read_at IS NULL`. The database sets the time: a date passed in from `DbClock` has milliseconds, `created_at` has microseconds, and a notification marked in the millisecond of its creation would break `ck_notifications_read` (`read_at >= created_at`). Then read the row with `recipient_id = userId`; not found → `notAllowed()` (also for an unknown id: the caller may not learn whether another user's notification exists); found → return it (already read: unchanged, 200).
- The sentence is not built on the server: the client's `notification-text.ts` has one template and one link target per kind (data-model.md section 3), so wording changes need no API change.

### D6. Announcements (`AnnouncementsService`)

- `post(classId, { title, body }, actor)`: `classRoleOf(actor, classId)` must be `'responsible'` or `'supporting'`, else `notAllowed()`; class `status = 'closed'` → 409 `class_closed` with the message "The class is closed. It is read-only." (`ruleRefused('class_closed', 'The class is closed. It is read-only.')`; the code that `RosterImportService` of feature 003 and `MaterialsService.classForWrite` of feature 004 raise for a closed class, and the message that feature 009 uses with it; Decided 5 Dec 2026, G26). The database has no rule for it (Complexity Tracking; Decided 5 Dec 2026, G27). One transaction: read the class row with `SELECT … FOR SHARE`, as `classForWrite` does, so that the class cannot be closed between the check and the insert; insert `announcements` (`class_id`, `author_id` = actor, `title`, `body`, `published_at` = `DbClock.now()`); `createMany` of `notifications` (`recipient_id`, `announcement_id`) for `classRecipients(tx, classId)`. Announcements do not use `notification_events`: the notification points to the announcement itself (`ck_notifications_source`).
- `listForClass(classId, user, query)`: `classRoleOf(user, classId)` not null, else `notAllowed()`; rows with `published_at IS NOT NULL`, order `published_at DESC, id DESC` (index `ix_announcements_class`), with the author's name (`users.full_name`), returned as a `Page`.
- No update and no delete operation (decided 14 Nov 2026, D18). No audit row: an announcement is not among the changes of NFR7 (confirmed 14 Nov 2026, D21), and the row itself keeps author and time.

### D7. Own progress (`ProgressService.getOwnProgress(student)`)

`@Roles('STUDENT')`. `now` = `DbClock.now()`.

1. Enrollments of the user with `status = 'active'`, with class and course.
2. `v_enrollment_progress` for those enrollment ids (`published_assessments`, `submitted_assessments`), read with `prisma.$queryRaw` (views are not in the Prisma schema; feature 001 D3).
3. Assessments with `status = 'published'` of those classes; the user's `attempts` for them; `v_published_assessment_scores` with `enrollment_id = ANY(<ids>)` and `v_assessment_totals` with `assessment_id = ANY(<ids>)` (constant arrays, as the Database Design asks for these views).
4. State per assessment: `submitted` when an attempt has `status` `submitted` or `auto_submitted`; else `in_progress` when an attempt is `in_progress`; else `missing` when `now >= close_at`; else `upcoming`, with `open` = `now >= open_at`. Cancelled attempts are ignored. The page shows `upcoming` as "Open" when `open` is true and as "Upcoming" when it is false (D9; Decided 5 Dec 2026, G14).
5. Order inside a class: `upcoming` and `in_progress` first by `close_at` ascending, then `missing`, then `submitted`, each by `close_at` descending.

`publishedScore` is `{ marks: selected_marks, maxTotal: max_total }` from the two views or `null`; unpublished results never reach this query because the view contains published versions only (BR10).

Decisions of 14 Nov 2026 on other features, checked against this design; neither changes the code:

- **Several attempts (C7).** A practice assessment may allow up to 100 attempts and the highest score counts. `v_published_assessment_scores` already selects, per enrollment and assessment, the published result that counts under `score_policy` (the highest for `highest`) and leaves out attempts that are not `submitted` or `auto_submitted`, so a cancelled attempt never supplies the score. The state stays `submitted` from the first submitted attempt on, also while a later attempt is in progress.
- **Cancelled assessment (C9).** Cancelling an assessment sets its attempts in progress to `cancelled` (feature 007). Step 3 reads only assessments with `status = 'published'`, and `v_enrollment_progress` counts only those, so a cancelled assessment and its attempts are on neither the list nor the header numbers: nothing of it is shown as `missing`. The same holds for participation (D8).

**Beside "Assessments" of feature 007** (stated 1 Dec 2026; two pages with two jobs, Decided 5 Dec 2026, G16). `AttemptsService.listMyAssessments` (`GET /api/me/assessments`, page `/my-assessments`) lists the same assessments for the same student: `status = 'published'`, classes with an active enrollment, plus an assessment with an attempt in progress when the enrollment is no longer active. Its `state` is `upcoming` (not open yet), `open` or `closed`, by the time alone; it gives `attemptsAllowed` (the limit plus the extra attempts of exceptions), `attemptsUsed` (every attempt ever started, also a cancelled one) and `attemptsLeft`. To keep one meaning per number:

- The contract of this feature has no count of attempts. The first draft had `attemptsUsed` and `maxAttempts`, which no screen of D9 showed and which would have differed from the numbers of feature 007 for a student with an extra attempt. They are removed.
- `publishedAssessments` and `submittedAssessments` count assessments, not attempts. They come from `v_enrollment_progress` and always equal the number of lines and the number of lines with `state` `submitted`; T034 checks both.
- The state `upcoming` of the contract is "not submitted, not closed", and `open` says, by the database time of the request, whether it has opened. The page shows "Open" when `open` is true and "Upcoming" when it is false, so that "Upcoming" means "not open yet" on both pages (Decided 5 Dec 2026, G14). The server is not changed by this decision: `open` is already in the contract, and the browser's clock decides nothing (spec FR-023).
- A class in which the enrollment is no longer active is not on "My progress" (D19), also while an attempt in it is in progress; that attempt is found on "Assessments".

### D8. Participation (`ProgressService`)

Lecturer of the class: `classRoleOf(actor, classId)` is `'responsible'` or `'supporting'`, else `notAllowed()` (an Admin without assignment is refused, BR12).

- `getClassParticipation(classId, actor)`: one grouped query: for each assessment with `status = 'published'` of the class, over the enrollments with `status = 'active'`: `activeStudents` = count of enrollments; `submitted` = enrollments with at least one attempt `submitted` or `auto_submitted`; `inProgress` = enrollments without such an attempt but with one `in_progress`; `notSubmitted` = the rest. Ordered by `close_at` descending.
- `listNotSubmitted(assessmentId, actor, query)`: the class is taken from the assessment (unknown assessment → `notAllowed()`); the active enrollments without a submitted attempt, with `student_code` (`student_profiles`), `full_name` (`users`) and `state` `'in_progress'` or `'not_started'`, ordered by `student_code`, paginated.

Participation counts are not the figures of feature 009: its class result page shows marks (students with a score, average, highest, lowest) per assessment; this tab shows who has handed in and no mark. `v_enrollment_progress` gives totals per enrollment and cannot answer "per assessment", so D8 reads `enrollments` and `attempts` directly.

### D9. Client

- `NotificationBell` (in the header of `AppLayout.tsx`, in the group of controls at the right, before "View as"; it is shown in every role view): `useUnreadCount()` = TanStack Query on `GET /api/notifications/unread-count` with `refetchInterval: 60_000`, `refetchIntervalInBackground: false`, `refetchOnWindowFocus: true`; shows the number when it is greater than 0 ("99+" above 99); a click opens `/notifications`. Marking as read invalidates this query, so the number falls at once. An answer without a number counts as 0: in `npm run dev:mock` an unknown path answers with an empty list.
- `NotificationsPage` (`/notifications`): list with sentence, class code, time; unread rows in bold with a "Mark as read" button; "Unread only" switch; pagination; empty state "No notifications."; selecting a row marks it as read and navigates to the target of `notification-text.ts` when there is one.
- `notification-text.ts`: `describe(notification): { text, to: string | null }` per kind and, for `assessment_change`, per `payload.change` (data-model.md section 3). Targets use only routes that exist: `/classes/<classId>` and its tabs, `/my-assessments` (feature 007), `/my-progress`, and `/my-results/<attemptId>` (feature 009); a kind whose target route is not installed yet returns `to: null`. For a student, `/classes/<classId>` shows the tabs "Materials" and "Announcements" and no list of assessments (the tab "Assessments" of feature 006 is for the lecturers of the class). The three kinds about an assessment for a student, `assessment_change` with `change` `published` (also with `replacesAssessmentId`) or `cancelled`, and `deadline_reminder`, therefore open `/my-assessments`, where the student can start the attempt (AC-011-US1-10, AC-011-US6-09; Decided 5 Dec 2026, G15); `exception_decision` opens it too, by the same reasoning (data-model.md section 3). A publication with `replacesAssessmentId` has its own sentence, "Assessment replaced: <title>. The earlier version is cancelled." (AC-011-US2-08; Decided 5 Dec 2026, G25). The record of BR23 for the lecturer keeps `/classes/<classId>`.
- `AnnouncementsTab`: `classRoutes` entry `{ path: 'announcements', label: 'Announcements', element: <AnnouncementsTab />, visible: (classDetail) => classDetail.myRole !== null }` (the type `ClassTabRoute` of `features/classes/api.ts`: `element` is required and `visible` is a function of the class); list of title, text (line breaks kept), author, time; "Post announcement" for `myRole` responsible or supporting, hidden when the class is closed (`classDetail.readOnly`); `PostAnnouncementDialog` with title, text, "Cancel" left of "Post".
- `MyProgressPage` (`/my-progress`, inside `<RequireRole role="STUDENT">`): one card per class with "x of y submitted" and the assessment list: title, state label, opens, closes, score "7 / 10" when published. The five labels: `submitted` "Submitted", `in_progress` "In progress", `missing` "Missing", `upcoming` with `open` true "Open", `upcoming` with `open` false "Upcoming" (Decided 5 Dec 2026, G14). Empty state "You are not enrolled in a class."
- `ParticipationTab`: `classRoutes` entry `{ path: 'participation', label: 'Participation', element: <ParticipationTab />, visible: (classDetail) => classDetail.myRole === 'responsible' || classDetail.myRole === 'supporting' }`; table per assessment with closing time and the three counts out of the active students; "Not submitted" opens the list for that assessment.
- Times are shown in the browser's time zone with `formatDateTime` of `shared/ui/format.ts`; states come from the server.
- Wiring, as the client is built: `frontend/src/app/router.tsx` is written by hand. `features/notifications/routes.tsx` exports `notificationRoutes: RouteObject[]` (`/notifications`; `/my-progress`) and `classRoutes: ClassTabRoute[]`; the same task adds both to `router.tsx` (the pages among the children of `AppLayout`, the tabs to the `classRoutes` list there).
- `AppLayout.tsx`: a `NavLink` "Notifications" in the block of lecturers and students and in the block "Administration", so that every role view has it; a `NavLink` "My progress" under "Assessments", shown in the Student view only; the breadcrumb texts "Notifications", "My progress", "Announcements" and "Participation"; `handleRoleChange` leaves `/my-progress` when the view is no longer Student, as it does for `/my-assessments`.
- Shared parts are reused, none is added: `PageHeader`, `Dialog`, `DialogActions`, `FormField`, `ErrorBanner`, `StatusBadge` of `shared/ui`, `ListPager` of `features/assessments`, the classes `.badge-*`. The screens follow the conventions recorded in `DESIGN.md` (head card, list card, one muted line as empty state, a 409 message shown inside the dialog); the designs of this feature are made before the first client task (tasks.md, T066).
- Mock mode: `shared/api/mock-notifications.ts` gives the answers of contracts/api.md to `mock-backend.ts`, as `mock-attempts.ts` does, so that the screens can be built before the endpoints exist (tasks.md, T067).

### D10. Deadline reminders (`NotificationsService.createDeadlineReminders()` and `DeadlineReminderJob`)

Decision D17 of 14 Nov 2026 (spec story 6, FR-025 to FR-028). The pattern is the one of the auto-submit job of feature 007 (its plan, D6; `backend/src/attempts/auto-submit.job.ts`) and of the grading job of feature 008 (`backend/src/results/grading.job.ts`): a service operation that tests call directly, and a small job class that calls it on a timer. The event is written with `notify`, exactly as features 006 and 007 write theirs.

**Module dependencies.** The job needs published assessments with their `close_at`, the status of the class, active enrollments and submitted attempts. `notifications` may depend only on `auth`, `policy` and `prisma` (Architecture 3.3), so it imports neither `assessments` nor `attempts` nor `classes`. It reads their tables through `prisma`, which rule 4 of Architecture 3.3 allows in these words: "data that it shows about other processes (progress, deadlines) is read through `prisma`"; `ProgressService` reads the same tables the same way. It writes only its own tables `notification_events` and `notifications` (rule 6). No dependency is added and no other module is changed.

**Selection.** One read-only statement through `prisma.$queryRaw`, with `now` = `DbClock.now()` passed as a parameter:

```sql
-- R1: every (assessment, student) pair that is due for a reminder at :now
SELECT a.id AS assessment_id, a.title, a.class_id, a.open_at, a.close_at, en.student_id
  FROM assessments a
  JOIN classes c      ON c.id = a.class_id AND c.status <> 'closed'
  JOIN enrollments en ON en.class_id = a.class_id AND en.status = 'active'
 WHERE a.status = 'published'
   AND a.close_at >  :now
   AND a.close_at <= :now + interval '24 hours'
   AND NOT EXISTS (SELECT 1 FROM notification_events e
                    WHERE e.event_type = 'deadline_reminder'
                      AND e.entity_type = 'assessment' AND e.entity_id = a.id)
   AND NOT EXISTS (SELECT 1 FROM attempts t
                    WHERE t.enrollment_id = en.id AND t.assessment_id = a.id
                      AND t.status IN ('submitted', 'auto_submitted'))
 ORDER BY a.close_at, a.id;
```

In words: the assessment is `published` (a draft, pending, approved or cancelled one is never selected); its class is not `closed`; its `close_at` lies after now and at most 24 hours after now; no `deadline_reminder` event exists for it yet; the student has an enrollment in the class with `status = 'active'` and no attempt of this assessment with `status` `submitted` or `auto_submitted`. A student whose only attempts are `in_progress` or `cancelled` is selected. `open_at` plays no part. `enrollments.student_id` is the user id, as in `classRecipients`. The 24 hours are the constant `REMINDER_LEAD_HOURS = 24` in `notifications.service.ts`; there is no setting.

**Writing.** `createDeadlineReminders()` groups the rows of R1 by assessment and, for each assessment, runs one `PrismaService.transaction` with `notify(tx, { eventType: 'deadline_reminder', entityType: 'assessment', entityId: assessmentId, payload: { title, classId, openAt, closeAt }, actorId: null }, studentIds)`. It returns the number of assessments for which an event was written. A failure for one assessment is logged and the others are still written; the failed one has no event and is selected again by the next run.

**A second run creates no second reminder.**

1. Once the event of an assessment exists, the first `NOT EXISTS` of R1 excludes the assessment for every student, whatever happens later (a student is enrolled, an attempt is cancelled). This is the check on the existing event.
2. Inside one event, `notify` writes one row per distinct recipient and `uq_notifications_event (recipient_id, event_id)` refuses a second one.
3. Two runs never overlap: `tick()` returns at once while the previous one is running, and the API is one process (Architecture section 8). See open question 9 for more than one process.

An assessment for which R1 returns no student (everybody has submitted, or the class has no active student) gets no event, because `notify` writes nothing for an empty list. It is looked at again by every run until it closes; this costs nothing extra, and a student who is enrolled in that time still gets the reminder.

**Published less than 24 hours before closing.** Publication (feature 006) writes its `assessment_change` event as before. From that moment the assessment satisfies R1, so the next run, at most one interval later, writes the reminder. There is no special case and nothing is added to feature 006. The student has two notifications: "New assessment" and the reminder with the closing time.

**How often.** `DeadlineReminderJob` (`deadline-reminder.job.ts`, `implements OnModuleInit, OnModuleDestroy`, written like `AutoSubmitJob`): in `onModuleInit()` it reads `ConfigService.getOrThrow<number>('DEADLINE_REMINDER_INTERVAL_MS')` and, when the value is greater than 0, runs `tick()` once and then every `DEADLINE_REMINDER_INTERVAL_MS` (default 300,000 = 5 minutes) with `setInterval`; `tick()` returns at once when the previous tick is still running, calls `createDeadlineReminders()`, logs the count when it is not zero, and catches and logs every error (the next tick tries again); `onModuleDestroy()` clears the timer. The variable is declared in the class `Environment` of `backend/src/config/env.ts` like `AUTO_SUBMIT_INTERVAL_MS` and `GRADING_INTERVAL_MS` (`@IsInt()`, `@Min(0)`, default `300_000`), documented in `.env.example`, and added to the `environment` list of the service `api` in `docker-compose.yml`: Compose passes only the variables it lists, so without that line a value in `.env` would not reach the container and the default would always apply. `backend/test/helpers/global-setup.ts` sets it to `'0'` for the Jest runs, which call the service directly, as features 007 and 008 do with their variables. A reminder is therefore written between 24 hours and 23 hours 55 minutes before the closing time, and an open page shows it at most 60 seconds later (D9). After a restart the first tick runs at the start; an assessment that closed while the API was stopped gets no reminder (`close_at > now`).

**Interface.** No endpoint, no page and no component is added. The reminder is a `notifications` row like every other: `listForUser` lists it, `countUnread` counts it, `markRead` marks it. `notification-text.ts` gets one template, "Deadline reminder: <title> closes at <closeAt>" (the time in the browser's time zone), with the target `/my-assessments` (Decided 5 Dec 2026, G15).

**Cost.** R1 reads `assessments` in full (a few hundred rows at most; the index `ix_assessments_class` is on `(class_id, open_at)`, no index on `close_at` exists and none is asked for), uses `ix_notification_events_entity` for the first `NOT EXISTS` and `ix_attempts_assessment` for the second.

**Not done.** No reminder per student window (make-up window, time extension), no second reminder nearer to the closing time, no audit row (feature 012 lists none for this job), no e-mail (FR-024). An assessment that is cancelled, or whose class is closed, in the few milliseconds between R1 and the write still gets its reminder; the students also get "Assessment cancelled", so no guard is added for it.

## Database rules and API errors

Raised by the database and mapped by feature 001 to 409: none can be reached through the endpoints of this feature.

Must never surface (a defect if they do): `ck_notifications_source` (the services set exactly one source), `uq_notifications_event`, `uq_notifications_announcement` (recipient lists are distinct; one event or announcement row per call; the reminder job writes one new event per assessment and never adds recipients to an existing event), `ck_notifications_read` (`read_at` is set by `now()` in the statement itself, D5, so it is never before `created_at`), `notifications_immutable`, `announcements_immutable` (no update of identity columns exists).

Errors raised by the application:

| Status | Code | When |
|---|---|---|
| 403 | `not_allowed` | a notification of another user or an unknown one; a class the caller does not belong to; posting or participation without a teaching assignment in the class; "My progress" without the Student role |
| 400 | `validation_failed` | DTO rule (title, text, `unread`, paging) |
| 409 | `class_closed` | announcement in a closed class; message "The class is closed. It is read-only." (Decided 5 Dec 2026, G26; the message of feature 009 for the same code; feature 004 answers "The class is closed. Nothing can be changed.") |

## Test approach

| Level | What | Where |
|---|---|---|
| Unit (real database) | `NotificationsService`: `classRecipients` (active only), `listForUser`, `countUnread`, `markRead` (own, foreign, unknown, twice); `AnnouncementsService.post` (rows, recipients, closed class); `ProgressService`: every state with `DbClock` overridden, order, score only when published, counts and "not submitted" list; `createDeadlineReminders` at the limits of the 24 hours with `DbClock` overridden; `DeadlineReminderJob.tick` (not re-entrant, survives an error, off at interval 0) | `backend/src/notifications/*.spec.ts` |
| Unit (client) | client logic only, with Vitest and React Testing Library and the data hooks replaced by `vi.mock`: the sentence and target of every kind in `notification-text.ts`; the number on `NotificationBell` (hidden at 0, "99+"); the "Post" button and the counters of `PostAnnouncementDialog`; who sees "Post announcement"; the state labels and the score on `MyProgressPage`; the empty states of `ParticipationTab`. Nothing that a Playwright journey already covers | `frontend/src/features/notifications/*.test.ts`, `*.test.tsx` |
| API | every endpoint: allowed case and refused case per role (responsible lecturer, supporting lecturer, lecturer of another class, student enrolled, student not enrolled, suspended student, Admin, no session); read state per user; material events created and not created; the two events of feature 007 as it writes them; same answer for a foreign and an unknown id; deadline reminders: who is selected, who is not, nothing on a second call, the reminder in the list and the count (the service is called directly, the job is off) | `backend/test/notifications/*.api-spec.ts` |
| System | the count rises on an open page after a lecturer action; mark as read; post an announcement and read it as a student; "My progress" states; "Participation" counts | `e2e/tests/notifications.spec.ts`, `announcements.spec.ts`, `progress.spec.ts` |
| Manual | SC-001 with a stopwatch; SC-003 with a class of 30 students built by the factories; three browsers; SC-008 with the real 5-minute job | quickstart.md |

Unit and API tests never change the seed class: each test builds its own class, lecturers, students, assessments and attempts with the factories. The journeys sign in with the seed accounts and change seed rows, so each journey file calls `reloadSeed()` of `e2e/helpers/seed.ts` before its first step (`specs/README.md`, "Data of the journeys"). In the Playwright journey the polling interval is not waited for in real time: the test sets the page's clock forward by 60 seconds (Playwright clock) after the event.

The web client has unit tests with Vitest and React Testing Library (decided 14 Nov 2026, E8; installed by feature 001): each story with client work has one test task before its client tasks, in files next to the code, for client logic only.

The reminder job runs in the system under test of the Playwright journeys (the Jest runs switch it off). The journeys therefore publish only assessments that close more than 24 hours ahead, so that no reminder changes an unread count they assert; no seeded assessment closes within 24 hours of the seed time (data-model.md section 6). The job itself has no Playwright journey: a journey would have to wait for the timer; it is covered by the API and unit tests and by quickstart.md part F.

## Complexity Tracking

| Deviation | Why needed | Simpler alternative rejected because |
|---|---|---|
| One data rule is kept by the application only: no announcement in a closed class (BR16, AC-011-US3-07). `announcements` has no trigger for it; the database guards a closed class for material publications (`material_publications_class_closed`) and assessments (`assessments_class_closed`) only | An announcement carries no mark and no deadline; a row that slipped in would be a message in a read-only class, not wrong data. The check reads the class row with `FOR SHARE` in the transaction of the insert (D6), so closing the class and posting cannot cross | A trigger `announcements_class_closed` is a schema change for a Could story of 1 point; it can be asked for later without changing the endpoint, because the 409 code stays `class_closed` |

This is the same kind of exception as the two that decision F13 of 22 Nov 2026 accepted for features 005 and 006. Accepted for the MVP by the Tech Lead (Decided 5 Dec 2026, G27): the rule stays in the application, which reads the class row `FOR SHARE` in the transaction; no trigger is asked for.

## Open questions

1. **Notifications for lecturers** (spec, story 1). Resolved (14 Nov 2026, D15): lecturers get nothing besides the BR23 record of feature 007, which is shown; this feature notifies students only. For the record: a notification of a new review request (Sequence 6, "NotificationEvent for the lecturer") would need a new value in `notification_event_type`, which is a schema change.
2. **`deadline_reminder`**. Resolved (14 Nov 2026, D17): reminders are part of the MVP and are built as D10.
3. **`delivered_at`** of `notifications` is for a channel outside the application (e-mail) and stays NULL.
4. **The BR23 notification uses the kind `assessment_change`** with `entityType` `'attempt'` (feature 007), because `notification_event_type` has no kind of its own for it. The client tells it apart by `payload.change`.
5. **Students of a closed class.** `ClassPolicy.classRoleOf` returns `'student'` only for an active enrollment. Closing a class (`ClassesService.close`) changes the class status only; enrollments stay `active`, so the students of a closed class keep the tab "Announcements" and "My progress". A student whose enrollment a lecturer set to `completed` or `withdrawn` no longer reads the class announcements; the notifications already received stay in the list (AC-011-US3-08). If such a student must still read the announcements, `ClassPolicy` (feature 002) needs an operation for it.
6. **Announcements are not audited** (D6). Resolved (14 Nov 2026, D21, a question of feature 012): the list of audited changes is complete without announcements; no audit row is written.
7. **Names for the diagrams**: see D1. Class Diagram 3 could add the design classes of this feature in a diagram 4c when Sprint 3 starts; `DeadlineReminderJob` is a second `Scheduler` of the kind Sequence 5 shows.
8. **Documents and the reminder job.** Resolved: System Architecture names the job (Scheduler row of section 2, module table of section 3.1, section 7), BR20 has the decision line of 14 Nov 2026, and the product backlog puts the reminder into "Done when" of US-6.4. The use case of the Scheduler is UC-62 Send deadline reminder of SRS version 3, drawn on Use Case Diagram 3 on 1 Dec 2026 and accepted on 5 Dec 2026 (G20).
9. **More than one API process.** "No event yet, then write" (D10) is safe because one process runs the job and its runs do not overlap. With several API processes, two of them could write an event for the same assessment in the same instant and a student would get two reminders; `uq_notifications_event` guards one event, not two events. Not solved here because the architecture has one API process. If that changes: lock the assessment row in the transaction (`SELECT … FOR UPDATE SKIP LOCKED`, as the auto-submit job does for attempts) and repeat the existence check after the lock.
10. **Details of the reminder** (spec, Assumptions): 24 hours, once, every published assessment, also when it was published less than 24 hours before closing, no reminder for a personal window; and the rank of story 6 in the sprint. Answered 5 Dec 2026 (G13): the details as written; story 6 is planned last and is the first part of this feature to be cut when the sprint falls behind, and the clause about the reminder then leaves the "Done when" of US-6.4 (tasks.md, "Incremental Delivery").
11. **The label "Upcoming" on "My progress"** (Product Owner). On "Assessments" (feature 007) "Upcoming" means "not open yet". On "My progress" it means "not submitted and not closed", which includes an assessment that is open now. The documents keep the three words of US-6.1 (submitted, missing, upcoming) plus "In progress". The other choice is to show "Open" for an `upcoming` line whose `open` is true; the contract already carries `open`, so only `MyProgressPage` and its test would change. To answer before T038 and T055. Answered 5 Dec 2026 (G14): "Open" for an open assessment, "Upcoming" only before the opening time (D7, D9); the server and the contract do not change.
12. **The page a notification about an assessment opens for a student** (Product Owner). "New assessment", "Assessment cancelled" and "Deadline reminder" open the class page (AC-011-US1-10, AC-011-US6-09), where a student finds materials and announcements but no assessment. The other choice is `/my-assessments`, where the student can start the attempt; it would change the last sentence of those two criteria, three rows of data-model.md section 3 and `notification-text.ts`. To answer before T013 and T052. Answered 5 Dec 2026 (G15): `/my-assessments` (D9, D10).
13. **One class or two for notifications** (Tech Lead). D2 gives `NotificationsService` a constructor, which changes one line in four unit test files of features 006 and 007. The other choice is a second class for reading and the reminder (for example `NotificationInboxService`), which leaves those files alone and adds one class to D1. To answer before T009. Answered 5 Dec 2026 (G35): one class with the constructor `(prisma, clock)` (D2).
14. **Closed class and announcements** (Tech Lead): the application-only rule of Complexity Tracking, or a trigger asked for as a schema change. To answer before T027. Answered 5 Dec 2026 (G27): the application-only rule, with the class row read `FOR SHARE`; and the code `class_closed` with "The class is closed. It is read-only." (G26).

## Decisions of 14 Nov 2026

From `Questions_Human.md` (D15 to D19). One answer changes the design:

1. **D17, deadline reminders: needed in the MVP** (the draft created none). New: `NotificationsService.createDeadlineReminders()`, `DeadlineReminderJob`, the variable `DEADLINE_REMINDER_INTERVAL_MS`, one sentence in `notification-text.ts`, the test file `deadline-reminders.api-spec.ts` (D10; tasks T057 to T065). No endpoint, no table and no enum value is added.

Answered as assumed, no change of design: D15 (open question 1), D16 (no notification for a material with a later release time, D3), D18 (any lecturer of the class posts; no edit, no removal, D6), D19 (states and classes of "My progress", D7).

From the answers on other features: E8 adds client unit tests (Test approach; tasks T052 to T056 and T060); C7 and C9 were checked against D7 and D8 and change no code; D21 closes open question 6.

## Changes of 1 Dec 2026 (Sprints 1 and 2 as built)

The plan was read against the code on `main` after Sprint 2. Nothing of the design changes; names, places and three details are corrected.

1. **`NotificationsService` as built** (D2): no constructor, created by hand in four unit test files; the interface `NotificationEvent`; three existing unit cases. The plan now says what the new operations add and which files change with them.
2. **Marking as read** (D5): the database sets `read_at` in the statement. A time passed in from the application could be earlier than `created_at` by a part of a millisecond and break `ck_notifications_read`.
3. **Materials as built** (D3): the write of `publish` is in `publishInTransaction`, the one of `switchVersion` in a callback of `writePublication`; "shown now" is the function `visibility`; an entry that was only placed is a `draft` and its first publication notifies; `MaterialsService` gets one more constructor argument.
4. **The two events of feature 007** (D4) and the two of feature 006 are in the code exactly as planned; data-model.md section 3 lists the stored payloads.
5. **The reminder job** (D1, D10): the class has `onModuleInit`, `onModuleDestroy` and `tick` like the two jobs of Sprint 2; the variable is also added to `docker-compose.yml`.
6. **Client** (D9, source tree): the feature folder is new; `router.tsx` is changed by hand; `classRoutes` entries need `element` and a function `visible`; the place of the bell and of the menu entries in `AppLayout.tsx`; breadcrumb and role change; mock mode.
7. **"My progress" beside "Assessments"** (D7): the contract loses `attemptsUsed` and `maxAttempts`.
8. **Closed class** (D6, errors, Complexity Tracking): the message of feature 004 is reused; the rule is kept by the application and the class row is read `FOR SHARE`.
9. **Open questions**: 5 corrected (closing a class does not change enrollments), 8 resolved, 11 to 14 new.

## Decisions of 5 Dec 2026

From `Questions_Human.md` section G. Two answers change the design, both on the client only:

1. **G14, the label "Open" on "My progress".** An `upcoming` line whose `open` is true is shown as "Open"; "Upcoming" is shown only before the opening time (D7, D9). The contract already carries `open`, set by the server with the database time, so `ProgressService` does not change and no field of contracts/api.md changes (a note there says how the label is chosen); the browser's clock decides nothing. Changed tasks: T055 and T038 (labels and their unit test), T039 and T066 (five labels), T040 (journey).
2. **G15, the page a notification about an assessment opens.** `assessment_change` with `change` `published` or `cancelled`, and `deadline_reminder`, open `/my-assessments` instead of `/classes/<classId>` (D9, D10; data-model.md section 3); so does `exception_decision`, by the same reasoning. Changed tasks: T052, T013, T015, T060, T064.

Answered as the documents assumed, with one addition:

- **G13**: the details of the reminder as written. Added: when Sprint 3 falls behind, story 6 is cut first, and the clause about the reminder leaves the "Done when" of US-6.4 (open question 10; tasks.md, "Incremental Delivery", lists what is dropped).
- **G25**: one notification for the publication of a replacement, with `replacesAssessmentId` in its payload; the cancelled original gets none (feature 006, plan D5). This feature words it as a replacement: "Assessment replaced: <title>. The earlier version is cancelled." (D9; data-model.md section 3; spec AC-011-US2-08, new; tasks T053 and T022).
- **G26**: `class_closed` with "The class is closed. It is read-only." for an announcement in a closed class (D6, errors table).
- **G27**: the application-only rule of Complexity Tracking is accepted (open question 14).
- **G28**: T002 adds AS4, AN1 and two notifications to the seed class `SE101-A`, after AS3 of feature 009 (009 T003), which is merged first and on its own; T002 runs the API tests and the journeys of Sprints 1 and 2 again.
- **G35**: one class `NotificationsService` with the constructor `(prisma, clock)`; T009 is merged in the first days of the sprint, before features 009 and 010 call `notify` (D2, open question 13).
- **G16**: "My progress" and "Assessments" stay two pages (D7). **G20**: UC-62 and UC-63 are accepted (open question 8). **G1**: no code task of this feature starts before SRS version 3 is accepted (tasks.md, "Format").
