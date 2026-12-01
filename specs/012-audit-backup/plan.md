# Implementation Plan: Audit log and backup

**Branch**: `012-audit-backup` | **Date**: 2026-11-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/012-audit-backup/spec.md`

## Summary

Fill the rest of module `admin`: `AuditLogController` and `AuditLogService` read the table `audit_logs` for the Admin with filters by period, actor and kind of change; one API test (`audit-coverage`) performs every change of the spec's list and checks its row, and the gaps it shows are closed with `tx.audit_logs.create` inside the transaction of the change, as features 002 to 007 already do (the writers that exist on `main` are listed in D3). `BackupController` and `BackupService` run the backup of Architecture 6.1 from the Admin page: `pg_dump` in custom format, then an archive of the material files, into one time-stamped folder under `BACKUP_DIR` (a host folder mounted in the api container), and an audit row `backup.create`. The restore is the shell script `scripts/restore.sh`, run on the server machine: check, confirm, safety dump, stop the application, `pg_restore`, unpack the files, start, audit row `backup.restore`.

This plan was revised on 1 Dec 2026 against the code of Sprints 1 and 2; what changed is listed in "Changes of 1 Dec 2026" at the end.

## Technical Context

**Language/Version**: TypeScript (strict) on Node.js 24 LTS (feature 001); POSIX shell for `scripts/restore.sh` (Git Bash on Windows)

**Primary Dependencies**: from 001 and 002. No new npm package. New in the api image: the PostgreSQL 18 client programs (`pg_dump`, `pg_restore`), because a dump needs a client of the server's version. The image is `node:24.22.3-bookworm-slim` (Debian 12), whose own client package is version 15 and refuses a server of version 18; the package `postgresql-client-18` therefore comes from the package repository of the PostgreSQL project, which the image build must reach (D5, T022). `tar` and `gzip` are already in the image.

**Storage**: PostgreSQL 18, table `audit_logs` (read here; inserted by every feature), read: `users`. Files: `FILES_DIR` (read by the backup; in Compose the named volume `material-files` at `/data/files`), `BACKUP_DIR` (new; host folder `./backups`, mounted at `/backups` in the api container; its content is ignored by git).

**Testing**: Jest unit tests beside the code, Supertest API tests in `backend/test/admin/`, Vitest with React Testing Library for the client logic of the two pages (`*.test.tsx` beside the pages), Playwright journeys in `e2e/tests/`, one manual restore test on a second machine (NFR10)

**Target Platform**: as feature 001 (Docker Compose on a team laptop; current Chrome, Edge, Firefox)

**Project Type**: Web application (API + client) plus one operations script

**Performance Goals**: audit list page in under 1 second with the existing indexes `ix_audit_logs_entity` and `ix_audit_logs_actor`; a backup of the demo data in under 2 minutes (SC-005)

**Constraints**: module `admin` may depend only on `auth`, `policy`, `prisma` (Architecture 3.3), with the two exceptions accepted on 14 Nov 2026 and recorded in Architecture 3.3: every module writes the table `audit_logs`, and the backup of `admin` reads the folder of the material files; `audit_logs` is append-only (triggers `audit_logs_append_only` and `audit_logs_no_truncate`; no UPDATE, DELETE or TRUNCATE right for `lms_app`); no schema change; no queue or background worker; the dump is never served over HTTP

**Scale/Scope**: 2 stories of the backlog, 4 stories in the spec, 3 endpoints, 2 screens, 1 script; tens of thousands of audit rows at most in the MVP

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Result |
|---|---|
| I. Requirements come first | Pass. Traces to US-7.5, US-7.6, UC-23 to UC-25, NFR7, NFR10, BR12, BR15, Architecture 6.1 and 6.2. The two points the sources left open (restore inside or outside the application; scores in audit rows) were decided on 14 Nov 2026 the way this plan implements them. BR14 has status Later and is not implemented. |
| II. The database guards data, the application guards access | Pass. Append-only is the database's rule and the role's missing rights; the API only reads `audit_logs` here. `@Roles('ADMIN')` on all three endpoints. Audit rows carry no answer key, response or mark, so the Admin reads none (BR12). |
| III. Simplicity first | Pass. No new package; the backup is two child processes and a manifest file; the restore is one script that follows the four steps of Architecture 6.1. No scheduler, no upload of backups, no retention job. |
| IV. Think before coding | Pass. Assumptions in the spec; decisions and rejected alternatives in research.md; open questions below. |
| V. Surgical changes | Pass. Files of other features are touched only where the coverage test shows a missing audit row (one `tx.audit_logs.create` call each), for the network address that module `classes` does not write yet (T043), for two menu entries and for two routes. `backend/Dockerfile`, `docker-compose.yml` and `.github/workflows/e2e.yml` get one addition each. |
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
.gitignore                                 CHANGED: backups/* and !backups/.gitkeep
backups/.gitkeep                           NEW: the folder exists after a clone, owned by the person who cloned
docker-compose.yml                         CHANGED: api mounts ./backups at /backups and lists BACKUP_DIR in its environment
.github/workflows/e2e.yml                  CHANGED: one step makes backups/ writable for the api container before the stack starts
scripts/
├── spec_trace.py                          exists (not touched)
└── restore.sh                             NEW: the restore procedure of Architecture 6.1
docs/architecture/architecture.md          CHANGED: section 6.1 names the page and the script (commands, not prose)
backend/
├── Dockerfile                             CHANGED: PostgreSQL 18 client programs in the runtime image
├── src/
│   ├── config/env.ts                      CHANGED: BACKUP_DIR (default ../backups, as FILES_DIR has ./storage; Compose sets /backups)
│   ├── prisma/rule-messages.ts            unchanged (no new rule id reaches a user)
│   ├── classes/classes.service.ts,
│   │   classes/enrollments.service.ts     CHANGED by T043: the seven audit rows of module classes get ip_address
│   └── admin/                             exists: admin.module.ts, accounts.controller.ts, departments.controller.ts, dto/
│       ├── admin.module.ts                CHANGED: declares the classes below (it imports AuthModule; PrismaService and DbClock are global)
│       ├── audit-log.controller.ts        NEW: AuditLogController
│       ├── audit-log.service.ts           NEW: AuditLogService
│       ├── dto/list-audit-logs.dto.ts     NEW
│       ├── backup.controller.ts           NEW: BackupController
│       ├── backup.service.ts              NEW: BackupService
│       ├── backup-runner.ts               NEW: BackupRunner runs pg_dump and tar as child processes
│       └── *.spec.ts                      NEW
└── test/
    ├── helpers/factories.ts               CHANGED: createAuditRow(db, options)
    ├── helpers/global-setup.ts            CHANGED: BACKUP_DIR set to a temporary folder for the Jest runs
    └── admin/                             exists: accounts, departments, roles and audit.api-spec.ts (the six account rows of feature 002)
        ├── audit-log.api-spec.ts          NEW: list, filters, roles
        ├── audit-append-only.api-spec.ts  NEW: update, delete and truncate refused
        ├── audit-coverage.api-spec.ts     NEW: one case per change of the list
        └── backup.api-spec.ts             NEW: create, list, failure, roles (BackupRunner replaced by a fake)
frontend/src/
├── app/AppLayout.tsx                      CHANGED: two NavLinks in the Admin block ("Audit log", "Backups") and their breadcrumb texts
├── app/router.tsx                         CHANGED: the two routes (written by hand; it lists the Admin pages itself)
└── features/admin/
    ├── routes.tsx                         CHANGED: /admin/audit-log, /admin/backups
    ├── api.ts                             CHANGED: hooks useAuditLog, useBackups, useCreateBackup
    ├── AuditLogPage.tsx                   NEW: AuditLogPage
    ├── AuditLogPage.test.tsx              NEW: client unit tests: filter form, empty states, "System"
    ├── AuditEntryDialog.tsx               NEW: old and new values of one entry
    ├── BackupPage.tsx                     NEW: BackupPage
    └── BackupPage.test.tsx                NEW: client unit tests: running state, error messages, sizes, copied command
e2e/tests/audit-log.spec.ts, backup.spec.ts NEW (helpers of e2e/helpers/ exist: seed.ts, sign-in.ts, pages.ts)
```

