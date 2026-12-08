# Data Model: Result publishing and export

No table, column, constraint, trigger or view is added or changed. Names are those of `database/01_schema.sql`, `02_business_rules.sql` (rules R5, R12) and `03_views.sql`.

Checked against the three scripts on 1 Dec 2026. The enum value `multiple_choice` and the table `response_options`, which this document once named as a proposal of the schema change request SCR-1, are in `01_schema.sql` since Sprint 2. This feature has no schema change request.

## 1. Enums used

| Enum | Values | Use here |
|---|---|---|
| `result_status` | `graded`, `cancelled` | every row read here is `graded`: no feature writes `cancelled` (decided 14 Nov 2026, E1). A result does not count when its attempt is `cancelled` (section 6) |
| `result_basis` | `auto`, `manual`, `regrade`, `review` | shown as the cause of a version ("Automatic", "Manual", "Regrade", "Review") |
| `attempt_status` | `in_progress`, `submitted`, `auto_submitted`, `cancelled` | shown; publication and the score views take `submitted` and `auto_submitted`; `cancelled` is where "the result does not count" is read from |
| `assessment_status` | `draft`, `pending_approval`, `approved`, `published`, `cancelled` | lists take every assessment with `published_at` set: status `published`, or `cancelled` after its publication (also the original of a replacement, feature 006 story 5); the publication of results, the releases and the export take `published` only (decided 5 Dec 2026, G4; plan.md, open question 15) |
| `assessment_kind` | `practice`, `assessed` | decides the database rule for the release of answers |
| `score_policy` | `highest`, `latest` | applied by the score views; `highest` for every practice assessment (decided 14 Nov 2026, C7; set by feature 006); `latest` can reach this feature through `assessment_exceptions.score_policy` of an `extra_attempt` exception |
| `question_type` | `single_choice`, `multiple_choice`, `true_false`, `fill_blank` | how a response and its key are shown; `multiple_choice` is the type "multiple answers" (plan.md D12) |
| `class_status` | `draft`, `active`, `closed` | `closed`: publish and release refused |
| `notification_event_type` | … `result_published` … | the event of a publication |

## 2. Tables written

### `results` (only `published_by`; `published_at` by trigger)

| Column | Type | Use |
|---|---|---|
| `id` | uuid | |
| `attempt_id` | uuid → `attempts`, NOT NULL | |
| `version_no` | smallint, NOT NULL, `uq_results_version (attempt_id, version_no)` | the highest is the current version |
| `status` | `result_status`, default `graded` | |
| `total_marks` | numeric(7,2), NULL exactly when not `graded` | |
| `basis` | `result_basis`, default `auto` | |
| `regrade_decision_id`, `review_request_id` | uuid, NULL | cause of a correction (feature 010) |
| `change_reason` | text, required from version 2 | shown in the version list and in the student's history |
| `created_by` | uuid → `users`, NULL = graded by the system | |
| `created_at` | timestamptz | |
| `reviewed_by`, `reviewed_at` | uuid, timestamptz, NULL | not used: review is reading (decided 14 Nov 2026, D4; plan.md, open question 3) |
| `published_by` | uuid → `users`, NULL | **written here**: the responsible lecturer |
| `published_at` | timestamptz, NULL | set by the trigger `results_release_once` to the statement time when `published_by` is set |

Guards:

| Name | Effect |
|---|---|
| `results_release_once` (BEFORE INSERT OR UPDATE) | sets `published_at`; once set, `published_by` and `published_at` cannot change (`results_published_once`); same for the review pair (`results_reviewed_once`) |
| `results_immutable` | every other column is fixed after insert |
| `results_no_delete`, `results_no_truncate` | no delete, no truncate |
| `ck_results_published` | person and time are both set or both empty |

### `assessments` (only the four release columns)

| Column | Type | Written as |
|---|---|---|
| `responses_released_by` | uuid → `users`, NULL | the responsible lecturer |
| `responses_released_at` | timestamptz, NULL | `DbClock.now()` |
| `answers_released_by` | uuid → `users`, NULL | the responsible lecturer |
| `answers_released_at` | timestamptz, NULL | `DbClock.now()` |

Read from the same table: `id`, `class_id`, `title`, `kind`, `purpose`, `status`, `open_at`, `close_at`, `max_attempts`, `score_policy`.

Guards on the releases:

| Name | Effect |
|---|---|
| `ck_assessments_responses_release`, `ck_assessments_answers_release` | person and time together |
| `ck_assessments_answers_after_close` | `kind = 'practice'` or `answers_released_at >= close_at` |
| rule `assessments_answers_sittings_open` (trigger `assessments_guard`) | for `kind = 'assessed'`: refused while an attempt of the assessment is `in_progress` or an `assessment_exceptions` row of type `extra_attempt` has `effective_until` in the future |
| rule `attempts_answers_released` (trigger `attempts_guard`, feature 007) | consequence: no new attempt of an assessed assessment once `answers_released_at` is set |

