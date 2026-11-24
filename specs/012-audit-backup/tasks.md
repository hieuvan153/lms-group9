---

description: "Task list for feature 012 Audit log and backup"
---

# Tasks: Audit log and backup

**Input**: Design documents from `/specs/012-audit-backup/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.md, quickstart.md

**Depends on**: 001 (skeleton, `PrismaService.transaction`, `DbClock`, envelope, `PageQueryDto`, `FILES_DIR`, role `lms_app`, `db-setup`, seed, Vitest and React Testing Library in `frontend/`) and 002 (`SessionGuard`, `RolesGuard`, `@Roles`, `@CurrentUser`, `loginAs`, `AppLayout`, the audit rows of accounts and roles). Stories 1, 3 and 4 need nothing else. Story 2 (coverage) checks the rows of 003, 004, 005, 006, 007, 009 and 010: each of its cases is enabled when that feature is merged. Part D of the quickstart shows a published result when 009 is installed.

**Tests**: required (Constitution VI). In every story the tests are written first and must fail before the implementation.

**Organization**: one phase per user story of spec.md: US1 read the audit log, US2 coverage of the audited changes (both US-7.5), US3 back up, US4 restore (both US-7.6).

## Format: `- [ ] T000 [P] [US0] Description with file path → verify: how`

- **[P]**: can run in parallel with its neighbours
- Every task is half a day or less for one person
- The title of every new test starts with the id of the criterion it proves (`specs/README.md`, "Traceability"), for example `it('AC-012-US1-01 …', …)`. The ids of a test file are the rows of the table "Acceptance scenarios and their tests" at the end of this file that name the file; a test that proves several criteria carries each id. A test file that is renamed or merged is corrected in that table in the same pull request
- API tests sign in with `loginAs` (feature 002), read seed rows, and change only rows they create with `backend/test/helpers/factories.ts`

## Suggested split

| Person | Tasks |
|---|---|
| Backend developer | T001–T004, T006–T010, T014–T020, T022–T027, T032–T034 |
| Frontend developer | T005, T011–T012, T028–T029, T040–T041 |
| Tester | T013, T021, T030–T031, T035–T039 |

The backend developer of this feature also makes the small additions in other modules that T017 to T020 call for; each is reviewed by the owner of that module.

---

## Phase 1: Setup (Shared Infrastructure)

- [ ] T001 Add `BACKUP_DIR` to `backend/src/config/env.ts` (default `/backups`; a relative value is resolved from `backend/`) and to `.env.example` (`BACKUP_DIR=../backups` for the host); add `backups/` to `.gitignore` → verify: `npm test -- env` passes; `git status` does not show a file created under `backups/`
- [ ] T002 [P] Mount the host folder in `docker-compose.yml`: service `api` gets the volume `./backups:/backups` and the environment value `BACKUP_DIR=/backups` → verify: `docker compose up -d` then `docker compose exec api sh -c "touch /backups/x && rm /backups/x"` exits 0 and the folder `backups/` exists on the host
- [ ] T003 [P] Declare the empty classes `AuditLogController`, `AuditLogService`, `BackupController`, `BackupService`, `BackupRunner` in `backend/src/admin/` (files of plan.md) and register them in `backend/src/admin/admin.module.ts` → verify: the application starts; the tests of feature 002 still pass

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: what the stories share

- [ ] T004 Add a builder `createAuditRow(overrides)` to `backend/test/helpers/factories.ts` that inserts one `audit_logs` row with given `actor_id`, `action`, `entity_type`, `entity_id`, `old_data`, `new_data`, `reason` (the test database is reached as the owner, so the insert is direct) → verify: `npm run typecheck`; used by T006
- [ ] T005 [P] Add to `frontend/src/features/admin/api.ts` the types `AuditEntry`, `AuditLogFilter`, `Backup` of contracts/api.md and the constant `AUDIT_KINDS` (the twelve `entity_type` values with their labels of data-model.md section 2); add the entries "Audit log" (`/admin/audit-log`) and "Backups" (`/admin/backups`) to the Admin menu in `frontend/src/app/AppLayout.tsx` → verify: `npm run typecheck`; the Admin view shows both entries, the Lecturer and Student views do not

**Checkpoint**: the module compiles; stories can start

---

## Phase 3: User Story 1 - Read the audit log (Priority: P1) MVP

**Goal**: US-7.5, UC-23

**Independent Test**: quickstart.md part A

### Tests for User Story 1 (write first, must fail)

- [ ] T006 [P] [US1] Write `backend/test/admin/audit-log.api-spec.ts`: with six rows built by `createAuditRow` (two actors, one row without actor, three entity types, times one hour apart): default order newest first; each filter `from`, `to`, `actor` (by part of the name and of the e-mail, case-insensitive), `entityType`, `action` (prefix), `entityId` alone; two filters combined; empty result gives `data: []` and `total: 0`; `actor` filter never returns the row without actor; that row has `actor: null`; `limit=2&page=2` returns rows 3 and 4 with `meta.total` 6; `from` later than `to`, a non-date and a non-UUID `entityId` give 400 `validation_failed`; lecturer L1 and student S1 get 403 `not_allowed`; no session gets 401 → verify: fails (404)
- [ ] T007 [P] [US1] Write `backend/test/admin/audit-append-only.api-spec.ts`: with the owner connection, `UPDATE audit_logs`, `DELETE FROM audit_logs` and `TRUNCATE audit_logs` are each refused with rule `audit_logs_append_only` (read with `ruleIdOf`); with a connection as `lms_app` (URL built from `APP_DB_USER` and `APP_DB_PASSWORD`) the same three statements fail with "permission denied"; the application has no route with method PUT, PATCH or DELETE under `/api/audit-logs` (three requests give 404) → verify: the database cases pass at once (the rules exist); the route cases pass after T009
- [ ] T008 [P] [US1] Write unit cases in `backend/src/admin/audit-log.service.spec.ts` for `AuditLogService.list`: `to` is exclusive and `from` inclusive (rows exactly at both instants); order by `occurred_at DESC, id DESC` for two rows of the same instant; the actor object has only `id`, `fullName`, `email`; `oldData` and `newData` are returned unchanged → verify: fails
- [ ] T040 [P] [US1] Write the client unit tests `frontend/src/features/admin/AuditLogPage.test.tsx` (Vitest and React Testing Library; the hook `useAuditLog` of `api.ts` replaced with `vi.mock`): a "From" date later than the "To" date shows an error at the dates and the hook is not called with that filter; "From" and "To" both 14 Dec 2026 reach the hook as the ISO instants of the start of 14 Dec and of the start of 15 Dec in the browser's time zone; an entry with `actor: null` shows "System"; an empty result shows "No entries yet." without a filter and "No entries match." with one → verify: `npx vitest run AuditLogPage` in `frontend/` fails (the page does not exist yet)

### Implementation for User Story 1

- [ ] T009 [US1] Write `backend/src/admin/dto/list-audit-logs.dto.ts` (extends `PageQueryDto`; `from`, `to`: optional ISO date-times, `to` must be later than `from` when both are given; `actor`, `action`: optional strings 1–100 after trimming; `entityType`: optional string 1–50; `entityId`: optional UUID) and `AuditLogService.list(filter)` in `backend/src/admin/audit-log.service.ts` (plan.md D2) → verify: T008 passes
- [ ] T010 [US1] Write `AuditLogController.list` in `backend/src/admin/audit-log.controller.ts`: `GET /api/audit-logs`, `@Roles('ADMIN')` on the controller, returns the `Page<AuditEntry>` of the service → verify: T006 and T007 pass
- [ ] T011 [US1] Write the hook `useAuditLog(filter, page)` in `frontend/src/features/admin/api.ts` and `frontend/src/features/admin/AuditLogPage.tsx` (plan.md D7: filter row "From", "To", "Actor", "Kind of change"; table with time, actor or "System", action, kind, reason; pagination; empty states "No entries yet." and "No entries match."; operations `load(filter)`, `openEntry(entryId)`); add the route `/admin/audit-log` inside `RequireRole` (ADMIN) in `frontend/src/features/admin/routes.tsx` → verify: T040 passes; quickstart.md part A steps 1, 4, 6, 7, 8
- [ ] T012 [P] [US1] Write `frontend/src/features/admin/AuditEntryDialog.tsx`: identifier, network address, reason, and the old and new values side by side as formatted JSON; "Close" → verify: quickstart.md part A steps 5 and 9
- [ ] T013 [US1] Write `e2e/tests/audit-log.spec.ts`: A1 suspends and reactivates an account made for the test, opens "Audit log", filters by kind "Accounts and roles" and by actor, opens "Details" and sees old and new status; L1 opening `/admin/audit-log` sees "Not allowed" → verify: `npx playwright test audit-log` passes

**Checkpoint**: the Admin reads and filters the log; nobody else can

---

## Phase 4: User Story 2 - Every significant change leaves an entry (Priority: P2)

**Goal**: US-7.5, NFR7, BR15, Architecture 6.2

**Independent Test**: quickstart.md part B

### Tests for User Story 2 (write first, must fail)

- [ ] T014 [P] [US2] Write `backend/test/admin/audit-coverage.api-spec.ts` with the helper `expectOneAuditRow(action, { actorId, entityType, entityId, oldData?, newData?, reason? })` (counts the rows with that action written since the start of the case; asserts exactly one and its columns; asserts that the JSON of `old_data` and `new_data` contains none of the forbidden keys of data-model.md section 2) and the cases of features 002 and 003: `account.create`, `account.suspend`, `account.reactivate`, `account.reset_password`, `role.grant`, `role.revoke`, `enrollment.create`, `enrollment.status_change`, `teaching_assignment.assign`, `teaching_assignment.end`, `teaching_assignment.replace_responsible`, `roster_delegation.grant`, `roster_delegation.remove`, each through its HTTP endpoint on rows made by the factories → verify: passes for every row those features already write; a failing case names the missing action
- [ ] T015 [P] [US2] Add to `backend/test/admin/audit-coverage.api-spec.ts` the cases of features 004 and 005: `publication.publish`, `publication.hide`, `publication.show`, `publication.switch_version`, `publication.update`, `question_bank.grant`, `question_bank.revoke`; and as `it.todo` with the feature number in the title the cases of data-model.md section 2 for features 006 (with the withdrawal from approval, decided 14 Nov 2026), 007, 009 and 010 → verify: the cases of merged features pass; `npm run test:api -- audit-coverage` lists the `todo` cases
- [ ] T016 [P] [US2] Add two general cases to `backend/test/admin/audit-coverage.api-spec.ts`: (a) a refused change writes no row: a suspension by lecturer L1 (403) and a second active role grant (409 `uq_user_roles_active`) leave the count of `audit_logs` unchanged; (b) no row of the whole run contains a forbidden key (one query over all rows written since the start of the file) → verify: passes
- [ ] T017 [P] [US2] Write the rollback test of plan.md D3 in `backend/src/admin/audit-rollback.spec.ts`: build the testing module with a `PrismaService` whose transaction client rejects on `audit_logs.create` (a Prisma client extension on that one operation), call `UsersService.setStatus(userId, 'suspended', actor)` and assert that it rejects and that the account is still `active` in the database → verify: passes if feature 002 writes the row inside the transaction; a failure is a defect of 002 to fix there

### Implementation for User Story 2

- [ ] T018 [US2] For every case of T014 and T015 that fails because the change writes no row or a different one: add or correct the single `tx.audit_logs.create` call in the service operation of that change (inside its existing `PrismaService.transaction`; `actor_id` = acting user, `ip_address` = `CurrentUser.ip`; data as in data-model.md section 2), in the file of the owning module, and have the owner of that module review it → verify: T014 and T015 pass for all merged features; no test of the touched module fails
- [ ] T019 [US2] When features 006 and 007 are merged: replace their `it.todo` cases in `backend/test/admin/audit-coverage.api-spec.ts` by real cases for `assessment.publish`, `assessment.cancel`, `assessment.replace`, `assessment.submit_for_approval`, `assessment.approve`, `assessment.reject`, `assessment.return_to_draft` and `assessment.exam_window` (rows built with the factories of feature 006), for `assessment.withdraw_from_approval` (a lecturer takes a `pending_approval` exam back to `draft`; data as in data-model.md section 2), and for `attempt.finalized_enrollment_inactive` of feature 007 (an attempt finalized after its enrollment was suspended; the row has no actor), and close any gap as in T018 → verify: the ten cases pass
- [ ] T020 [US2] When features 009 and 010 are merged: replace their `it.todo` cases by real cases for `result.publish`, `assessment.release_responses`, `assessment.release_answers`, `review_request.decide`, `result.correct`, `regrade.decide`, `assessment_exception.record` (rows built with the exam data builders of feature 009) → verify: the seven cases pass and case (b) of T016 still passes
- [ ] T021 [US2] Run quickstart.md part B on the test machine after T019 and T020 and record in the sprint test report: number of coverage cases, number passed, and the result of the forbidden-key query → verify: all cases pass and the query returns 0 (SC-002, SC-003)

**Checkpoint**: every change of the list is in the log, and nothing that must stay out is

---

## Phase 5: User Story 3 - Back up the data (Priority: P3)

**Goal**: US-7.6, UC-24, Architecture 6.1 (backup column)

**Independent Test**: quickstart.md part C

### Tests for User Story 3 (write first, must fail)

- [ ] T022 [P] [US3] Install the PostgreSQL 18 client programs in the runtime stage of `backend/Dockerfile` (packages of the PostgreSQL project's repository for the image's distribution; only the client, not the server) → verify: `docker compose build api` succeeds and `docker compose exec api pg_dump --version` prints "pg_dump (PostgreSQL) 18"
- [ ] T023 [P] [US3] Verify by hand that `lms_app` can dump the whole database: `docker compose exec api sh -c 'PGPASSWORD=$APP_DB_PASSWORD pg_dump --format=custom -h db -U lms_app -d $POSTGRES_DB --file /backups/check.dump'` then `docker compose exec -T db pg_restore --list < backups/check.dump` → verify: exit 0 and the list names `users`, `audit_logs`, `session` and the trigger functions; remove `backups/check.dump`. If a right is missing, stop and raise plan.md open question 3 with the database owner
- [ ] T024 [P] [US3] Write unit cases in `backend/src/admin/backup.service.spec.ts` with `BACKUP_DIR` set to a temporary folder and a fake `BackupRunner` (writes a 10-byte and a 20-byte file, or throws on request): `create` returns `{ name, createdAt, createdBy, databaseBytes: 10, filesBytes: 20 }`, the folder `<name>` holds the two files and `manifest.json`, no `.partial` folder remains, the name matches `^\d{8}-\d{6}$` and comes from `DbClock`, the database dump is requested before the files archive, one audit row `backup.create` with `new_data` `{ name, database_bytes, files_bytes }`; when the runner throws in either step: the call rejects with code `backup_failed`, no folder for that name remains, an earlier backup folder is untouched, no audit row; a second `create` started while the first is pending rejects with `backup_in_progress`, and a `create` after a failed one works again; `list` returns complete backups newest first and skips `x.partial` and `pre-restore-x` → verify: fails
- [ ] T025 [P] [US3] Write `backend/test/admin/backup.api-spec.ts` (module built with `overrideProvider(BackupRunner)` by the fake and a temporary `BACKUP_DIR`): `POST /api/backups` as A1 answers 201 with a Backup; `GET /api/backups` lists it first; with the throwing fake, `POST` answers 500 `backup_failed` with the message of contracts/api.md and `GET` is unchanged; L1 and S1 get 403 `not_allowed` on both; no session gets 401; no route answers `DELETE /api/backups/x` or `GET /api/backups/x/download` (404) → verify: fails
- [ ] T041 [P] [US3] Write the client unit tests `frontend/src/features/admin/BackupPage.test.tsx` (Vitest and React Testing Library; the hooks `useBackups` and `useCreateBackup` of `api.ts` replaced with `vi.mock`): while the create request is pending the button is disabled and reads "Backup running…"; a 409 `backup_in_progress` and a 500 `backup_failed` answer each show their message above the table and the table keeps its lines; `databaseBytes` 1572864 is shown as "1.5 MB"; "Copy command" on the line `20261214-093000` writes `./scripts/restore.sh 20261214-093000` to the clipboard → verify: `npx vitest run BackupPage` in `frontend/` fails (the page does not exist yet)

### Implementation for User Story 3

- [ ] T026 [US3] Write `BackupRunner` in `backend/src/admin/backup-runner.ts`: `dumpDatabase(targetFile)` runs `execFile('pg_dump', ['--format=custom', '--file', targetFile])` with `PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD`, `PGDATABASE` taken from `DATABASE_URL` in the child's environment; `archiveFiles(sourceDir, targetFile)` runs `execFile('tar', ['-czf', targetFile, '-C', sourceDir, '.'])`; both reject with the child's error output on a non-zero exit; no shell → verify: unit test `backend/src/admin/backup-runner.spec.ts` checks the argument lists and the environment with a stubbed `execFile` and that the password is in no argument
- [ ] T027 [US3] Write `BackupService.create(actor)` and `BackupService.list()` in `backend/src/admin/backup.service.ts` (plan.md D5 steps 1 to 7) and `BackupController` in `backend/src/admin/backup.controller.ts` (`GET /api/backups`, `POST /api/backups` answering 201, `@Roles('ADMIN')` on the controller) → verify: T024 and T025 pass
- [ ] T028 [US3] Write the hooks `useBackups()` and `useCreateBackup()` in `frontend/src/features/admin/api.ts` and `frontend/src/features/admin/BackupPage.tsx` (plan.md D7: "Start backup" with the running state; table name, time, started by, database size, files size in MB with one decimal; the 409 and 500 messages above the table; the "Restore" panel with the procedure text and a "Copy command" button per row that copies `./scripts/restore.sh <name>`; operations `load()`, `startBackup()`); add the route `/admin/backups` inside `RequireRole` (ADMIN) in `frontend/src/features/admin/routes.tsx` → verify: T041 passes; quickstart.md part C steps 2, 3, 8, 9
- [ ] T029 [P] [US3] Show the audit kind "Backups" correctly: check that `AUDIT_KINDS` in `frontend/src/features/admin/api.ts` has `backup` and that `AuditLogPage` shows "System" for the entry without actor → verify: quickstart.md part C step 7 and part D step 8
- [ ] T030 [US3] Write `e2e/tests/backup.spec.ts`: A1 opens "Backups", presses "Start backup", waits for the new line and checks that both sizes are greater than 0; opens "Audit log" with kind "Backups" and finds `backup.create`; L1 opening `/admin/backups` sees "Not allowed" → verify: `npx playwright test backup` passes against the Compose stack (real `pg_dump`)
- [ ] T031 [US3] Run quickstart.md part C steps 1, 4, 5, 6 on the test machine (the real dump and archive, read back with `pg_restore --list` and `tar -tzf`) → verify: results as written; recorded in the sprint test report with the duration of the backup (SC-005)

**Checkpoint**: the Admin makes a backup from the page and sees it listed

---

## Phase 6: User Story 4 - Restore from a backup (Priority: P4)

**Goal**: US-7.6, UC-25, NFR10, Architecture 6.1 (restore column)

**Independent Test**: quickstart.md parts D and E

### Tests for User Story 4

The restore replaces the database and stops the application, so it has no automated test; its test is the written procedure of quickstart.md parts D and E, executed by the tester (T035, T036).

### Implementation for User Story 4

- [ ] T032 [US4] Write `scripts/restore.sh` steps 1 to 3 of plan.md D6: `set -eu`; one argument, the backup name (letters, digits, `-` only; otherwise usage message and exit 2); read `POSTGRES_USER` and `POSTGRES_DB` from `.env`; "Backup <name> not found." and exit 1 when `backups/<name>/database.dump` or `files.tar.gz` is missing; readability check with `pg_restore --list` in the `db` container and `tar -tzf`, on failure "The backup cannot be read. Nothing was changed." and exit 1; the question "Type the backup name to replace the current data:" and "Cancelled. Nothing was changed." with exit 0 on any other input → verify: quickstart.md part D steps 2, 3, 4
- [ ] T033 [US4] Add steps 4 to 9 of plan.md D6 to `scripts/restore.sh`: stop `proxy` and `api`; safety copy to `backups/pre-restore-<UTC time>/database.dump` (on failure start the application again and exit 1); `pg_restore --clean --if-exists --create -d postgres` as the owner; on failure print the command that restores the safety copy and exit 1; unpack `files.tar.gz` into the files volume with a one-off `api` container; insert the audit row `backup.restore` (`entity_type` `backup`, `new_data` `{"name": "<name>"}`, no actor) with `psql` in the `db` container; `docker compose up -d`; final message of plan.md D6. Each step prints one line before it runs → verify: quickstart.md part D steps 5 to 10
- [ ] T034 [P] [US4] Update `docs/architecture/architecture.md` section 6.1: under the table, add the two concrete entry points (page "Backups" for the backup; `./scripts/restore.sh <name>` for the restore), the backup folder `backups/<name>/` with its three files, the safety copy `pre-restore-<time>`, and the steps for a second machine (plan.md D6, last paragraph); remove the sentence that says the Admin screen is still to be designed → verify: review by the Tech Lead; a person who has not seen the script restores a backup with the section alone
- [ ] T035 [US4] Run quickstart.md part D completely on the test machine → verify: every step gives the expected result; recorded in the sprint test report
- [ ] T036 [US4] Run the restore test on a second laptop, quickstart.md part E (NFR10; once before the demo) → verify: sign-in, a material and a published result work on the second machine; date, backup name and duration are in the sprint test report (SC-006)

**Checkpoint**: a backup made from the page brings a working system back, also on another machine

---

## Phase 7: Polish & Cross-Cutting Concerns

- [ ] T037 [P] Add the missing refused cases per role to `backend/test/admin/audit-log.api-spec.ts` and `backup.api-spec.ts`: a user who holds both LECTURER and ADMIN is allowed; a user whose ADMIN role was revoked during the session is refused on the next request; a request without CSRF token on `POST /api/backups` gets 403 `csrf_token_invalid` → verify: `npm run test:api -- admin` passes
- [ ] T038 [P] Check the two new pages in Chrome, Edge and Firefox on a laptop screen (NFR8): filters, dialog, long JSON values wrap inside the dialog, the "Backup running…" state → verify: no layout defect; findings filed as bugs
- [ ] T039 Run quickstart.md parts A to D once more on a freshly seeded system and `npm run lint && npm run typecheck && npm test && npm run test:api` in `backend/`, `npm run lint && npm run typecheck && npx vitest run && npm run build` in `frontend/` → verify: all green; coverage of `src/admin/*.service.ts` is at least 80% of statements

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: needs 001 and 002.
- **Foundational (Phase 2)**: after Setup.
- **US1 (Phase 3)**: after Foundational. Independent of the other stories.
- **US2 (Phase 4)**: T014 to T018 after US1 is not required (they only read the table), but they are most useful with the page; T019 waits for features 006 and 007, T020 for features 009 and 010.
- **US3 (Phase 5)**: after Foundational; T030 and T029 use the audit page of US1.
- **US4 (Phase 6)**: after US3 (needs a backup made by the page) and T022.
- **Polish (Phase 7)**: after the stories.

### Within Each User Story

Tests first (they fail), then service, then controller, then page, then the Playwright journey.

### Parallel Opportunities

- T001, T002, T003 touch different files.
- T006, T007, T008 are three test files; T011 and T012 two client files.
- T040 and T041 are client test files; the frontend developer writes each before the page it tests (T011, T028).
- T014, T015, T016, T017 can be written by two people (one per pair).
- T022 and T023 (image) run beside T024 and T025 (tests with the fake).
- US1 and US3 can be built by two backend developers at the same time; the frontend developer follows with T011 then T028.

---

## Parallel Example: User Story 3

```bash
# Tests and image work together:
Task: "T022 PostgreSQL 18 client programs in backend/Dockerfile"
Task: "T024 unit cases in backend/src/admin/backup.service.spec.ts"
Task: "T025 API cases in backend/test/admin/backup.api-spec.ts"

# Then, in order:
Task: "T026 BackupRunner"
Task: "T027 BackupService and BackupController"
Task: "T028 BackupPage"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Phases 1 and 2.
2. Phase 3: the Admin reads the log that features 002 to 005 already fill.
3. Stop and validate with quickstart.md part A.

### Incremental Delivery

1. US1: the log can be read (US-7.5 is demonstrable).
2. US2: the coverage test runs in CI from then on; each later merge of 006, 009, 010 turns its `todo` cases into real ones.
3. US3: backups from the page.
4. US4: the restore script and the restore test on the second laptop, at the latest three working days before the demo.

If the sprint falls behind, US-7.5 and US-7.6 are both "Should": US4 with its restore test is the part that NFR10 needs before the demo and is kept; the page of US3 can be reduced to the list without the "Copy command" buttons.

---

## Acceptance scenarios and their tests

| Acceptance criterion | Scenario | Test |
|---|---|---|
| AC-012-US1-01 | list newest first with all fields | `audit-log.api-spec.ts` "default order"; `audit-log.service.spec.ts` |
| AC-012-US1-02 | period filter | `audit-log.api-spec.ts` "from", "to"; `audit-log.service.spec.ts` "bounds"; `AuditLogPage.test.tsx` "dates" (T040) |
| AC-012-US1-03 | actor filter | `audit-log.api-spec.ts` "actor" |
| AC-012-US1-04 | kind-of-change filter | `audit-log.api-spec.ts` "entityType", "action"; `audit-log.spec.ts` |
| AC-012-US1-05 | no match | `audit-log.api-spec.ts` "empty"; `AuditLogPage.test.tsx` "empty states" (T040); quickstart A7 |
| AC-012-US1-06 | lecturer or student refused | `audit-log.api-spec.ts` "403"; `audit-log.spec.ts` "Not allowed" |
| AC-012-US1-07 | system entry | `audit-log.api-spec.ts` "actor null"; `AuditLogPage.test.tsx` "System" (T040); quickstart D8 |
| AC-012-US1-08 | cannot be changed or deleted | `audit-append-only.api-spec.ts`; quickstart A11, A12 |
| AC-012-US1-09 | no mark, key or response content | `audit-coverage.api-spec.ts` "forbidden keys" (T016 b, T020) |
| AC-012-US2-01 | one entry per listed change | `audit-coverage.api-spec.ts` cases of T014, T015, T019 (with the withdrawal from approval), T020 |
| AC-012-US2-02 | refused change leaves no entry | `audit-coverage.api-spec.ts` "refused" (T016 a) |
| AC-012-US2-03 | no change without its entry | `audit-rollback.spec.ts` (T017) |
| AC-012-US2-04 | nothing forbidden in an entry | `audit-coverage.api-spec.ts` "forbidden keys"; quickstart B3 |
| AC-012-US3-01 | backup created and listed | `backup.service.spec.ts` "create"; `backup.api-spec.ts` "201"; `backup.spec.ts`; quickstart C3–C6 |
| AC-012-US3-02 | audit entry of the backup | `backup.service.spec.ts` "audit row"; `backup.spec.ts`; quickstart C7 |
| AC-012-US3-03 | failed backup | `backup.service.spec.ts` "runner throws"; `backup.api-spec.ts` "500"; `BackupPage.test.tsx` "500 message" (T041); quickstart C8 |
| AC-012-US3-04 | second backup refused | `backup.service.spec.ts` "in progress"; `BackupPage.test.tsx` "409 message" (T041) |
| AC-012-US3-05 | non-Admin refused | `backup.api-spec.ts` "403"; `backup.spec.ts` "Not allowed" |
| AC-012-US3-06 | all backups listed, also after a restore | `backup.service.spec.ts` "list"; quickstart D9 |
| AC-012-US4-01 | restore brings back the state of the backup | quickstart D5–D7 (T035) |
| AC-012-US4-02 | not confirmed | quickstart D3 (T035) |
| AC-012-US4-03 | unreadable backup | quickstart D4 (T035) |
| AC-012-US4-04 | safety copy | quickstart D10 (T035) |
| AC-012-US4-05 | second machine | quickstart E (T036) |
| AC-012-US4-06 | audit entry of the restore | quickstart D8 (T035) |

## Notes

- A task that touches a file of another module (T018 to T020) changes one statement there and nothing else (Constitution V).
- The restore has no automated test on purpose; T035 and T036 are its tests and are part of "done" for US-7.6.
- Never run `scripts/restore.sh` against a database whose data matters without the backup folder being copied off the machine first.

## Changes after the decisions of 14 Nov 2026

- The five answers for this feature (`Questions_Human.md` D20 to D23, E11) equal what the plan assumed: no task is changed or removed because of them.
- T040 and T041 are new: client unit tests with Vitest and React Testing Library, one per story that has a page (decision E8 for all features). They stand in the test sections of Phases 3 and 5; T011, T028 and T039 name them in their checks.
- T015 and T019 include the withdrawal from approval decided for feature 006 (ten cases instead of nine in T019). Its action name, `assessment.withdraw_from_approval`, comes from the plan of feature 006 (D12).
- No case is added for the attempts that are cancelled with their assessment, for archiving a question, for deadline reminders, for announcements or for changes of a class's status (plan.md D3).
