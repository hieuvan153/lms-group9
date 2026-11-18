# Data Model: Automatic grading

This feature adds no table, column, constraint or trigger. Names are those of `database/01_schema.sql` (section 7), `database/02_business_rules.sql` (R0, R12) and `database/03_views.sql`.

Multiple-answer questions (story 4, decided 14 Nov 2026) cannot be stored by this schema. The change is requested as SCR-1 in `specs/005-question-bank/plan.md` and is made by the database owner. Everything marked "SCR-1" below does not exist yet, and its names are a proposal until that change is merged.

## 1. Enums

| Enum | Values | Used by this feature |
|---|---|---|
| `result_status` | `graded`, `cancelled` | writes `graded` only. No feature writes `cancelled` (decided 14 Nov 2026, E1): "cancelled" is read from `attempts.status` |
| `result_basis` | `auto`, `manual`, `regrade`, `review` | writes `auto` only |
| `attempt_status` | `in_progress`, `submitted`, `auto_submitted`, `cancelled` | grades `submitted` and `auto_submitted` |
| `question_type` | `single_choice`, `true_false`, `fill_blank`; SCR-1 adds `multiple_choice` | decides the rule of `gradeItem`; any other value is refused by `gradeItem` (the attempt stays not graded) |

## 2. Tables written

### `results`

| Column | Type | Value written by this feature |
|---|---|---|
| `id` | uuid, PK, default `uuidv7()` | database |
| `attempt_id` | uuid, FK → `attempts`, NOT NULL | the graded attempt |
| `version_no` | smallint, NOT NULL, > 0 | `1` |
| `status` | `result_status`, NOT NULL, default `graded` | `graded` |
| `total_marks` | numeric(7,2) | sum of the awarded marks |
| `basis` | `result_basis`, NOT NULL, default `auto` | `auto` |
| `regrade_decision_id`, `review_request_id` | uuid | NULL |
| `change_reason` | text | NULL (required only from version 2 on: `ck_results_reason`) |
| `created_by` | uuid, FK → `users` | NULL = graded by the system (allowed for `auto`: `ck_results_actor`) |
| `created_at` | timestamptz, default `now()` | database |
| `reviewed_by`, `reviewed_at`, `published_by`, `published_at` | | NULL (feature 009) |

Constraints: `uq_results_version` UNIQUE (`attempt_id`, `version_no`); `ck_results_version`; `ck_results_total` (graded ⇔ `total_marks` set, and not negative); `ck_results_reason`; `ck_results_actor`; `ck_results_regrade`; `ck_results_review`; `ck_results_reviewed`; `ck_results_published`.

Triggers:

| Trigger / rule id | Effect |
|---|---|
| `results_guard` → `results_attempt_finalized` | a result is accepted only for an attempt whose state is not `in_progress`. An attempt in the state `cancelled` is accepted by the database; the service skips it (plan D7) |
| `results_marks_consistent` (constraint trigger, deferred to COMMIT, on `results` and on `result_item_marks`) | a `graded` result has one mark for every item of the attempt's assessment and `total_marks` equals their sum |
| `results_immutable` | `attempt_id`, `version_no`, `status`, `total_marks`, `basis`, `regrade_decision_id`, `review_request_id`, `change_reason`, `created_by`, `created_at` never change |
| `results_release_once` | review and publication marks are set once (feature 009) |
| `results_no_delete`, `results_no_truncate` | rows are never deleted |

### `result_item_marks`

| Column | Type | Value written by this feature |
|---|---|---|
| `result_id` | uuid, PK part, FK → `results` | the result above |
| `assessment_item_id` | uuid, PK part, FK → `assessment_items` | each item of the assessment |
| `awarded_mark` | numeric(6,2), NOT NULL, ≥ 0 | the item's `max_mark` or `0` |
| `marking_version_id` | uuid, FK → `question_versions`, NOT NULL | the item's `question_version_id` (the frozen version) |

