# Data Model: Audit log and backup

No table, column, constraint, trigger or view is added or changed. Names are those of `database/01_schema.sql` and `02_business_rules.sql`.

## 1. Table read and written

### `audit_logs` (read by this feature; inserted by every feature; never updated or deleted)

| Column | Type | Use |
|---|---|---|
| `id` | uuid, `uuidv7()` | key; second sort key of the list |
| `actor_id` | uuid → `users (id)`, NULL | the acting user; NULL = system or job (the restore script) |
| `action` | varchar(100), NOT NULL | `<thing>.<verb>`, lower case with underscores, for example `enrollment.status_change` |
| `entity_type` | varchar(50), NOT NULL | kind of the changed record (section 2) |
| `entity_id` | uuid, NULL | the changed record; NULL for `backup` |
| `old_data` | jsonb, NULL | values before the change |
| `new_data` | jsonb, NULL | values after the change |
| `reason` | text, NULL | the reason typed by the user, where the change has one |
| `ip_address` | inet, NULL | `CurrentUser.ip` of the request |
| `occurred_at` | timestamptz, NOT NULL, default `now()` | set by the database |

Indexes used by the list: `ix_audit_logs_entity (entity_type, entity_id, occurred_at DESC)`, `ix_audit_logs_actor (actor_id, occurred_at DESC)`.

Guards:

| Guard | Effect |
|---|---|
| Trigger `audit_logs_append_only` (BEFORE UPDATE OR DELETE, per row) | raises rule `audit_logs_append_only` |
| Trigger `audit_logs_no_truncate` (BEFORE TRUNCATE) | raises rule `audit_logs_append_only` |
| Rights of `lms_app` (`database/setup/app_role.sql`, feature 001) | no UPDATE, DELETE or TRUNCATE on `audit_logs`: "permission denied" before any trigger runs |

Read only: `users` (`id`, `full_name`, `email`) for the actor.

## 2. Audited changes and their rows

One row per change. "Written by" is the feature whose service inserts the row in its own transaction. The rows of features 002 to 006 are copied from their plans; if a plan changes, the plan wins. Feature 007 writes one row (the BR23 record); feature 008 writes none: saving answers, submission and automatic grading are not in the list of audited changes. The list was confirmed as sufficient on 14 Nov 2026; of the changes decided that day, only the withdrawal from approval adds a line. The job of feature 007 that cancels the attempts in progress of a cancelled assessment writes no row (spec assumption to confirm): `assessment.cancel` is the record. Archiving a question, `deadline_reminder` events, announcements and changes of a class's status write no row.

