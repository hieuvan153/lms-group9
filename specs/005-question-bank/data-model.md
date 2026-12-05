# Data Model: Question bank

This feature adds no table, column, constraint or trigger. Names are those of `database/01_schema.sql` (section 4) and `database/02_business_rules.sql` (R0, R4).

The question type multiple answers (decided 14 Nov 2026, C3) cannot be stored by this schema. The change is requested as SCR-1 in plan.md ("Schema change request") and is made by the database owner. Until it is merged the database is exactly as described here; the places it will change are marked "SCR-1".

## 1. Enums

| Enum | Values | Used for |
|---|---|---|
| `bank_permission` | `use`, `author`, `manage` | `question_bank_grants.permission`; order use < author < manage (plan D2) |
| `question_type` | `single_choice`, `true_false`, `fill_blank`; SCR-1 adds `multiple_choice` | `question_versions.question_type` |
| `question_version_status` | `draft`, `approved`, `retired` | `question_versions.status` |

## 2. Tables written

### `question_banks`

| Column | Type | Written by this feature |
|---|---|---|
| `id` | uuid, PK, default `uuidv7()` | database |
| `course_id` | uuid, FK → `courses`, NOT NULL | at creation; immutable (`question_banks_immutable`) |
| `name` | varchar(150), NOT NULL | at creation |
| `description` | text | at creation |
| `created_by` | uuid, FK → `users`, NOT NULL | the Admin |
| `created_at` | timestamptz, default `now()` | database |
| `archived_at` | timestamptz | not used by this feature (always NULL) |

Constraint: `uq_question_banks_course_name` UNIQUE (`course_id`, `name`).

### `question_bank_grants`

| Column | Type | Written by this feature |
|---|---|---|
| `id` | uuid, PK | database |
| `bank_id` | uuid, FK → `question_banks`, NOT NULL | at grant; immutable |
| `lecturer_id` | uuid, FK → `lecturer_profiles (user_id)`, NOT NULL | at grant; immutable |
| `permission` | `bank_permission`, NOT NULL | at grant; immutable |
| `granted_by` | uuid, FK → `users`, NOT NULL | the Admin, or the lecturer with manage who granted (decided 13 Nov 2026); immutable |
| `granted_at` | timestamptz, default `now()` | database; immutable |
| `revoked_by` | uuid, FK → `users` | at revocation |
| `revoked_at` | timestamptz | at revocation, `statement_timestamp()` |

Constraints and triggers:

- `uq_question_bank_grants_active` UNIQUE (`bank_id`, `lecturer_id`) WHERE `revoked_at IS NULL`: one current grant per lecturer and bank.
- `ck_question_bank_grants_period` (`revoked_at >= granted_at`), `ck_question_bank_grants_revoker` (`revoked_by` only with `revoked_at`).
- `question_bank_grants_immutable`: `bank_id`, `lecturer_id`, `permission`, `granted_by`, `granted_at` never change.
- `question_bank_grants_revoked_once` (trigger `trg_revoke_once`): `revoked_at` / `revoked_by` are set once, not in the future, never cleared.
- `question_bank_grants_no_delete`: rows are never deleted.

### `questions`

| Column | Type | Written by this feature |
|---|---|---|
| `id` | uuid, PK | database |
| `bank_id` | uuid, FK → `question_banks`, NOT NULL | at creation; immutable (`questions_immutable`) |
| `topic` | varchar(150) | at creation |
| `created_by` | uuid, FK → `users`, NOT NULL | the lecturer |
| `created_at` | timestamptz | database |
| `archived_at` | timestamptz | NULL at creation; set once by the archive action, `statement_timestamp()` (story 5); never cleared by this feature |

`questions_immutable` freezes only `bank_id`, so the archive action may set `archived_at`. No rule of the database reads `questions.archived_at`: everything an archived question refuses (new version, approval, selection into an assessment) is an application check (plan D5; selection is feature 006).

### `question_versions`

