# Data Model: Assessment setup and publishing

This feature adds no table, column, constraint or trigger, also after the decisions of 14 Nov 2026 (C7 to C14): the attempt and score rules are application checks, the order of the items uses the existing column `position`, a withdrawal uses the existing transition `pending_approval>draft` and the existing request row. Names are those of `database/01_schema.sql` (section 5) and `database/02_business_rules.sql` (R0, R5, R6).

## 1. Enums

| Enum | Values |
|---|---|
| `assessment_kind` | `practice`, `assessed` |
| `assessment_purpose` | `weekly_quiz`, `midterm`, `final`, `other` |
| `assessment_status` | `draft`, `pending_approval`, `approved`, `published`, `cancelled` |
| `score_policy` | `highest`, `latest` |
| `approval_status` | `pending`, `approved`, `rejected` |
| `notification_event_type` | this feature uses `assessment_change` |

## 2. Tables written

### `assessments`

| Column | Type | Written by this feature |
|---|---|---|
| `id` | uuid, PK | database |
| `class_id` | uuid, FK → `classes`, NOT NULL | at creation; never changes (`assessments_class_immutable`) |
| `title` | varchar(200), NOT NULL | draft |
| `instructions` | text | draft |
| `kind` | `assessment_kind`, NOT NULL | draft; locked after the draft state |
| `purpose` | `assessment_purpose`, NOT NULL | draft; locked after the draft state |
| `status` | `assessment_status`, NOT NULL, default `draft` | state changes of section 4 |
| `open_at`, `close_at` | timestamptz | draft |
| `duration_minutes` | integer | draft; 1 to 600 |
| `max_attempts` | smallint, NOT NULL, default 1 | draft; 1 to 100 (`ck_assessments_max_attempts`); 1 when `kind = 'assessed'`, which includes every midterm and final exam; set by the lecturer when `kind = 'practice'` (service rules, FR-004; the database checks only the range) |
| `score_policy` | `score_policy`, NOT NULL, default `highest` | draft; `highest` when `kind = 'practice'` (service rule, FR-004) |
| `window_starts_at`, `window_ends_at` | timestamptz | the Admin (exam window) |
| `window_recorded_by` | uuid, FK → `users` | the Admin |
| `replaces_assessment_id` | uuid, FK → `assessments` | at creation of a replacement |
| `created_by` | uuid, FK → `users`, NOT NULL | the lecturer |
| `created_at` | timestamptz | database |
| `updated_at` | timestamptz | the service, `DbClock.now()`, on every change (no trigger maintains it) |
| `published_by` | uuid, FK → `users` | the responsible lecturer, in the publishing statement |
| `published_at` | timestamptz | the trigger, `statement_timestamp()`, in the publishing statement |
| `responses_released_by/at`, `answers_released_by/at` | | not used by this feature (feature 009) |

Constraints:

| Constraint | Meaning |
|---|---|
| `uq_assessments_replaces` | at most one replacement per original |
| `ck_assessments_not_self_replace` | an assessment does not replace itself |
| `ck_assessments_exam_is_assessed` | midterm and final are of kind assessed |
| `ck_assessments_duration` | 1 to 600 minutes |
| `ck_assessments_max_attempts` | 1 to 100 |
| `ck_assessments_open_close` | `close_at > open_at` when both are set |
| `ck_assessments_window_pair` | the three window columns are set together |
| `ck_assessments_window_order` | `window_ends_at > window_starts_at` |
| `ck_assessments_in_window` | with a window and both times set: `open_at >= window_starts_at` and `close_at <= window_ends_at` |
| `ck_assessments_publish_ready` | published needs `open_at`, `close_at`, `duration_minutes` |
| `ck_assessments_exam_window` | a published midterm or final has a window |
| `ck_assessments_approval_scope` | only midterm and final can be `pending_approval` or `approved` |
| `ck_assessments_published_by` | `published_by` and `published_at` together; set when published |

Trigger `assessments_guard` (rule R5):

| Rule id | Refuses |
|---|---|
| `assessments_initial_status` | an insert that is not a draft |
| `assessments_published_once` | setting or changing `published_by` / `published_at` outside the publishing statement |
| `assessments_class_immutable` | a change of `class_id` |
| `assessments_config_locked` | a change of `kind`, `purpose`, `max_attempts`, `score_policy` after the draft state |
| `assessments_under_approval_locked` | a change of `title`, `instructions`, `open_at`, `close_at`, `duration_minutes` while pending approval or approved |
| `assessments_status_transition` | any state change not in section 4 |
| `assessments_have_items` | `pending_approval` or `published` without an item |
| `assessments_need_request` | `pending_approval` without a pending approval request |
| `assessments_need_approval` | `approved` when the newest request is not approved; `published` for a midterm or final that is not `approved` |
| `assessments_class_closed` | `published` in a closed class (locks the class row `FOR SHARE`) |
| `assessments_replaces_same_class`, `assessments_replaces_cycle` | a replacement in another class; a replacement chain that returns to itself |
| `assessments_answers_sittings_open` | not reached by this feature (release of answers, feature 009) |

