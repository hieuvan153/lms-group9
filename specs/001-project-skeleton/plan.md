# Implementation Plan: Project skeleton

**Branch**: `001-project-skeleton` | **Date**: 2026-11-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/001-project-skeleton/spec.md`

## Summary

Create the monorepo that features 002 to 012 fill in: `backend/` (NestJS, modular monolith with the nine empty modules and the shared `prisma` package), `frontend/` (React with Vite) and `e2e/` (Playwright), started together by Docker Compose (proxy, api, db and a one-off database set-up job). The Prisma schema is introspected from a database built from `database/01_schema.sql` to `03_views.sql`. The `prisma` package provides the transaction helper, the database clock and the single mapping from database rule names to API errors. A global envelope and error filter, a health endpoint, a seed script for the Sprint 1 test data, lint/format/test scripts and two CI workflows complete it.

## Technical Context

**Language/Version**: TypeScript (strict) on Node.js 24 LTS (decided 14 Nov 2026), pinned in `.nvmrc` and in both Dockerfiles

**Primary Dependencies**: NestJS, Prisma ORM 7.4 or later with `@prisma/adapter-pg`, class-validator and class-transformer, `@nestjs/config`, argon2 (seed passwords); React, Vite, TanStack Query, React Router, Tailwind CSS with shadcn/ui; Caddy; Docker Compose. Development dependencies of the client for its unit tests: Vitest, jsdom, React Testing Library (`@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`). Exact versions are the latest stable ones when task T002/T003/T061 runs and are fixed by the lockfiles.

**Storage**: PostgreSQL 18 (`db-data` volume), schema from `database/*.sql`; material files in the named volume `material-files`, mounted in the api container

**Testing**: Jest (unit tests beside the code), Jest with Supertest (API tests in `backend/test/`), Vitest with React Testing Library (unit tests of the client beside the code in `frontend/src/`), Playwright (`e2e/`), the existing SQL smoke test

**Target Platform**: Docker Engine on a team laptop (Windows, macOS or Linux); current Chrome, Edge, Firefox

**Project Type**: Web application: API, single-page client, end-to-end tests

**Performance Goals**: none of its own; the skeleton must not prevent NFR1 (30 concurrent exam takers). Health answers within 1 second.

**Constraints**: one API process, one database, one client (Constitution III); the SQL scripts are the only source of the schema, no `prisma db push`, no generated migrations (Constitution II); secrets only in `.env`

**Scale/Scope**: 7 developers; 9 API modules; 37 tables and 21 enums introspected; seed of 8 accounts

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Result |
|---|---|
| I. Requirements come first | Pass. The spec traces to plan task 1.7, NFR9, NFR11, the architecture and test plan section 4. Three assumptions are listed for confirmation (the seed department, browser journeys outside the pull-request checks, no coverage threshold for the client); none contradicts a source. |
| II. The database guards data, the application guards access | Pass. Schema only from `database/*.sql`; `schema.prisma` is introspected and checked in CI; one rule-to-error mapping in `backend/src/prisma/`; the API runs as `lms_app`, which cannot change history rows. Access control itself is feature 002. |
| III. Simplicity first | Pass. Three plain packages without a workspace tool; one Node script sets up the database for Docker, tests and developers; no cache, queue or extra service. Every dependency is justified in research.md. |
| IV. Think before coding | Pass. Assumptions are in the spec; decisions and rejected alternatives in research.md; the open questions of the draft were answered on 14 Nov 2026 (end of this plan). |
| V. Surgical changes | Pass. Existing files changed: `docker-compose.yml`, `.env.example`, `README.md`, `.gitignore` (one line), `docs/architecture/architecture.md` (status paragraph). Nothing under `database/` is edited; two folders are added there. |
| VI. Goal-driven, test-first work | Pass. Each story has runnable scenarios; tasks put the failing test before the code; one worked example per test level. |

Re-check after design: no violation; Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/001-project-skeleton/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/api.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
.nvmrc                               Node.js version
.prettierrc.json                     one format for backend, frontend, e2e
.env.example                         CHANGED: all settings of this feature
docker-compose.yml                   CHANGED: db (initdb mounts removed), db-setup, api, proxy; volumes db-data, material-files
README.md                            CHANGED: status table, layout, getting started
.gitignore                           CHANGED: add backend/src/generated/ if the generator writes there (see T009)
.github/workflows/backend.yml        NEW
.github/workflows/frontend.yml       NEW
database/
├── setup/app_role.sql               NEW: role lms_app and its rights (no table change)
└── seed/
    ├── seed-data.json               NEW: the rows of test plan section 4
    └── files/                       NEW: week1-v1.pdf, week1-v2.pdf, week2-v1.pdf, db-syllabus-v1.pdf (small fictional PDFs)
backend/
├── package.json, package-lock.json, tsconfig.json, tsconfig.build.json, nest-cli.json
├── eslint.config.mjs, jest.config.ts, Dockerfile, .dockerignore
├── prisma.config.ts                 datasource URL for the Prisma CLI
├── prisma/schema.prisma             generator and datasource blocks written once; models only from `prisma db pull`
├── scripts/
│   ├── db-setup.ts                  apply 01→02→03 once, run app_role.sql; `--reset` drops and rebuilds
│   └── seed.ts                      loads database/seed into an empty database
├── src/
│   ├── main.ts                      creates the app, calls configureApp, listens on PORT
│   ├── app.setup.ts                 configureApp(app): prefix /api, validation pipe, filter, interceptor (shared with tests)
│   ├── app.module.ts                imports ConfigModule, PrismaModule, HealthModule and the nine feature modules; applies the request logger
│   ├── config/env.ts                validated settings (class-validator)
│   ├── common/
│   │   ├── api-error.ts             ApiError and helpers notAllowed(), notFound(), ruleRefused(), unprocessable()
│   │   ├── api-exception.filter.ts  every error → envelope; uses prisma/db-error.ts
│   │   ├── envelope.interceptor.ts  success → envelope; Page → data + meta
│   │   ├── pagination.ts            PageQueryDto (page, limit), Page<T>
│   │   └── request-logger.middleware.ts
│   ├── health/                      health.module.ts, health.controller.ts, health.controller.spec.ts
│   ├── prisma/
│   │   ├── prisma.module.ts         global module; exports PrismaService, DbClock
│   │   ├── prisma.service.ts        Prisma client + transaction(work)
│   │   ├── db-clock.ts              DbClock.now(): database time
│   │   ├── db-error.ts              ruleIdOf(error), toApiError(error)
│   │   ├── rule-messages.ts         rule id → English message
│   │   └── *.spec.ts
│   └── auth/, policy/, admin/, classes/, materials/, assessments/, attempts/, results/, notifications/
│                                    each: <name>.module.ts (empty module)
└── test/
    ├── jest-api.config.ts
    ├── helpers/global-setup.ts      reset + seed the *_test database once per run
    ├── helpers/app.ts               createTestApp(): the Nest app as main.ts builds it
    ├── helpers/factories.ts         rows for tests with unique codes (Sprint 1 tables)
    ├── health/health.api-spec.ts
    ├── common/envelope.api-spec.ts
    └── prisma/db-error.api-spec.ts, transaction.api-spec.ts, seed.api-spec.ts
frontend/
├── package.json, package-lock.json, vite.config.ts (also the Vitest `test` block), tsconfig*.json, eslint.config.js
├── index.html, components.json, Dockerfile (build → Caddy image), Caddyfile
└── src/
    ├── main.tsx, index.css
    ├── app/App.tsx, app/router.tsx, app/HomePage.tsx, app/HomePage.test.tsx
    ├── features/{auth,admin,classes,materials,assessments,attempts,results,notifications}/routes.tsx
    ├── shared/api/http.ts, shared/api/http.test.ts, shared/api/query-client.ts
    ├── shared/ui/                   shadcn/ui components (button, card at first)
    └── test/setup.ts, test/render.tsx   set-up of the client unit tests; `renderWithProviders`
e2e/
├── package.json, package-lock.json, playwright.config.ts
└── tests/smoke.spec.ts
```

**Structure Decision**: the layout of `specs/README.md`. Three independent npm packages (`backend/`, `frontend/`, `e2e/`), no root package and no workspace tool. The proxy image is built from `frontend/Dockerfile` (client build copied into a Caddy image), so no extra folder is needed for the proxy.

## Design decisions

### D1. Compose services

| Service | Image / build | Role | Depends on |
|---|---|---|---|
| `db` | `postgres:18` | Database; data in `db-data`; published on `127.0.0.1:${POSTGRES_PORT}` only | – |
| `db-setup` | the api image, command `node dist/scripts/db-setup.js` | One-off job. Connects as the owner (`POSTGRES_USER`); mounts `./database` read-only at `/database`; exits 0 when done | `db` healthy |
| `api` | `backend/Dockerfile` | NestJS on port 3000, not published; connects as `lms_app`; mounts `material-files` at `/data/files` and `./database/seed` read-only at `/seed` | `db-setup` completed successfully |
| `proxy` | `frontend/Dockerfile` | Caddy: serves the built client, forwards `/api/*` to `api:3000`; publishes 80 and 443; HTTPS for `${SITE_ADDRESS}` with Caddy's local certificate authority | `api` healthy |

The three `docker-entrypoint-initdb.d` mounts of the current `db` service are removed; `db-setup` is the only thing that applies the scripts (Architecture 5.2).

### D2. Database set-up script (`backend/scripts/db-setup.ts`)

One implementation for Docker, CI, tests and developers.

1. Connect with `DATABASE_URL` as the owner. With `--database <name>`: create that database if it is missing and use it.
2. `--reset`: refuse unless the database name ends in `_test` or `--yes` is given; then `DROP SCHEMA public CASCADE; CREATE SCHEMA public;`.
3. If table `users` does not exist: execute `01_schema.sql`, `02_business_rules.sql`, `03_views.sql` from `DATABASE_DIR` (default `../database`, `/database` in the container), each as one statement batch. A failure stops the job with the file name and exit code 1.
4. Execute `database/setup/app_role.sql` with the role name and password from `APP_DB_USER` and `APP_DB_PASSWORD` (see data-model.md). The script is idempotent.

npm scripts: `db:setup`, `db:reset` (= `db:setup -- --reset`), `db:pull` (`prisma db pull && prisma generate`), `db:check` (`prisma db pull` then `git diff --exit-code prisma/schema.prisma`), `db:seed`.

### D3. Prisma

- `prisma/schema.prisma`: only the `generator` and `datasource` blocks are written by hand, once (driver adapter `@prisma/adapter-pg`, `previewFeatures = ["partialIndexes"]` as the Database Design requires for the partial unique indexes). Everything else comes from `prisma db pull`. Model and enum names stay exactly as in the SQL (`users`, `classes`, `material_publications`, `enrollment_status`): no renaming, so the file is never edited by hand. (Decided 14 Nov 2026: the model of table `classes` is `classes`, not `CourseClass`.)
- `PrismaService` extends the generated client and adds `transaction<T>(work: (tx) => Promise<T>): Promise<T>`, a thin wrapper around the interactive transaction of Prisma. Services receive `tx` and pass it on; they never call `$transaction` themselves. The other operations of the design class (`findUnique`, `findMany`, `create`, `update`, `upsert`) are the delegates of the generated client (`prisma.users.findUnique(...)`), as the note under the class table in `class-diagram.md` says.
- `DbClock.now(): Promise<Date>` runs `SELECT now()`. Services use it for every time they compare or store (release windows, `published_at`, `valid_to`, `ended_at`). API tests replace it with `overrideProvider(DbClock)`.
- Views are not introspected in this feature (no Sprint 1 story reads them).

### D4. Database errors to API errors (`backend/src/prisma/db-error.ts`)

- `ruleIdOf(error): string | undefined` returns the rule or constraint name when the error comes from PostgreSQL class 23 (integrity violation: 23514 from `raise_rule` and CHECK, 23505 unique, 23503 foreign key). It reads, in this order: the `[rule_id]` prefix that `raise_rule` puts at the start of the message; the constraint name of the driver error; the name between quotes after `constraint` in the message. Task T017 first records what Prisma returns for each kind against the real database, then T020 writes the function to pass.
- `toApiError(error)` returns `ApiError(409, ruleId, RULE_MESSAGES[ruleId] ?? 'The change was refused by rule "<ruleId>".')`, or `undefined` when `ruleIdOf` finds nothing.
- `ApiExceptionFilter` is the only caller of `toApiError`. A service that must react to one rule itself (the roster import of feature 003) calls `ruleIdOf`.
- `rule-messages.ts` starts with the messages used by this feature's tests. Each later feature adds the rule ids listed in its plan.

### D5. Envelope, errors, validation, logging

- `EnvelopeInterceptor`: a handler result `x` becomes `{ success: true, data: x, error: null }`; a `Page<T>` (`{ items, total, page, limit }`) becomes `data: items` plus `meta`; `undefined` with status 204 stays empty. Handlers that return a `StreamableFile` or use the response object directly (redirects) are not wrapped.
- `ApiError(status, code, message)` extends `HttpException`. Helpers: `notAllowed()` → 403 `not_allowed` "Not allowed"; `notFound()` → 404 `not_found`; `ruleRefused(code, message)` → 409; `unprocessable(code, message)` → 422.
- `ApiExceptionFilter` (global): `ApiError` → its status and code; class-validator failure → 400 `validation_failed`, message = the validator messages joined with "; " (decided 14 Nov 2026: the envelope gets no per-field errors; a form validates in the browser as well and shows this message as one text); other `HttpException` → its status with code `not_found` (404), `file_too_large` (413) or `http_error`; database rule → D4; anything else → 500 `internal_error` "Something went wrong. Reference: <request id>" and the stack trace in the log.
- Global `ValidationPipe` with `whitelist`, `forbidNonWhitelisted`, `transform`.
- `PageQueryDto`: `page` integer ≥ 1 default 1; `limit` integer 1 to 100 default 20.
- `RequestLoggerMiddleware`: takes `X-Request-Id` from the request or creates a UUID, returns it in the response header, and writes one line per request to standard output: time, method, path, status, duration in ms, user id (set by feature 002), request id. Request bodies, cookies and headers are not logged.

### D6. Settings

`backend/src/config/env.ts` validates `process.env` at start with class-validator and stops with the name of the missing setting. `ConfigModule` reads `../.env` when the API runs outside Docker. Settings of this feature are in data-model.md; features 002 and 004 add theirs to the same class and to `.env.example`.

### D7. Seed (`backend/scripts/seed.ts`)

Exports `seed(prisma, options)` and runs it when called as a script. Reads `seed-data.json` and the files from `SEED_DIR`; stops when `users` is not empty, when `SEED_PASSWORD` or `SEED_TEMP_PASSWORD` is missing or shorter than 10 characters, or when a seed file is missing. Hashes passwords with Argon2id. Copies each PDF into `FILES_DIR` under the storage key of its version. Inserts everything in one transaction, in the order of data-model.md, with the history rows that the deferred rules require. The same function is called by the Jest global set-up.

### D8. Tests against a real database

- Unit tests (`src/**/*.spec.ts`) and API tests (`test/**/*.api-spec.ts`) use `TEST_DATABASE_URL`. `test/helpers/global-setup.ts` runs once per Jest run: `db-setup --reset` on that database, then `seed`. Both Jest configs use it and run with `--runInBand`.
- Many tables refuse DELETE, so tests do not clean up. Rule for every feature: a test reads seed rows but changes only rows it created itself through `test/helpers/factories.ts`, which builds users, courses, classes and so on with unique codes.
- `jest.config.ts` (unit): `collectCoverageFrom: ['src/**/*.service.ts', 'src/policy/**/*.ts', 'src/prisma/db-error.ts']`, `coverageThreshold.global.statements = 80`.

### D9. Client

- `shared/api/http.ts`: `http.get/post/put/patch/delete(path, body?)` on base `/api`, `credentials: 'same-origin'`, JSON. Returns `{ data, meta }`; on `success: false` throws `ApiError` with `status`, `code`, `message`. Feature 002 adds the CSRF header and the 401 redirect here.
- `app/router.tsx` builds the route tree from `features/<module>/routes.tsx` (each exports `routes: RouteObject[]`, empty for now) so a feature adds screens without editing another feature's files.
- `app/HomePage.tsx` calls `GET /api/health` through `http` and shows "API: ok, database: ok" or the error message. Feature 002 replaces it by the role home page.
- Vite development server proxies `/api` to `http://localhost:3000`.
- Unit tests (decided 14 Nov 2026). Vitest runs `src/**/*.test.ts` and `src/**/*.test.tsx` in the `jsdom` environment; its settings are the `test` block of `vite.config.ts`, so the tests use the same aliases and plugins as the build. `src/test/setup.ts` loads the matchers of `@testing-library/jest-dom` and unmounts the rendered component after each test. `src/test/render.tsx` exports `renderWithProviders(ui, { route })`, which wraps a component in a fresh `QueryClient` (no retry) and a `MemoryRouter`. A test file sits next to the file it tests: under `features/<module>/` for the screens of a feature, and next to the file for the few tests of `app/` and `shared/api/`. A component test replaces `shared/api/http` with `vi.mock`; `http.test.ts` stubs `fetch`; no request leaves the test process. The tests cover client logic only (form validation, data hooks, what is rendered per role or state), not what a Playwright journey already shows. No coverage threshold is set for the client. Script: `npm test` (`vitest run`).

