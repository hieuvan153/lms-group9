---

description: "Task list for feature 001 Project skeleton"
---

# Tasks: Project skeleton

**Input**: Design documents from `/specs/001-project-skeleton/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.md, quickstart.md

**Depends on**: no other feature. Features 002 to 012 depend on this one.

**Tests**: required (Constitution VI). In every story the test tasks come first and must fail before the implementation task that follows them.

**Organization**: by user story of spec.md. Because this is the skeleton, Phase 2 holds what every story needs: settings, database set-up, the Prisma client, and the minimal envelope.

## Format: `- [ ] T000 [P] [US0] Description with file path → verify: how`

- **[P]**: can run in parallel with its neighbours (different files, no dependency on an unfinished task)
- **[US1]…[US5]**: user story of spec.md
- Every task is half a day or less for one person
- The title of every new test starts with the id of the criterion it proves (`specs/README.md`, "Traceability"), for example `it('AC-001-US1-01 …', …)`. The ids of a test file are the rows of the table "Acceptance scenarios and their tests" at the end of this file that name the file; a test that proves several criteria carries each id. A test file that is renamed or merged is corrected in that table in the same pull request

## Suggested split

| Person | Tasks |
|---|---|
| Backend developer (Tech Lead) | T002, T005, T007–T017, T019–T023, T027–T036, T038–T041, T046–T051, T053–T055 |
| Frontend developer | T003, T006, T024–T025, T042–T045, T056, T061–T062 |
| Tester | T004, T018, T026, T037, T052, T057–T060 |

T001 is done by whoever starts first. The backend developer reviews the frontend and tester tasks and the other way round.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: three empty, buildable packages with one code style

- [x] T001 Add `.nvmrc` (Node.js 24) and `.prettierrc.json` (single quotes, trailing commas, width 100) at the repository root → verify: `node -v` matches `.nvmrc`; `npx prettier --check .prettierrc.json` exits 0
- [x] T002 Scaffold `backend/` with the Nest CLI (strict TypeScript, npm), delete the sample controller, service and test, add `backend/.dockerignore` → verify: `npm run build` in `backend/` exits 0 and `dist/` appears
- [ ] T003 [P] Scaffold `frontend/` with Vite (React, TypeScript), add Tailwind CSS, run the shadcn/ui init (`frontend/components.json`, `frontend/src/shared/ui/`), install TanStack Query and React Router, set the `/api` proxy to `http://localhost:3000` in `frontend/vite.config.ts` → verify: `npm run build` in `frontend/` exits 0
- [ ] T004 [P] Create `e2e/package.json` and `e2e/playwright.config.ts` (projects chromium and firefox, `baseURL` from `E2E_BASE_URL` with default `https://localhost`, `ignoreHTTPSErrors: true`, test folder `e2e/tests/`) → verify: `npx playwright test --list` in `e2e/` exits 0
- [x] T005 [P] Configure ESLint in `backend/eslint.config.mjs` and add the scripts `lint`, `format`, `format:check`, `typecheck` to `backend/package.json` → verify: the four commands exit 0
- [ ] T006 [P] Configure ESLint in `frontend/eslint.config.js` (with a rule that forbids imports from `features/*` into another feature folder and from `shared` into `features` or `app`) and add the scripts `lint`, `format`, `format:check`, `typecheck` to `frontend/package.json` → verify: the four commands exit 0; a temporary import between two feature folders makes `npm run lint` fail
- [ ] T061 [P] Add the client unit tests to `frontend/` (decided 14 Nov 2026): development dependencies `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`; the `test` block in `frontend/vite.config.ts` (`environment: 'jsdom'`, `setupFiles: ['src/test/setup.ts']`, `include: ['src/**/*.test.{ts,tsx}']`); `frontend/src/test/setup.ts` (imports `@testing-library/jest-dom/vitest`; calls `cleanup()` after each test); `frontend/src/test/render.tsx` (`renderWithProviders(ui, { route? })`: a fresh `QueryClient` without retry and a `MemoryRouter`); the script `test` (`vitest run`) in `frontend/package.json` → verify: `npx vitest run --passWithNoTests` in `frontend/` exits 0; a scratch test that renders `<button>Save</button>` with `renderWithProviders` and expects `toBeInTheDocument()` passes and is then deleted; `npm run typecheck` and `npm run lint` still exit 0

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: settings, database set-up, Prisma client, empty modules, minimal envelope, test harness

