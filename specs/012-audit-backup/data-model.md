# Data Model: Audit log and backup

No table, column, constraint, trigger or view is added or changed. Names are those of `database/01_schema.sql` and `02_business_rules.sql`, checked again on 1 Dec 2026 against the scripts on `main`.

## 1. Table read and written

### `audit_logs` (read by this feature; inserted by every feature; never updated or deleted)

| Column | Type | Use |
|---|---|---|
| `id` | uuid, `uuidv7()` | key; second sort key of the list |
| `actor_id` | uuid → `users (id)`, NULL | the acting user; NULL = system or job (the restore script) |
| `action` | varchar(100), NOT NULL | `<thing>.<verb>`, lower case with underscores, for example `enrollment.status_change`; every writer on `main` follows this form |
| `entity_type` | varchar(50), NOT NULL | kind of the changed record (section 2) |
| `entity_id` | uuid, NULL | the changed record; NULL for `backup` |
| `old_data` | jsonb, NULL | values before the change |
| `new_data` | jsonb, NULL | values after the change |
| `reason` | text, NULL | the reason typed by the user, where the change has one |
| `ip_address` | inet, NULL | `CurrentUser.ip` of the request; NULL for a row without actor. The rows of module `classes` do not fill it yet (T043) |
| `occurred_at` | timestamptz, NOT NULL, default `now()` | set by the database |

Indexes used by the list: `ix_audit_logs_entity (entity_type, entity_id, occurred_at DESC)`, `ix_audit_logs_actor (actor_id, occurred_at DESC)`.

Guards:

| Guard | Effect |
|---|---|
| Trigger `audit_logs_append_only` (BEFORE UPDATE OR DELETE, per row; function `trg_append_only`) | raises rule `audit_logs_append_only` |
| Trigger `audit_logs_no_truncate` (BEFORE TRUNCATE, per statement; the same function) | raises rule `audit_logs_append_only` |
| Rights of `lms_app` (`database/setup/app_role.sql`, feature 001) | UPDATE and DELETE on `audit_logs` are revoked, and TRUNCATE is revoked on every table: "permission denied" (code `42501`) before any trigger runs. SELECT and INSERT stay |

Read only: `users` (`id`, `full_name`, `email`) for the actor.

## 2. Audited changes and their rows

One row per change. "Written by" is the feature whose service inserts the row in its own transaction. The rows of features 002 to 007 are those the code on `main` writes (read on 1 Dec 2026; the files are in plan.md D3). The rows marked "Sprint 3" have no writer yet; they are copied from the plans of their features, and if a plan changes, the plan wins. Feature 007 writes one row (the BR23 record); feature 008 writes none: saving answers, submission and automatic grading are not in the list of audited changes. The list was confirmed as sufficient on 14 Nov 2026; of the changes decided that day, only the withdrawal from approval adds a line. On 5 Dec 2026 the retirement of a question version was added (G19). The job of feature 007 that cancels the attempts in progress of a cancelled assessment writes no row: `assessment.cancel` is the record. `deadline_reminder` events, announcements and changes of a class's status write no row.

