# Implementation Plan: Notifications and progress

**Branch**: `011-notifications-progress` | **Date**: 2026-11-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/011-notifications-progress/spec.md`

## Summary

Complete the module `notifications`. Feature 006 created `NotificationsService.notify(tx, event, recipientIds)` (the write path); this feature confirms that signature unchanged and adds the reading side: `NotificationsController` with the user's list, the unread count and "mark as read"; the event of BR20 that no feature creates yet (`material_update`, inside `MaterialsService`), a test that pins the `submission_confirmed` event of feature 007, and a sentence for every kind of event; `AnnouncementsController` / `AnnouncementsService` for class announcements with one notification per active student; and `ProgressController` / `ProgressService`, which read enrollments, assessments, attempts and the views `v_enrollment_progress`, `v_published_assessment_scores` and `v_assessment_totals` for "My progress" and for the participation of a class. The client gets a notification symbol with the unread count in `AppLayout`, polled every 60 seconds with TanStack Query, the pages "Notifications" and "My progress", and the class tabs "Announcements" and "Participation".

## Technical Context

**Language/Version**: TypeScript (strict) on Node.js 24 LTS (feature 001)

**Primary Dependencies**: from 001 and 002. No new package. Polling uses `refetchInterval` of TanStack Query.

**Storage**: PostgreSQL 18; tables written: `announcements`, `notification_events`, `notifications`; read: `enrollments`, `classes`, `courses`, `teaching_assignments`, `assessments`, `attempts`, `student_profiles`, `users`, `material_publications`, `materials`; views read: `v_enrollment_progress`, `v_published_assessment_scores`, `v_assessment_totals`

**Testing**: Jest unit tests beside the code, Supertest API tests in `backend/test/notifications/`, Playwright journeys in `e2e/tests/`

**Target Platform**: as feature 001

**Project Type**: Web application (API + client)

**Performance Goals**: unread count answered from the partial index `ix_notifications_unread` in a few milliseconds (it is asked by every open page once a minute); a class event for 30 students writes its 30 notifications in one statement (SC-003)

**Constraints**: `notifications` may depend only on `auth`, `policy`, `prisma` and is called by `materials`, `assessments`, `attempts`, `results`; it calls no feature module and reads their tables through `prisma` (Architecture 3.3 rule 4); no WebSocket (Constitution III, Architecture section 8); no schema change; `notification_event_type` is fixed

**Scale/Scope**: 4 stories of the backlog, 5 stories in the spec, 8 endpoints, 2 pages, 2 class tabs, 1 layout element; classes of about 30 students

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Result |
|---|---|
| I. Requirements come first | Pass. Traces to US-6.1 to US-6.4, F6.1 to F6.4, BR20, BR12, BR2, BR10, ER12, Use Case Diagram 3. One open point is marked in the spec (notifications for lecturers). No reminder, e-mail or editing of announcements is added. |
| II. The database guards data, the application guards access | Pass. One source per notification, one notification per recipient and source, and immutable identity columns are the database's (`ck_notifications_source`, `uq_notifications_event`, `uq_notifications_announcement`, `notifications_immutable`). The services check who may read: own notifications only; class membership through `ClassPolicy`; the Admin role alone reads no progress. |
| III. Simplicity first | Pass. Polling with the query library already in use; no new dependency; progress and participation are plain queries on existing tables and views, with no stored statistics. |
| IV. Think before coding | Pass. Assumptions in the spec; decisions in research.md; open questions below. |
| V. Surgical changes | Pass. Outside `notifications`: two calls in `MaterialsService` (announced by the plan of 004), the seed, `factories.ts`, `AppLayout.tsx`. `NotificationsService.notify` keeps its signature; the events of feature 007 are not touched. |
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
backend/
├── scripts/seed.ts                        CHANGED: insert the rows above
├── src/
│   ├── notifications/
│   │   ├── notifications.module.ts        CHANGED: imports AuthModule, PolicyModule; controllers and services below
│   │   ├── notifications.service.ts       CHANGED: NotificationsService gets classRecipients, listForUser, countUnread, markRead (notify unchanged)
│   │   ├── notifications.controller.ts    NotificationsController
│   │   ├── notification-views.ts          rows → Notification, Announcement objects of the contract
│   │   ├── announcements.controller.ts    AnnouncementsController
│   │   ├── announcements.service.ts       AnnouncementsService
│   │   ├── progress.controller.ts         ProgressController
│   │   ├── progress.service.ts            ProgressService
│   │   ├── dto/list-notifications.dto.ts, post-announcement.dto.ts
│   │   └── *.spec.ts
│   └── materials/
│       ├── materials.module.ts            CHANGED: imports NotificationsModule
│       └── materials.service.ts           CHANGED: notify in publish and switchVersion
└── test/
    ├── helpers/factories.ts               CHANGED: makeNotification, makeAnnouncement; an attempt builder only if features 007 and 009 have not added one
    ├── prisma/seed.api-spec.ts            CHANGED: expects the new seed rows
    └── notifications/
        ├── notifications.api-spec.ts, notification-events.api-spec.ts
        ├── announcements.api-spec.ts, progress.api-spec.ts, participation.api-spec.ts
frontend/src/
├── app/AppLayout.tsx                      CHANGED: NotificationBell at the top right; menu entries "Notifications" (all views), "My progress" (Student view)
└── features/notifications/
    ├── routes.tsx                         CHANGED: routes /notifications, /my-progress; `classRoutes` entries "Announcements", "Participation"
    ├── api.ts                             types and hooks
    ├── notification-text.ts               sentence and link target per kind of notification
    ├── NotificationBell.tsx               symbol with unread count, polled
    ├── NotificationsPage.tsx              NotificationsPage
    ├── AnnouncementsTab.tsx               class tab: list; "Post announcement" for lecturers
    ├── PostAnnouncementDialog.tsx
    ├── MyProgressPage.tsx                 MyProgressPage
    └── ParticipationTab.tsx               class tab for lecturers: counts and "Not submitted" list
e2e/
├── helpers/seed.ts                        CHANGED: names AS4, AN1
└── tests/notifications.spec.ts, announcements.spec.ts, progress.spec.ts
```

