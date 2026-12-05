# Research: Audit log and backup

Only decisions that had a real alternative.

## 1. Who writes the audit rows

- **Decision**: each service writes the row of its own change with `tx.audit_logs.create` inside its transaction, as features 002 to 007 already do on `main` (each module has a small function of its own for it: `auditUser`, `auditAssessment`, `audit`; plan.md D3). This feature adds no writer class; it adds the reader and one coverage test over all changes.
- **Rationale**: Architecture 6.2 says "written by the service that makes the change, in the same transaction". A shared writer would have to live in a module that all others may import; `admin` is not one (Architecture 3.3), and the call is a single statement. That every module writes the table `audit_logs` was accepted on 14 Nov 2026 and is recorded as an exception in Architecture 3.3.
- **Alternatives considered**: a database trigger per table that writes the row: it cannot know the acting user, the reason or the network address, and it would log the system's own writes as changes; an `AuditService` in `admin`: forbidden dependency for `classes`, `materials`, `assessments`, `attempts`, `results`; an interceptor that logs every state-changing request: it runs outside the transaction, so a change could commit without its row, and it cannot give old values.

## 2. Where the backup runs

- **Decision**: the API runs `pg_dump` and `tar` as child processes when the Admin presses "Start backup"; the PostgreSQL 18 client programs are added to the api image (`node:24.22.3-bookworm-slim`, Debian 12: the client of the distribution is version 15, so the package comes from the repository of the PostgreSQL project); the result goes to a host folder mounted at `/backups`. Architecture 6.1 still says "from the db container"; T034 corrects that sentence. Confirmed by the Tech Lead on 5 Dec 2026 (G36; plan.md open question 11), with its cost: a larger image and a build that needs `apt.postgresql.org` on the network, also in CI.
- **Rationale**: UC-24 and Architecture 6.1 ("the Admin screen of F7.6 … runs the procedure above") want the backup started from the page. The API already has the two things to copy: the database connection and the files volume. A custom-format dump is what the architecture names, and `pg_restore` can list it without restoring (used for the readability check).
- **Alternatives considered**: a host script only (`docker compose exec db pg_dump`): simplest, and it needs no change of the image, but the Admin page could not start it (UC-24); it is the fallback if the client cannot be installed in the image; giving the api container the Docker socket to run the dump inside the `db` container: far too much power for the API; copying tables with SQL from the API: would lose triggers, constraints and views, so it is not a backup of "the database"; a separate backup container on a timer: no source asks for scheduled backups.

## 3. Where the restore runs

- **Decision**: a shell script on the server machine (`scripts/restore.sh`), not an endpoint.
- **Rationale**: Architecture 6.1 stops the api container first and restores "into an empty database". The API cannot drop the database it is connected to, nor stop itself and come back. The script is the four steps of the architecture plus the two checks of UC-25 (confirmation, readable backup).
- **Alternatives considered**: an endpoint that runs `pg_restore --clean` while the API is up: other sessions keep writing during the restore and the API's own connections block the drop; a second small service that the page calls to stop the API, restore and start it: a new component for an operation done a few times a year (Constitution III). The Product Owner confirmed the script on 14 Nov 2026.

## 4. Which account makes the dump

- **Decision**: the API's account `lms_app`.
- **Rationale**: it already has SELECT on every table, which is what a dump needs; the owner's password stays out of the api container. In Compose the service `api` already holds this account in `PGUSER` and `PGPASSWORD`, which `pg_dump` reads by itself. The restore runs as the owner inside the `db` container, where that account already exists.
- **Alternatives considered**: a second connection setting with the owner's credentials in the API: more secret material in the container that faces the network. If the verification task shows a missing right, the fix is a GRANT (plan, open question 3).

## 5. Where the list of backups comes from

- **Decision**: from the folder (`manifest.json` per backup), not from `audit_logs`.
- **Rationale**: after a restore the database is older than some backups; the folder is the only place that still knows them. The manifest also gives "started by" without a database lookup.
- **Alternatives considered**: a table of backups: no such table exists and the schema is finished; listing from `audit_logs` rows `backup.create`: loses backups made after the restored one.

## 6. Testing the backup without `pg_dump`

- **Decision**: `BackupRunner` is its own small class; unit and API tests replace it by a fake that writes two small files or throws. The real programs are exercised by the manual restore test, which NFR10 requires anyway.
- **Rationale**: the Jest runs of CI and of developer machines have no PostgreSQL 18 client; a test that silently skips is worth nothing. The journey `backup.spec.ts` runs against the Compose stack, also in CI (`e2e.yml`), and so calls the real `pg_dump` of the api image.
- **Alternatives considered**: installing the client in the Jest job of CI: possible, but the dump would still have to be restored somewhere to prove anything, which is the manual test.

## 7. Where the backup folder lives

- **Decision** (1 Dec 2026): a host folder `./backups` at the repository root, mounted at `/backups` in the service `api`; the folder is in the repository (`backups/.gitkeep`) and its content is ignored by git.
- **Rationale**: Architecture 6.1 stores backups "outside the Docker volumes", and the operator copies a backup to another machine by hand, which is a plain folder copy. Compose has only the named volumes `db-data` and `material-files`.
- **Alternatives considered**: a third named volume with the owner set in the image, as `/data/files` has: it works on every host without a permission step, but it is a Docker volume, and copying a backup out of it needs a `docker` command; letting Docker create the host folder at the first start: on a Linux host the folder then belongs to `root` and the API, which runs as `node`, cannot write to it.

## 8. What the filter "Kind of change" offers

- **Decision** (5 Dec 2026, G18): the seven areas of the list of audited changes (spec, story 2). The client holds the action names of each area (`AUDIT_AREAS`); `GET /api/audit-logs` takes a list of action names (`action`, repeated) and refuses a name it does not know (`AUDIT_ACTIONS`).
- **Rationale**: the Product Owner confirmed the list in these seven areas, and an Admin thinks in them, not in table names. An area is a set of actions, so "results published", which is stored as a row about an assessment, is found under "Results". The decision came before any code of this feature, so the change costs only documents.
- **Alternatives considered**: (a) the thirteen kinds of record (`entity_type`), the first plan: one column and an index, but "results published" would be found under "Assessments", not under "Results". (b) The areas kept on the server, with an endpoint that lists them or a filter `area`: one place for the list, but one more endpoint or a mapping inside the API for a choice that only the page needs. (c) No check of the action names: a wrong name would give an empty list without a hint; the check gives 400 and, with case (c) of T016, keeps the server list equal to the actions that are written.