Files of other features that receive a missing audit row are named by the coverage test, not here (see D3). The one gap that is known before the test is written is the network address in module `classes` (T043).

**Structure Decision**: module `admin` and client folder `features/admin`, both created by feature 001 and started by feature 002. The restore script stands in `scripts/` at the repository root, beside `spec_trace.py`, because it works on the Compose project, not inside one package.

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

No policy operation is added: the three endpoints need only the role, checked by the global `RolesGuard` with `@Roles('ADMIN')` on both controllers, as `AccountsController` of feature 002 does (`backend/src/admin/accounts.controller.ts`).

### D2. Reading the log (`AuditLogService.list`)

- Filter (all optional, combined with AND): `from` and `to` on `occurred_at` (`from` inclusive, `to` exclusive); `actor`: case-insensitive "contains" on `users.full_name` or `users.email` of `actor_id` (rows without actor never match an actor filter); `entityType`: equals `entity_type`; `action`: `action` starts with the given text; `entityId`: equals `entity_id`.
- Order `occurred_at DESC, id DESC`; pagination with `PageQueryDto` (`backend/src/common/pagination.ts`). The service returns `Page<AuditEntry>` (`{ items, total, page, limit }`), which the envelope of feature 001 turns into `data` and `meta`.
- Each row is returned with the actor's `id`, `fullName`, `email` (or `actor: null`), and `oldData`, `newData` exactly as stored. The service does not interpret or mask the JSON: what may be in it is decided when the row is written (D3).
- The values offered in the "Kind of change" box are not read from the server: the client holds the known values of `entity_type` (data-model.md section 2) with their English labels as a constant in `features/admin/api.ts`. The kind is the kind of record, not the first word of the action: `account.*` and `role.*` rows have the kind `user`, `roster_delegation.*` rows the kind `teaching_assignment`, `publication.*` rows the kind `material_publication`, `question_bank.*` rows the kind `question_bank_grant`, and `result.publish` of feature 009 the kind `assessment` (to confirm, open question 10).

