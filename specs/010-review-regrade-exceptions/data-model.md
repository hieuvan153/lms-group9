# Data Model: Review requests, regrading and exceptions

No table, column, constraint, trigger or view is added or changed. Names are those of `database/01_schema.sql`, `02_business_rules.sql` (rules R0, R4, R6, R7, R9, R10, R11, R12) and `03_views.sql`, checked on 1 Dec 2026 against the scripts on `main`. The schema change request SCR-1 of feature 005 is merged, so the regrading of a `multiple_choice` item (section 9) is carried by the schema as it is.

## 1. Enums used

| Enum | Values | Use here |
|---|---|---|
| `review_status` | `open`, `accepted`, `rejected`, `withdrawn` | written: `open` (default), `accepted`, `rejected`; `withdrawn` is never written (decided 14 Nov 2026, D10) |
| `result_basis` | `auto`, `manual`, `regrade`, `review` | written: `review`, `regrade`; `manual` is never written (decided 14 Nov 2026, D11) |
| `result_status` | `graded`, `cancelled` | written: `graded`. `cancelled` is written by no feature (decided 14 Nov 2026, E1): "cancelled" is read from `attempts.status` |
| `exception_type` | `time_extension`, `extra_attempt`, `cancellation` | all three |
| `score_policy` | `highest`, `latest` | score rule of an extra attempt |
| `attempt_status` | `in_progress`, `submitted`, `auto_submitted`, `cancelled` | read; changed to `cancelled` by a trigger |
| `question_version_status` | `draft`, `approved`, `retired` | a corrected version must be `approved` |
| `question_type` | `single_choice`, `multiple_choice`, `true_false`, `fill_blank` | marking rule per type (`gradeItem` of feature 008); `multiple_choice` since SCR-1 (section 9) |
| `notification_event_type` | … `result_corrected`, `review_decision`, `exception_decision` … | the three events of this feature |

## 2. `review_requests` (module `results`)

| Column | Type | Written as |
|---|---|---|
| `id` | uuid | database |
| `attempt_id` | uuid → `attempts`, NOT NULL | the reviewed attempt; the requester is derived (attempt → enrollment → student) |
| `assessment_item_id` | uuid → `assessment_items`, NULL | one question; NULL = the whole result |
| `reason` | text, NOT NULL | 1–2,000 characters after trimming |
| `status` | `review_status`, default `open` | `accepted` or `rejected` by the decision |
| `assigned_to` | uuid → `users`, NULL | the responsible lecturer of the class at the time of the request |
| `submitted_at` | timestamptz, default `now()` | database |
| `closed_at` | timestamptz, NULL | set by the trigger when the status leaves `open` |
| `decided_by` | uuid → `users`, NULL | the responsible lecturer who decides |
| `decision_note` | text, NULL | 1–2,000 characters; required with a decision |

Constraints and triggers:

| Name | Guards |
|---|---|
| `uq_review_requests_open (attempt_id, assessment_item_id) NULLS NOT DISTINCT WHERE status = 'open'` | one open request per target |
| rule `review_requests_initial_status` | a new request is `open` |
| rule `review_requests_published_result` | the attempt is `submitted` or `auto_submitted` and has a published result |
| rule `review_requests_item_in_assessment` | the item belongs to the attempt's assessment |
| rule `review_requests_final` | a closed request never changes |
| `ck_review_requests_closed`, `ck_review_requests_decider`, `ck_review_requests_note` | `closed_at`, `decided_by`, `decision_note` fit the status |
| `review_requests_immutable` | `attempt_id`, `assessment_item_id`, `reason`, `submitted_at` |
| `review_requests_no_delete` | no delete |

