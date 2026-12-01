---

description: "Task list for feature 008 Automatic grading"
---

# Tasks: Automatic grading

**Input**: Design documents from `/specs/008-auto-grading/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.md, quickstart.md

**Depends on**: 001 (skeleton, `PrismaService.transaction`, `ruleIdOf`, `env.ts`, factories), 005 (question versions with options and accepted answers; factory `createQuestionVersion`), 006 (assessment items; factories `createAssessment`, `addAssessmentItem`, `publishAssessment`), 007 (finalized attempts and responses; factories `createPublishedAssessment`, `createAttempt`, `createResponse`; the submission endpoint for T015). The code of this feature imports nothing from `attempts` or `assessments`: it reads their tables through `PrismaService`, so it can be built in parallel with feature 007 once the factories exist. Features 009 and 010 depend on the rows written here. Phase 7 (T022 to T027, multiple-answer questions) depends in addition on the database change SCR-1 (`specs/005-question-bank/plan.md`) and on the tasks of features 005 and 007 that create and answer such questions; every task of that phase is marked `(blocked by SCR-1)`. Phases 1 to 6 do not wait for it.

**Tests**: required (Constitution VI). In every story the tests are written first and must fail before the implementation.

**Organization**: one phase per user story of spec.md: US1 grading against the frozen key (choice questions, the result rows), US2 fill-in-the-blank matching, US3 zero / not graded / cancelled and the sweep, US4 multiple-answer questions (after the polish phase, because it cannot start before SCR-1).

## Format: `- [ ] T000 [P] [US0] Description with file path → verify: how`

- **[P]**: can run in parallel with its neighbours
- Every task is half a day or less for one person
- Start condition (decided 22 Nov 2026, `Questions_Human.md` F10): no code task of this feature starts before SRS version 2 is accepted and gives the use cases of this feature their numbers (plan task 2.3). **Met on 24 Nov 2026**: SRS version 2 is accepted, the use case numbers are in the header of spec.md, and the specification and the plan are approved; the code tasks start. The schema change SCR-1 (plan task 2.5), the screen design (plan task 2.4) and the test cases (plan task 2.6) are not code of the feature and do not wait
- Tests build their own class, assessment and attempts with `backend/test/helpers/factories.ts`; the seed is not changed
- The title of every new test starts with the id of the criterion it proves (`specs/README.md`, "Traceability"), for example `it('AC-008-US1-01 …', …)`. The ids of a test file are the rows of the table "Acceptance scenarios and their tests" at the end of this file that name the file; a test that proves several criteria carries each id. A test file that is renamed or merged is corrected in that table in the same pull request
- With a coding assistant: load the skill `karpathy-guidelines` for code tasks (`docs/process/working-with-specs.md`, section 3)

## Suggested split

| Person | Tasks |
|---|---|
| Backend developer | T001–T004, T008–T009, T012, T016–T017, T019; after SCR-1: T025–T026 |
| Frontend developer | none: this feature has no screen. The frontend developer continues with feature 007 |
| Tester | T005–T007, T010–T011, T013–T015, T018, T020–T021; after SCR-1: T022–T024, T027 |

The tester writes the table of cases of T005 and T010 from spec.md stories 1 and 2 before the rules are implemented; a second developer reviews the table against BR8.

---

## Phase 1: Setup (Shared Infrastructure)

- [x] T001 Wire `backend/src/results/results.module.ts`: declare `GradingService` and `GradingJob` as empty classes in the files named in plan.md and export `GradingService`; add `GRADING_INTERVAL_MS` (integer ≥ 0, default 10000) to `backend/src/config/env.ts`, `.env.example` and the `environment` list of the service `api` in `docker-compose.yml`, and set it to `0` in `backend/test/helpers/global-setup.ts` → verify: the application starts; with `GRADING_INTERVAL_MS=0` in `.env`, `docker compose up -d api` starts the API without the grading job (quickstart.md part C step 2); `npm test -- env` passes; the tests of features 001 to 007 still pass
- [x] T002 [P] Add to `backend/test/helpers/factories.ts`, in the form of the existing factories (`db` first, then one options object): `finalizeAttemptRow(attemptId, status)` (direct `UPDATE attempts SET status = …`; `submitted` and `cancelled` at once; `auto_submitted` only after the deadline of the attempt has passed, because the trigger `attempts_guard` refuses it earlier and the deadline cannot be moved) and `createFinalizedAttempt(classId, { items: [{ type, maxMark, answer, key }], status? })` (assessment with the given items, one student, an attempt, the responses, finalized; for `auto_submitted` the assessment closes a few seconds after the start, the responses are written first, and the factory waits for the deadline before the update; the factory writes the version rows itself when the test gives the key, the matching flags, or an approved version 2 beside a retired version 1) → verify: a throwaway test builds a submitted and an auto-submitted attempt with one item of each type and reads their responses; `npm run typecheck`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: reading the frozen key and the answers, used by every story

- [x] T003 Write the failing test `backend/src/results/grading-input.spec.ts`: `loadGradingInput(tx, attemptId)` returns one entry per item of the attempt's assessment with `itemId`, `maxMark` (Decimal), `versionId`, and the key of that version (`correctOptionId` for the choice types; `acceptedAnswers`, `caseSensitive`, `normalizeWhitespace` for fill in the blank), and the answer of the attempt for the item or `undefined`; after a version 2 of a question is approved with another correct option and version 1 is retired, the entry still carries version 1 and its key → verify: `npm test -- grading-input` fails because the module is missing
- [x] T004 Implement `loadGradingInput` in `backend/src/results/grading-input.ts` with the four reads of plan D3 step 3 (items with their version; correct options; accepted answers; responses), selecting only the named columns → verify: T003 passes

---

## Phase 3: User Story 1 - A finalized attempt is graded against the frozen answer key (Priority: P1) MVP

**Goal**: US-5.1 for single choice and true/false; the result rows

**Independent Test**: quickstart.md part A

### Tests for User Story 1

> Write these tests first; they must fail before the implementation.

- [x] T005 [P] [US1] Write the first part of `backend/src/results/grading.rules.spec.ts` as a table (`it.each`): `gradeItem` for `single_choice` and `true_false`: correct option → `maxMark`; another option → 0; no response (`undefined`) → 0; response with both fields null → 0; `maxMark` 2.50 and 0.25 returned unchanged as Decimal; a key whose `questionType` is none of the three (cast in the test) → throws `Unsupported question type`, with a response, with both fields null and with no response (plan D2; added 14 Nov 2026) → verify: fails (module missing)
- [x] T006 [P] [US1] Write `backend/src/results/grading.service.spec.ts` against the real database: `grade` on a submitted attempt (Q1 correct worth 2, Q2 wrong worth 1) → `'graded'`; one `results` row with `version_no` 1, `status` `graded`, `basis` `auto`, `created_by` NULL, `total_marks` 2.00, review and publication columns NULL; two `result_item_marks` rows 2.00 and 0.00 with `marking_version_id` = the item's version; an `auto_submitted` attempt is graded the same way; an attempt without any response → total 0.00 and a 0.00 mark per item; marks 2.50 + 0.25 → total 2.75; an attempt `in_progress` → `'skipped'` and no row; an attempt `cancelled` → `'skipped'` and no row; a graded attempt that is then set to `cancelled` (`finalizeAttemptRow`) → `grade` returns `'skipped'`, its `results` row and item marks are unchanged (`status` `graded`, same `total_marks`), still one row (plan D7; decided 14 Nov 2026, E1); second call → `'already_graded'` and still one row; after the frozen version was retired and a newer version approved, the mark follows the frozen version; direct `UPDATE results`, `DELETE FROM results`, `UPDATE result_item_marks` are refused with `results_immutable`, `results_no_delete`, `result_item_marks_append_only` → verify: fails
- [x] T007 [P] [US1] Write `backend/test/results/grading-concurrency.api-spec.ts`: for a finalized attempt call `grade` four times at the same moment (`Promise.all`), repeated 20 times with fresh attempts → exactly one result per attempt, one call returns `'graded'` and the others `'already_graded'`, no call throws → verify: fails

### Backend for User Story 1

- [x] T008 [US1] Implement in `backend/src/results/grading.rules.ts` the types `FrozenKey` and `Answer` of plan D2 and `gradeItem` for `single_choice` and `true_false` (every other type, fill in the blank included until T012 adds its branch, throws `Unsupported question type` before the answer is looked at, so that a question whose rule is not built yet never receives a wrong, unchangeable result; plan D2) → verify: T005 passes
- [x] T009 [US1] Implement `GradingService.grade(attemptId)` in `backend/src/results/grading.service.ts` exactly as plan D3 steps 1 to 7: one `prisma.transaction`; status check → `'skipped'`; existing result → `'already_graded'`; `loadGradingInput`; `gradeItem` per item; total as a `Decimal` sum; insert `results` (`version_no` 1, `status` `graded`, `basis` `auto`, `created_by` null) and `result_item_marks` (`createMany`); `ruleIdOf(error) === 'uq_results_version'` → `'already_graded'`; other errors thrown; nothing logged about answers → verify: T006 and T007 pass

**Checkpoint**: choice questions are graded when `grade` is called

---

## Phase 4: User Story 2 - Fill-in-the-blank answers are matched by the rules of the question (Priority: P2)

**Goal**: BR8 for fill in the blank

**Independent Test**: quickstart.md part B

### Tests for User Story 2

- [x] T010 [P] [US2] Complete the table of `backend/src/results/grading.rules.spec.ts` to at least 40 cases in total. `normalizeAnswer` and `matchesAccepted` for the accepted answer "Scrum" under the four combinations of `caseSensitive` and `normalizeWhitespace` with the typed texts `Scrum`, `scrum`, `SCRUM`, ` Scrum`, `Scrum `, `  scrum  `, `Scrum master`, empty, spaces only; accepted "daily scrum" with `daily scrum`, `daily    scrum`, ` daily scrum`, `daily\tscrum`, `daily\nscrum`, `dailyscrum`; two accepted answers "stand-up" and "standup"; accented text: accepted "Hà Nội" typed precomposed (NFC) and with combining marks (NFD) matches under every combination, while `Ha Noi` does not; `gradeItem` for `fill_blank`: match → `maxMark`, no match → 0, `textAnswer` null → 0 → verify: the new cases fail
- [x] T011 [P] [US2] Add to `backend/src/results/grading.service.spec.ts`: an attempt with a fill-in item whose frozen version has "match case" off and "ignore extra spaces" on, answered `  scrum ` → full marks; the same after a newer version with "match case" on was approved → still full marks (frozen rules); answer `scrum master` → 0; the accepted answers and the typed text appear in no log line of the run (capture the logger) → verify: fails

### Backend for User Story 2

- [x] T012 [US2] Implement `normalizeAnswer` (NFC always; trim and collapse `/\s+/` to one space when `normalizeWhitespace`; `toLowerCase()` when not `caseSensitive`), `matchesAccepted` (both sides normalized with the same rules) and the `fill_blank` branch of `gradeItem` in `grading.rules.ts` → verify: T010 and T011 pass

**Checkpoint**: all three question types are graded

---

## Phase 5: User Story 3 - Zero, not graded and cancelled stay different; no finalized attempt is left ungraded (Priority: P3)

**Goal**: BR8 "zero differs from ungraded or cancelled"; FR-016 to FR-018

**Independent Test**: quickstart.md part C

### Tests for User Story 3

- [x] T013 [P] [US3] Write `backend/src/results/grading-sweep.spec.ts`: `gradePending()` grades every `submitted` and `auto_submitted` attempt without a result and returns the count; leaves `in_progress` and `cancelled` attempts without a result; a graded attempt that is cancelled afterwards is not touched by the next run (no new row, the existing row unchanged) and `SELECT count(*) FROM results WHERE status = 'cancelled'` is 0 after every run (plan D7); an attempt with all answers wrong gets a result with total 0.00 while a finalized attempt not yet swept has no `results` row at all; a second run grades nothing; with `gradeItem` made to throw for one attempt (Jest spy) the other attempts are graded, `failed` is 1, and after the spy is removed the next run grades the remaining attempt; attempts are taken in the order of `finalized_at`; `limit` 2 with five waiting attempts grades two per run → verify: fails
- [x] T014 [P] [US3] Write `backend/src/results/grading.job.spec.ts`: with `GRADING_INTERVAL_MS` 1000 the job grades a waiting attempt without a direct call, runs one tick immediately at start, does not start a second run while one is running (slow `gradePending` stub), keeps ticking after a run threw, and stops on module destroy; with 0 it never runs → verify: fails
- [x] T015 [P] [US3] Write `backend/test/results/grading-flow.api-spec.ts`: a student starts, saves answers and submits through the endpoints of feature 007, then `gradePending()` → the result has the expected item marks and total; while `GradingService.grade` is replaced by a stub that throws, `POST /api/attempts/:id/submit` still answers 200 with the confirmation, and after the stub is removed `gradePending()` grades the attempt; no response of the student's endpoints (`GET /api/attempts/:id`, `GET /api/me/assessments`) contains a mark or a total; no `notification_events` row is written by grading → verify: fails

### Backend for User Story 3

- [x] T016 [US3] Implement `GradingService.gradePending(limit = 200)` (plan D4: select finalized attempts without a result ordered by `finalized_at`; `grade` each in turn; catch, log attempt id and error text, count) → verify: T013 and T015 pass
- [x] T017 [US3] Implement `GradingJob` in `backend/src/results/grading.job.ts` (plan D4: start when the interval is above 0, one tick at once, `setInterval`, `running` flag, errors caught and logged, timer cleared on destroy) → verify: T014 passes

**Checkpoint**: every finalized attempt gets its result without a call from anywhere else

---

## Phase 6: Polish & Cross-Cutting Concerns

- [x] T018 [P] Write `backend/test/results/grading-performance.api-spec.ts` (SC-006): 30 finalized attempts on an assessment with 20 items (built with the factories), one `gradePending()` → all 30 have a result and the call returns in under 60 seconds; `results_marks_consistent` is not raised → verify: passes on the CI runner and on the demo laptop
- [x] T019 [P] Check coverage of `backend/src/results/grading.service.ts`, `grading.rules.ts`, `grading-input.ts`, `grading.job.ts` → verify: `npm test -- --coverage` shows at least 80% of statements for each file (`grading.rules.ts`: 100% of branches)
- [ ] T020 Run quickstart.md parts A to E on a fresh seed, with features 005 to 007 deployed; the same run is what is shown in the Sprint 2 review (decided 14 Nov 2026, C22) → verify: every expected result is met; the delays of part E step 1 are under 60 seconds; findings filed as cards
- [x] T021 [P] Update the documents: the note under Sequence 5 of `docs/design/sequence-diagram.md` (`GradingJob` calls `GradingService.grade`; grading is outside the submission; a cancelled attempt is not graded and no result state `cancelled` is written) → verify: reviewed by one other member

---

## Phase 7: User Story 4 - Multiple-answer questions are graded all or nothing (Priority: P4) (after SCR-1, merged on 28 Nov 2026)

**Goal**: FR-021 (decision C3 of 14 Nov 2026): the full mark when the ticked options are exactly the correct options, otherwise 0

**Independent Test**: quickstart.md part F

**Start condition**: SCR-1 of `specs/005-question-bank/plan.md` is merged into `database/`, `backend/prisma/schema.prisma` is introspected again (the enum value `multiple_choice` and the table `response_options` are in the Prisma client), and the factories of features 005 and 007 can build a multiple-answer version and its ticked options. The names below are those proposed in SCR-1; use the merged names if they differ. Since 24 Nov 2026 the change exists as a pull request with exactly the proposed names. **Met on 28 Nov 2026**: SCR-1 is merged into `main` (pull request #27), and the tasks of this phase that are ticked were built on it.

### Tests for User Story 4

- [x] T022 [P] [US4] Extend `createFinalizedAttempt` in `backend/test/helpers/factories.ts` for items of type `multiple_choice`: `key` = the positions of the correct options, `answer` = the positions of the ticked options (written as `response_options` rows; an empty list writes none) → verify: a throwaway test builds a finalized attempt with one multiple-answer item and reads back its correct options and its ticked options; `npm run typecheck`
- [x] T023 [P] [US4] Add to the table of `backend/src/results/grading.rules.spec.ts` at least 8 cases of `gradeItem` for `multiple_choice` with the correct options A and C: ticked {A, C} → `maxMark`; {C, A} (other order) → `maxMark`; {A} → 0; {A, C, D} → 0; {B, D} → 0; nothing ticked → 0; no response (`undefined`) → 0; one correct option {A}: ticked {A} → `maxMark`, ticked {A, B} → 0; `maxMark` 2.50 returned unchanged → verify: the new cases fail with `Unsupported question type`
- [x] T024 [US4] Add to `backend/src/results/grading-input.spec.ts`: for a multiple-answer item the key carries `correctOptionIds` with every correct option of the frozen version and the answer carries `selectedOptionIds` from `response_options` (empty when nothing is ticked); after a version 2 with another set of correct options is approved, the key is still that of version 1. Add to `backend/src/results/grading.service.spec.ts`: an attempt on an assessment with one item of each of the four types → one `results` row, four `result_item_marks` rows with the expected marks and `marking_version_id` = the item's version, `total_marks` = their sum, `results_marks_consistent` not raised → verify: fails

### Backend for User Story 4

- [x] T025 [US4] In `backend/src/results/grading.rules.ts` add the member `{ questionType: 'multiple_choice'; correctOptionIds: string[] }` to `FrozenKey`, the field `selectedOptionIds: string[]` to `Answer`, and the branch of `gradeItem` of plan D8 (same length and every correct id ticked → `maxMark`, else 0; the "both fields null" rule is not applied to this type) → verify: T023 passes; the cases of T005 and T010 still pass
- [x] T026 [US4] In `backend/src/results/grading-input.ts` build `correctOptionIds` from all correct options of a `multiple_choice` version and add the fifth read (`response_options` of the attempt: `assessment_item_id`, `option_id`), grouped by item into `selectedOptionIds` (plan D8) → verify: T024 passes; `npm test -- results` and `npm run test:api -- results` pass
- [ ] T027 [US4] Run quickstart.md part F with features 005 to 007 deployed on the changed database, and update data-model.md sections 1, 3 and 5 of this folder if the merged names differ from the proposal of SCR-1 → verify: every expected result of part F is met; reviewed by one other member

**Checkpoint**: all four question types are graded

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 → US1 → US2 → US3. T004 blocks T009; T008 blocks T009; T009 blocks T016; T016 blocks T017.
- Phase 7 (US4) starts only when its start condition is met; inside it T022 blocks T024, T025 needs T023, T026 needs T024 and T025. Nothing in phases 1 to 6 waits for it.
- US2 changes only `grading.rules.ts` (and adds tests); it can be done by a second person while US3's tests are written.
- T015 needs the submission endpoint of feature 007 (its T036). Everything else needs only the factories.

### Parallel opportunities

- T005, T006, T007 (and later T010, T011, T013, T014, T015) are in different files or independent parts and can be written at the same time.
- The rules (T008, T012) and the input loader (T004) are independent of each other.

## Implementation Strategy

1. Setup, Foundational, US1: `grade(attemptId)` produces correct rows for choice questions (demo: call it from a test or the Node console, then quickstart query Q).
2. US2: fill in the blank; from here every seed question is graded.
3. US3: the sweep and the job; from here nothing has to call grading, and the quickstart runs as written.
4. US4, when SCR-1 is merged: one more branch of the rule and one more read; nothing of steps 1 to 3 changes.

The feature is small (27 tasks, of which T022 to T027 waited for SCR-1, merged on 28 Nov 2026); its risk is in the correctness of the rules, so the table of T005 and T010 (and later T023) deserves the review time.

## Acceptance scenarios and their tests

| Acceptance criterion | Scenario | Test |
|---|---|---|
| AC-008-US1-01 | result rows | `grading.service.spec.ts` "graded"; `grading-flow.api-spec.ts` |
| AC-008-US1-02 | submitted automatically | `grading.service.spec.ts` "auto_submitted" |
| AC-008-US1-03 | unanswered | `grading.rules.spec.ts` "no response", "both null"; `grading.service.spec.ts` "no response at all" |
| AC-008-US1-04 | decimals | `grading.rules.spec.ts` "2.50, 0.25"; `grading.service.spec.ts` "2.75" |
| AC-008-US1-05 | frozen version | `grading-input.spec.ts` "after version 2"; `grading.service.spec.ts` "retired" |
| AC-008-US1-06 | triggered twice | `grading.service.spec.ts` "already_graded"; `grading-concurrency.api-spec.ts` |
| AC-008-US1-07 | in progress | `grading.service.spec.ts` "skipped"; `grading-sweep.spec.ts` |
| AC-008-US1-08 | within 60 seconds | `grading.job.spec.ts` "interval"; quickstart.md part E step 1 (T020) |
| AC-008-US1-09 | immutable | `grading.service.spec.ts` "refused" |
| AC-008-US2-01 | case off, spaces on | `grading.rules.spec.ts` table; `grading.service.spec.ts` "fill-in" |
| AC-008-US2-02 | case on | `grading.rules.spec.ts` table |
| AC-008-US2-03 | spaces on and off | `grading.rules.spec.ts` table "daily scrum" |
| AC-008-US2-04 | several accepted answers | `grading.rules.spec.ts` "stand-up / standup" |
| AC-008-US2-05 | no match | `grading.rules.spec.ts` "Scrum master"; `grading.service.spec.ts` |
| AC-008-US2-06 | empty or spaces only | `grading.rules.spec.ts` "empty", "spaces only" |
| AC-008-US2-07 | accented letters | `grading.rules.spec.ts` "Hà Nội NFC / NFD" |
| AC-008-US2-08 | frozen rules | `grading.service.spec.ts` "newer version with match case on" |
| AC-008-US3-01 | all wrong is zero | `grading-sweep.spec.ts` "total 0.00" |
| AC-008-US3-02 | not graded has no result | `grading-sweep.spec.ts` "no row" |
| AC-008-US3-03 | cancelled before grading | `grading-sweep.spec.ts` "cancelled"; `grading.service.spec.ts` "cancelled skipped" |
| AC-008-US3-04 | one fault does not stop the others | `grading-sweep.spec.ts` "failed 1", "next run" |
| AC-008-US3-05 | after a restart | `grading.job.spec.ts` "tick at start"; quickstart.md part C (T020) |
| AC-008-US3-06 | submission unaffected | `grading-flow.api-spec.ts` "stub throws" |
| AC-008-US3-07 | mark per question, total = sum | `grading.service.spec.ts`; `grading-performance.api-spec.ts` (rule `results_marks_consistent` not raised); quickstart.md part D step 6 |
| AC-008-US3-08 | 30 × 20 within 60 seconds | `grading-performance.api-spec.ts` |
| AC-008-US3-09 | cancelled after grading | `grading.service.spec.ts` "then set to cancelled"; `grading-sweep.spec.ts` "cancelled afterwards", "no result with status cancelled"; quickstart.md part C steps 6 and 7 (T020) |
| AC-008-US4-01 | exactly the correct options | `grading.rules.spec.ts` "{A, C}", "{C, A}" |
| AC-008-US4-02 | a correct option missing | `grading.rules.spec.ts` "{A}" |
| AC-008-US4-03 | a wrong option ticked as well | `grading.rules.spec.ts` "{A, C, D}" |
| AC-008-US4-04 | nothing ticked | `grading.rules.spec.ts` "nothing ticked", "no response" |
| AC-008-US4-05 | one correct option | `grading.rules.spec.ts` "one correct option" |
| AC-008-US4-06 | frozen version | `grading-input.spec.ts` "another set of correct options" |
| AC-008-US4-07 | four types in one attempt | `grading.service.spec.ts` "one item of each of the four types"; quickstart.md part F (T027) |
| – | FR-019 nothing shown or notified | `grading-flow.api-spec.ts` "no mark in student responses", "no notification" |
| – | FR-020 no answers in logs | `grading.service.spec.ts` "logger" |
| – | FR-022 no result state "cancelled" is written | `grading-sweep.spec.ts` "no result with status cancelled" |
| – | Plan D2 unknown question type is not graded | `grading.rules.spec.ts` "Unsupported question type" |

## Changes of 22 Nov 2026 (Sprint 1 as built)

Reason: plan.md, "Changes of 22 Nov 2026". Corrected in place: T001 (`docker-compose.yml`), T002 (how an auto-submitted attempt is built; form of the factories), T008 (fill in the blank throws until T012). The checkpoint "MVP" after Phase 3 therefore grades attempts whose questions are all single choice or true/false; an attempt with a fill-in-the-blank question stays "not graded" until Phase 4, which is the behaviour plan D2 asks for. No task is added and no criterion changes.

## Changes after the sprint planning of 22 Nov 2026

`Questions_Human.md`, section F. No task of this feature moves: 27 tasks, of which 6 wait for SCR-1 (T022 to T027); all start once SRS version 2 has the UC numbers. F9: the timing check of T007 and of quickstart.md uses the bound of 60 seconds of SC-001.
