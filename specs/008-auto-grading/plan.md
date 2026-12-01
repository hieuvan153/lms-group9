# Implementation Plan: Automatic grading

**Branch**: `008-auto-grading` | **Date**: 2026-11-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/008-auto-grading/spec.md`

**Status**: Approved by the Product Owner and the Tech Lead on 24 Nov 2026, together with the specification. A later change of this plan is made by pull request and named in a dated section at its end.

## Summary

Add to the module `results` the `GradingService` of Sequence 5 and a small timer, `GradingJob`. Every 10 seconds the job asks for the finalized attempts that have no result and grades each one in its own transaction: read the items of the assessment with the frozen question versions and their keys, read the responses, compute a mark per item with pure functions, and insert one `results` row (version 1, basis `auto`, no author, unpublished) with its `result_item_marks`. The database guarantees the rest: one version 1 per attempt (`uq_results_version`), no result for an attempt in progress (`results_attempt_finalized`), a mark for every item and a matching total at COMMIT (`results_marks_consistent`), a valid marking basis, and immutability. There is no endpoint and no screen; lecturers see results in feature 009.

Decided 14 Nov 2026 (see the last section): the job never grades a cancelled attempt and nothing writes `results.status = 'cancelled'` (D7); multiple-answer questions are graded by one more branch of the same rule once the database change SCR-1 is merged (D8).

## Technical Context

**Language/Version**: TypeScript on Node.js 24 LTS (as feature 001)

**Primary Dependencies**: from 001. Nothing new (the timer is `setInterval`; decimal arithmetic uses the `Decimal` type that ships with Prisma).

**Storage**: PostgreSQL 18; tables written: `results`, `result_item_marks`; read: `attempts`, `responses`, `assessment_items`, `question_versions`, `question_options`, `question_accepted_answers` (and, for D8, the table of ticked options proposed in SCR-1)

**Testing**: Jest unit tests beside the code (pure rules without a database; service and job against the real database), one API test in `backend/test/results` that goes through the submission endpoint of feature 007

**Target Platform**: as feature 001

**Project Type**: Web application (API only in this feature)

**Performance Goals**: a result within 60 seconds of finalization, also for 30 attempts of 20 questions finalized together (FR-016, SC-001, SC-006; one bound since 22 Nov 2026). One attempt needs four reads and two inserts (five reads once D8 is built).

**Constraints**: `results` may depend on `attempts`, `notifications`, `auth`, `policy`, `prisma` (Architecture 3.3); this feature needs only `prisma` and reads the tables of other modules through it (one owner writes, others read). `attempts` does not call `results`. No schema change for the three existing question types; the multiple-answer type (D8) needs the schema change request SCR-1 of `specs/005-question-bank/plan.md`, which the database owner makes in the SQL scripts, not this feature. Answers and keys are never logged.

**Scale/Scope**: 0 endpoints, 1 timer job, 0 screens, 27 tasks (T022 to T027 waited for SCR-1, merged on 28 Nov 2026)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Result |
|---|---|
| I. Requirements come first | Pass. Implements US-5.1, F5.1, BR8, ER9 and the answers of 13 and 14 Nov 2026 (A3, C3, C20 to C22, E1). No open clarification; the five assumptions of the first draft are confirmed. |
| II. The database guards data, the application guards access | Pass. "Once", "only finalized", "mark for every item", "total = sum", "valid marking basis" and immutability are left to the rules listed below. The service computes the marks, which is not a data rule but the feature itself. Skipping cancelled attempts is a check of the service, because the database refuses a result only for an attempt in progress (D7). There is no access to guard: no endpoint. |
| III. Simplicity first | Pass. Pure functions for the rules, one service operation, one sweep, one timer. No new dependency, no queue, no event bus between `attempts` and `results`. |
| IV. Think before coding | Pass. The one deviation from Sequence 5 (who triggers grading) is reasoned in D4 and in research.md. |
| V. Surgical changes | Pass. Outside `results` only: `env.ts`, `.env.example` and `docker-compose.yml` (one setting), `factories.ts`, the Jest set-up (job off). |
| VI. Goal-driven, test-first work | Pass. Every scenario maps to a test at the end of tasks.md; the matching rules have a table-driven test of at least 40 cases. |

Re-check after design: no violation.

## Project Structure

### Documentation (this feature)

```text
specs/008-auto-grading/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md, tasks.md
├── contracts/api.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
.env.example                               CHANGED: GRADING_INTERVAL_MS
docker-compose.yml                         CHANGED: GRADING_INTERVAL_MS in the environment list of the service api
backend/
├── src/
│   ├── config/env.ts                      CHANGED: GRADING_INTERVAL_MS (default 10000; 0 = job off)
│   └── results/
│       ├── results.module.ts              CHANGED: provides GradingService, GradingJob; exports GradingService
│       ├── grading.rules.ts               pure functions: normalizeAnswer, matchesAccepted, gradeItem
│       ├── grading.rules.spec.ts          table-driven cases
│       ├── grading-input.ts               loadGradingInput(tx, attemptId): items with frozen keys, responses
│       ├── grading-input.spec.ts
│       ├── grading.service.ts             GradingService: grade(attemptId), gradePending(limit)
│       ├── grading.service.spec.ts, grading-sweep.spec.ts
│       ├── grading.job.ts                 GradingJob: start(), stop(), tick()
│       └── grading.job.spec.ts
└── test/
    ├── helpers/factories.ts               CHANGED: finalizeAttemptRow, createFinalizedAttempt
    ├── helpers/global-setup.ts            CHANGED: GRADING_INTERVAL_MS=0 for the Jest runs
    └── results/grading-flow.api-spec.ts, grading-concurrency.api-spec.ts, grading-performance.api-spec.ts
