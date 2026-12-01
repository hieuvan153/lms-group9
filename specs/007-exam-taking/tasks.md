---

description: "Task list for feature 007 Exam taking"
---

# Tasks: Exam taking

**Input**: Design documents from `/specs/007-exam-taking/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.md, quickstart.md

**Depends on**: 001 (skeleton, `PrismaService.transaction`, `DbClock`, `ruleIdOf`, `rule-messages.ts`, envelope, `env.ts`, factories, and the client unit tests: Vitest with React Testing Library, run by `npm test` in `frontend/`), 002 (`SessionGuard`, `RolesGuard`, `@Roles`, `@CurrentUser`, `loginAs`, `AppLayout`, client `http`), 003 (classes, enrollments, the roster status change used in the quickstart), 005 (`BankPolicy.hasGrantInCourse`, the question factories), 006 (published assessments and their items, `NotificationsService.notify`, the factories `createAssessment`, `addAssessmentItem`, `publishAssessment`). Names and paths of the Sprint 1 code are in `specs/README.md`, "As built after Sprint 1". The journey tasks also depend on the Playwright project, which is not built yet: 001 T004 and T056, 002 T016 (`e2e/helpers/sign-in.ts`), 003 T006 (`e2e/helpers/seed.ts`). Feature 008 depends on finalized attempts (T036, T037); it is not called from here.

**Tests**: required (Constitution VI). In every story the tests are written first and must fail before the implementation. The tests named "at the same moment" send their requests with `Promise.all` and repeat the case 20 times.

**Organization**: one phase per user story of spec.md: US1 start or resume (US-4.2, with the first version of the list), US2 answers saved with confirmation (US-4.3), US3 submit and automatic submission (US-4.4), US4 rules and dates (US-4.1). The decisions of 14 Nov 2026 are placed in the story they belong to: the shuffled order in Phase 2 and US1, the cancelled assessment in US3, the client unit tests (Vitest) at the head of the frontend tasks of each story. Multiple-answers questions (AC-007-US2-14) are Phase 8, after the polish phase, because they cannot start before the schema change request SCR-1 of `specs/005-question-bank/plan.md` is merged; those tasks are marked `(blocked by SCR-1)` and nothing in Phases 1 to 7 depends on them.

## Format: `- [ ] T000 [P] [US0] Description with file path → verify: how`

- **[P]**: can run in parallel with its neighbours
- Every task is half a day or less for one person
- Start condition (decided 22 Nov 2026, `Questions_Human.md` F10): no code task of this feature starts before SRS version 2 is accepted and gives the use cases of this feature their numbers (plan task 2.3). **Met on 24 Nov 2026**: SRS version 2 is accepted, the use case numbers are in the header of spec.md, and the specification and the plan are approved; the code tasks start. The schema change SCR-1 (plan task 2.5), the screen design (plan task 2.4) and the test cases (plan task 2.6) are not code of the feature and do not wait
- API tests sign in with `loginAs`, and change only classes, students, assessments and attempts they create with `backend/test/helpers/factories.ts`. Time-dependent tests use an assessment that closes a few seconds after the start; nothing mocks the database clock. A user made by `createUser` can sign in only when it is created with a `passwordHash`
- The title of every new test starts with the id of the criterion it proves (`specs/README.md`, "Traceability"), for example `it('AC-007-US1-01 …', …)`. The ids of a test file are the rows of the table "Acceptance scenarios and their tests" at the end of this file that name the file; a test that proves several criteria carries each id. A test file that is renamed or merged is corrected in that table in the same pull request
- With a coding assistant: load the skill `karpathy-guidelines` for code tasks and use `evon:ui-ux` for the screens (`docs/process/working-with-specs.md`, section 3)

## Suggested split

| Person | Tasks |
|---|---|
| Backend developer | T001–T007, T054–T055, T013–T016, T024–T025, T035–T038, T059, T061–T062, T043, T048–T049, T052; after SCR-1: T066–T067 |
| Frontend developer | T008, T057, T017–T020, T058, T026–T030, T063, T039–T041, T064, T044–T045; after SCR-1: T068 |
| Tester | T009–T012, T056, T021–T023, T031–T034, T060, T042, T046–T047, T050–T051, T053; after SCR-1: T065, T069 |

This feature should have the most experienced backend developer and a second reviewer for every pull request that touches `attempt-statements.ts`. The tester writes the API tests of each story from contracts/api.md before the backend task starts, and the Playwright journeys from quickstart.md.

---

## Phase 1: Setup (Shared Infrastructure)

- [x] T001 Wire `backend/src/attempts/attempts.module.ts`: import `AuthModule`, `PolicyModule`, `NotificationsModule`; declare `AttemptsController`, `AttemptsService`, `AutoSubmitJob` as empty classes; add `AUTO_SUBMIT_INTERVAL_MS` (integer ≥ 0, default 30000) to `backend/src/config/env.ts`, `.env.example` and the `environment` list of the service `api` in `docker-compose.yml`, and set it to `0` in the environment of the Jest runs (`backend/test/helpers/global-setup.ts`) → verify: the application starts; with `AUTO_SUBMIT_INTERVAL_MS=0` in `.env`, `docker compose up -d api` starts the API without the job; `npm test -- env` passes; the tests of features 001 to 006 still pass
- [x] T002 [P] Add the ten messages of plan.md "Database rules and API errors" to `backend/src/prisma/rule-messages.ts` → verify: `rule-messages.spec.ts` checks that each listed rule id has a message
- [x] T003 [P] Add to `backend/test/helpers/factories.ts`, in the form of the existing factories (`db` first, then one options object; the arguments shown here are the fields of that object): `createPublishedAssessment(classId, { openInSeconds?, closeInSeconds?, durationMinutes?, maxAttempts?, kind?, purpose?, singleChoiceItems? })` (bank, one approved version of each question type, three items, published; times set relative to the database clock; `singleChoiceItems: n` builds n single-choice questions with four options each instead, for the tests of the order), `createAttempt(enrollmentId, assessmentId)` (statement S1 by direct SQL, returns the row), `createResponse(attemptId, itemId, answer, revision)` → verify: a throwaway test starts an attempt on a factory assessment and reads `deadline_at - started_at`; `npm run typecheck`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: the four statements, the order of an attempt and the views that every story uses

- [x] T004 Write the failing test `backend/src/attempts/attempt-statements.spec.ts` against the real database: **S1** numbers attempts 1, 2, … and returns `started_at` and `deadline_at` set by the database (`deadline_at - started_at` = duration, or shorter when the assessment closes earlier; a `started_at` passed by the caller is ignored); **S2** stores a first save (one row), a higher revision (one row), an equal and a lower revision (no row, stored answer unchanged), an "unanswered" save with a higher revision (both columns NULL), and sets `saved_at` itself; **S3** returns the row once and nothing the second time, sets `finalized_at`, gives `submitted` before and `auto_submitted` after the deadline (assessment closing in 2 seconds); **S4** returns only attempts whose deadline has passed, leaves attempts in progress alone, leaves an overdue attempt alone when its assessment was set to `cancelled` by SQL, and skips a row locked by another open transaction → verify: `npm test -- attempt-statements` fails because the module is missing
- [x] T005 Implement `backend/src/attempts/attempt-statements.ts`: `insertAttempt(db, enrollmentId, assessmentId)`, `upsertResponse(db, attemptId, itemId, answer, revision)`, `finalizeAttempt(db, attemptId)`, `finalizeOverdue(db, limit)` with exactly the SQL of plan.md S1 to S4 (`$queryRaw`, parameters bound, enum cast `::attempt_status`), each returning typed rows → verify: T004 passes
- [x] T054 [P] Write the failing test `backend/src/attempts/attempt-order.spec.ts` (no database; plan D10): `orderKey('a', 'b')` equals the SHA-256 hex digest of `'a:b'`; `orderItems(attemptId, items)` returns the same items sorted ascending by `orderKey(attemptId, itemId)`, gives the same result when called twice and when the input array is reversed; with one fixed list of eight item ids and five fixed attempt ids written in the test, at least two of the five orders differ; `orderOptions` returns the options of a `true_false` question by `position` whatever the input order, sorts the options of every other type (`single_choice` in the test) by `orderKey(attemptId, itemId, optionId)`, and returns `[]` for an empty list (`fill_blank`) → verify: `npm test -- attempt-order` fails because the module is missing
- [x] T055 Implement `backend/src/attempts/attempt-order.ts` (`orderKey`, `orderItems`, `orderOptions` exactly as plan D10, with `createHash` of `node:crypto`; pure functions that return new arrays) → verify: T054 passes
- [x] T006 Write the failing test `backend/src/attempts/attempt-views.spec.ts`: `buildAttemptView` returns attempt, `serverNow`, assessment, the items in the order of `orderItems`, each with its options (`id`, `content`) in the order of `orderOptions`, and the saved responses; the same attempt built twice gives the same order; the serialized view contains none of `isCorrect`, `is_correct`, `acceptedAnswers`, `answer_text`, `feedback`, `caseSensitive`, `normalizeWhitespace`, and no key named `position`; `buildConfirmation` returns `answeredCount` (responses with an option or a text), `itemCount`, `assessment.status` and no items; `toStudentAssessment` computes `attemptsAllowed`, `attemptsUsed`, `attemptsLeft` and `state` for upcoming, open and closed → verify: fails
- [x] T007 Implement `backend/src/attempts/attempt-views.ts` (`buildAttemptView` with `orderItems` and `orderOptions` of T055, `buildConfirmation`, `toStudentAssessment`; selects name their columns explicitly so that no key column can be returned by accident; `position` is read only for true/false options and never returned; `serverNow` from `DbClock`) → verify: T006 passes
- [x] T008 [P] Add the types of contracts/api.md (StudentAssessment, AttemptView, AttemptConfirmation, SaveResult) to `frontend/src/features/attempts/api.ts`; add the `NavLink` "Assessments" (block of lecturers and students, Student view only → `/my-assessments`) with its breadcrumb text to `frontend/src/app/AppLayout.tsx`; create `frontend/src/features/attempts/routes.tsx` with `/my-assessments` and `/attempts/:attemptId` and placeholder pages, and add its routes to `frontend/src/app/router.tsx` → verify: `npm run typecheck`; the entry shows only in the Student view

**Checkpoint**: statements and views are tested; stories can start

---

## Phase 3: User Story 1 - Start or resume an attempt (Priority: P1) MVP

**Goal**: US-4.2, F4.2, BR5, BR6, BR23

**Independent Test**: quickstart.md part A, part E steps 1 to 7 and part I

### Tests for User Story 1

> Write these tests first; they must fail before the implementation.

- [x] T009 [P] [US1] Write `backend/test/attempts/attempt-start.api-spec.ts`: start on an open published assessment → 201, `resumed: false`, attempt 1, items without key fields, `deadlineAt − startedAt` = duration; assessment closing in less than its duration → deadline = closing time; second call → 200, `resumed: true`, same id and deadline, still one attempt; not yet open and already closed → 409 `attempts_window`; all attempts used, with one `submitted`, one `auto_submitted` and one `cancelled` attempt made by SQL → 409 `attempts_limit`; enrollment suspended, withdrawn, completed without an attempt in progress → 409 `attempts_active_enrollment`; enrollment suspended **with** an attempt in progress → 200 `resumed: true`; cancelled assessment that had been published → 409 `attempts_published_assessment`, and the same answer (not `resumed: true`) when the student has an attempt in progress on it; a draft and an approved exam cancelled without ever being published → 403 with the same body as a draft; a student with a time extension granted before the start (exception row inserted by SQL) → the `deadlineAt` of the 201 answer includes the extension; closed class → 409 `attempts_class_active`; draft, pending, approved assessment, assessment of a class without enrollment, made-up id → 403 with identical bodies; caller with a bank grant in the course → 409 `attempt_conflict_of_interest`; lecturer and Admin → 403; `GET /api/attempts/:id` by the owner (view), by another student (403), for a made-up id (403), for a finalized attempt (confirmation without items) → verify: fails (404 on the routes)
- [x] T010 [P] [US1] Write `backend/test/attempts/attempt-start-concurrency.api-spec.ts`: two start requests of one student at the same moment → both answer 200 or 201 with the same attempt id and exactly one `attempts` row; with one attempt left, two starts at the same moment after the previous attempt was finalized → one attempt, never two; on an assessment with `maxAttempts: 1`, a second start sent after the first has answered and a pair of starts at the same moment (repeated 20 times) → every answer is 200 or 201 with the same attempt id, never 409 `attempts_limit` while that attempt is in progress; a start at the same moment as the suspension of the enrollment (direct SQL in a second connection) → either the attempt exists and was started before the suspension committed, or 409 `attempts_active_enrollment` → verify: fails
- [x] T011 [P] [US1] Write the first part of `backend/test/attempts/my-assessments.api-spec.ts`: a student lists the published assessments of the classes with an active enrollment (title, class, times); drafts, pending, approved and cancelled assessments and assessments of other classes are absent; `inProgressAttempt` is filled after a start → verify: fails
- [ ] T012 [P] [US1] Write `e2e/tests/attempt-start.spec.ts` from quickstart.md part A steps 1 to 6 and 9 to 12 (of steps 1, 2 and 5 only what the first list of T018 shows: the row and the action "Start", then "Resume"; the counts, the score rule and the rules dialog are built in story 4 and checked by T046); at step 4 the test reads the texts of the questions and of the options of Q1 before and after the reload and expects the same sequence → verify: fails
- [x] T056 [P] [US1] Write `backend/test/attempts/attempt-order.api-spec.ts` on a factory assessment with `singleChoiceItems: 8`: the `items` of the start answer hold the eight item ids, in the order the test recomputes with `createHash('sha256')` over `"<attempt id>:<item id>"`; the `options` of each item are in the order recomputed over `"<attempt id>:<item id>:<option id>"`; two `GET /api/attempts/:id` return the same order; the attempt of a second student holds the same ids in the order recomputed for its own attempt id; on the default factory assessment the true/false item lists its options in `position` order; no item or option of any answer has a key `position`; an option saved by its id is returned as `selectedOptionId` unchanged → verify: fails

### Backend for User Story 1

- [x] T013 [US1] Implement `AttemptsService.startOrResume` in `backend/src/attempts/attempts.service.ts` exactly as plan D3 steps 1 to 5 (visibility rule, resume without further checks when the assessment is `published`, no resume when it is `cancelled`, BR17 check, `insertAttempt` outside any transaction, `ruleIdOf` for `uq_attempts_one_active` / `uq_attempts_no` → return the attempt in progress or 409 `attempt_start_conflict`; no other pre-check) → verify: unit test `attempts.service.spec.ts` "start", "resume", "unique violation → resume" passes
- [x] T014 [US1] Implement the private `findOwnAttempt(attemptId, student)` (join `attempts`, `enrollments` on `student_id` and `assessments`; returns id, status, `deadline_at`, the status of the assessment and the database time of the statement; not found → `notAllowed()`; the enrollment status is not checked; what follows from a cancelled assessment is T062) and `AttemptsService.get` (view when `in_progress`, confirmation otherwise) → verify: unit tests "own", "foreign", "finalized" pass
- [x] T015 [US1] Implement `AttemptsService.listMyAssessments(student, query)` with `list-my-assessments.dto.ts` (`classId` optional, page): published assessments of classes with an active enrollment of the caller, plus published assessments with an attempt in progress of the caller (a cancelled assessment is never listed); counts of attempts and of `extra_attempt` exceptions per assessment in one query each; mapped with `toStudentAssessment`; ordered by `open_at` → verify: unit test "list" passes
- [x] T016 [US1] Add `POST /api/assessments/:assessmentId/attempts` (201 or 200 by `resumed`), `GET /api/attempts/:attemptId`, `GET /api/me/assessments` to `backend/src/attempts/attempts.controller.ts` with `@Roles('STUDENT')` → verify: T009, T010, T011 pass

### Frontend for User Story 1

- [x] T057 [P] [US1] Write the failing client unit tests (Vitest, React Testing Library) `frontend/src/features/attempts/useCountdown.test.ts` (with a fake `performance.now()`: time left = `deadlineAt` − (`serverNow` + monotonic time since its arrival); changing `Date.now()` has no effect; a new `serverNow` and `deadlineAt` are taken over; never below zero) and `frontend/src/features/attempts/AttemptPage.test.tsx` (with the data hook mocked: an attempt in progress renders the questions and options in the order of the arrays received, numbered 1 to n; a finalized attempt renders the confirmation and no question; a 403 renders "Not allowed") → verify: `npm test` in `frontend` fails for these files only
- [x] T017 [P] [US1] Add the hooks `useMyAssessments(filter)`, `useStartAttempt()`, `useAttempt(attemptId)` (no automatic refetch except on window focus) to `frontend/src/features/attempts/api.ts` → verify: `npm run typecheck`
- [x] T018 [US1] Build the first version of `frontend/src/features/attempts/MyAssessmentsPage.tsx`: table with title, class, opens, closes, and the action "Start" or "Resume"; "Start" calls the start endpoint and navigates to `/attempts/<id>`; a 409 shows the message of the answer next to the row; empty state "No assessment is available yet." → verify: quickstart.md part A steps 1, 5, 6, 10; part E steps 1, 2
- [x] T019 [US1] Build `frontend/src/features/attempts/AttemptPage.tsx` and `QuestionView.tsx`: load the attempt by id; render the items and their options in the order received, without sorting, numbered 1 to n by their place in the array; render each item by type (radio group for single choice and true/false, one text field of at most 1,000 characters for fill in the blank) with the saved answers; inputs not yet wired to saving; a finalized attempt shows a placeholder for the confirmation; 403 shows "Not allowed" → verify: quickstart.md part A steps 3, 4, 9; the `AttemptPage` cases of T057 pass
- [x] T020 [US1] Build `frontend/src/features/attempts/useCountdown.ts` (plan D9 "Time left": server time plus monotonic time elapsed since its arrival; never `Date.now()`) and the sticky header of `AttemptPage.tsx` with the time left as `mm:ss` / `h:mm:ss` → verify: the `useCountdown` cases of T057 pass; quickstart.md part A steps 4 and 7 (clock change has no effect); T012 passes

**Checkpoint**: a student can start an attempt and come back to it

---

## Phase 4: User Story 2 - Answer with saving confirmed by the server (Priority: P2)

**Goal**: US-4.3, F4.3, BR7, NFR2, NFR8

**Independent Test**: quickstart.md part B

### Tests for User Story 2

- [x] T021 [P] [US2] Write `backend/test/attempts/response-save.api-spec.ts`: first save → 200 `applied: true`, `revision`, `savedAt` within 5 seconds of the database time; option answer and text answer; the saved answer is in the next `GET`; higher revision replaces; equal revision with the same answer → `applied: false`, same revision; lower revision → `applied: false` and the stored (newer) answer is returned; "unanswered" save → both null after reload, and an older save sent afterwards does not bring the answer back; `revision` 0, negative, missing; both answers set; text of 1,001 characters → 400; option of another question → 409 `responses_option_in_version`; text for a choice question → 409 `responses_text_for_fill_blank`; option for a fill-in question → 409 `responses_option_in_version`; item of another assessment → 409 `responses_item_in_assessment`; other student, lecturer, Admin → 403; save after the deadline (assessment closing in 3 seconds, wait) → 409 `responses_attempt_open` and no row changed, although the attempt is still `in_progress`; save into a submitted attempt → 409 `responses_attempt_open`; a save still succeeds after the enrollment was suspended → verify: fails
- [x] T022 [P] [US2] Write `backend/test/attempts/response-save-concurrency.api-spec.ts`, each case at the same moment and repeated 20 times: revisions 1 to 5 of one answer sent in random order → the stored revision is 5 with its answer; the same save sent twice → stored once, one of the answers has `applied: false`; a save and a submission → either the save answers 200 and its answer is in `responses` with `saved_at <= finalized_at`, or it answers 409 `responses_attempt_open` and the row is unchanged; never `saved_at > finalized_at` (this third case calls `POST /api/attempts/:attemptId/submit`, which is T036: it stays failing until then) → verify: fails
- [ ] T023 [P] [US2] Write `e2e/tests/exam-autosave.spec.ts`: quickstart.md part B steps 1 to 9; with `page.route` on the save request: a delayed answer keeps "Saving…" and shows "Saved" only after it arrives; an aborted request shows "Not saved" and a later retry shows "Saved"; two quick changes whose first answer arrives after the second end with the second value stored (checked with a reload); `context.setOffline(true)` then `false` → "Not saved" then "Saved" without a click → verify: fails

### Backend for User Story 2

- [x] T024 [US2] Write `backend/src/attempts/dto/save-response.dto.ts` (`revision` integer 1 to 2,147,483,647; `selectedOptionId` UUID or null; `textAnswer` string of at most 1,000 characters or null; not both set) and implement `AttemptsService.saveResponse` as plan D4 steps 1 to 4 (`findOwnAttempt`; `upsertResponse` outside any transaction; one row → `applied: true`; no row → read the stored row → `applied: false`; `deadlineAt` and `serverNow` in the result; rule errors left to the error filter) → verify: unit tests "applied", "ignored", "attempt closed" pass
- [x] T025 [US2] Add `PUT /api/attempts/:attemptId/responses/:itemId` to `attempts.controller.ts` → verify: T021 and T022 pass

### Frontend for User Story 2

- [x] T058 [P] [US2] Write the failing client unit tests `frontend/src/features/attempts/autosave.test.ts` (class `SaveQueue` with a fake transport and fake timers, no DOM): one test per row of the table "How the client must read the answers of a save" in contracts/api.md (stored; the same save had arrived; another answer on the server → sent again with the returned revision + 1; 409 `responses_attempt_open` and 409 `attempt_assessment_cancelled` → `not_saved`, no further request, the reload callback is called once; no answer, 5xx, 429 → `not_saved`, then retries with the same revision after 1, 2, 4, 8 and every 15 seconds and at once on `online`; other 4xx → `not_saved`, no retry); two quick changes send the newest value with the newest revision after the first answer; `overallStatus()` is `not_saved` before `saving` before `saved`; and `frontend/src/features/attempts/SaveStatus.test.tsx` (the three texts, "Saved" with the time only for the state `saved`) → verify: `npm test` in `frontend` fails for these files only
- [x] T026 [US2] Write `frontend/src/features/attempts/autosave.ts`: class `SaveQueue` with `change(itemId, value)`, `onResult`, `statusOf(itemId)`, `overallStatus()`, `stop()`, exactly the rules of plan D9 "Saving" and the table "How the client must read the answers of a save" in contracts/api.md; the transport is a function passed to the constructor; no React, no DOM, no timers other than injected ones → verify: `npm run typecheck`; the cases of `autosave.test.ts` (T058) that do not concern failures pass
- [x] T027 [US2] Write `frontend/src/features/attempts/useAutosave.ts` and wire `QuestionView.tsx`: choice questions call `change` on every change; the text field calls it 800 ms after the last key and on blur; the hook `useSaveResponse()` in `api.ts` sends the `PUT` with a 10-second time-out → verify: quickstart.md part B steps 1 to 3
- [x] T028 [P] [US2] Build `frontend/src/features/attempts/SaveStatus.tsx`: in the sticky header "Saving…", "Saved hh:mm:ss" or "Not saved" with "Retrying…" or the reason; a small state per question; the texts come only from `SaveQueue` → verify: `SaveStatus.test.tsx` (T058) passes; quickstart.md part B steps 1, 4, 6
- [x] T029 [US2] Add the failure handling to `SaveQueue` and `useAutosave.ts`: retry after 1, 2, 4, 8 seconds and then every 15 seconds; retry at once on the browser event `online`; 409 `responses_attempt_open` and 409 `attempt_assessment_cancelled` stop all retries and reload the attempt; other 4xx show the message without retry → verify: all cases of `autosave.test.ts` (T058) pass; quickstart.md part B steps 4 to 6; part D step 3
- [x] T030 [US2] Add to `AttemptPage.tsx`: the `beforeunload` confirmation while any question is `saving` or `not_saved`; on window focus fetch the attempt again and take over `deadlineAt`, `status`, and the server's answer for every question that is `saved` locally with a lower revision → verify: quickstart.md part B steps 5, 8, 9; T023 passes

**Checkpoint**: answers are saved with a truthful status

---

## Phase 5: User Story 3 - Submit, and be submitted automatically at the deadline (Priority: P3)

**Goal**: US-4.4, F4.4, BR7, NFR3, NFR4

**Independent Test**: quickstart.md parts C, D and J

### Tests for User Story 3

- [x] T031 [P] [US3] Write `backend/test/attempts/attempt-submit.api-spec.ts`: submit → 200 confirmation `submitted`, `finalizedAt` within 5 seconds of the database time, `answeredCount` and `itemCount`; second submit → same `finalizedAt`; one `notification_events` row `submission_confirmed` (`entity_type` `attempt`, `payload` with `title`, `classId`, `assessmentId`, `submittedAt`, `automatic: false`, `actor_id` = the student) and one `notifications` row for the student, also after three submits; `GET` afterwards → confirmation without items; submit after the deadline but before the job (assessment closing in 3 seconds) → `auto_submitted`; other student, lecturer, Admin → 403; a finalized attempt is not offered for resume and a new start creates attempt 2 → verify: fails
- [x] T032 [P] [US3] Write `backend/test/attempts/auto-submit.api-spec.ts`: `finalizeOverdueAttempts()` finalizes an attempt whose deadline has passed as `auto_submitted` with its saved answers untouched and returns the count; leaves an attempt before its deadline alone; a second call changes nothing; writes one notification per attempt (`automatic: true`, `actor_id` NULL); an attempt whose enrollment was suspended is finalized too and produces the audit row `attempt.finalized_enrollment_inactive` and one notification for the responsible lecturer (`payload.change` `enrollment_changed_during_attempt`), while an attempt with an active enrollment produces neither; with five overdue attempts and a batch limit of 2 (parameter) all five are finalized; `AutoSubmitJob` with an interval of 1,000 ms finalizes an overdue attempt without a direct call, does not start a second run while one is running, and keeps running after one run threw → verify: fails
- [x] T033 [P] [US3] Write `backend/test/attempts/finalize-concurrency.api-spec.ts`, at the same moment and repeated 20 times on an overdue attempt and on an attempt before its deadline: two submissions and one `finalizeOverdueAttempts()` → all submissions answer 200 with the same `finalizedAt` and the same status; exactly one notification `submission_confirmed`; the `attempts` row has one `finalized_at`. And for the cancelled assessment (plan D7), on an attempt in progress with the `UPDATE assessments SET status = 'cancelled'` sent at the same moment: a save answers 200 or 409 `attempt_assessment_cancelled`; a submission answers 200 with `submitted` or `cancelled`; after `cancelAttemptsOfCancelledAssessments()` the attempt has exactly one final status and one `finalized_at`, and at most one `submission_confirmed` notification, none when the status is `cancelled` → verify: fails
- [ ] T034 [P] [US3] Write `e2e/tests/exam-submit.spec.ts`: quickstart.md part C steps 1 to 3 and 7 (of step 7 only the action "Start"; the counts and the last attempt are checked by T046); an assessment with a duration of 1 minute: the page shows "Time is up…" and then the confirmation "Submitted automatically" (part D step 1); an attempt left with the page closed is `auto_submitted` when the list is opened two minutes later (part D step 2, with the real job) → verify: fails
- [x] T059 [P] [US3] Add the failing cases for **S5** to `backend/src/attempts/attempt-statements.spec.ts` (plan D11; the assessment is set to `cancelled` by SQL): with one attempt id, S5 sets that attempt in progress to `cancelled`, sets `finalized_at`, returns its id, and leaves a second attempt in progress of the same assessment alone; with NULL it cancels every attempt in progress of every cancelled assessment; it changes nothing for an attempt of a published assessment, for a `submitted` and for an `auto_submitted` attempt of the cancelled assessment; a second call returns no row; the `responses` rows of the cancelled attempt are still there and a further S2 is refused with `responses_attempt_open` → verify: `npm test -- attempt-statements` fails for the new cases
- [x] T060 [P] [US3] Write `backend/test/attempts/assessment-cancelled.api-spec.ts` (decision C9; the assessment is cancelled by `UPDATE assessments SET status = 'cancelled'`, the cancel endpoint being feature 006). With an attempt in progress and one saved answer: a save → 409 `attempt_assessment_cancelled` and the `responses` row is unchanged; `GET /api/attempts/:id` → AttemptConfirmation with `attempt.status` `cancelled`, `assessment.status` `cancelled`, no items, and the row in `attempts` is `cancelled` with `finalized_at` set; `POST …/submit` → 200 with the same confirmation, the status stays `cancelled`; a new start → 409 `attempts_published_assessment`; the assessment is absent from `GET /api/me/assessments` and `GET /api/me/assessments/:id` answers 403. With two further attempts in progress and no request of their students: `cancelAttemptsOfCancelledAssessments()` returns 2, both are `cancelled`, their responses are kept; a second call returns 0. In all cases: no `notification_events` row `submission_confirmed` and no `audit_logs` row for these attempts, also when the enrollment of one of them was suspended. An attempt `submitted` before the cancellation keeps its status and `finalized_at`. An overdue attempt of the cancelled assessment is `cancelled`, not `auto_submitted`, after `finalizeOverdueAttempts()` followed by `cancelAttemptsOfCancelledAssessments()`, and after one `AutoSubmitJob.tick()`. The cancelled attempt keeps its `attempt_no` (it counts as used) → verify: fails

### Backend for User Story 3

- [x] T035 [US3] Implement the private `afterFinalize(tx, rows, actorId)` in `attempts.service.ts` (plan D6): per row the `submission_confirmed` notification for the student through `NotificationsService.notify` with the payload `{ title, classId, assessmentId, submittedAt, automatic }` and `actorId` = the student or null for the job; when the enrollment status is not `active`, the audit row and the notification to the current responsible lecturer → verify: unit tests "notification once", "enrollment inactive", "no responsible lecturer → audit only" pass
- [x] T036 [US3] Implement `AttemptsService.submit` (plan D5: `findOwnAttempt`; one `prisma.transaction` with `finalizeAttempt` and, when a row came back, `afterFinalize`; then the confirmation from the current row) and add `POST /api/attempts/:attemptId/submit` to `attempts.controller.ts` → verify: T031 passes
- [x] T037 [US3] Implement `AttemptsService.finalizeOverdueAttempts(limit = 200)` (plan D6: repeat { transaction: `finalizeOverdue`, `afterFinalize` } until fewer rows than the limit; return the total) → verify: the service cases of T032 pass
- [x] T061 [US3] Implement `cancelForCancelledAssessment(db, attemptId | null)` in `backend/src/attempts/attempt-statements.ts` with exactly the SQL of plan.md S5, and `AttemptsService.cancelAttemptsOfCancelledAssessments()` in `attempts.service.ts` (runs it with null as a single statement, returns the number of rows; no notification, no audit row) → verify: T059 passes; the service cases of T060 ("returns 2", "second call returns 0", "no notification, no audit row") pass.
- [x] T038 [US3] Implement `AutoSubmitJob` in `backend/src/attempts/auto-submit.job.ts`: `onModuleInit` starts when `AUTO_SUBMIT_INTERVAL_MS` > 0 (one `tick()` at once, then `setInterval`); `tick()` returns when a run is in progress, calls `cancelAttemptsOfCancelledAssessments()` (T061) and then `finalizeOverdueAttempts()`, each in its own `try`/`catch`, logs a count above zero, logs errors; `onModuleDestroy` clears the timer → verify: the job cases of T032 and T060 pass; T033 passes
- [x] T062 [US3] Add the cancelled assessment to the request path in `attempts.service.ts` (plan D11): in `findOwnAttempt`, when the attempt is `in_progress` and the assessment is `cancelled`, run `cancelForCancelledAssessment(db, attemptId)` and read the attempt again; in `saveResponse`, when the assessment is `cancelled`, answer 409 `attempt_assessment_cancelled` ("This assessment was cancelled.") before S2; `get` and `submit` need no further change (they answer with the confirmation of the cancelled attempt; `afterFinalize` is not called) → verify: unit tests "cancelled assessment: get", "save", "submit" pass; T060 passes

### Frontend for User Story 3

- [x] T063 [P] [US3] Write the failing client unit tests `frontend/src/features/attempts/SubmitDialog.test.tsx` (the number of unanswered questions; the list of questions that are not saved with the sentence of plan D9, and no such list when all are saved; the button is disabled while the request runs) and `frontend/src/features/attempts/AttemptConfirmation.test.tsx` (the state texts "Submitted", "Submitted automatically", "Cancelled"; "n of m answered"; the sentence "This assessment was cancelled." only when `assessment.status` is `cancelled`) → verify: `npm test` in `frontend` fails for these files only
- [x] T039 [US3] Build `frontend/src/features/attempts/SubmitDialog.tsx` and the hook `useSubmitAttempt()`: number of unanswered questions; list of questions that are not saved with the sentence of plan D9; on confirm wait up to 5 seconds for saves in flight, then call submit; button disabled while the request runs → verify: `SubmitDialog.test.tsx` (T063) passes; quickstart.md part C steps 1, 2
- [x] T040 [US3] Build `frontend/src/features/attempts/AttemptConfirmation.tsx` (state text "Submitted", "Submitted automatically" or "Cancelled", time, "n of m answered", the sentence "This assessment was cancelled." when `assessment.status` is `cancelled`, link back to "Assessments") and show it in `AttemptPage.tsx` for every attempt that is not in progress → verify: `AttemptConfirmation.test.tsx` (T063) passes; quickstart.md part C steps 2, 3 and part J steps 3, 4
- [x] T041 [US3] Add the end of time to `AttemptPage.tsx`: at zero disable the inputs, show "Time is up. Your saved answers are being submitted.", call submit, retry every 5 seconds on failure, then show the confirmation → verify: quickstart.md part D steps 1 and 3; T034 passes

**Checkpoint**: attempts end exactly once, by the student or by the system; feature 008 has attempts to grade

---

## Phase 6: User Story 4 - See my assessments and their rules (Priority: P4)

**Goal**: US-4.1, F4.1

**Independent Test**: quickstart.md part A steps 1, 2, 5 and part C step 7

### Tests for User Story 4

- [x] T042 [P] [US4] Complete `backend/test/attempts/my-assessments.api-spec.ts`: every field of StudentAssessment; `state` upcoming, open, closed by the database time; `attemptsUsed` counts submitted, automatically submitted, cancelled and running attempts; `attemptsAllowed` includes an `extra_attempt` exception inserted by SQL; decision C7: a factory exam (`kind` `assessed`, `purpose` `midterm`, `maxAttempts` 1) shows 1 allowed and, after one submitted attempt, 1 used and 0 left, and 2 allowed after an `extra_attempt` exception, while a practice assessment with `maxAttempts` 5 shows 5 allowed and `scorePolicy` `highest`; an attempt cancelled by SQL counts as used and `attemptsLeft` is never below 0; `lastAttempt`; a student whose enrollment was suspended sees only the assessment with an attempt in progress; filter `classId`; pagination; `GET /api/me/assessments/:assessmentId` for a listed assessment and 403 for a draft, a foreign and a made-up id; lecturer and Admin → 403 → verify: fails for the new cases

### Backend for User Story 4

- [x] T043 [US4] Implement `AttemptsService.getMyAssessment` and add `GET /api/me/assessments/:assessmentId` to `attempts.controller.ts`; close the gaps that T042 shows in `listMyAssessments` → verify: T042 passes

### Frontend for User Story 4

- [x] T064 [P] [US4] Write the failing client unit test `frontend/src/features/attempts/MyAssessmentsPage.test.tsx` (with the data hook mocked): the labels Upcoming, Open and Closed follow `state`; "Start" is shown only for an open assessment with `attemptsLeft` above 0; "Resume" is shown whenever `inProgressAttempt` is set, also for a closed assessment; attempts are shown as allowed / used / left and the score rule as "Highest score counts" or "Latest attempt counts"; a 409 of the start shows the message of the answer next to the row; an empty list shows "No assessment is available yet." → verify: `npm test` in `frontend` fails for the cases that T018 does not yet cover
- [x] T044 [US4] Complete `MyAssessmentsPage.tsx`: columns kind, duration, attempts allowed / used / left, score rule ("Highest score counts" or "Latest attempt counts"); state label Upcoming, Open, Closed; last attempt with its state; class filter; "Start" only when open and attempts are left; "Resume" whenever an attempt is in progress → verify: T064 passes; quickstart.md part A steps 1 and 5; part C step 7
- [x] T045 [US4] Build `frontend/src/features/attempts/AssessmentRulesDialog.tsx`: instructions, duration, closing time, attempts left, score rule and the sentence "The time starts when you press Start and does not stop."; "Start" inside the dialog; the journeys of T012, T023 and T034 confirm the dialog from this task on → verify: quickstart.md part A steps 2, 3; those three journeys still pass
- [ ] T046 [P] [US4] Write `e2e/tests/my-assessments.spec.ts`: quickstart.md part A steps 1, 2, 5, 10, part C step 7 (after a submission: 1 used / 2 left, last attempt "Submitted") and part E steps 1, 2 → verify: passes

---

## Phase 7: Polish & Cross-Cutting Concerns

- [x] T047 [P] Write `backend/test/attempts/attempt-roles.api-spec.ts`: every endpoint of contracts/api.md called by the student of the attempt, another student of the class, a student of another class, a lecturer of the class, an Admin, and without a session; expected status per cell; every 200 body of this feature is searched for the keys `isCorrect`, `acceptedAnswers`, `feedback`, `caseSensitive`, `normalizeWhitespace`, `position` and must contain none → verify: passes; adding `is_correct` to a select in `attempt-views.ts` makes it fail
- [x] T048 [P] Write `backend/test/attempts/attempt-durability.api-spec.ts` (NFR2): save answers through one application instance, close it, create a second instance with `createTestApp()`, and read the attempt: every confirmed answer and the unchanged deadline are there → verify: passes
- [x] T049 [P] Write `backend/scripts/load-fixture.ts` and the npm script `load:fixture`: class `LOAD-A` in course `SE101` with a responsible lecturer, 30 students `load01@lms.test` to `load30@lms.test` with the local password `SEED_PASSWORD` (needs `ALLOW_TEST_ACCOUNTS=true`), a bank with 20 approved single-choice questions and the published assessment "Load quiz" (30 minutes, open for one day); the script is safe to run twice → verify: `npm run load:fixture` exits 0 twice; `load01@lms.test` can sign in and sees "Load quiz"
- [x] T050 Write `e2e/load/exam-autosave.js` (k6): 30 virtual users; each signs in with the local login, reads the CSRF token from `GET /api/auth/me`, starts "Load quiz", saves a random answer every 5 to 10 seconds for 5 minutes with growing revisions, then submits; thresholds: failed requests 0, 95th percentile of the save request below 1,000 ms → verify: `k6 run load/exam-autosave.js` on the demo laptop passes both thresholds; the result is copied into the Sprint 2 test report
- [ ] T051 Run quickstart.md parts A to G, I and J on a fresh seed in Chrome, Edge and Firefox (parts D, F and J once; part J needs the cancel action of feature 006) → verify: every expected result is met, including the delay under 60 seconds of part D step 2 and of part J step 7; findings filed as cards
- [x] T052 [P] Check coverage of `backend/src/attempts/attempts.service.ts`, `attempt-statements.ts`, `attempt-order.ts`, `attempt-views.ts` and `auto-submit.job.ts` → verify: `npm test -- --coverage` shows at least 80% of statements for each file
- [ ] T053 [P] Update the documents: the names and deviations of plan D1 and D8 in the note under Sequence 5 of `docs/design/sequence-diagram.md` (grading not called by `AttemptsService`; `AutoSubmitJob`; 409 with rule ids; `get`), and the additions of 14 Nov 2026 (plan, open question 6: the `Scheduler` also calls `cancelAttemptsOfCancelledAssessments()`; an attempt in progress becomes cancelled when its assessment is cancelled; the order of questions and options is shuffled per attempt) → verify: reviewed by one other member

---

## Phase 8: Multiple-answers questions (User AC-007-US2-14) (after SCR-1, merged on 28 Nov 2026)

**Goal**: FR-043, decision C3 of 14 Nov 2026: a student answers a question of the type "multiple answers" by ticking any number of options (plan D12).

**Start condition**: SCR-1 of `specs/005-question-bank/plan.md` is merged into `database/`, `backend/prisma/schema.prisma` is introspected again (the enum value `multiple_choice` and the table `response_options` are in the Prisma client), and feature 005 can create and approve a multiple-answers version (its blocked tasks). The names below are those proposed in SCR-1; use the merged names if they differ. Since 24 Nov 2026 the change exists as a pull request with exactly the proposed names and rule ids, and its smoke test runs statement S6 against the new guard. **Met on 28 Nov 2026**: SCR-1 is merged into `main` (pull request #27), and the tasks of this phase that are ticked were built on it. Phases 1 to 7 are complete without this phase.

**Independent Test**: quickstart.md part K

- [x] T065 [P] [US2] Extend `backend/test/helpers/factories.ts`: `createPublishedAssessment(classId, { multipleChoiceItem: true })` adds one approved multiple-answers question with four options, two of them correct; `createResponse(attemptId, itemId, { selectedOptionIds }, revision)` writes the `responses` row and its `response_options` rows. Write `backend/test/attempts/response-save-multiple.api-spec.ts`: the view shows the item with `questionType` `multiple_choice`, its four options in the order recomputed as in T056, and no field that tells how many are correct; a save with two option ids → 200 `applied: true`, and the next `GET` returns both ids in `selectedOptionIds`; a save with a higher revision and one id replaces the set; `[]` with a higher revision → unanswered after a reload, and an older save sent afterwards → `applied: false` with the stored (empty) set; an equal revision → `applied: false`; an option of another question → 409 `response_options_option_in_version`, `selectedOptionIds` for a single-choice item → 409 `response_options_multiple_choice_only` and the stored answer of that item is unchanged, `selectedOptionId` for the multiple-answers item → 409 `responses_option_in_version` (ids as proposed in SCR-1; use the merged ids if they differ); `selectedOptionIds` together with `textAnswer`, six ids, a repeated id → 400; a save after the deadline and into a submitted attempt → 409 `responses_attempt_open` and the option rows are unchanged; `answeredCount` counts the item only when at least one option is ticked; at the same moment, repeated 20 times: revisions 1 to 5 with different sets in random order → the stored set is that of revision 5 → verify: fails
- [x] T066 [US2] Add the failing cases for **S6** to `backend/src/attempts/attempt-statements.spec.ts` (after an S2 with both answer columns NULL: S6 with two ids writes two rows; with one other id it leaves exactly that one; with an empty array it leaves none; calling it twice with the same set changes nothing) and implement `replaceResponseOptions(tx, attemptId, itemId, optionIds)` in `backend/src/attempts/attempt-statements.ts` with exactly the SQL of plan.md S6 → verify: `npm test -- attempt-statements` passes
- [x] T067 [US2] Add `selectedOptionIds` (array of at most 5 distinct UUIDs, or null; at most one of the three answer forms) to `backend/src/attempts/dto/save-response.dto.ts`; in `AttemptsService.saveResponse`, when the request carries `selectedOptionIds`, run S2 (both answer columns NULL) and, only when it returned a row, `replaceResponseOptions` in one `prisma.transaction` (plan D12), and return the stored set in the SaveResult; add `selectedOptionIds` to the responses of `buildAttemptView` and the counting rule to `buildConfirmation` in `attempt-views.ts` (`orderOptions` already shuffles every type other than true/false); add the messages of `response_options_attempt_open`, `response_options_multiple_choice_only` and `response_options_option_in_version` (plan.md, "Database rules and API errors") to `backend/src/prisma/rule-messages.ts` → verify: T065 passes; `npm test -- attempts` and `npm run test:api -- attempts` still pass for the three other types
- [x] T068 [US2] Client: add `selectedOptionIds` and `'multiple_choice'` to the types in `frontend/src/features/attempts/api.ts`; render check boxes for the type in `QuestionView.tsx` (each tick or untick calls `change(itemId, { selectedOptionIds })`); in `autosave.ts` compare two answers of this form as sets; count the item as answered in `SubmitDialog.tsx` when at least one option is ticked. First add the failing cases to `autosave.test.ts` (the same ids in another order are "the same save had arrived"; a different set on the server is sent again with the returned revision + 1) and a new `frontend/src/features/attempts/QuestionView.test.tsx` (check boxes for `multiple_choice`, radio buttons for `single_choice` and `true_false`, a text field for `fill_blank`; ticking two boxes calls `change` twice with the growing set) → verify: `npm test` in `frontend` passes; quickstart.md part K steps 1 to 4
- [ ] T069 [P] [US2] Add the case "multiple answers" to `e2e/tests/exam-autosave.spec.ts` (tick two options → "Saved"; reload → both ticked; untick both → "Saved"; reload → none ticked) and run quickstart.md part K on the changed database with features 005 and 008 deployed; update data-model.md section 7 and contracts/api.md of this folder if the merged names differ from the proposal of SCR-1 → verify: the journey passes; every expected result of part K is met; reviewed by one other member

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 → stories in the order US1, US2, US3. T005 (the statements) blocks T013, T024, T036, T037; T055 (the order) blocks T007; T007 (the views) blocks T013 to T016.
- US2 needs an attempt (US1, or `createAttempt` in tests). US3 needs US1. The first two cases of T022 need US2 only; its third case (a save and a submission at the same moment) is written with US2 and passes with T036. US4 completes the list of US1 and can be done at any time after T016.
- The first version of the list (T015, T018) is part of US1 because it is the only entry to an assessment.
- Within a story: tests, then service, then controller, then client; in the client, the unit-test task of the story (T057, T058, T063, T064) comes before the components it tests.
- Cancelled assessment (US3): T061 (statement S5 and the service method) before T038 (the job) and before T062 (the request path); T062 changes `findOwnAttempt` (T014) and `saveResponse` (T024).
- Task numbers from T054 on were added on 14 Nov 2026 and stand where they are done, not at the end; the order of the lines inside a phase is the order of work.
- Phase 8 (T065 to T069) starts only when SCR-1 is merged (it was, on 28 Nov 2026); it needs Phases 2 to 4 and changes nothing for the three existing question types.

### Parallel opportunities

- The tester writes T009 to T012, T056, T021 to T023, T031 to T034 and T060 from the contract while the backend developer works on Phase 2.
- After T016 the frontend developer has every read endpoint needed for T018 to T020; T058 and T026 (`SaveQueue` and its unit tests) need only the contract and can start on the first day.
- A second backend developer can take US4 (T043) and the polish tasks T048, T049 while the first builds US2 and US3.

## Implementation Strategy

1. Setup, Foundational and US1: a student starts and resumes (demo: quickstart part A).
2. US2: saving with the three states (part B). Do not start US3 before the first two cases of T022 pass 20 times in a row; the third case passes with T036.
3. US3: submit, automatic submission and the cancelled assessment (parts C, D and J). After T038, run the load test once (T049, T050) to learn early whether NFR1 holds.
4. US4 completes the list. US-4.1 is Must since 13 Nov 2026, so it is no longer the story to cut.
5. Phase 8, when SCR-1 is merged: one more answer form (a set of options), one more statement (S6) and check boxes; nothing of steps 1 to 4 changes.

## Acceptance scenarios and their tests

| Acceptance criterion | Scenario | Test |
|---|---|---|
| AC-007-US1-01 | start | `attempt-start.api-spec.ts` "start"; `attempt-statements.spec.ts` S1; `attempt-start.spec.ts` |
| AC-007-US1-02 | deadline = closing time | `attempt-start.api-spec.ts` "closes earlier"; `attempt-statements.spec.ts` S1 |
| AC-007-US1-03 | not open | `attempt-start.api-spec.ts` "attempts_window" |
| AC-007-US1-04 | no attempts left | `attempt-start.api-spec.ts` "attempts_limit" |
| AC-007-US1-05 | enrollment not active | `attempt-start.api-spec.ts` "attempts_active_enrollment" |
| AC-007-US1-06 | start again resumes | `attempt-start.api-spec.ts` "resumed"; `attempt-start.spec.ts` |
| AC-007-US1-07 | two starts at once | `attempt-start-concurrency.api-spec.ts` "two starts" |
| AC-007-US1-08 | reload, other device | `attempt-start.api-spec.ts` "get"; `attempt-start.spec.ts` step 4; `attempt-durability.api-spec.ts` |
| AC-007-US1-09 | enrollment changes during the attempt | `attempt-start.api-spec.ts` "suspended with attempt"; `response-save.api-spec.ts` "after suspension"; `auto-submit.api-spec.ts` "enrollment inactive" |
| AC-007-US1-10 | cancelled, closed class | `attempt-start.api-spec.ts` "attempts_published_assessment" (also with an attempt in progress), "attempts_class_active" |
| AC-007-US1-11 | not visible | `attempt-start.api-spec.ts` "403 identical"; `attempt-roles.api-spec.ts` |
| AC-007-US1-12 | bank permission | `attempt-start.api-spec.ts` "attempt_conflict_of_interest" |
| AC-007-US1-13 | lecturer, Admin | `attempt-start.api-spec.ts` "403"; `attempt-roles.api-spec.ts` |
| AC-007-US1-14 | device clock | `attempt-statements.spec.ts` S1 (server-set times); `useCountdown.test.ts`; quickstart.md part A step 7 (T051) |
| AC-007-US1-15 | shuffled order per attempt | `attempt-order.spec.ts`; `attempt-views.spec.ts` "order"; `attempt-order.api-spec.ts` "recomputed order", "second student", "true/false"; quickstart.md part I (T051) |
| AC-007-US1-16 | same order after reload | `attempt-order.api-spec.ts` "two reads"; `attempt-start.spec.ts` step 4; `AttemptPage.test.tsx` "order received" |
| AC-007-US1-17 | assessment cancelled during the attempt | `assessment-cancelled.api-spec.ts` "get", "new start", "keeps attempt_no"; `AttemptConfirmation.test.tsx`; quickstart.md part J (T051) |
| AC-007-US2-01 | Saving then Saved | `response-save.api-spec.ts` "applied"; `exam-autosave.spec.ts` "delayed answer" |
| AC-007-US2-02 | reload | `response-save.api-spec.ts` "next GET"; `exam-autosave.spec.ts` |
| AC-007-US2-03 | connection lost | `exam-autosave.spec.ts` "offline", "aborted request" |
| AC-007-US2-04 | after the deadline or submission | `response-save.api-spec.ts` "responses_attempt_open" (both cases) |
| AC-007-US2-05 | older change arrives later | `attempt-statements.spec.ts` S2; `response-save-concurrency.api-spec.ts` "random order"; `exam-autosave.spec.ts` "reordered" |
| AC-007-US2-06 | same save twice | `response-save.api-spec.ts` "equal revision"; `response-save-concurrency.api-spec.ts` "twice" |
| AC-007-US2-07 | remove an answer | `response-save.api-spec.ts` "unanswered" |
| AC-007-US2-08 | wrong option, item, type | `response-save.api-spec.ts` rule ids |
| AC-007-US2-09 | other users | `response-save.api-spec.ts` "403"; `attempt-roles.api-spec.ts` |
| AC-007-US2-10 | two tabs | `response-save.api-spec.ts` "lower revision returns stored"; `exam-autosave.spec.ts` steps 8, 9 |
| AC-007-US2-11 | status visible, leaving | `exam-autosave.spec.ts` step 5; quickstart.md part G (T051) |
| AC-007-US2-12 | server restart | `attempt-durability.api-spec.ts`; quickstart.md part F (T051) |
| AC-007-US2-13 | save after the assessment was cancelled | `assessment-cancelled.api-spec.ts` "save"; `finalize-concurrency.api-spec.ts` "cancelled assessment"; `autosave.test.ts` "attempt_assessment_cancelled" |
| AC-007-US2-14 | multiple answers | `response-save-multiple.api-spec.ts`; `attempt-statements.spec.ts` S6; `QuestionView.test.tsx`; `exam-autosave.spec.ts` "multiple answers"; quickstart.md part K (T065 to T069) |
| AC-007-US3-01 | submit | `attempt-submit.api-spec.ts` "submit"; `exam-submit.spec.ts` |
| AC-007-US3-02 | submit twice | `attempt-submit.api-spec.ts` "second submit", "one notification" |
| AC-007-US3-03 | time ends with the page open | `attempt-submit.api-spec.ts` "after the deadline"; `exam-submit.spec.ts` "Time is up" |
| AC-007-US3-04 | browser closed | `auto-submit.api-spec.ts` "overdue", "job"; `exam-submit.spec.ts` "page closed" |
| AC-007-US3-05 | submit and timer at once | `finalize-concurrency.api-spec.ts` |
| AC-007-US3-06 | save during submission | `response-save-concurrency.api-spec.ts` "save and submission" |
| AC-007-US3-07 | not-saved answers in the dialog | `exam-submit.spec.ts` "dialog" |
| AC-007-US3-08 | after finalization | `attempt-submit.api-spec.ts` "confirmation without items"; `attempt-roles.api-spec.ts` |
| AC-007-US3-09 | other users | `attempt-submit.api-spec.ts` "403" |
| AC-007-US3-10 | enrollment inactive at the deadline | `auto-submit.api-spec.ts` "enrollment inactive" |
| AC-007-US3-11 | server stopped over a deadline | `auto-submit.api-spec.ts` "job runs at start"; `response-save.api-spec.ts` "after the deadline, still in_progress" |
| AC-007-US3-12 | the job cancels attempts of a cancelled assessment | `attempt-statements.spec.ts` S5; `assessment-cancelled.api-spec.ts` "returns 2", "no notification, no audit row", "overdue attempt", "tick"; quickstart.md part J step 7 (T051) |
| AC-007-US3-13 | submit after the assessment was cancelled | `assessment-cancelled.api-spec.ts` "submit"; `finalize-concurrency.api-spec.ts` "cancelled assessment" |
| AC-007-US3-14 | submitted attempts stay | `assessment-cancelled.api-spec.ts` "submitted before"; `attempt-statements.spec.ts` S5 |
| AC-007-US4-01 | list with rules | `my-assessments.api-spec.ts` "fields"; `my-assessments.spec.ts` |
| AC-007-US4-02 | states and actions | `my-assessments.api-spec.ts` "state"; `MyAssessmentsPage.test.tsx`; `my-assessments.spec.ts` |
| AC-007-US4-03 | unpublished not listed | `my-assessments.api-spec.ts` "absent"; `assessment-cancelled.api-spec.ts` "absent from the list" |
| AC-007-US4-04 | other classes | `my-assessments.api-spec.ts` "absent", "403" |
| AC-007-US4-05 | attempts used and left | `my-assessments.api-spec.ts` "counts" |
| AC-007-US4-06 | empty state | `my-assessments.spec.ts` step 10 |
| AC-007-US4-07 | inactive enrollment with attempt | `my-assessments.api-spec.ts` "suspended" |
| AC-007-US4-08 | attempts of an exam and of a practice assessment | `my-assessments.api-spec.ts` "exam 1 attempt", "practice 5 attempts", "extra attempt"; `MyAssessmentsPage.test.tsx` |
| – | SC-001 load | `e2e/load/exam-autosave.js` (T050) |
| – | SC-008 no key, no foreign access | `attempt-roles.api-spec.ts`; `attempt-views.spec.ts` |
| – | SC-009 same order, no lecturer's order sent | `attempt-order.api-spec.ts`; `attempt-roles.api-spec.ts` (no `position`) |
| – | SC-010 nothing accepted after cancellation | `assessment-cancelled.api-spec.ts`; `finalize-concurrency.api-spec.ts` "cancelled assessment" |

## Changes of 22 Nov 2026 (Sprint 1 as built)

Reason and design: plan.md, "Changes of 22 Nov 2026". Corrected in place: T001 (`docker-compose.yml`), T003 (form of the factories), T008 (`AppLayout.tsx`, `router.tsx`), T009 (cancelled assessment that was never published; deadline with an extension) and T010 (two starts with a limit of 1). T013 implements plan D2 and D3 as they are now written: `published_at IS NOT NULL` in the visibility rule, the second read on `attempts_limit`, the view from a read of the row after S1. T004 also proves, against the real database, that `ruleIdOf` returns `uq_attempts_one_active` for a unique violation and `attempts_limit` for a trigger refusal raised through `$queryRaw`. T050 starts with the installation of k6 on the machine that runs the load test (it is in no `package.json`). New work:

- [ ] T070 [P] Design the two screens of plan D9 before T018 (plan task 2.4): the UI/UX designer runs `/evon:ui-ux` with D9 and the user stories of spec.md as the brief, on the design recorded in `DESIGN.md`, showing each state of the exam screen (time left, "Saving…", "Saved", "Not saved", "Time is up", "This assessment was cancelled", the confirmation), and chooses one of the wireframes with the frontend developer of this feature → verify: `DESIGN.md` lists the two screens; no text, state or rule of D9 was added or dropped (a difference is a change to the spec first)

In "Suggested split": T070 UI/UX designer. Criteria: no text changes; AC-007-US1-15 to -17, AC-007-US2-13 and AC-007-US3-12 to -14 now cite BR4.

## Changes after the sprint planning of 22 Nov 2026

`Questions_Human.md`, section F. No task of this feature moves: 70 tasks, of which 5 wait for SCR-1 (T065 to T069); all start once SRS version 2 has the UC numbers. F4 changes T067 (at most 5 options). The cases "cancelled because its replacement is published" of the cancellation tests wait for story 5 of feature 006 (Sprint 3); the cases through the cancellation of an assessment are built now.

## PR #31 corrections (30 Nov 2026)

T004/T015/T033/T059–T062, AC-007-US2-13 and AC-007-US3-12/-13: S2/S3/S4 lock the attempt before checking its assessment under a shared row lock. `finalize-concurrency.api-spec.ts` forces cancellation to commit while save/submit waits for the attempt, and while auto-submit waits for the assessment. The tests prove no late answer, no submitted state, no submission notification and no result; all three regressions failed before the fix. The implementation and concurrency table are updated in plan D4–D7 and D11.