### D3. Coverage of the audited changes

The rule for writing rows is the one features 002 to 007 follow: `tx.audit_logs.create({ data: { actor_id, action, entity_type, entity_id, old_data, new_data, reason, ip_address } })` inside the `PrismaService.transaction` of the change; `ip_address` is `CurrentUser.ip` (set by `SessionGuard` from `request.ip`; the application trusts one proxy, so it is the address of the browser). No shared helper class is added: module `admin` may not be imported by the other modules (Architecture 3.3). That every module writes `audit_logs`, a table owned by `admin`, is an accepted exception to rule 6 of Architecture 3.3 and is recorded there (Decided 14 Nov 2026).

The writers on `main` (read on 1 Dec 2026). Each module wraps the call in a small function of its own; a new writer of Sprint 3 does the same in its module:

| Writer | Actions | `ip_address` |
|---|---|---|
| `auditUser(db, actor, action, userId, change)` in `backend/src/auth/account.ts`, called by `UsersService` (`users.service.ts`) and by the roster import (`student-accounts.ts`) | `account.create`, `account.suspend`, `account.reactivate`, `account.reset_password`, `role.grant`, `role.revoke` | `actor.ip` when the caller passes it |
| direct calls in `backend/src/classes/enrollments.service.ts` | `enrollment.create`, `enrollment.status_change` | not written |
| direct calls in `backend/src/classes/classes.service.ts` | `teaching_assignment.assign`, `teaching_assignment.replace_responsible`, `teaching_assignment.end`, `roster_delegation.grant`, `roster_delegation.remove` | not written |
| private `audit(...)` of `MaterialsService` (`backend/src/materials/materials.service.ts`) | `publication.publish`, `publication.update`, `publication.switch_version`, `publication.hide`, `publication.show` | `actor.ip` |
| `audit(...)` in `backend/src/assessments/question-banks.service.ts` | `question_bank.grant`, `question_bank.revoke` | `actor.ip` |
| `auditAssessment(tx, actor, action, assessmentId, change)` exported by `backend/src/assessments/assessments.service.ts`, used there and in `assessment-approvals.service.ts` | `assessment.publish`, `assessment.exam_window`, `assessment.cancel`, `assessment.submit_for_approval`, `assessment.withdraw_from_approval`, `assessment.return_to_draft`, `assessment.approve`, `assessment.reject` | `actor.ip` |
| direct call in `AttemptsService.recordInactiveEnrollment` (`backend/src/attempts/attempts.service.ts`) | `attempt.finalized_enrollment_inactive` | none (no actor) |

No database trigger writes `audit_logs`, the seed writes no row, and module `results` (feature 008) writes none. Every action name has the form `<thing>.<verb>` in lower case with underscores, so the prefix filter `action` of D2 works on all of them.

What the table shows against the list of the spec (story 2):

- **Written today**: every change of the areas "Accounts and roles", "Enrollment and teaching", "Publication of materials" and "Question banks", and of the area "Assessments" the publication, the cancellation, the five steps of the approval, the exam window and the BR23 record.
- **No writer yet, and who adds it**: assessment replaced (`assessment.replace`, feature 006 story 5, tasks T048 and T049 of that feature, Sprint 3); responses released, correct answers released and results published (feature 009); score corrected, review request decided, regrading decided and exception recorded (feature 010); backup created and restore performed (this feature, D5 and D6).
- **Gap in a row that is written**: the seven rows of module `classes` carry no network address, although FR-009 asks for it and the request has it. T043 adds it (the two services receive `actor: { id }` today; the controllers pass the whole `CurrentUser`, so only the type and the insert change).
- **Written but not in the list**: nothing on `main`. In Sprint 3 feature 005 (story 5) writes `question.archive` (`entity_type` `question`, new `{ bank_id }`), because the table `questions` stores the time of archiving but not the person (its FR-030). The list of the spec is the list of changes that must have an entry; it does not forbid a further entry. The row gets a value in the "Kind of change" box and is covered by the check of D4; it has no case of its own in the coverage test.