`assessments_no_delete`: rows are never deleted.

### `assessment_items`

| Column | Type | Written by this feature |
|---|---|---|
| `id` | uuid, PK | database |
| `assessment_id` | uuid, FK → `assessments`, NOT NULL | at insert |
| `question_id` | uuid, NOT NULL | the question of the selected version |
| `question_version_id` | uuid, NOT NULL | the selected version; composite FK `fk_assessment_items_version` (`question_version_id`, `question_id`) → `question_versions (id, question_id)` |
| `position` | smallint, NOT NULL, > 0 | at insert: highest position of the assessment + 1; rewritten to 1..n by a reorder of a draft (plan D4). It is the order of lecturer views, reviews and exports; the shuffled order that students see is derived per attempt by feature 007 and is not stored |
| `max_mark` | numeric(6,2), NOT NULL, > 0 | from the request; changeable in a draft |

Constraints: `uq_assessment_items_position` (`assessment_id`, `position`); `uq_assessment_items_question` (`assessment_id`, `question_id`): a question once per assessment, in any version; `ck_assessment_items_position`; `ck_assessment_items_max_mark`.

Trigger `assessment_items_guard` (rule R6): `assessment_items_locked` (insert, update, delete only while the assessment is a draft; locks the assessment row `FOR SHARE`); `assessment_items_version` (the version is `approved` and its bank belongs to the course of the class; checked on insert and on every update of the row, so also when `max_mark` or `position` changes).

Reordering: `uq_assessment_items_position` is not deferrable, so two rows can never hold the same position, not even inside one statement. The reorder first adds the highest position to every position of the assessment, then writes 1..n (plan D4).

Not guarded by the database: `questions.archived_at`. The service refuses to add an item whose question is archived (409 `question_archived`); items that exist stay.

### `assessment_approvals`

| Column | Type | Written by this feature |
|---|---|---|
| `id` | uuid, PK | database |
| `assessment_id` | uuid, FK → `assessments`, NOT NULL | at submission; immutable |
| `requested_by` | uuid, FK → `users`, NOT NULL | the submitting lecturer; immutable |
| `requested_at` | timestamptz | the trigger, `statement_timestamp()`; immutable |
| `status` | `approval_status`, NOT NULL, default `pending` | `approved` or `rejected` by the decision |
| `decided_by` | uuid, FK → `users` | the lead lecturer |
| `decided_at` | timestamptz | `statement_timestamp()` in the deciding statement |
| `decision_note` | text | required for a rejection (`ck_assessment_approvals_reject_note`) |

Constraints: `uq_assessment_approvals_pending` (`assessment_id`) WHERE `status = 'pending'`; `ck_assessment_approvals_decision` (decided fields exactly when not pending); `ck_assessment_approvals_reject_note`.

A request of an exam that was withdrawn from approval (plan D6) is not changed: it keeps `status = 'pending'` while its assessment is a `draft` (or, later, `cancelled` or of another purpose). No value of `approval_status` says "withdrawn"; the API derives it (`withdrawn` = request `pending` and assessment not `pending_approval`). The same row serves the next submission, because `uq_assessment_approvals_pending` allows one pending row per assessment and rows cannot be deleted.

