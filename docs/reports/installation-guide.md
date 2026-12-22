# Installation Guide

Task 3.12, for the system as it is on `main` after Sprint 3. This guide installs the LMS on one machine, loads the demo data, makes a backup and restores it, also on a second machine. It is written for a team member who has not run the project before.

Every command in this guide was run on a clean clone of `main` (Linux, Docker Compose 5.8) on 20 Dec 2026. The commands are written for `bash` (Git Bash on Windows). Run them from the repository folder, the folder that holds `docker-compose.yml`.

Two other documents belong to this one: the [user guide](user-guide.md) (what each role does in the system) and the [README](../../README.md) (what the repository holds).

## 1. What you need

| Need | Detail |
|---|---|
| Docker | Docker Desktop (Windows, macOS) or Docker Engine with the Compose plugin (Linux). The command `docker compose version` must work. |
| Git and bash | To clone the repository and to run `scripts/restore.sh`. On Windows use Git Bash. |
| Free ports | **443** and **80** (the web site) and **5432** (the database, reachable from this machine only). If another program uses one of them, see section 8. |
| Free disk | About 3 GB for the Docker images, and space for the backups (a backup of the demo data is under 1 MB). |
| Internet | The first start downloads the base images of Node, PostgreSQL and Caddy. |
| Browser | Chrome, Edge or Firefox. |

Nothing else is installed on the machine: PostgreSQL, Node and the web server all run in containers.

## 2. Install

### 2.1 Get the code

```bash
git clone <repository-url> lms
cd lms
```

For a second machine (section 7), check out the same commit as the first machine: `git log -1 --oneline` shows it.

### 2.2 Create the settings file

```bash
cp .env.example .env
```

`.env` holds the settings and the passwords. It is ignored by Git: never commit it and never paste its content into a chat or a document.

Open `.env` in an editor and change the values in this table. A random value is made with `openssl rand -hex 16` (use `openssl rand -hex 32` for the session secret).

| Setting | What to do |
|---|---|
| `POSTGRES_PASSWORD` | **Change.** The password of the database owner. |
| `APP_DB_PASSWORD` | **Change.** The password of the database role that the API uses. |
| `SESSION_SECRET` | **Change.** At least 32 random characters; it signs the session cookie. The API refuses to start in production with the example value. |
| `SEED_PASSWORD` | **Change** if you load the demo data (section 2.6). At least 10 characters. All demo accounts except the second Admin sign in with it. |
| `SEED_TEMP_PASSWORD` | **Change** if you load the demo data. At least 10 characters and different from `SEED_PASSWORD`. It is the temporary password of the second Admin. |
| `OIDC_STUB` | `false` (the default) for the demo and for real use. `true` only for tests: the button "Sign in with Microsoft" then leads to a stub page that asks for an e-mail and **no password**, so everyone who can open the site can sign in as any account, also as the Admin. Never use it on a machine that others can reach. The API refuses `true` when `NODE_ENV=production`. |
| `ALLOW_TEST_ACCOUNTS` | `true` lets an Admin create or reset a local password for a Student or Lecturer account. The demo accounts already have a password and sign in whatever this setting is. Keep `false` on a real installation. |
| `POSTGRES_PORT` | `5432` by default. Change it if another PostgreSQL already uses that port on the machine (section 8). |

Keep these as they are:

| Setting | Why |
|---|---|
| `POSTGRES_USER`, `POSTGRES_DB`, `APP_DB_USER` | `lms`, `lms`, `lms_app`. A restore needs the same three values on both machines (the passwords may differ). |
| `SITE_ADDRESS` | `localhost`. The site is `https://localhost`. |
| `BACKUP_DIR` | Not used by Docker: Compose always puts the backups in the folder `backups/` of the repository. |
| `DATABASE_URL`, `TEST_DATABASE_URL`, `DATABASE_DIR`, `SEED_DIR`, `FILES_DIR` | Used only when the API runs outside Docker, for development. |
| `NODE_ENV` | `development` (the value of `.env.example`) for the demo. `production` is for a real installation: it also needs `OIDC_STUB=false` and the Microsoft settings (section 2.8). |
| The other values (`SESSION_TTL_HOURS`, `LOGIN_MAX_FAILURES`, `LOGIN_LOCK_MINUTES`, upload limits, job intervals) | Safe defaults. A session ends after 24 hours without a request; 5 wrong passwords for one e-mail lock its local sign-in for 15 minutes. |