`backend/test/admin/audit-coverage.api-spec.ts` has one case per line of data-model.md section 2. A case performs the change through its HTTP endpoint and asserts: exactly one new row with that `action`; `actor_id` is the acting user; `entity_type` and `entity_id` name the changed record; `old_data` / `new_data` as listed; `ip_address` is not NULL when the row has an actor; and that the row's JSON contains none of the forbidden keys (D4). The cases of features 002 to 007 are real cases from the first day, because their writers are on `main`; the cases of the replacement (006 story 5), of 009 and of 010 are `it.todo` until those features are merged. Several of these rows are already asserted by tests of their own feature (`backend/test/admin/audit.api-spec.ts` for the six account rows, `backend/test/assessments/assessment-audit.api-spec.ts` for the assessment rows, `bank-grants.api-spec.ts`, `materials.api-spec.ts`, the unit tests of module `classes`); the coverage file repeats them on purpose, so that the whole list is checked in one place with the same assertions (to confirm, open question 12).

When a case fails because a listed change writes no row, the fix is made in the service of that change (one `tx.audit_logs.create` call, inside its existing transaction) by the developer of this feature, reviewed by the owner of that module. The action names are those of the plans of the features (data-model.md section 2 copies them).

The list after the decisions of 14 Nov 2026 (the Product Owner confirmed it as sufficient; no area is added):

- Withdrawal from approval (`pending_approval` → `draft`, feature 006) gets a coverage case: it is a step of the approval of an exam like `assessment.submit_for_approval` and `assessment.return_to_draft`. Feature 006 names it `assessment.withdraw_from_approval` in its plan (D12); data-model.md section 2 has the line and T019 the case.
- `assessment.cancel` stays one row per cancelled assessment, also when a published assessment with attempts in progress is cancelled and when the original is cancelled by the publication of its replacement. The job of module `attempts` that then sets those attempts to `cancelled` writes no audit row: feature 007 is built this way (its plan D11, approved on 24 Nov 2026; `backend/test/attempts/assessment-cancelled.api-spec.ts` asserts that no row names such an attempt). The coverage case of `assessment.cancel` therefore expects exactly one new row.
- No case for archiving a question (feature 005 writes a row of its own, see above), and no row and no case for the `deadline_reminder` events of the job of feature 011, for announcements and for changes of a class's status.

AC-012-US2-03 ("no change without its row") is tested once per module pattern, not per change: a unit test calls one service operation with a `PrismaService` whose transaction client rejects on `audit_logs.create`, and checks that the change is not in the database afterwards. One such test for `UsersService.setStatus(userId, 'suspended', actor)` (`backend/src/auth/users.service.ts`) is written here; it proves the pattern (`transaction(work)` rolls back).

### D4. What an audit row may contain

Checked by the coverage test over every row it produces (SC-003): `old_data` and `new_data` contain, at any depth, no key named `password`, `password_hash`, `temporaryPassword`, `is_correct`, `answer_text`, `text_answer`, `selected_option_id`, `awarded_mark`, `total_marks`, `prompt` or `feedback`. The check compares whole key names, not parts of a name: the row `account.reset_password` of feature 002 holds `{ must_change_password: true }`, which is allowed. Result rows therefore carry ids and `version_no` only (features 009 and 010 follow this; BR12, Architecture 6.3). Decided 14 Nov 2026: the Admin does not see old and new scores in the audit log; they stay in the result history.

Read on 1 Dec 2026: no writer on `main` stores a forbidden key. The rows hold states, ids, the role code, the permission level, release times and the exam window; `account.create` also holds the e-mail and the full name of the new account, which the Admin sees on the "Accounts" page anyway.

The column `reason` is free text typed by a user and is shown to the Admin as stored. For the rows of the approval of an exam (`assessment.reject`), of a corrected score, of a decided review request and of a regrading, a lecturer may write about a question or an answer in it. Whether the Admin may read these reasons is a question for the Product Owner (to confirm, open question 9); until it is answered the reason is stored and shown as typed.

### D5. Backup (`BackupService.create(actor)`)