| `action` | `entity_type` | `entity_id` | `old_data` → `new_data` | Written by |
|---|---|---|---|---|
| `account.create` | `user` | account | – → `{ email, full_name, roles, sign_in }` (`sign_in` is `local` or `microsoft`); also written when the roster import creates a student account | 002 |
| `account.suspend`, `account.reactivate` | `user` | account | `{ status }` → `{ status }` | 002 |
| `account.reset_password` | `user` | account | – → `{ must_change_password: true }`; no password data | 002 |
| `role.grant` | `user` | account | – → `{ role_code }` | 002 |
| `role.revoke` | `user` | account | `{ role_code }` → – | 002 |
| `enrollment.create` | `enrollment` | enrollment | – → `{ class_id, student_id, status: 'active' }`, `reason` "Roster import" | 003 |
| `enrollment.status_change` | `enrollment` | enrollment | `{ status }` → `{ status }`, `reason` | 003 |
| `teaching_assignment.assign` | `teaching_assignment` | assignment | – → `{ class_id, lecturer_id, teaching_role }` | 003 |
| `teaching_assignment.replace_responsible` | `teaching_assignment` | the new assignment | `{ class_id, lecturer_id, teaching_role }` of the lecturer replaced (absent when the class had none) → the same three values of the new one | 003 |
| `teaching_assignment.end` | `teaching_assignment` | assignment | `{ class_id, lecturer_id, teaching_role }` → –, `reason` when given | 003 |
| `roster_delegation.grant`, `.remove` | `teaching_assignment` | the new assignment row (a change of the delegation ends the row and starts a new one) | `{ can_manage_roster }` → `{ can_manage_roster }` | 003 |
| `publication.publish` | `material_publication` | publication | `{ status }` or – → `{ status, material_version_id, release_at, available_until, allow_download }` | 004 |
| `publication.update` | `material_publication` | publication | `{ release_at, available_until, allow_download }` old → new | 004 |
| `publication.switch_version` | `material_publication` | publication | `{ material_version_id }` → `{ material_version_id }`, `reason` = the note | 004 |
| `publication.hide`, `publication.show` | `material_publication` | publication | `{ status }` → `{ status }` | 004 |
| `question_bank.grant` | `question_bank_grant` | grant | – → `{ bank_id, lecturer_id, permission }` | 005 |
| `question_bank.revoke` | `question_bank_grant` | grant | `{ bank_id, lecturer_id, permission }` → – | 005 |
| `question_version.retire` (decided 5 Dec 2026, G19) | `question_version` | version | `{ status: 'approved' }` → `{ status: 'retired', bank_id, question_id, version_no }`; no question content | 005 story 4 (Sprint 3) |
| `assessment.publish` | `assessment` | assessment | `{ status }` → `{ status: 'published' }` | 006 |
| `assessment.cancel` | `assessment` | assessment | `{ status }` → `{ status: 'cancelled' }`, `reason`; one row per cancelled assessment, whatever happens to its attempts | 006 |
| `assessment.replace` | `assessment` | the original | – → `{ replacement_id }`; publishing the replacement also writes `assessment.publish` on the replacement and `assessment.cancel` on the original (reason "Replaced by a corrected assessment") | 006 story 5 (Sprint 3) |
| `assessment.submit_for_approval` | `assessment` | assessment | – → `{ approval_id }`, with `resubmitted: true` when the request of an earlier withdrawal is used again | 006 |
| `assessment.approve`, `assessment.reject` | `assessment` | assessment | – → `{ approval_id, status }`; `reason` = the decision note | 006 |
| `assessment.return_to_draft` | `assessment` | assessment | `{ status: 'approved' }` → `{ status: 'draft' }` | 006 |
| `assessment.withdraw_from_approval` (decided 14 Nov 2026) | `assessment` | assessment | `{ status: 'pending_approval' }` → `{ status: 'draft', approval_id }`, no `reason`; as in the plan of 006 (D12) | 006 |
| `assessment.exam_window` | `assessment` | assessment | `{ window_starts_at, window_ends_at }` old → new | 006 |
| `attempt.finalized_enrollment_inactive` | `attempt` | attempt | – → `{ enrollment_id, enrollment_status, assessment_id, attempt_status }`; `actor_id` NULL (BR23) | 007 |
| `assessment.release_responses` | `assessment` | assessment | – → `{ responses_released_at }` | 009 (Sprint 3) |
| `assessment.release_answers` | `assessment` | assessment | – → `{ answers_released_at }` | 009 (Sprint 3) |
| `result.publish` | `assessment` | assessment | – → `{ results_published }` (a count); no row when nothing was left to publish | 009 (Sprint 3) |
| `review_request.decide` | `review_request` | request | `{ status: 'open' }` → `{ status }` and `result_id` when accepted, `reason` = decision note | 010 (Sprint 3) |
| `result.correct` | `result` | the new result version | `{ result_id, version_no }` → `{ version_no, basis }`, `reason`; a regrading writes `regrade.decide` instead of one such row per attempt | 010 (Sprint 3) |
| `regrade.decide` | `regrade_decision` | decision | – → `{ assessment_item_id, from_question_version_id, to_question_version_id, results_created }`, `reason` | 010 (Sprint 3) |
| `assessment_exception.record` | `assessment_exception` | exception | – → `{ exception_type, assessment_id, enrollment_id, attempt_id, extra_minutes, score_policy, effective_from, effective_until }`, `reason` | 010 (Sprint 3) |
| `backup.create` | `backup` | NULL | – → `{ name, database_bytes, files_bytes }` | 012 (Sprint 3) |
| `backup.restore` | `backup` | NULL | – → `{ name }`; `actor_id` NULL | 012 (`scripts/restore.sh`, Sprint 3) |

Written outside the list (plan.md D3): the list above is the list of changes that must have an entry; it does not forbid a further one.

| `action` | `entity_type` | `entity_id` | `old_data` → `new_data` | Written by |
|---|---|---|---|---|
| `question.archive` | `question` | question | – → `{ bank_id }`; no question content | 005 story 5 (Sprint 3) |

