# API Contract: Automatic grading

**This feature has no HTTP endpoint.** Grading is started by a timer inside the API and writes rows that feature 009 (results for lecturers and students) and feature 010 (corrections) read. The conventions of `specs/README.md` therefore apply to nothing here; this file fixes the two internal contracts instead: the operations other code may call, and the rows other features may rely on.

## Who may call

Nobody over HTTP. Inside the API:

| Operation | Called by |
|---|---|
| `GradingService.gradePending(limit?)` | `GradingJob`, every `GRADING_INTERVAL_MS` (default 10,000 ms; first run when the API starts; 0 switches the job off) |
| `GradingService.grade(attemptId)` | `gradePending`; tests; later features that need an attempt graded now |
| `gradeItem`, `normalizeAnswer`, `matchesAccepted` (`grading.rules.ts`), `loadGradingInput` (`grading-input.ts`) | `GradingService`; the regrade of feature 010 |

## Operations (`GradingService`, exported from `ResultsModule`)

| Operation | Input | Result | Effect |
|---|---|---|---|
| `grade(attemptId: string)` | id of an attempt | `'graded'`: version 1 was written now. `'already_graded'`: a result exists, nothing written. `'skipped'`: the attempt is in progress or cancelled, nothing written | One transaction: one `results` row and one `result_item_marks` row per item of the assessment. Throws on any other fault; nothing is written then |
| `gradePending(limit = 200)` | maximum number of attempts in this run | `{ graded: number, failed: number }` | Calls `grade` for every attempt with the state `submitted` or `auto_submitted` and no result, oldest finalization first. A fault with one attempt is logged (attempt id and error text only) and counted; the run continues |

Pure functions (`grading.rules.ts`):

| Function | Returns |
|---|---|
| `normalizeAnswer(text, { caseSensitive, normalizeWhitespace })` | the text in canonical accent form (NFC); trimmed with runs of white space collapsed to one space when `normalizeWhitespace`; lower-cased when not `caseSensitive` |
| `matchesAccepted(text, { acceptedAnswers, caseSensitive, normalizeWhitespace })` | true when the normalized text equals a normalized accepted answer |
| `gradeItem(key, answer, maxMark)` | `maxMark` or `0` (as `Decimal`) by the table of data-model.md section 5; throws `Unsupported question type` for a type it does not know. The `multiple_choice` row of that table is added by tasks T025 and T026 (blocked by SCR-1, `specs/005-question-bank/plan.md`) |

## Rows written (the contract for features 009 and 010)

For every attempt finalized as `submitted` or `auto_submitted`, within about 10 seconds (at most 60 seconds, also when 30 attempts are finalized together):

`results`

| Column | Value |
|---|---|
| `attempt_id` | the attempt |
| `version_no` | 1 |
| `status` | `graded` |
| `total_marks` | sum of the item marks |
| `basis` | `auto` |
| `created_by` | NULL (the system) |
| `change_reason`, `regrade_decision_id`, `review_request_id` | NULL |
| `reviewed_by`, `reviewed_at`, `published_by`, `published_at` | NULL: not reviewed, not published |

`result_item_marks`: one row per `assessment_items` row of the attempt's assessment, with `awarded_mark` = the item's `max_mark` or 0 and `marking_version_id` = the item's `question_version_id`.

Guarantees:

- At most one version 1 per attempt, whatever calls `grade` and however often.
- No result for an attempt that is in progress or cancelled at the time of grading.
- **Not graded** = no `results` row for the attempt. **Zero** = a row with `status = 'graded'` and `total_marks = 0`. A reader must show the first as "Not graded", never as 0.
- **Cancelled** = `attempts.status = 'cancelled'`, with or without a `results` row (decided 14 Nov 2026, E1). This feature never writes `results.status = 'cancelled'`, and it writes nothing when an attempt is cancelled: a version 1 that exists stays as it is. A reader must treat the result of a cancelled attempt as not counting: no score shown, not exported, not open to review or correction, ignored when the highest attempt is chosen. `v_assessment_scores` and `v_published_assessment_scores` already leave cancelled attempts out; `v_current_results` and `v_published_results` do not look at the attempt, so their reader joins `attempts`.
- The rows are never updated or deleted by this feature. Later versions are new rows.
- Nothing is sent to the student and no notification is written by grading.

## Settings

| Name | Default | Meaning |
|---|---|---|
| `GRADING_INTERVAL_MS` | `10000` | pause between two runs of `GradingJob`; `0` = job off (used by the Jest runs) |

## Example (what a lecturer's result list of feature 009 can select)

```sql
SELECT t.id AS attempt_id, t.status AS attempt_status,
       (t.status = 'cancelled') AS cancelled,      -- true: show "Cancelled", never the total
       r.total_marks,                              -- NULL = not graded
       (r.id IS NULL) AS not_graded
  FROM attempts t
  LEFT JOIN v_current_results r ON r.attempt_id = t.id
 WHERE t.assessment_id = $1;
```