Triggers: `result_item_marks_guard` → `result_item_marks_valid` (the item belongs to the assessment of the attempt, the mark is not above `max_mark`, the marking version belongs to the item's question) and `result_item_marks_marking_basis` (the marking version is the one delivered in the item, or the corrected version of a regrade decision for that item); `result_item_marks_append_only` and `result_item_marks_no_truncate` (no update, no delete). The API's database role has no UPDATE or DELETE right on this table (feature 001).

## 3. Tables read

| Table | Columns | For |
|---|---|---|
| `attempts` | `id`, `status`, `assessment_id`, `finalized_at` | which attempts to grade, in which order |
| `responses` | `assessment_item_id`, `selected_option_id`, `text_answer` | the student's answers (final after finalization: `responses_guard` refuses later saves) |
| `assessment_items` | `id`, `max_mark`, `question_version_id` | the questions of the assessment and their marks; the frozen version |
| `question_versions` | `id`, `question_type`, `case_sensitive`, `normalize_whitespace` | type and matching rules of the frozen version (its `status` is not used) |
| `question_options` | `id`, `question_version_id`, `is_correct` | the correct option of a choice version (`uq_question_options_one_correct`: exactly one). SCR-1: one or more correct options for a `multiple_choice` version |
| `question_accepted_answers` | `question_version_id`, `answer_text` | accepted answers of a fill-in-the-blank version |
| `response_options` (SCR-1) | `attempt_id`, `assessment_item_id`, `option_id` | the options a student ticked in a multiple-answer question |

Views of `03_views.sql` are not used here; they read what this feature writes: `v_current_results`, `v_published_results`, `v_assessment_scores`, `v_published_assessment_scores`.

## 4. States

An attempt, seen from grading:

```text
in_progress ──► submitted / auto_submitted ──(GradingJob, within about 10 s)──► has result version 1 (graded, basis auto)
     │                    │
     │                    ├── no result yet = "not graded"
     │                    └──► cancelled (feature 010): never graded afterwards; a result that already exists stays, unchanged
     └──► cancelled: never graded by this feature
```

| Situation | `attempts.status` | `results` row | Meaning |
|---|---|---|---|
| Still being taken | `in_progress` | none | no marks |
| Finalized, sweep not yet run or grading failed | `submitted` / `auto_submitted` | none | **not graded** |
| Graded, something correct | `submitted` / `auto_submitted` | `graded`, `total_marks` > 0 | marks |
| Graded, nothing correct | `submitted` / `auto_submitted` | `graded`, `total_marks` = 0 | **zero** |
| Cancelled before grading | `cancelled` | none | **cancelled**, no marks |
| Cancelled after grading | `cancelled` | version 1 as written: `graded`, with its total | **cancelled**: the stored result does not count |

"Cancelled" is always read from `attempts.status`. No row with `results.status = 'cancelled'` is written by any feature (decided 14 Nov 2026, E1), and a cancellation adds no result version.

A result row is final: it has no state change in this feature. Later versions (2, 3, …) are added by features 009 and 010.

## 5. Mapping from input to output

For every `assessment_items` row `i` of the attempt's assessment, with `v` = the version `i.question_version_id` and `r` = the `responses` row of the attempt for `i` (may be missing):

| `v.question_type` | Full marks (`i.max_mark`) when | Otherwise |
|---|---|---|
| `single_choice`, `true_false` | `r.selected_option_id` is the option of `v` with `is_correct` | 0 |
| `fill_blank` | `r.text_answer` is not null and, after the rules of `v` (`case_sensitive`, `normalize_whitespace`) are applied to both sides, equals one `answer_text` of `v` | 0 |
| `multiple_choice` (SCR-1) | the set of `response_options.option_id` of the attempt for `i` equals the set of options of `v` with `is_correct` | 0, also when nothing is ticked |

`result_item_marks.marking_version_id` = `v.id`. `results.total_marks` = Σ `awarded_mark`.

## 6. Seed

No seed row is added in Sprint 2: every result comes from an attempt taken through feature 007. (Feature 009 later seeds two results, RS1 and RS2, with exactly the columns of section 2, on its own assessment AS3.)