**CRITICAL**: no user story work can begin until this phase is complete

- [x] T007 Rewrite `.env.example` with every setting of data-model.md section 3 (names, placeholders, one comment line each) → verify: review against the table; `git diff` shows no real secret
- [x] T008 Write the failing unit test `backend/src/config/env.spec.ts` (missing `DATABASE_URL` → error message contains "DATABASE_URL"; `PORT` defaults to 3000) and then `backend/src/config/env.ts` with `@nestjs/config` and class-validator → verify: `npm test -- env` passes
- [x] T009 [P] Write `database/setup/app_role.sql` as in data-model.md section 2 (idempotent; role name and password passed as parameters) → verify: after T010, `psql -U lms_app -d lms -c "update audit_logs set action='x'"` answers "permission denied" and `-c "truncate users cascade"` answers "permission denied"
- [x] T010 Write `backend/scripts/db-setup.ts` as in plan.md D2 and add `db:setup` and `db:reset` to `backend/package.json`; extend `backend/tsconfig.build.json` so `scripts/` is compiled to `dist/scripts/` → verify: on an empty database `npm run db:setup` prints the three "applied" lines and `\dt` lists 38 tables; a second run prints "schema already applied"; `npm run db:setup -- --reset` on database `lms` without `--yes` exits 1
- [x] T011 Add `backend/prisma.config.ts` and the generator and datasource blocks of `backend/prisma/schema.prisma` (plan.md D3), add `db:pull` and `db:check` to `backend/package.json`, run `npm run db:pull` and commit the introspected schema → verify: `npm run db:check` exits 0; the schema contains `model material_publication_versions`, `enum enrollment_status` and the partial index `uq_teaching_assignments_responsible` with its condition (data-model.md section 1)
- [x] T012 Write `backend/src/prisma/prisma.module.ts` (global) and `backend/src/prisma/prisma.service.ts` (generated client with the pg adapter, connect on start, disconnect on shutdown) with the unit test `backend/src/prisma/prisma.service.spec.ts` (`SELECT 1` returns 1) → verify: `npm test -- prisma.service` passes
- [x] T013 [P] Create the nine empty modules `backend/src/{auth,policy,admin,classes,materials,assessments,attempts,results,notifications}/<name>.module.ts` and import them, `ConfigModule` and `PrismaModule` in `backend/src/app.module.ts` → verify: `npm run build` exits 0 and `npm run start` logs "Nest application successfully started"
- [x] T014 [P] Write the failing unit tests `backend/src/common/envelope.interceptor.spec.ts` (object → `{ success: true, data, error: null }`) and `backend/src/common/api-exception.filter.spec.ts` (`ApiError(403, 'not_allowed', …)` → status 403 and the failure envelope; a plain `Error` → 500 `internal_error`) → verify: both fail because the files do not exist
- [x] T015 Write `backend/src/common/api-error.ts` (ApiError, `notAllowed()`, `notFound()`, `ruleRefused()`, `unprocessable()`), `backend/src/common/envelope.interceptor.ts` (object case) and `backend/src/common/api-exception.filter.ts` (ApiError and fallback 500) → verify: the tests of T014 pass
- [x] T016 Write `backend/src/app.setup.ts` (`configureApp(app)`: global prefix `api`, `ValidationPipe` with `whitelist`, `forbidNonWhitelisted`, `transform`, the filter and the interceptor) and call it from `backend/src/main.ts` → verify: `curl http://localhost:3000/api/nothing` answers 404 as JSON
- [x] T017 Write the test harness: `backend/jest.config.ts` (unit, `src/**/*.spec.ts`), `backend/test/jest-api.config.ts` (`test/**/*.api-spec.ts`), `backend/test/helpers/global-setup.ts` (runs `db-setup --reset` on `TEST_DATABASE_URL`; refuses a database whose name does not end in `_test`), `backend/test/helpers/app.ts` (`createTestApp(overrides?)` using `configureApp`), scripts `test` and `test:api` with `--runInBand` → verify: `npm run test:api` with no test file exits 0 and database `lms_test` has 38 tables; with `TEST_DATABASE_URL` pointing at `lms` the run stops with the refusal message

**Checkpoint**: the API boots, reaches the database through Prisma, and tests can run

---

## Phase 3: User Story 1 - Run the whole system from a clean clone (Priority: P1) MVP

