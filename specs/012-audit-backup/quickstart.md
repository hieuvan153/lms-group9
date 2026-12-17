# Quickstart: check Audit log and backup by hand

Accounts are those of the seed (`database/seed/seed-data.json`): `admin@lms.test` (A1), `l1@lms.test` (L1), `s1@lms.test` (S1), all with the password `SEED_PASSWORD` of `.env`. The site is `https://localhost`. Commands are run from the repository root, in Git Bash on Windows. The `psql` commands name the database owner and the database as `.env.example` does (`-U lms -d lms`); use the values of `POSTGRES_USER` and `POSTGRES_DB` of your `.env` if they differ. Inside the `db` container `psql` asks for no password.

## Prerequisites

1. The system is running (`docker compose up -d --build`), with `OIDC_STUB=true` and `ALLOW_TEST_ACCOUNTS=true` in `.env`. Parts A and B need nothing else.
2. Reset and reload the seed (quickstart of feature 001, part B step 7: `docker compose run --rm db-setup node dist/scripts/db-setup.js --reset --yes`, then `docker compose run --rm api npm run db:seed`). The reset empties the audit log; the seed writes no audit entry.
3. The folder `backups/` exists at the repository root (it is in the repository with the file `.gitkeep`). On a Linux host the API, which runs as the user `node` (uid 1000), must be able to write to it: if your own uid is not 1000, run `chmod o+w backups` once.
   On a filesystem with POSIX permissions, completed folders use mode `0700` and their files `0600`. When copying a backup for part E, preserve private permissions and ensure both the restore operator and uid 1000 can read it (for example by running with the matching uid on Linux).
4. For the result check of part D step 6 and of part E: the seed holds no result, so make one before the backup of part C. As S1 take "Week 3 quiz" and submit it (quickstart of feature 007); as L1 publish its results (quickstart of feature 009). Without feature 009, skip that check.

## A. Read the audit log (story 1)

Sign in as `admin@lms.test`.

| # | Step | Expected result |
|---|---|---|
| 1 | Menu "Audit log" on a freshly seeded system | "No entries yet." |
| 2 | "Accounts" → "Create account": e-mail `t1@lms.test`, name "Test One", role Student, code `20269001`. Then "Suspend" this account | Both succeed |
| 3 | Open class `SE101-A` → "Roster" → "Change status" of Student Two to Suspended with reason "Quickstart" | Saved |
| 4 | Menu "Audit log" | Three entries, newest first: `enrollment.status_change`, `account.suspend`, `account.create`; each with the time, "Admin One (admin@lms.test)", the action and the kind |
| 5 | "Details" of `enrollment.status_change` | Old values `{ "status": "active" }`, new values `{ "status": "suspended" }`, reason "Quickstart", an identifier and a network address (the address is there after T043) |
| 6 | "Kind of change": Enrollment and teaching (the list offers the seven areas Accounts and roles, Enrollment and teaching, Publication of materials, Question banks, Assessments, Results, Operations) | Only the enrollment entry |
| 7 | "Kind of change": All; "Actor": `admin@` | All three entries. "Actor": `nobody` → "No entries match." |
| 8 | "From" and "To": yesterday | "No entries match." "From" and "To": today → the three entries |
| 9 | "Details" of `account.create` | New values with `email`, `full_name`, `roles` and `sign_in`; no password and no hash |
| 10 | Second browser as `l1@lms.test`: open `https://localhost/admin/audit-log` | "Not allowed". In the browser tools, `GET /api/audit-logs` answers 403 `not_allowed` |
| 11 | `docker compose exec db psql -U lms_app -d lms -c "delete from audit_logs"` (`lms_app` is the value of `APP_DB_USER`) | "permission denied for table audit_logs" |
| 12 | `docker compose exec db psql -U lms -d lms -c "update audit_logs set action = 'x'"` (the owner) | Error naming `audit_logs_append_only` |
| 13 | Put Student Two back to Active with reason "Quickstart end" | Saved; a fourth entry appears |
| 14 | "Kind of change": Accounts and roles. Then, in the browser tools, `GET /api/audit-logs?action=account.create&action=account.suspend` and `GET /api/audit-logs?action=nothing.here` | The two account entries, not the enrollment entries. The first request answers the same two entries; the second answers 400 `validation_failed` |

## B. Coverage of the audited changes (story 2)

| # | Step | Expected result |
|---|---|---|
| 1 | In `backend/`: `npm run test:api -- audit-coverage` | Every case of the features that are merged passes; no case is skipped silently (cases of features not yet merged are marked `todo` with the feature number) |
| 2 | `npm run test:api -- audit-append-only` | Passes |
| 3 | After parts A and C, look for a forbidden key name (a whole name between quotation marks, so that `must_change_password` of `account.reset_password` does not count): `docker compose exec db psql -U lms -d lms -c "select count(*) from audit_logs where concat(old_data::text, new_data::text) ~ '\"(password\|password_hash\|temporaryPassword\|is_correct\|answer_text\|text_answer\|selected_option_id\|awarded_mark\|total_marks\|prompt\|feedback)\":'"` | 0 |