| `action` | `entity_type` | `entity_id` | `old_data` → `new_data` | Written by |
|---|---|---|---|---|
| `account.create` | `user` | account | – → state and roles | 002 |
| `account.suspend`, `account.reactivate` | `user` | account | `{ status }` → `{ status }` | 002 |
| `account.reset_password` | `user` | account | no password data | 002 |
| `role.grant`, `role.revoke` | `user` | account | role | 002 |
| `enrollment.create` | `enrollment` | enrollment | – → `{ class_id, student_id, status }` | 003 |
| `enrollment.status_change` | `enrollment` | enrollment | `{ status }` → `{ status }`, `reason` | 003 |
| `teaching_assignment.assign`, `.end`, `.replace_responsible` | `teaching_assignment` | assignment | `{ class_id, lecturer_id, teaching_role }` | 003 |
| `roster_delegation.grant`, `.remove` | `teaching_assignment` | assignment | `{ can_manage_roster }` | 003 |
| `publication.publish`, `.hide`, `.show`, `.switch_version`, `.update` | `material_publication` | publication | as in the plan of 004 | 004 |
| `question_bank.grant`, `question_bank.revoke` | `question_bank_grant` | grant | `{ bank_id, lecturer_id, permission }` | 005 |
| `assessment.publish` | `assessment` | assessment | `{ status }` → `{ status: 'published' }` | 006 |
| `assessment.cancel` | `assessment` | assessment | `{ status }` → `{ status: 'cancelled' }`, `reason`; one row per cancelled assessment, whatever happens to its attempts | 006 |
| `assessment.replace` | `assessment` | the original | – → `{ replacement_id }`; publishing the replacement also writes `assessment.publish` on the replacement and `assessment.cancel` on the original | 006 |
| `assessment.submit_for_approval`, `assessment.approve`, `assessment.reject`, `assessment.return_to_draft` | `assessment` | assessment | as in the plan of 006 (D12); `reason` = the decision note | 006 |
| `assessment.withdraw_from_approval` (decided 14 Nov 2026) | `assessment` | assessment | `{ status: 'pending_approval' }` → `{ status: 'draft', approval_id }`, no `reason`; as in the plan of 006 (D12) | 006 |
| `assessment.exam_window` | `assessment` | assessment | `{ window_starts_at, window_ends_at }` old → new | 006 |
| `attempt.finalized_enrollment_inactive` | `attempt` | attempt | – → `{ enrollment_id, enrollment_status, assessment_id, attempt_status }`; `actor_id` NULL (BR23) | 007 |
| `assessment.release_responses` | `assessment` | assessment | – → `{ responses_released_at }` | 009 |
| `assessment.release_answers` | `assessment` | assessment | – → `{ answers_released_at }` | 009 |
| `result.publish` | `assessment` | assessment | – → `{ results_published }` (a count) | 009 |
| `review_request.decide` | `review_request` | request | `{ status: 'open' }` → `{ status }`, `reason` = decision note | 010 |
| `result.correct` | `result` | the new result version | `{ result_id, version_no }` → `{ version_no, basis }`, `reason` | 010 |
| `regrade.decide` | `regrade_decision` | decision | – → `{ assessment_item_id, from_question_version_id, to_question_version_id, results_created }`, `reason` | 010 |
| `assessment_exception.record` | `assessment_exception` | exception | – → `{ exception_type, assessment_id, enrollment_id, attempt_id, extra_minutes, score_policy, effective_from, effective_until }`, `reason` | 010 |
| `backup.create` | `backup` | NULL | – → `{ name, database_bytes, files_bytes }` | 012 |
| `backup.restore` | `backup` | NULL | – → `{ name }`; `actor_id` NULL | 012 (`scripts/restore.sh`) |

Values of `entity_type` offered in the "Kind of change" filter, with their labels: `user` Accounts and roles; `enrollment` Enrollment; `teaching_assignment` Teaching assignments; `material_publication` Material publication; `question_bank_grant` Question bank permissions; `assessment` Assessments; `attempt` Attempts; `assessment_exception` Assessment exceptions; `result` Results; `review_request` Review requests; `regrade_decision` Regrading; `backup` Backups.

Keys that must never appear in `old_data` or `new_data` (plan.md D4; scores stay out of the audit log, decided 14 Nov 2026): `password`, `password_hash`, `temporaryPassword`, `is_correct`, `answer_text`, `text_answer`, `selected_option_id`, `awarded_mark`, `total_marks`, `prompt`, `feedback`.

## 3. Backup folder (files, not tables)

`BACKUP_DIR` (container `/backups`, host `./backups`, ignored by git):

```text
backups/
├── 20261214-093000/              one backup; the name is its UTC time
│   ├── database.dump             pg_dump, custom format, whole database
│   ├── files.tar.gz              content of FILES_DIR
│   └── manifest.json
├── 20261214-101500.partial/      a backup in progress or a failed one being removed; never listed
└── pre-restore-20261214-110000/  safety copy written by scripts/restore.sh; database.dump only; not listed
```

`manifest.json`:

| Field | Type | Meaning |
|---|---|---|
| `name` | string | folder name, `YYYYMMDD-HHmmss` (UTC, database clock) |
| `createdAt` | string (ISO instant) | the same time |
| `createdBy` | `{ id, fullName, email }` | the Admin who started it |
| `databaseBytes` | integer | size of `database.dump` |
| `filesBytes` | integer | size of `files.tar.gz` |

## 4. Settings

| Name | Used by | Meaning |
|---|---|---|
| `BACKUP_DIR` | api | root folder of the backups: `/backups` in the container, `../backups` when the API runs on the host |
| `FILES_DIR` (feature 001) | api | the folder that is archived |
| `DATABASE_URL` (feature 001) | api | connection of the dump (`lms_app`) |
| `POSTGRES_USER`, `POSTGRES_DB` (existing) | `scripts/restore.sh` | owner and database name for the restore |

## 5. States

A backup has no state in the database. On disk: `<name>.partial` (being written) → `<name>` (complete, has `manifest.json`), or removed on failure.

An audit row has one state: written. There is no transition.