| Column | Type | Written by this feature |
|---|---|---|
| `id` | uuid, PK | database |
| `question_id` | uuid, FK → `questions`, NOT NULL | at creation |
| `version_no` | integer, NOT NULL, > 0 | 1 for a new question, else highest + 1 |
| `question_type` | `question_type`, NOT NULL | type of the question (same for all versions, FR-013) |
| `prompt` | text, NOT NULL | 1 to 5,000 characters (DTO) |
| `feedback` | text | 0 to 5,000 characters (DTO) |
| `case_sensitive` | boolean, NOT NULL, default false | fill in the blank only; false for the other types |
| `normalize_whitespace` | boolean, NOT NULL, default true | fill in the blank only; true for the other types |
| `status` | `question_version_status`, NOT NULL, default `draft` | `draft` at insert; `approved`, `retired` by the two actions |
| `created_by` | uuid, FK → `users`, NOT NULL | the author; never changes |
| `created_at` | timestamptz | database |
| `reviewed_by` | uuid, FK → `users` | the reviewer, at approval |
| `reviewed_at` | timestamptz | at approval, `statement_timestamp()` |

Constraints: `uq_question_versions_no` UNIQUE (`question_id`, `version_no`); `uq_question_versions_id_question` UNIQUE (`id`, `question_id`) (target of the composite key of `assessment_items`, feature 006); `ck_question_versions_no`; `ck_question_versions_reviewer` (`reviewed_by` and `reviewed_at` together); `ck_question_versions_approved` (`status = 'draft'` or `reviewed_by` set); `ck_question_versions_reviewer_not_author` (`reviewed_by <> created_by`).

Trigger `question_versions_guard` (rule R4):

| Rule id | Refuses |
|---|---|
| `question_versions_initial_status` | an insert with a state other than `draft` |
| `question_versions_author_immutable` | a change of `created_by` on a draft |
| `question_versions_answer_key` | approval when the key does not fit the type: `single_choice` needs ≥ 2 options, exactly 1 correct, no accepted answer; `true_false` needs exactly 2 options, exactly 1 correct, no accepted answer; `fill_blank` needs ≥ 1 accepted answer and no option. SCR-1 adds: `multiple_choice` needs ≥ 2 options, ≥ 1 correct, no accepted answer |
| `question_versions_immutable` | any change of content, author or reviewer of a version that is not a draft; deleting a version that is not a draft |
| `question_versions_status_transition` | any state change of a non-draft version other than `approved` → `retired` |

### `question_options` (single choice, true/false; after SCR-1 also multiple answers)

| Column | Type | Written by this feature |
|---|---|---|
| `id` | uuid, PK | database |
| `question_version_id` | uuid, FK → `question_versions` ON DELETE CASCADE, NOT NULL | at creation of the version |
| `position` | smallint, NOT NULL, > 0 | 1..n in the order given |
| `content` | text, NOT NULL | 1 to 5,000 characters (DTO); "True" / "False" for `true_false` |
| `is_correct` | boolean, NOT NULL, default false | true for exactly one option; for `multiple_choice` (SCR-1) for one or more |

Constraints: `uq_question_options_position` UNIQUE (`question_version_id`, `position`); `uq_question_options_one_correct` UNIQUE (`question_version_id`) WHERE `is_correct` (dropped by SCR-1, because it allows one correct option for every type). Trigger `question_options_lock`: insert, update and delete only while the version is a draft (`question_versions_immutable`); it locks the version row `FOR SHARE`, so an approval running at the same time waits and then counts the final key.

### `question_accepted_answers` (fill in the blank)

| Column | Type | Written by this feature |
|---|---|---|
| `id` | uuid, PK | database |
| `question_version_id` | uuid, FK → `question_versions` ON DELETE CASCADE, NOT NULL | at creation of the version |
| `answer_text` | varchar(500), NOT NULL | as typed |

Constraint: `uq_question_accepted_answers` UNIQUE (`question_version_id`, `answer_text`). Trigger `question_accepted_answers_lock`: as for options.

### `audit_logs`

Four actions (plan D6): `question_bank.grant`, `question_bank.revoke`, `question.archive`, `question_version.retire` (decided 5 Dec 2026, G19: `entity_type` `question_version`, `entity_id` the version, old `{ status: 'approved' }`, new `{ status: 'retired', bank_id, question_id, version_no }`; no question content). `question_versions` keeps no retiring actor or time; the audit row is the record of both. No column or table is added.

## 3. Tables read

