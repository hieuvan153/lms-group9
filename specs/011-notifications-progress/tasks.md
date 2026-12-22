---

description: "Task list for feature 011 Notifications and progress"
---

# Tasks: Notifications and progress

**Input**: Design documents from `/specs/011-notifications-progress/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.md, quickstart.md

**Depends on**: 001 (skeleton, `PrismaService.transaction`, `DbClock`, envelope, `PageQueryDto` and `Page`, `notAllowed()`, `ruleRefused()`, `env.ts`, seed, factories, Vitest and React Testing Library in `frontend/` with `renderWithProviders`), 002 (`SessionGuard`, `RolesGuard`, `@Roles`, `@CurrentUser`, `ClassPolicy.classRoleOf`, `loginAs`, `AppLayout`, `RequireRole`), 003 (classes, enrollments, the class page frame, the type `ClassTabRoute` and the `classRoutes` list of `router.tsx`), 004 (`MaterialsService.publish` and `switchVersion`, for story 2), 006 (`NotificationsService.notify`, published assessments, the factories `createAssessment`, `addAssessmentItem`, `publishAssessment`, `createPublishedAssessment`), 007 (attempts for the states of stories 4 and 5, the factories `createAttempt` and `finalizeAttemptRow`; its `afterFinalize` writes the `submission_confirmed` event and the BR23 notification that story 2 displays; `AutoSubmitJob` as the model of the reminder job). All of these are built on `main`. Names and paths of the code are in `specs/README.md`, "As built after Sprint 1" and "As built after Sprint 2". Features 009 and 010 call `NotificationsService.notify` and need nothing else from this feature; their notifications are displayed by story 1 (T007 to T014) and the sentences of T022. Story 6 (deadline reminders, decided 14 Nov 2026) reads the published assessments of 006, the enrollments of 003 and the attempts of 007 through `prisma` and changes nothing in those features.

**Tests**: required (Constitution VI). In every story the tests are written first and must fail before the implementation.

**Organization**: one phase per user story of spec.md: US1 read and mark notifications (US-6.4), US2 material and submission events (US-6.4, BR20), US3 class announcement (US-6.3), US4 my progress (US-6.1), US5 participation (US-6.2), US6 deadline reminders (decision D17 of 14 Nov 2026). The tasks added on 14 Nov 2026 continue the numbering from T052 and stand in the phase where they are done, so the numbers are not in order inside a phase. The two tasks added on 1 Dec 2026 are T066 and T067.

## Format: `- [ ] T000 [P] [US0] Description with file path → verify: how`

- **[P]**: can run in parallel with its neighbours
- Every task is half a day or less for one person
- The title of every new test starts with the id of the criterion it proves (`specs/README.md`, "Traceability"), for example `it('AC-011-US1-01 …', …)`. The ids of a test file are the rows of the table "Acceptance scenarios and their tests" at the end of this file that name the file; a test that proves several criteria carries each id. A test file that is renamed or merged is corrected in that table in the same pull request
- Start condition: no code task of this feature starts before SRS version 3 is accepted and gives the use cases of this feature their numbers (plan task 3.3). This repeats decision F10 of 22 Nov 2026 (`Questions_Human.md`) for Sprint 3 (Decided 5 Dec 2026, G1). The screen design (T066, plan task 3.4) is not code of the feature and does not wait
- API tests sign in with `loginAs` (feature 002), read seed rows, and change only classes, users, assessments, attempts and notifications they create with `backend/test/helpers/factories.ts`. Every factory takes `(db, options)`. Time-dependent API tests use an assessment that closes a few seconds or hours after its creation; nothing mocks the database clock there. A user made by `createUser` can sign in only when it is created with a `passwordHash`
- Each Playwright journey file calls `reloadSeed()` of `e2e/helpers/seed.ts` before its first step and relies on nothing another journey file left behind (`specs/README.md`, "Data of the journeys")
- With a coding assistant: load the skill `karpathy-guidelines` for code tasks and use `evon:ui-ux` for the screens (`docs/process/working-with-specs.md`, section 3)

## Suggested split

| Person | Tasks |
|---|---|
| Backend developer (Nguyễn Lê Minh Hoàng) | T001–T004, T006–T010, T016–T021, T024–T029, T034–T037, T041–T044, T057–T059, T061–T063 |
| Frontend developer (Nguyễn Trà My) | T005, T067, T011–T014, T022, T030–T031, T038–T039, T045–T046, T052–T056, T060, T064 |
| UI/UX designer | T066 |
| Tester | T015, T023, T032–T033, T040, T047–T051, T065 |

Stories 3, 4, 5 and 6 are independent of each other after story 1; with two backend developers, one takes stories 1 to 3 and the other stories 4 to 6.

### Backend implementation

The eight routes in the API contract are registered. API coverage is in `backend/test/notifications/`: `notifications.api-spec.ts` also exercises announcements, and `progress.api-spec.ts` also exercises participation. The material event checks extend `backend/test/materials/materials.api-spec.ts`. The submission confirmation is tested through the inbox in `backend/test/attempts/attempt-submit.api-spec.ts`.

Progress reads the published result and enrollment views in the same SQL statement. The state and the opening flag use that statement's database timestamp. Deadline reminders recheck the deadline, class status, eligibility and any existing reminder after taking the assessment row lock. This also keeps two runs from writing the same reminder.

The HTTP tests exercise announcement rollback, delivery to 30 active students, expired assignments, a closed class, score visibility between students, and idempotent reminders at the time boundaries. Browser journeys and the manual acceptance checks are tracked separately below.

---

## Phase 1: Setup (Shared Infrastructure)

- [x] T001 Wire `backend/src/notifications/notifications.module.ts`: import `AuthModule` and `PolicyModule`; declare `NotificationsController`, `AnnouncementsController`, `AnnouncementsService`, `ProgressController`, `ProgressService` as empty classes in the files of plan.md; keep providing and exporting `NotificationsService` (from feature 006) → verify: the application starts; the tests of feature 006 still pass
- [ ] T002 [P] Add the seed rows of data-model.md section 6 to the seed class `SE101-A` in `database/seed/seed-data.json` and `backend/scripts/seed.ts` (AS4 inserted as a draft with its item, then published; AN1; two notifications; Decided 5 Dec 2026, G28: merged after 009 T003, which adds AS3 and is merged first and on its own) extend `backend/test/prisma/seed.api-spec.ts` (AS4 is `published` with `close_at` in the past; AN1 has two unread notifications), and add the names to `e2e/helpers/seed.ts` (`assessments.as4`, a new export `announcements` with `an1`). In the seed file AS4 uses `openInDays` and `closeInDays` like "Week 3 quiz" → verify: `npm run db:reset && npm run db:seed` exits 0; `npm run test:api -- seed` passes; the journeys of Sprints 1 and 2 still pass on the new seed (class A has one more published assessment and S1 and S2 one unread notification)
- [x] T003 [P] Add to `backend/test/helpers/factories.ts`, in the form `(db, options)` of the factories there: `createNotification(db, { recipientId, eventType, entityType, entityId, payload, readAt? } | { recipientId, announcementId, readAt? })` (inserts the event row when needed) and `createAnnouncement(db, { classId, authorId, title, body? })`. No builder for attempts is added: `createAttempt(db, { enrollmentId, assessmentId })` and `finalizeAttemptRow(db, { attemptId, status })` of feature 007 exist, with `createPublishedAssessment(db, { classId, openInSeconds, closeInSeconds, … })` of feature 006. `finalizeAttemptRow` with `auto_submitted` waits for the deadline of the attempt, so such an attempt belongs to an assessment that closes a few seconds after its start → verify: a throw-away test builds one of each without a database refusal

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: what every story uses

- [x] T004 Add `classRecipients(tx, classId): Promise<string[]>` to `NotificationsService` in `backend/src/notifications/notifications.service.ts` (the `student_id` of the `enrollments` of the class with `status = 'active'`; plan.md D2) with unit cases in `backend/src/notifications/notifications.service.spec.ts`: active students are returned; suspended, withdrawn and completed ones are not; an empty class gives `[]`; the three cases of feature 006 in that file (titles `AC-006-US2-01 …`: one event row and one notification per distinct recipient, nothing for an empty list, rows vanish when the caller's transaction rolls back) pin `notify` and stay as they are → verify: the new unit cases and the three old ones pass
- [x] T005 [P] Create `frontend/src/features/notifications/api.ts` with the types of contracts/api.md (`Notification`, `Announcement`, `ClassProgress`, `AssessmentProgress`, `AssessmentParticipation`, `NotSubmittedStudent`) and no hooks yet; create `frontend/src/features/notifications/routes.tsx` with the exports `notificationRoutes: RouteObject[]` and `classRoutes: ClassTabRoute[]`, both empty, and add them to `frontend/src/app/router.tsx` (the pages among the children of `AppLayout`, the tabs to the `classRoutes` list); in `frontend/src/app/AppLayout.tsx` add the `NavLink` "Notifications" (`/notifications`) to both menu blocks, so that every role view has it, the `NavLink` "My progress" (`/my-progress`, Student view only, under "Assessments"), the breadcrumb texts "Notifications", "My progress", "Announcements" and "Participation", and in `handleRoleChange` leave `/my-progress` when the view is no longer Student (plan.md D9) → verify: `npm run typecheck`; `npm test` in `frontend/` still passes; the menus show the entries per role view

- [x] T066 [P] Design the screens of plan D9 before T012 (plan task 3.4): the UI/UX designer runs `/evon:ui-ux` with D9 and the user stories of spec.md as the brief, on the design recorded in `DESIGN.md`, for the symbol with its count in the header, "Notifications", the tab "Announcements" with its dialog, "My progress" and the tab "Participation", showing each state (no notification, unread and read rows, the five state labels of "My progress" (G14), the score, the empty states, the closed class), and chooses one of the wireframes with the frontend developer of this feature → verify: `DESIGN.md` lists the five screens; no text, label, state or rule of D9 was added or dropped (a difference is a change to the spec first)
- [x] T067 [P] Write `frontend/src/shared/api/mock-notifications.ts` with answers for the eight endpoints of contracts/api.md (the seed rows of data-model.md section 6 and one notification of each kind of section 3) and register it in `frontend/src/shared/api/mock-backend.ts` like `mock-attempts.ts` → verify: with `npm run dev:mock` the request `GET /api/notifications/unread-count` answers `{ count: 1 }` for S1; `npm run typecheck`

**Checkpoint**: the module compiles; stories can start

---

## Phase 3: User Story 1 - Read my notifications and mark them as read (Priority: P1) MVP

**Goal**: US-6.4, F6.4

**Independent Test**: quickstart.md part A

### Tests for User Story 1 (write first, must fail)

- [ ] T006 [P] [US1] Write `backend/test/notifications/notifications.api-spec.ts`: with notifications built by `createNotification` for two students of a test class (three for student X: one announcement, two events, one of them read; two for student Y, one from the same event as X): `GET /api/notifications` as X returns X's three, newest first, with `kind`, `eventType`, `title`, `classId`, `classCode`, `payload`, `readAt`; `unread=true` returns the two unread; `limit=1&page=2` returns the second with `meta.total` 3; `GET /api/notifications/unread-count` gives `{ count: 2 }` for X; `POST /api/notifications/:id/read` on X's unread event notification answers 200 with `readAt` set, the count becomes 1, and Y's notification of the same event still has `readAt` null; the same `POST` again answers 200 with the same `readAt`; Y marking X's notification and anyone marking a random UUID both get 403 `not_allowed` and change nothing; a lecturer and an Admin without notifications get `[]` and `{ count: 0 }`; no session gets 401 on all three; `POST` without CSRF token gets 403 `csrf_token_invalid` → verify: fails (404)
- [x] T007 [P] [US1] Write unit cases in `backend/src/notifications/notifications.service.spec.ts` for `listForUser`, `countUnread`, `markRead`: order `created_at DESC, id DESC`; an announcement notification maps to `kind: 'announcement'` with the announcement's title, class and `entityId` = announcement id; an event notification maps `title` and `classId` from the payload; `markRead` stores a `read_at` set by the database in the statement (plan.md D5), not earlier than `created_at` also for a notification marked directly after `notify` returned; `markRead` for a foreign or unknown id throws `notAllowed()` → verify: fails
- [x] T052 [P] [US1] Write the client unit tests `frontend/src/features/notifications/NotificationBell.test.tsx` and `frontend/src/features/notifications/notification-text.test.ts` (Vitest and React Testing Library; the hook `useUnreadCount` of `api.ts` replaced with `vi.mock`): the symbol shows no number for a count of 0, the number for 1 and for 99, and "99+" for 100; `describe()` returns "Announcement: <title>" for an announcement, "New assessment: <title>" and "Assessment cancelled: <title>" with the target `/my-assessments` for `assessment_change` with `change` `published` and `cancelled` (Decided 5 Dec 2026, G15), the sentence of data-model.md section 3 for `enrollment_changed_during_attempt` with the target `/classes/<classId>`, and for a kind it does not know the title alone with `to: null` → verify: `npx vitest run NotificationBell notification-text` in `frontend/` fails (the files of T012 and T013 do not exist yet)

### Implementation for User Story 1

- [x] T008 [US1] Write `backend/src/notifications/notification-views.ts`: `toNotification(row)` and `toAnnouncement(row)` as in plan.md D5 and contracts/api.md → verify: `npm run typecheck`; used by T009
- [x] T009 [US1] Add `listForUser(userId, query)`, `countUnread(userId)` and `markRead(userId, notificationId)` to `backend/src/notifications/notifications.service.ts` (plan.md D5), with the constructor `(prisma: PrismaService, clock: DbClock)` of plan.md D2 (Decided 5 Dec 2026, G35; merged in the first days of the sprint, before features 009 and 010 call `notify`, and announced to their developers), and change `new NotificationsService()` to `new NotificationsService(prisma, clock)` in the four unit test files that create it by hand (`notifications.service.spec.ts`, `assessments/assessments.service.spec.ts`, `assessments/assessment-approvals.service.spec.ts`, `attempts/attempts.service.spec.ts`); write `backend/src/notifications/dto/list-notifications.dto.ts` (extends `PageQueryDto`; `unread` optional boolean from the strings `true` / `false`) → verify: T007 passes; `npm test` in `backend/` passes with the unit tests of features 006 and 007
- [x] T010 [US1] Write `NotificationsController` in `backend/src/notifications/notifications.controller.ts`: `GET /api/notifications`, `GET /api/notifications/unread-count`, `POST /api/notifications/:id/read` (200; the id is validated as a UUID), all for the signed-in user from `@CurrentUser()` and without `@Roles` → verify: T006 passes
- [x] T011 [US1] Add the hooks `useNotifications(page, unreadOnly)`, `useUnreadCount()` (`refetchInterval: 60_000`, `refetchIntervalInBackground: false`, `refetchOnWindowFocus: true`) and `useMarkRead()` (invalidates both queries) to `frontend/src/features/notifications/api.ts` → verify: `npm run typecheck`
- [x] T012 [US1] Write `frontend/src/features/notifications/NotificationBell.tsx` (symbol with the count when greater than 0, "99+" above 99, link to `/notifications`; operations `refresh()`, `open()`) and place it in the header of `frontend/src/app/AppLayout.tsx`, in the group of controls at the right, before "View as", as designed in T066; a count answer without a number shows no number → verify: the `NotificationBell` cases of T052 pass; quickstart.md part A steps 1, 3, 8, 11
- [x] T013 [US1] Write a first `frontend/src/features/notifications/notification-text.ts` with `describe(notification): { text, to }` for the kinds that exist so far (announcement, `assessment_change` with `change` `published`, `cancelled` and `enrollment_changed_during_attempt`; any other kind falls back to the text "<title>" and `to: null`); `published` and `cancelled` lead to `/my-assessments` (Decided 5 Dec 2026, G15) → verify: the `notification-text` cases of T052 pass; in the page of T014 an `assessment_change` notification of feature 006 reads "New assessment: <title>"
- [x] T014 [US1] Write `frontend/src/features/notifications/NotificationsPage.tsx` (plan.md D9: list with sentence, class code, time; unread rows bold with "Mark as read"; "Unread only" switch; pagination; "No notifications."; selecting a row marks it as read and navigates to `to` when it is not null; operations `load`, `markRead`, `openTarget`) and add the route `/notifications` to `notificationRoutes` in `frontend/src/features/notifications/routes.tsx`; reuse `PageHeader`, `ErrorBanner`, `ListPager` and `formatDateTime` → verify: quickstart.md part A steps 2 to 6 and 9
- [x] T015 [US1] Write `e2e/tests/notifications.spec.ts` (`reloadSeed()` first; accounts and names from `e2e/helpers/seed.ts`): S1 signs in and sees the count 1 of the seed; marks the notification as read and the count disappears; S2 (second context) still sees 1; with S1's page open, L1 (second context) publishes an assessment, built with `buildWeek4Quiz` and `publish` of `e2e/helpers/assessments.ts` ("Week 4 quiz" closes the day after tomorrow, more than 24 hours ahead, so that the reminder job of story 6 adds no notification), the test advances the page clock by 60 seconds and the count shows 1 without a reload; "Unread only" filters; last, S1 selects the line "New assessment: Week 4 quiz" and lands on "Assessments" (`/my-assessments`) with "Week 4 quiz" listed (AC-011-US1-10; Decided 5 Dec 2026, G15) → verify: `npx playwright test notifications` passes

**Checkpoint**: every user reads their notifications; the count follows new ones within a minute

---

## Phase 4: User Story 2 - Be notified of material updates and of my submission (Priority: P2)

**Goal**: US-6.4, BR20, use case "Notify affected users"

**Independent Test**: quickstart.md part B

### Tests for User Story 2 (write first, must fail)

- [x] T016 [P] [US2] Cover material notifications in `backend/test/materials/materials.api-spec.ts` on a test class with two active students and one suspended student: publishing a material without release time through the endpoint of feature 004 creates one `notification_events` row (`event_type` `material_update`, `entity_type` `material_publication`, `entity_id` = publication id, `payload` with `change: 'published'`, `title`, `classId`, `actor_id` = the lecturer) and one notification for each active student, none for the suspended one and none for the lecturer; switching the version creates a second event with `change: 'version_switched'`; a publication with `release_at` in the future creates none; hide, show and a change of release conditions create none; publishing again an entry that is hidden creates none, and publishing an entry that was only placed in a week (status `draft`) creates one; a publication refused with 403 (supporting lecturer) or 409 (closed class) creates none → verify: fails (no event rows)
- [x] T017 [P] [US2] Check feature 007 notification events in `backend/test/attempts/attempt-submit.api-spec.ts` and `backend/test/attempts/auto-submit.api-spec.ts` (plan.md D4): when a student submits an attempt through the endpoint of feature 007, one event `submission_confirmed` (`entity_type` `attempt`, `entity_id` = attempt id, `payload` with `title`, `classId`, `assessmentId`, `submittedAt`, `automatic: false`, `actor_id` = the student) and one notification for that student exist; a second submit request adds nothing; an attempt finalized by `AttemptsService.finalizeOverdueAttempts()` (the operation the auto-submit job calls) gives `automatic: true` and `actor_id` NULL; no other student is notified; when the student's enrollment was suspended before the attempt is finalized, the responsible lecturer of the class has one notification `assessment_change` with `payload.change` = `enrollment_changed_during_attempt`; both notifications appear in `GET /api/notifications` of their recipients → verify: passes at once (feature 007 is on `main` and writes these values, plan.md D4); a failing case names the difference
- [ ] T018 [P] [US2] Add a case to the material and submission tests from T016 and T017 that no `payload` of any event written in the file contains the keys `total_marks`, `awarded_mark`, `is_correct`, `text_answer` → verify: passes once T019 and T020 are done
- [x] T053 [P] [US2] Extend the client unit tests in `frontend/src/features/notifications/notification-text.test.ts` with one case per line of data-model.md section 3 except the deadline reminder (T060): `material_update` with both changes; `assessment_change` with `change` `published` and `replacesAssessmentId` set, which returns "Assessment replaced: <title>. The earlier version is cancelled." with the target `/my-assessments` (AC-011-US2-08; Decided 5 Dec 2026, G25); `submission_confirmed` with and without `automatic`; `result_published`; `result_corrected`; `review_decision` accepted and rejected; `exception_decision` with its three types, each with the target `/my-assessments` (by analogy with G15); each returns its sentence with the title, `material_update` leads to `/classes/<classId>/materials`, and a kind whose route is not installed yet returns `to: null` → verify: `npx vitest run notification-text` in `frontend/` fails for the new kinds (they still fall back to the title)

### Implementation for User Story 2

- [x] T019 [US2] Add `NotificationsModule` to the `imports` of `backend/src/materials/materials.module.ts`, give `MaterialsService` in `backend/src/materials/materials.service.ts` the constructor argument `NotificationsService`, and add the call of plan.md D3 in `publishInTransaction` (only when the entry was not published before) and in the callback of `switchVersion` (inside the existing transaction, after the audit row, only when `visibility(row, now)` is `'shown'`; recipients from `classRecipients`); pass the new argument in the three `new MaterialsService(…)` of `backend/src/materials/materials.service.spec.ts` → verify: T016 passes; the tests of feature 004 still pass, with `npm run test:coverage` in `backend/`
- [x] T020 [US2] Only if a case of T017 fails: correct the `NotificationsService.notify` call in `afterFinalize` of feature 007 (module `attempts`) together with its owner so that it matches plan.md D4; otherwise close this task without a change (expected: the code read on 1 Dec 2026 matches D4) → verify: T017 passes; the tests of feature 007 still pass
- [x] T021 [P] [US2] The rule of plan.md D2 that callers rely on (`notify` called in a transaction that later throws leaves no event and no notification, FR-009) already has its unit case in `backend/src/notifications/notifications.service.spec.ts`, written by feature 006: add the id `AC-011-US2-06` to the title of that case, beside `AC-006-US2-01`, and write no second case → verify: passes; `python3 scripts/spec_trace.py --check` finds the id
- [x] T022 [US2] Complete `frontend/src/features/notifications/notification-text.ts` with every kind of data-model.md section 3 (announcement; `material_update` both changes; `assessment_change` three changes and the sentence of a replacement (G25); `submission_confirmed` with the automatic variant; `result_published`; `result_corrected`; `review_decision` both decisions; `exception_decision` three types; the deadline reminder is added by T064) and their targets; a target whose route is not installed yet is `null` → verify: T053 passes; quickstart.md part B steps 2, 3, 4; a notification of each kind built by hand in the database is shown with its sentence
- [x] T023 [US2] Extend `e2e/tests/notifications.spec.ts`: L1 publishes "Week 2 slides"; S1 sees "New material: Week 2 slides" and selecting it opens the materials of the class; S1 submits an attempt of a test assessment (closing more than 24 hours ahead) and sees "Submission received" → verify: `npx playwright test notifications` passes

**Checkpoint**: all events of BR20 that concern students reach them

---

## Phase 5: User Story 3 - Post a class announcement (Priority: P3)

**Goal**: US-6.3, F6.3

**Independent Test**: quickstart.md part C

### Tests for User Story 3 (write first, must fail)

- [ ] T024 [P] [US3] Cover announcements in `backend/test/notifications/notifications.api-spec.ts` on a test class (responsible lecturer, supporting lecturer, two active students, one suspended student): `POST /api/classes/:classId/announcements` by the supporting lecturer answers 201 with `author`, `publishedAt`; `announcements` has the row with `author_id` and `published_at` set; each active student has one notification with that `announcement_id` and `read_at` NULL; the suspended student and the lecturers have none; `GET` as an active student and as each lecturer lists it first with title, body, author; pagination; empty title, empty body, title of 201 characters and body of 5,001 characters give 400 `validation_failed` and no row; post by a student, an Admin, a lecturer of another class gives 403 `not_allowed`; `GET` by a student not enrolled, the suspended student, a lecturer of another class and for a random class id gives 403 `not_allowed`; post in a closed class gives 409 `class_closed` while `GET` still works; a student enrolled after the post sees it in `GET` and has no notification for it; there is no route that changes or removes an announcement: `PATCH` and `DELETE /api/classes/:classId/announcements/:id` by the author answer 404 `not_found` and the row is unchanged (decided 14 Nov 2026, D18); no session gets 401 → verify: fails (404)
- [ ] T025 [P] [US3] Write unit cases in `backend/src/notifications/announcements.service.spec.ts`: `post` writes the announcement and the notifications in one transaction (a forced failure of the notification insert leaves no announcement); `published_at` comes from `DbClock`; title and body are stored trimmed; `listForClass` orders by `published_at DESC` → verify: fails
- [x] T054 [P] [US3] Write the client unit tests `frontend/src/features/notifications/PostAnnouncementDialog.test.tsx` and `frontend/src/features/notifications/AnnouncementsTab.test.tsx` (Vitest and React Testing Library; the hooks `useAnnouncements` and `usePostAnnouncement` of `api.ts` replaced with `vi.mock`): "Post" is disabled while the title or the text is empty or only spaces and enabled when both are filled; the counters show the length against 200 and 5,000; a 409 `class_closed` answer of the hook shows its message in the dialog and keeps the typed text; the tab shows "Post announcement" for `myRole` `responsible` and `supporting`, not for `student` and not when the class is closed; an empty list shows "No announcements yet." → verify: `npx vitest run Announcement` in `frontend/` fails (the files of T030 and T031 do not exist yet)

### Implementation for User Story 3

- [x] T026 [US3] Write `backend/src/notifications/dto/post-announcement.dto.ts` (`title`: string, trimmed, 1–200 characters; `body`: string, trimmed, 1–5,000 characters) and `AnnouncementsService.post(classId, dto, actor)` and `listForClass(classId, user, query)` in `backend/src/notifications/announcements.service.ts` (plan.md D6) → verify: T025 passes
- [x] T027 [US3] Write `AnnouncementsController` in `backend/src/notifications/announcements.controller.ts`: `GET /api/classes/:classId/announcements`, `POST /api/classes/:classId/announcements` (201) → verify: T024 passes
- [x] T028 [P] [US3] Add a unit case to `backend/src/notifications/notifications.service.spec.ts`: a notification of an announcement appears in `listForUser` with `kind: 'announcement'`, the class code, and is counted by `countUnread` → verify: passes
- [x] T029 [P] [US3] Add the hooks `useAnnouncements(classId, page)` and `usePostAnnouncement(classId)` (invalidates the list) to `frontend/src/features/notifications/api.ts` → verify: `npm run typecheck`
- [x] T030 [US3] Write `frontend/src/features/notifications/AnnouncementsTab.tsx` (list of title, text with line breaks kept, author, time; pagination; "No announcements yet."; "Post announcement" shown for `myRole` responsible or supporting and hidden when the class is closed; operations `load()`, `post(title, body)`) and add the `classRoutes` entry `{ path: 'announcements', label: 'Announcements', element: <AnnouncementsTab />, visible: (classDetail) => classDetail.myRole !== null }` to `frontend/src/features/notifications/routes.tsx`; the closed class is `classDetail.readOnly` → verify: the `AnnouncementsTab` cases of T054 pass; quickstart.md part C steps 1, 2, 6, 7
- [x] T031 [P] [US3] Write `frontend/src/features/notifications/PostAnnouncementDialog.tsx`: title (counter to 200), text (multi-line, counter to 5,000), "Cancel" left of "Post", "Post" disabled while a field is empty; a 400 or 409 answer is shown in the dialog; built with `Dialog`, `FormField`, `ErrorBanner` and `DialogActions` of `shared/ui` → verify: the `PostAnnouncementDialog` cases of T054 pass; quickstart.md part C step 3
- [x] T032 [US3] Write `e2e/tests/announcements.spec.ts` (`reloadSeed()` first): L2 posts "Quiz reminder" in class A; S1 sees the count rise after the clock is advanced, opens the notification and lands on the announcements of the class with the text; S3 opening the address sees "Not allowed"; S1 has no "Post announcement" button → verify: `npx playwright test announcements` passes
- [ ] T033 [US3] Run quickstart.md part C on the test machine, including the closed class of step 7 → verify: results as written

**Checkpoint**: a lecturer reaches all enrolled students with one message

---

## Phase 6: User Story 4 - See my progress and deadlines (Priority: P4)

**Goal**: US-6.1, F6.1

**Independent Test**: quickstart.md part D

### Tests for User Story 4 (write first, must fail)

- [ ] T034 [P] [US4] Write `backend/test/notifications/progress.api-spec.ts` on a test class with one student and five published assessments built with the factories: A open with a submitted attempt, B open with an attempt in progress, C closed without attempt, D open without attempt, E not yet open; plus a draft and a cancelled assessment, the cancelled one with an attempt of the student whose status is `cancelled` (decision C9 of 14 Nov 2026); `GET /api/me/progress` as the student returns one ClassProgress with `publishedAssessments` 5 and `submittedAssessments` 1; states `submitted`, `in_progress`, `missing`, `upcoming` (`open: true`), `upcoming` (`open: false`); the draft and the cancelled one are absent (the cancelled one is not shown as `missing` and not counted in `publishedAssessments`); order: B, D, E by `closeAt` ascending first, then C, then A; `publishedAssessments` equals the number of lines and `submittedAssessments` the number of lines with the state `submitted`; no line has a key `attemptsUsed` or `maxAttempts` (plan.md D7); an attempt with status `cancelled` alone leaves the state `upcoming` or `missing`; a second class in which the enrollment is `withdrawn` is absent; a student without enrollment gets `[]`; a lecturer and an Admin without the Student role get 403 `not_allowed`; no session gets 401 → verify: fails (404)
- [x] T035 [P] [US4] Add the score cases to `backend/test/notifications/progress.api-spec.ts`: with a result row inserted for the submitted attempt (version 1, `graded`, with its item marks, not published) `publishedScore` is null; after `published_by` is set on that result, `publishedScore` is `{ marks, maxTotal }` with `maxTotal` = sum of the items' `max_mark`; another student's published result never appears; for a practice assessment with `max_attempts` 2 and two submitted attempts whose published results are 4 and 6, the state is `submitted` and `publishedScore.marks` is 6 (the highest counts, decision C7 of 14 Nov 2026) → verify: fails
- [ ] T036 [P] [US4] Write unit cases in `backend/src/notifications/progress.service.spec.ts` for the state rule with `DbClock` overridden: exactly at `close_at` the state is `missing`; one millisecond before, `upcoming`; exactly at `open_at`, `open` is true, and one millisecond before it, false (the page shows "Open" or "Upcoming" by this value, G14) → verify: fails
- [x] T055 [P] [US4] Write the client unit tests `frontend/src/features/notifications/MyProgressPage.test.tsx` (Vitest and React Testing Library; the hook `useMyProgress` of `api.ts` replaced with `vi.mock`): the states `submitted`, `in_progress` and `missing` show "Submitted", "In progress" and "Missing"; the state `upcoming` shows "Open" when `open` is true and "Upcoming" when it is false (AC-011-US4-04; Decided 5 Dec 2026, G14); a line with `publishedScore` `{ marks: 7, maxTotal: 10 }` shows "7 / 10" and a line with `publishedScore` null shows no score; the card of a class with 1 of 3 assessments submitted reads "1 of 3 submitted"; an empty answer shows "You are not enrolled in a class." → verify: `npx vitest run MyProgressPage` in `frontend/` fails (the page does not exist yet)

### Implementation for User Story 4

- [x] T037 [US4] Write `ProgressService.getOwnProgress(student)` in `backend/src/notifications/progress.service.ts` (plan.md D7: enrollments, `v_enrollment_progress`, published assessments, own attempts, `v_published_assessment_scores` and `v_assessment_totals` through `prisma.$queryRaw` with `= ANY` on constant arrays; states and order) and `ProgressController.getOwnProgress` in `backend/src/notifications/progress.controller.ts` (`GET /api/me/progress`, `@Roles('STUDENT')`) → verify: T034, T035 and T036 pass
- [x] T038 [US4] Add the hook `useMyProgress()` to `frontend/src/features/notifications/api.ts` and write `frontend/src/features/notifications/MyProgressPage.tsx` (plan.md D9: one card per class with "x of y submitted"; assessment lines with title, state label (the five labels of plan.md D9: `upcoming` with `open` true is "Open"; the label is chosen from `state` and `open` of the answer, never from the browser's clock; Decided 5 Dec 2026, G14), opens, closes, score "7 / 10" when present; "You are not enrolled in a class."; operation `load()`); add the route `/my-progress` to `notificationRoutes` in `frontend/src/features/notifications/routes.tsx` inside `<RequireRole role="STUDENT">` → verify: the cases of T055 pass once T039 is done; quickstart.md part D steps 1 to 5 and 7
- [x] T039 [P] [US4] Add the five state labels (Submitted, In progress, Missing, Open, Upcoming; G14) as one small component in `frontend/src/features/notifications/MyProgressPage.tsx`, with the classes `.badge-*` that the status labels of the other screens use (`DESIGN.md`); times in the browser's time zone with `formatDateTime` → verify: review against the design of T066
- [x] T040 [US4] Write `e2e/tests/progress.spec.ts` (first half; `reloadSeed()` first): on the seed, S1 opens "My progress" and sees "Week 3 quiz" first as "Open" (G14) and "Week 1 quiz" as "Missing"; S3 sees "You are not enrolled in a class." → verify: `npx playwright test progress` passes

**Checkpoint**: a student sees what is submitted, missing, open and upcoming

---

## Phase 7: User Story 5 - See who has not submitted (Priority: P5)

**Goal**: US-6.2, F6.2

**Independent Test**: quickstart.md part E

### Tests for User Story 5 (write first, must fail)

- [ ] T041 [P] [US5] Cover participation in `backend/test/notifications/progress.api-spec.ts` on a test class with four active students and one suspended student and two published assessments (assessment 1: student a submitted, b auto-submitted, c in progress, d nothing, the suspended student submitted; assessment 2: nobody): `GET /api/classes/:classId/participation` as the responsible and as the supporting lecturer returns for assessment 1 `activeStudents` 4, `submitted` 2, `inProgress` 1, `notSubmitted` 1 and for assessment 2 `4, 0, 0, 4`, ordered by `closeAt` descending; a draft assessment is absent; `GET /api/assessments/:id/participation/not-submitted` for assessment 1 returns c (`in_progress`) and d (`not_started`) ordered by student code, with `meta`; a student with a submitted and a later cancelled attempt counts as submitted; lecturer of another class, a student of the class, an Admin get 403 `not_allowed` on both; a random assessment id and a draft assessment give 403 `not_allowed`; the answers contain no key named `marks`, `total_marks` or `awarded_mark`; no session gets 401 → verify: fails (404)
- [ ] T042 [P] [US5] Write unit cases in `backend/src/notifications/progress.service.spec.ts` for `getClassParticipation`: the four numbers always sum to `activeStudents`; a class without students gives zeros; a closed class is still answered → verify: fails
- [x] T056 [P] [US5] Write the client unit tests `frontend/src/features/notifications/ParticipationTab.test.tsx` (Vitest and React Testing Library; the hooks `useParticipation` and `useNotSubmitted` of `api.ts` replaced with `vi.mock`): an empty answer shows "No published assessment yet."; a line shows its three counts and "of 4 students"; the "Not submitted" list of an assessment shows "In progress" for the state `in_progress` and "Not started" for `not_started`, and "Everyone has submitted." when it is empty → verify: `npx vitest run ParticipationTab` in `frontend/` fails (the tab does not exist yet)

### Implementation for User Story 5

- [x] T043 [US5] Write `ProgressService.getClassParticipation(classId, actor)` and `listNotSubmitted(assessmentId, actor, query)` in `backend/src/notifications/progress.service.ts` (plan.md D8) → verify: T042 passes
- [x] T044 [US5] Add `GET /api/classes/:classId/participation` and `GET /api/assessments/:assessmentId/participation/not-submitted` to `backend/src/notifications/progress.controller.ts` → verify: T041 passes
- [x] T045 [US5] Add the hooks `useParticipation(classId)` and `useNotSubmitted(assessmentId, page)` to `frontend/src/features/notifications/api.ts` and write `frontend/src/features/notifications/ParticipationTab.tsx` (table: assessment, closes, submitted, in progress, not submitted, "of N students"; "Not submitted" opens the list below the table with student code, name and "In progress" or "Not started"; operations `load()`, `showNotSubmitted(assessmentId)`); add the `classRoutes` entry `{ path: 'participation', label: 'Participation', element: <ParticipationTab />, visible: (classDetail) => classDetail.myRole === 'responsible' || classDetail.myRole === 'supporting' }` to `frontend/src/features/notifications/routes.tsx` → verify: quickstart.md part E steps 1 to 4
- [x] T046 [P] [US5] Empty states of `ParticipationTab`: "No published assessment yet." and "Everyone has submitted." → verify: T056 passes; seen with a class without assessments and with an assessment everyone submitted
- [x] T047 [US5] Extend `e2e/tests/progress.spec.ts` (second half): L1 opens "Participation" of class A, sees "Week 1 quiz" with 2 not submitted of 2, opens the list and sees both students; S1 does not see the tab → verify: `npx playwright test progress` passes

**Checkpoint**: a lecturer sees who has not submitted

---

## Phase 8: User Story 6 - Be reminded before an assessment closes (Priority: P6)

**Goal**: decision D17 of 14 Nov 2026 (spec FR-025 to FR-028); design in plan.md D10

**Independent Test**: quickstart.md part F

### Tests for User Story 6 (write first, must fail)

- [ ] T057 [P] [US6] Write `backend/test/notifications/deadline-reminders.api-spec.ts`, first half (who is reminded, and only once), calling `NotificationsService.createDeadlineReminders()` of the test application directly (the job is off in the Jest runs): on a test class with a responsible and a supporting lecturer and six students (a: no attempt; b: an attempt in progress; c: a submitted attempt; d: an auto-submitted attempt; e: enrollment suspended, no attempt; f: only a cancelled attempt) and a published assessment X that closes in 2 hours, the call returns 1; `notification_events` has one row with `event_type` `deadline_reminder`, `entity_type` `assessment`, `entity_id` = X, `actor_id` NULL and a `payload` with `title`, `classId`, `openAt`, `closeAt` and none of the keys of T018; a, b and f each have one notification of that event with `read_at` NULL; c, d, e and the two lecturers have none; a second and a third call return 0 and add no row; a student enrolled after the first call has no reminder after the next call; `GET /api/notifications` as a lists it with `eventType` `deadline_reminder`, the title and the class code, `GET /api/notifications/unread-count` counts it, and `POST /api/notifications/:id/read` marks it → verify: fails (the operation does not exist)
- [x] T058 [US6] Add the second half to `backend/test/notifications/deadline-reminders.api-spec.ts` (which assessments get no reminder): a published assessment that closes in 25 hours; one that closed 1 hour ago; a draft and a cancelled assessment that would close in 2 hours; a published assessment closing in 2 hours whose class was closed afterwards: one call writes no event for any of them; a published assessment closing in 2 hours that every active student has submitted gets no event row, and after one more student is enrolled the next call writes one event with that student alone; an assessment published through the endpoint of feature 006 with `close_at` 2 hours ahead gives each student the `assessment_change` notification at once and the `deadline_reminder` after the call; two assessments that are due at the same time give two events and the call returns 2 → verify: fails
- [x] T059 [P] [US6] Write unit cases for the limits and for the job: in `backend/src/notifications/notifications.service.spec.ts`, with `DbClock` overridden, `createDeadlineReminders()` reminds for `close_at` exactly `now` + 24 hours and for `now` + 1 millisecond, and not for `now` + 24 hours + 1 millisecond or for `close_at` exactly `now`; in `backend/src/notifications/deadline-reminder.job.spec.ts`: with `DEADLINE_REMINDER_INTERVAL_MS` 0 `onModuleInit()` starts nothing; with 1,000 an assessment that is due gets its reminder without a direct call; `tick()` returns at once while a run is in progress (the service is called once); a call that throws is logged and the next tick runs; `onModuleDestroy()` clears the timer → verify: fails
- [x] T060 [P] [US6] Add the client unit case to `frontend/src/features/notifications/notification-text.test.ts`: a notification with `eventType` `deadline_reminder` and `payload.closeAt` returns "Deadline reminder: <title> closes at <time>", the time formatted like the other times of the client, with the target `/my-assessments` (Decided 5 Dec 2026, G15) → verify: `npx vitest run notification-text` in `frontend/` fails for this case (the kind falls back to the title)

### Implementation for User Story 6

- [x] T061 [US6] Add `DEADLINE_REMINDER_INTERVAL_MS` (integer ≥ 0, default 300000) to the class `Environment` of `backend/src/config/env.ts`, written like `AUTO_SUBMIT_INTERVAL_MS`, with its cases in `backend/src/config/env.spec.ts` (default, `0`, a negative value refused), to `.env.example`, and to the `environment` list of the service `api` in `docker-compose.yml` (Compose passes only the variables it lists); set it to `'0'` in the environment of the Jest runs (`backend/test/helpers/global-setup.ts`), and declare `DeadlineReminderJob` as an empty class in `backend/src/notifications/deadline-reminder.job.ts`, provided by `backend/src/notifications/notifications.module.ts` → verify: the application starts; `npm test -- env` passes; the earlier tests of this feature still pass
- [x] T062 [US6] Implement `NotificationsService.createDeadlineReminders(): Promise<number>` in `backend/src/notifications/notifications.service.ts` (plan.md D10: statement R1 through `prisma.$queryRaw` with `now` from `DbClock` and the constant `REMINDER_LEAD_HOURS = 24`; rows grouped by assessment; one `PrismaService.transaction` with one `notify` call per assessment, `actorId` null, payload `{ title, classId, openAt, closeAt }`; a failure of one assessment is logged and the others are still written; returns the number of events written) → verify: T057, T058 and the service cases of T059 pass
- [x] T063 [US6] Implement `DeadlineReminderJob` in `backend/src/notifications/deadline-reminder.job.ts`: `onModuleInit` starts when `DEADLINE_REMINDER_INTERVAL_MS` > 0 (one `tick()` at once, then `setInterval`); `tick()` returns when a run is in progress, calls `createDeadlineReminders()`, logs a count above zero, catches and logs errors; `onModuleDestroy` clears the timer (the same three operations and the same form as `AutoSubmitJob` in `backend/src/attempts/auto-submit.job.ts`; the interval is read with `ConfigService.getOrThrow<number>`) → verify: the job cases of T059 pass; `npm run test:api -- notifications` still passes
- [x] T064 [P] [US6] Add the template of `deadline_reminder` to `frontend/src/features/notifications/notification-text.ts` (data-model.md section 3: "Deadline reminder: <title> closes at <closeAt>", target `/my-assessments`; G15) → verify: T060 passes; a reminder built with `createNotification` is shown with its sentence in "Notifications"
- [ ] T065 [US6] Run quickstart.md part F on the test machine with the real 5-minute job → verify: results as written; exactly one reminder per student after step 5 (SC-008)

**Checkpoint**: a student who has not submitted is reminded once, 24 hours before the assessment closes

---

## Phase 9: Polish & Cross-Cutting Concerns

- [ ] T048 [P] Add the missing refused cases per role to the five API test files: a user who holds LECTURER and STUDENT gets "My progress" for their own enrollments only; a lecturer whose assignment has ended is refused on announcements and participation; every state-changing endpoint without CSRF token gets 403 `csrf_token_invalid` → verify: `npm run test:api -- notifications` passes
- [x] T049 [P] Measure SC-003: in `backend/test/notifications/notifications.api-spec.ts`, a class with 30 active students built by the factories; one post creates 30 notifications and the request takes under 3 seconds → verify: the case passes in CI
- [ ] T050 [P] Check the pages and the symbol in Chrome, Edge and Firefox on a laptop screen (NFR8), and time SC-001 by hand ten times with quickstart.md part A steps 7 and 8 → verify: 10 of 10 within 60 seconds; no layout defect; findings filed as bugs
- [ ] T051 Run quickstart.md parts A to E on a freshly seeded system (part F is T065) and `npm run lint && npm run typecheck && npm test && npm run test:api` in `backend/`, `npm run lint && npm run typecheck && npx vitest run && npm run build` in `frontend/` ; add `src/notifications/**/*.ts` to `collectCoverageFrom` of `backend/test/jest-coverage.config.ts` with a threshold of 80% of statements for the three service files, and run `npm run test:coverage` → verify: all green; coverage of `src/notifications/*.service.ts` is at least 80% of statements

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: needs 001, 002, 003, 006. T002 is merged after 009 T003, which adds AS3 to the same seed class (Decided 5 Dec 2026, G28).
- **Foundational (Phase 2)**: after Setup.
- **US1 (Phase 3)**: after Foundational. Needs nothing of features 004, 007, 009, 010.
- **US2 (Phase 4)**: after US1 (to see the result); T019 needs feature 004, T017 needs feature 007.
- **US3 (Phase 5)**: after US1.
- **US4 (Phase 6)** and **US5 (Phase 7)**: after Foundational; they need attempts (the factories of feature 007) and are independent of US1 to US3. T035 inserts a result row directly; it does not need feature 008 or 009.
- **US6 (Phase 8)**: after Foundational; T057 and T060 need the list of US1 (T009, T010, T013); it needs published assessments (feature 006) and attempts (the factories of feature 007) and is independent of US2 to US5.
- **Polish (Phase 9)**: after the stories.

Features 009 and 010 call `NotificationsService.notify`, which is on `main` since feature 006; they do not wait for this feature. Their notifications become visible when T014 and T022 are done. T009 changes the constructor of `NotificationsService`: a unit test of 009 or 010 that creates the service by hand passes the two arguments from then on, so T009 is merged in the first days of the sprint, before 009 and 010 start to call `notify`, and announced to their developers (Decided 5 Dec 2026, G35).

Plan task 3.8 of the plan Sheet also carries two stories of feature 005: retire a question version and archive a question (`specs/005-question-bank/`, stories 4 and 5 and their tasks). They share no file, no table and no task with this feature and are ordered in their own task list. The backend developer is the same person, so the order between the two is set at Sprint 3 planning; nothing here depends on it.

The design task T066 comes before T012; T005 and T067 do not wait for it.

### Within Each User Story

Tests first (they fail), then service, then controller, then hooks and page, then the Playwright journey. The client unit tests of a story (T052 to T056, T060) are written before its client files.

### Parallel Opportunities

- T002 and T003 touch different files; T004 and T005 are backend and client; T066 and T067 touch nothing of the others.
- T006 and T007 are two test files; T011 to T013 are three client files.
- T016, T017, T018 are cases of one file written by one person; T019 (module `materials`) is the only implementation task outside `notifications`.
- US4 and US5 share `progress.service.ts`: one developer does both, or they agree the order T037 then T043.
- US6 adds one operation to `notifications.service.ts` (T062), which US1 also changes (T009): the same developer, or T009 first. T057 and T058 are one file written by one person; T059 and T060 are other files.
- `notification-text.test.ts` is written in T052 and extended in T053 and T060, in this order.

---

## Parallel Example: User Story 1

```bash
# Tests together:
Task: "T006 API cases in backend/test/notifications/notifications.api-spec.ts"
Task: "T007 unit cases in backend/src/notifications/notifications.service.spec.ts"

# Backend and client side by side once the contract is fixed:
Task: "T009 listForUser, countUnread, markRead"
Task: "T011 hooks useNotifications, useUnreadCount, useMarkRead"
Task: "T013 notification-text.ts (first kinds)"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Phases 1 and 2.
2. Phase 3: list, count with polling, mark as read. The notifications that feature 006 creates at publication become visible.
3. Stop and validate with quickstart.md part A.

### Incremental Delivery

1. US1: US-6.4 is demonstrable ("Should").
2. US2: the remaining events of BR20.
3. US3, US4, US5 in this order ("Could", ranks 11, 12, 15).
4. US6, deadline reminders (decision D17 of 14 Nov 2026). The backlog has no rank for it, but names the reminder in "Done when" of US-6.4, the "Should" story. It needs only US1 and may be built right after US2 when the Product Owner wants US-6.4 done in full first; otherwise it is built last. It is the first story dropped when the sprint falls behind (Decided 5 Dec 2026, G13).

If the sprint falls behind, the Product Owner drops: US6 first, then US5, then US4, then US3 (Decided 5 Dec 2026, G13; the order of US5, US4 and US3 is unchanged). US1 and US2 together are the "Should" story. The Product Owner's answer: "If Sprint 3 is late, the reminder may be cut, and the clause about the reminder is then removed from the 'Done when' of US-6.4"; US-6.4 then counts as done with US1 and US2 (spec, Assumptions; plan.md, open question 10).

Dropping US6 (deadline reminders) means:

- Tasks not done: T057 to T065, all of Phase 8 (T057 to T059 the API and unit tests, T060 and T064 the sentence of the reminder, T061 the variable `DEADLINE_REMINDER_INTERVAL_MS` in `env.ts`, `env.spec.ts`, `.env.example`, `docker-compose.yml` and `global-setup.ts`, T062 the operation `createDeadlineReminders`, T063 the job, T065 quickstart.md part F). T067 leaves the reminder out of its mock answers. No other task changes: T009 still gives `NotificationsService` the constructor `(prisma, clock)` (G35), and T015 and T023 keep their assessments that close more than 24 hours ahead.
- Criteria that no longer apply: AC-011-US6-01 to AC-011-US6-10, and the words "Deadline reminder" in AC-011-US1-10. Also FR-025 to FR-028, SC-008, the deadline reminder in FR-011 and FR-012, the reminder edge cases of spec.md, plan.md D10 and the row `deadline_reminder` of data-model.md section 3.
- Changed only when the story is really cut, in the same pull request: the clause "a student who has not submitted gets a reminder before an assessment closes" leaves the "Done when" of US-6.4 in `docs/requirements/product-backlog.md`; spec.md marks story 6 as cut with its date; SRS version 3 (UC-62, the reminder in UC-61 and in section 4.4, the state "Deadline reminder of an assessment" in section 5) and the decision lines of BR20 about the reminder say that it is not built in the MVP.

---

## Acceptance scenarios and their tests

| Acceptance criterion | Scenario | Test |
|---|---|---|
| AC-011-US1-01 | list newest first | `notifications.api-spec.ts` "list"; `notifications.service.spec.ts`; `notifications.spec.ts` (T015) |
| AC-011-US1-02 | unread count shown | `notifications.api-spec.ts`; `NotificationBell.test.tsx` (T052); `notifications.spec.ts` (T015) |
| AC-011-US1-03 | count follows within 60 seconds | `NotificationBell.refresh.test.tsx`; `notifications.spec.ts` (T015); quickstart A8 (T050) |
| AC-011-US1-04 | mark as read persists | `notifications.api-spec.ts`; `notifications.spec.ts` (T015) |
| AC-011-US1-05 | read state per user | `notifications.api-spec.ts`; `notifications.service.spec.ts`; `notifications.spec.ts` (T015) |
| AC-011-US1-06 | another user's notification | `notifications.api-spec.ts` "403" |
| AC-011-US1-07 | mark twice | `notifications.api-spec.ts` "read again" |
| AC-011-US1-08 | unread only | `notifications.api-spec.ts`; `notifications.spec.ts` (T015) |
| AC-011-US1-09 | no notifications | `notifications.service.spec.ts` "countUnread"; quickstart A11 |
| AC-011-US1-10 | select opens the page it concerns ("Assessments" for an assessment, G15) | `notification-text.test.ts` (T052); `notifications.spec.ts` (T015); quickstart A9, F2, F4 |
| AC-011-US2-01 | material published | `materials.api-spec.ts` "publishes, switches" and "places drafts"; `notifications.spec.ts` (T023) |
| AC-011-US2-02 | version switched | `materials.api-spec.ts` "publishes, switches" |
| AC-011-US2-03 | not active, not notified | `materials.api-spec.ts` "publishes, switches"; `notifications.service.spec.ts` "active recipients" |
| AC-011-US2-04 | later release or hidden | `materials.api-spec.ts` "release/expiry boundaries", "publishes, switches" and "places drafts" (T016) |
| AC-011-US2-05 | submission received | `attempt-submit.api-spec.ts` "second submit"; `auto-submit.api-spec.ts` "overdue: finalized"; `notifications.spec.ts` (T023) |
| AC-011-US2-06 | refused change | `materials.api-spec.ts` "places drafts"; `notifications.service.spec.ts` "rollback" (T021) |
| AC-011-US2-07 | a sentence per kind | `notification-text.test.ts` (T052, T053); `auto-submit.api-spec.ts` "enrollment inactive" checks the inbox payload; quickstart B2–B4 |
| AC-011-US2-08 | replacement published: one notification, worded as a replacement (G25) | `notification-text.test.ts` "replacement" (T053); the single event and the absence of a "cancelled" event are written and tested by feature 006 (006 T047, T049) |
| AC-011-US3-01 | post and notify | `notifications.api-spec.ts`; `announcements.spec.ts` (T032) |
| AC-011-US3-02 | student reads | `notifications.api-spec.ts`; `announcements.spec.ts` (T032) |
| AC-011-US3-03 | not a member | `notifications.api-spec.ts`; `announcements.spec.ts` (T032) |
| AC-011-US3-04 | suspended student | `notifications.api-spec.ts` |
| AC-011-US3-05 | invalid title or text | `notifications.api-spec.ts`; `PostAnnouncementDialog.test.tsx` (T054) |
| AC-011-US3-06 | who may post | `notifications.api-spec.ts`; `AnnouncementsTab.test.tsx` (T054); `announcements.spec.ts` (T032) |
| AC-011-US3-07 | closed class | `notifications.api-spec.ts`; quickstart C7 |
| AC-011-US3-08 | enrolled later | `notifications.api-spec.ts` |
| AC-011-US3-09 | no change, no removal | `notifications.api-spec.ts` |
| AC-011-US4-01 | card with numbers and list | `progress.api-spec.ts` "progress"; `MyProgressPage.test.tsx` (T055); `progress.spec.ts` (T040) |
| AC-011-US4-02 | Submitted | `progress.api-spec.ts` "states"; `MyProgressPage.test.tsx` "labels" (T055); `progress.spec.ts` (T040) |
| AC-011-US4-03 | Missing | `progress.api-spec.ts`; `progress.spec.ts` (T040); planned clock boundary checks (T036) |
| AC-011-US4-04 | Open, Upcoming, In progress, order (G14) | `progress.api-spec.ts`; `MyProgressPage.test.tsx` (T055); `progress.spec.ts` (T040); planned clock boundary checks (T036); quickstart D2, D8 |
| AC-011-US4-05 | score only when published; the highest of several attempts | `progress.api-spec.ts` "score", "two attempts" (T035); `MyProgressPage.test.tsx` "score" (T055); `progress.spec.ts` (T040) |
| AC-011-US4-06 | draft and cancelled not listed; cancelled attempt not missing | `progress.api-spec.ts` "absent" (T034) |
| AC-011-US4-07 | own data only | `progress.api-spec.ts` "other student's result" |
| AC-011-US4-08 | not a student | `progress.api-spec.ts` "403" |
| AC-011-US5-01 | counts | `progress.api-spec.ts`; `progress.spec.ts` (T047) |
| AC-011-US5-02 | not-submitted list | `progress.api-spec.ts`; `ParticipationTab.test.tsx` (T056); `progress.spec.ts` (T047) |
| AC-011-US5-03 | not active not counted | `progress.api-spec.ts` "leaves out students who are not active" (T041) |
| AC-011-US5-04 | who may see | `progress.api-spec.ts`; `progress.spec.ts` (T047) |
| AC-011-US5-05 | no mark | `progress.api-spec.ts` "shows no mark" (T041) |
| AC-011-US6-01 | reminder for a student who has not submitted | `deadline-reminders.api-spec.ts` "reminds eligible students"; `deadline-reminder.job.spec.ts` (T059); `notification-text.test.ts` (T060); quickstart F3 |
| AC-011-US6-02 | submitted, no reminder | `deadline-reminders.api-spec.ts` "reminds eligible students" and "skips an auto-submitted attempt"; quickstart F8 |
| AC-011-US6-03 | attempt in progress, reminder | `deadline-reminders.api-spec.ts` "attempt is in progress" (T057) |
| AC-011-US6-04 | never a second reminder | `deadline-reminders.api-spec.ts` "concurrent runs"; `deadline-reminder.job.spec.ts` "overlapping ticks" (T059); quickstart F5 |
| AC-011-US6-05 | more than 24 hours, or closed | `deadline-reminders.api-spec.ts` "both boundaries" and "rechecks the database clock"; quickstart F1 |
| AC-011-US6-06 | not published, cancelled, closed class | `deadline-reminders.api-spec.ts` "skips draft, cancelled and closed-class assessments" |
| AC-011-US6-07 | enrollment not active | `deadline-reminders.api-spec.ts` "reminds eligible students" |
| AC-011-US6-08 | published less than 24 hours before closing | `deadline-reminders.api-spec.ts` "announced at once and reminded at the next check" (T058); quickstart F2, F3 |
| AC-011-US6-09 | same list, count, mark as read, opens "Assessments" (G15) | `deadline-reminders.api-spec.ts` "reminds eligible students"; `notification-text.test.ts` (T060); quickstart F3, F4 |
| AC-011-US6-10 | no reminder for lecturers and Admin | `deadline-reminders.api-spec.ts` "reminds eligible students"; quickstart F6 |

## Notes

- T019 adds one call in two operations of module `materials` and nothing else there (Constitution V); the owner of that module reviews. T020 exists only for the case that feature 007 deviates from its plan.
- `NotificationsService.notify` is not changed by this feature. A change to its signature would touch features 006, 007, 009 and 010. The constructor of the class does change (T009).
- No test waits 60 real seconds: the Playwright clock is advanced.
- The reminder job (T063) is off in the Jest runs and on in the system that Playwright drives. Every assessment a journey publishes closes more than 24 hours ahead (T015, T023), so that no reminder changes a count the journey asserts. The job has no journey of its own; T057 to T059 and quickstart.md part F cover it.
- The client unit tests (T052 to T056, T060) cover client logic only and replace the data hooks with `vi.mock`; what a Playwright journey already shows is not repeated there.

## Changes after the decisions of 14 Nov 2026

- D17 (deadline reminders, changed from the draft): Phase 8 with T057 to T065; T022 leaves the reminder sentence to T064; T015 and T023 publish assessments that close more than 24 hours ahead.
- E8 (client unit tests): T052 (US1), T053 (US2), T054 (US3), T055 (US4), T056 (US5), T060 (US6), each before the client tasks of its story; T012, T013, T022, T030, T031, T038 and T046 name them in their verification; T051 runs `npx vitest run`.
- D18 (confirmed): T024 checks that no route changes or removes an announcement (AC-011-US3-09).
- C7 and C9 (decisions on features 006 and 007): one more case each in T035 (highest of two attempts) and T034 (cancelled assessment with a cancelled attempt). No implementation task changes.
- D15, D16 and D19 (confirmed): no task changes.
- "Polish" is now Phase 9; its tasks keep their numbers T048 to T051.

## Changes of 1 Dec 2026 (Sprints 1 and 2 as built)

Corrected in place against the code on `main` (plan.md, "Changes of 1 Dec 2026"): the header lines "Depends on" and "Format"; T002 (names in `e2e/helpers/seed.ts`), T003 (factories in the form `(db, options)`; no attempt builder), T004 and T021 (the cases of feature 006 exist), T005 (`routes.tsx` is new, `router.tsx`, both menu blocks, breadcrumb, role change), T007 and T009 (`read_at` set by the database; the constructor and the four test files), T012 (place of the symbol), T014, T030, T031, T038, T039, T045 (shared parts, `classRoutes` entries with `element` and a function `visible`), T015, T032, T040 (`reloadSeed()` first; the helper that publishes), T016 (hidden entry published again; placed entry published), T017 and T020 (feature 007 is merged), T019 (the two places in `MaterialsService`, its constructor and its unit test), T034 and T035 (no count of attempts in the contract), T051 (coverage configuration), T059, T061, T063 (the job as `AutoSubmitJob` is built; `docker-compose.yml`, `env.spec.ts`).

New tasks, placed in Phase 2: T066 (screen design, plan task 3.4) and T067 (answers for mock mode). In "Suggested split": T066 UI/UX designer, T067 frontend developer.

Criteria: no text changes and no criterion is added. In the table "Acceptance scenarios and their tests" the rows AC-011-US2-04 (T016) and AC-011-US2-06 (the existing case of feature 006) name their tests more exactly.

Scope of this feature in Sprint 3: 67 tasks. None starts before SRS version 3 has the UC numbers, except T066.

## Changes after the decisions of 5 Dec 2026

From `Questions_Human.md` section G (plan.md, "Decisions of 5 Dec 2026"). No task is added and no number changes.

- G14 ("Open" on "My progress"): T055, T038, T039, T040 and T066 name the five labels. The server tasks T034 and T037 do not change, because the answer already carries `open`, set with the database time (plan.md D7); T036 gets the case one millisecond before `open_at`. AC-011-US4-04 has a new text; its row names T036, T055 and quickstart.md part D step 8 (new).
- G15 (a notification about an assessment opens "Assessments"): the target `/my-assessments` in T052, T013, T060 and T064; T015 selects "New assessment" and checks the page. AC-011-US1-10 and AC-011-US6-09 have a new last clause.
- G25 (one notification for a replacement): new criterion AC-011-US2-08, tested by a case of T053 and built by T022.
- G13 (details of the reminder as written; the reminder may be cut): "Incremental Delivery" puts US6 first in the order of dropping and lists the tasks and criteria that go with it.
- G1 (the line "Format"), G28 (T002, "Phase Dependencies") and G35 (T009, "Phase Dependencies") are marked as decided. G26 changes only the message in quickstart.md part C step 7; no task asserts that message.
- Effort: the tasks have no estimate in hours. The changes add a few client test cases (T052, T053, T055), one step to a journey (T015) and one quickstart step; each task stays within half a day.
