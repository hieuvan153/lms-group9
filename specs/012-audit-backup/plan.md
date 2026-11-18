# Implementation Plan: Audit log and backup

**Branch**: `012-audit-backup` | **Date**: 2026-11-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/012-audit-backup/spec.md`

## Summary

Fill the rest of module `admin`: `AuditLogController` and `AuditLogService` read the table `audit_logs` for the Admin with filters by period, actor and kind of change; one API test (`audit-coverage`) performs every change of the spec's list and checks its row, and the gaps it shows are closed with `tx.audit_logs.create` inside the transaction of the change, as features 002 to 005 already do. `BackupController` and `BackupService` run the backup of Architecture 6.1 from the Admin page: `pg_dump` in custom format, then an archive of the material files, into one time-stamped folder under `BACKUP_DIR` (a host folder mounted in the api container), and an audit row `backup.create`. The restore is the shell script `scripts/restore.sh`, run on the server machine: check, confirm, safety dump, stop the application, `pg_restore`, unpack the files, start, audit row `backup.restore`.

## Technical Context

**Language/Version**: TypeScript (strict) on Node.js 24 LTS (feature 001); POSIX shell for `scripts/restore.sh` (Git Bash on Windows)

**Primary Dependencies**: from 001 and 002. No new npm package. New in the api image: the PostgreSQL 18 client programs (`pg_dump`, `pg_restore`), because a dump needs a client of the server's version. `tar` is already in the image.

**Storage**: PostgreSQL 18, table `audit_logs` (read here; inserted by every feature), read: `users`. Files: `FILES_DIR` (read by the backup), `BACKUP_DIR` (new; host folder `./backups`, mounted at `/backups` in the api container, ignored by git).

**Testing**: Jest unit tests beside the code, Supertest API tests in `backend/test/admin/`, Vitest with React Testing Library for the client logic of the two pages (`*.test.tsx` beside the pages), Playwright journeys in `e2e/tests/`, one manual restore test on a second machine (NFR10)

**Target Platform**: as feature 001 (Docker Compose on a team laptop; current Chrome, Edge, Firefox)

**Project Type**: Web application (API + client) plus one operations script

**Performance Goals**: audit list page in under 1 second with the existing indexes `ix_audit_logs_entity` and `ix_audit_logs_actor`; a backup of the demo data in under 2 minutes (SC-005)

**Constraints**: module `admin` may depend only on `auth`, `policy`, `prisma` (Architecture 3.3), with the two exceptions accepted on 14 Nov 2026 and recorded in Architecture 3.3: every module writes the table `audit_logs`, and the backup of `admin` reads the folder of the material files; `audit_logs` is append-only (trigger `audit_logs_append_only`, no UPDATE or DELETE right for `lms_app`); no schema change; no queue or background worker; the dump is never served over HTTP

**Scale/Scope**: 2 stories of the backlog, 4 stories in the spec, 3 endpoints, 2 screens, 1 script; tens of thousands of audit rows at most in the MVP

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Result |
|---|---|
| I. Requirements come first | Pass. Traces to US-7.5, US-7.6, UC-23 to UC-25, NFR7, NFR10, BR12, BR15, Architecture 6.1 and 6.2. The two points the sources left open (restore inside or outside the application; scores in audit rows) were decided on 14 Nov 2026 the way this plan implements them. BR14 has status Later and is not implemented. |
| II. The database guards data, the application guards access | Pass. Append-only is the database's rule and the role's missing rights; the API only reads `audit_logs` here. `@Roles('ADMIN')` on all three endpoints. Audit rows carry no answer key, response or mark, so the Admin reads none (BR12). |
| III. Simplicity first | Pass. No new package; the backup is two child processes and a manifest file; the restore is one script that follows the four steps of Architecture 6.1. No scheduler, no upload of backups, no retention job. |
| IV. Think before coding | Pass. Assumptions in the spec; decisions and rejected alternatives in research.md; open questions below. |
| V. Surgical changes | Pass. Files of other features are touched only where the coverage test shows a missing audit row (one `tx.audit_logs.create` call each) and for two menu entries. `backend/Dockerfile` and `docker-compose.yml` get one addition each. |
| VI. Goal-driven, test-first work | Pass. Each story has scenarios; the coverage test is written first and fails for every missing row; the restore is checked by the written test of quickstart.md part D. |

Re-check after design: no violation; Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/012-audit-backup/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md, tasks.md
├── contracts/api.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
.env.example                               CHANGED: BACKUP_DIR
.gitignore                                 CHANGED: backups/
docker-compose.yml                         CHANGED: api mounts ./backups at /backups
scripts/
└── restore.sh                             NEW: the restore procedure of Architecture 6.1
docs/architecture/architecture.md          CHANGED: section 6.1 names the page and the script (commands, not prose)
backend/
├── Dockerfile                             CHANGED: PostgreSQL 18 client programs in the runtime image
├── src/
│   ├── config/env.ts                      CHANGED: BACKUP_DIR (default /backups in the container, ../backups on the host)
│   ├── prisma/rule-messages.ts            unchanged (no new rule id reaches a user)
│   └── admin/
│       ├── admin.module.ts                CHANGED: declares the classes below
│       ├── audit-log.controller.ts        AuditLogController
│       ├── audit-log.service.ts           AuditLogService
│       ├── dto/list-audit-logs.dto.ts
│       ├── backup.controller.ts           BackupController
│       ├── backup.service.ts              BackupService
│       ├── backup-runner.ts               BackupRunner: runs pg_dump and tar as child processes
│       └── *.spec.ts
└── test/
    └── admin/
        ├── audit-log.api-spec.ts          list, filters, roles
        ├── audit-append-only.api-spec.ts  update, delete and truncate refused
        ├── audit-coverage.api-spec.ts     one case per change of the list
        └── backup.api-spec.ts             create, list, failure, roles (BackupRunner replaced by a fake)
frontend/src/
├── app/AppLayout.tsx                      CHANGED: Admin menu entries "Audit log", "Backups"
└── features/admin/
    ├── routes.tsx                         CHANGED: /admin/audit-log, /admin/backups
    ├── api.ts                             CHANGED: hooks useAuditLog, useBackups, useCreateBackup
    ├── AuditLogPage.tsx                   AuditLogPage
    ├── AuditLogPage.test.tsx              client unit tests: filter form, empty states, "System"
    ├── AuditEntryDialog.tsx               old and new values of one entry
    ├── BackupPage.tsx                     BackupPage
    └── BackupPage.test.tsx                client unit tests: running state, error messages, sizes, copied command
e2e/tests/audit-log.spec.ts, backup.spec.ts
```

