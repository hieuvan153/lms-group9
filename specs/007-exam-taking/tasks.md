---

description: "Task list for feature 007 Exam taking"
---

# Tasks: Exam taking

**Input**: Design documents from `/specs/007-exam-taking/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.md, quickstart.md

**Depends on**: 001 (skeleton, `PrismaService.transaction`, `DbClock`, `ruleIdOf`, `rule-messages.ts`, envelope, `env.ts`, factories), 002 (`SessionGuard`, `RolesGuard`, `@Roles`, `@CurrentUser`, `loginAs`, `AppLayout`, client `http`), 003 (classes, enrollments, the roster status change used in the quickstart), 005 (`BankPolicy.hasGrantInCourse`, the question factories), 006 (published assessments and their items, `NotificationsService.notify`, the factories `makeAssessment`, `addAssessmentItem`, `publishAssessment`). Feature 008 depends on finalized attempts (T036, T037); it is not called from here.

**Tests**: required (Constitution VI). In every story the tests are written first and must fail before the implementation. The tests named "at the same moment" send their requests with `Promise.all` and repeat the case 20 times.

**Organization**: one phase per user story of spec.md: US1 start or resume (US-4.2, with the first version of the list), US2 answers saved with confirmation (US-4.3), US3 submit and automatic submission (US-4.4), US4 rules and dates (US-4.1).

## Format: `- [ ] T000 [P] [US0] Description with file path → verify: how`

- **[P]**: can run in parallel with its neighbours
- Every task is half a day or less for one person
- API tests sign in with `loginAs`, and change only classes, students, assessments and attempts they create with `backend/test/helpers/factories.ts`. Time-dependent tests use an assessment that closes a few seconds after the start; nothing mocks the database clock

## Suggested split

| Person | Tasks |
|---|---|
| Backend developer | T001–T007, T013–T016, T024–T025, T035–T038, T043, T048–T049, T052 |
| Frontend developer | T008, T017–T020, T026–T030, T039–T041, T044–T045 |
| Tester | T009–T012, T021–T023, T031–T034, T042, T046–T047, T050–T051, T053 |

This feature should have the most experienced backend developer and a second reviewer for every pull request that touches `attempt-statements.ts`. The tester writes the API tests of each story from contracts/api.md before the backend task starts, and the Playwright journeys from quickstart.md.

---

## Phase 1: Setup (Shared Infrastructure)

- [ ] T001 Wire `backend/src/attempts/attempts.module.ts`: import `AuthModule`, `PolicyModule`, `NotificationsModule`; declare `AttemptsController`, `AttemptsService`, `AutoSubmitJob` as empty classes; add `AUTO_SUBMIT_INTERVAL_MS` (integer ≥ 0, default 30000) to `backend/src/config/env.ts` and `.env.example`, and set it to `0` in the environment of the Jest runs (`backend/test/helpers/global-setup.ts`) → verify: the application starts; `npm test -- env` passes; the tests of features 001 to 006 still pass
- [ ] T002 [P] Add the ten messages of plan.md "Database rules and API errors" to `backend/src/prisma/rule-messages.ts` → verify: `rule-messages.spec.ts` checks that each listed rule id has a message
- [ ] T003 [P] Add to `backend/test/helpers/factories.ts`: `makePublishedAssessment(classId, { openInSeconds?, closeInSeconds?, durationMinutes?, maxAttempts?, kind? })` (bank, one approved version of each question type, three items, published; times set relative to the database clock), `makeAttempt(enrollmentId, assessmentId)` (statement S1 by direct SQL, returns the row), `makeResponse(attemptId, itemId, answer, revision)` → verify: a throwaway test starts an attempt on a factory assessment and reads `deadline_at - started_at`; `npm run typecheck`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: the four statements and the views that every story uses

- [ ] T004 Write the failing test `backend/src/attempts/attempt-statements.spec.ts` against the real database: **S1** numbers attempts 1, 2, … and returns `started_at` and `deadline_at` set by the database (`deadline_at - started_at` = duration, or shorter when the assessment closes earlier; a `started_at` passed by the caller is ignored); **S2** stores a first save (one row), a higher revision (one row), an equal and a lower revision (no row, stored answer unchanged), an "unanswered" save with a higher revision (both columns NULL), and sets `saved_at` itself; **S3** returns the row once and nothing the second time, sets `finalized_at`, gives `submitted` before and `auto_submitted` after the deadline (assessment closing in 2 seconds); **S4** returns only attempts whose deadline has passed, leaves attempts in progress alone, and skips a row locked by another open transaction → verify: `npm test -- attempt-statements` fails because the module is missing
- [ ] T005 Implement `backend/src/attempts/attempt-statements.ts`: `insertAttempt(db, enrollmentId, assessmentId)`, `upsertResponse(db, attemptId, itemId, answer, revision)`, `finalizeAttempt(db, attemptId)`, `finalizeOverdue(db, limit)` with exactly the SQL of plan.md S1 to S4 (`$queryRaw`, parameters bound, enum cast `::attempt_status`), each returning typed rows → verify: T004 passes
- [ ] T006 Write the failing test `backend/src/attempts/attempt-views.spec.ts`: `buildAttemptView` returns attempt, `serverNow`, assessment, items in `position` order with options (`id`, `position`, `content`) and the saved responses; the serialized view contains none of `isCorrect`, `is_correct`, `acceptedAnswers`, `answer_text`, `feedback`, `caseSensitive`, `normalizeWhitespace`; `buildConfirmation` returns `answeredCount` (responses with an option or a text) and `itemCount` and no items; `toStudentAssessment` computes `attemptsAllowed`, `attemptsUsed`, `attemptsLeft` and `state` for upcoming, open and closed → verify: fails
- [ ] T007 Implement `backend/src/attempts/attempt-views.ts` (`buildAttemptView`, `buildConfirmation`, `toStudentAssessment`; selects name their columns explicitly so that no key column can be returned by accident; `serverNow` from `DbClock`) → verify: T006 passes
- [ ] T008 [P] Add the types of contracts/api.md (StudentAssessment, AttemptView, AttemptConfirmation, SaveResult) to `frontend/src/features/attempts/api.ts`; add the menu entry "Assessments" (Student view → `/my-assessments`) to `frontend/src/app/AppLayout.tsx`; register `/my-assessments` and `/attempts/:attemptId` with placeholder pages in `frontend/src/features/attempts/routes.tsx` → verify: `npm run typecheck`; the entry shows only in the Student view

**Checkpoint**: statements and views are tested; stories can start

---

## Phase 3: User Story 1 - Start or resume an attempt (Priority: P1) MVP

**Goal**: US-4.2, F4.2, BR5, BR6, BR23

**Independent Test**: quickstart.md part A and part E steps 1 to 7

### Tests for User Story 1

> Write these tests first; they must fail before the implementation.

- [ ] T009 [P] [US1] Write `backend/test/attempts/attempt-start.api-spec.ts`: start on an open published assessment → 201, `resumed: false`, attempt 1, items without key fields, `deadlineAt − startedAt` = duration; assessment closing in less than its duration → deadline = closing time; second call → 200, `resumed: true`, same id and deadline, still one attempt; not yet open and already closed → 409 `attempts_window`; all attempts used, with one `submitted`, one `auto_submitted` and one `cancelled` attempt made by SQL → 409 `attempts_limit`; enrollment suspended, withdrawn, completed without an attempt in progress → 409 `attempts_active_enrollment`; enrollment suspended **with** an attempt in progress → 200 `resumed: true`; cancelled assessment → 409 `attempts_published_assessment`; closed class → 409 `attempts_class_active`; draft, pending, approved assessment, assessment of a class without enrollment, made-up id → 403 with identical bodies; caller with a bank grant in the course → 409 `attempt_conflict_of_interest`; lecturer and Admin → 403; `GET /api/attempts/:id` by the owner (view), by another student (403), for a made-up id (403), for a finalized attempt (confirmation without items) → verify: fails (404 on the routes)
- [ ] T010 [P] [US1] Write `backend/test/attempts/attempt-start-concurrency.api-spec.ts`: two start requests of one student at the same moment → both answer 200 or 201 with the same attempt id and exactly one `attempts` row; with one attempt left, two starts at the same moment after the previous attempt was finalized → one attempt, never two; a start at the same moment as the suspension of the enrollment (direct SQL in a second connection) → either the attempt exists and was started before the suspension committed, or 409 `attempts_active_enrollment` → verify: fails
- [ ] T011 [P] [US1] Write the first part of `backend/test/attempts/my-assessments.api-spec.ts`: a student lists the published assessments of the classes with an active enrollment (title, class, times); drafts, pending, approved and cancelled assessments and assessments of other classes are absent; `inProgressAttempt` is filled after a start → verify: fails
- [ ] T012 [P] [US1] Write `e2e/tests/attempt-start.spec.ts` from quickstart.md part A steps 1 to 6 and 9 to 12 → verify: fails

### Backend for User Story 1

- [ ] T013 [US1] Implement `AttemptsService.startOrResume` in `backend/src/attempts/attempts.service.ts` exactly as plan D3 steps 1 to 5 (visibility rule, resume without further checks, BR17 check, `insertAttempt` outside any transaction, `ruleIdOf` for `uq_attempts_one_active` / `uq_attempts_no` → return the attempt in progress or 409 `attempt_start_conflict`; no other pre-check) → verify: unit test `attempts.service.spec.ts` "start", "resume", "unique violation → resume" passes
- [ ] T014 [US1] Implement the private `findOwnAttempt(attemptId, student)` (join `attempts` and `enrollments` on `student_id`; returns id, status, `deadline_at` and the database time of the statement; not found → `notAllowed()`; the enrollment status is not checked) and `AttemptsService.get` (view when `in_progress`, confirmation otherwise) → verify: unit tests "own", "foreign", "finalized" pass
- [ ] T015 [US1] Implement `AttemptsService.listMyAssessments(student, query)` with `list-my-assessments.dto.ts` (`classId` optional, page): published assessments of classes with an active enrollment of the caller, plus assessments with an attempt in progress of the caller; counts of attempts and of `extra_attempt` exceptions per assessment in one query each; mapped with `toStudentAssessment`; ordered by `open_at` → verify: unit test "list" passes
- [ ] T016 [US1] Add `POST /api/assessments/:assessmentId/attempts` (201 or 200 by `resumed`), `GET /api/attempts/:attemptId`, `GET /api/me/assessments` to `backend/src/attempts/attempts.controller.ts` with `@Roles('STUDENT')` → verify: T009, T010, T011 pass

### Frontend for User Story 1

- [ ] T017 [P] [US1] Add the hooks `useMyAssessments(filter)`, `useStartAttempt()`, `useAttempt(attemptId)` (no automatic refetch except on window focus) to `frontend/src/features/attempts/api.ts` → verify: `npm run typecheck`
- [ ] T018 [US1] Build the first version of `frontend/src/features/attempts/MyAssessmentsPage.tsx`: table with title, class, opens, closes, and the action "Start" or "Resume"; "Start" calls the start endpoint and navigates to `/attempts/<id>`; a 409 shows the message of the answer next to the row; empty state "No assessment is available yet." → verify: quickstart.md part A steps 1, 5, 6, 10; part E steps 1, 2
- [ ] T019 [US1] Build `frontend/src/features/attempts/AttemptPage.tsx` and `QuestionView.tsx`: load the attempt by id; render each item by type (radio group for single choice and true/false, one text field of at most 1,000 characters for fill in the blank) with the saved answers; inputs not yet wired to saving; a finalized attempt shows a placeholder for the confirmation; 403 shows "Not allowed" → verify: quickstart.md part A steps 3, 4, 9
- [ ] T020 [US1] Build `frontend/src/features/attempts/useCountdown.ts` (plan D9 "Time left": server time plus monotonic time elapsed since its arrival; never `Date.now()`) and the sticky header of `AttemptPage.tsx` with the time left as `mm:ss` / `h:mm:ss` → verify: quickstart.md part A steps 4 and 7 (clock change has no effect); T012 passes

**Checkpoint**: a student can start an attempt and come back to it

---

## Phase 4: User Story 2 - Answer with saving confirmed by the server (Priority: P2)

**Goal**: US-4.3, F4.3, BR7, NFR2, NFR8

**Independent Test**: quickstart.md part B

### Tests for User Story 2

- [ ] T021 [P] [US2] Write `backend/test/attempts/response-save.api-spec.ts`: first save → 200 `applied: true`, `revision`, `savedAt` close to the database time; option answer and text answer; the saved answer is in the next `GET`; higher revision replaces; equal revision with the same answer → `applied: false`, same revision; lower revision → `applied: false` and the stored (newer) answer is returned; "unanswered" save → both null after reload, and an older save sent afterwards does not bring the answer back; `revision` 0, negative, missing; both answers set; text of 1,001 characters → 400; option of another question → 409 `responses_option_in_version`; text for a choice question → 409 `responses_text_for_fill_blank`; option for a fill-in question → 409 `responses_option_in_version`; item of another assessment → 409 `responses_item_in_assessment`; other student, lecturer, Admin → 403; save after the deadline (assessment closing in 3 seconds, wait) → 409 `responses_attempt_open` and no row changed, although the attempt is still `in_progress`; save into a submitted attempt → 409 `responses_attempt_open`; a save still succeeds after the enrollment was suspended → verify: fails
- [ ] T022 [P] [US2] Write `backend/test/attempts/response-save-concurrency.api-spec.ts`, each case at the same moment and repeated 20 times: revisions 1 to 5 of one answer sent in random order → the stored revision is 5 with its answer; the same save sent twice → stored once, one of the answers has `applied: false`; a save and a submission → either the save answers 200 and its answer is in `responses` with `saved_at <= finalized_at`, or it answers 409 `responses_attempt_open` and the row is unchanged; never `saved_at > finalized_at` → verify: fails
- [ ] T023 [P] [US2] Write `e2e/tests/exam-autosave.spec.ts`: quickstart.md part B steps 1 to 9; with `page.route` on the save request: a delayed answer keeps "Saving…" and shows "Saved" only after it arrives; an aborted request shows "Not saved" and a later retry shows "Saved"; two quick changes whose first answer arrives after the second end with the second value stored (checked with a reload); `context.setOffline(true)` then `false` → "Not saved" then "Saved" without a click → verify: fails

### Backend for User Story 2

- [ ] T024 [US2] Write `backend/src/attempts/dto/save-response.dto.ts` (`revision` integer 1 to 2,147,483,647; `selectedOptionId` UUID or null; `textAnswer` string of at most 1,000 characters or null; not both set) and implement `AttemptsService.saveResponse` as plan D4 steps 1 to 4 (`findOwnAttempt`; `upsertResponse` outside any transaction; one row → `applied: true`; no row → read the stored row → `applied: false`; `deadlineAt` and `serverNow` in the result; rule errors left to the error filter) → verify: unit tests "applied", "ignored", "attempt closed" pass
- [ ] T025 [US2] Add `PUT /api/attempts/:attemptId/responses/:itemId` to `attempts.controller.ts` → verify: T021 and T022 pass

### Frontend for User Story 2

- [ ] T026 [US2] Write `frontend/src/features/attempts/autosave.ts`: class `SaveQueue` with `change(itemId, value)`, `onResult`, `statusOf(itemId)`, `overallStatus()`, `stop()`, exactly the rules of plan D9 "Saving" and the table "How the client must read the answers of a save" in contracts/api.md; the transport is a function passed to the constructor; no React, no DOM, no timers other than injected ones → verify: `npm run typecheck`; a code review walks through the seven rows of the contract table against the code
- [ ] T027 [US2] Write `frontend/src/features/attempts/useAutosave.ts` and wire `QuestionView.tsx`: choice questions call `change` on every change; the text field calls it 800 ms after the last key and on blur; the hook `useSaveResponse()` in `api.ts` sends the `PUT` with a 10-second time-out → verify: quickstart.md part B steps 1 to 3
- [ ] T028 [P] [US2] Build `frontend/src/features/attempts/SaveStatus.tsx`: in the sticky header "Saving…", "Saved hh:mm:ss" or "Not saved" with "Retrying…" or the reason; a small state per question; the texts come only from `SaveQueue` → verify: quickstart.md part B steps 1, 4, 6
- [ ] T029 [US2] Add the failure handling to `SaveQueue` and `useAutosave.ts`: retry after 1, 2, 4, 8 seconds and then every 15 seconds; retry at once on the browser event `online`; 409 `responses_attempt_open` stops all retries and reloads the attempt; other 4xx show the message without retry → verify: quickstart.md part B steps 4 to 6; part D step 3
- [ ] T030 [US2] Add to `AttemptPage.tsx`: the `beforeunload` confirmation while any question is `saving` or `not_saved`; on window focus fetch the attempt again and take over `deadlineAt`, `status`, and the server's answer for every question that is `saved` locally with a lower revision → verify: quickstart.md part B steps 5, 8, 9; T023 passes

**Checkpoint**: answers are saved with a truthful status

---

## Phase 5: User Story 3 - Submit, and be submitted automatically at the deadline (Priority: P3)

**Goal**: US-4.4, F4.4, BR7, NFR3, NFR4

**Independent Test**: quickstart.md parts C and D

### Tests for User Story 3

- [ ] T031 [P] [US3] Write `backend/test/attempts/attempt-submit.api-spec.ts`: submit → 200 confirmation `submitted`, `finalizedAt` close to the database time, `answeredCount` and `itemCount`; second submit → same `finalizedAt`; one `notification_events` row `submission_confirmed` (`entity_type` `attempt`, `payload` with `title`, `classId`, `assessmentId`, `submittedAt`, `automatic: false`, `actor_id` = the student) and one `notifications` row for the student, also after three submits; `GET` afterwards → confirmation without items; submit after the deadline but before the job (assessment closing in 3 seconds) → `auto_submitted`; other student, lecturer, Admin → 403; a finalized attempt is not offered for resume and a new start creates attempt 2 → verify: fails
- [ ] T032 [P] [US3] Write `backend/test/attempts/auto-submit.api-spec.ts`: `finalizeOverdueAttempts()` finalizes an attempt whose deadline has passed as `auto_submitted` with its saved answers untouched and returns the count; leaves an attempt before its deadline alone; a second call changes nothing; writes one notification per attempt (`automatic: true`, `actor_id` NULL); an attempt whose enrollment was suspended is finalized too and produces the audit row `attempt.finalized_enrollment_inactive` and one notification for the responsible lecturer (`payload.change` `enrollment_changed_during_attempt`), while an attempt with an active enrollment produces neither; with five overdue attempts and a batch limit of 2 (parameter) all five are finalized; `AutoSubmitJob` with an interval of 1,000 ms finalizes an overdue attempt without a direct call, does not start a second run while one is running, and keeps running after one run threw → verify: fails
- [ ] T033 [P] [US3] Write `backend/test/attempts/finalize-concurrency.api-spec.ts`, at the same moment and repeated 20 times on an overdue attempt and on an attempt before its deadline: two submissions and one `finalizeOverdueAttempts()` → all submissions answer 200 with the same `finalizedAt` and the same status; exactly one notification `submission_confirmed`; the `attempts` row has one `finalized_at` → verify: fails
- [ ] T034 [P] [US3] Write `e2e/tests/exam-submit.spec.ts`: quickstart.md part C steps 1 to 3 and 7; an assessment with a duration of 1 minute: the page shows "Time is up…" and then the confirmation "Submitted automatically" (part D step 1); an attempt left with the page closed is `auto_submitted` when the list is opened two minutes later (part D step 2, with the real job) → verify: fails

### Backend for User Story 3

- [ ] T035 [US3] Implement the private `afterFinalize(tx, rows, actorId)` in `attempts.service.ts` (plan D6): per row the `submission_confirmed` notification for the student through `NotificationsService.notify` with the payload `{ title, classId, assessmentId, submittedAt, automatic }` and `actorId` = the student or null for the job; when the enrollment status is not `active`, the audit row and the notification to the current responsible lecturer → verify: unit tests "notification once", "enrollment inactive", "no responsible lecturer → audit only" pass
- [ ] T036 [US3] Implement `AttemptsService.submit` (plan D5: `findOwnAttempt`; one `prisma.transaction` with `finalizeAttempt` and, when a row came back, `afterFinalize`; then the confirmation from the current row) and add `POST /api/attempts/:attemptId/submit` to `attempts.controller.ts` → verify: T031 passes
- [ ] T037 [US3] Implement `AttemptsService.finalizeOverdueAttempts(limit = 200)` (plan D6: repeat { transaction: `finalizeOverdue`, `afterFinalize` } until fewer rows than the limit; return the total) → verify: the service cases of T032 pass
- [ ] T038 [US3] Implement `AutoSubmitJob` in `backend/src/attempts/auto-submit.job.ts`: `onModuleInit` starts when `AUTO_SUBMIT_INTERVAL_MS` > 0 (one `tick()` at once, then `setInterval`); `tick()` returns when a run is in progress, calls `finalizeOverdueAttempts()`, logs a count above zero, catches and logs errors; `onModuleDestroy` clears the timer → verify: the job cases of T032 pass; T033 passes

### Frontend for User Story 3

- [ ] T039 [US3] Build `frontend/src/features/attempts/SubmitDialog.tsx` and the hook `useSubmitAttempt()`: number of unanswered questions; list of questions that are not saved with the sentence of plan D9; on confirm wait up to 5 seconds for saves in flight, then call submit; button disabled while the request runs → verify: quickstart.md part C steps 1, 2
- [ ] T040 [US3] Build `frontend/src/features/attempts/AttemptConfirmation.tsx` (state text "Submitted", "Submitted automatically" or "Cancelled", time, "n of m answered", link back to "Assessments") and show it in `AttemptPage.tsx` for every attempt that is not in progress → verify: quickstart.md part C steps 2, 3
- [ ] T041 [US3] Add the end of time to `AttemptPage.tsx`: at zero disable the inputs, show "Time is up. Your saved answers are being submitted.", call submit, retry every 5 seconds on failure, then show the confirmation → verify: quickstart.md part D steps 1 and 3; T034 passes

**Checkpoint**: attempts end exactly once, by the student or by the system; feature 008 has attempts to grade

---

## Phase 6: User Story 4 - See my assessments and their rules (Priority: P4)

**Goal**: US-4.1, F4.1

**Independent Test**: quickstart.md part A steps 1, 2, 5 and part C step 7

### Tests for User Story 4

- [ ] T042 [P] [US4] Complete `backend/test/attempts/my-assessments.api-spec.ts`: every field of StudentAssessment; `state` upcoming, open, closed by the database time; `attemptsUsed` counts submitted, automatically submitted, cancelled and running attempts; `attemptsAllowed` includes an `extra_attempt` exception inserted by SQL; `lastAttempt`; a student whose enrollment was suspended sees only the assessment with an attempt in progress; filter `classId`; pagination; `GET /api/me/assessments/:assessmentId` for a listed assessment and 403 for a draft, a foreign and a made-up id; lecturer and Admin → 403 → verify: fails for the new cases

### Backend for User Story 4

- [ ] T043 [US4] Implement `AttemptsService.getMyAssessment` and add `GET /api/me/assessments/:assessmentId` to `attempts.controller.ts`; close the gaps that T042 shows in `listMyAssessments` → verify: T042 passes

### Frontend for User Story 4

- [ ] T044 [US4] Complete `MyAssessmentsPage.tsx`: columns kind, duration, attempts allowed / used / left, score rule; state label Upcoming, Open, Closed; last attempt with its state; class filter; "Start" only when open and attempts are left; "Resume" whenever an attempt is in progress → verify: quickstart.md part A steps 1 and 5; part C step 7
- [ ] T045 [US4] Build `frontend/src/features/attempts/AssessmentRulesDialog.tsx`: instructions, duration, closing time, attempts left, score rule and the sentence "The time starts when you press Start and does not stop."; "Start" inside the dialog → verify: quickstart.md part A steps 2, 3
- [ ] T046 [P] [US4] Write `e2e/tests/my-assessments.spec.ts`: quickstart.md part A steps 1, 2, 5, 10 and part E steps 1, 2 → verify: passes

---

## Phase 7: Polish & Cross-Cutting Concerns

- [ ] T047 [P] Write `backend/test/attempts/attempt-roles.api-spec.ts`: every endpoint of contracts/api.md called by the student of the attempt, another student of the class, a student of another class, a lecturer of the class, an Admin, and without a session; expected status per cell; every 200 body of this feature is searched for the keys `isCorrect`, `acceptedAnswers`, `feedback`, `caseSensitive`, `normalizeWhitespace` and must contain none → verify: passes; adding `is_correct` to a select in `attempt-views.ts` makes it fail
- [ ] T048 [P] Write `backend/test/attempts/attempt-durability.api-spec.ts` (NFR2): save answers through one application instance, close it, create a second instance with `createTestApp()`, and read the attempt: every confirmed answer and the unchanged deadline are there → verify: passes
- [ ] T049 [P] Write `backend/scripts/load-fixture.ts` and the npm script `load:fixture`: class `LOAD-A` in course `SE101` with a responsible lecturer, 30 students `load01@lms.test` to `load30@lms.test` with the local password `SEED_PASSWORD` (needs `ALLOW_TEST_ACCOUNTS=true`), a bank with 20 approved single-choice questions and the published assessment "Load quiz" (30 minutes, open for one day); the script is safe to run twice → verify: `npm run load:fixture` exits 0 twice; `load01@lms.test` can sign in and sees "Load quiz"
- [ ] T050 Write `e2e/load/exam-autosave.js` (k6): 30 virtual users; each signs in with the local login, reads the CSRF token from `GET /api/auth/me`, starts "Load quiz", saves a random answer every 5 to 10 seconds for 5 minutes with growing revisions, then submits; thresholds: failed requests 0, 95th percentile of the save request below 1,000 ms → verify: `k6 run load/exam-autosave.js` on the demo laptop passes both thresholds; the result is copied into the Sprint 2 test report
- [ ] T051 Run quickstart.md parts A to G on a fresh seed in Chrome, Edge and Firefox (parts D and F once) → verify: every expected result is met, including the delay under 60 seconds of part D step 2; findings filed as cards
- [ ] T052 [P] Check coverage of `backend/src/attempts/attempts.service.ts`, `attempt-statements.ts`, `attempt-views.ts` and `auto-submit.job.ts` → verify: `npm test -- --coverage` shows at least 80% of statements for each file
- [ ] T053 [P] Update the documents: the names and deviations of plan D1 and D8 in the note under Sequence 5 of `docs/design/sequence-diagram.md` (grading not called by `AttemptsService`; `AutoSubmitJob`; 409 with rule ids; `get`), and the answer to the clarification in spec.md when the Product Owner gives it → verify: reviewed by one other member

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 → stories in the order US1, US2, US3. T005 (the statements) blocks T013, T024, T036, T037; T007 (the views) blocks T013 to T016.
- US2 needs an attempt (US1, or `makeAttempt` in tests). US3 needs US1; its concurrency test with saves (T022) needs US2. US4 completes the list of US1 and can be done at any time after T016.
- The first version of the list (T015, T018) is part of US1 because it is the only entry to an assessment.
- Within a story: tests, then service, then controller, then client.

### Parallel opportunities

- The tester writes T009 to T012, T021 to T023 and T031 to T034 from the contract while the backend developer works on Phase 2.
- After T016 the frontend developer has every read endpoint needed for T018 to T020; T026 (`SaveQueue`) needs only the contract and can start on the first day.
- A second backend developer can take US4 (T043) and the polish tasks T048, T049 while the first builds US2 and US3.

## Implementation Strategy

1. Setup, Foundational and US1: a student starts and resumes (demo: quickstart part A).
2. US2: saving with the three states (part B). Do not start US3 before T022 passes 20 times in a row.
3. US3: submit and automatic submission (parts C and D). After T038, run the load test once (T049, T050) to learn early whether NFR1 holds.
4. US4 completes the list; if the sprint is short it is the story to cut (the first version of the list stays).

## Acceptance scenarios and their tests

| Story | Scenario | Test |
|---|---|---|
| US1 | 1 start | `attempt-start.api-spec.ts` "start"; `attempt-statements.spec.ts` S1; `attempt-start.spec.ts` |
| US1 | 2 deadline = closing time | `attempt-start.api-spec.ts` "closes earlier"; `attempt-statements.spec.ts` S1 |
| US1 | 3 not open | `attempt-start.api-spec.ts` "attempts_window" |
| US1 | 4 no attempts left | `attempt-start.api-spec.ts` "attempts_limit" |
| US1 | 5 enrollment not active | `attempt-start.api-spec.ts` "attempts_active_enrollment" |
| US1 | 6 start again resumes | `attempt-start.api-spec.ts` "resumed"; `attempt-start.spec.ts` |
| US1 | 7 two starts at once | `attempt-start-concurrency.api-spec.ts` "two starts" |
| US1 | 8 reload, other device | `attempt-start.api-spec.ts` "get"; `attempt-start.spec.ts` step 4; `attempt-durability.api-spec.ts` |
| US1 | 9 enrollment changes during the attempt | `attempt-start.api-spec.ts` "suspended with attempt"; `response-save.api-spec.ts` "after suspension"; `auto-submit.api-spec.ts` "enrollment inactive" |
| US1 | 10 cancelled, closed class | `attempt-start.api-spec.ts` "attempts_published_assessment", "attempts_class_active" |
| US1 | 11 not visible | `attempt-start.api-spec.ts` "403 identical"; `attempt-roles.api-spec.ts` |
| US1 | 12 bank permission | `attempt-start.api-spec.ts` "attempt_conflict_of_interest" |
| US1 | 13 lecturer, Admin | `attempt-start.api-spec.ts` "403"; `attempt-roles.api-spec.ts` |
| US1 | 14 device clock | `attempt-statements.spec.ts` S1 (server-set times); quickstart.md part A step 7 (T051) |
| US2 | 1 Saving then Saved | `response-save.api-spec.ts` "applied"; `exam-autosave.spec.ts` "delayed answer" |
| US2 | 2 reload | `response-save.api-spec.ts` "next GET"; `exam-autosave.spec.ts` |
| US2 | 3 connection lost | `exam-autosave.spec.ts` "offline", "aborted request" |
| US2 | 4 after the deadline or submission | `response-save.api-spec.ts` "responses_attempt_open" (both cases) |
| US2 | 5 older change arrives later | `attempt-statements.spec.ts` S2; `response-save-concurrency.api-spec.ts` "random order"; `exam-autosave.spec.ts` "reordered" |
| US2 | 6 same save twice | `response-save.api-spec.ts` "equal revision"; `response-save-concurrency.api-spec.ts` "twice" |
| US2 | 7 remove an answer | `response-save.api-spec.ts` "unanswered" |
| US2 | 8 wrong option, item, type | `response-save.api-spec.ts` rule ids |
| US2 | 9 other users | `response-save.api-spec.ts` "403"; `attempt-roles.api-spec.ts` |
| US2 | 10 two tabs | `response-save.api-spec.ts` "lower revision returns stored"; `exam-autosave.spec.ts` steps 8, 9 |
| US2 | 11 status visible, leaving | `exam-autosave.spec.ts` step 5; quickstart.md part G (T051) |
| US2 | 12 server restart | `attempt-durability.api-spec.ts`; quickstart.md part F (T051) |
| US3 | 1 submit | `attempt-submit.api-spec.ts` "submit"; `exam-submit.spec.ts` |
| US3 | 2 submit twice | `attempt-submit.api-spec.ts` "second submit", "one notification" |
| US3 | 3 time ends with the page open | `attempt-submit.api-spec.ts` "after the deadline"; `exam-submit.spec.ts` "Time is up" |
| US3 | 4 browser closed | `auto-submit.api-spec.ts` "overdue", "job"; `exam-submit.spec.ts` "page closed" |
| US3 | 5 submit and timer at once | `finalize-concurrency.api-spec.ts` |
| US3 | 6 save during submission | `response-save-concurrency.api-spec.ts` "save and submission" |
| US3 | 7 not-saved answers in the dialog | `exam-submit.spec.ts` "dialog" |
| US3 | 8 after finalization | `attempt-submit.api-spec.ts` "confirmation without items"; `attempt-roles.api-spec.ts` |
| US3 | 9 other users | `attempt-submit.api-spec.ts` "403" |
| US3 | 10 enrollment inactive at the deadline | `auto-submit.api-spec.ts` "enrollment inactive" |
| US3 | 11 server stopped over a deadline | `auto-submit.api-spec.ts` "job runs at start"; `response-save.api-spec.ts` "after the deadline, still in_progress" |
| US4 | 1 list with rules | `my-assessments.api-spec.ts` "fields"; `my-assessments.spec.ts` |
| US4 | 2 states and actions | `my-assessments.api-spec.ts` "state"; `my-assessments.spec.ts` |
| US4 | 3 unpublished not listed | `my-assessments.api-spec.ts` "absent" |
| US4 | 4 other classes | `my-assessments.api-spec.ts` "absent", "403" |
| US4 | 5 attempts used and left | `my-assessments.api-spec.ts` "counts" |
| US4 | 6 empty state | `my-assessments.spec.ts` step 10 |
| US4 | 7 inactive enrollment with attempt | `my-assessments.api-spec.ts` "suspended" |
| – | SC-001 load | `e2e/load/exam-autosave.js` (T050) |
| – | SC-008 no key, no foreign access | `attempt-roles.api-spec.ts`; `attempt-views.spec.ts` |