If a required password is empty, the next command stops with a message such as `set POSTGRES_PASSWORD in .env`. Fill the value and run it again.

### 2.3 Start the system

```bash
docker compose up -d --build
```

This builds the API and the web client and starts four services. It took 15 seconds on a machine that already had the images, and about one minute on the first build. Then check:

```bash
docker compose ps -a
docker compose logs db-setup
```

Expected:

| Service | State |
|---|---|
| `db` | Up, healthy |
| `db-setup` | Exited (0): it ran once and finished |
| `api` | Up, healthy |
| `proxy` | Up (ports 80 and 443) |

`docker compose logs db-setup` ends with these four lines:

```
applied 01_schema.sql
applied 02_business_rules.sql
applied 03_views.sql
role lms_app ready
```

The backup needs no step beyond this start. Only the folder `backups/` must be writable by the application (section 5.1).

### 2.4 Health check

```bash
curl -k https://localhost/api/health
```

Expected answer: `{"success":true,"data":{"status":"ok","database":"up"},"error":null}`. The option `-k` is needed because of the local certificate (section 2.7). `http://localhost` forwards to `https://localhost`.

### 2.5 The database is empty

A new system has no account. Before section 2.6, signing in answers "Sign-in failed. Check your details or contact your administrator." In this version the seed (next section) is the only documented way to get the first Admin account.

### 2.6 Load the demo data (seed)

```bash
docker compose run --rm api npm run db:seed
```

Expected last line: `seed loaded: 8 accounts, 2 classes, 3 materials`. (The lines "../.env not found. Continuing without it." and "npm notice" before and after it are harmless.) The seed also adds a question bank, four assessments, two submitted attempts and the announcement "Welcome to SE101-A" with unread notifications for the two enrolled students.

For the final demo (task 4.1), load a fresh seed close to the rehearsal or presentation so the assessment dates are relative to that day. Sign in as `l1@lms.test`, open `SE101-A` → "Results" → "Week 2 test", and publish its results. As `s1@lms.test`, check "My results" (7 / 10), "My progress", the published material "Week 1 slides", and "Notifications". As Admin, open "Audit log" and make a backup using section 5. These steps prepare the published result needed for the second-machine restore in section 7.

The command refuses to run twice: it stops with "The database already holds accounts: reset first." To start again from the demo data:

```bash
docker compose run --rm db-setup node dist/scripts/db-setup.js --reset --yes
docker compose run --rm api npm run db:seed
```

The reset empties the whole database, including the audit log. It does not touch the folder `backups/`. Do not load the seed on a system with real data: the accounts of the seed have a known password.

### 2.7 Open the site and accept the certificate

Open `https://localhost`. The system makes its own certificate (Caddy local certificate authority), so the browser shows a warning once. In Chrome, Edge or Firefox choose "Advanced" and continue to `localhost`. The sign-in page then appears.

To remove the warning, export the certificate and add it to the trusted certificates of your system or browser:

```bash
docker compose cp proxy:/data/caddy/pki/authorities/local/root.crt ./caddy-local-root.crt
```

The file is the root of "Caddy Local Authority", valid until 2036. `curl --cacert caddy-local-root.crt https://localhost/api/health` then works without `-k`. Do not commit the file.

### 2.8 Microsoft sign-in (real use)

For real users the system signs Students and Lecturers in with the Microsoft account of the university. This needs an application registered by the university with the redirect address `https://<site address>/api/auth/callback`. Then set `MICROSOFT_TENANT_ID`, `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, `MICROSOFT_REDIRECT_URI`, `UNIVERSITY_EMAIL_DOMAIN`, `OIDC_STUB=false` and `NODE_ENV=production`, and run `docker compose up -d`. The steps are in the [quickstart of feature 002, part E](../../specs/002-sign-in-access-control/quickstart.md). This guide did not run them: no application was registered during the tests.

With `OIDC_STUB=false` and no Microsoft settings, the sign-in page shows "Microsoft sign-in is not available." The Admin sign-in with a local password still works.

## 3. First sign-in

On the sign-in page the main button is "Sign in with Microsoft". Below it the form "Admin sign-in" takes an e-mail and a password. It signs in any account that has a local password, so the demo accounts use this form.

Accounts of the seed (password `SEED_PASSWORD` of `.env`, except `admin2`):

| E-mail | Name | Role |
|---|---|---|
| `admin@lms.test` | Admin One | Admin |
| `admin2@lms.test` | Admin Two | Admin; temporary password `SEED_TEMP_PASSWORD` |
| `l1@lms.test` | Lecturer One | Lecturer, responsible lecturer of class `SE101-A` |
| `l2@lms.test` | Lecturer Two | Lecturer, supporting lecturer of `SE101-A` |
| `l3@lms.test` | Lecturer Three | Lead lecturer of the SE department (approves midterm and final exams); teaches no class |
| `s1@lms.test` | Student One | Student of `SE101-A`, code `20260001` |
| `s2@lms.test` | Student Two | Student of `SE101-A`, code `20260002` |
| `s3@lms.test` | Student Three | Student, not enrolled |

Steps:

1. Open `https://localhost`.
2. In "Admin sign-in" type `admin@lms.test` and `SEED_PASSWORD`, then "Sign in".
3. The Admin home opens with the list of accounts and "Admin One" at the top right.