Files of other features that receive a missing audit row are named by the coverage test, not here (see D3).

**Structure Decision**: module `admin` and client folder `features/admin`, both created by feature 001 and started by feature 002. The restore script is the first file under `scripts/` at the repository root, because it works on the Compose project, not inside one package.

## Design decisions

### D1. Design classes

Sequence Diagram 6 does not cover this feature and Class Diagram 3 draws only the domain class `AuditLog`. The classes follow the pattern of diagrams 4a and 4b (page → controller → service → `PrismaService`).

| Class | File | Operations |
|---|---|---|
| `AuditLogPage` | `frontend/src/features/admin/AuditLogPage.tsx` | `load(filter)`, `openEntry(entryId)` |
| `BackupPage` | `frontend/src/features/admin/BackupPage.tsx` | `load()`, `startBackup()` |
| `AuditLogController` | `backend/src/admin/audit-log.controller.ts` | `list(query): Page<AuditEntry>` |
| `AuditLogService` | `backend/src/admin/audit-log.service.ts` | `list(filter): Page<AuditEntry>` |
| `BackupController` | `backend/src/admin/backup.controller.ts` | `list(): Backup[]`, `create(): Backup` |
| `BackupService` | `backend/src/admin/backup.service.ts` | `list(): Backup[]`, `create(actor): Backup` |
| `BackupRunner` | `backend/src/admin/backup-runner.ts` | `dumpDatabase(targetFile)`, `archiveFiles(sourceDir, targetFile)` |

