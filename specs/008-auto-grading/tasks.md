---

description: "Task list for feature 008 Automatic grading"
---

# Tasks: Automatic grading

**Input**: Design documents from `/specs/008-auto-grading/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.md, quickstart.md

**Depends on**: 001 (skeleton, `PrismaService.transaction`, `ruleIdOf`, `env.ts`, factories), 005 (question versions with options and accepted answers; factory `makeQuestionVersion`), 006 (assessment items; factories `makeAssessment`, `addAssessmentItem`, `publishAssessment`), 007 (finalized attempts and responses; factories `makePublishedAssessment`, `makeAttempt`, `makeResponse`; the submission endpoint for T015). The code of this feature imports nothing from `attempts` or `assessments`: it reads their tables through `PrismaService`, so it can be built in parallel with feature 007 once the factories exist. Features 009 and 010 depend on the rows written here.

**Tests**: required (Constitution VI). In every story the tests are written first and must fail before the implementation.

**Organization**: one phase per user story of spec.md: US1 grading against the frozen key (choice questions, the result rows), US2 fill-in-the-blank matching, US3 zero / not graded / cancelled and the sweep.

## Format: `- [ ] T000 [P] [US0] Description with file path → verify: how`

- **[P]**: can run in parallel with its neighbours
- Every task is half a day or less for one person
- Tests build their own class, assessment and attempts with `backend/test/helpers/factories.ts`; the seed is not changed

## Suggested split

| Person | Tasks |
|---|---|
| Backend developer | T001–T004, T008–T009, T012, T016–T017, T019 |
| Frontend developer | none: this feature has no screen. The frontend developer continues with feature 007 |
| Tester | T005–T007, T010–T011, T013–T015, T018, T020–T021 |

The tester writes the table of cases of T005 and T010 from spec.md stories 1 and 2 before the rules are implemented; a second developer reviews the table against BR8.

---

## Phase 1: Setup (Shared Infrastructure)

- [ ] T001 Wire `backend/src/results/results.module.ts`: declare `GradingService` and `GradingJob` as empty classes in the files named in plan.md and export `GradingService`; add `GRADING_INTERVAL_MS` (integer ≥ 0, default 10000) to `backend/src/config/env.ts` and `.env.example`, and set it to `0` in `backend/test/helpers/global-setup.ts` → verify: the application starts; `npm test -- env` passes; the tests of features 001 to 007 still pass
- [ ] T002 [P] Add to `backend/test/helpers/factories.ts`: `finalizeAttemptRow(attemptId, status)` (direct `UPDATE attempts SET status = …` for `submitted`, `auto_submitted` or `cancelled`) and `makeFinalizedAttempt(classId, { items: [{ type, maxMark, answer, key }], status? })` (assessment with the given items, one student, an attempt, the responses, finalized) → verify: a throwaway test builds a finalized attempt with one item of each type and reads its responses; `npm run typecheck`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: reading the frozen key and the answers, used by every story

- [ ] T003 Write the failing test `backend/src/results/grading-input.spec.ts`: `loadGradingInput(tx, attemptId)` returns one entry per item of the attempt's assessment with `itemId`, `maxMark` (Decimal), `versionId`, and the key of that version (`correctOptionId` for the choice types; `acceptedAnswers`, `caseSensitive`, `normalizeWhitespace` for fill in the blank), and the answer of the attempt for the item or `undefined`; after a version 2 of a question is approved with another correct option and version 1 is retired, the entry still carries version 1 and its key → verify: `npm test -- grading-input` fails because the module is missing
- [ ] T004 Implement `loadGradingInput` in `backend/src/results/grading-input.ts` with the four reads of plan D3 step 3 (items with their version; correct options; accepted answers; responses), selecting only the named columns → verify: T003 passes

---

## Phase 3: User Story 1 - A finalized attempt is graded against the frozen answer key (Priority: P1) MVP

**Goal**: US-5.1 for single choice and true/false; the result rows

**Independent Test**: quickstart.md part A

### Tests for User Story 1

> Write these tests first; they must fail before the implementation.

- [ ] T005 [P] [US1] Write the first part of `backend/src/results/grading.rules.spec.ts` as a table (`it.each`): `gradeItem` for `single_choice` and `true_false`: correct option → `maxMark`; another option → 0; no response (`undefined`) → 0; response with both fields null → 0; `maxMark` 2.50 and 0.25 returned unchanged as Decimal → verify: fails (module missing)
- [ ] T006 [P] [US1] Write `backend/src/results/grading.service.spec.ts` against the real database: `grade` on a submitted attempt (Q1 correct worth 2, Q2 wrong worth 1) → `'graded'`; one `results` row with `version_no` 1, `status` `graded`, `basis` `auto`, `created_by` NULL, `total_marks` 2.00, review and publication columns NULL; two `result_item_marks` rows 2.00 and 0.00 with `marking_version_id` = the item's version; an `auto_submitted` attempt is graded the same way; an attempt without any response → total 0.00 and a 0.00 mark per item; marks 2.50 + 0.25 → total 2.75; an attempt `in_progress` → `'skipped'` and no row; second call → `'already_graded'` and still one row; after the frozen version was retired and a newer version approved, the mark follows the frozen version; direct `UPDATE results`, `DELETE FROM results`, `UPDATE result_item_marks` are refused with `results_immutable`, `results_no_delete`, `result_item_marks_append_only` → verify: fails
- [ ] T007 [P] [US1] Write `backend/test/results/grading-concurrency.api-spec.ts`: for a finalized attempt call `grade` four times at the same moment (`Promise.all`), repeated 20 times with fresh attempts → exactly one result per attempt, one call returns `'graded'` and the others `'already_graded'`, no call throws → verify: fails

### Backend for User Story 1

- [ ] T008 [US1] Implement in `backend/src/results/grading.rules.ts` the types `FrozenKey` and `Answer` of plan D2 and `gradeItem` for `single_choice` and `true_false` (fill in the blank returns 0 until T012) → verify: T005 passes
- [ ] T009 [US1] Implement `GradingService.grade(attemptId)` in `backend/src/results/grading.service.ts` exactly as plan D3 steps 1 to 7: one `prisma.transaction`; status check → `'skipped'`; existing result → `'already_graded'`; `loadGradingInput`; `gradeItem` per item; total as a `Decimal` sum; insert `results` (`version_no` 1, `status` `graded`, `basis` `auto`, `created_by` null) and `result_item_marks` (`createMany`); `ruleIdOf(error) === 'uq_results_version'` → `'already_graded'`; other errors thrown; nothing logged about answers → verify: T006 and T007 pass

**Checkpoint**: choice questions are graded when `grade` is called

---

## Phase 4: User Story 2 - Fill-in-the-blank answers are matched by the rules of the question (Priority: P2)

**Goal**: BR8 for fill in the blank

**Independent Test**: quickstart.md part B

### Tests for User Story 2

- [ ] T010 [P] [US2] Complete the table of `backend/src/results/grading.rules.spec.ts` to at least 40 cases in total. `normalizeAnswer` and `matchesAccepted` for the accepted answer "Scrum" under the four combinations of `caseSensitive` and `normalizeWhitespace` with the typed texts `Scrum`, `scrum`, `SCRUM`, ` Scrum`, `Scrum `, `  scrum  `, `Scrum master`, empty, spaces only; accepted "daily scrum" with `daily scrum`, `daily    scrum`, ` daily scrum`, `daily\tscrum`, `daily\nscrum`, `dailyscrum`; two accepted answers "stand-up" and "standup"; accented text: accepted "Hà Nội" typed precomposed (NFC) and with combining marks (NFD) matches under every combination, while `Ha Noi` does not; `gradeItem` for `fill_blank`: match → `maxMark`, no match → 0, `textAnswer` null → 0 → verify: the new cases fail
- [ ] T011 [P] [US2] Add to `backend/src/results/grading.service.spec.ts`: an attempt with a fill-in item whose frozen version has "match case" off and "ignore extra spaces" on, answered `  scrum ` → full marks; the same after a newer version with "match case" on was approved → still full marks (frozen rules); answer `scrum master` → 0; the accepted answers and the typed text appear in no log line of the run (capture the logger) → verify: fails

### Backend for User Story 2

- [ ] T012 [US2] Implement `normalizeAnswer` (NFC always; trim and collapse `/\s+/` to one space when `normalizeWhitespace`; `toLowerCase()` when not `caseSensitive`), `matchesAccepted` (both sides normalized with the same rules) and the `fill_blank` branch of `gradeItem` in `grading.rules.ts` → verify: T010 and T011 pass

**Checkpoint**: all three question types are graded

---

## Phase 5: User Story 3 - Zero, not graded and cancelled stay different; no finalized attempt is left ungraded (Priority: P3)

**Goal**: BR8 "zero differs from ungraded or cancelled"; FR-016 to FR-018

**Independent Test**: quickstart.md part C

### Tests for User Story 3

- [ ] T013 [P] [US3] Write `backend/src/results/grading-sweep.spec.ts`: `gradePending()` grades every `submitted` and `auto_submitted` attempt without a result and returns the count; leaves `in_progress` and `cancelled` attempts without a result; an attempt with all answers wrong gets a result with total 0.00 while a finalized attempt not yet swept has no `results` row at all; a second run grades nothing; with `gradeItem` made to throw for one attempt (Jest spy) the other attempts are graded, `failed` is 1, and after the spy is removed the next run grades the remaining attempt; attempts are taken in the order of `finalized_at`; `limit` 2 with five waiting attempts grades two per run → verify: fails
- [ ] T014 [P] [US3] Write `backend/src/results/grading.job.spec.ts`: with `GRADING_INTERVAL_MS` 1000 the job grades a waiting attempt without a direct call, runs one tick immediately at start, does not start a second run while one is running (slow `gradePending` stub), keeps ticking after a run threw, and stops on module destroy; with 0 it never runs → verify: fails
- [ ] T015 [P] [US3] Write `backend/test/results/grading-flow.api-spec.ts`: a student starts, saves answers and submits through the endpoints of feature 007, then `gradePending()` → the result has the expected item marks and total; while `GradingService.grade` is replaced by a stub that throws, `POST /api/attempts/:id/submit` still answers 200 with the confirmation, and after the stub is removed `gradePending()` grades the attempt; no response of the student's endpoints (`GET /api/attempts/:id`, `GET /api/me/assessments`) contains a mark or a total; no `notification_events` row is written by grading → verify: fails

### Backend for User Story 3

- [ ] T016 [US3] Implement `GradingService.gradePending(limit = 200)` (plan D4: select finalized attempts without a result ordered by `finalized_at`; `grade` each in turn; catch, log attempt id and error text, count) → verify: T013 and T015 pass
- [ ] T017 [US3] Implement `GradingJob` in `backend/src/results/grading.job.ts` (plan D4: start when the interval is above 0, one tick at once, `setInterval`, `running` flag, errors caught and logged, timer cleared on destroy) → verify: T014 passes

**Checkpoint**: every finalized attempt gets its result without a call from anywhere else

---

## Phase 6: Polish & Cross-Cutting Concerns

- [ ] T018 [P] Write `backend/test/results/grading-performance.api-spec.ts` (SC-006): 30 finalized attempts on an assessment with 20 items (built with the factories), one `gradePending()` → all 30 have a result and the call returns in under 60 seconds; `results_marks_consistent` is not raised → verify: passes on the CI runner and on the demo laptop
- [ ] T019 [P] Check coverage of `backend/src/results/grading.service.ts`, `grading.rules.ts`, `grading-input.ts`, `grading.job.ts` → verify: `npm test -- --coverage` shows at least 80% of statements for each file (`grading.rules.ts`: 100% of branches)
- [ ] T020 Run quickstart.md parts A to E on a fresh seed, with features 005 to 007 deployed → verify: every expected result is met; the delays of part E step 1 are under 30 seconds; findings filed as cards
- [ ] T021 [P] Update the documents: the note under Sequence 5 of `docs/design/sequence-diagram.md` (`GradingJob` calls `GradingService.grade`; grading is outside the submission), and record the Product Owner's decision on how grading is shown in the Sprint 2 review (plan, open question 2) → verify: reviewed by one other member

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 → US1 → US2 → US3. T004 blocks T009; T008 blocks T009; T009 blocks T016; T016 blocks T017.
- US2 changes only `grading.rules.ts` (and adds tests); it can be done by a second person while US3's tests are written.
- T015 needs the submission endpoint of feature 007 (its T036). Everything else needs only the factories.

### Parallel opportunities

- T005, T006, T007 (and later T010, T011, T013, T014, T015) are in different files or independent parts and can be written at the same time.
- The rules (T008, T012) and the input loader (T004) are independent of each other.

## Implementation Strategy

1. Setup, Foundational, US1: `grade(attemptId)` produces correct rows for choice questions (demo: call it from a test or the Node console, then quickstart query Q).
2. US2: fill in the blank; from here every seed question is graded.
3. US3: the sweep and the job; from here nothing has to call grading, and the quickstart runs as written.

The feature is small (21 tasks); its risk is in the correctness of the rules, so the table of T005 and T010 deserves the review time.

## Acceptance scenarios and their tests

| Story | Scenario | Test |
|---|---|---|
| US1 | 1 result rows | `grading.service.spec.ts` "graded"; `grading-flow.api-spec.ts` |
| US1 | 2 submitted automatically | `grading.service.spec.ts` "auto_submitted" |
| US1 | 3 unanswered | `grading.rules.spec.ts` "no response", "both null"; `grading.service.spec.ts` "no response at all" |
| US1 | 4 decimals | `grading.rules.spec.ts` "2.50, 0.25"; `grading.service.spec.ts` "2.75" |
| US1 | 5 frozen version | `grading-input.spec.ts` "after version 2"; `grading.service.spec.ts` "retired" |
| US1 | 6 triggered twice | `grading.service.spec.ts` "already_graded"; `grading-concurrency.api-spec.ts` |
| US1 | 7 in progress | `grading.service.spec.ts` "skipped"; `grading-sweep.spec.ts` |
| US1 | 8 within 30 seconds | `grading.job.spec.ts` "interval"; quickstart.md part E step 1 (T020) |
| US1 | 9 immutable | `grading.service.spec.ts` "refused" |
| US2 | 1 case off, spaces on | `grading.rules.spec.ts` table; `grading.service.spec.ts` "fill-in" |
| US2 | 2 case on | `grading.rules.spec.ts` table |
| US2 | 3 spaces on and off | `grading.rules.spec.ts` table "daily scrum" |
| US2 | 4 several accepted answers | `grading.rules.spec.ts` "stand-up / standup" |
| US2 | 5 no match | `grading.rules.spec.ts` "Scrum master"; `grading.service.spec.ts` |
| US2 | 6 empty or spaces only | `grading.rules.spec.ts` "empty", "spaces only" |
| US2 | 7 accented letters | `grading.rules.spec.ts` "Hà Nội NFC / NFD" |
| US2 | 8 frozen rules | `grading.service.spec.ts` "newer version with match case on" |
| US3 | 1 all wrong is zero | `grading-sweep.spec.ts` "total 0.00" |
| US3 | 2 not graded has no result | `grading-sweep.spec.ts` "no row" |
| US3 | 3 cancelled | `grading-sweep.spec.ts` "cancelled" |
| US3 | 4 one fault does not stop the others | `grading-sweep.spec.ts` "failed 1", "next run" |
| US3 | 5 after a restart | `grading.job.spec.ts` "tick at start"; quickstart.md part C (T020) |
| US3 | 6 submission unaffected | `grading-flow.api-spec.ts` "stub throws" |
| US3 | 7 mark per question, total = sum | `grading.service.spec.ts`; `grading-performance.api-spec.ts` (rule `results_marks_consistent` not raised); quickstart.md part D step 6 |
| US3 | 8 30 × 20 within 60 seconds | `grading-performance.api-spec.ts` |
| – | FR-019 nothing shown or notified | `grading-flow.api-spec.ts` "no mark in student responses", "no notification" |
| – | FR-020 no answers in logs | `grading.service.spec.ts` "logger" |