1. If a backup is running in this process → 409 `backup_in_progress`. A boolean field of the service is enough: there is one API process (Constitution III).
2. `name` = `await DbClock.now()` formatted `YYYYMMDD-HHmmss` in UTC. Create `BACKUP_DIR/<name>.partial/`.
3. `BackupRunner.dumpDatabase(<dir>/database.dump)`: `execFile('pg_dump', ['--format=custom', '--file', target])` with the connection passed in the child's environment (`PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`), so the password is not on a command line. Host, port and database name come from `DATABASE_URL`. User and password come from `DATABASE_URL` when it holds them (a developer's `.env`), otherwise from the `PGUSER` and `PGPASSWORD` that the process already has: this is the case in Compose, where `DATABASE_URL` is `postgresql://db:5432/<database>` and the service `api` gets `PGUSER` and `PGPASSWORD` of the account `lms_app` beside it (`docker-compose.yml`). In Compose the dump is therefore made by `lms_app`, which can read every table (`database/setup/app_role.sql`).
4. `BackupRunner.archiveFiles(FILES_DIR, <dir>/files.tar.gz)`: `execFile('tar', ['-czf', target, '--exclude=./tmp', '-C', FILES_DIR, '.'])`. Database first, then files (Architecture 6.1). The material files are under `FILES_DIR/materials/<material id>/` (`backend/src/materials/`). `FILES_DIR/tmp` is left out: the upload of feature 004 writes its temporary file there (`upload.interceptor.ts`), and a file that changes while `tar` reads it would make the backup fail. The folder is archived without interpreting it and without importing `materials`; that `admin` reads it is an accepted exception recorded in Architecture 3.3 (Decided 14 Nov 2026).
5. Write `<dir>/manifest.json`: `{ name, createdAt, createdBy: { id, fullName, email }, databaseBytes, filesBytes }` (sizes from `fs.stat`).
6. Rename `<name>.partial` to `<name>`. Insert the audit row `backup.create` with `PrismaService` (`entity_type` `backup`, `entity_id` NULL, `new_data` `{ name, database_bytes, files_bytes }`, `actor_id`, `ip_address`).
7. Any failure in 2 to 5: remove `<name>.partial`, log the child's error output, answer `new ApiError(500, 'backup_failed', 'The backup failed. Earlier backups are unchanged.')` (`backend/src/common/api-error.ts`; the exception filter returns an `ApiError` unchanged). The flag of step 1 is cleared in a `finally`.

No shell is used (`execFile`, fixed argument lists, no user input in any argument). The request stays open until the backup is done; with the demo data this is seconds.

What the api container needs for this and does not have today (read on 1 Dec 2026 in `backend/Dockerfile` and `docker-compose.yml`):

- **`pg_dump` of version 18.** The image has no PostgreSQL client. T022 adds `postgresql-client-18` in the runtime stage, before `USER node`: `ca-certificates`, `curl` and `gnupg` from Debian, the signing key and the line `deb [signed-by=…] https://apt.postgresql.org/pub/repos/apt bookworm-pgdg main` of the PostgreSQL project, then the package. The image `postgres:18` of the service `db` has the same programs, but the API cannot run a program in another container. Where the dump runs is to confirm (open question 11).
- **A folder for the backups.** Compose has the volumes `db-data` and `material-files` and no place for backups. T002 mounts the host folder `./backups` at `/backups` in the service `api` and adds `BACKUP_DIR` to its `environment` list (Compose passes only the variables listed there). A host folder is used and not a third named volume, because Architecture 6.1 stores backups "outside the Docker volumes" and the operator copies them to another machine by hand.
- **The right to write there.** The API runs as the user `node` (uid 1000). On Docker Desktop (Windows, macOS) a mounted host folder can be written by any user of the container. On a Linux host the folder keeps its owner: when Docker creates a missing folder, the owner is `root` and every backup fails. So the folder is in the repository (`backups/.gitkeep`) and belongs to the person who cloned; where that person's uid is not 1000 (the CI runner of `e2e.yml`, some Linux laptops) the folder is opened with `chmod o+w backups` before the stack starts (T002).

`BackupService.list()`: read the sub-folders of `BACKUP_DIR` that contain `manifest.json` (so `.partial` folders and the `pre-restore-*` safety copies without manifest are skipped), return the manifests ordered by `name` descending. The list comes from the folder, not from `audit_logs`, because after a restore the database no longer knows the backups made after the restored one (AC-012-US3-06).

### D6. Restore (`scripts/restore.sh <name>`)

Run from the repository root on the server machine, by the person who operates it. The restore is this script and not an endpoint or a button (Decided 14 Nov 2026). Steps (Architecture 6.1, restore column, plus the two checks of UC-25):

The script starts with `export MSYS_NO_PATHCONV=1`: without it Git Bash on Windows rewrites an argument such as `/data/files` into a Windows path before `docker` receives it. The line has no effect on Linux and macOS.