No policy operation is added: the three endpoints need only the role, checked by `RolesGuard` with `@Roles('ADMIN')` on both controllers.

### D2. Reading the log (`AuditLogService.list`)

- Filter (all optional, combined with AND): `from` and `to` on `occurred_at` (`from` inclusive, `to` exclusive); `actor`: case-insensitive "contains" on `users.full_name` or `users.email` of `actor_id` (rows without actor never match an actor filter); `entityType`: equals `entity_type`; `action`: `action` starts with the given text; `entityId`: equals `entity_id`.
- Order `occurred_at DESC, id DESC`; pagination with `PageQueryDto` (feature 001).
- Each row is returned with the actor's `id`, `fullName`, `email` (or `actor: null`), and `oldData`, `newData` exactly as stored. The service does not interpret or mask the JSON: what may be in it is decided when the row is written (D3).
- The values offered in the "Kind of change" box are not read from the server: the client holds the known values of `entity_type` (data-model.md section 2) with their English labels as a constant in `features/admin/api.ts`.

### D3. Coverage of the audited changes

The rule for writing rows is the one features 002 to 005 follow: `tx.audit_logs.create({ data: { actor_id, action, entity_type, entity_id, old_data, new_data, reason, ip_address } })` inside the `PrismaService.transaction` of the change; `ip_address` is `CurrentUser.ip`. No helper class is added: the call is one statement, and module `admin` may not be imported by the other modules anyway (Architecture 3.3). That every module writes `audit_logs`, a table owned by `admin`, is an accepted exception to rule 6 of Architecture 3.3 and is recorded there (Decided 14 Nov 2026).

`backend/test/admin/audit-coverage.api-spec.ts` has one case per line of data-model.md section 2. A case performs the change through its HTTP endpoint and asserts: exactly one new row with that `action`; `actor_id` is the acting user; `entity_type` and `entity_id` name the changed record; `old_data` / `new_data` as listed; and that the row's JSON contains none of the forbidden keys (D4). The file starts with the rows that features 002 to 005 specify (they pass when those features are done) and gets the cases of features 006 to 011 as those features are merged.

When a case fails because a listed change writes no row, the fix is made in the service of that change (one `tx.audit_logs.create` call, inside its existing transaction) by the developer of this feature, reviewed by the owner of that module. The action names are those of the plans of the features (data-model.md section 2 copies them).

The list after the decisions of 14 Nov 2026 (the Product Owner confirmed it as sufficient; no area is added):

- Withdrawal from approval (`pending_approval` → `draft`, feature 006) gets a coverage case: it is a step of the approval of an exam like `assessment.submit_for_approval` and `assessment.return_to_draft`. Feature 006 names it `assessment.withdraw_from_approval` in its plan (D12); data-model.md section 2 has the line and T019 the case.
- `assessment.cancel` stays one row per cancelled assessment, also when a published assessment with attempts in progress is cancelled and when the original is cancelled by the publication of its replacement. The job of module `attempts` that then sets those attempts to `cancelled` writes no audit row (spec assumption to confirm); the coverage case of `assessment.cancel` therefore still expects exactly one new row.
- No row and no case for archiving a question (feature 005), for the `deadline_reminder` events of the job of feature 011, for announcements and for changes of a class's status.

Scenario 3 of story 2 ("no change without its row") is tested once per module pattern, not per change: a unit test calls one service operation with a `PrismaService` whose `audit_logs.create` rejects, and checks that the change is not in the database afterwards. One such test for `UsersService.setStatus` is written here; it proves the pattern (`transaction(work)` rolls back).