### `audit_logs`

Rows of plan.md D10.

### `notification_events`, `notifications` (through `NotificationsService.notify`)

One event per publication that published at least one result: `event_type` `result_published`, `entity_type` `'assessment'`, `entity_id` = assessment id, `payload` `{ title, classId }`, `actor_id` = the lecturer; one notification per student with a newly published result (feature 011, data-model.md section 3).

## 3. Tables read

| Table | Columns used | For |
|---|---|---|
| `attempts` | `id`, `enrollment_id`, `assessment_id`, `attempt_no`, `status`, `started_at`, `finalized_at` | lines of the list; ownership (through the enrollment) |
| `enrollments` | `id`, `class_id`, `student_id`, `status` | owner of an attempt; rows of the export |
| `student_profiles`, `users` | `student_code`; `full_name`, `email` | names |
| `classes` | `id`, `class_code`, `status` | class of an assessment; closed check |
| `responses` | `attempt_id`, `assessment_item_id`, `selected_option_id`, `text_answer` | the answers shown |
| `response_options` | `attempt_id`, `assessment_item_id`, `option_id` | the ticked options of a multiple-answer response; its `responses` row has both answer columns NULL (plan.md D12) |
| `assessment_items` | `id`, `assessment_id`, `question_version_id`, `position`, `max_mark` | questions of the assessment; `position` is the order of every review here (decided 14 Nov 2026, C18) |
| `result_item_marks` | `result_id`, `assessment_item_id`, `awarded_mark`, `marking_version_id` | mark per question and the key that was used |
| `question_versions` | `id`, `question_type`, `prompt`, `feedback`, `version_no` | delivered text; explanation of the marking version |
| `question_options` | `id`, `question_version_id`, `position`, `content`, `is_correct` | options of the delivered version, shown in `position` order; correct position of the marking version |
| `question_accepted_answers` | `question_version_id`, `answer_text` | accepted answers of the marking version |
| `exception_attempts`, `assessment_exceptions` | `attempt_id`; `exception_type = 'extra_attempt'` | the "Replaced" mark of an attempt |
| `teaching_assignments` | through `ClassPolicy` | lecturer of the class, responsible lecturer |

## 4. Views read

| View | Columns | Used by |
|---|---|---|
| `v_current_results` | all of `results`, latest version per attempt | lecturer's list and figures |
| `v_published_results` | all of `results`, latest published version per attempt | everything a student sees, except the history of the published versions, which is read from `results` with `published_at IS NOT NULL` (plan.md D3) (plan review of 9 Dec 2026, second round); "published: version n" for the lecturer |
| `v_assessment_totals` | `assessment_id`, `item_count`, `max_total` | maximum of an assessment |
| `v_assessment_scores` | `enrollment_id`, `assessment_id`, `attempt_id`, `selected_marks`, `policy` | lecturer: which attempt counts; figures (current versions) |
| `v_published_assessment_scores` | same columns | student: which attempt counts; the export (published versions only) |

Both score views count only attempts with `status` `submitted` or `auto_submitted` whose result is `graded`, leave out attempts linked to an `extra_attempt` exception (replaced), and take the score rule from the latest `extra_attempt` exception of the student when there is one, else from the assessment. Under `highest` the row is the attempt with the highest `total_marks`, and between equal totals the one with the highest `attempt_no`; under `latest` it is the attempt with the highest `attempt_no`. A cancelled attempt is therefore never the attempt that counts, and "the highest score counts" for practice assessments (decided 14 Nov 2026, C7) is what the views return for `score_policy = 'highest'`; no code of this feature chooses a score.

`v_current_results` and `v_published_results` do not look at the attempt: they also return the result of an attempt that was cancelled after it was graded. The mappers apply the rule of section 6 to such rows.

## 5. States

Publication of a result version:

```text
(inserted by grading or by a correction)  not published  ── publish (responsible lecturer) ──►  published
                                              published_at NULL                                 published_by, published_at set; final
```

Release state of an assessment (two independent switches, each set once):

```text
responses: not released ── release responses ──► released (final)
answers:   not released ── release answers ────► released (final)      assessed: only after close_at, no attempt in progress, no open make-up window
```

What a student sees of one attempt:

| Result published | Responses released | Answers released | Visible |
|---|---|---|---|
| no | any | any | nothing |
| yes | no | no | total, maximum, question numbers with maximum marks |
| yes | yes | no | plus question texts, options, own answers |
| yes | no | yes | plus correct answers, marks per question, explanations (question texts and own answers are included, because a key without its question means nothing) |
| yes | yes | yes | everything above |