1. Read `.env` for `POSTGRES_USER`, `POSTGRES_DB`. Stop with a message when `backups/<name>/database.dump` or `files.tar.gz` is missing.
2. Check readability without changing anything: `docker compose exec -T db pg_restore --list < backups/<name>/database.dump > /dev/null` and `tar -tzf backups/<name>/files.tar.gz > /dev/null`. On failure: "The backup cannot be read. Nothing was changed.", exit 1. (UC-25 2a)
3. Ask: "Type the backup name to replace the current data:". Any other input: "Cancelled. Nothing was changed.", exit 0. (UC-25 1a)
4. `docker compose stop proxy api`. (step 1 of the architecture)
5. Safety copy: `mkdir -p backups/pre-restore-<now>`, then `docker compose exec -T db pg_dump -U "$POSTGRES_USER" --format=custom "$POSTGRES_DB" > backups/pre-restore-<now>/database.dump`. On failure: start the application again and exit 1.
6. End the connections that are still open to the database (a development tool on port 5432, an API started on the host): `docker compose exec -T db psql -U "$POSTGRES_USER" -d postgres -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '$POSTGRES_DB' AND pid <> pg_backend_pid()"`. Then `docker compose exec -T db pg_restore -U "$POSTGRES_USER" --clean --if-exists --create -d postgres < backups/<name>/database.dump`: drops the database, creates it empty with its settings (time zone UTC) and loads the dump. The database cannot be dropped while a connection is open, which is why the connections are ended first. (step 2)
7. Unpack the files into the volume: `docker compose run --rm --no-deps api tar -xzf /backups/<name>/files.tar.gz -C /data/files`. The service `api` already mounts `./backups` at `/backups` and the volume `material-files` at `/data/files` (T002), so the one-off container needs no further mount; `--no-deps` keeps `db-setup` from running here. Existing files are not removed: a file without a row is harmless (Architecture 6.1). (step 3)
8. Insert the audit row with `psql` in the db container: `action` `backup.restore`, `entity_type` `backup`, `new_data` `{ "name": "<name>" }`, no actor.
9. `docker compose up -d` (runs `db-setup`, which finds the schema, logs "schema already applied" and applies the rights of `lms_app` again, then `api` and `proxy`). Print: "Restored <name>. Check: sign in, open a material, open a published result." (step 4)

If step 6 fails, the script prints the command that restores the safety copy of step 5 and exits 1 with the application stopped.

On a second machine (NFR10): copy the folder `backups/<name>/` there, `docker compose up -d` once so that the containers, the volumes and the role `lms_app` exist, then run the script. The `.env` of the second machine must have the same `POSTGRES_USER`, `POSTGRES_DB` and `APP_DB_USER` as the first: a dump names the owner of every object and the role that holds the rights, and `--create` creates the database under the name stored in the dump. The passwords and `SESSION_SECRET` may differ. The seed is not loaded on the second machine; the accounts come from the backup, with the passwords of the first machine.

### D7. Client

- `AuditLogPage` (`/admin/audit-log`, Admin view): filter row with "From", "To" (date inputs), "Actor" (text), "Kind of change" (select of the `entityType` values with English labels, plus "All"); table with time (local), actor ("System" when null), action, kind, reason; "Details" opens `AuditEntryDialog` with identifier, network address and the old and new values side by side as formatted JSON. Empty states: "No entries yet." without filter, "No entries match." with one. Dates are sent as ISO instants: start of the "From" day and start of the day after "To" in the browser's time zone.
- `BackupPage` (`/admin/backups`): button "Start backup" (disabled while the request runs, text "Backup running…"), table with name, time, started by, database size, files size; a panel "Restore" with the text of the procedure: "A restore replaces all current data. It is run on the server machine: `./scripts/restore.sh <backup name>`." and a "Copy command" button per row. The 500 `backup_failed` and 409 `backup_in_progress` messages are shown above the table.
- `AppLayout` (`frontend/src/app/AppLayout.tsx`): two `NavLink`s "Audit log" and "Backups" at the end of the Admin block, after "Exam windows", and the breadcrumb texts "Administration / Audit log" and "Administration / Backups" in `adminBreadcrumb`.
- Routes: the two paths are added to `frontend/src/features/admin/routes.tsx` and to `frontend/src/app/router.tsx`, each inside `RequireRole` with `role="ADMIN"`. `router.tsx` is written by hand and lists the Admin pages itself; it does not read `routes.tsx` of `admin`. `RequireRole` shows `NotAllowedPage` to every other role.
- Building blocks: `components/ui` (table, button, input, badge, card), `shared/ui` (`Dialog`, `PageHeader`, `FormField` with `ErrorBanner`, `format.ts` with `getErrorMessage`) and plain HTML controls (`select`, `input type="date"`); no shadcn/ui. A list page reads `meta.total` from the `ApiResult` of `shared/api/http`. Before the first frontend task the two screens are designed with the skill `evon:ui-ux` on the design recorded in `DESIGN.md` (T042, plan task 3.4); the fields, texts and states of this section stay as written.

## Database rules and API errors

No endpoint of this feature changes a table other than by inserting one audit row, so no rule can reach a user.

Must never surface (a defect if they do): `audit_logs_append_only` (raised by `trg_append_only` only on an UPDATE, DELETE or TRUNCATE of `audit_logs`; `audit-append-only.api-spec.ts` provokes it on purpose with the owner connection and checks that `lms_app` gets "permission denied", PostgreSQL code `42501`, before the trigger is reached). The Jest runs reach the test database as its owner (`TEST_DATABASE_URL`); the connection as `lms_app` is opened as `backend/test/materials/app-role.api-spec.ts` does it, with `APP_DB_USER` and `APP_DB_PASSWORD` put into the URL. That file already proves one of the three statements (`UPDATE audit_logs` as `lms_app`); the database smoke test (`database/tests/smoke_test.sql`) proves the three statements for the owner.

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