### D4. What an audit row may contain

Checked by the coverage test over every row it produces (SC-003): the serialized `old_data` and `new_data` contain none of the keys `password`, `password_hash`, `temporaryPassword`, `is_correct`, `answer_text`, `text_answer`, `selected_option_id`, `awarded_mark`, `total_marks`, `prompt`, `feedback`. Result rows therefore carry ids and `version_no` only (features 009 and 010 follow this; BR12, Architecture 6.3). Decided 14 Nov 2026: the Admin does not see old and new scores in the audit log; they stay in the result history.

### D5. Backup (`BackupService.create(actor)`)

1. If a backup is running in this process → 409 `backup_in_progress`. A boolean field of the service is enough: there is one API process (Constitution III).
2. `name` = `DbClock.now()` formatted `YYYYMMDD-HHmmss` in UTC. Create `BACKUP_DIR/<name>.partial/`.
3. `BackupRunner.dumpDatabase(<dir>/database.dump)`: `execFile('pg_dump', ['--format=custom', '--file', target])` with the connection taken from `DATABASE_URL` and passed in the child's environment (`PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD`, `PGDATABASE`), so the password is not on a command line. The API's own account `lms_app` is used: it can read every table (feature 001, `app_role.sql`).
4. `BackupRunner.archiveFiles(FILES_DIR, <dir>/files.tar.gz)`: `execFile('tar', ['-czf', target, '-C', FILES_DIR, '.'])`. Database first, then files (Architecture 6.1). The folder is archived as a whole without interpreting it and without importing `materials`; that `admin` reads it is an accepted exception recorded in Architecture 3.3 (Decided 14 Nov 2026).
5. Write `<dir>/manifest.json`: `{ name, createdAt, createdBy: { id, fullName, email }, databaseBytes, filesBytes }` (sizes from `fs.stat`).
6. Rename `<name>.partial` to `<name>`. Insert the audit row `backup.create` (`entity_type` `backup`, `entity_id` NULL, `new_data` `{ name, database_bytes, files_bytes }`, `actor_id`, `ip_address`).
7. Any failure in 2 to 5: remove `<name>.partial`, log the child's error output, answer 500 `backup_failed` "The backup failed. Earlier backups are unchanged." The flag of step 1 is cleared in a `finally`.

No shell is used (`execFile`, fixed argument lists, no user input in any argument). The request stays open until the backup is done; with the demo data this is seconds.

`BackupService.list()`: read the sub-folders of `BACKUP_DIR` that contain `manifest.json` (so `.partial` folders and the `pre-restore-*` safety copies without manifest are skipped), return the manifests ordered by `name` descending. The list comes from the folder, not from `audit_logs`, because after a restore the database no longer knows the backups made after the restored one (story 3, scenario 6).

### D6. Restore (`scripts/restore.sh <name>`)

Run from the repository root on the server machine, by the person who operates it. The restore is this script and not an endpoint or a button (Decided 14 Nov 2026). Steps (Architecture 6.1, restore column, plus the two checks of UC-25):

