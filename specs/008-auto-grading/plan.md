# Implementation Plan: Automatic grading

**Branch**: `008-auto-grading` | **Date**: 2026-11-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/008-auto-grading/spec.md`

## Summary

Add to the module `results` the `GradingService` of Sequence 5 and a small timer, `GradingJob`. Every 10 seconds the job asks for the finalized attempts that have no result and grades each one in its own transaction: read the items of the assessment with the frozen question versions and their keys, read the responses, compute a mark per item with pure functions, and insert one `results` row (version 1, basis `auto`, no author, unpublished) with its `result_item_marks`. The database guarantees the rest: one version 1 per attempt (`uq_results_version`), only finalized attempts (`results_attempt_finalized`), a mark for every item and a matching total at COMMIT (`results_marks_consistent`), a valid marking basis, and immutability. There is no endpoint and no screen; lecturers see results in feature 009.

## Technical Context

**Language/Version**: TypeScript on Node.js 24 LTS (as feature 001)

**Primary Dependencies**: from 001. Nothing new (the timer is `setInterval`; decimal arithmetic uses the `Decimal` type that ships with Prisma).

**Storage**: PostgreSQL 18; tables written: `results`, `result_item_marks`; read: `attempts`, `responses`, `assessment_items`, `question_versions`, `question_options`, `question_accepted_answers`

**Testing**: Jest unit tests beside the code (pure rules without a database; service and job against the real database), one API test in `backend/test/results` that goes through the submission endpoint of feature 007

**Target Platform**: as feature 001

**Project Type**: Web application (API only in this feature)

**Performance Goals**: a result within 30 seconds of finalization (FR-016); 30 attempts of 20 questions graded within 60 seconds (SC-006). One attempt needs four reads and two inserts.

**Constraints**: `results` may depend on `attempts`, `notifications`, `auth`, `policy`, `prisma` (Architecture 3.3); this feature needs only `prisma` and reads the tables of other modules through it (one owner writes, others read). `attempts` does not call `results`. No schema change. Answers and keys are never logged.

**Scale/Scope**: 0 endpoints, 1 timer job, 0 screens, 21 tasks

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Result |
|---|---|
| I. Requirements come first | Pass. Implements US-5.1, F5.1, BR8, ER9. No open clarification; five assumptions are listed in the spec for confirmation. |
| II. The database guards data, the application guards access | Pass. "Once", "only finalized", "mark for every item", "total = sum", "valid marking basis" and immutability are left to the rules listed below. The service computes the marks, which is not a data rule but the feature itself. There is no access to guard: no endpoint. |
| III. Simplicity first | Pass. Pure functions for the rules, one service operation, one sweep, one timer. No new dependency, no queue, no event bus between `attempts` and `results`. |
| IV. Think before coding | Pass. The one deviation from Sequence 5 (who triggers grading) is reasoned in D4 and in research.md. |
| V. Surgical changes | Pass. Outside `results` only: `env.ts` and `.env.example` (one setting), `factories.ts`, the Jest set-up (job off). |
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
    ├── helpers/factories.ts               CHANGED: finalizeAttemptRow, makeFinalizedAttempt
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
| `GradingJob` | not drawn (the diagram lets `AttemptsService` call `grade`) | `start()`, `stop()`, `tick()` |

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
  - no answer, or both fields null → 0 (FR-009);
  - `single_choice`, `true_false`: `selectedOptionId === correctOptionId` → `maxMark`, else 0 (FR-004);
  - `fill_blank`: `textAnswer` null → 0; `matchesAccepted(textAnswer, key)` → `maxMark`, else 0 (FR-005). A text that is empty after trimming never matches, because an accepted answer has at least one character.
- No partial marks, no rounding: the result is the item's `max_mark` itself or `Decimal(0)` (FR-010).

### D3. Grading one attempt (`GradingService.grade(attemptId)`)

One `prisma.transaction`:

1. Read the attempt (`status`, `assessment_id`). Status other than `submitted` or `auto_submitted` → return `'skipped'` (FR-002).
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
- Timing: a result exists at most one interval (10 seconds) plus the grading time after the finalization; FR-016 allows 30 seconds. After a start of the API the first tick runs at once.
- Several API processes, or a tick overlapping a direct call: both may pick the same attempt; `uq_results_version` lets one insert win and the other returns `'already_graded'`.
- The select scans `attempts` (no index starts with `status`). At the size of this project (some thousands of attempts) this is a few milliseconds every 10 seconds; the existing index `uq_results_version` serves the "no result" test.

### D5. Decimals

`max_mark` is `numeric(6,2)` and `total_marks` `numeric(7,2)`; Prisma returns them as `Decimal`. Marks are never converted to JavaScript numbers in this feature: an awarded mark is the item's `Decimal` or `Decimal(0)`, and the total is their `Decimal` sum, so `2.50 + 0.25` is exactly `2.75`.

### D6. What later features find

- Feature 009 reads results (through the views `v_current_results`, `v_published_results`, `v_assessment_scores`) and publishes them; an attempt without a result is "not graded".
- Feature 010 adds versions 2 and higher (review, regrade) and the result state `cancelled`; it never changes version 1.
- `GradingService` is exported from `ResultsModule`; `gradeItem` and `loadGradingInput` are what a regrade of feature 010 re-uses with another marking version.

## Database rules and API errors

There is no endpoint, so nothing is mapped to an HTTP answer and no message is added to `rule-messages.ts`. Rules that the inserts of this feature meet:

| Rule id | Meaning | Handling |
|---|---|---|
| `uq_results_version` | UNIQUE (`attempt_id`, `version_no`): one version 1 per attempt | caught in `grade`: `'already_graded'` |
| `results_attempt_finalized` | a result only for an attempt that is not in progress | never raised (step 1 skips attempts in progress); if raised, logged by `gradePending` |
| `results_marks_consistent` (deferred, at COMMIT) | a graded result has a mark for every item of the assessment and `total_marks` equals their sum | a defect if raised; logged, the attempt is retried at the next tick |
| `result_item_marks_valid` | item belongs to the attempt's assessment; mark ≤ `max_mark`; marking version belongs to the item's question | a defect if raised |
| `result_item_marks_marking_basis` | marking version = the version delivered in the item (or the corrected version of a regrade decision) | a defect if raised |
| `ck_results_total`, `ck_results_actor`, `ck_results_reason`, `ck_results_regrade`, `ck_results_review`, `ck_result_item_marks_mark` | graded ⇔ total set; `auto` may have no author; version 1 needs no reason | satisfied by the values of D3 |
| `results_immutable`, `results_no_delete`, `result_item_marks_append_only` | results and marks are never changed or deleted | not touched by this feature; shown in the tests of FR-015 |

## Test approach

| Level | What | Where |
|---|---|---|
| Unit, no database | `normalizeAnswer`, `matchesAccepted`, `gradeItem`: a table of at least 40 cases: both choice types (correct, wrong, none); fill in the blank under the four rule combinations with leading, trailing and inner spaces, tabs, line breaks, case, several accepted answers, empty text, composed and decomposed accents; decimal marks | `backend/src/results/grading.rules.spec.ts` |
| Unit, real database | `loadGradingInput` (frozen version, also after a newer version is approved and the frozen one retired); `grade`: the rows written, unanswered items, all wrong, decimals, in progress and cancelled skipped, second call, immutability; `gradePending`: selection, order, one failure does not stop the others, retry; `GradingJob`: interval, not re-entrant, survives an error, first tick at start | `backend/src/results/*.spec.ts` |
| API | a student submits through `POST /api/attempts/:id/submit` (feature 007) and `gradePending()` produces the expected result; the submission succeeds while grading is made to fail; grading triggered at the same moment 20 times gives one result; 30 attempts of 20 questions within 60 seconds | `backend/test/results/*.api-spec.ts` |
| Manual | result rows after the quickstart of feature 007; grading held back and released | quickstart.md |

Fixtures are built with the factories of features 005 to 007 plus `makeFinalizedAttempt`; attempts are finalized by direct SQL where the HTTP path is not what is tested.

## Complexity Tracking

No violation of the constitution; nothing to justify.

## Open questions

1. **Sequence 5** shows `AttemptsService → GradingService.grade(attemptId)` and a returned "Result v1". The plan keeps `GradingService.grade(attemptId)` but lets `GradingJob` call it (D4). The diagram should draw a `GradingJob` (or the `Scheduler`) lifeline calling `GradingService`, after the finalization, outside the submission.
2. **Showing grading in the Sprint 2 review**: without feature 009 there is no screen. Options: show the result rows with the queries of quickstart.md, or pull `GET /api/assessments/:id/results` of feature 009 forward. The Product Owner decides.
3. **Interval of 10 seconds** is a setting (`GRADING_INTERVAL_MS`); 30 seconds would still meet FR-016 only without margin.
4. **Cancelled between finalization and grading**: an attempt cancelled by feature 010 after it was graded keeps its automatic result; how the lecturer sees it is feature 010's decision (result state `cancelled`).
5. **Audit**: no `audit_logs` row per automatic result (spec assumption). If NFR7 ("changes to results are logged") is read to include the automatic first version, one insert in step 5 of D3 adds it.