**Goal**: one command starts proxy, api, db and db-setup; the start page shows "API: ok, database: ok"

**Independent Test**: quickstart.md part A

### Tests for User Story 1

- [ ] T018 [P] [US1] Write the journey `e2e/tests/smoke.spec.ts`: open `/`, expect the text "API: ok, database: ok" → verify: `npm test` in `e2e/` fails (nothing is served yet)
- [x] T019 [P] [US1] Write the API test `backend/test/health/health.api-spec.ts`: `GET /api/health` → 200 and `data` = `{ status: 'ok', database: 'up' }`; with `PrismaService` overridden so the query throws → 503 and `error.code` = `database_unavailable`, body without stack trace → verify: fails with 404
- [x] T020 [P] [US1] Write the unit test `backend/src/health/health.controller.spec.ts` for both cases with a stubbed `PrismaService` → verify: fails because the controller does not exist

### Implementation for User Story 1

- [x] T021 [US1] Write `backend/src/health/health.controller.ts` and `backend/src/health/health.module.ts` (contracts/api.md) and import the module in `backend/src/app.module.ts` → verify: T019 and T020 pass
- [ ] T022 [US1] Write `backend/Dockerfile` (stage 1: `npm ci`, `prisma generate`, build; stage 2: production dependencies and `dist/`, user `node`, `HEALTHCHECK` on `/api/health`, command `node dist/src/main.js`) → verify: `docker build -f backend/Dockerfile backend` succeeds and `docker run` of the image with a `DATABASE_URL` answers on port 3000
- [x] T023 [US1] Rewrite `docker-compose.yml` as in plan.md D1: remove the three initdb mounts from `db`, add `db-setup`, `api`, `proxy`, the volume `material-files`, health checks and the `depends_on` conditions; pass `DATABASE_URL` per service (owner for `db-setup`, `lms_app` for `api`) → verify: `docker compose config` exits 0; `docker compose up -d db db-setup api` ends with `api` healthy and `db-setup` exited 0
- [ ] T024 [P] [US1] Write `frontend/src/app/HomePage.tsx` (fetches `/api/health` with `fetch`, shows "API: ok, database: ok" or "API: not reachable"), `frontend/src/app/App.tsx` and `frontend/src/main.tsx` → verify: with the API of T021 running, `npm run dev` shows the text
- [x] T025 [US1] Write `frontend/Caddyfile` (site `{$SITE_ADDRESS:localhost}`, `tls internal`, `reverse_proxy /api/* api:3000`, static files with fallback to `index.html`) and `frontend/Dockerfile` (stage 1: client build; stage 2: Caddy image with the build and the Caddyfile) → verify: `docker compose up -d --build` then `curl -k https://localhost/api/health` answers ok and `curl -k https://localhost/some/client/route` returns the HTML of the client
- [ ] T026 [US1] Run quickstart.md part A steps 3 to 9 on the complete compose set-up and fix what fails → verify: every expected result of part A is met; T018 passes

**Checkpoint**: story 1 works alone: clean clone → start page

---

## Phase 4: User Story 2 - Typed database access that keeps the database rules (Priority: P2)

**Goal**: transaction helper, database clock, one mapping from rule names to API errors

**Independent Test**: quickstart.md part C steps 3, 4 and 6

### Tests for User Story 2

- [x] T027 [US2] Write `backend/test/helpers/factories.ts` with builders that insert through `PrismaService` and use unique codes: `createDepartment`, `createUser({ roles, studentCode?, staffCode? })`, `createTerm`, `createCourse`, `createClass({ status })`, `createTeachingAssignment`, `createEnrollment` (with its history row), `createMaterial` (with version 1), `createPublication` (with its history row) → verify: a scratch test that calls each builder once passes against `lms_test`
- [x] T028 [P] [US2] Write `backend/test/prisma/db-error.api-spec.ts`: provoke the five refusals of plan.md "Database rules and API errors" directly through `PrismaService`, log the raw error of each once, and expect `ruleIdOf(error)` to equal `membership_exclusive`, `uq_users_email`, `ck_academic_terms_dates`, `classes_course_id_fkey`, `enrollments_history_in_sync` → verify: fails because `ruleIdOf` does not exist; keep the five logged error shapes in a comment at the top of `backend/src/prisma/db-error.ts`
- [x] T029 [P] [US2] Write `backend/test/prisma/transaction.api-spec.ts`: inside `prisma.transaction` create a course, then throw → the course is not in the database; a transaction that inserts an enrollment without a history row rejects at COMMIT and stores nothing → verify: fails because `transaction` does not exist
- [x] T030 [P] [US2] Write `backend/src/prisma/db-clock.spec.ts`: `DbClock.now()` differs from `SELECT now()` by less than 2 seconds; a test module that overrides `DbClock` returns the fixed date → verify: fails
- [x] T031 [P] [US2] Extend `backend/test/prisma/db-error.api-spec.ts` with a test-only controller `backend/test/helpers/rule-probe.controller.ts` (`POST /api/test/duplicate-user`, registered only by this test) and expect status 409, `error.code` = `uq_users_email`, `data` null → verify: fails with 500