### D10. CI

- `backend.yml`: on pull requests and pushes to `main` that touch `backend/**`, `database/**` or the workflow. Service `postgres:18`. Steps: `npm ci`; `npm run db:setup` (database `lms`); `npm run db:check`; `npm run lint`; `npm run format:check`; `npm run typecheck`; `npm test` (unit, coverage threshold); `npm run test:api`; `npm run build`. Throwaway credentials for the CI container only, as in the existing `database.yml`.
- `frontend.yml`: on changes under `frontend/**`: `npm ci`, `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test` (client unit tests), `npm run build`.
- The existing `database.yml` (SQL smoke test) is unchanged.

## Database rules and API errors

This feature has no business endpoint. It owns the mechanism: any rule raised by `raise_rule` or any named constraint → HTTP 409 with `error.code` = the rule id. Its own tests provoke one rule of each kind:

| Kind | Rule id used in the test | Provoked by |
|---|---|---|
| Rule function, immediate | `membership_exclusive` | Active enrollment for a user who teaches the class |
| Unique constraint | `uq_users_email` | Second user with the same e-mail |
| Check constraint | `ck_academic_terms_dates` | Term whose end date is not after its start date |
| Foreign key | `classes_course_id_fkey` | Delete of a course that has a class |
| Rule function, deferred to COMMIT | `enrollments_history_in_sync` | Enrollment inserted without its history row |

