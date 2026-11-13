---

description: "Task list for feature 011 Notifications and progress"
---

# Tasks: Notifications and progress

**Input**: Design documents from `/specs/011-notifications-progress/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.md, quickstart.md

**Depends on**: 001 (skeleton, `PrismaService.transaction`, `DbClock`, envelope, `PageQueryDto`, seed, factories), 002 (`SessionGuard`, `RolesGuard`, `@Roles`, `@CurrentUser`, `ClassPolicy.classRoleOf`, `loginAs`, `AppLayout`), 003 (classes, enrollments, the class page frame and `classRoutes`), 004 (`MaterialsService.publish` and `switchVersion`, for story 2), 006 (`NotificationsService.notify`, published assessments, factories `makeAssessment`, `addAssessmentItem`, `publishAssessment`), 007 (attempts for the states of stories 4 and 5; its `afterFinalize` writes the `submission_confirmed` event and the BR23 notification that story 2 displays). Features 009 and 010 call `NotificationsService.notify` and need nothing else from this feature; their notifications are displayed by story 1 (T007 to T014) and the sentences of T022.

**Tests**: required (Constitution VI). In every story the tests are written first and must fail before the implementation.

**Organization**: one phase per user story of spec.md: US1 read and mark notifications (US-6.4), US2 material and submission events (US-6.4, BR20), US3 class announcement (US-6.3), US4 my progress (US-6.1), US5 participation (US-6.2).

## Format: `- [ ] T000 [P] [US0] Description with file path → verify: how`

- **[P]**: can run in parallel with its neighbours
- Every task is half a day or less for one person
- API tests sign in with `loginAs` (feature 002), read seed rows, and change only classes, users, assessments, attempts and notifications they create with `backend/test/helpers/factories.ts`

## Suggested split

| Person | Tasks |
|---|---|
| Backend developer | T001–T004, T006–T010, T016–T021, T024–T029, T034–T037, T041–T044 |
| Frontend developer | T005, T011–T014, T022, T030–T031, T038–T039, T045–T046 |
| Tester | T015, T023, T032–T033, T040, T047–T051 |

Stories 3, 4 and 5 are independent of each other after story 1; with two backend developers, one takes stories 1 to 3 and the other stories 4 and 5.

---

## Phase 1: Setup (Shared Infrastructure)

- [ ] T001 Wire `backend/src/notifications/notifications.module.ts`: import `AuthModule` and `PolicyModule`; declare `NotificationsController`, `AnnouncementsController`, `AnnouncementsService`, `ProgressController`, `ProgressService` as empty classes in the files of plan.md; keep providing and exporting `NotificationsService` (from feature 006) → verify: the application starts; the tests of feature 006 still pass
- [ ] T002 [P] Add the seed rows of data-model.md section 6 to `database/seed/seed-data.json` and `backend/scripts/seed.ts` (AS4 inserted as a draft with its item, then published; AN1; two notifications) and extend `backend/test/prisma/seed.api-spec.ts` (AS4 is `published` with `close_at` in the past; AN1 has two unread notifications) → verify: `npm run db:reset && npm run db:seed` exits 0; `npm run test:api -- seed` passes
- [ ] T003 [P] Add to `backend/test/helpers/factories.ts`: `makeNotification(recipientId, { eventType, payload } | { announcementId })` (inserts the event row when needed), `makeAnnouncement(classId, authorId, title)`, and a builder for attempts: use `makeSubmittedAttempt(assessmentId, enrollmentId, answers, { status })` of feature 009 (its task T004) or the builder of feature 007 when one of them exists; only if neither does, add `makeAttempt(assessmentId, enrollmentId, status)` (inserts the attempt inside the open window; for `submitted` or `cancelled` updates the status afterwards) → verify: a throw-away test builds one of each without a database refusal

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: what every story uses

- [ ] T004 Add `classRecipients(tx, classId): Promise<string[]>` to `NotificationsService` in `backend/src/notifications/notifications.service.ts` (the `student_id` of the `enrollments` of the class with `status = 'active'`; plan.md D2) with unit cases in `backend/src/notifications/notifications.service.spec.ts`: active students are returned; suspended, withdrawn and completed ones are not; an empty class gives `[]`; and a case that pins the signature of `notify` from feature 006 (one event row, one notification per distinct recipient, nothing for an empty list, rows vanish when the caller's transaction rolls back) → verify: the unit cases pass
- [ ] T005 [P] Create `frontend/src/features/notifications/api.ts` with the types of contracts/api.md (`Notification`, `Announcement`, `ClassProgress`, `AssessmentProgress`, `AssessmentParticipation`, `NotSubmittedStudent`) and no hooks yet; add the menu entries "Notifications" (`/notifications`, every role view) and "My progress" (`/my-progress`, Student view) to `frontend/src/app/AppLayout.tsx` → verify: `npm run typecheck`; the menus show the entries per role view

**Checkpoint**: the module compiles; stories can start

---

## Phase 3: User Story 1 - Read my notifications and mark them as read (Priority: P1) MVP

**Goal**: US-6.4, F6.4

**Independent Test**: quickstart.md part A

### Tests for User Story 1 (write first, must fail)

- [ ] T006 [P] [US1] Write `backend/test/notifications/notifications.api-spec.ts`: with notifications built by `makeNotification` for two students of a test class (three for student X: one announcement, two events, one of them read; two for student Y, one from the same event as X): `GET /api/notifications` as X returns X's three, newest first, with `kind`, `eventType`, `title`, `classId`, `classCode`, `payload`, `readAt`; `unread=true` returns the two unread; `limit=1&page=2` returns the second with `meta.total` 3; `GET /api/notifications/unread-count` gives `{ count: 2 }` for X; `POST /api/notifications/:id/read` on X's unread event notification answers 200 with `readAt` set, the count becomes 1, and Y's notification of the same event still has `readAt` null; the same `POST` again answers 200 with the same `readAt`; Y marking X's notification and anyone marking a random UUID both get 403 `not_allowed` and change nothing; a lecturer and an Admin without notifications get `[]` and `{ count: 0 }`; no session gets 401 on all three; `POST` without CSRF token gets 403 `csrf_token_invalid` → verify: fails (404)
- [ ] T007 [P] [US1] Write unit cases in `backend/src/notifications/notifications.service.spec.ts` for `listForUser`, `countUnread`, `markRead`: order `created_at DESC, id DESC`; an announcement notification maps to `kind: 'announcement'` with the announcement's title, class and `entityId` = announcement id; an event notification maps `title` and `classId` from the payload; `markRead` stores a `read_at` taken from `DbClock` and not earlier than `created_at`; `markRead` for a foreign or unknown id throws `notAllowed()` → verify: fails

### Implementation for User Story 1

- [ ] T008 [US1] Write `backend/src/notifications/notification-views.ts`: `toNotification(row)` and `toAnnouncement(row)` as in plan.md D5 and contracts/api.md → verify: `npm run typecheck`; used by T009
- [ ] T009 [US1] Add `listForUser(userId, query)`, `countUnread(userId)` and `markRead(userId, notificationId)` to `backend/src/notifications/notifications.service.ts` (plan.md D5) and write `backend/src/notifications/dto/list-notifications.dto.ts` (extends `PageQueryDto`; `unread` optional boolean from the strings `true` / `false`) → verify: T007 passes
- [ ] T010 [US1] Write `NotificationsController` in `backend/src/notifications/notifications.controller.ts`: `GET /api/notifications`, `GET /api/notifications/unread-count`, `POST /api/notifications/:id/read` (200; the id is validated as a UUID), all for the signed-in user from `@CurrentUser()` and without `@Roles` → verify: T006 passes
- [ ] T011 [US1] Add the hooks `useNotifications(page, unreadOnly)`, `useUnreadCount()` (`refetchInterval: 60_000`, `refetchIntervalInBackground: false`, `refetchOnWindowFocus: true`) and `useMarkRead()` (invalidates both queries) to `frontend/src/features/notifications/api.ts` → verify: `npm run typecheck`
- [ ] T012 [US1] Write `frontend/src/features/notifications/NotificationBell.tsx` (symbol with the count when greater than 0, "99+" above 99, link to `/notifications`; operations `refresh()`, `open()`) and place it at the top right of `frontend/src/app/AppLayout.tsx` beside the user name → verify: quickstart.md part A steps 1, 3, 8, 11
- [ ] T013 [US1] Write a first `frontend/src/features/notifications/notification-text.ts` with `describe(notification): { text, to }` for the kinds that exist so far (announcement, `assessment_change` with `change` `published`, `cancelled` and `enrollment_changed_during_attempt`; any other kind falls back to the text "<title>" and `to: null`) → verify: unit-free check in the page of T014: an `assessment_change` notification of feature 006 reads "New assessment: <title>"
- [ ] T014 [US1] Write `frontend/src/features/notifications/NotificationsPage.tsx` (plan.md D9: list with sentence, class code, time; unread rows bold with "Mark as read"; "Unread only" switch; pagination; "No notifications."; selecting a row marks it as read and navigates to `to` when it is not null; operations `load`, `markRead`, `openTarget`) and add the route `/notifications` to `frontend/src/features/notifications/routes.tsx` → verify: quickstart.md part A steps 2 to 6 and 9
- [ ] T015 [US1] Write `e2e/tests/notifications.spec.ts`: S1 signs in and sees the count 1 of the seed; marks the notification as read and the count disappears; S2 (second context) still sees 1; with S1's page open, L1 (second context) publishes a test assessment through the API, the test advances the page clock by 60 seconds and the count shows 1 without a reload; "Unread only" filters → verify: `npx playwright test notifications` passes

**Checkpoint**: every user reads their notifications; the count follows new ones within a minute

---

## Phase 4: User Story 2 - Be notified of material updates and of my submission (Priority: P2)

**Goal**: US-6.4, BR20, use case "Notify affected users"

**Independent Test**: quickstart.md part B

### Tests for User Story 2 (write first, must fail)

- [ ] T016 [P] [US2] Write the material cases of `backend/test/notifications/notification-events.api-spec.ts` on a test class with two active students and one suspended student: publishing a material without release time through the endpoint of feature 004 creates one `notification_events` row (`event_type` `material_update`, `entity_type` `material_publication`, `entity_id` = publication id, `payload` with `change: 'published'`, `title`, `classId`, `actor_id` = the lecturer) and one notification for each active student, none for the suspended one and none for the lecturer; switching the version creates a second event with `change: 'version_switched'`; a publication with `release_at` in the future creates none; hide, show and a change of release conditions create none; a publication refused with 403 (supporting lecturer) or 409 (closed class) creates none → verify: fails (no event rows)
- [ ] T017 [P] [US2] Write the cases for the events of feature 007 in the same file (plan.md D4): when a student submits an attempt through the endpoint of feature 007, one event `submission_confirmed` (`entity_type` `attempt`, `entity_id` = attempt id, `payload` with `title`, `classId`, `assessmentId`, `submittedAt`, `automatic: false`, `actor_id` = the student) and one notification for that student exist; a second submit request adds nothing; an attempt finalized by the auto-submit operation of feature 007 gives `automatic: true` and `actor_id` NULL; no other student is notified; when the student's enrollment was suspended before the attempt is finalized, the responsible lecturer of the class has one notification `assessment_change` with `payload.change` = `enrollment_changed_during_attempt`; both notifications appear in `GET /api/notifications` of their recipients → verify: passes at once when feature 007 is merged as planned; a failing case names the difference
- [ ] T018 [P] [US2] Add a case to `backend/test/notifications/notification-events.api-spec.ts` that no `payload` of any event written in the file contains the keys `total_marks`, `awarded_mark`, `is_correct`, `text_answer` → verify: passes once T019 and T020 are done

### Implementation for User Story 2

- [ ] T019 [US2] Import `NotificationsModule` in `backend/src/materials/materials.module.ts` and add the call of plan.md D3 to `publish` and `switchVersion` in `backend/src/materials/materials.service.ts` (inside the existing transaction, after the write, only when the publication is visible to students now by `DbClock`; recipients from `classRecipients`) → verify: T016 passes; the tests of feature 004 still pass
- [ ] T020 [US2] Only if a case of T017 fails: correct the `NotificationsService.notify` call in `afterFinalize` of feature 007 (module `attempts`) together with its owner so that it matches plan.md D4; otherwise close this task without a change → verify: T017 passes; the tests of feature 007 still pass
- [ ] T021 [P] [US2] Add unit cases to `backend/src/notifications/notifications.service.spec.ts` for the rule of plan.md D2 that callers rely on: `notify` called in a transaction that later throws leaves no event and no notification (FR-009) → verify: passes
- [ ] T022 [US2] Complete `frontend/src/features/notifications/notification-text.ts` with every kind of data-model.md section 3 (announcement; `material_update` both changes; `assessment_change` three changes; `submission_confirmed` with the automatic variant; `result_published`; `result_corrected`; `review_decision` both decisions; `exception_decision` three types) and their targets; a target whose route is not installed yet is `null` → verify: quickstart.md part B steps 2, 3, 4; a notification of each kind built by hand in the database is shown with its sentence
- [ ] T023 [US2] Extend `e2e/tests/notifications.spec.ts`: L1 publishes "Week 2 slides"; S1 sees "New material: Week 2 slides" and selecting it opens the materials of the class; S1 submits an attempt of a test assessment and sees "Submission received" → verify: `npx playwright test notifications` passes

**Checkpoint**: all events of BR20 that concern students reach them

---

## Phase 5: User Story 3 - Post a class announcement (Priority: P3)

**Goal**: US-6.3, F6.3

**Independent Test**: quickstart.md part C

### Tests for User Story 3 (write first, must fail)

- [ ] T024 [P] [US3] Write `backend/test/notifications/announcements.api-spec.ts` on a test class (responsible lecturer, supporting lecturer, two active students, one suspended student): `POST /api/classes/:classId/announcements` by the supporting lecturer answers 201 with `author`, `publishedAt`; `announcements` has the row with `author_id` and `published_at` set; each active student has one notification with that `announcement_id` and `read_at` NULL; the suspended student and the lecturers have none; `GET` as an active student and as each lecturer lists it first with title, body, author; pagination; empty title, empty body, title of 201 characters and body of 5,001 characters give 400 `validation_failed` and no row; post by a student, an Admin, a lecturer of another class gives 403 `not_allowed`; `GET` by a student not enrolled, the suspended student, a lecturer of another class and for a random class id gives 403 `not_allowed`; post in a closed class gives 409 `class_closed` while `GET` still works; a student enrolled after the post sees it in `GET` and has no notification for it; no session gets 401 → verify: fails (404)
- [ ] T025 [P] [US3] Write unit cases in `backend/src/notifications/announcements.service.spec.ts`: `post` writes the announcement and the notifications in one transaction (a forced failure of the notification insert leaves no announcement); `published_at` comes from `DbClock`; title and body are stored trimmed; `listForClass` orders by `published_at DESC` → verify: fails

### Implementation for User Story 3

- [ ] T026 [US3] Write `backend/src/notifications/dto/post-announcement.dto.ts` (`title`: string, trimmed, 1–200 characters; `body`: string, trimmed, 1–5,000 characters) and `AnnouncementsService.post(classId, dto, actor)` and `listForClass(classId, user, query)` in `backend/src/notifications/announcements.service.ts` (plan.md D6) → verify: T025 passes
- [ ] T027 [US3] Write `AnnouncementsController` in `backend/src/notifications/announcements.controller.ts`: `GET /api/classes/:classId/announcements`, `POST /api/classes/:classId/announcements` (201) → verify: T024 passes
- [ ] T028 [P] [US3] Add a unit case to `backend/src/notifications/notifications.service.spec.ts`: a notification of an announcement appears in `listForUser` with `kind: 'announcement'`, the class code, and is counted by `countUnread` → verify: passes
- [ ] T029 [P] [US3] Add the hooks `useAnnouncements(classId, page)` and `usePostAnnouncement(classId)` (invalidates the list) to `frontend/src/features/notifications/api.ts` → verify: `npm run typecheck`
- [ ] T030 [US3] Write `frontend/src/features/notifications/AnnouncementsTab.tsx` (list of title, text with line breaks kept, author, time; pagination; "No announcements yet."; "Post announcement" shown for `myRole` responsible or supporting and hidden when the class is closed; operations `load()`, `post(title, body)`) and add the `classRoutes` entry `{ path: 'announcements', label: 'Announcements', visible: myRole !== null }` to `frontend/src/features/notifications/routes.tsx` → verify: quickstart.md part C steps 1, 2, 6, 7
- [ ] T031 [P] [US3] Write `frontend/src/features/notifications/PostAnnouncementDialog.tsx`: title (counter to 200), text (multi-line, counter to 5,000), "Cancel" left of "Post", "Post" disabled while a field is empty; a 400 or 409 answer is shown in the dialog → verify: quickstart.md part C step 3
- [ ] T032 [US3] Write `e2e/tests/announcements.spec.ts`: L2 posts "Quiz reminder" in class A; S1 sees the count rise after the clock is advanced, opens the notification and lands on the announcements of the class with the text; S3 opening the address sees "Not allowed"; S1 has no "Post announcement" button → verify: `npx playwright test announcements` passes
- [ ] T033 [US3] Run quickstart.md part C on the test machine, including the closed class of step 7 → verify: results as written

**Checkpoint**: a lecturer reaches all enrolled students with one message

---

## Phase 6: User Story 4 - See my progress and deadlines (Priority: P4)

**Goal**: US-6.1, F6.1

**Independent Test**: quickstart.md part D

### Tests for User Story 4 (write first, must fail)

- [ ] T034 [P] [US4] Write `backend/test/notifications/progress.api-spec.ts` on a test class with one student and five published assessments built with the factories: A open with a submitted attempt, B open with an attempt in progress, C closed without attempt, D open without attempt, E not yet open; plus a draft and a cancelled assessment; `GET /api/me/progress` as the student returns one ClassProgress with `publishedAssessments` 5 and `submittedAssessments` 1; states `submitted`, `in_progress`, `missing`, `upcoming` (`open: true`), `upcoming` (`open: false`); the draft and the cancelled one are absent; order: B, D, E by `closeAt` ascending first, then C, then A; `attemptsUsed` and `maxAttempts` are right; an attempt with status `cancelled` alone leaves the state `upcoming` or `missing`; a second class in which the enrollment is `withdrawn` is absent; a student without enrollment gets `[]`; a lecturer and an Admin without the Student role get 403 `not_allowed`; no session gets 401 → verify: fails (404)
- [ ] T035 [P] [US4] Add the score cases to `backend/test/notifications/progress.api-spec.ts`: with a result row inserted for the submitted attempt (version 1, `graded`, with its item marks, not published) `publishedScore` is null; after `published_by` is set on that result, `publishedScore` is `{ marks, maxTotal }` with `maxTotal` = sum of the items' `max_mark`; another student's published result never appears → verify: fails
- [ ] T036 [P] [US4] Write unit cases in `backend/src/notifications/progress.service.spec.ts` for the state rule with `DbClock` overridden: exactly at `close_at` the state is `missing`; one millisecond before, `upcoming`; exactly at `open_at`, `open` is true → verify: fails

### Implementation for User Story 4

- [ ] T037 [US4] Write `ProgressService.getOwnProgress(student)` in `backend/src/notifications/progress.service.ts` (plan.md D7: enrollments, `v_enrollment_progress`, published assessments, own attempts, `v_published_assessment_scores` and `v_assessment_totals` through `prisma.$queryRaw` with `= ANY` on constant arrays; states and order) and `ProgressController.getOwnProgress` in `backend/src/notifications/progress.controller.ts` (`GET /api/me/progress`, `@Roles('STUDENT')`) → verify: T034, T035 and T036 pass
- [ ] T038 [US4] Add the hook `useMyProgress()` to `frontend/src/features/notifications/api.ts` and write `frontend/src/features/notifications/MyProgressPage.tsx` (plan.md D9: one card per class with "x of y submitted"; assessment lines with title, state label, opens, closes, score "7 / 10" when present; "You are not enrolled in a class."; operation `load()`); add the route `/my-progress` to `frontend/src/features/notifications/routes.tsx` inside `RequireRole` (STUDENT) → verify: quickstart.md part D steps 1 to 5 and 7
- [ ] T039 [P] [US4] Add the four state labels (Submitted, In progress, Missing, Upcoming) as one small component in `frontend/src/features/notifications/MyProgressPage.tsx`, in the label style of the class status labels of feature 003; times in the browser's time zone → verify: review against UI sketch 2 (label style)
- [ ] T040 [US4] Write `e2e/tests/progress.spec.ts` (first half): on the seed, S1 opens "My progress" and sees "Week 3 quiz" first as "Upcoming" and "Week 1 quiz" as "Missing"; S3 sees "You are not enrolled in a class." → verify: `npx playwright test progress` passes

**Checkpoint**: a student sees what is submitted, missing and upcoming

---

## Phase 7: User Story 5 - See who has not submitted (Priority: P5)

**Goal**: US-6.2, F6.2

**Independent Test**: quickstart.md part E

### Tests for User Story 5 (write first, must fail)

- [ ] T041 [P] [US5] Write `backend/test/notifications/participation.api-spec.ts` on a test class with four active students and one suspended student and two published assessments (assessment 1: student a submitted, b auto-submitted, c in progress, d nothing, the suspended student submitted; assessment 2: nobody): `GET /api/classes/:classId/participation` as the responsible and as the supporting lecturer returns for assessment 1 `activeStudents` 4, `submitted` 2, `inProgress` 1, `notSubmitted` 1 and for assessment 2 `4, 0, 0, 4`, ordered by `closeAt` descending; a draft assessment is absent; `GET /api/assessments/:id/participation/not-submitted` for assessment 1 returns c (`in_progress`) and d (`not_started`) ordered by student code, with `meta`; a student with a submitted and a later cancelled attempt counts as submitted; lecturer of another class, a student of the class, an Admin get 403 `not_allowed` on both; a random assessment id and a draft assessment give 403 `not_allowed`; the answers contain no key named `marks`, `total_marks` or `awarded_mark`; no session gets 401 → verify: fails (404)
- [ ] T042 [P] [US5] Write unit cases in `backend/src/notifications/progress.service.spec.ts` for `getClassParticipation`: the four numbers always sum to `activeStudents`; a class without students gives zeros; a closed class is still answered → verify: fails

### Implementation for User Story 5

- [ ] T043 [US5] Write `ProgressService.getClassParticipation(classId, actor)` and `listNotSubmitted(assessmentId, actor, query)` in `backend/src/notifications/progress.service.ts` (plan.md D8) → verify: T042 passes
- [ ] T044 [US5] Add `GET /api/classes/:classId/participation` and `GET /api/assessments/:assessmentId/participation/not-submitted` to `backend/src/notifications/progress.controller.ts` → verify: T041 passes
- [ ] T045 [US5] Add the hooks `useParticipation(classId)` and `useNotSubmitted(assessmentId, page)` to `frontend/src/features/notifications/api.ts` and write `frontend/src/features/notifications/ParticipationTab.tsx` (table: assessment, closes, submitted, in progress, not submitted, "of N students"; "Not submitted" opens the list below the table with student code, name and "In progress" or "Not started"; operations `load()`, `showNotSubmitted(assessmentId)`); add the `classRoutes` entry `{ path: 'participation', label: 'Participation', visible: myRole is responsible or supporting }` → verify: quickstart.md part E steps 1 to 4
- [ ] T046 [P] [US5] Empty states of `ParticipationTab`: "No published assessment yet." and "Everyone has submitted." → verify: seen with a class without assessments and with an assessment everyone submitted
- [ ] T047 [US5] Extend `e2e/tests/progress.spec.ts` (second half): L1 opens "Participation" of class A, sees "Week 1 quiz" with 2 not submitted of 2, opens the list and sees both students; S1 does not see the tab → verify: `npx playwright test progress` passes

**Checkpoint**: a lecturer sees who has not submitted

---

## Phase 8: Polish & Cross-Cutting Concerns

- [ ] T048 [P] Add the missing refused cases per role to the five API test files: a user who holds LECTURER and STUDENT gets "My progress" for their own enrollments only; a lecturer whose assignment has ended is refused on announcements and participation; every state-changing endpoint without CSRF token gets 403 `csrf_token_invalid` → verify: `npm run test:api -- notifications` passes
- [ ] T049 [P] Measure SC-003: in `backend/test/notifications/announcements.api-spec.ts`, a class with 30 active students built by the factories; one post creates 30 notifications and the request takes under 3 seconds → verify: the case passes in CI
- [ ] T050 [P] Check the pages and the symbol in Chrome, Edge and Firefox on a laptop screen (NFR8), and time SC-001 by hand ten times with quickstart.md part A steps 7 and 8 → verify: 10 of 10 within 60 seconds; no layout defect; findings filed as bugs
- [ ] T051 Run quickstart.md parts A to E on a freshly seeded system and `npm run lint && npm run typecheck && npm test && npm run test:api` in `backend/`, `npm run lint && npm run typecheck && npm run build` in `frontend/` → verify: all green; coverage of `src/notifications/*.service.ts` is at least 80% of statements

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: needs 001, 002, 003, 006.
- **Foundational (Phase 2)**: after Setup.
- **US1 (Phase 3)**: after Foundational. Needs nothing of features 004, 007, 009, 010.
- **US2 (Phase 4)**: after US1 (to see the result); T019 needs feature 004, T017 needs feature 007.
- **US3 (Phase 5)**: after US1.
- **US4 (Phase 6)** and **US5 (Phase 7)**: after Foundational; they need attempts (feature 007 or the builder of T003) and are independent of US1 to US3. T035 inserts a result row directly; it does not need feature 008 or 009.
- **Polish (Phase 8)**: after the stories.

Features 009 and 010 can start as soon as feature 006 has delivered `NotificationsService.notify`; they do not wait for this feature. Their notifications become visible when T014 and T022 are done.

### Within Each User Story

Tests first (they fail), then service, then controller, then hooks and page, then the Playwright journey.

### Parallel Opportunities

- T002 and T003 touch different files; T004 and T005 are backend and client.
- T006 and T007 are two test files; T011 to T013 are three client files.
- T016, T017, T018 are cases of one file written by one person; T019 (module `materials`) is the only implementation task outside `notifications`.
- US4 and US5 share `progress.service.ts`: one developer does both, or they agree the order T037 then T043.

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

If the sprint falls behind, the Product Owner drops from the end: US5 first, then US4, then US3. US1 and US2 together are the "Should" story.

---

## Acceptance scenarios and their tests

| Story | Scenario | Test |
|---|---|---|
| US1 | 1 list newest first | `notifications.api-spec.ts` "list"; `notifications.service.spec.ts` |
| US1 | 2 unread count shown | `notifications.api-spec.ts` "unread-count"; `notifications.spec.ts` |
| US1 | 3 count follows within 60 seconds | `notifications.spec.ts` "clock advanced"; quickstart A8 (T050) |
| US1 | 4 mark as read persists | `notifications.api-spec.ts` "read"; `notifications.spec.ts` |
| US1 | 5 read state per user | `notifications.api-spec.ts` "same event, other user"; `notifications.spec.ts` |
| US1 | 6 another user's notification | `notifications.api-spec.ts` "403" |
| US1 | 7 mark twice | `notifications.api-spec.ts` "read again" |
| US1 | 8 unread only | `notifications.api-spec.ts` "unread=true"; `notifications.spec.ts` |
| US1 | 9 no notifications | `notifications.api-spec.ts` "lecturer, Admin"; quickstart A11 |
| US1 | 10 select opens the class page | `notifications.spec.ts` "opens target"; quickstart A9 |
| US2 | 1 material published | `notification-events.api-spec.ts` "publish"; `notifications.spec.ts` |
| US2 | 2 version switched | `notification-events.api-spec.ts` "switch" |
| US2 | 3 not active, not notified | `notification-events.api-spec.ts` "suspended"; `notifications.service.spec.ts` "classRecipients" |
| US2 | 4 later release or hidden | `notification-events.api-spec.ts` "future release", "hide, show" |
| US2 | 5 submission received | `notification-events.api-spec.ts` "submit", "auto-submit", "submit twice" (events of feature 007) |
| US2 | 6 refused change | `notification-events.api-spec.ts` "refused"; `notifications.service.spec.ts` "rollback" |
| US2 | 7 a sentence per kind | T022 check; `notification-events.api-spec.ts` "enrollment changed"; quickstart B2–B4; kinds of 009 and 010 in their own journeys |
| US3 | 1 post and notify | `announcements.api-spec.ts` "post"; `announcements.spec.ts` |
| US3 | 2 student reads | `announcements.api-spec.ts` "GET as student"; `announcements.spec.ts` |
| US3 | 3 not a member | `announcements.api-spec.ts` "GET 403"; `announcements.spec.ts` "S3" |
| US3 | 4 suspended student | `announcements.api-spec.ts` "suspended" |
| US3 | 5 invalid title or text | `announcements.api-spec.ts` "400" |
| US3 | 6 who may post | `announcements.api-spec.ts` "post 403" |
| US3 | 7 closed class | `announcements.api-spec.ts` "closed"; quickstart C7 |
| US3 | 8 enrolled later | `announcements.api-spec.ts` "enrolled later" |
| US4 | 1 card with numbers and list | `progress.api-spec.ts` "progress" |
| US4 | 2 Submitted | `progress.api-spec.ts` "states" |
| US4 | 3 Missing | `progress.api-spec.ts` "states"; `progress.service.spec.ts` "at close_at"; `progress.spec.ts` |
| US4 | 4 Upcoming, In progress, order | `progress.api-spec.ts` "states", "order"; `progress.spec.ts` |
| US4 | 5 score only when published | `progress.api-spec.ts` "score" (T035) |
| US4 | 6 draft and cancelled not listed | `progress.api-spec.ts` "absent" |
| US4 | 7 own data only | `progress.api-spec.ts` "other student's result" |
| US4 | 8 not a student | `progress.api-spec.ts` "403" |
| US5 | 1 counts | `participation.api-spec.ts` "counts"; `progress.service.spec.ts` "sum"; `progress.spec.ts` |
| US5 | 2 not-submitted list | `participation.api-spec.ts` "not-submitted"; `progress.spec.ts` |
| US5 | 3 not active not counted | `participation.api-spec.ts` "suspended" |
| US5 | 4 who may see | `participation.api-spec.ts` "403" |
| US5 | 5 no mark | `participation.api-spec.ts` "no marks" |

## Notes

- T019 adds one call in two operations of module `materials` and nothing else there (Constitution V); the owner of that module reviews. T020 exists only for the case that feature 007 deviates from its plan.
- `NotificationsService.notify` is not changed by this feature. A change to its signature would touch features 006, 009 and 010.
- No test waits 60 real seconds: the Playwright clock is advanced.