API and unit tests point `BACKUP_DIR` to a temporary folder (set in `backend/test/helpers/global-setup.ts`) and never call the real `pg_dump`: the Jest runs of CI and of a developer's machine have no PostgreSQL 18 client. The real programs run in the api container: in the journey `backup.spec.ts`, which `e2e.yml` runs against the Compose stack in Chrome, Edge and Firefox (each run leaves one backup in `backups/`; the journey looks for its new line and does not count the lines), and in the manual part, which is short and is also the NFR10 check.

The journeys follow "Data of the journeys" of `specs/README.md`: each of the two files calls `reloadSeed()` (`e2e/helpers/seed.ts`) before its first step, signs in with `newSignedInPage` (`e2e/helpers/pages.ts`) and the seed accounts of `accounts`, and makes its own changes. `reloadSeed()` drops and loads the database, so the audit log is empty after it (the seed writes no audit row); it does not touch `backups/`.

## Complexity Tracking

No violation of the constitution; nothing to justify.

## Open questions

Questions 1 (restore outside the application), 2 (scores in audit rows) and 7 (reading `FILES_DIR` from module `admin`) were answered on 14 Nov 2026 and are removed; see "Decisions of 14 Nov 2026" below. The remaining questions keep their numbers, because tasks.md and research.md refer to them.

3. **Rights of `lms_app` for `pg_dump`.** The role has SELECT, INSERT, UPDATE and DELETE on every table of the schema `public` (`database/setup/app_role.sql`), and the schema has no sequence. Task T023 verifies a full dump with it and a restore of that dump. If a right is missing, the fix is a GRANT in `database/setup/app_role.sql` (approval of the database owner), not the owner's password in the API.
4. **Base image of `backend/Dockerfile`.** Resolved on 1 Dec 2026: the image is `node:24.22.3-bookworm-slim` (Debian 12). Its own package `postgresql-client` is version 15, which refuses to dump a server of version 18, so T022 installs `postgresql-client-18` from the package repository of the PostgreSQL project (D5). The image build then needs that repository on the network; this is a new build dependency and is part of open question 11.
5. **Audit rows of features 007 and 008.** Resolved by the code of Sprint 2: feature 007 writes one row, `attempt.finalized_enrollment_inactive` (the BR23 record, without actor), and no row for an attempt that is cancelled with its assessment (D3); feature 008 writes none. Saving answers, submission and automatic grading are not in the list of the spec.
6. **BR14** was named with this feature but is "Later" in the business rules. Nothing is built.
8. **Audit row of the withdrawal from approval.** The withdrawal was decided on 14 Nov 2026 for feature 006. Resolved: the plan of feature 006 (D12) names the row `assessment.withdraw_from_approval`, with `{ status: 'pending_approval' }` → `{ status: 'draft', approval_id }` and no reason; it is copied into data-model.md section 2 and is written on `main` (`assessment-approvals.service.ts`). No longer open.
9. **Reasons in the audit log (Product Owner; to confirm before T011 and before features 009 and 010 write their rows).** The reason of an entry is text typed by a lecturer. For a rejected exam, a corrected score, a decided review request and a regrading it can describe a question or an answer ("the key of question 3 was wrong, B is correct"). The decision D20 keeps scores out of the audit log; it says nothing about this text. This plan assumes that the reason is stored and shown to the Admin as typed. If the Admin must not read it, the writers of those rows store no reason in `audit_logs` (the reason stays in `assessment_approvals`, `review_requests`, `results` and `regrade_decisions`), AC-012-US1-09 is reworded and D4 gets one more check.
10. **Values of the "Kind of change" box (Product Owner; to confirm before T005 and T042).** The box offers the kinds of record (thirteen values, data-model.md section 2), because that is the column the list is indexed by. The table of story 2 of the spec groups the changes into seven areas instead, and the two do not match everywhere: "results published", "responses released" and "correct answers released" are entries about an assessment, so they are found under "Assessments", not under "Results". This plan assumes the kinds of record. If the box must offer the seven areas, the client keeps the action names of each area and the endpoint accepts a list of actions.
11. **Where the dump runs (Tech Lead; to confirm before T022).** Architecture 6.1 says "from the db container"; the API cannot run a program there. This plan installs the PostgreSQL 18 client in the api image (the image grows, and its build needs `apt.postgresql.org` on the network). The alternative keeps the image as it is: the backup becomes a second script on the server machine (`docker compose exec db pg_dump`, then an archive of the volume), and the page "Backups" only lists the backups. That alternative changes UC-24 (the Admin no longer starts the backup on the page) and so needs the Product Owner too.
12. **One coverage file or the tests that exist (Tech Lead; to confirm before T014).** About 25 of the listed rows are already asserted by tests of features 002 to 007. This plan still writes one case per listed change in `audit-coverage.api-spec.ts`. The alternative is a coverage file with only the forbidden-key check, the refused-change cases and the cases of the rows that no other test asserts, plus the table of tasks.md that names the existing test of every other row.