Values offered in the "Kind of change" filter (decided 5 Dec 2026, G18): the seven areas of the list of the spec (story 2). An area is a set of actions, not a kind of record. The client holds this table as `AUDIT_AREAS` (plan.md D2); the server holds every action of the table in `AUDIT_ACTIONS` and refuses any other value of the query parameter `action`. Each action is in exactly one area.

| Kind of change (area) | Actions |
|---|---|
| Accounts and roles | `account.create`, `account.suspend`, `account.reactivate`, `account.reset_password`, `role.grant`, `role.revoke` |
| Enrollment and teaching | `enrollment.create`, `enrollment.status_change`, `teaching_assignment.assign`, `teaching_assignment.replace_responsible`, `teaching_assignment.end`, `roster_delegation.grant`, `roster_delegation.remove` |
| Publication of materials | `publication.publish`, `publication.update`, `publication.switch_version`, `publication.hide`, `publication.show` |
| Question banks | `question_bank.grant`, `question_bank.revoke`, `question_version.retire`, `question.archive` (written outside the list) |
| Assessments | `assessment.publish`, `assessment.cancel`, `assessment.replace`, `assessment.submit_for_approval`, `assessment.withdraw_from_approval`, `assessment.approve`, `assessment.reject`, `assessment.return_to_draft`, `assessment.exam_window`, `assessment_exception.record`, `attempt.finalized_enrollment_inactive`, `assessment.release_responses`, `assessment.release_answers` |
| Results | `result.publish`, `result.correct`, `review_request.decide`, `regrade.decide` |
| Operations | `backup.create`, `backup.restore` |

Forty-one actions. `result.publish` is a row about an assessment (`entity_type` `assessment`) and is found under "Results"; the two releases of feature 009 are also rows about an assessment and are found under "Assessments", where the list of the spec puts them.

Labels of `entity_type` for the column "Kind" of the list (display only, not a filter; the constant `ENTITY_TYPE_LABELS` of the client): `user` Account; `enrollment` Enrollment; `teaching_assignment` Teaching assignment; `material_publication` Material publication; `question_bank_grant` Question bank permission; `question` Question; `question_version` Question version; `assessment` Assessment; `attempt` Attempt; `assessment_exception` Assessment exception; `result` Result; `review_request` Review request; `regrade_decision` Regrading; `backup` Backup. The first five and `assessment` and `attempt` have rows on `main`; the others get rows in Sprint 3. A value without a label is shown as stored.

Keys that must never appear in `old_data` or `new_data`, at any depth (plan.md D4; scores stay out of the audit log, decided 14 Nov 2026): `password`, `password_hash`, `temporaryPassword`, `is_correct`, `answer_text`, `text_answer`, `selected_option_id`, `awarded_mark`, `total_marks`, `prompt`, `feedback`. A key is compared as a whole name: `must_change_password` (row `account.reset_password`) is not one of them. The names are those of the columns `question_options.is_correct`, `question_accepted_answers.answer_text`, `responses.text_answer` and `selected_option_id`, `result_item_marks.awarded_mark`, `results.total_marks`, `question_versions.prompt` and `feedback`.

## 3. Backup folder (files, not tables)

`BACKUP_DIR` (container `/backups`, host `./backups`; the folder is in the repository with `.gitkeep`, its content is ignored by git):

```text
backups/
├── 20261214-093000/              one backup; the name is its UTC time
│   ├── database.dump             pg_dump, custom format, whole database
│   ├── files.tar.gz              content of FILES_DIR without tmp/ (materials/<material id>/<file>)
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
| `BACKUP_DIR` (new) | api | root folder of the backups: `/backups` in the container (set in `docker-compose.yml`), `../backups` when the API runs on the host (the default, resolved from `backend/` like `FILES_DIR`). Added in `backend/src/config/env.ts`, `.env.example`, `backend/test/helpers/global-setup.ts` (a temporary folder) and the `environment` list of the service `api` |
| `FILES_DIR` (feature 001) | api | the folder that is archived: `/data/files` in the container (named volume `material-files`), `./storage` on the host |
| `DATABASE_URL`, `PGUSER`, `PGPASSWORD` (feature 001) | api | connection of the dump. In Compose the URL has no user and no password; they are in `PGUSER` and `PGPASSWORD` (the account `lms_app`) |
| `POSTGRES_USER`, `POSTGRES_DB` (existing, `.env`) | `scripts/restore.sh` | owner and database name for the restore; the same values, and the same `APP_DB_USER`, on a second machine (plan.md D6) |

## 5. States

A backup has no state in the database. On disk: `<name>.partial` (being written) → `<name>` (complete, has `manifest.json`), or removed on failure.

An audit row has one state: written. There is no transition.