**Structure Decision**: module `notifications` and client folder `features/notifications`, as the architecture assigns announcements, notification events and progress to this module. `NotificationBell` lives in the feature folder and is used by `app/AppLayout.tsx` (`app` may import `features`).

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
| `NotificationsService` | `…/notifications.service.ts` | from 006: `notify(tx, event, recipientIds)`; added: `classRecipients(tx, classId): string[]`, `listForUser(userId, query): Page<Notification>`, `countUnread(userId): number`, `markRead(userId, notificationId): Notification` |
| `AnnouncementsController` | `…/announcements.controller.ts` | `listForClass(classId, query)`, `post(classId, dto)` |
| `AnnouncementsService` | `…/announcements.service.ts` | `listForClass(classId, user, query)`, `post(classId, dto, actor)` (the `Announcement.publish()` of the class diagram) |
| `ProgressController` | `…/progress.controller.ts` | `getOwnProgress()`, `getClassParticipation(classId)`, `listNotSubmitted(assessmentId, query)` |
| `ProgressService` | `…/progress.service.ts` | `getOwnProgress(student)`, `getClassParticipation(classId, actor)`, `listNotSubmitted(assessmentId, actor, query)` |

`ClassPolicy` (feature 002) is used unchanged: `classRoleOf(user, classId)`.

### D2. `NotificationsService.notify`: the signature of feature 006 is confirmed

`notify(tx, event: { eventType, entityType, entityId, payload, actorId }, recipientIds: string[]): Promise<void>` stays exactly as feature 006 wrote it: one `notification_events` row, one `notifications` row per distinct recipient, inside the caller's transaction, nothing at all for an empty recipient list. This answers open question 7 of the plan of 006.

Added: `classRecipients(tx, classId)` returns the `student_id` of the `enrollments` of the class with `status = 'active'`. Callers in `materials` use it instead of reading `enrollments` themselves; feature 006 may keep its own query or switch to it.