1. Read `.env` for `POSTGRES_USER`, `POSTGRES_DB`. Stop with a message when `backups/<name>/database.dump` or `files.tar.gz` is missing.
2. Check readability without changing anything: `docker compose exec -T db pg_restore --list < backups/<name>/database.dump > /dev/null` and `tar -tzf backups/<name>/files.tar.gz > /dev/null`. On failure: "The backup cannot be read. Nothing was changed.", exit 1. (UC-25 2a)
3. Ask: "Type the backup name to replace the current data:". Any other input: "Cancelled. Nothing was changed.", exit 0. (UC-25 1a)
4. `docker compose stop proxy api`. (step 1 of the architecture)
5. Safety copy: `docker compose exec -T db pg_dump -U "$POSTGRES_USER" --format=custom "$POSTGRES_DB" > backups/pre-restore-<now>/database.dump`. On failure: start the application again and exit 1.
6. `docker compose exec -T db pg_restore -U "$POSTGRES_USER" --clean --if-exists --create -d postgres < backups/<name>/database.dump`: drops the database, creates it empty with its settings (time zone UTC) and loads the dump. (step 2)
7. Unpack the files into the volume: `docker compose run --rm --no-deps -v "$PWD/backups:/backups:ro" api tar -xzf /backups/<name>/files.tar.gz -C /data/files`. Existing files are not removed: a file without a row is harmless (Architecture 6.1). (step 3)
8. Insert the audit row with `psql` in the db container: `action` `backup.restore`, `entity_type` `backup`, `new_data` `{ "name": "<name>" }`, no actor.
9. `docker compose up -d` (runs `db-setup`, which re-applies the rights of `lms_app`, then `api` and `proxy`). Print: "Restored <name>. Check: sign in, open a material, open a published result." (step 4)

If step 6 fails, the script prints the command that restores the safety copy of step 5 and exits 1 with the application stopped.

On a second machine (NFR10): copy the folder `backups/<name>/` there, `docker compose up -d` once so that the containers and volumes exist, then run the script.

### D7. Client

- `AuditLogPage` (`/admin/audit-log`, Admin view): filter row with "From", "To" (date inputs), "Actor" (text), "Kind of change" (select of the `entityType` values with English labels, plus "All"); table with time (local), actor ("System" when null), action, kind, reason; "Details" opens `AuditEntryDialog` with identifier, network address and the old and new values side by side as formatted JSON. Empty states: "No entries yet." without filter, "No entries match." with one. Dates are sent as ISO instants: start of the "From" day and start of the day after "To" in the browser's time zone.
- `BackupPage` (`/admin/backups`): button "Start backup" (disabled while the request runs, text "Backup running…"), table with name, time, started by, database size, files size; a panel "Restore" with the text of the procedure: "A restore replaces all current data. It is run on the server machine: `./scripts/restore.sh <backup name>`." and a "Copy command" button per row. The 500 `backup_failed` and 409 `backup_in_progress` messages are shown above the table.
- `AppLayout`: entries "Audit log" and "Backups" in the Admin menu.

## Database rules and API errors

No endpoint of this feature changes a table other than by inserting one audit row, so no rule can reach a user.

Must never surface (a defect if they do): `audit_logs_append_only` (raised only by an UPDATE, DELETE or TRUNCATE of `audit_logs`; `audit-append-only.api-spec.ts` provokes it on purpose with the owner connection and checks that `lms_app` gets "permission denied" before the trigger is reached).

Errors raised by the application:

| Status | Code | When |
|---|---|---|
| 403 | `not_allowed` | the caller does not hold ADMIN |
| 400 | `validation_failed` | a filter is not a date, `from` is after `to`, `entityId` is not a UUID, a text filter is longer than 100 characters |
| 409 | `backup_in_progress` | a backup is already running |
| 500 | `backup_failed` | `pg_dump`, `tar` or a file operation failed; message "The backup failed. Earlier backups are unchanged." |

## Test approach