Signing in as `admin2@lms.test` with `SEED_TEMP_PASSWORD` leads to the page "Set a new password": the temporary password must be replaced by one of at least 10 characters before anything else opens.

To check the same from a terminal (this does not need the browser):

```bash
set -a; . ./.env; set +a
curl -k -X POST https://localhost/api/auth/login -H 'Content-Type: application/json' \
  -d "{\"email\":\"admin@lms.test\",\"password\":\"$SEED_PASSWORD\"}"
```

The answer lists the roles of the account (`"roles":["ADMIN"]`).

## 4. Stop, start and update

| Goal | Command | Data |
|---|---|---|
| Stop, keep everything | `docker compose stop` | Kept |
| Start again | `docker compose up -d` | Kept |
| Remove the containers | `docker compose down` | Kept (the database and the material files are in Docker volumes) |
| **Delete all data** | `docker compose down -v` | **Lost.** The folder `backups/` stays |
| Update to a newer version | `git pull`, then `docker compose up -d --build` | Kept. `db-setup` logs "schema already applied" |
| Show the state | `docker compose ps -a` | – |
| Read a log | `docker compose logs api --tail 20` (also `db`, `db-setup`, `proxy`) | – |
| Look into the database | `docker compose exec db psql -U lms -d lms` | – |

The API logs one line per request: method, path, status, duration, user id and request id.

## 5. Backups

### 5.1 The backup folder

Backups are written to the folder `backups/` in the repository (it exists in a new clone). The API runs as the user `node` (uid 1000) inside its container, so it must be able to write there. On Windows and macOS nothing is to do. On Linux, if your own user id is not 1000, run this once:

```bash
chmod o+w backups
```

If the folder cannot be written, "Start backup" ends with "The backup failed. Earlier backups are unchanged." and no half-finished folder remains. The API log then shows `EACCES: permission denied`.

### 5.2 Make a backup

1. Sign in as an Admin and open "Backups" in the menu.
2. Press "Start backup". The button reads "Backup running…".
3. After a few seconds a line appears: the name (for example `20261220-100454`), the time, who started it, and two sizes (database, files).

The name is the date and time in UTC. The demo data takes under a second.

A backup is a folder `backups/<name>/` with three files:

```bash
ls backups/<name>
```

| File | Content |
|---|---|
| `database.dump` | The whole database (PostgreSQL custom format) |
| `files.tar.gz` | The material files |
| `manifest.json` | Name, time, who started it, sizes |

Check that it can be read: `docker compose exec -T db pg_restore --list < backups/<name>/database.dump | head` shows a table of contents that names `users` and `audit_logs`, and `tar -tzf backups/<name>/files.tar.gz | head` lists the material files. The audit log gets an entry `backup.create`.

### 5.3 Keep a copy off the machine

A backup on the same disk does not protect against a lost laptop. After each backup copy the whole folder `backups/<name>` to a USB stick or a shared drive (`cp -a backups/<name> /path/to/usb/`). A backup holds names, e-mail addresses and marks of real people: keep it private.

## 6. Restore

A restore **replaces all data** of the system with the data of the backup. Work made after the backup is lost. Run it on the server machine, from the repository folder.

### 6.1 Steps

1. Tell the users that the site will be down for about a minute.
2. Close other programs that are connected to the database (a database tool, an API started with `npm run start:dev`). The script closes the connections that remain.
3. Find the name of the backup: the page "Backups", or `ls backups`. A folder that starts with `pre-restore-` is a safety copy, not a backup: the script does not accept it (it has no `files.tar.gz`); see section 6.4.
4. Run the script with the name:

   ```bash
   ./scripts/restore.sh 20261220-100454
   ```

