# Quickstart: check the project skeleton by hand

For a developer or the tester. Commands are run from the repository root in Git Bash unless a folder is named. Contract: [contracts/api.md](contracts/api.md); seed rows: [data-model.md](data-model.md).

## Prerequisites

- Docker Desktop (or Docker Engine with the compose plugin) is running.
- For steps 6 to 9 only: Node.js of the version in `.nvmrc`.

## A. Clean clone to running system (story 1)

For the backend alone, configure `.env` as in step 2, then run `docker compose up -d --build api` (Compose starts `db` and `db-setup` first). Check that `docker compose ps -a` shows `db` and `api` healthy and `db-setup` exited with code 0.

The full-stack steps below start all four services. `docker-compose.yml` has no profile: the service `proxy` (with `frontend/Dockerfile` and `frontend/Caddyfile` from T025) starts with the others.

| # | Step | Expected result |
|---|---|---|
| 1 | `git clone <repository-url> lms && cd lms` | The folders `backend/`, `frontend/`, `e2e/`, `database/` exist |
| 2 | `cp .env.example .env`, then set `POSTGRES_PASSWORD`, `APP_DB_PASSWORD`, `SEED_PASSWORD`, `SEED_TEMP_PASSWORD` (10 characters or more each) and put the same database password into `DATABASE_URL` and `TEST_DATABASE_URL` | `.env` exists and `git status` does not list it |
| 3 | `docker compose up -d --build` | Four services are created. `docker compose ps -a` shows `db` healthy, `db-setup` exited with code 0, `api` healthy, `proxy` running |
| 4 | `docker compose logs db-setup` | Three lines "applied 01_schema.sql", "applied 02_business_rules.sql", "applied 03_views.sql", then "role lms_app ready" |
| 5 | Open `https://localhost` in the browser (accept the local certificate once) | The start page shows "API: ok, database: ok" |
| 6 | `curl -k https://localhost/api/health` | `{"success":true,"data":{"status":"ok","database":"up"},"error":null}` |
| 7 | `docker compose stop db`, then repeat step 6 | Status 503 and `"code":"database_unavailable"`; no stack trace in the body. Then `docker compose start db` |
| 8 | `docker compose down`, then `docker compose up -d` | `db-setup` logs "schema already applied"; data is kept |
| 9 | Remove `POSTGRES_PASSWORD` from `.env`, run `docker compose up -d` | The command stops with "set POSTGRES_PASSWORD in .env". Put the value back |

SC-001: steps 1 to 5 take 15 minutes or less for a member who has not run the project before (time it once on a second laptop).

## B. Seed data (story 4)

To seed a local development database directly, run `npm run build` once in `backend/` before `npm run db:seed`. The Docker image builds the script during image creation.

| # | Step | Expected result |
|---|---|---|
| 1 | `docker compose run --rm api npm run db:seed` | Ends with "seed loaded: 8 accounts, 2 classes, 3 materials" |
| 2 | `docker compose exec db psql -U lms -d lms -c "select email, must_change_password from users order by email"` | 8 rows; only `admin2@lms.test` has `t` |
| 3 | `... -c "select class_code, status from classes order by class_code"` | `SE101-A active`, `SE101-B draft` |
| 4 | `... -c "select m.title, v.version_no, p.status from materials m join material_versions v on v.material_id = m.id left join material_publications p on p.material_version_id = v.id order by 1, 2"` | 4 rows; only "Week 1 slides" version 1 has `published` |
| 5 | `docker compose exec api ls -R /data/files/materials` | Four PDF files |
| 6 | Run step 1 again | Stops with "the database already holds accounts: reset first"; nothing changes |
| 7 | Reset and reload: `docker compose run --rm db-setup node dist/scripts/db-setup.js --reset --yes`, then step 1 | Step 2 to 4 give the same result as before |
| 8 | `docker compose exec db psql -U lms_app -d lms -c "update audit_logs set action = 'x'"` | "permission denied for table audit_logs" |

## C. Development mode and typed database access (stories 1 and 2)

| # | Step | Expected result |
|---|---|---|
| 1 | `docker compose up -d db db-setup`; in `backend/`: `npm ci`, `npm run start:dev` | "Nest application successfully started"; `curl http://localhost:3000/api/health` answers ok |
| 2 | In `frontend/`: `npm ci`, `npm run dev`; open the printed address | The start page shows "API: ok, database: ok"; editing the text in `src/app/HomePage.tsx` updates the page without a reload |
| 3 | In `backend/`: `npm run db:check` | Exit code 0: `prisma/schema.prisma` equals a fresh introspection |
| 4 | Open `backend/prisma/schema.prisma` and search for `model material_publication_versions` and `enum enrollment_status` | Both exist |
| 5 | In `backend/`: `npm test` | All unit tests pass; the coverage table is printed and the threshold is met |
| 6 | In `backend/`: `npm run test:api` | All API tests pass, among them the five rule kinds of `test/prisma/db-error.api-spec.ts` |
| 7 | Set `TEST_DATABASE_URL` to the development database (`…/lms`) and run `npm test` | Stops before any test with "refusing to reset a database whose name does not end in _test". Put the value back |
| 8 | In `frontend/`: `npm test` | The client unit tests pass (`http.test.ts`, `HomePage.test.tsx`); no API or database is needed |

## D. Answer and error shape (story 3)

With the system of part A running:

| # | Step | Expected result |
|---|---|---|
| 1 | `curl -k -i https://localhost/api/nothing-here` | 404, body `"success":false`, `"data":null`, `"code":"not_found"`; header `X-Request-Id` present |
| 2 | `curl -k -i -H "X-Request-Id: demo-1" https://localhost/api/health` | Response header `X-Request-Id: demo-1` |
| 3 | `docker compose logs api --tail 5` | One line per request with method, path, status, duration and the request id `demo-1` |

The 400, 409 and 500 cases have no public endpoint in this feature; they are shown by `npm run test:api` (part C, step 6).

## E. Browser journey (story 5, example of the system level)

| # | Step | Expected result |
|---|---|---|
| 1 | In `e2e/`: `npm ci`, `npx playwright install chromium firefox` | Browsers installed |
| 2 | `npm test` with the system of part A running | `smoke.spec.ts` passes in both browsers |

## F. Pull-request checks (story 5)

| # | Step | Expected result |
|---|---|---|
| 1 | Open a draft pull request that changes a comment in `backend/src/health/health.controller.ts` | Workflow `backend` runs and is green; workflow `frontend` does not run |
| 2 | Push a commit that makes one unit test fail | `backend` is red at the step "unit tests" |
| 3 | Revert; push a commit that adds a column by hand to a model in `backend/prisma/schema.prisma` | `backend` is red at the step "schema in sync" |
| 4 | Revert; push a commit with a badly formatted file in `frontend/src` | `frontend` is red at the step "format check" |
| 5 | Revert; push a commit that changes the expected text in `frontend/src/app/HomePage.test.tsx` | `frontend` is red at the step "unit tests" |
| 6 | Close the pull request without merging | – |
