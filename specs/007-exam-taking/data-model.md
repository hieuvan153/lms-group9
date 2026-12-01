# Data Model: Exam taking

This feature adds no table, column, constraint or trigger. Names are those of `database/01_schema.sql` (section 6) and `database/02_business_rules.sql` (R0, R7, R8).

The decisions of 14 Nov 2026 are built on the same schema: the shuffled order of an attempt is computed and not stored (plan D10), and the cancellation of attempts with their assessment uses the existing state `cancelled` (plan D11). The one exception is the question type "multiple answers", which the schema cannot hold; it waits for the schema change request SCR-1 of `specs/005-question-bank/plan.md` (section 7).

## 1. Enums

| Enum | Values | Used for |
|---|---|---|
| `attempt_status` | `in_progress`, `submitted`, `auto_submitted`, `cancelled` | `attempts.status`. This feature produces `in_progress`, `submitted`, `auto_submitted`, and `cancelled` for an attempt in progress whose assessment is cancelled (statement S5); feature 010 produces `cancelled` through a cancellation exception |
| `assessment_status` | read only: `published`, `cancelled` matter here | start, list, and the check of plan D11 |
| `question_type` | `single_choice`, `true_false`, `fill_blank` | how a question is shown and which answer form it takes; decides whether its options are shuffled |
| `notification_event_type` | this feature uses `submission_confirmed` and, for the BR23 record, `assessment_change` | |

## 2. Tables written

### `attempts`