Other errors of the skeleton: 400 `validation_failed`, 404 `not_found`, 413 `file_too_large`, 500 `internal_error`, 503 `database_unavailable` (health only).

## Test approach

| Level | What | Where |
|---|---|---|
| Unit | `ruleIdOf` on recorded error shapes; `EnvelopeInterceptor`; `ApiExceptionFilter`; settings validation; health controller | `backend/src/**/*.spec.ts` |
| API | health up and down; envelope for object, page, 400, 404, 500; the five rule kinds; transaction rollback; seed content; reset guard | `backend/test/**` |
| Client unit | `http`: envelope unwrapped, `ApiError` on a failure, non-JSON answer; `HomePage`: the ok text and the error message | `frontend/src/shared/api/http.test.ts`, `frontend/src/app/HomePage.test.tsx` |
| System | start page shows "API: ok, database: ok" through the proxy | `e2e/tests/smoke.spec.ts` |
| Manual | clean clone to start page with a stopwatch (SC-001); CI checks on four deliberately broken pull requests | quickstart.md |

The two client unit tests are the worked example that features 002 to 012 copy: one unit-test task per user story that has client tasks, written before the client code of that story.

## Complexity Tracking

No violation of the constitution; nothing to justify.

## Open questions

None. The six questions of the draft were answered on 14 Nov 2026; see below.

## Decisions of 14 Nov 2026

From `Questions_Human.md`, section E. One answer changes the design:

- **Client unit tests (E8; open question 5 of the draft).** The web client gets unit tests with Vitest and React Testing Library, which the constitution now lists. This feature installs and wires them (D9: dependencies, the `test` block of `vite.config.ts`, `src/test/setup.ts`, `src/test/render.tsx`, the script `test`), adds the step "unit tests" to `frontend.yml` (D10) and writes two tests as the worked example (`http.test.ts`, `HomePage.test.tsx`). Tasks T061 and T062 are new; T042, T045, T055 and T057 changed.

Answered as assumed, no change to the design:

- E3: a refusal by a business rule answers 409 with the rule id (D4).
- E4 (open question 2): the SQL scripts are the only source of schema changes; no Prisma migrations. `CONTRIBUTING.md` and the Database Design are corrected outside this feature.
- E5 (open question 1): `database/setup/app_role.sql` stays a separate file.
- E6 (open question 3): the Prisma model of table `classes` keeps the introspected name `classes` (D3).
- E7 (open question 4): validation errors are joined in one `message`; forms also validate in the browser (D5).
- E9 (open question 6): Node.js 24 LTS.