Trigger `assessment_approvals_guard`: `assessment_approvals_initial_status`; `assessment_approvals_exam_only` (purpose midterm or final); `assessment_approvals_state` (new request only for a draft or pending exam; decision only while the exam is pending); `assessment_approvals_order` (each request is later than all earlier ones of the exam); `assessment_approvals_final` (a decided request never changes); `assessment_approvals_leader` (`decided_by` is `departments.leader_id` of the course's department). `assessment_approvals_immutable`, `assessment_approvals_no_delete`.

### `notification_events`, `notifications` (through `NotificationsService.notify`)

One `notification_events` row per publication or cancellation of a published assessment: `event_type` `assessment_change`, `entity_type` `'assessment'`, `entity_id`, `payload` (`change`: `published` or `cancelled`, `title`, `classId`, and for a publication `openAt`, `closeAt`, `replacesAssessmentId`), `actor_id`. One `notifications` row per student with an active enrollment (`recipient_id`, `event_id`; `uq_notifications_event` allows one per recipient and event).

### `audit_logs`

Actions of plan D12.

## 3. Tables read

| Table | For |
|---|---|
| `classes`, `courses`, `departments` | class state; course of the class; `departments.leader_id` (lead lecturer) |
| `teaching_assignments` | lecturer of the class, responsible lecturer (through `ClassPolicy`) |
| `enrollments` | recipients of notifications (`status = 'active'`) |
| `question_versions`, `questions`, `question_banks`, `question_options`, `question_accepted_answers` | the selected version, its bank (permission check), its content for the item list |
| `question_bank_grants` | through `BankPolicy` |
| `v_assessment_totals` | `item_count`, `max_total` per assessment |

## 4. State transitions (`assessments.status`)

```text
                         ┌ reject (lead lecturer) / withdraw (class lecturer) ┐
                         ▼                                                    │
(insert) ──► draft ──submit (lecturer of the class; midterm, final)──► pending_approval
               │  ▲                                                           │
               │  └── return to draft (lecturer of the class) ── approved ◄───┘ approve (lead lecturer)
               │                                                   │
               ├── publish (responsible lecturer; not midterm/final) ──► published ◄── publish (responsible lecturer)
               │                                                            │
               └── cancel ──► cancelled ◄── cancel (from approved) ◄────────┘ cancel; or replaced
```

Allowed by the database: `draft>pending_approval`, `draft>published`, `draft>cancelled`, `pending_approval>draft`, `pending_approval>approved`, `approved>draft`, `approved>published`, `approved>cancelled`, `published>cancelled`. This feature uses `pending_approval>draft` for a rejection by the lead lecturer and for a withdrawal by a lecturer of the class (decided 14 Nov 2026, C12). `cancelled` is final; `published` never goes back. `pending_approval>cancelled` does not exist: a pending exam is withdrawn or decided before it can be cancelled.

Approval request (`assessment_approvals.status`): `pending` → `approved` or `rejected`, once. A withdrawal does not change the request.

Cancelling a published assessment (directly or as the original of a published replacement) changes only `assessments.status` here. The attempts in progress on it are set to `cancelled` by the module `attempts` (feature 007; `in_progress>cancelled` of rule `attempts_status_transition`); this feature does not write `attempts`.

## 5. What is frozen when

| Moment | Frozen by the database | Frozen by the service |
|---|---|---|
| Leaves the draft state (submitted or published) | items and their order (`assessment_items_locked`); `kind`, `purpose`, `max_attempts`, `score_policy` (`assessments_config_locked`) | every setting: the update statement has `status = 'draft'` in its WHERE clause |
| Pending approval or approved | also `title`, `instructions`, `open_at`, `close_at`, `duration_minutes` (`assessments_under_approval_locked`) | – |
| Published | `published_by`, `published_at` (`assessments_published_once`); question versions are immutable once approved (feature 005) | title, instructions, times (see above) |
| Any time | the exam window may still be recorded by the Admin until publication (service rule `exam_window_locked` afterwards) | – |

## 6. Seed rows added (after the rows of feature 005, in the same transaction)

| # | Table | Rows |
|---|---|---|
| 23 | `departments` (update) | `SE`: `leader_id` = L3 (L3 is the lead lecturer of the subject group; L3 has no teaching assignment) |
| 24 | `assessments` (inserted as drafts) | AS1 "Week 3 quiz": class `SE101-A`, `kind` `practice`, `purpose` `weekly_quiz`, `open_at` = seed time − 1 day, `close_at` = seed time + 30 days, `duration_minutes` 20, `max_attempts` 3, `score_policy` `highest`, `created_by` L2. AS2 "Midterm exam": class `SE101-A`, `kind` `assessed`, `purpose` `midterm`, no times, no window, `max_attempts` 1, `created_by` L2 |
| 25 | `assessment_items` | AS1: Q1 version 1 (position 1, 2.00 marks), Q2 version 1 (position 2, 1.00), Q3 version 1 (position 3, 2.00). AS2: Q1 version 1 (position 1, 5.00), Q2 version 1 (position 2, 5.00) |
| 26 | `assessments` (update) | AS1: `status` `published`, `published_by` L1 (`published_at` set by the trigger). AS2 stays a draft |

Rules the seed must satisfy: assessments are inserted as drafts (`assessments_initial_status`); items are inserted while the assessment is a draft and reference approved versions of the same course; AS1 is published by a later statement that sets only `status` and `published_by`; class `SE101-A` is active (`assessments_class_closed`). No notification rows are seeded.