5. The script checks the backup, then asks: `Type the backup name to replace the current data:`. Type the name again and press Enter. Any other answer cancels.
6. The script prints its steps and ends with the line `Restored 20261220-100454. Check: sign in, open a material, open a published result.`
7. Do the check of section 6.3.

What the script does, in this order: checks that the dump and the archive can be read and that the backup is of the same database name; stops `proxy` and `api`; saves the current database in `backups/pre-restore-<time>/database.dump`; closes the remaining connections; restores the database; unpacks the material files; adds the audit entry `backup.restore` (actor "System"); starts the system again. The restore of the demo data took 9 seconds.

### 6.2 What the script answers

| Situation | Message | State of the system |
|---|---|---|
| No name, or a name with other characters than letters, digits and `-` | `Usage: ./scripts/restore.sh <backup name>` | Unchanged |
| The folder or one of its two files is missing | `Backup <name> not found.` | Unchanged |
| You answer "no", or anything but the exact name | `Cancelled. Nothing was changed.` | Unchanged |
| A file is cut or damaged | A line of `pg_restore` or `gzip`, then `The backup cannot be read. Nothing was changed.` | Unchanged |
| The backup was made with another `POSTGRES_DB` | `The backup is for a different database. Nothing was changed.` | Unchanged |
| The safety copy cannot be made | `Could not make the safety copy. Restarting the application.` | Unchanged, system started again |
| A step after the safety copy fails | `Restore stopped. The database safety copy is …` and the command of section 6.4 | Possibly half restored: go back (section 6.4) |

All checks happen before the question, so a damaged backup never replaces good data.

### 6.3 Check after a restore

This is the check the restore test of NFR10 uses. As `s1@lms.test` (or any account of the backup):

1. Sign in.
2. Open class `SE101-A` → "Materials" → "Week 1 slides" → "Open": the PDF opens.
3. Open "My results": a published result is listed (in the test: "Week 2 test", 7 / 10 — if you started from a fresh seed, sign in as `l1@lms.test` and publish the results of "Week 2 test" before making the backup).
4. As an Admin: "Audit log": the first entry is `backup.restore`. "Backups" still lists the backup. Accounts and classes made after the backup are gone.

### 6.4 Go back to the state before the restore

Every restore leaves a safety copy of the database: `backups/pre-restore-<time>/database.dump` (the time is UTC). Use it when you restored the wrong backup or when the script printed "Restore stopped". The safety copy holds the database only; material files unpacked by the restore stay.

```bash
docker compose stop proxy api
docker compose exec -T db sh -c 'PGPASSWORD="$POSTGRES_PASSWORD" pg_restore -U "$POSTGRES_USER" --exit-on-error --clean --if-exists --create -d postgres' < backups/pre-restore-20261220-100533/database.dump
docker compose up -d
```

Replace the folder name by yours. This took 8 seconds in the test; the accounts made after the backup were back. The folders `pre-restore-…` are not listed on the page "Backups". Delete them when they are no longer needed.

## 7. Restore on a second machine

NFR10 asks for this test once before the demo: sign-in, opening a material and viewing a published result must work on a second machine, in under 15 minutes, with this guide only. Use a second laptop.

| # | Step | Expected result |
|---|---|---|
| 1 | On the first machine: if you started from a fresh seed, sign in as `l1@lms.test`, open `SE101-A` → "Results", and press "Publish results" for "Week 2 test" (the seed grades the attempts but does not publish them). Then make a backup (section 5.2) and copy the folder `backups/<name>` to a USB stick (section 5.3). Note the name and the `SEED_PASSWORD` of the first machine | The stick holds the folder with three files |
| 2 | On the second machine: clone the repository at the same commit (section 2.1) | `git log -1 --oneline` shows the same commit as on the first machine |
| 3 | Create `.env` (section 2.2) with the same `POSTGRES_USER`, `POSTGRES_DB` and `APP_DB_USER` as on the first machine. The passwords and the session secret may differ. Set `OIDC_STUB` as on the first machine (`ALLOW_TEST_ACCOUNTS` is not needed for the sign-in check). **Do not load the seed** | `.env` exists |
| 4 | `docker compose up -d --build` | `docker compose ps -a` as in section 2.3; `docker compose logs db-setup` ends with `role lms_app ready` |
| 5 | Copy the folder from the stick into `backups/` of the second machine (`cp -a`) | `ls backups/<name>` shows `database.dump`, `files.tar.gz`, `manifest.json` |
| 6 | `./scripts/restore.sh <name>`, type the name | The last line is `Restored <name>. …` |
| 7 | Sign in as `s1@lms.test` with the `SEED_PASSWORD` of the **first** machine (the accounts come from the backup); open a material; open a published result (section 6.3) | All three work |
| 8 | Write the date, the backup name, the duration and the result in the test report | NFR10: under 15 minutes |