Rules for every caller (data-model.md section 3 has the table of kinds):

- `payload` always has `title` (what the sentence names) and `classId`; it never has a mark, an answer or a key.
- `actorId` is the acting user, or `null` for the auto-submit job (ER12: "system-generated events have no invented staff author").
- The call is inside the transaction of the change, so FR-009 holds without further code.

### D3. Material updates (`MaterialsService`, feature 004)

In `publish(classId, dto, actor)` and `switchVersion(publicationId, versionId, actor)`, inside the existing transaction and after the write: when the publication row now has `status = 'published'` and (`release_at` is null or `release_at <= now`) and (`available_until` is null or `now < available_until`), with `now` from `DbClock`, call `notify(tx, { eventType: 'material_update', entityType: 'material_publication', entityId: publication.id, payload: { change, title: material.title, classId }, actorId: actor.id }, await classRecipients(tx, classId))` with `change` = `'published'` or `'version_switched'`. `hide`, `show` and changes of the release conditions notify nobody (spec FR-007). `materials.module.ts` imports `NotificationsModule` (allowed: Architecture 3.3).

### D4. Events written by feature 007 (module `attempts`)

Feature 007 writes two events in the transaction that finalizes an attempt (its `afterFinalize`), and this feature writes neither of them again:

- `submission_confirmed`: `entityType` `'attempt'`, `entityId` = attempt id, payload `{ title, classId, assessmentId, submittedAt, automatic }`, `actorId` = the student or `null` for the auto-submit job, recipient = the student. A repeated submit request finalizes nothing and creates no second notification.
- BR23: when the enrollment of the finalized attempt is no longer active: `assessment_change` with `entityType` `'attempt'` and payload `{ change: 'enrollment_changed_during_attempt', title, classId, assessmentId, studentId, attemptNo, enrollmentStatus }`, recipient = the current responsible lecturer of the class.

This feature pins both with a test (T017) and gives each a sentence (D9). If a case of T017 fails, the call is corrected in feature 007 with its owner.

### D5. Reading notifications (`NotificationsService`)