### Implementation for User Story 2

- [x] T032 [US2] Add `transaction<T>(work)` to `backend/src/prisma/prisma.service.ts` (plan.md D3) → verify: T029 passes
- [x] T033 [P] [US2] Write `backend/src/prisma/db-clock.ts` and export it from `backend/src/prisma/prisma.module.ts` → verify: T030 passes
- [x] T034 [US2] Write `backend/src/prisma/db-error.ts` (`ruleIdOf`, `toApiError`) and `backend/src/prisma/rule-messages.ts` with English messages for the five rule ids of T028, plus the unit test `backend/src/prisma/db-error.spec.ts` on the recorded shapes and on a non-database error (→ `undefined`) → verify: T028 and the unit test pass
- [x] T035 [US2] Call `toApiError` in `backend/src/common/api-exception.filter.ts` before the 500 fallback → verify: T031 passes
- [x] T036 [US2] Add the CI-ready check for the introspected schema: make `npm run db:check` print "schema.prisma is out of date: run npm run db:pull" on a difference → verify: add a field by hand to a model, run `npm run db:check` → exit 1 with the message; `git checkout` the file → exit 0

**Checkpoint**: a service can write several tables atomically and database refusals arrive as 409 with the rule id

---

## Phase 5: User Story 3 - One shape for every answer and every error (Priority: P3)

**Goal**: complete envelope (lists, validation, 404, 500), request log, client request helper, per-feature route files

**Independent Test**: quickstart.md part D and `npm run test:api -- envelope`

### Tests for User Story 3

- [ ] T037 [P] [US3] Write `backend/test/common/envelope.api-spec.ts` with a test-only controller `backend/test/helpers/shape-probe.controller.ts` (returns an object; returns a `Page`; accepts a DTO with a required string and an integer; throws a plain `Error`) and assert the six shapes of contracts/api.md: object, page with `meta`, 400 `validation_failed` for a missing field and for an unknown field, `limit=101` → 400, unknown route → 404 `not_found`, thrown error → 500 `internal_error` with the request id in the message and no stack trace → verify: the page, 400, and request-id assertions fail
- [x] T038 [P] [US3] Write the unit test `backend/src/common/request-logger.middleware.spec.ts`: one line per request with method, path, status, duration and request id; the header `X-Request-Id` is echoed or created; a body field named `password` never appears in the output → verify: fails because the middleware does not exist
- [ ] T062 [P] [US3] Write the client unit tests that later features copy (plan.md D9). `frontend/src/shared/api/http.test.ts`, with `fetch` stubbed: the request goes to `/api` + path with `credentials: 'same-origin'`; a success answer returns `{ data }`; a list answer returns `{ data, meta }`; a failure envelope throws `ApiError` with `status`, `code` and `message`; a non-JSON answer throws `ApiError(status, 'http_error', …)`. `frontend/src/app/HomePage.test.tsx`, rendered with `renderWithProviders` and with `shared/api/http` replaced by `vi.mock`: health ok → the text "API: ok, database: ok"; `ApiError(503, 'database_unavailable', 'The database is not reachable.')` → that message → verify: `npm test` in `frontend/` fails because `http.ts` does not exist

### Implementation for User Story 3