| Table | For |
|---|---|
| `courses` | course of a bank (`id`, `code`, `title`, `archived_at`) |
| `users`, `user_roles`, `lecturer_profiles` | the grantee holds an active LECTURER role and has a profile; names in lists |
| `enrollments`, `classes` | conflict of interest: an `enrollments` row with `status = 'active'` whose class has the bank's `course_id` |

## 4. State transitions

Question version (`question_versions.status`):

```text
(insert) ──► draft ──approve (manage, not the author)──► approved ──retire (manage)──► retired
```

No other change exists. Anything out of `retired`, and any change of an approved version other than its retirement, is refused by the database rule `question_versions_status_transition`. `draft` → `retired` is refused by the service, with the same code: the database checks the state change only for a version that has left `draft`, so the conditional update of plan D5 (`… WHERE status = 'approved'`) is what stops it. A draft is never changed by this feature after its insert.

Bank grant:

```text
(insert) ──► current (revoked_at IS NULL) ──revoke (Admin, or a lecturer with manage on the bank)──► revoked (final)
```

A new permission after a revocation is a new row.

Question (`questions.archived_at`):

```text
(insert) ──► in use (archived_at IS NULL) ──archive (author or manage)──► archived (final)
```

Archiving changes no version: each keeps its state. An archived question takes no new version and no approval, and is left out of the question list unless the filter `archived` is on. There is no way back and no delete.

## 5. What each permission reads and writes

| Action | use | author | manage | Admin without Lecturer role |
|---|---|---|---|---|
| See the bank in "Question banks" | yes | yes | yes | Admin page: name, course, grants |
| Read approved versions with their key | yes | yes | yes | no |
| Read draft and retired versions | no | yes | yes | no |
| Create a question, save a new version | no | yes | yes | no |
| Archive a question | no | yes | yes | no |
| Approve a draft written by someone else | no | no | yes | no |
| Retire an approved version | no | no | yes | no |
| Grant and revoke permissions on the bank | no | no | yes, except the own grant (FR-011, decided 13 Nov 2026) | yes |

## 6. Seed rows added (`database/seed/seed-data.json`, inserted by `backend/scripts/seed.ts` after the Sprint 1 rows, in the same transaction)

| # | Table | Rows |
|---|---|---|
| 16 | `question_banks` | QB1: course `SE101`, `name` "SE101 question bank", `created_by` A1 |
| 17 | `question_bank_grants` | QB1 × L1 `manage`; QB1 × L2 `author`; `granted_by` A1 |
| 18 | `questions` | Q1 to Q5 in QB1; `topic` "Process models" (Q1), "Scrum" (Q2, Q3), "UML" (Q4), "Testing" (Q5); `created_by` = the author below |
| 19 | `question_versions` (`version_no` 1, inserted as `draft`) | Q1 `single_choice`, author L2, prompt "Which process model delivers the system in a series of increments?"; Q2 `true_false`, author L2, "In Scrum, the Product Owner orders the product backlog."; Q3 `fill_blank`, author L2, "The Scrum event held every working day is the daily ____.", `case_sensitive` false, `normalize_whitespace` true; Q4 `single_choice`, author L2, "Which UML diagram shows the order of messages between objects?"; Q5 `true_false`, author L1, "A unit test checks the whole system in a real browser." |
| 20 | `question_options` | Q1: "Waterfall", "Incremental development" (correct), "Big-bang integration", "Code-and-fix"; Q2: "True" (correct), "False"; Q4: "Sequence diagram" (correct), "Class diagram", "Use case diagram", "Deployment diagram"; Q5: "True", "False" (correct) |
| 21 | `question_accepted_answers` | Q3: "scrum", "stand-up", "standup" |
| 22 | `question_versions` (update) | Q1, Q2, Q3: `status` `approved`, `reviewed_by` L1, `reviewed_at` now. Q4 and Q5 stay drafts |

Rules the seed must satisfy: versions are inserted as drafts and approved by a later statement (`question_versions_initial_status`); the key rows are inserted before the approval (`question_versions_answer_key`, `question_versions_immutable`); the reviewer L1 is not the author L2 (`ck_question_versions_reviewer_not_author`). Q5 is a draft written by L1, who holds manage: it is the fixture for "the author cannot approve".

The seed holds no multiple-answers question: it must load on the schema as it is before SCR-1. Tests of that type build their own question with `createQuestionVersion` (tasks.md T061).
