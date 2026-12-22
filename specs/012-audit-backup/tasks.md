---

description: "Task list for feature 012 Audit log and backup"
---

# Tasks: Audit log and backup

**Input**: Design documents from `/specs/012-audit-backup/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.md, quickstart.md

**Depends on**: 001 (skeleton, `PrismaService.transaction`, `DbClock`, the envelope with `Page` and `PageQueryDto` of `backend/src/common/pagination.ts`, `ApiError`, `env.ts`, `FILES_DIR` and the volume `material-files`, the role `lms_app` and the job `db-setup`, the seed, the factories, Vitest and React Testing Library in `frontend/`, the Playwright project with `reloadSeed()`) and 002 (the global `SessionGuard` and `RolesGuard`, `@Roles`, `@CurrentUser` with `ip`, `UsersService` of module `auth`, `loginAs`, `AppLayout`, `RequireRole`, the client `http`, module `admin` with `AccountsController`, the audit rows of accounts and roles). Names and paths of the code on `main` are in `specs/README.md`, "As built after Sprint 1", and in plan.md D3 (the writers of audit rows). Stories 1, 3 and 4 need nothing else. Story 2 (coverage) checks the rows of 003, 004, 005, 006 and 007, which are on `main`, and the rows of 006 story 5 (replacement), 009 and 010, which are built in Sprint 3: each of those cases is enabled when its feature is merged. Part D of the quickstart shows a published result when 009 is installed.

**Tests**: required (Constitution VI). In every story the tests are written first and must fail before the implementation.

**Organization**: one phase per user story of spec.md: US1 read the audit log, US2 coverage of the audited changes (both US-7.5), US3 back up, US4 restore (both US-7.6).

## Format: `- [ ] T000 [P] [US0] Description with file path → verify: how`

- **[P]**: can run in parallel with its neighbours
- Every task is half a day or less for one person
- Start condition: no code task of this feature starts before SRS version 3 is accepted and gives the use cases of this feature their numbers (plan task 3.3). It repeats the decision of 22 Nov 2026 (`Questions_Human.md` F10) for Sprint 3 (Decided 5 Dec 2026, G1). The screen design (T042, plan task 3.4) and the test cases (plan task 3.10) are not code of the feature and do not wait
- The title of every new test starts with the id of the criterion it proves (`specs/README.md`, "Traceability"), for example `it('AC-012-US1-01 …', …)`. The ids of a test file are the rows of the table "Acceptance scenarios and their tests" at the end of this file that name the file; a test that proves several criteria carries each id. A test file that is renamed or merged is corrected in that table in the same pull request
- API tests sign in with `loginAs(app, email)` (`backend/test/helpers/auth.ts`; the password is the seed password unless one is given), read seed rows, and change only rows they create with `backend/test/helpers/factories.ts`. The factories have the form `createX(db, options)`; where a task shows fields, they are the fields of the options object. A user made by `createUser` can sign in only when it is created with a `passwordHash`. The app of a test is built with `createTestApp(overrides?)` (`backend/test/helpers/app.ts`)
- Journeys follow "Data of the journeys" of `specs/README.md`: each journey file calls `reloadSeed()` (`e2e/helpers/seed.ts`) before its first step, signs in with the seed accounts (`accounts`, `newSignedInPage` of `e2e/helpers/pages.ts`) and relies on nothing that another journey file left behind. They are run with `npm test -- tests/<file>` in `e2e/`, in Chrome, Edge and Firefox
- With a coding assistant: load the skill `karpathy-guidelines` for code tasks and use `evon:ui-ux` for the screens (`docs/process/working-with-specs.md`, section 3)

## Suggested split

| Person | Tasks |
|---|---|
| Backend developer | T001–T004, T006–T010, T014–T020, T043, T022–T027, T032–T034 |
| UI/UX designer | T042 |
| Frontend developer | T005, T011–T012, T028–T029, T040–T041 |
| Tester | T013, T021, T030–T031, T035–T039 |

A frontend developer and a tester take their parts of this feature; the backend developer of plan task 3.9 does not build the pages alone, so the cut line of "Implementation Strategy" is not applied from the start (Decided 5 Dec 2026, G3).

The backend developer of this feature also makes the small additions in other modules that T018 to T020 and T043 call for; each is reviewed by the owner of that module.

---

## Phase 1: Setup (Shared Infrastructure)

- [x] T001 Add `BACKUP_DIR` to `backend/src/config/env.ts` (a non-empty string, default `../backups`; a relative value is resolved from `backend/`, as `FILES_DIR` is) and to `.env.example` (`BACKUP_DIR=../backups` for the host, with the comment that Compose uses `/backups`); set it to a new temporary folder in `backend/test/helpers/global-setup.ts`, so that no Jest run writes into `backups/`; create `backups/.gitkeep` and add `backups/*` and `!backups/.gitkeep` to `.gitignore` → verify: `npm test -- env` passes; after a clone the folder `backups/` exists; `git status` does not show a file created under `backups/`
- [x] T002 [P] Mount the host folder in `docker-compose.yml`: service `api` gets the volume `./backups:/backups` and, in its `environment` list, `BACKUP_DIR: /backups` (Compose passes only the variables listed there). The API runs as the user `node` (uid 1000), and on a Linux host a mounted folder keeps its owner: add one step `chmod o+w backups` before "Start the test system" in `.github/workflows/e2e.yml`, and the same sentence for Linux laptops to quickstart.md (it is there, prerequisite 3) → verify: `docker compose up -d` then `docker compose exec api sh -c "touch /backups/x && rm /backups/x"` exits 0, on Windows and on a Linux host; the workflow `e2e` stays green
- [x] T003 [P] Declare the empty classes `AuditLogController`, `AuditLogService`, `BackupController`, `BackupService`, `BackupRunner` in `backend/src/admin/` (files of plan.md) and register them in `backend/src/admin/admin.module.ts`, which today imports `AuthModule` and declares `AccountsController` and `DepartmentsController`: the two controllers under `controllers`, the three other classes under `providers` (`PrismaService` and `DbClock` come from the global `PrismaModule`) → verify: the application starts; the tests of feature 002 in `backend/test/admin/` still pass

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: what the stories share

- [x] T004 Add the factory `createAuditRow(db, { actorId?, action, entityType, entityId?, oldData?, newData?, reason?, ipAddress?, occurredAt? })` to `backend/test/helpers/factories.ts`, in the form of the existing factories: it inserts one `audit_logs` row and returns it (`occurredAt` lets a test set the time; without it the database sets it) → verify: `npm run typecheck`; used by T006
- [x] T042 [P] Design the two screens of plan D7 before T005 (plan task 3.4): the UI/UX designer runs `/evon:ui-ux` with D7 and the user stories of spec.md as the brief, on the design recorded in `DESIGN.md`, for the audit log (filter row, with "Kind of change" as a select of the seven areas of the list of the spec (decided 5 Dec 2026, G18), table, the dialog with old and new values, the two empty states) and the backups page (the running state, the two error messages, the "Restore" panel), and chooses one of the wireframes with the frontend developer of this feature → verify: `DESIGN.md` lists the two screens; no field, text or state of D7 was added or dropped (a difference is a change to the spec first)
- [x] T005 [P] Add to `frontend/src/features/admin/api.ts` the types `AuditEntry`, `AuditLogFilter` (with `actions: string[]`), `Backup` of contracts/api.md, the constant `AUDIT_AREAS` (the seven areas of data-model.md section 2, each with its label and its action names; decided 5 Dec 2026, G18) and the constant `ENTITY_TYPE_LABELS` (the labels of `entity_type` for the column "Kind", data-model.md section 2); add two `NavLink`s "Audit log" (`/admin/audit-log`) and "Backups" (`/admin/backups`) at the end of the Admin block of `frontend/src/app/AppLayout.tsx`, with the breadcrumb texts "Administration / Audit log" and "Administration / Backups" in `adminBreadcrumb` → verify: `npm run typecheck`; the Admin view shows both entries, the Lecturer and Student views do not

**Checkpoint**: the module compiles; stories can start

---

## Phase 3: User Story 1 - Read the audit log (Priority: P1) MVP

**Goal**: US-7.5, UC-23

**Independent Test**: quickstart.md part A

### Tests for User Story 1 (write first, must fail)

- [x] T006 [P] [US1] Write `backend/test/admin/audit-log.api-spec.ts`: with six rows built by `createAuditRow` (two actors made by `createUser`, one row without actor, three entity types, among them a row `result.publish` and a row `assessment.publish` with `entity_type` `assessment` and the same `entityId`, `occurredAt` one hour apart; the cases filter by these actors or by a period, because other test files also write rows into the same database): default order newest first; each filter `from`, `to`, `actor` (by part of the name and of the e-mail, case-insensitive), `action`, `entityId` alone; `action` given once returns the rows of that action only, and `action=result.publish&action=result.correct` returns the `result.publish` row and not the `assessment.publish` row of the same assessment (AC-012-US1-10; decided 5 Dec 2026, G18); two filters combined; empty result gives `data: []` and `total: 0`; `actor` filter never returns the row without actor; that row has `actor: null`; `limit=2&page=2` returns rows 3 and 4 with `meta.total` 6; `from` later than `to`, a non-date, a non-UUID `entityId`, an `action` value that is not in `AUDIT_ACTIONS` (`action=nothing.here`, `action=assessment.`) and 51 values of `action` give 400 `validation_failed`; lecturer L1 (`l1@lms.test`) and student S1 (`s1@lms.test`) get 403 `not_allowed`; no session gets 401 `unauthenticated` → verify: fails (404)
- [x] T007 [P] [US1] Write `backend/test/admin/audit-append-only.api-spec.ts`: with the owner connection, `UPDATE audit_logs`, `DELETE FROM audit_logs` and `TRUNCATE audit_logs` are each refused with rule `audit_logs_append_only` (read with `ruleIdOf`); with a connection as `lms_app` (a `pg.Client` whose URL is `DATABASE_URL` with `APP_DB_USER` and `APP_DB_PASSWORD` put in, as `backend/test/materials/app-role.api-spec.ts` does) the same three statements fail with "permission denied" (code `42501`), and an INSERT by `lms_app` succeeds; the application has no route with method PUT, PATCH or DELETE under `/api/audit-logs` (three requests give 404) → verify: the database cases pass at once (the rules exist); the route cases pass after T009
- [x] T008 [P] [US1] Write unit cases in `backend/src/admin/audit-log.service.spec.ts` for `AuditLogService.list`: `to` is exclusive and `from` inclusive (rows exactly at both instants); order by `occurred_at DESC, id DESC` for two rows of the same instant; a list of two actions returns the rows of both and no other; the actor object has only `id`, `fullName`, `email`; `oldData` and `newData` are returned unchanged → verify: fails
- [x] T040 [P] [US1] Write the client unit tests `frontend/src/features/admin/AuditLogPage.test.tsx` (Vitest and React Testing Library; the hook `useAuditLog` of `api.ts` replaced with `vi.mock`): a "From" date later than the "To" date shows an error at the dates and the hook is not called with that filter; "From" and "To" both 14 Dec 2026 reach the hook as the ISO instants of the start of 14 Dec and of the start of 15 Dec in the browser's time zone; choosing the kind of change "Results" calls the hook with exactly the four actions of that area of data-model.md section 2 (with `result.publish`, without `assessment.publish`), and "All" with none; `AUDIT_AREAS` has seven areas and names each action of data-model.md section 2 in exactly one of them (decided 5 Dec 2026, G18); an entry with `actor: null` shows "System"; an empty result shows "No entries yet." without a filter and "No entries match." with one → verify: `npx vitest run AuditLogPage` in `frontend/` fails (the page does not exist yet)

### Implementation for User Story 1

- [x] T009 [US1] Write `backend/src/admin/audit-actions.ts` with the constant `AUDIT_ACTIONS` (the forty-one action names of data-model.md section 2, also `question.archive` and `question_version.retire`), `backend/src/admin/dto/list-audit-logs.dto.ts` (extends `PageQueryDto`; `from`, `to`: optional ISO date-times, `to` must be later than `from` when both are given; `actor`: optional string 1–100 after trimming; `action`: optional list, a single value turned into a list with `@Transform`, at most 50 values, each one of `AUDIT_ACTIONS` (`@IsIn(AUDIT_ACTIONS, { each: true })`); `entityId`: optional UUID; no `entityType`) and `AuditLogService.list(filter)` in `backend/src/admin/audit-log.service.ts` (plan.md D2: `action IN (…)`; decided 5 Dec 2026, G18) → verify: T008 passes
- [x] T010 [US1] Write `AuditLogController.list` in `backend/src/admin/audit-log.controller.ts`: `GET /api/audit-logs`, `@Roles('ADMIN')` on the controller, returns the `Page<AuditEntry>` of the service → verify: T006 and T007 pass
- [x] T011 [US1] Write the hook `useAuditLog(filter, page)` in `frontend/src/features/admin/api.ts` (it returns the entries and `meta.total` of the `ApiResult` of `shared/api/http`) and `frontend/src/features/admin/AuditLogPage.tsx` on the design of T042 (plan.md D7: filter row "From", "To", "Actor", "Kind of change" with the seven areas of `AUDIT_AREAS` and "All", the chosen area sent as its `action` list (decided 5 Dec 2026, G18); table with time, actor or "System", action, kind (label of `ENTITY_TYPE_LABELS`), reason; pagination; empty states "No entries yet." and "No entries match."; operations `load(filter)`, `openEntry(entryId)`); add the route `admin/audit-log` inside `RequireRole` with `role="ADMIN"` to `frontend/src/features/admin/routes.tsx` and to `frontend/src/app/router.tsx` (the router is written by hand and lists the Admin pages itself) → verify: T040 passes; quickstart.md part A steps 1, 4, 6, 7, 8
- [x] T012 [P] [US1] Write `frontend/src/features/admin/AuditEntryDialog.tsx` with `Dialog` of `shared/ui`: identifier, network address, reason, and the old and new values side by side as formatted JSON; "Close" → verify: quickstart.md part A steps 5 and 9
- [x] T013 [US1] Write `e2e/tests/audit-log.spec.ts` from quickstart.md part A: `reloadSeed()` first; A1 sees "No entries yet.", creates an account, suspends and reactivates it, opens "Audit log", filters by the kind of change (area) "Accounts and roles" and by actor, opens "Details" and sees old and new status; L1 opening `/admin/audit-log` sees "Not allowed" (`expectNotAllowed` of `e2e/helpers/pages.ts`) → verify: `npm test -- tests/audit-log.spec.ts` in `e2e/` passes in the three browsers

**Checkpoint**: the Admin reads and filters the log; nobody else can

---

## Phase 4: User Story 2 - Every significant change leaves an entry (Priority: P2)

**Goal**: US-7.5, NFR7, BR15, Architecture 6.2

**Independent Test**: quickstart.md part B

### Tests for User Story 2 (write first, must fail)

- [x] T014 [P] [US2] Write `backend/test/admin/audit-coverage.api-spec.ts` with the helper `expectOneAuditRow(action, { actorId, entityType, entityId, oldData?, newData?, reason? })` (counts the rows with that action and `entity_id` written since the start of the case; asserts exactly one and its columns; asserts that `ip_address` is not NULL when the row has an actor; asserts that `old_data` and `new_data` contain, at any depth, no key whose whole name is one of the forbidden keys of data-model.md section 2, so that `must_change_password` passes) and the cases of features 002 and 003: `account.create`, `account.suspend`, `account.reactivate`, `account.reset_password`, `role.grant`, `role.revoke`, `enrollment.create` (through the roster import, the only path that enrolls), `enrollment.status_change`, `teaching_assignment.assign`, `teaching_assignment.end`, `teaching_assignment.replace_responsible`, `roster_delegation.grant`, `roster_delegation.remove`, each through its HTTP endpoint on rows made by the factories (`createUser`, `createClass`, `createTeachingAssignment`, `createEnrollment`). The six account cases repeat what `backend/test/admin/audit.api-spec.ts` of feature 002 asserts: the file performs every listed change itself (Decided 5 Dec 2026, G37) → verify: the six account cases pass; the seven cases of module `classes` fail only on `ip_address` until T043; a failing case names the action
- [x] T015 [P] [US2] Add to `backend/test/admin/audit-coverage.api-spec.ts` the cases of features 004 and 005: `publication.publish`, `publication.hide`, `publication.show`, `publication.switch_version`, `publication.update`, `question_bank.grant`, `question_bank.revoke` (factories `createMaterial`, `createPublication`, `createQuestionBank`, `createBankGrant`); and as `it.todo` with the feature number in the title the cases of data-model.md section 2 that have no writer yet: `question_version.retire` (005 story 4; added to the list on 5 Dec 2026, G19), `assessment.replace` (006 story 5) and the cases of 009 and 010. When story 4 of feature 005 is merged (its tasks T040 and T041): replace the `it.todo` of `question_version.retire` by a real case (a lecturer with manage retires an approved version made with `createQuestionVersion`: one row, `entity_type` `question_version`, `entity_id` the version, old `{ status: 'approved' }`, new `{ status: 'retired', bank_id, question_id, version_no }` and no other key) → verify: the seven cases pass; `npm run test:api -- audit-coverage` lists the `todo` cases; the eighth case passes after story 4 of feature 005
- [x] T016 [P] [US2] Add three general cases to `backend/test/admin/audit-coverage.api-spec.ts`: (a) a refused change writes no row: a suspension by lecturer L1 (403) and a second active role grant (409 `uq_user_roles_active`) add no row for that account (`entity_id`); (b) no row of the whole run contains a forbidden key, compared as a whole key name (one query over all rows written since the start of the file); (c) every row of the query of case (b) has an action of `AUDIT_ACTIONS` (`backend/src/admin/audit-actions.ts`, T009), so that the filter of story 1 can find it (decided 5 Dec 2026, G18; T006 also builds its rows with known action names only) → verify: passes (case c after T009)
- [x] T017 [P] [US2] Write the rollback test of plan.md D3 in `backend/src/admin/audit-rollback.spec.ts`: build the testing module with a `PrismaService` whose `transaction(work)` hands the work a transaction client on which `audit_logs.create` rejects (a `Proxy` around the real client is enough), call `UsersService.setStatus(userId, 'suspended', actor)` of `backend/src/auth/users.service.ts` and assert that it rejects and that the account is still `active` in the database → verify: passes if feature 002 writes the row inside the transaction; a failure is a defect of 002 to fix there

### Implementation for User Story 2

- [x] T043 [US2] Add the network address to the seven audit rows of module `classes` (FR-009; plan.md D3): `ip_address: actor.ip ?? null` in the two inserts of `backend/src/classes/enrollments.service.ts` and the five of `backend/src/classes/classes.service.ts`; the parameter type `actor: { id: string }` of these operations and the interface `ClassActor` get `ip?: string | null` (the controllers already pass the signed-in user, and the roster import passes its actor on, so no call changes). Nothing else in these files changes → verify: the seven cases of T014 pass; `npm test -- classes` and `npm run test:api -- classes` pass
- [x] T018 [US2] For every other case of T014, T015 and T019 that fails because the change writes no row or a different one: add or correct the single `tx.audit_logs.create` call in the service operation of that change (inside its existing `PrismaService.transaction`; `actor_id` = acting user, `ip_address` = `actor.ip`; data as in data-model.md section 2), in the file of the owning module and through that module's own function where it has one (plan.md D3), and have the owner of that module review it. The reading of 1 Dec 2026 found no such gap on `main` → verify: T014, T015 and T019 pass for all merged features; no test of the touched module fails
- [x] T019 [US2] Add to `backend/test/admin/audit-coverage.api-spec.ts` the cases of features 006 and 007, which are on `main`: `assessment.publish`, `assessment.cancel` (a published assessment with an attempt in progress: still exactly one row, and none that names the attempt), `assessment.submit_for_approval`, `assessment.approve`, `assessment.reject`, `assessment.return_to_draft` and `assessment.exam_window` (rows built with `createAssessment`, `addAssessmentItem`, `createApprovedExam`, `setDepartmentLeader`, `createPublishedAssessment`), `assessment.withdraw_from_approval` (a lecturer takes a `pending_approval` exam back to `draft`; data as in data-model.md section 2), and `attempt.finalized_enrollment_inactive` of feature 007 (an attempt made with `createAttempt`, its enrollment suspended with `setEnrollmentStatus`, then submitted; the row has no actor and no network address). When story 5 of feature 006 is merged (its tasks T048 and T049): replace the `it.todo` of `assessment.replace` by a real case (one `assessment.replace` row on the original at the replacement; at the publication of the replacement one `assessment.publish` row on the replacement and one `assessment.cancel` row on the original) → verify: the nine cases pass now; the tenth after story 5 of feature 006
- [x] T020 [US2] When features 009 and 010 are merged: replace their `it.todo` cases by real cases for `result.publish`, `assessment.release_responses`, `assessment.release_answers`, `review_request.decide`, `result.correct`, `regrade.decide`, `assessment_exception.record` (rows built with the factories of features 007 and 008, `createPublishedAssessment`, `createGradingAssessment`, `addGradingAttempt`, `createFinalizedAttempt`, and with those that features 009 and 010 add). The row `result.correct` is checked to hold version numbers and no mark; `result.publish` is checked to write no row when nothing is left to publish → verify: the seven cases pass and case (b) of T016 still passes
- [x] T021 [US2] Run quickstart.md part B on the test machine after T019 and T020 and record in the sprint test report: number of coverage cases, number passed, and the result of the forbidden-key query → verify: all cases pass and the query returns 0 (SC-002, SC-003)

**Checkpoint**: every change of the list is in the log, and nothing that must stay out is

---

## Phase 5: User Story 3 - Back up the data (Priority: P3)

**Goal**: US-7.6, UC-24, Architecture 6.1 (backup column)

**Independent Test**: quickstart.md part C

### Tests for User Story 3 (write first, must fail)

- [x] T022 [P] [US3] Install the PostgreSQL 18 client programs in the runtime stage of `backend/Dockerfile`, before the line `USER node` (plan.md D5; decided 5 Dec 2026, G36; do it on the first day of plan task 3.9, because nobody has built the image with the client yet). The image is `node:24.22.3-bookworm-slim` (Debian 12), whose own client is version 15: install `ca-certificates`, `curl` and `gnupg`, add the signing key and the repository line `bookworm-pgdg main` of `apt.postgresql.org`, install `postgresql-client-18` (only the client, not the server) with `--no-install-recommends`, and remove the package lists in the same `RUN` → verify: `docker compose build api` succeeds; `docker compose exec api pg_dump --version` prints "pg_dump (PostgreSQL) 18"; `docker compose up -d` still ends with `db-setup` exited 0 and `api` healthy (both use this image)
- [x] T023 [P] [US3] Verify by hand that `lms_app` can dump the whole database. The api container holds the account in `PGUSER` and `PGPASSWORD` and the address in `DATABASE_URL` (it has no `APP_DB_PASSWORD` and no `POSTGRES_DB`): `docker compose exec api sh -c 'pg_dump --format=custom --dbname="$DATABASE_URL" --file /backups/check.dump'`, then `docker compose exec -T db pg_restore --list < backups/check.dump` → verify: exit 0 and the list names `users`, `audit_logs`, `session`, the trigger functions (`raise_rule`, `trg_append_only`) and the views; remove `backups/check.dump`. If a right is missing, stop and raise plan.md open question 3 with the database owner
- [x] T024 [P] [US3] Write unit cases in `backend/src/admin/backup.service.spec.ts` with `BACKUP_DIR` set to a temporary folder and a fake `BackupRunner` (writes a 10-byte and a 20-byte file, or throws on request): `create` returns `{ name, createdAt, createdBy, databaseBytes: 10, filesBytes: 20 }`, the folder `<name>` holds the two files and `manifest.json`, no `.partial` folder remains, the name matches `^\d{8}-\d{6}$` and comes from `DbClock`, the database dump is requested before the files archive, one audit row `backup.create` with `new_data` `{ name, database_bytes, files_bytes }`, the actor and the actor's `ip`; when the runner throws in either step: the call rejects with code `backup_failed`, no folder for that name remains, an earlier backup folder is untouched, no audit row; a second `create` started while the first is pending rejects with `backup_in_progress`, and a `create` after a failed one works again; `list` returns complete backups newest first and skips `x.partial` and `pre-restore-x` → verify: fails
- [x] T025 [P] [US3] Write `backend/test/admin/backup.api-spec.ts` (app built with `createTestApp((builder) => builder.overrideProvider(BackupRunner).useValue(fake))`; `BACKUP_DIR` is the temporary folder of T001): `POST /api/backups` as A1 answers 201 with a Backup; `GET /api/backups` lists it first; with the throwing fake, `POST` answers 500 `backup_failed` with the message of contracts/api.md and `GET` is unchanged; L1 and S1 get 403 `not_allowed` on both; no session gets 401; no route answers `DELETE /api/backups/x` or `GET /api/backups/x/download` (404) → verify: fails
- [x] T041 [P] [US3] Write the client unit tests `frontend/src/features/admin/BackupPage.test.tsx` (Vitest and React Testing Library; the hooks `useBackups` and `useCreateBackup` of `api.ts` replaced with `vi.mock`): while the create request is pending the button is disabled and reads "Backup running…"; a 409 `backup_in_progress` and a 500 `backup_failed` answer each show their message above the table and the table keeps its lines; `databaseBytes` 1572864 is shown as "1.5 MB"; "Copy command" on the line `20261214-093000` writes `./scripts/restore.sh 20261214-093000` to the clipboard → verify: `npx vitest run BackupPage` in `frontend/` fails (the page does not exist yet)

### Implementation for User Story 3

- [x] T026 [US3] Write `BackupRunner` in `backend/src/admin/backup-runner.ts`: `dumpDatabase(targetFile)` runs `execFile('pg_dump', ['--format=custom', '--file', targetFile])` with `PGHOST`, `PGPORT` and `PGDATABASE` taken from `DATABASE_URL` in the child's environment, and `PGUSER` and `PGPASSWORD` taken from `DATABASE_URL` when it holds them, otherwise left as the process has them (plan.md D5 step 3: in Compose the URL has no user and no password); `archiveFiles(sourceDir, targetFile)` runs `execFile('tar', ['-czf', targetFile, '--exclude=./tmp', '-C', sourceDir, '.'])`; both reject with the child's error output on a non-zero exit; no shell → verify: unit test `backend/src/admin/backup-runner.spec.ts` checks, with a stubbed `execFile`, the argument lists, the environment for a URL with and for a URL without user and password, and that the password is in no argument
- [x] T027 [US3] Write `BackupService.create(actor)` and `BackupService.list()` in `backend/src/admin/backup.service.ts` (plan.md D5 steps 1 to 7) and `BackupController` in `backend/src/admin/backup.controller.ts` (`GET /api/backups`, `POST /api/backups` answering 201, `@Roles('ADMIN')` on the controller; the failure is `new ApiError(500, 'backup_failed', …)` of `backend/src/common/api-error.ts`) → verify: T024 and T025 pass
- [x] T028 [US3] Write the hooks `useBackups()` and `useCreateBackup()` in `frontend/src/features/admin/api.ts` and `frontend/src/features/admin/BackupPage.tsx` (plan.md D7: "Start backup" with the running state; table name, time, started by, database size, files size in MB with one decimal; the 409 and 500 messages above the table; the "Restore" panel with the procedure text and a "Copy command" button per row that copies `./scripts/restore.sh <name>`; operations `load()`, `startBackup()`) on the design of T042; add the route `admin/backups` inside `RequireRole` with `role="ADMIN"` to `frontend/src/features/admin/routes.tsx` and to `frontend/src/app/router.tsx` → verify: T041 passes; quickstart.md part C steps 2, 3, 8, 9
- [x] T029 [P] [US3] Show the backup entries correctly: check that the area "Operations" of `AUDIT_AREAS` in `frontend/src/features/admin/api.ts` has `backup.create` and `backup.restore`, that `ENTITY_TYPE_LABELS` has `backup`, and that `AuditLogPage` shows "System" for the entry without actor → verify: quickstart.md part C step 7 and part D step 8
- [x] T030 [US3] Write `e2e/tests/backup.spec.ts` from quickstart.md part C: `reloadSeed()` first; A1 opens "Backups", notes the first line, presses "Start backup", waits for a new first line and checks that both sizes are greater than 0 (the test does not count the lines: `reloadSeed()` leaves `backups/` as it is, and each of the three browsers adds a backup); opens "Audit log" with the kind of change "Operations" and finds `backup.create`; L1 opening `/admin/backups` sees "Not allowed" → verify: `npm test -- tests/backup.spec.ts` in `e2e/` passes against the Compose stack (real `pg_dump`), locally and in the workflow `e2e` (needs T002 and T022)
- [x] T031 [US3] Run quickstart.md part C steps 1, 4, 5, 6 on the test machine (the real dump and archive, read back with `pg_restore --list` and `tar -tzf`) → verify: results as written; recorded in the sprint test report with the duration of the backup (SC-005)

**Checkpoint**: the Admin makes a backup from the page and sees it listed

---

## Phase 6: User Story 4 - Restore from a backup (Priority: P4)

**Goal**: US-7.6, UC-25, NFR10, Architecture 6.1 (restore column)

**Independent Test**: quickstart.md parts D and E

### Tests for User Story 4

The restore replaces the database and stops the application, so it has no automated test; its test is the written procedure of quickstart.md parts D and E, executed by the tester (T035, T036).

### Implementation for User Story 4

- [x] T032 [US4] Write `scripts/restore.sh` steps 1 to 3 of plan.md D6: `set -eu`; `export MSYS_NO_PATHCONV=1` (Git Bash on Windows must not rewrite container paths); one argument, the backup name (letters, digits, `-` only; otherwise usage message and exit 2); read `POSTGRES_USER` and `POSTGRES_DB` from `.env`; "Backup <name> not found." and exit 1 when `backups/<name>/database.dump` or `files.tar.gz` is missing; readability check with `pg_restore --list` in the `db` container and `tar -tzf`, on failure "The backup cannot be read. Nothing was changed." and exit 1; the question "Type the backup name to replace the current data:" and "Cancelled. Nothing was changed." with exit 0 on any other input → verify: quickstart.md part D steps 2, 3, 4
- [x] T033 [US4] Add steps 4 to 9 of plan.md D6 to `scripts/restore.sh`: stop `proxy` and `api`; create `backups/pre-restore-<UTC time>/` and write the safety copy `database.dump` into it (on failure start the application again and exit 1); end the other connections to the database with `pg_terminate_backend`; `pg_restore --clean --if-exists --create -d postgres` as the owner; on failure print the command that restores the safety copy and exit 1; unpack `files.tar.gz` into the files volume with `docker compose run --rm --no-deps api tar -xzf /backups/<name>/files.tar.gz -C /data/files` (the service already mounts both folders); insert the audit row `backup.restore` (`entity_type` `backup`, `new_data` `{"name": "<name>"}`, no actor) with `psql` in the `db` container; `docker compose up -d`; final message of plan.md D6. Each step prints one line before it runs → verify: quickstart.md part D steps 5 to 10
- [x] T034 [P] [US4] Update `docs/architecture/architecture.md` section 6.1: in the table, step 1 of the backup reads "with `pg_dump` in custom format from the api container" (it says "from the db container" today); under the table, add the two concrete entry points (page "Backups" for the backup; `./scripts/restore.sh <name>` for the restore), the backup folder `backups/<name>/` with its three files, the safety copy `pre-restore-<time>`, and the steps for a second machine (plan.md D6, last paragraph); replace the sentence "The Admin screen of F7.6 is designed with US-7.6; it runs the procedure above" by one that names the page; in section 5.2 add the host folder `backups/` to the table of containers and volumes → verify: review by the Tech Lead; a person who has not seen the script restores a backup with the section alone
- [x] T035 [US4] Run quickstart.md part D completely on the test machine → verify: every step gives the expected result; recorded in the sprint test report
- [ ] T036 [US4] Run the restore test on a second laptop, quickstart.md part E (NFR10; once before the demo) → verify: sign-in, a material and a published result work on the second machine; date, backup name and duration are in the sprint test report (SC-006)

**Checkpoint**: a backup made from the page brings a working system back, also on another machine

---

## Phase 7: Polish & Cross-Cutting Concerns

- [x] T037 [P] Add the missing refused cases per role to `backend/test/admin/audit-log.api-spec.ts` and `backup.api-spec.ts`: a user who holds both LECTURER and ADMIN is allowed; a user whose ADMIN role was revoked during the session is refused on the next request; a request without CSRF token on `POST /api/backups` gets 403 `csrf_token_invalid` → verify: `npm run test:api -- admin` passes
- [x] T038 [P] Check the two new pages against the design of T042 in Chrome, Edge and Firefox on a laptop screen (NFR8): filters, dialog, long JSON values wrap inside the dialog, the "Backup running…" state → verify: no layout defect; findings filed as bugs
- [x] T039 Run quickstart.md parts A to D once more on a freshly seeded system and `npm run lint && npm run typecheck && npm test && npm run test:api` in `backend/`, `npm run lint && npm run typecheck && npm test && npm run build` in `frontend/` → verify: all green; `npm run test:coverage` in `backend/` shows at least 80% of statements for `src/admin/*.service.ts`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: needs 001 and 002.
- **Foundational (Phase 2)**: after Setup.
- **US1 (Phase 3)**: after Foundational. Independent of the other stories.
- **US2 (Phase 4)**: T014 to T019 and T043 do not need US1 (they only read the table), but they are most useful with the page; case (c) of T016 needs `audit-actions.ts` of T009; the case `question_version.retire` of T015 waits for story 4 of feature 005, the last case of T019 for story 5 of feature 006, T020 for features 009 and 010.
- **US3 (Phase 5)**: after Foundational; T022 is done on the first day of plan task 3.9 (plan.md open question 11, answered 5 Dec 2026, G36); T030 and T029 use the audit page of US1.
- **US4 (Phase 6)**: after US3 (needs a backup made by the page) and T022.
- **Polish (Phase 7)**: after the stories.

### Within Each User Story

Tests first (they fail), then service, then controller, then page, then the Playwright journey.

### Parallel Opportunities

- T001, T002, T003 touch different files. T042 (design) runs beside Phase 1 and ends before T005.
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
2. Phase 3: the Admin reads the log that features 002 to 007 already fill.
3. Stop and validate with quickstart.md part A.

### Incremental Delivery

1. US1: the log can be read (US-7.5 is demonstrable).
2. US2: the coverage test runs in CI from then on; each later merge of 006 story 5, 009 and 010 turns its `todo` cases into real ones.
3. US3: backups from the page.
4. US4: the restore script and the restore test on the second laptop, at the latest three working days before the demo.

If the sprint falls behind, US-7.5 and US-7.6 are both "Should": US4 with its restore test is the part that NFR10 needs before the demo and is kept; the page of US3 can be reduced to the list without the "Copy command" buttons.

---

## Acceptance scenarios and their tests

Automated test titles below omit their `AC-012-…` prefixes. Parameterized titles retain their placeholders.

| Acceptance criterion | Scenario | Test |
|---|---|---|
| AC-012-US1-01 | list newest first with all fields | `audit-log.api-spec.ts` "defaults to newest first and paginates with the total before slicing", "filters by entity and action independently and combines them with AND"; `audit-log.service.spec.ts` "orders by timestamp and breaks ties by descending id", "returns the requested actions, actor fields and stored JSON"; `AuditLogPage.test.tsx` "shows System and opens the stored values in a dialog"; `audit-log.spec.ts` |
| AC-012-US1-02 | period filter | `audit-log.api-spec.ts` "uses an inclusive start and exclusive end, including offsets", "rejects an invalid query (%s)"; `audit-log.service.spec.ts` "includes the start and excludes the end"; `AuditLogPage.test.tsx` "uses local day boundaries and avoids requests for a backwards range", "rejects an invalid year in %s and recovers after correction" (T040) |
| AC-012-US1-03 | actor filter | `audit-log.api-spec.ts` "matches literal actor substrings by name or email, ignoring case and outer spaces", "rejects an invalid query (%s)"; `audit-log.spec.ts` |
| AC-012-US1-04 | kind-of-change filter (seven areas) | `audit-log.api-spec.ts` "filters by entity and action independently and combines them with AND", "rejects an invalid query (%s)"; `audit-log.service.spec.ts` "returns the requested actions, actor fields and stored JSON"; `AuditLogPage.test.tsx` "assigns every action to its specified area", "sends the Results actions as repeated action parameters and clears them with All" (T040); `audit-coverage.api-spec.ts` "all written rows use known actions and contain no forbidden key at any depth"; `audit-log.spec.ts` |
| AC-012-US1-05 | no match | `audit-log.api-spec.ts` "returns null for a system actor and empty data for unmatched filters or pages"; `AuditLogPage.test.tsx` "uses local day boundaries and avoids requests for a backwards range" (T040); `audit-log.spec.ts`; quickstart A7 |
| AC-012-US1-06 | lecturer or student refused | `audit-log.api-spec.ts` "refuses access to %s", "requires a session"; `backup.api-spec.ts` "grants a dual-role user access until their admin role is revoked"; `audit-log.spec.ts` |
| AC-012-US1-07 | system entry | `audit-log.api-spec.ts` "returns null for a system actor and empty data for unmatched filters or pages"; `AuditLogPage.test.tsx` "shows System and opens the stored values in a dialog" (T040); quickstart D8 |
| AC-012-US1-08 | cannot be changed or deleted | `audit-append-only.api-spec.ts` "refuses %s for both database roles", "allows the application role to append an entry", "exposes no %s route"; quickstart A11, A12 (already on `main`: `backend/test/materials/app-role.api-spec.ts` for one statement as `lms_app`, `database/tests/smoke_test.sql` for the three statements as the owner) |
| AC-012-US1-09 | no mark, key or response content | `audit-coverage.api-spec.ts` "retires a question version and archives its question (005)", "publishes results and releases responses and answers (009)", "records a review decision and result correction, a regrade and an exception (010)", "all written rows use known actions and contain no forbidden key at any depth" (T015, T016 b, T020) |
| AC-012-US1-10 | an entry is found under the area of its change | `audit-log.api-spec.ts` "filters by entity and action independently and combines them with AND" (T006); `AuditLogPage.test.tsx` "sends the Results actions as repeated action parameters and clears them with All", "assigns every action to its specified area" (T040); quickstart D11 |
| AC-012-US2-01 | one entry per listed change | `audit-coverage.api-spec.ts` all successful-change cases, including "retires a question version and archives its question (005)", and "all written rows use known actions and contain no forbidden key at any depth" (T014, T015, T019, T020, T043) |
| AC-012-US2-02 | refused change leaves no entry | `audit-coverage.api-spec.ts` "accounts, password reset and role changes (002)" (T016 a) |
| AC-012-US2-03 | no change without its entry | `audit-rollback.spec.ts` "rolls back an account status change when its audit insert fails" (T017) |
| AC-012-US2-04 | nothing forbidden in an entry | `audit-coverage.api-spec.ts` "all written rows use known actions and contain no forbidden key at any depth" and successful-change cases; quickstart B3 |
| AC-012-US3-01 | backup created and listed | `backup-runner.spec.ts` "passes connection details to pg_dump in the environment", "keeps the Compose role and password if the URL omits them", "archives files with an argument list that excludes temporary uploads", "accepts only file-changed warnings from a concurrent upload"; `backup.service.spec.ts` "writes the DB first, publishes the manifest and records the backup once", "keeps staging private and publishes owner-only backup files"; `backup.api-spec.ts` "creates and lists a backup and keeps the list on failure", "offers only list and create"; `BackupPage.test.tsx` "keeps the button disabled while the backup runs and formats file sizes"; `backup.spec.ts`; quickstart C3–C6 |
| AC-012-US3-02 | audit entry of the backup | `backup.service.spec.ts` "writes the DB first, publishes the manifest and records the backup once"; `backup.api-spec.ts` "creates and lists a backup and keeps the list on failure"; `backup.spec.ts`; quickstart C7 |
| AC-012-US3-03 | failed backup | `backup-runner.spec.ts` "propagates other tar failures (code %s, stderr %j)"; `backup.service.spec.ts` "cleans up after %s fails and allows a retry", "cleans up an archive if its audit row cannot be written", "fails if the backup root is missing and permits a retry after it is mounted"; `backup.api-spec.ts` "creates and lists a backup and keeps the list on failure"; `BackupPage.test.tsx` "shows the 500 response while keeping the existing list" (T041); quickstart C8 |
| AC-012-US3-04 | second backup refused | `backup.service.spec.ts` "refuses a concurrent request while writing the first backup"; `BackupPage.test.tsx` "keeps the button disabled while the backup runs and formats file sizes", "shows the 409 response while keeping the existing list" (T041); `backup.spec.ts` |
| AC-012-US3-05 | non-Admin refused | `backup.api-spec.ts` "refuses %s", "requires a session and the CSRF token for backup creation", "grants a dual-role user access until their admin role is revoked"; `backup.spec.ts` |
| AC-012-US3-06 | all backups listed, also after a restore | `backup.service.spec.ts` "writes the DB first, publishes the manifest and records the backup once"; `backup.api-spec.ts` "creates and lists a backup and keeps the list on failure"; `BackupPage.test.tsx` "copies the command for the selected listed backup"; quickstart D9 |
| AC-012-US4-01 | restore brings back the state of the backup | quickstart D5–D7 (T035) |
| AC-012-US4-02 | not confirmed | quickstart D3 (T035) |
| AC-012-US4-03 | unreadable backup | quickstart D4 (T035) |
| AC-012-US4-04 | safety copy | quickstart D10 (T035) |
| AC-012-US4-05 | second machine | quickstart E (T036) |
| AC-012-US4-06 | audit entry of the restore | quickstart D8 (T035) |

## Notes

- The [Sprint 3 audit and backup test report](../../docs/testing/test-report-sprint-3-audit-backup.md) records the browser, backup and restore runs.

- A task that touches a file of another module (T018 to T020) changes one statement there and nothing else (Constitution V).
- The restore has no automated test on purpose; T035 and T036 are its tests and are part of "done" for US-7.6.
- Never run `scripts/restore.sh` against a database whose data matters without the backup folder being copied off the machine first.

## Changes after the decisions of 14 Nov 2026

- The five answers for this feature (`Questions_Human.md` D20 to D23, E11) equal what the plan assumed: no task is changed or removed because of them.
- T040 and T041 are new: client unit tests with Vitest and React Testing Library, one per story that has a page (decision E8 for all features). They stand in the test sections of Phases 3 and 5; T011, T028 and T039 name them in their checks.
- T015 and T019 include the withdrawal from approval decided for feature 006 (ten cases instead of nine in T019). Its action name, `assessment.withdraw_from_approval`, comes from the plan of feature 006 (D12).
- No case is added for the attempts that are cancelled with their assessment, for archiving a question, for deadline reminders, for announcements or for changes of a class's status (plan.md D3).

## Changes of 1 Dec 2026 (Sprints 1 and 2 as built)

Reason and design: plan.md, "Changes of 1 Dec 2026". No acceptance criterion is added or changed; the table "Acceptance scenarios and their tests" keeps its rows.

- Corrected in place: the "Depends on" line and the "Format" bullets (start condition, factories, journeys, coding assistant); T001 (`global-setup.ts`, `backups/.gitkeep`); T002 (`environment` list, the user `node` on a Linux host, `e2e.yml`); T003 (`admin.module.ts` as it is); T004 (form of the factory); T005 (thirteen kinds, `NavLink`s and breadcrumb texts); T006 and T007 (seed accounts, the connection as `lms_app`); T011 and T028 (`router.tsx`); T013 and T030 (`reloadSeed()`, the helpers of `e2e/helpers/`, the command of the journeys); T014 to T020 (the writers of 002 to 007 are on `main`; whole key names; network address; factory names); T017 (`UsersService` of module `auth`); T022 (base image and package); T023 (variables of the api container); T025 (`createTestApp`); T026 (connection, `tmp/`); T027 (`ApiError`); T032 and T033 (Git Bash, safety copy folder, open connections, no second mount); T034 (the sentence "from the db container", section 5.2); T039 (commands that exist).
- New: T042 (design of the two screens, plan task 3.4; in Phase 2, before T005) and T043 (network address in the seven audit rows of module `classes`; in Phase 4, before T018). In "Suggested split": T042 UI/UX designer, T043 backend developer.
- The installation guide (plan task 3.12) takes its backup and restore steps from quickstart.md parts C to E and from prerequisite 3 (the folder `backups/`).


## Changes of 5 Dec 2026 (answers to section G of `Questions_Human.md`)

Reason and design: plan.md, "Decisions of 5 Dec 2026". No task id changed and no task was removed or ticked. Every task is still half a day or less; the file has no other estimate.

- G18 (filter "Kind of change" = the seven areas of the list of the spec): changed T005 (`AUDIT_AREAS`, `ENTITY_TYPE_LABELS` instead of `AUDIT_KINDS`), T006 (`action` as a list, the case of AC-012-US1-10, the 400 cases of `action`; no `entityType` filter), T008 (list of actions), T009 (`audit-actions.ts` with `AUDIT_ACTIONS`; the DTO), T011 (the select of the seven areas), T013 and T030 (the area names), T016 (new case c: every action is known), T029 (area "Operations"), T040 (areas sent as actions), T042 (the select in the design). AC-012-US1-04 was reworded and AC-012-US1-10 is new; the table "Acceptance scenarios and their tests" has its row.
- G19 (retirement of a question version is audited): T015 has one more case, `question_version.retire`, as `it.todo` until story 4 of feature 005 is merged, then a real case (about half an hour). The row AC-012-US2-01 names it.
- G1, G3, G36, G37 (kept as written): marked as decided in "Format" (start condition), under "Suggested split", in T014 and in T022. T022 is done on the first day of plan task 3.9.