In the fourth line the release of answers implies the content of the release of responses for display; the two columns of the assessment stay independent. Marks per question belong to the release of answers, not to the publication of marks (decided 14 Nov 2026, D1). The table holds for an attempt that is not cancelled; a cancelled attempt whose result was published shows "Cancelled" and nothing else (section 6).

## 6. Derived values (not stored)

| Value | Definition |
|---|---|
| Line state of an attempt | `Cancelled` when `attempts.status = 'cancelled'`, whatever result rows exist; else `In progress` when `in_progress`; else `Not graded` when no result row exists; else the current result: marks when `graded`, `Cancelled` when its `status = 'cancelled'` (kept only because the enum value exists; nothing writes it) |
| Cancelled result (decided 14 Nov 2026, E1) | a result whose attempt has `attempts.status = 'cancelled'`. Not stored: derived at every read. Such a result is not returned as marks in the lecturer's list or to the student, is not published, not counted in the figures, not exported and never the attempt that counts (plan.md D11) |
| Counts | the attempt is the `attempt_id` of the score view row of its enrollment and assessment; never true for a cancelled or replaced attempt |
| Order of a review | items by `assessment_items.position`, options by `question_options.position`; the shuffled order of the attempt (feature 007) is not stored and not used |
| Replaced | an `exception_attempts` row links the attempt to an exception of type `extra_attempt` |
| Figures of an assessment | over `v_assessment_scores` with `assessment_id = $1`: `count(*)`, `round(avg(selected_marks), 2)`, `max`, `min` |

## 7. Seed rows added (after the rows of features 005 and 006, in the same transaction)

None of these rows exists yet: the seed after Sprint 2 ends with the assessments AS1 "Week 3 quiz" and AS2 "Midterm exam" and has no attempt and no result. Task T003 adds them. Q1, Q2 and Q3 are the approved seed questions of feature 005; their marks in AS1 are 2, 1 and 2, here 4, 3 and 3.

| Table | Rows |
|---|---|
| `assessments` (inserted as draft) | AS3 "Week 2 test": class `SE101-A`, `kind` `assessed`, `purpose` `weekly_quiz`, `open_at` = seed time − 1 hour, `close_at` = seed time + 1 hour, `duration_minutes` 30, `max_attempts` 1, `score_policy` `highest`, `created_by` L2 |
| `assessment_items` | AS3: Q1 version 1 (position 1, 4.00 marks), Q2 version 1 (position 2, 3.00), Q3 version 1 (position 3, 3.00); maximum 10.00 |
| `assessments` (update) | AS3: `status` `published`, `published_by` L1 |
| `attempts` | AT1: enrollment of S1, AS3, `attempt_no` 1. AT2: enrollment of S2, AS3, `attempt_no` 1 (`started_at`, `deadline_at` set by the trigger) |
| `responses` | AT1: Q1 → option "Incremental development" (correct), Q2 → option "False" (wrong), Q3 → text "Scrum" (accepted, case ignored). AT2: Q1 → option "Waterfall" (wrong), Q2 → option "True" (correct), Q3 → text "stand up" (two words: not among the accepted answers "scrum", "stand-up", "standup") |
| `attempts` (update) | AT1 and AT2: `status` `submitted` (`finalized_at` set by the trigger) |
| `results` | RS1: AT1, `version_no` 1, `status` `graded`, `total_marks` 7.00, `basis` `auto`, `created_by` NULL, not published. RS2: AT2, `version_no` 1, `graded`, 3.00, `auto`, not published |
| `result_item_marks` | RS1: 4.00, 0.00, 3.00. RS2: 0.00, 3.00, 0.00. `marking_version_id` = the delivered version of each item |
| `assessments` (update) | AS3: `open_at` = seed time − 3 days, `close_at` = seed time − 2 days (the window is moved into the past after the attempts exist, so that the answers can be released in the quickstart) |

Rules the seed must satisfy: the attempts are inserted while the window contains the seed time, the class is active and both enrollments are active (`attempts_window`, `attempts_class_active`, `attempts_active_enrollment`); responses are inserted while the attempts are in progress (`responses_attempt_open`) and their options belong to the delivered versions (`responses_option_in_version`); results are inserted after the attempts are finalized (`results_attempt_finalized`); each result has a mark for every item and `total_marks` equals their sum, checked at COMMIT (`results_marks_consistent`); the last update changes only `open_at` and `close_at` of a published assessment, which the database allows (`ck_assessments_open_close` still holds).

Class figures of AS3 for the quickstart: 2 students with a score, average 5.00, highest 7.00, lowest 3.00, maximum 10.00.