The test of this guide ran on one host with a new clone, new random passwords and no seed: the whole sequence (clone, start, copy, restore, three checks) took 23 seconds with the Docker images already present. On a laptop that has to download the images, add the download time; reading and typing add a few minutes. The 15 minutes are kept.

Three things that make step 6 or 7 fail:

- The script says "The backup cannot be read. Nothing was changed." on a Linux host whose user id is not 1000: backup folders are private (`0700`/`0600`), and `scripts/restore.sh` checks and unpacks `files.tar.gz` as uid 1000 (`node`) inside the `api` container. Ensure both your user and uid 1000 can read the copied folder and its files before running `scripts/restore.sh`.
- The sign-in is refused: you used the password of the second machine. The accounts and their password hashes come from the backup, so the password of the first machine counts.
- The script says "The backup is for a different database": `POSTGRES_DB` differs between the machines. Set it as on the first machine, remove the volumes with `docker compose down -v`, and start again from step 4.

## 8. Troubleshooting

| Problem | Cause and fix |
|---|---|
| `docker compose up` stops with `required variable … is missing a value: set POSTGRES_PASSWORD in .env` | A required value of `.env` is empty. Fill it (section 2.2) |
| `failed to bind host port 127.0.0.1:5432/tcp: address already in use` | Another PostgreSQL uses port 5432. Set `POSTGRES_PORT=5433` (or another free port) in `.env` and run `docker compose up -d` again. The API does not use this port, so nothing else changes |
| A message about port 443 or 80 already allocated | Another web server or another copy of this system holds the port. Stop it (`docker ps` shows containers; stop a stack of this repository with `docker compose down` in its folder), then run `docker compose up -d` |
| The browser warns that the connection is not private | The certificate is the local one (section 2.7). Continue once or trust the certificate |
| `docker compose ps -a` shows `db-setup` as Exited (1) or the `api` never gets healthy | Read `docker compose logs db-setup` and `docker compose logs api --tail 30`. `docker compose logs db-setup` ending with `password authentication failed for user "lms"` means that `POSTGRES_PASSWORD` in `.env` is not the password the database was created with: the existing volume keeps its password. Put the old value back in `.env`, or delete the volumes with `docker compose down -v` if the data does not matter |
| `docker compose logs api` shows `SESSION_SECRET still has the value of .env.example; set a random secret` | `NODE_ENV=production` with the example secret. Set a random `SESSION_SECRET` |
| `docker compose logs api` shows `OIDC_STUB must not be true when NODE_ENV is production` | Set `OIDC_STUB=false`, or `NODE_ENV=development` for the demo |
| The sign-in page says "Microsoft sign-in is not available." | `OIDC_STUB=false` and no Microsoft settings. Use "Admin sign-in"; the demo accounts work there |
| "Sign-in failed. Check your details or contact your administrator." | Wrong e-mail or password, a suspended account, or no seed loaded (section 2.6). After 5 wrong passwords for one e-mail wait 15 minutes |
| "Start backup" answers "The backup failed. Earlier backups are unchanged." | The folder `backups/` is not writable (section 5.1) |
| `docker compose up -d --build` is slow or fails while downloading | Check the internet connection and run it again; finished layers are kept |
| You want a clean start | `docker compose down -v`, then section 2.3 and 2.6. This deletes the data; the folder `backups/` stays |

When you ask for help, send the output of `docker compose ps -a` and `docker compose logs api --tail 30`. Do not send `.env`.

## 9. Sources

- [Quickstart of feature 001](../../specs/001-project-skeleton/quickstart.md), part A (clean clone to running system) and part B (seed data).
- [Quickstart of feature 012](../../specs/012-audit-backup/quickstart.md), parts C to E (backup, restore, restore on a second machine).
- [Quickstart of feature 002](../../specs/002-sign-in-access-control/quickstart.md) for the sign-in settings.
- `scripts/restore.sh` for the exact messages of section 6.2.