| Level | What | Where |
|---|---|---|
| Unit (real database) | `AuditLogService.list`: each filter alone and combined, order, rows without actor; `BackupService` with a fake `BackupRunner`: happy path writes folder, manifest and audit row; failure of each step removes the partial folder and writes no audit row; second call while running is refused; `list` skips `.partial` and `pre-restore-*`; rollback test of D3 | `backend/src/admin/*.spec.ts` |
| API | `GET /api/audit-logs` allowed for Admin and refused for lecturer, student, no session; filters; pagination; `POST` and `GET /api/backups` per role; append-only and truncate refusals; the coverage cases | `backend/test/admin/*.api-spec.ts` |
| Unit (client) | Client logic only, with Vitest and React Testing Library and the data hooks replaced by fakes: on `AuditLogPage` the refusal of a "From" date after the "To" date, the two dates turned into ISO instants, "System" for an entry without actor, the two empty-state texts; on `BackupPage` the "Backup running…" state, the 409 and 500 messages, the sizes in MB and the copied command. Nothing that the Playwright journeys already cover | `frontend/src/features/admin/AuditLogPage.test.tsx`, `BackupPage.test.tsx` |
| System | Admin finds an entry with the filters; a lecturer gets "Not allowed"; Admin starts a backup and sees it listed | `e2e/tests/audit-log.spec.ts`, `backup.spec.ts` |
| Manual | real `pg_dump` and `tar` in the api container; the full restore on the same machine and once on a second machine (NFR10), recorded in the sprint test report | quickstart.md parts C and D |

API and unit tests point `BACKUP_DIR` to a temporary folder and never call the real `pg_dump`: CI has no PostgreSQL 18 client. The real programs are covered by the manual part, which is short and is also the NFR10 check.

## Complexity Tracking

No violation of the constitution; nothing to justify.

## Open questions

Questions 1 (restore outside the application), 2 (scores in audit rows) and 7 (reading `FILES_DIR` from module `admin`) were answered on 14 Nov 2026 and are removed; see "Decisions of 14 Nov 2026" below. The remaining questions keep their numbers, because tasks.md and research.md refer to them.

3. **Rights of `lms_app` for `pg_dump`.** The role has SELECT on every table. Task T023 verifies a full dump with it. If a right is missing, the fix is a GRANT in `database/setup/app_role.sql` (approval of the database owner), not the owner's password in the API.
4. **Base image of `backend/Dockerfile`.** The client programs are installed from the PostgreSQL package repository of the image's distribution; the exact lines depend on the base image chosen in feature 001 (T022).
5. **Audit rows of features 007 and 008.** Feature 007 writes one row, `attempt.finalized_enrollment_inactive` (the BR23 record, without actor); feature 008 writes none. Saving answers, submission and automatic grading are not in the list of the spec. Since 14 Nov 2026 the job of feature 007 also cancels the attempts in progress of a cancelled assessment; this plan assumes that it writes no audit row (D3). If the Product Owner wants one row per cancelled attempt, feature 007 adds it in that job (without actor, like the BR23 row) and this feature adds one line to data-model.md section 2 and one coverage case.
6. **BR14** was named with this feature but is "Later" in the business rules. Nothing is built.
8. **Audit row of the withdrawal from approval.** The withdrawal was decided on 14 Nov 2026 for feature 006. Resolved: the plan of feature 006 (D12) names the row `assessment.withdraw_from_approval`, with `{ status: 'pending_approval' }` → `{ status: 'draft', approval_id }` and no reason; it is copied into data-model.md section 2. No longer open.

## Decisions of 14 Nov 2026

From `Questions_Human.md` (D20 to D23, E11). Every answer equals what this plan assumed; no design decision, endpoint or table use changes.

- **D20, scores in audit rows (former open question 2)**: ids and version numbers only; D4 stands.
- **D21, list of audited changes**: sufficient as it is; announcements and changes of a class's status are not audited. Checked against the other decisions of the day in D3: one line added (withdrawal from approval, feature 006), nothing removed.
- **D22, restore (former open question 1)**: `scripts/restore.sh` on the server machine; no endpoint, no button, no second service.
- **D23, keeping backups**: no retention job and no automatic copy; the operator removes old backups and copies them off the machine by hand.
- **E11, two exceptions to the architecture (former open question 7 and D3)**: accepted and recorded as exceptions in `docs/architecture/architecture.md` (section 3.3): every module writes the table `audit_logs`; the backup of `admin` reads `FILES_DIR`.

Added with the decision on client unit tests (E8, all features): the two test files of "Test approach", tasks T040 and T041.
