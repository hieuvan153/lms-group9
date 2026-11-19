# Research: Project skeleton

Only decisions that had a real alternative. The stack itself (TypeScript, NestJS, Prisma, PostgreSQL 18, React with Vite, TanStack Query, shadcn/ui, Caddy, Docker Compose, Jest, Supertest, Vitest with React Testing Library, Playwright) is fixed by the constitution and is not discussed.

## R1. How the SQL scripts reach the database

- **Decision**: one Node script, `backend/scripts/db-setup.ts`, applies `01` → `02` → `03` when table `users` is missing and then runs `database/setup/app_role.sql`. Docker runs it as the one-off `db-setup` service; CI, the Jest global set-up and developers run the same script (`npm run db:setup`, `npm run db:reset`).
- **Rationale**: the architecture asks for a one-off job (section 5.2). Tests and CI need the same step on a second database (`lms_test`), and Windows laptops have no `psql`. One implementation avoids two ways of loading the schema that could drift apart.
- **Alternatives considered**: keep the `docker-entrypoint-initdb.d` mounts (runs only on an empty volume, cannot reset, cannot serve the test database, is not the job the architecture names); a shell script with `psql` in a `postgres` container (works in Docker only, so tests would need a second implementation); Prisma migrations (forbidden by Constitution II).

## R2. Names in the Prisma schema

- **Decision**: keep the names that `prisma db pull` produces: models and enums named exactly like the tables and types (`users`, `classes`, `enrollment_status`). Only the generator and datasource blocks are written by hand.
- **Rationale**: `specs/README.md` says the schema is "introspected from the database, never edited by hand". With unchanged names the CI check is a plain `git diff` after `prisma db pull`, and a name in code is the name in the SQL, in the design documents and in the error messages.
- **Alternatives considered**: PascalCase models with `@@map` (the Database Design suggests `CourseClass` for `classes`): nicer TypeScript, but it is hand editing that every re-introspection must preserve and reviewers must check; rejected as not needed.

## R3. Repository packaging

- **Decision**: three independent npm packages (`backend/`, `frontend/`, `e2e/`), each with its own lockfile; no root `package.json`.
- **Rationale**: the packages share no code. Independent packages keep the Docker builds and the two CI workflows simple and need no extra tool.
- **Alternatives considered**: npm workspaces (one install, but hoisting changes how the Docker images are built and adds a root package for no shared code); pnpm or Turborepo (a new tool for seven people to learn, Constitution III).

## R4. Seed as a TypeScript script with data files

- **Decision**: `backend/scripts/seed.ts` loads `database/seed/seed-data.json` and the PDFs in `database/seed/files/`. Passwords come from `SEED_PASSWORD` and `SEED_TEMP_PASSWORD`.
- **Rationale**: local passwords must be stored as Argon2 hashes, which plain SQL cannot compute, and no password or hash of a known password may be committed. The data stays under `database/` as the layout in `specs/README.md` says; the script lives where its dependencies (Prisma client, argon2) are installed. The Jest global set-up imports the same function.
- **Alternatives considered**: `seed.sql` with precomputed hashes (puts password hashes in the repository and cannot place the material files in the volume); creating the data through the API (the API does not exist yet, and features 002 to 004 need the data for their own tests).

## R5. Test database strategy

- **Decision**: one reset and one seed load per Jest run on a database whose name ends in `_test`; tests run in band, read the seed rows, and change only rows they create through `test/helpers/factories.ts` with unique codes.
- **Rationale**: the test plan requires real PostgreSQL ("everything else runs on the real components"). Many tables refuse DELETE and several rules fire only at COMMIT, so neither cleaning up after a test nor wrapping a test in a rolled-back transaction works: a rolled-back transaction would never run the deferred rules that the tests are about.
- **Alternatives considered**: transaction rollback per test (hides COMMIT-time rules, and the services open their own transactions); reset before every test file (about 2 seconds of schema load per file, slow with many files); Testcontainers (a new dependency when Compose and the CI service already provide PostgreSQL).

## R6. Reading the settings

- **Decision**: `@nestjs/config` loads `../.env` outside Docker; `backend/src/config/env.ts` validates the values with class-validator at start.
- **Rationale**: class-validator is already required for the DTOs, so validation needs no second library; `@nestjs/config` is the standard NestJS way to read an `.env` file and gives one typed place for settings.
- **Alternatives considered**: reading `process.env` across the code (no single list, no start-up check); Joi or Zod for validation (a second validation library).

## R7. How the rule name is read from a database error

- **Decision**: `ruleIdOf(error)` looks for the `[rule_id]` message prefix of `raise_rule`, then for the constraint name of the driver error, then for the quoted constraint name in the message text. The function is written after a test has recorded the real error objects for the five kinds of refusal.
- **Rationale**: `02_business_rules.sql` puts the rule name in three places (CONSTRAINT, DETAIL and the start of MESSAGE) so that any client can read it. Which of the three Prisma exposes depends on the error class it chooses (known request error for unique and foreign key, unknown request error for a trigger exception) and on the driver adapter; recording first avoids guessing.
- **Alternatives considered**: mapping Prisma error codes only (`P2002`, `P2003`): they do not cover trigger exceptions and CHECK constraints; a table that lists every rule with its own handler: unnecessary, because the convention is one status (409) and code = rule id.

## R8. Local HTTPS

- **Decision**: Caddy serves `${SITE_ADDRESS}` (default `localhost`) with its internal certificate authority.
- **Rationale**: the session cookie of feature 002 is `Secure`, and the architecture draws HTTPS between browser and proxy. Caddy issues a local certificate with no set-up.
- **Alternatives considered**: plain HTTP on the laptop (the cookie flag would differ between development and demo, and Microsoft sign-in accepts plain HTTP only for `localhost`); a public certificate (the demo laptop has no public name).

## R9. Routing library for the client

- **Decision**: React Router, with one `routes.tsx` per feature folder composed in `app/router.tsx`.
- **Rationale**: the architecture puts "routing, layout per role, sign-in redirect" in `app`; a router is needed and React Router is the most widely used one for a Vite single-page client. Per-feature route files let seven people add screens without editing the same file.
- **Alternatives considered**: TanStack Router (type-safe, but a second new library to learn besides TanStack Query); hand-written routing on `location` (more code than the dependency saves).

## R10. Set-up of the client unit tests

- **Decision** (after the answer of 14 Nov 2026 that the client gets unit tests): Vitest is configured in the `test` block of `frontend/vite.config.ts` and runs in the `jsdom` environment; React Testing Library renders the components, with the matchers of `@testing-library/jest-dom` and the typing and clicking of `@testing-library/user-event`. A component test replaces the request helper `shared/api/http` with `vi.mock`.
- **Rationale**: Vitest reads the Vite configuration of the client, so TypeScript, JSX and path aliases work in tests without a second build set-up. `jsdom` is the environment the React Testing Library documentation uses. All data of a screen passes through `http`, so replacing that one module is enough to test a form or a hook without a server.
- **Alternatives considered**: Jest for the client as well (one runner in the repository, but it needs its own transform set-up for the Vite client; the constitution names Vitest); `happy-dom` (faster, less complete than `jsdom`); a mock server library such as Mock Service Worker (a further dependency for something `vi.mock` on one module already does); testing client logic only through Playwright (the draft; rejected by the decision of 14 Nov 2026).