- [x] T039 [US3] Write `backend/src/common/pagination.ts` (`PageQueryDto`: `page` integer ≥ 1 default 1, `limit` integer 1 to 100 default 20; `Page<T>` = `{ items, total, page, limit }`) and handle `Page` in `backend/src/common/envelope.interceptor.ts`; leave `StreamableFile` and handlers that use the response object unwrapped → verify: the page assertions of T037 pass
- [x] T040 [US3] Extend `backend/src/common/api-exception.filter.ts`: class-validator failure → 400 `validation_failed` with the joined messages; `NotFoundException` → 404 `not_found`; `PayloadTooLargeException` → 413 `file_too_large`; other `HttpException` → its status with code `http_error`; fallback message "Something went wrong. Reference: <request id>" and the stack trace in the log → verify: all assertions of T037 pass
- [x] T041 [US3] Write `backend/src/common/request-logger.middleware.ts` and apply it to all routes in `backend/src/app.module.ts` → verify: T038 passes; quickstart.md part D steps 2 and 3
- [ ] T042 [P] [US3] Write `frontend/src/shared/api/http.ts` (`http.get/post/put/patch/delete`, base `/api`, `credentials: 'same-origin'`, returns `{ data, meta }`, throws `ApiError` with `status`, `code`, `message`; a non-JSON answer becomes `ApiError(status, 'http_error', …)`) → verify: `npm run typecheck`; the `http` cases of T062 pass; manual call from the browser console against `/api/health` and `/api/nothing`
- [ ] T043 [P] [US3] Write `frontend/src/shared/api/query-client.ts` (one `QueryClient`; no retry on 4xx) and provide it in `frontend/src/main.tsx` → verify: `npm run build` exits 0
- [ ] T044 [P] [US3] Create `frontend/src/features/{auth,admin,classes,materials,assessments,attempts,results,notifications}/routes.tsx`, each exporting an empty `routes: RouteObject[]`, and build the router from them in `frontend/src/app/router.tsx` with `HomePage` at `/` and a "Not found" page for unknown paths → verify: `/` shows the start page and `/nothing` shows "Not found"
- [ ] T045 [US3] Change `frontend/src/app/HomePage.tsx` to read health through `http` and TanStack Query, showing `error.message` on failure → verify: the `HomePage` cases of T062 pass; T018 still passes; with the database stopped the page shows "The database is not reachable."

**Checkpoint**: features 002 to 004 can write endpoints and screens against a fixed shape

---

## Phase 6: User Story 4 - Load the Sprint 1 test data (Priority: P4)

**Goal**: the data of test plan section 4 with one command, and a reset

**Independent Test**: quickstart.md part B

### Tests for User Story 4

- [X] T046 [P] [US4] Write `backend/test/prisma/seed.api-spec.ts` against the seeded `lms_test`: the 8 accounts with roles and codes of data-model.md section 4; only `admin2@lms.test` has `must_change_password`; every `password_hash` starts with `$argon2id$`; term, 2 courses, class A active with L1 responsible and L2 supporting and `can_manage_roster` false, class B draft without assignment; S1 and S2 active in class A with one history row each; M1 with versions 1 and 2, version 1 published in week 1 with `allow_download` true and one history row; M2 and M3 unpublished; every `storage_key` exists under `FILES_DIR` → verify: fails because the database is not seeded
- [X] T047 [P] [US4] Write `backend/test/prisma/seed-guards.api-spec.ts`: `seed()` rejects with "SEED_PASSWORD" when the password is missing or 9 characters long, and with "reset first" when `users` is not empty, and writes nothing in both cases → verify: fails because `seed` does not exist

### Implementation for User Story 4

- [X] T048 [P] [US4] Write `database/seed/seed-data.json` with the rows of data-model.md section 4 (natural keys only, no ids, no passwords) and add four small fictional PDFs `database/seed/files/week1-v1.pdf`, `week1-v2.pdf`, `week2-v1.pdf`, `db-syllabus-v1.pdf` (one page each, title text only) → verify: JSON parses; each PDF opens in a browser and is under 100 KB
- [X] T049 [US4] Write `backend/scripts/seed.ts` as in plan.md D7 (one transaction, order of data-model.md section 4, Argon2id, files copied to `FILES_DIR`) and add `db:seed` to `backend/package.json` → verify: T047 passes; `npm run db:reset -- --yes && npm run db:seed` on the development database prints "seed loaded: 8 accounts, 2 classes, 3 materials"
- [X] T050 [US4] Call `seed()` after the reset in `backend/test/helpers/global-setup.ts`, with a temporary `FILES_DIR` and test-only passwords set in `backend/test/helpers/test-env.ts` → verify: T046 passes
- [ ] T051 [US4] Mount `./database/seed` read-only at `/seed` and set `SEED_DIR`, `FILES_DIR`, `SEED_PASSWORD`, `SEED_TEMP_PASSWORD` for the `api` service in `docker-compose.yml` → verify: quickstart.md part B steps 1 to 7
- [ ] T052 [US4] Compare the loaded seed with section 4 of `docs/testing/test-plan-sprint-1.md` line by line and record the result in the Trello card → verify: no difference, or each difference is fixed in `database/seed/seed-data.json`