## C. Back up (story 3)

Sign in as `admin@lms.test`.

| # | Step | Expected result |
|---|---|---|
| 1 | `docker compose exec api pg_dump --version` | "pg_dump (PostgreSQL) 18.x" |
| 2 | Menu "Backups" | The table of the backups made so far (empty on a new installation) and the "Restore" panel with the text of the procedure |
| 3 | "Start backup" | The button shows "Backup running…"; after some seconds a line appears: a name like `20261214-093000`, the time, "Admin One", two sizes greater than 0 |
| 4 | On the server machine: `ls backups/<name>` | `database.dump`, `files.tar.gz`, `manifest.json` |
| 5 | `docker compose exec -T db pg_restore --list < backups/<name>/database.dump \| head` | A table of contents that names tables such as `users` and `audit_logs` |
| 6 | `tar -tzf backups/<name>/files.tar.gz \| head` | The stored material files (`./materials/<material id>/…`); nothing under `./tmp` |
| 7 | Menu "Audit log", "Kind of change": Operations | An entry `backup.create` by Admin One with the name and the two sizes |
| 8 | Make the folder unwritable (`chmod a-w backups` on Linux or macOS; on Windows rename `backups` to `backups-x` and restart the api container), then "Start backup" | "The backup failed. Earlier backups are unchanged." The list is unchanged; no `.partial` folder remains. Undo the change |
| 9 | Second browser as `l1@lms.test`: `https://localhost/admin/backups` | "Not allowed" |

Write down the name of the backup of step 3: part D restores it.

## D. Restore (story 4)

| # | Step | Expected result |
|---|---|---|
| 1 | As A1 create the account `after@lms.test` (Student, code `20269002`). As L1 publish material "Week 2 slides" to class A (quickstart of feature 004) | Both exist: these are the "changes after the backup" |
| 2 | On the server machine, in the repository root: `./scripts/restore.sh no-such-backup` | "Backup no-such-backup not found." Nothing changes |
| 3 | `./scripts/restore.sh <name>`; at the question type `no` | "Cancelled. Nothing was changed." The site still shows `after@lms.test` |
| 4 | Copy `backups/<name>` to `backups/broken` and cut the dump: `head -c 1000 backups/<name>/database.dump > backups/broken/database.dump`; run `./scripts/restore.sh broken` | "The backup cannot be read. Nothing was changed." The site still works. Remove `backups/broken` |
| 4a | On a Linux host, make `files.tar.gz` in a separate copy inaccessible to the API container's uid 1000, then run the restore command for that copy. Restore permissions before deleting the test copy. | "The backup cannot be read. Nothing was changed." The database has not been replaced and the site still works. |
| 5 | Close every other connection to the database that you opened yourself (a database tool, an API started with `npm run start:dev`). `./scripts/restore.sh <name>`; type the backup name | The script prints its steps: stop, safety copy `backups/pre-restore-…`, restore, files, start; ends with "Restored <name>. Check: sign in, open a material, open a published result." |
| 6 | Sign in as `s1@lms.test`; open class `SE101-A` → "Materials" → "Week 1 slides"; open the result of "Week 3 quiz" (prerequisite 4; the page of feature 009) | Sign-in works; the PDF opens; the published result of backup time is shown |
| 7 | As A1 open "Accounts" and search `after@` | No such account. As S1, "Week 2 slides" is not in the materials |
| 8 | As A1 open "Audit log" | First entry: `backup.restore`, actor "System", new values `{ "name": "<name>" }`. The entries of step 1 are gone |
| 9 | Menu "Backups" | The backup `<name>` is still listed |
| 10 | `ls backups` | The folder `pre-restore-<time>` with `database.dump` exists |
| 11 | Only with feature 009 (prerequisite 4). As A1 open "Audit log", "Kind of change": Results; then "Kind of change": Assessments | Under "Results" the entry `result.publish` of prerequisite 4, although its kind is Assessment; under "Assessments" that entry is not listed (AC-012-US1-10) |

## E. Restore test on a second machine (NFR10, once before the demo)

| # | Step | Expected result |
|---|---|---|
| 1 | On the second laptop: clone the repository at the same commit, create `.env` as in the installation guide with the same `POSTGRES_USER`, `POSTGRES_DB` and `APP_DB_USER` as on the first machine (the passwords may differ) and with `ALLOW_TEST_ACCOUNTS=true`, then `docker compose up -d --build`. Do not load the seed | The empty system starts; `docker compose logs db-setup` ends with "role lms_app ready" |
| 2 | Copy the folder `backups/<name>` from the first machine into `backups/` of the second (USB stick or shared drive: the copy "off the server machine" is made by hand) | `ls backups/<name>` shows the three files |
| 3 | `./scripts/restore.sh <name>`, confirm | Ends with "Restored <name>." |
| 4 | Sign in as `s1@lms.test` with the seed password of the first machine (the accounts come from the backup); open a material; open a published result | All three work |
| 5 | Record date, backup name, duration and result in the sprint test report | SC-006: under 15 minutes |