Not guarded by the database, checked by the service: the 7-day period (the comment of rule R11 and the Database Design leave the 7-day limit to the service). Decided 14 Nov 2026 (D7, D8): the period is exactly 7 × 24 hours from the earliest `results.published_at` among the result versions of the attempt (`min(published_at)` over the attempt's `results` rows with `published_at IS NOT NULL`), not from `v_published_results.published_at`, which is the latest published version. `trg_review_requests_guard` (rule `review_requests_published_result`) asks only for an attempt that is `submitted` or `auto_submitted` and has at least one result row with `published_at` set, so it refuses a cancelled attempt and never a late request.

State:

```text
(insert) ──► open ── accept (responsible lecturer) ──► accepted   (new result version, basis review)
               └──── reject (responsible lecturer) ──► rejected   (result unchanged)
               (withdrawn exists in the enum; no operation of this feature sets it)
```

## 3. `results` and `result_item_marks` (module `results`; inserts only)

A correction inserts one `results` row and one `result_item_marks` row per item of the assessment.

| `results` column | Review correction | Regrade correction |
|---|---|---|
| `attempt_id` | the attempt of the request | each graded attempt of the assessment |
| `version_no` | current + 1 | current + 1 |
| `status` | `graded` | `graded` |
| `total_marks` | sum of the new item marks | sum of the new item marks |
| `basis` | `review` | `regrade` |
| `review_request_id` | the request | NULL |
| `regrade_decision_id` | NULL | the decision |
| `change_reason` | the decision note | the reason of the decision |
| `created_by` | the responsible lecturer | the responsible lecturer |
| `published_by` | the lecturer when the replaced version is published, else NULL | the same rule |
| `published_at` | set by the trigger `results_release_once` when `published_by` is given | the same |

| `result_item_marks` column | Unchanged item | Changed item |
|---|---|---|
| `result_id` | the new version | the new version |
| `assessment_item_id` | the item | the item |
| `awarded_mark` | copied | review: the lecturer's mark; regrade: `gradeItem` of feature 008 with the key of the corrected version |
| `marking_version_id` | copied | review: copied; regrade: `to_question_version_id` |

Guards (all from R12 and R0): `uq_results_version`; rule `results_attempt_finalized`; rules `results_review_same_attempt`, `results_regrade_same_assessment`; `ck_results_reason` (reason from version 2), `ck_results_actor`, `ck_results_regrade`, `ck_results_review`, `ck_results_total`; rule `result_item_marks_valid` (item of the assessment, mark ≤ `max_mark`, version of the item's question); rule `result_item_marks_marking_basis` (delivered version or the `to` version of a regrade decision of the item); rule `results_marks_consistent` at COMMIT (a mark for every item; total = sum); `results_immutable`, `results_no_delete`, `result_item_marks_append_only`.

Not guarded by the database, checked by the service: no correction for a cancelled attempt. Rule `results_attempt_finalized` refuses only an attempt that is `in_progress`, so the database would accept a new version for a cancelled attempt; `decideReview` answers `attempt_cancelled` and `regrade` leaves cancelled attempts out (decided 14 Nov 2026, E1). Both read the attempt row again `FOR SHARE` after the results lock of the assessment, so a cancellation that commits while they wait is seen (plan.md "Lock order"; plan review of 5 Dec 2026). An item of another assessment is refused by the service before any insert (plan.md D5 step 2); rule `result_item_marks_valid` stays the guard. The first publication time of an attempt is fixed: `published_at` is set once by the trigger `results_release_once`, rule `results_published_once` refuses any later change, and a correction only adds a row with a later time.

## 4. `regrade_decisions` (module `results`; inserts only)

| Column | Type | Written as |
|---|---|---|
| `id` | uuid | database |
| `assessment_item_id` | uuid → `assessment_items`, NOT NULL | the question of the assessment |
| `from_question_version_id` | uuid → `question_versions`, NOT NULL | the version in use: the item's delivered version, or the `to` of the item's latest decision |
| `to_question_version_id` | uuid → `question_versions`, NOT NULL | the corrected version |
| `reason` | text, NOT NULL | 1–2,000 characters |
| `decided_by` | uuid → `users`, NOT NULL | the responsible lecturer |
| `decided_at` | timestamptz, default `now()` | `statement_timestamp()` of the INSERT, written after the results lock and the item lock are held (plan.md D7 step 4): not `DbClock.now()` and not the default `now()`, the start of the transaction, so a decision that waited for another one sorts after it (plan review of 5 Dec 2026) |

Guards: `ck_regrade_decisions_versions` (`from` ≠ `to`); rule `regrade_decisions_versions` (both versions of the item's question; `to` approved); rule `regrade_decisions_from_version` (`from` is the delivered version or the latest decision's `to`); `regrade_decisions_append_only`.

Effective marking version of an item (derived): `to_question_version_id` of its latest decision (`decided_at DESC, id DESC`), else `assessment_items.question_version_id`. Chain example: delivered v1 → decision 1 (v1 → v2) → decision 2 (v2 → v3); the effective version is v3.

Not guarded by the database, checked by the service: same `question_type` and, for the types with options (`single_choice`, `true_false`, `multiple_choice`), same number of `question_options` in the delivered and the corrected version (`regrade_version_mismatch`). Through the API of feature 005 a new version always has the type of version 1 of its question, so in practice only the number of options can differ.

Where the `to` version comes from: an approved version and its key never change (rule R4: `question_versions_immutable`), and the items of a published assessment never change (rule R6: `assessment_items_locked`). A corrected key is therefore always a further row of `question_versions` for the same question, written and approved with feature 005. Rule `regrade_decisions_versions` asks for `status = 'approved'` at the moment of the decision: a `retired` version cannot be chosen, and a version that is retired later stays the marking version.

## 5. `assessment_exceptions` and `exception_attempts` (module `attempts`; inserts only)

### `assessment_exceptions`

| Column | Type | `time_extension` | `extra_attempt` | `cancellation` |
|---|---|---|---|---|
| `assessment_id` | uuid → `assessments`, NOT NULL | the assessment | the assessment | the assessment of the attempt |
| `enrollment_id` | uuid → `enrollments`, NOT NULL | the student's enrollment in the class | the same | the enrollment of the attempt |
| `exception_type` | `exception_type`, NOT NULL | `time_extension` | `extra_attempt` | `cancellation` |
| `reason` | text, NOT NULL | 1–1,000 characters | the same | the same |
| `extra_minutes` | integer, NULL | 1–600 | NULL | NULL |
| `score_policy` | `score_policy`, NULL | NULL | `highest` or `latest` | NULL |
| `effective_from`, `effective_until` | timestamptz, NULL | NULL, NULL | both NULL, or the make-up window | NULL, NULL |
| `approved_by` | uuid → `users`, NOT NULL | the responsible lecturer | the same | the same |
| `approved_at` | timestamptz, default `now()` | `DbClock.now()` | the same | the same |

Guards: `ck_assessment_exceptions_minutes` (> 0), `ck_assessment_exceptions_extension` (minutes exactly for an extension), `ck_assessment_exceptions_policy` (score rule exactly for an extra attempt), `ck_assessment_exceptions_period` (until after from); rule `assessment_exceptions_same_class` (the enrollment is of the assessment's class); `assessment_exceptions_immutable` (every decision column); `assessment_exceptions_no_delete`.

### `exception_attempts`

| Column | Type | Meaning |
|---|---|---|
| `exception_id` | uuid, primary key → `assessment_exceptions` | at most one attempt per exception |
| `attempt_id` | uuid → `attempts`, NOT NULL | the attempt that is extended, cancelled or replaced |

Guards and effects:

| Name | Effect |
|---|---|
| rule `exception_attempts_match` | the attempt is of the exception's enrollment and assessment |
| rule `exception_attempts_state` | `time_extension`: attempt `in_progress`; `cancellation`: attempt not yet `cancelled`; `extra_attempt`: attempt `submitted` or `auto_submitted` |
| trigger `exception_attempts_apply` (AFTER INSERT) | `time_extension`: `attempts.deadline_at` += `extra_minutes`; `cancellation`: `attempts.status` = `cancelled` (and `finalized_at` when it was in progress) |
| `exception_attempts_append_only` | no update, no delete |

## 6. Effects in tables this feature does not write

| Table | Effect | By |
|---|---|---|
| `attempts.deadline_at` | later by `extra_minutes` | trigger `exception_attempts_apply`; any other change is refused (`attempts_deadline_locked`) |
| `attempts.status` | `in_progress`, `submitted` or `auto_submitted` → `cancelled` | the same trigger (function `trg_exception_attempts_apply`: `UPDATE attempts SET status = 'cancelled'` for a `cancellation` exception; rule `attempts_status_transition` allows the three transitions) |
| `results`, `result_item_marks` | none: a cancellation adds and changes no result row | decided 14 Nov 2026, E1; the `results` module reads `attempts.status` |
| start of an attempt (feature 007) | a waiting `time_extension` (no link yet) is linked to the new attempt and its minutes are added | trigger `attempts_apply_extensions` |
| start of an attempt | allowed up to `max_attempts` + number of `extra_attempt` exceptions of the enrollment; a cancelled attempt keeps its `attempt_no` and counts | rule `attempts_limit` |
| start of an attempt outside `open_at`–`close_at` | allowed only inside the window of an `extra_attempt` exception; the deadline is the earlier of start + duration and `effective_until` | rule `attempts_window` |
| `v_assessment_scores`, `v_published_assessment_scores` | an attempt linked to an `extra_attempt` exception is left out; the score rule is the `score_policy` of the enrollment's latest `extra_attempt` exception; cancelled attempts are left out | the views |
| release of answers (feature 009) | refused while an `extra_attempt` window has not ended | rule `assessments_answers_sittings_open` |

## 7. Tables read

| Table or view | For |
|---|---|
| `attempts`, `enrollments`, `student_profiles`, `users` | owner of an attempt; student of an exception by `student_code`; names. Locks (plan review of 5 Dec 2026): an acceptance and a regrading read `attempts` `FOR SHARE` after the results lock; an exception of any of the three types reads the enrollment `FOR NO KEY UPDATE` first, before the class and the assessment (plan.md D8 step 1; second round of the plan review), and a time extension reads the attempt in progress `FOR UPDATE` (D8 step 5) |
| `classes`, `teaching_assignments` | class of an assessment; responsible lecturer (through `ClassPolicy`; `assigned_to`); `classes.status`, read `FOR SHARE` when an exception is recorded: a time extension and an extra attempt are refused in a closed class (decided 5 Dec 2026, G11) |
| `assessments` | `status`, `kind`, `close_at`, `answers_released_at`, `title`; `status` is also read `FOR SHARE` when a review is requested: no request for an attempt of a cancelled assessment (decided 5 Dec 2026, G4); the row is read `FOR SHARE` when an exception is recorded, before `answers_released_at` is checked (plan.md D8 step 1; plan review of 5 Dec 2026); a regrading reads the row `FOR SHARE` before the results lock and keeps it to the commit, so a cancellation saved while it waits is seen (plan.md D7 step 1; second round of the plan review) |
| `assessment_items` | items of the assessment, `position`, `max_mark`, `question_version_id`, `question_id`; the regraded item is locked `FOR NO KEY UPDATE` (plan.md D7 step 2); the first grading reads the items `FOR SHARE` in the order of `id` (T031) |
| `question_versions`, `question_options`, `question_accepted_answers` | key of the version in use and of the candidate versions; `case_sensitive`, `normalize_whitespace` |
| `responses`, `response_options` | the answer that is marked again (`selected_option_id`, `text_answer`; the ticked options of a multiple-answer question), read through `loadGradingInput` of feature 008 |
| `regrade_decisions` | the latest decision per item: the effective marking version (also read by the first grading, plan.md D6) |
| `assessment_exceptions` | already read by feature 007 for the count of extra attempts; with T065 also the make-up window of the caller (`effective_from`, `effective_until`) |
| `v_current_results` | the version a correction starts from; whether that version is published |
| `v_published_results` | whether the student has a published result version (ownership check of a review request) |
| `results` | `min(published_at)` of the attempt: the start of the 7-day period |

No table holds the results lock of an assessment: it is a transaction advisory lock (`lockAssessmentResults` in `backend/src/results/result-locks.ts`), taken by every operation that creates a result version or publishes results, after the rows of the enrollment, the class and the assessment and before the rows of attempts, items and results (plan.md "Lock order", as rewritten by the second round of the plan review). Its key is `hashtext($1::uuid::text)` of the assessment id.

## 8. Seed row added (after the rows of feature 009, in the same transaction)

| Table | Rows |
|---|---|
| `question_versions` (inserted as `draft`) | Q3 version 2: `question_type` `fill_blank`, same prompt as version 1, `case_sensitive` false, `normalize_whitespace` true, `created_by` L2 |
| `question_accepted_answers` | Q3 version 2: "scrum", "stand-up", "standup", "stand up" |
| `question_versions` (update) | Q3 version 2: `status` `approved`, `reviewed_by` L1, `reviewed_at` now |

Rules the seed must satisfy: the version is inserted as a draft, its accepted answers before the approval, and the reviewer L1 is not the author L2 (as in feature 005; L2 holds the author permission and L1 the manage permission on the seed bank). AS1 and AS3 keep delivering version 1 (`assessment_items` is frozen).

As built, `database/seed/seed-data.json` has one version per question and `backend/scripts/seed.ts` inserts it as version 1. T003 adds an optional list of further versions to a question of the seed file and inserts them after version 1; the map from a question key to its delivered version keeps version 1. AS3, its attempts and its results are the seed rows of feature 009 (its data-model.md, section 7) and are not in the seed before its T003. Version 1 of Q3 stays approved, so the question bank shows two approved versions of Q3.

With this row the quickstart can regrade question 3 of AS3 "Week 2 test": S2 answered "stand up" (0 of 3 under version 1, 3 of 3 under version 2: total 3 → 6); S1 answered "Scrum" (3 of 3 under both: total stays 7).

## 9. Multiple answers (schema change request SCR-1, merged in Sprint 2)

The question type `multiple_choice` (decision C3 of 14 Nov 2026) is in the schema since SCR-1 of `specs/005-question-bank/plan.md` was merged: `question_type` has the value `multiple_choice`, a version of that type may have several `question_options` rows with `is_correct` (rule `question_versions_answer_key` checks the key at approval), and the table `response_options (attempt_id, assessment_item_id, option_id)` holds the options a student ticked. This feature adds nothing to it.

What this feature reads: the correct options of a `multiple_choice` version from `question_options`, and the ticked options from `response_options`, both through `loadGradingInput` of feature 008. Regrading compares them by `position` and marks all or nothing (plan.md D6). No table of this feature changes: `regrade_decisions`, `results` and `result_item_marks` hold a `multiple_choice` item like any other.

## Changes of 5 Dec 2026

- Plan review of 5 Dec 2026: `regrade_decisions.decided_at` is `statement_timestamp()` of the INSERT (section 4); the attempt read again under the results lock and an item of another assessment refused by the service (section 3); the locks of section 7 (`attempts`, `enrollments`, `assessments`, `assessment_items`) and the results lock of plan.md "Lock order". Second round: section 7 states the enrollment lock of every exception (before the class), the assessment row read `FOR SHARE` by a regrading, the order of the items read by the first grading, and where the results lock stands in the order, with its key `hashtext($1::uuid::text)`.