**Checkpoint**: the tester can load and reload the agreed data

---

## Phase 7: User Story 5 - Automatic checks on every pull request (Priority: P5)

**Goal**: the checks of NFR11 run on pull requests and locally with the same commands

**Independent Test**: quickstart.md part F

- [X] T053 [US5] Set coverage in `backend/jest.config.ts`: `collectCoverageFrom` = `src/**/*.service.ts`, `src/policy/**/*.ts`, `src/prisma/db-error.ts`; `coverageThreshold.global.statements` = 80 → verify: `npm test` prints the coverage table; lowering coverage by skipping the tests of `db-error.ts` makes the command exit 1
- [ ] T054 [US5] Write `.github/workflows/backend.yml` as in plan.md D10 (paths `backend/**`, `database/**`; service `postgres:18` with throwaway credentials; named steps "schema in sync", "lint", "format check", "types", "unit tests", "API tests", "build") → verify: the workflow is green on the pull request of this feature
- [ ] T055 [P] [US5] Write `.github/workflows/frontend.yml` (paths `frontend/**`; steps "lint", "format check", "types", "unit tests" (`npm test`), "build") → verify: green on the pull request of this feature
- [ ] T056 [P] [US5] Add the script `test` (`playwright test`) to `e2e/package.json` and a short "How to run" section at the top of `e2e/playwright.config.ts` as a comment → verify: quickstart.md part E
- [ ] T057 [US5] Run quickstart.md part F on a draft pull request (four deliberate failures, one at a time) → verify: each failure turns the named step red; close the pull request without merging

**Checkpoint**: all five stories work

---

## Phase 8: Polish & Cross-Cutting Concerns

- [ ] T058 [P] Update `README.md`: status table, repository layout, "Getting started" with the one start command, the seed and reset commands, development mode and the test commands → verify: a member who did not work on this feature follows it on a second laptop in 15 minutes or less (SC-001)
- [ ] T059 [P] Update the status paragraph at the end of section 5.2 of `docs/architecture/architecture.md` (the four services now exist) → verify: review by the Tech Lead
- [ ] T060 Run all parts of quickstart.md once on the test machine and record the result in the Trello card → verify: every expected result is met

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 → stories. T002 before T005, T008, T010–T017; T003 before T006, T024, T061.
- Phase 2: T010 needs T009; T011 needs T010; T012 needs T011; T015 needs T014; T016 needs T015; T017 needs T010 and T016.
- US1 needs Phase 2. T025 needs T023 and T024; T026 needs T021–T025.
- US2 needs Phase 2. T027 first; T034 needs T028; T035 needs T034.
- US3 needs Phase 2; T040 is easier after T035 (same file). T045 needs T042, T043. T062 needs T061 and is written before T042 and T045.
- US4 needs US2 (transaction helper, factories are not needed). T049 needs T048; T050 needs T049.
- US5 needs US1 to US4 for a meaningful run; T054 and T055 can be written earlier.
- Polish last.

### Parallel opportunities

- T003, T004, T005, T006 after T002; T061 after T003.
- T018, T019, T020 together; T024 while the backend developer does T021–T023.
- T028, T029, T030 together after T027.
- T062, then T042, T043, T044 while the backend developer does T039–T041.
- T046, T047, T048 together.

## Implementation Strategy

1. Phases 1 and 2, then story 1: the team has a system that starts (MVP of the skeleton). Merge.
2. Story 2 and story 3 in parallel (backend developer on 2, frontend developer on the client half of 3). Merge each.
3. Story 4, then story 5. From this point features 002 to 004 can start; they need stories 1 to 4.

## Acceptance scenarios and their tests