| Column | Type | Written by |
|---|---|---|
| `id` | uuid, PK, default `uuidv7()` | database |
| `enrollment_id` | uuid, FK → `enrollments`, NOT NULL | statement S1; never changes |
| `assessment_id` | uuid, FK → `assessments`, NOT NULL | statement S1; never changes |
| `attempt_no` | smallint, NOT NULL, > 0 | statement S1: highest number of this enrollment and assessment + 1; never changes |
| `status` | `attempt_status`, NOT NULL, default `in_progress` | default at insert; statements S3, S4 and S5 |
| `started_at` | timestamptz, NOT NULL | **the trigger**, `statement_timestamp()` at insert; a value sent by the application is ignored |
| `deadline_at` | timestamptz, NOT NULL | **the trigger** at insert: `LEAST(started_at + duration_minutes, close_at)` (or the end of the student's make-up window); later only through a time-extension exception (feature 010) |
| `finalized_at` | timestamptz | **the trigger**, `statement_timestamp()` when the state leaves `in_progress`; never changes afterwards |

Constraints and indexes:

| Name | Meaning |
|---|---|
| `uq_attempts_no` | UNIQUE (`enrollment_id`, `assessment_id`, `attempt_no`) |
| `uq_attempts_one_active` | UNIQUE (`enrollment_id`, `assessment_id`) WHERE `status = 'in_progress'`: at most one attempt in progress |
| `ck_attempts_deadline` | `deadline_at > started_at` |
| `ck_attempts_finalized` | `finalized_at` is NULL exactly while `in_progress` |
| `ck_attempts_final_order` | `finalized_at >= started_at` |
| `ix_attempts_due` | (`deadline_at`) WHERE `status = 'in_progress'`: the query of the automatic submission (S4); as the partial index of the attempts in progress it also serves S5 |
| `ix_attempts_assessment` | (`assessment_id`, `status`) |

Trigger `attempts_guard` (rule R7). On insert it locks the enrollment row, the class row and the assessment row `FOR SHARE`, then refuses with:

| Rule id | When |
|---|---|
| `attempts_same_class` | enrollment and assessment belong to different classes |
| `attempts_class_active` | the class is not `active` |
| `attempts_active_enrollment` | the enrollment is not `active` |
| `attempts_published_assessment` | the assessment is not `published` |
| `attempts_answers_released` | an assessed assessment whose answers are released |
| `attempts_initial_status` | the new row is not `in_progress` |
| `attempts_limit` | `attempt_no > max_attempts + number of extra_attempt exceptions` for this enrollment and assessment. Attempts are never deleted and keep their number, so a cancelled attempt counts as used |
| `attempts_window` | the start time is not in `[open_at, close_at)` and no `extra_attempt` exception with `effective_from <= start < effective_until` exists |

On update it refuses with `attempts_identity_immutable` (enrollment, assessment, number, start time), `attempts_deadline_locked` (deadline changed outside a time-extension exception), `attempts_finalized_once` (finalization time rewritten), `attempts_status_transition` (anything other than `in_progress` → `submitted` / `auto_submitted` / `cancelled`, or `submitted` / `auto_submitted` → `cancelled`; `auto_submitted` before the deadline).

After the start the trigger never reads the assessment again: no rule stops a running attempt from being saved into or submitted when its assessment has been cancelled. That is why plan D11 needs statement S5 and one application check.

Trigger `attempts_apply_extensions` (after insert): links unused, currently valid `time_extension` exceptions to the new attempt, which adds their minutes to `deadline_at` (feature 010 creates the exceptions; this feature only reads the resulting deadline).

`attempts_no_delete`: rows are never deleted.

### `responses`

| Column | Type | Written by |
|---|---|---|
| `attempt_id` | uuid, PK part, FK → `attempts` | statement S2 |
| `assessment_item_id` | uuid, PK part, FK → `assessment_items` | statement S2 |
| `selected_option_id` | uuid, FK → `question_options` | statement S2; single choice and true/false |
| `text_answer` | varchar(1000) | statement S2; fill in the blank; stored as typed |
| `revision` | integer, NOT NULL, default 1, > 0 | statement S2: the revision sent by the client |
| `saved_at` | timestamptz, NOT NULL | **the trigger**, `statement_timestamp()` at every stored save |

Both answer columns NULL = unanswered (`ck_responses_single_form`: at most one of the two is set). The table has `fillfactor = 80` and only the indexes it needs, so that a save is a cheap in-place update.

Trigger `responses_guard` (rule R8). It locks the attempt row `FOR SHARE`, then:

| Rule id / effect | When |
|---|---|
| `responses_attempt_open` | the attempt is not `in_progress`, or `statement_timestamp() > deadline_at` |
| `responses_identity_immutable` | attempt or item of an existing row changed |
| (returns no row, no error) | update with `revision <= stored revision` |
| `responses_item_in_assessment` | the item does not belong to the assessment of the attempt |
| `responses_option_in_version` | the option does not belong to the question version of the item, or an option is sent for a fill-in-the-blank question |
| `responses_text_for_fill_blank` | a text is sent for a question that is not fill in the blank |
| `responses_no_delete` | any delete |

The guard reads the attempt (`status`, `deadline_at`, `assessment_id`) and the item; it does not read `assessments.status`. A save into an attempt in progress of a cancelled assessment is therefore **not refused by the database**. The service refuses it with 409 `attempt_assessment_cancelled` (plan D11) until S5 has set the attempt to `cancelled`; from then on `responses_attempt_open` applies.

`selected_option_id` stores the id of the option, whatever place the option had on the student's screen; the shuffled order is not stored anywhere.

### `notification_events`, `notifications` (through `NotificationsService.notify`, feature 006)

- One event per finalized attempt: `event_type` `submission_confirmed`, `entity_type` `'attempt'`, `entity_id` = attempt id, `payload` `{ title, classId, assessmentId, submittedAt, automatic }` (`automatic` = the attempt was finalized as `auto_submitted`), `actor_id` = the student for a submission through the endpoint and NULL for the job; one notification for the student. This is the payload that feature 011 displays.
- BR23 record: `event_type` `assessment_change`, `entity_type` `'attempt'`, `payload` `{ change: 'enrollment_changed_during_attempt', title, classId, assessmentId, studentId, attemptNo, enrollmentStatus }`; one notification for the current responsible lecturer of the class.

### `audit_logs`

One action: `attempt.finalized_enrollment_inactive` (`actor_id` NULL, `entity_type` `'attempt'`, `entity_id`, `new_data` `{ enrollment_id, enrollment_status, assessment_id, attempt_status }`), written when an attempt is finalized as `submitted` or `auto_submitted` while its enrollment is not `active` (decided 14 Nov 2026, C15).

No audit row is written when S5 cancels an attempt with its assessment, neither by the job nor on a student's request: the row `assessment.cancel` of feature 006 is the record.

## 3. Tables read

| Table | For |
|---|---|
| `assessments` | visibility (`status`), the value `cancelled` of `status` for S4, S5 and the check of plan D11, title, instructions, `open_at`, `close_at`, `duration_minutes`, `max_attempts`, `score_policy`, `kind`, `purpose`, `class_id` |
| `assessment_items` | the questions of an attempt: `id`, `max_mark`. `position` is not read: the order shown is derived from the ids (plan D10) |
| `question_versions` | `question_type`, `prompt` of the version frozen in the item. Never read here: `feedback`, `case_sensitive`, `normalize_whitespace` |
| `question_options` | `id`, `content`; `position` only to keep the two options of a `true_false` question in the lecturer's order, and never sent. Never read here: `is_correct` |
| `question_accepted_answers` | never read by this feature |
| `enrollments`, `classes`, `courses` | the student's enrollment in the class of the assessment; class code and course title for the list; course for the BR17 check |
| `assessment_exceptions` | count of `extra_attempt` exceptions per enrollment and assessment, for "attempts allowed" in the list (created by feature 010; none exist in Sprint 2) |
| `teaching_assignments` | current responsible lecturer, recipient of the BR23 notification |
| `question_bank_grants` | through `BankPolicy.hasGrantInCourse` |

## 4. State transitions (`attempts.status`)

```text
(S1 insert) ──► in_progress ──S3, before the deadline (student)──────────────► submitted
                    │
                    ├──S3 at or after the deadline (student or exam screen)──► auto_submitted
                    ├──S4 (AutoSubmitJob, deadline passed)───────────────────► auto_submitted
                    ├──S5 (assessment cancelled: next request or AutoSubmitJob)───► cancelled
                    └──(feature 010, cancellation exception)─────────────────► cancelled
```

Finalized states are final for this feature. `finalized_at` is set once. S3 and S4 never submit an attempt that S5 should cancel: `findOwnAttempt` runs S5 before S3, and S4 leaves out attempts of cancelled assessments.

A response has no state; it exists from the first stored save of a question and is updated in place by every save with a higher revision.

## 5. Who decides what

| Fact | Decided by |
|---|---|
| Start time, deadline, save time, finalization time | database triggers, from the database clock |
| May this attempt start (window, limit, enrollment, class, published, answers released) | `attempts_guard` |
| Only one attempt in progress; attempt numbers unique | `uq_attempts_one_active`, `uq_attempts_no` |
| May this answer be stored (attempt open, deadline, item, option, type) | `responses_guard` |
| Which of two saves of one answer wins | the higher `revision` (S2 and `responses_guard`) |
| Finalized once | `WHERE status = 'in_progress'` of S3 and S4, the row lock, `attempts_finalized_once` |
| Whose attempt it is; may the caller know the assessment exists; conflict of interest (BR17) | the service (`findOwnAttempt`, visibility rule, `BankPolicy.hasGrantInCourse`) |
| No start on a cancelled assessment | `attempts_guard` (rule `attempts_published_assessment`) |
| No save and no submission after the assessment was cancelled | the service: `findOwnAttempt` reads `assessments.status`, runs S5 for the attempt and refuses the save (plan D11). After S5 also the database: `responses_attempt_open`, and S3 finds no attempt in progress |
| The order in which questions and options are shown | the service (`attempt-order.ts`, plan D10), from `attempts.id`, `assessment_items.id` and `question_options.id`; nothing stored |
| How many attempts an assessment allows | feature 006 (`assessments.max_attempts`); enforced at the start by `attempts_guard` (rule `attempts_limit`) |

## 6. Seed

No seed row is added. The published assessment AS1 "Week 3 quiz" of feature 006 (class `SE101-A`, open for 30 days from the seed run, 20 minutes, 3 attempts) is what S1 and S2 take in the quickstart. AS1 has no attempt in the seed, so every check starts from "0 attempts used". (Feature 009 later seeds two submitted attempts on another assessment, AS3 "Week 2 test"; the quickstart queries of this feature name their assessment for that reason.) AS1 is a practice assessment, so its 3 attempts and the score rule "highest" agree with the decision of 14 Nov 2026 (C7).

## 7. Multiple answers (after SCR-1, merged on 28 Nov 2026)

Status on 1 Dec 2026: SCR-1 is merged into `main` (28 Nov 2026, pull request #27). The text of this section is kept as it was written before the merge.

The current schema cannot store a response with more than one selected option. The change is requested as SCR-1 in `specs/005-question-bank/plan.md` and is not repeated here. What this feature will use once it is merged (names as proposed there):

| Object | Use by this feature |
|---|---|
| enum value `multiple_choice` of `question_type` | shown with check boxes; options shuffled like `single_choice` |
| table `response_options (attempt_id, assessment_item_id, option_id)` | written by statement S6 (plan D12): the set of ticked options of one answer. The `responses` row of the answer holds the revision and `saved_at`, with both answer columns NULL |
| guard of `response_options` | refuses rows when the attempt is not open, for an option of another question version, and for a question that is not `multiple_choice`; a row is never updated. Rule ids as proposed in SCR-1 on 23 Nov 2026: `response_options_attempt_open`, `response_options_option_in_version`, `response_options_multiple_choice_only`, `response_options_no_update` |
| `trg_responses_guard`, changed | refuses `selected_option_id` for a `multiple_choice` question (rule `responses_option_in_version`, condition widened) |

Until then nothing in sections 1 to 6 changes, and the three existing question types are built without it.