## Decisions of 14 Nov 2026

From `Questions_Human.md` (D20 to D23, E11). Every answer equals what this plan assumed; no design decision, endpoint or table use changes.

- **D20, scores in audit rows (former open question 2)**: ids and version numbers only; D4 stands.
- **D21, list of audited changes**: sufficient as it is; announcements and changes of a class's status are not audited. Checked against the other decisions of the day in D3: one line added (withdrawal from approval, feature 006), nothing removed.
- **D22, restore (former open question 1)**: `scripts/restore.sh` on the server machine; no endpoint, no button, no second service.
- **D23, keeping backups**: no retention job and no automatic copy; the operator removes old backups and copies them off the machine by hand.
- **E11, two exceptions to the architecture (former open question 7 and D3)**: accepted and recorded as exceptions in `docs/architecture/architecture.md` (section 3.3): every module writes the table `audit_logs`; the backup of `admin` reads `FILES_DIR`.

Added with the decision on client unit tests (E8, all features): the two test files of "Test approach", tasks T040 and T041.

## Changes of 1 Dec 2026 (Sprints 1 and 2 as built)

Sprints 1 and 2 are on `main` (`fff62b7`). The points below bring this plan in line with that code and with the Compose file; names shared by all features are in `specs/README.md`, "As built after Sprint 1". No acceptance criterion changes its text. The use cases keep their numbers UC-23 to UC-25; their full specifications are in SRS version 3 ([`srs-v3.md`](../../docs/requirements/srs-v3.md), draft of 1 Dec 2026).

- **Writers of audit rows (D3).** The plan said "as features 002 to 005 already do" and expected the cases of 006 and 007 later. All writers of 002 to 007 are on `main`; D3 now lists them with their files, and the coverage cases of 006 and 007 are real cases from the start (T015, T019).
- **Network address (correction).** FR-009 asks for the network address of a change made by a signed-in user. The seven rows of module `classes` do not store it. T043 adds it; the coverage helper checks it for every row with an actor (T014).
- **Archiving a question (correction).** The plan said that archiving writes no row. Feature 005 (story 5, Sprint 3) writes `question.archive`. It is outside the list of the spec, gets the kind `question` in the filter and is covered by the check of D4 (D3, data-model.md section 2, T005).
- **Forbidden keys (correction).** The row `account.reset_password` holds the key `must_change_password`. The check of D4 compares whole key names; the query of the quickstart, which searched for the text "password", would have counted this row (D4, quickstart part B step 3, T014, T016).
- **Attempts cancelled with their assessment.** No longer an assumption: feature 007 writes no row for them and tests it (D3, open question 5).
- **Connection of the dump (correction).** In Compose `DATABASE_URL` holds no user and no password; they are in `PGUSER` and `PGPASSWORD`. D5 step 3 and T026 now take them from there; T023 uses the variables that the api container really has.
- **Temporary uploads (correction).** `FILES_DIR/tmp` is left out of the archive (D5 step 4, T026).
- **Client image and base image.** Open question 4 is answered: Debian 12, client version 18 from the PostgreSQL project's repository (D5, T022).
- **Backup folder (correction).** Docker creates a missing host folder as `root` on Linux, and the API runs as `node`: the backup would fail on a Linux laptop and in CI. The folder is now in the repository and is opened where needed (D5, T001, T002).
- **Restore script (corrections).** `scripts/` exists; the script is not its first file. The script sets `MSYS_NO_PATHCONV=1`, creates the folder of the safety copy, ends open connections before the database is dropped, and unpacks the files without a second mount of `/backups` (D6, T032, T033). The second machine needs the same `POSTGRES_USER`, `POSTGRES_DB` and `APP_DB_USER` (D6, quickstart part E).
- **Environment.** `BACKUP_DIR` is added in the four places of "As built after Sprint 1": `env.ts`, `.env.example`, `global-setup.ts`, and the `environment` list of the service `api` (T001, T002).
- **Client structure.** `router.tsx` does not read `features/admin/routes.tsx`; the routes are added in both files, and `AppLayout.tsx` gets the `NavLink`s and the breadcrumb texts (D7, T005, T011, T028).
- **Tests.** Factories have the form `createX(db, options)`: `createAuditRow(db, options)` (T004). `loginAs(app, email)` uses the seed password. The connection as `lms_app` follows `app-role.api-spec.ts`. The journeys call `reloadSeed()` first and run in the browser matrix of `e2e.yml` (T013, T030).
- **Screens.** Before the first frontend task the two screens of D7 are designed with the skill `evon:ui-ux` on the design recorded in `DESIGN.md` (T042, plan task 3.4).
- **Open questions.** 4 and 5 are answered by the code. 9 to 12 are new: two for the Product Owner (reasons in the log, values of the filter) and two for the Tech Lead (where the dump runs, one coverage file or the existing tests).