| Acceptance criterion | Scenario | Test |
|---|---|---|
| AC-001-US1-01 | start command → start page | `e2e/tests/smoke.spec.ts`; quickstart A3–A5 |
| AC-001-US1-02 | health without sign-in | `backend/test/health/health.api-spec.ts` "returns ok" |
| AC-001-US1-03 | database stopped | `health.api-spec.ts` "database down → 503"; quickstart A7 |
| AC-001-US1-04 | restart keeps data, scripts once | quickstart A8 (manual); T010 verify |
| AC-001-US1-05 | missing setting | `backend/src/config/env.spec.ts`; quickstart A9 |
| AC-001-US1-06 | development mode | quickstart C1–C2 (manual) |
| AC-001-US2-01 | definitions equal the scripts | `npm run db:check` in `backend.yml` step "schema in sync" |
| AC-001-US2-02 | all-or-nothing | `backend/test/prisma/transaction.api-spec.ts` "rolls back" |
| AC-001-US2-03 | rule function → 409 | `backend/test/prisma/db-error.api-spec.ts` "membership_exclusive" |
| AC-001-US2-04 | named constraint → 409 | `db-error.api-spec.ts` "uq_users_email", "ck_academic_terms_dates", "classes_course_id_fkey", and the HTTP case of T031 |
| AC-001-US2-05 | rule at end of transaction | `db-error.api-spec.ts` "enrollments_history_in_sync"; `transaction.api-spec.ts` "deferred rule" |
| AC-001-US2-06 | other database error → 500 | `backend/src/prisma/db-error.spec.ts` "not a rule"; `envelope.api-spec.ts` "500" |
| AC-001-US2-07 | database clock, replaceable | `backend/src/prisma/db-clock.spec.ts` |
| AC-001-US3-01 | object envelope | `backend/src/common/envelope.interceptor.spec.ts`; `envelope.api-spec.ts` "object" |
| AC-001-US3-02 | page with meta, limit rule | `envelope.api-spec.ts` "page", "limit 101" |
| AC-001-US3-03 | invalid input → 400 | `envelope.api-spec.ts` "missing field", "unknown field" |
| AC-001-US3-04 | unknown address → 404 | `envelope.api-spec.ts` "404" |
| AC-001-US3-05 | unexpected failure, log | `envelope.api-spec.ts` "500"; `request-logger.middleware.spec.ts` |
| AC-001-US3-06 | client helper | `frontend/src/shared/api/http.test.ts`; `frontend/src/app/HomePage.test.tsx`; `e2e/tests/smoke.spec.ts` after T045 |
| AC-001-US4-01 | accounts | `backend/test/prisma/seed.api-spec.ts` "accounts" |
| AC-001-US4-02 | term, courses, classes | `seed.api-spec.ts` "academic structure" |
| AC-001-US4-03 | materials and files | `seed.api-spec.ts` "materials" |
| AC-001-US4-04 | reset and reload | quickstart B7; `global-setup.ts` runs it on every test run |
| AC-001-US4-05 | missing or short password | `backend/test/prisma/seed-guards.api-spec.ts` "password" |
| AC-001-US4-06 | not empty | `seed-guards.api-spec.ts` "reset first"; quickstart B6 |
| AC-001-US5-01 | API checks | quickstart F1–F2 |
| AC-001-US5-02 | client checks | quickstart F4–F5 |
| AC-001-US5-03 | definitions out of date | quickstart F3; T036 verify |
| AC-001-US5-04 | coverage below 80% | T053 verify |
| AC-001-US5-05 | same commands locally | quickstart C5–C6, C8 |

## Changes after the decisions of 14 Nov 2026

The web client gets unit tests with Vitest and React Testing Library (`Questions_Human.md` E8). The new tasks continue the numbering and stand in the phase where they are done:

- T061 (Phase 1): installs and wires the test runner, the set-up file and `renderWithProviders`.
- T062 (Phase 5, tests of story 3): the two worked examples, `http.test.ts` and `HomePage.test.tsx`. T042 and T045 make them pass.
- T055: the workflow `frontend.yml` gets the step "unit tests". T057 and quickstart.md part F check it with a fourth deliberate failure.
- Story 1 gets no client unit test: its first start page (T024) is replaced in T045 and is covered by the smoke journey (T018).

Confirmed without a change of tasks: Node.js 24 LTS (T001), `database/setup/app_role.sql` as a separate file (T009), the introspected model name `classes` (T011), validation messages joined in one `message` (T040), no Prisma migrations (T010, T011, T036), 409 with the rule id (T034, T035).