```

No file under `frontend/` or `e2e/` changes.

**Structure Decision**: inside the existing module `results`. The matching rules are a file of pure functions so that they can be tested exhaustively without a database; reading the input is one file; the service ties them together.

## Design decisions

### D1. Design classes

| Class | Operations of Sequence 5 | Added |
|---|---|---|
| `GradingService` | `grade(attemptId)`: "create(Result v1, unpublished): graded against the delivered versions" | `gradePending(limit)` |
| `GradingJob` | the `Scheduler` lifeline with `gradePending()`, since 23 Nov 2026 (before, the diagram let `AttemptsService` call `grade`) | `start()`, `stop()`, `tick()` |

`grade(attemptId)` returns `'graded' | 'already_graded' | 'skipped'` instead of the Result object of the diagram: the caller is a job that only counts.

### D2. The rules (`grading.rules.ts`, no database, no framework)

```ts
type FrozenKey =
  | { questionType: 'single_choice' | 'true_false'; correctOptionId: string }
  | { questionType: 'fill_blank'; acceptedAnswers: string[]; caseSensitive: boolean; normalizeWhitespace: boolean };

type Answer = { selectedOptionId: string | null; textAnswer: string | null } | undefined;   // undefined = no response row

normalizeAnswer(text: string, rules: { caseSensitive: boolean; normalizeWhitespace: boolean }): string
matchesAccepted(text: string, key: FrozenKey & { questionType: 'fill_blank' }): boolean
gradeItem(key: FrozenKey, answer: Answer, maxMark: Decimal): Decimal      // maxMark or 0
```

- `normalizeAnswer`, in this order: (1) `text.normalize('NFC')` always (FR-008); (2) when `normalizeWhitespace`: `trim()` and replace every run matching `/\s+/` by one space (FR-006); (3) when not `caseSensitive`: `toLowerCase()` (the locale-independent form, FR-007).
- `matchesAccepted`: true when `normalizeAnswer(text)` equals `normalizeAnswer(accepted)` for at least one accepted answer. Both sides are normalized with the same rules.
- `gradeItem`:
  - a `questionType` other than the three of `FrozenKey` → throws `Unsupported question type` (the type name only, no content). This is tested first, before the answer is looked at;
  - no answer, or both fields null → 0 (FR-009);
  - `single_choice`, `true_false`: `selectedOptionId === correctOptionId` → `maxMark`, else 0 (FR-004);
  - `fill_blank`: `textAnswer` null → 0; `matchesAccepted(textAnswer, key)` → `maxMark`, else 0 (FR-005). A text that is empty after trimming never matches, because an accepted answer has at least one character.
- No partial marks, no rounding: the result is the item's `max_mark` itself or `Decimal(0)` (FR-010; decided 14 Nov 2026, C20).
- Why the first branch (added 14 Nov 2026): `loadGradingInput` copies the type of the version into the key unchanged, so a question of a type that the rules do not know yet never receives a mark, not even 0 for an empty-looking answer: `grade` throws, the attempt stays "not graded" and is taken again at the next run (D4). This matters while D8 is not built, because a wrong result could never be changed afterwards.

### D3. Grading one attempt (`GradingService.grade(attemptId)`)

One `prisma.transaction`:

1. Read the attempt (`status`, `assessment_id`). Status other than `submitted` or `auto_submitted` → return `'skipped'` (FR-002). For `cancelled` this check is the only guard (D7).
2. A `results` row for the attempt exists → return `'already_graded'`.
3. `loadGradingInput(tx, attemptId)` (`grading-input.ts`), four reads:
   - `assessment_items` of the assessment: `id`, `max_mark`, `question_version_id`, with the `question_type`, `case_sensitive`, `normalize_whitespace` of that version;
   - the correct option of each of those versions: `question_options` with `is_correct = true`;
   - the `question_accepted_answers` of those versions;
   - the `responses` of the attempt.
   The versions are the ones referenced by the items, that is the versions frozen at publication (FR-003); their state (approved or retired) is not looked at.
4. For every item: `awarded = gradeItem(key, answer, max_mark)`. `total` = sum of the awarded marks with `Decimal.add` (FR-011).
5. Insert `results`: `attempt_id`, `version_no: 1`, `status: 'graded'`, `total_marks: total`, `basis: 'auto'`, `created_by: null`; no `change_reason`, no review or publication fields (FR-012).
6. Insert one `result_item_marks` row per item (`createMany`): `result_id`, `assessment_item_id`, `awarded_mark`, `marking_version_id` = the item's `question_version_id`.
7. COMMIT. The deferred rule `results_marks_consistent` checks that every item has a mark and that the total is the sum.

Errors: `ruleIdOf(error) === 'uq_results_version'` → another run graded the attempt in the same instant: return `'already_graded'` (FR-013). Every other error is thrown to the caller.

Nothing else is written: no notification (the result is not visible until publication, FR-019) and no audit row (spec assumption).

### D4. Who triggers grading (`gradePending` and `GradingJob`)

- `gradePending(limit = 200)`: select the ids of attempts with `status IN ('submitted', 'auto_submitted')` that have no `results` row, ordered by `finalized_at`, at most `limit`; call `grade(id)` for each, one after the other; an error of one attempt is caught, logged with the attempt id and the error message (never answers or keys, FR-020) and counted; return `{ graded, failed }`.
- `GradingJob` (`grading.job.ts`): the same shape as `AutoSubmitJob` of feature 007. On module start, when `GRADING_INTERVAL_MS` > 0, run `tick()` once and then every `GRADING_INTERVAL_MS` (default 10,000); `tick()` returns at once while the previous one runs, calls `gradePending()`, logs the counts when they are not zero, catches and logs every error; on module stop the timer is cleared. The Jest runs set the interval to 0 and call the service directly.
- **Why a sweep and not a call from the submission** (deviation from Sequence 5):
  1. Architecture 3.3: `results` may depend on `attempts`, never the reverse; `AttemptsService` cannot call `GradingService`.
  2. Fault isolation (FR-017): if grading ran inside the submission transaction, a grading fault would undo the submission.
  3. Completeness (FR-018): "finalized and without result" is the work list. An attempt whose grading failed, or that was finalized just before a crash, is found again at the next tick without any bookkeeping.
- Timing: a result exists at most one interval (10 seconds) plus the grading time after the finalization; FR-016 allows 60 seconds. After a start of the API the first tick runs at once.
- Several API processes, or a tick overlapping a direct call: both may pick the same attempt; `uq_results_version` lets one insert win and the other returns `'already_graded'`.
- The select scans `attempts` (no index starts with `status`). At the size of this project (some thousands of attempts) this is a few milliseconds every 10 seconds; the existing index `uq_results_version` serves the "no result" test.

### D5. Decimals

`max_mark` is `numeric(6,2)` and `total_marks` `numeric(7,2)`; Prisma returns them as `Decimal`. Marks are never converted to JavaScript numbers in this feature: an awarded mark is the item's `Decimal` or `Decimal(0)`, and the total is their `Decimal` sum, so `2.50 + 0.25` is exactly `2.75`.

### D6. What later features find

- Feature 009 reads results (through the views `v_current_results`, `v_published_results`, `v_assessment_scores`) and publishes them; an attempt without a result is "not graded"; the result of a cancelled attempt does not count (D7).
- Feature 010 adds versions 2 and higher (review, regrade); it never changes version 1. It cancels attempts (its cancellation exception) but writes no result for that: no feature writes the result state `cancelled` (D7).
- `GradingService` is exported from `ResultsModule`; `gradeItem` and `loadGradingInput` are what a regrade of feature 010 re-uses with another marking version.

### D7. Cancelled attempts (decided 14 Nov 2026, E1)

No code of this feature, and no code of any other feature, writes `results.status = 'cancelled'`. The enum value and the branch of `ck_results_total` for it (a result with status `cancelled` has no `total_marks`) stay in the schema, unused. "Cancelled" is a property of the attempt (`attempts.status = 'cancelled'`); the readers in module `results` (features 009 and 010) derive from it that a result does not count: not shown as a score, not exported, not eligible for review or correction, ignored when the highest attempt is chosen. `results` reading `attempts` is an allowed dependency (Architecture 3.3).

What the database does and does not check (read from `database/02_business_rules.sql` and `01_schema.sql`):

- `results_attempt_finalized` (trigger `results_guard`) refuses a result only when the attempt is `in_progress`. A result for an attempt with status `cancelled` would be accepted. "A cancelled attempt is not graded" is therefore a check of this feature: step 1 of D3 and the selection of D4.
- `attempts_status_transition` allows `in_progress>cancelled`, `submitted>cancelled` and `auto_submitted>cancelled`, and no change away from `cancelled`. A cancelled attempt never becomes gradable again.
- `results_immutable` covers `status` and `total_marks`, and `results_no_delete` forbids deletion: a result that exists when its attempt is cancelled can be neither changed nor removed.
- `results_marks_consistent` checks only results with status `graded`.

What the job does:

| Case | How it arises | What grading does | Rows afterwards |
|---|---|---|---|
| Cancelled before grading | an attempt in progress is cancelled (cancelled assessment, feature 007; cancellation exception, feature 010), or a finalized attempt is cancelled before the next tick | `gradePending` does not select it; `grade(attemptId)` returns `'skipped'` | no `results` row, now or later |
| Cancelled after grading | cancellation exception of feature 010 on a graded attempt | nothing: the attempt is no longer selected, and `grade(attemptId)` returns `'skipped'`. No version is added and nothing is updated | version 1 unchanged (`status` `graded`, its `total_marks` and item marks); it does not count because the attempt is cancelled |
| Cancelled while being graded | the cancellation commits between step 1 and the COMMIT of D3 | the insert is accepted (the database refuses only `in_progress`) | as "cancelled after grading" |

No row lock is taken to close the third case: its end state is the second case, which every reader must handle anyway.

For the readers: `v_assessment_scores` and `v_published_assessment_scores` already count only attempts with status `submitted` or `auto_submitted`, so a cancelled attempt never supplies the selected score. `v_current_results` and `v_published_results` do not look at the attempt; code that reads them joins `attempts` and tests the status (contracts/api.md shows the select).

### D8. Multiple-answer questions (decided 14 Nov 2026, C3; after SCR-1, merged on 28 Nov 2026)

Status on 1 Dec 2026: SCR-1 is merged into `main` (28 Nov 2026, pull request #27). The text of this section is kept as it was written before the merge.

The present schema cannot store this type. The change is requested once, as SCR-1 in `specs/005-question-bank/plan.md` (section "Schema change request"), and is not restated here. Grading uses three things of it: the value `multiple_choice` of `question_type`; versions of that type with one or more `question_options` rows marked `is_correct`; and the table `response_options (attempt_id, assessment_item_id, option_id)` with the options a student ticked. These names are a proposal until the database change is merged; if they change, this section and tasks T022 to T027 follow them. Stories 1 to 3 need none of it and are built now.

Marking (FR-021): the full mark when the set of ticked options equals the set of correct options of the frozen version, otherwise 0. Nothing ticked scores 0. No partial mark (C20).

Additions, all in existing files:

- `grading.rules.ts`: `FrozenKey` gets the member `{ questionType: 'multiple_choice'; correctOptionIds: string[] }`; `Answer` gets `selectedOptionIds: string[]` (empty for the other types and when nothing is ticked). New branch of `gradeItem`: no response row → 0; `selectedOptionIds` and `correctOptionIds` have the same length and every correct id is among the ticked ids → `maxMark`; else 0. Both lists hold distinct ids (primary keys of `question_options` and of `response_options`), so this is set equality. An empty selection gives 0 because a version of this type has at least one correct option. The branch looks only at `selectedOptionIds`: by SCR-1 the `responses` row of such an answer has both columns NULL and the ticks are its option rows, so the rule "both fields null → 0" of D2 belongs to the three existing types only and is applied after the type is known.
- `grading-input.ts`: the read of the correct options already returns every `question_options` row with `is_correct = true` of the frozen versions; for a `multiple_choice` version all of them become `correctOptionIds`. One more read: the `response_options` rows of the attempt (`assessment_item_id`, `option_id`), grouped by item into `selectedOptionIds`. Five reads instead of four.
- Nothing else changes: the steps of D3, the rows written, `marking_version_id` (the item's frozen version) and the database rules are the same for an item of this type.

Order: SCR-1 merged and the Prisma schema introspected again → features 005 and 007 can create and answer such questions → T022 to T027. If a multiple-answer question reaches a published assessment before T025 and T026 are deployed, `gradeItem` throws for it (D2), its attempts stay "not graded", and the first run after the deployment grades them.

## Database rules and API errors

There is no endpoint, so nothing is mapped to an HTTP answer and no message is added to `rule-messages.ts`. Rules that the inserts of this feature meet:

| Rule id | Meaning | Handling |
|---|---|---|
| `uq_results_version` | UNIQUE (`attempt_id`, `version_no`): one version 1 per attempt | caught in `grade`: `'already_graded'` |
| `results_attempt_finalized` | a result only for an attempt that is not in progress (`cancelled` is not refused by the database: D7) | never raised (step 1 skips attempts in progress); if raised, logged by `gradePending` |
| `results_marks_consistent` (deferred, at COMMIT) | a graded result has a mark for every item of the assessment and `total_marks` equals their sum | a defect if raised; logged, the attempt is retried at the next tick |
| `result_item_marks_valid` | item belongs to the attempt's assessment; mark ≤ `max_mark`; marking version belongs to the item's question | a defect if raised |
| `result_item_marks_marking_basis` | marking version = the version delivered in the item (or the corrected version of a regrade decision) | a defect if raised |
| `ck_results_total`, `ck_results_actor`, `ck_results_reason`, `ck_results_regrade`, `ck_results_review`, `ck_result_item_marks_mark` | graded ⇔ total set (a `cancelled` result would have none; never written, D7); `auto` may have no author; version 1 needs no reason | satisfied by the values of D3 |
| `results_immutable`, `results_no_delete`, `result_item_marks_append_only` | results and marks are never changed or deleted | not touched by this feature; shown in the tests of FR-015 |

## Test approach

| Level | What | Where |
|---|---|---|
| Unit, no database | `normalizeAnswer`, `matchesAccepted`, `gradeItem`: a table of at least 40 cases: both choice types (correct, wrong, none); fill in the blank under the four rule combinations with leading, trailing and inner spaces, tabs, line breaks, case, several accepted answers, empty text, composed and decomposed accents; decimal marks; an unknown question type throws. After SCR-1: at least 8 cases of multiple answers (exact set, subset, superset, disjoint, nothing ticked, no response, one correct option, order of ticks) | `backend/src/results/grading.rules.spec.ts` |
| Unit, real database | `loadGradingInput` (frozen version, also after a newer version is approved and the frozen one retired); `grade`: the rows written, unanswered items, all wrong, decimals, in progress and cancelled skipped, an attempt cancelled after grading keeps its row unchanged and gets nothing new, no `results` row with status `cancelled` exists, second call, immutability; `gradePending`: selection, order, one failure does not stop the others, retry; after SCR-1: the input and the result of an attempt with a multiple-answer item; `GradingJob`: interval, not re-entrant, survives an error, first tick at start | `backend/src/results/*.spec.ts` |
| API | a student submits through `POST /api/attempts/:id/submit` (feature 007) and `gradePending()` produces the expected result; the submission succeeds while grading is made to fail; grading triggered at the same moment 20 times gives one result; 30 attempts of 20 questions within 60 seconds | `backend/test/results/*.api-spec.ts` |
| Manual | result rows after the quickstart of feature 007; grading held back and released; an attempt cancelled after grading; after SCR-1 a multiple-answer question. Parts A to E are what the Sprint 2 review shows (decided 14 Nov 2026, C22) | quickstart.md |

Fixtures are built with the factories of features 005 to 007 plus `createFinalizedAttempt`; attempts are finalized by direct SQL where the HTTP path is not what is tested.

## Complexity Tracking

Accepted for the MVP on 22 Nov 2026 (`Questions_Human.md` F13): the data rules below are kept by the application only, although principle II puts data rules in the database. Everything else: no violation.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| No result is written for an attempt that is cancelled: `GradingService` reads the state of the attempt and skips it (D7); the database would accept the row, and a cancellation that commits between the read and the insert is accepted | The result of a cancelled attempt does not count (BR8, decision of 14 Nov 2026) and "cancelled" is read from the attempt, so a stray result changes nothing that a user sees | A trigger on `results` that reads `attempts.status`: a schema change, and it would also have to allow the regrade rows of feature 010 |

## Open questions

1. **Sequence 5** shows `AttemptsService → GradingService.grade(attemptId)` and a returned "Result v1". The plan keeps `GradingService.grade(attemptId)` but lets `GradingJob` call it (D4). The diagram should draw a `GradingJob` (or the `Scheduler`) lifeline calling `GradingService`, after the finalization, outside the submission. Done on 23 Nov 2026: Sequence 5 shows the `Scheduler` calling `gradePending()` every 10 seconds.
2. **Showing grading in the Sprint 2 review**: resolved 14 Nov 2026 (C22). The review shows the result rows with the queries of quickstart.md; `GET /api/assessments/:id/results` of feature 009 is not pulled forward.
3. **Interval of 10 seconds** is a setting (`GRADING_INTERVAL_MS`); 30 seconds would still meet the 60 seconds of FR-016, with less margin for a busy tick.
4. **Cancelled attempts and the result state `cancelled`**: resolved 14 Nov 2026 (E1), see D7. Nothing writes that state; an attempt cancelled after it was graded keeps its automatic result, which does not count.
5. **Audit**: no `audit_logs` row per automatic result (spec assumption). If NFR7 ("changes to results are logged") is read to include the automatic first version, one insert in step 5 of D3 adds it.
6. **For the database owner: SCR-1.** Story 4 (D8) cannot be built until SCR-1 of `specs/005-question-bank/plan.md` is merged into the SQL scripts. Grading needs from it the enum value, several correct options per version of the new type, and the table of ticked options keyed by attempt and item.
7. **For the database owner: `result_status` value `cancelled`.** After E1 nothing writes it. It can stay; removing it would also remove the `cancelled` branch of `ck_results_total` and the test `status = 'graded'` in the two score views. Not requested by this feature.

## Decisions of 14 Nov 2026

From `Questions_Human.md`. Two answers change the design:

1. **E1 (open question 4): "cancelled" is derived when results are read.** Nothing writes `results.status = 'cancelled'`; the job skips cancelled attempts and does nothing for an attempt cancelled after grading. The sentence of D6 that expected feature 010 to write the state is removed. Details and the three cases in D7. No code changes against the first draft; the tests of T006 and T013 gain the cancelled cases.
2. **C3 (marking part): a fourth question type, multiple answers.** All or nothing on the set of ticked options, read from the table proposed in SCR-1. Design in D8, tasks T022 to T027, all marked `(blocked by SCR-1)`. To keep the three existing types safe meanwhile, `gradeItem` throws on a type it does not know (D2, T005, T008).

Answered as assumed, no change: C20 (full marks or zero), C21 (trim and collapse only when "ignore extra spaces" is on; accents match), C22 (open question 2: the review shows the queries of quickstart.md). A3 (grading as a separate job) was applied on 13 Nov.

## Changes of 22 Nov 2026 (Sprint 1 as built)

Sprint 1 is on `main`. The points below bring this plan in line with that code and correct two tasks that contradicted this plan or the database. The shared list is in `specs/README.md`, "As built after Sprint 1". No requirement or criterion changes.

- **Environment.** `GRADING_INTERVAL_MS` is also added to the `environment` list of the service `api` in `docker-compose.yml`. Compose passes only the variables listed there; without the entry, part C of quickstart.md (stop the job with `GRADING_INTERVAL_MS=0` in `.env`, restart `api`) cannot work. (T001)
- **Finalized attempts in tests.** T002 described `finalizeAttemptRow` as a direct update of the status, also to `auto_submitted`. The trigger `attempts_guard` refuses `auto_submitted` before the deadline of the attempt (`attempts_status_transition`), the deadline of an attempt cannot be moved (`attempts_deadline_locked`), and responses are refused after the deadline. The factory therefore builds an auto-submitted attempt in the order the database allows: an assessment that closes a few seconds after the start, the responses first, then the wait for the deadline, then the update. `submitted` and `cancelled` need no wait. (T002)
- **Fill in the blank before its rule exists.** T008 let `gradeItem` return 0 for a fill-in-the-blank answer until T012. D2 says the opposite for every type the rules do not know yet: it throws, the attempt stays "not graded" and is taken again later, because a result, once written, is never changed. The seed quiz has a fill-in-the-blank question, so a zero written between T008 and T012 would be a wrong permanent mark. T008 now throws for `fill_blank` until T012 adds the branch. (T008)
- **Test factories.** Named and shaped like those of Sprint 1 (`createFinalizedAttempt(db, { … })`). T002 writes by itself the rows that the factories of 005 do not offer: a key given by the test, the two matching flags of a fill-in-the-blank version, an approved version 2 next to a retired version 1.
- **Decimal.** The import is `Prisma.Decimal` from the generated client (`backend/src/generated/prisma/client.js`), as the other modules import `Prisma`.
- **Raw statements and rule ids.** D3 relies on `ruleIdOf` returning `uq_results_version` for a unique violation raised through a raw statement; T006 already repeats the race, and 007 T004 proves the branch of `ruleIdOf` against the real database.
- **With a coding assistant.** This feature has no screen; the skill `karpathy-guidelines` applies to its code tasks (`docs/process/working-with-specs.md`, section 3). The pure rules of D2 are the place where "minimum code" matters most: one function per type, no option that no criterion asks for.

## Decisions of 22 Nov 2026 (sprint planning)

`Questions_Human.md`, section F: F9 sets one bound of 60 seconds for the time to a result (spec SC-001); the job interval of 10 seconds (D4) already meets it. F13 records the application-only rule of D7 in "Complexity Tracking". F4: at most 5 options per multiple-answers question; D8 is unchanged. F10: no code task before SRS version 2 has the UC numbers (tasks.md, "Format").