- `listForUser(userId, { page, limit, unread })`: `notifications` with `recipient_id = userId` (and `read_at IS NULL` when `unread` is true), joined to `notification_events` or `announcements` (with the class code of the announcement), order `created_at DESC, id DESC`. `notification-views.ts` maps a row to the `Notification` of the contract: `kind` `'event'` or `'announcement'`; `eventType`; `title` = `payload.title` or the announcement's title; `classId` = `payload.classId` or the announcement's class; `entityType`, `entityId`, `payload` for events.
- `countUnread(userId)`: `count` with `recipient_id = userId AND read_at IS NULL` (index `ix_notifications_unread`).
- `markRead(userId, notificationId)`: `updateMany({ where: { id, recipient_id: userId, read_at: null }, data: { read_at: <DbClock.now()> } })`; then read the row with `recipient_id = userId`; not found → `notAllowed()` (also for an unknown id: the caller may not learn whether another user's notification exists); found → return it (already read: unchanged, 200).
- The sentence is not built on the server: the client's `notification-text.ts` has one template and one link target per kind (data-model.md section 3), so wording changes need no API change.

### D6. Announcements (`AnnouncementsService`)

- `post(classId, { title, body }, actor)`: `classRoleOf(actor, classId)` must be `'responsible'` or `'supporting'`, else `notAllowed()`; class `status = 'closed'` → 409 `class_closed` (the code feature 003 uses for the roster import into a closed class). One transaction: insert `announcements` (`class_id`, `author_id` = actor, `title`, `body`, `published_at` = `DbClock.now()`); `createMany` of `notifications` (`recipient_id`, `announcement_id`) for `classRecipients(tx, classId)`. Announcements do not use `notification_events`: the notification points to the announcement itself (`ck_notifications_source`).
- `listForClass(classId, user, query)`: `classRoleOf(user, classId)` not null, else `notAllowed()`; rows with `published_at IS NOT NULL`, order `published_at DESC, id DESC` (index `ix_announcements_class`), with the author's name.
- No update and no delete operation (spec assumption). No audit row: an announcement is not among the changes of NFR7, and the row itself keeps author and time.

### D7. Own progress (`ProgressService.getOwnProgress(student)`)

`@Roles('STUDENT')`. `now` = `DbClock.now()`.

1. Enrollments of the user with `status = 'active'`, with class and course.
2. `v_enrollment_progress` for those enrollment ids (`published_assessments`, `submitted_assessments`), read with `prisma.$queryRaw` (views are not in the Prisma schema; feature 001 D3).
3. Assessments with `status = 'published'` of those classes; the user's `attempts` for them; `v_published_assessment_scores` with `enrollment_id = ANY(<ids>)` and `v_assessment_totals` with `assessment_id = ANY(<ids>)` (constant arrays, as the Database Design asks for these views).
4. State per assessment: `submitted` when an attempt has `status` `submitted` or `auto_submitted`; else `in_progress` when an attempt is `in_progress`; else `missing` when `now >= close_at`; else `upcoming`. Cancelled attempts are ignored.
5. Order inside a class: `upcoming` and `in_progress` first by `close_at` ascending, then `missing`, then `submitted`, each by `close_at` descending.

`publishedScore` is `{ marks: selected_marks, maxTotal: max_total }` from the two views or `null`; unpublished results never reach this query because the view contains published versions only (BR10).

### D8. Participation (`ProgressService`)

Lecturer of the class: `classRoleOf(actor, classId)` is `'responsible'` or `'supporting'`, else `notAllowed()` (an Admin without assignment is refused, BR12).

- `getClassParticipation(classId, actor)`: one grouped query: for each assessment with `status = 'published'` of the class, over the enrollments with `status = 'active'`: `activeStudents` = count of enrollments; `submitted` = enrollments with at least one attempt `submitted` or `auto_submitted`; `inProgress` = enrollments without such an attempt but with one `in_progress`; `notSubmitted` = the rest. Ordered by `close_at` descending.
- `listNotSubmitted(assessmentId, actor, query)`: the class is taken from the assessment (unknown assessment → `notAllowed()`); the active enrollments without a submitted attempt, with `student_code`, `full_name` and `state` `'in_progress'` or `'not_started'`, ordered by `student_code`, paginated.

### D9. Client

- `NotificationBell` (in `AppLayout`, top right, beside the user name): `useUnreadCount()` = TanStack Query on `GET /api/notifications/unread-count` with `refetchInterval: 60_000`, `refetchIntervalInBackground: false`, `refetchOnWindowFocus: true`; shows the number when it is greater than 0 ("99+" above 99); a click opens `/notifications`. Marking as read invalidates this query, so the number falls at once.
- `NotificationsPage` (`/notifications`): list with sentence, class code, time; unread rows in bold with a "Mark as read" button; "Unread only" switch; pagination; empty state "No notifications."; selecting a row marks it as read and navigates to the target of `notification-text.ts` when there is one.
- `notification-text.ts`: `describe(notification): { text, to: string | null }` per kind and, for `assessment_change`, per `payload.change` (data-model.md section 3). Targets use only routes that exist: `/classes/<classId>` and its tabs, `/my-results/<attemptId>` (feature 009); a kind whose target route is not installed yet returns `to: null`.
- `AnnouncementsTab`: `classRoutes` entry `{ path: 'announcements', label: 'Announcements', visible: myRole !== null }`; list of title, text (line breaks kept), author, time; "Post announcement" for `myRole` responsible or supporting, hidden when the class is closed; `PostAnnouncementDialog` with title, text, "Cancel" left of "Post".
- `MyProgressPage` (`/my-progress`, Student view): one card per class with "x of y submitted" and the assessment list: title, state label, opens, closes, score "7 / 10" when published. Empty state "You are not enrolled in a class."
- `ParticipationTab`: `classRoutes` entry `{ path: 'participation', label: 'Participation', visible: myRole is responsible or supporting }`; table per assessment with closing time and the three counts out of the active students; "Not submitted" opens the list for that assessment.
- Times are shown in the browser's time zone; states come from the server.

## Database rules and API errors

Raised by the database and mapped by feature 001 to 409: none can be reached through the endpoints of this feature.

Must never surface (a defect if they do): `ck_notifications_source` (the services set exactly one source), `uq_notifications_event`, `uq_notifications_announcement` (recipient lists are distinct; one event or announcement row per call), `ck_notifications_read` (`read_at` comes from the database clock, after `created_at`), `notifications_immutable`, `announcements_immutable` (no update of identity columns exists).

Errors raised by the application:

| Status | Code | When |
|---|---|---|
| 403 | `not_allowed` | a notification of another user or an unknown one; a class the caller does not belong to; posting or participation without a teaching assignment in the class; "My progress" without the Student role |
| 400 | `validation_failed` | DTO rule (title, text, `unread`, paging) |
| 409 | `class_closed` | announcement in a closed class; message "The class is closed. It is read-only." |

## Test approach

| Level | What | Where |
|---|---|---|
| Unit (real database) | `NotificationsService`: `classRecipients` (active only), `listForUser`, `countUnread`, `markRead` (own, foreign, unknown, twice); `AnnouncementsService.post` (rows, recipients, closed class); `ProgressService`: every state with `DbClock` overridden, order, score only when published, counts and "not submitted" list | `backend/src/notifications/*.spec.ts` |
| API | every endpoint: allowed case and refused case per role (responsible lecturer, supporting lecturer, lecturer of another class, student enrolled, student not enrolled, suspended student, Admin, no session); read state per user; material events created and not created; the two events of feature 007 as it writes them; same answer for a foreign and an unknown id | `backend/test/notifications/*.api-spec.ts` |
| System | the count rises on an open page after a lecturer action; mark as read; post an announcement and read it as a student; "My progress" states; "Participation" counts | `e2e/tests/notifications.spec.ts`, `announcements.spec.ts`, `progress.spec.ts` |
| Manual | SC-001 with a stopwatch; SC-003 with a class of 30 students built by the factories; three browsers | quickstart.md |

Tests never change the seed class: each test builds its own class, lecturers, students, assessments and attempts with the factories. In the Playwright journey the polling interval is not waited for in real time: the test sets the page's clock forward by 60 seconds (Playwright clock) after the event.

## Complexity Tracking

No violation of the constitution; nothing to justify.

## Open questions

1. **Notifications for lecturers** (spec, story 1). Implemented: the BR23 record of feature 007 is shown; this feature notifies students only. A notification of a new review request (Sequence 6, "NotificationEvent for the lecturer") needs a new value in `notification_event_type`, which is a schema change and therefore not proposed here; announcements to the other lecturers of the class would need only one more recipient query.
2. **`deadline_reminder`** exists in `notification_event_type` but is created by nothing: BR20 does not list reminders and the system has no timed job besides auto-submit. If reminders are wanted they need a story.
3. **`delivered_at`** of `notifications` is for a channel outside the application (e-mail) and stays NULL.
4. **The BR23 notification uses the kind `assessment_change`** with `entityType` `'attempt'` (feature 007), because `notification_event_type` has no kind of its own for it. The client tells it apart by `payload.change`.
5. **Students of a closed class.** `ClassPolicy.classRoleOf` returns `'student'` only for an active enrollment. A student whose enrollment was set to `completed` when the class closed can therefore no longer read the class announcements. SRS version 1 says a student reaches closed classes read-only; if that must include announcements after completion, `ClassPolicy` (feature 002) needs an operation for it.
6. **Announcements are not audited** (D6). If the Product Owner counts them as "publication" in the sense of NFR7, `AnnouncementsService.post` gets one `tx.audit_logs.create` call and feature 012 one coverage case.
7. **Names for the diagrams**: see D1. Class Diagram 3 could add the design classes of this feature in a diagram 4c when Sprint 3 starts.
