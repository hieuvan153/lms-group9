# Feature specifications

One folder per feature, written with Spec Kit (`.specify/`, skills in `.claude/skills/speckit-*`). Each folder holds `spec.md` (what and why), `plan.md` (how), `data-model.md`, `contracts/` (API), `quickstart.md` (how to check it by hand) and `tasks.md` (the ordered work list). The rules for all of them are in `.specify/memory/constitution.md`.

Status of every document here: draft until the Product Owner (spec) and the Tech Lead (plan) approve it.

## Features

| # | Feature | Sprint | Plan task | Stories | API module |
|---|---|---|---|---|---|
| 001 | Project skeleton | 1 | 1.7 | – | all (empty) |
| 002 | Sign-in and access control | 1 | 1.10 | US-7.1–7.4 | auth, policy, admin |
| 003 | Classes and enrollment | 1 | 1.11 | US-1.1–1.5 | classes |
| 004 | Learning materials | 1 | 1.12 | US-2.1–2.3 | materials |
| 005 | Question bank | 2 | 2.7 | US-3.1–3.3 | assessments |
| 006 | Assessment setup and publishing | 2 | 2.8 | US-3.4–3.8 | assessments |
| 007 | Exam taking | 2 | 2.9 | US-4.1–4.4 | attempts |
| 008 | Automatic grading | 2 | 2.10 | US-5.1 | results |
| 009 | Result publishing and export | 3 | 3.6 | see spec | results |
| 010 | Review requests, regrading and exceptions | 3 | 3.7 | see spec | results, attempts |
| 011 | Notifications and progress | 3 | 3.8 | US-6.1–6.4 | notifications |
| 012 | Audit log and backup | 3 | 3.9 | US-7.5–7.6 | admin |

All twelve folders are written. 001 to 004 (Sprint 1) are built on `main`; the tasks still open there are mostly the Playwright journeys (see "As built after Sprint 1" below). 005 to 008 (Sprint 2) were revised on 22 Nov 2026 against the Sprint 1 code and approved by the Product Owner and the Tech Lead on 24 Nov 2026, the day SRS version 2 was accepted, so their code tasks can start; 009 to 012 (Sprint 3) are first drafts. Open questions for the Product Owner and the Scrum Master are collected in `Questions_Human.md` at the repository root; how each member uses these folders is in `docs/process/working-with-specs.md`.

Business rules, stories, acceptance criteria and tests are linked by ids; see "Traceability" at the end of this file and the generated [`traceability.md`](traceability.md).

Scope of Sprint 2, decided at the sprint planning of 22 Nov 2026 (`Questions_Human.md` F1, F2, F10): three stories move to Sprint 3, namely 005 story 4 (retire a version), 005 story 5 (archive a question) and 006 story 5 (US-3.8, replace a published assessment); their tasks carry the mark `(Sprint 3)`. The question type "multiple answers" stays in Sprint 2 if the schema change SCR-1 is merged by 27 Nov 2026. No code task of 005 to 008 starts before SRS version 2 gives their use cases a number.

Order of work inside a sprint follows the "Depends on" line at the top of each `tasks.md`.

## Conventions shared by all features

**Repository layout** (created by feature 001):

```
backend/                     NestJS application
  src/<module>/              controller, service, dto/, tests next to the code (*.spec.ts)
  src/prisma/                Prisma client, transaction helper, database error mapping
  test/                      API tests (Supertest), one folder per module
  prisma/schema.prisma       introspected from the database, never edited by hand
frontend/                    React application (Vite)
  src/app/                   routing, layouts, sign-in redirect
  src/features/<module>/     screens, forms, data hooks
  src/shared/api/            HTTP client, TanStack Query setup
  src/components/ui/         basic components: badge, button, card, input, table
  src/shared/ui/             Dialog, FormField (with ErrorBanner, DialogActions), PageHeader, StatusBadge, format
e2e/                         Playwright journeys
database/                    SQL scripts (source of the schema), smoke test, seed data
```

**API.** REST over HTTPS, JSON, prefix `/api`. Resource names are plural nouns in kebab-case; ids are UUIDs. Lists are paginated with `page` and `limit` (default 20, maximum 100).

Response envelope:

```json
{ "success": true, "data": { }, "error": null, "meta": { "total": 0, "page": 1, "limit": 20 } }
```

`meta` appears only on lists. On failure `success` is false, `data` is null and `error` is `{ "code": "…", "message": "…" }`.

**Status codes.** 200 read or update, 201 created, 204 no content, 400 invalid input, 401 no session, 403 not allowed (also used when the resource exists but the user may not know it), 404 not found for resources the user may see, 409 a business rule refused the change, 413 file too large, 422 a file's content is invalid.

**Database rules to API errors.** A rule raised by `raise_rule(rule_id, message)` or a named constraint becomes HTTP 409 with `error.code` equal to the rule id (for example `attempts_limit`). The mapping lives in one place, `backend/src/prisma/`. Each plan lists the rule ids its endpoints can raise.

**Authorization.** `SessionGuard` on every route except sign-in; `RolesGuard` for the role; the service asks `policy` for class membership, teaching assignment and publication state before reading or writing. Each contract states who may call each endpoint.

**Validation.** DTO classes with class-validator at the controller; no validation logic in the client only.

**Transactions.** A change that writes more than one table runs in one transaction through the `prisma` package.

**Time.** Use the database clock for deadlines and publication times; never a client value.

**Tests.** Unit tests beside the code (backend `*.spec.ts` with Jest; web client `*.test.ts` and `*.test.tsx` next to the code under `frontend/src/` with Vitest and React Testing Library, run with `npm test` in `frontend/`, for client logic only: form validation, data hooks, rendering by role or state); API tests in `backend/test/<module>` against a PostgreSQL loaded from `database/` plus seed data; Playwright journeys in `e2e/`. Every endpoint has an allowed case and a refused case per role.

**Data of the journeys** (stated 23 Nov 2026). Unit and API tests build their own rows with the factories and never change a seed row. The journeys are different: they follow the quickstart parts, sign in with the seed accounts and change seed rows. So each journey file reloads the seed before its first step (`reloadSeed()` in `e2e/helpers/seed.ts`, which runs the reset of the quickstart of feature 001, part B step 7, against the database of the running stack), brings itself to the state its quickstart part starts from when that part continues an earlier one, and the journeys run with one worker, because they share one database. A journey never relies on what another journey file left behind.

**As built after Sprint 1** (22 Nov 2026). The Sprint 1 code settled some names that the specs written before it had guessed. A plan or task list of a later feature uses these:

- *Test factories* (`backend/test/helpers/factories.ts`): named `createX`, first argument the database client (`db: Prisma.TransactionClient`), then one options object; they return the Prisma row. New factories follow this form; where a task shows positional arguments, they are the fields of the options object. A factory user can sign in with `loginAs(app, email, password)` only when it was created with a `passwordHash`.
- *Guards and policy*: `SessionGuard` and `RolesGuard` are global; a controller only adds `@Roles(...)` (any of the roles), or leaves it off when the service decides. Services ask `ClassPolicy.classRoleOf(user, classId)` (`'responsible' | 'supporting' | 'student' | null`) and refuse with `notAllowed()`.
- *Errors*: `ApiError`, `notAllowed`, `notFound`, `ruleRefused`, `unprocessable` in `backend/src/common/api-error.ts`; `ruleIdOf` in `backend/src/prisma/db-error.ts`; messages in `backend/src/prisma/rule-messages.ts`.
- *Client routes*: `frontend/src/app/router.tsx` is written by hand. A feature exports its routes from `features/<module>/routes.tsx` (class tabs as a `classRoutes` array), and the same task adds them to `router.tsx`; nothing is picked up automatically. `RequireRole` takes one `role`.
- *Navigation*: `frontend/src/app/AppLayout.tsx` has two blocks of `NavLink`s (Admin; lecturer and student together) and the breadcrumb texts. A new menu entry is a `NavLink` in the right block, shown by role.
- *Client components*: the client does not use shadcn/ui or Radix. Screens are built from `components/ui`, `shared/ui` and plain HTML form controls (`select`, radio, check box). The look of new screens is decided as described in `docs/process/working-with-specs.md`, section 3, and recorded in `DESIGN.md`.
- *Data hooks*: `features/<module>/api.ts` with TanStack Query over `shared/api/http`; `http` throws `ApiError(status, code, message)`; messages are shown with `getErrorMessage` (`shared/ui/format.ts`).
- *Playwright* (built 28 Nov 2026 by 001 T004 and T056, 002 T016, 003 T006): `e2e/package.json` (`@playwright/test` 1.56.1, `npm test`), `e2e/playwright.config.ts` ("How to run" and the `E2E_*` variables at its top), `e2e/helpers/sign-in.ts` (`signInLocal(page, email, password)`), `e2e/helpers/seed.ts` (`accounts`, `classes`, `rostersDir`, `seedPassword()`, `seedTempPassword()`, `reloadSeed()`). CI runs no journey yet.
- *Environment variables*: a new variable is added in `backend/src/config/env.ts`, `.env.example`, `backend/test/helpers/global-setup.ts` and the `environment` list of the service `api` in `docker-compose.yml` (Compose passes only the variables listed there).

**Tasks.** Format `- [ ] T001 [P] [US1] Description with file path`. `[P]` means it can run in parallel with its neighbours. Every task ends with how to verify it. Tests come before the code they test.

## Traceability

Every behaviour can be followed in both directions along one chain:

```
business rule            user story                 acceptance criterion          test                      code
BR16                 →   003 / US3 (US-1.3)     →   AC-003-US3-03             →   tasks.md test table   →   module named in plan.md
docs/requirements/       specs/003-…/spec.md        same file, in the story       specs/003-…/tasks.md
business-rules.md
```

`specs/traceability.md` holds the whole chain in one place: per business rule the stories and criteria that depend on it, and per criterion its rules and tests. It is **generated**; never edit it by hand.

```bash
python scripts/spec_trace.py           # regenerate specs/traceability.md
python scripts/spec_trace.py --check   # what CI runs: format, ids, rule names, file up to date, ids in test files exist
python scripts/spec_trace.py --tests   # per feature: test files named in tasks.md that do not exist, criteria whose id no test carries
```

**Business rules.** BR1 to BR23 are defined only in `docs/requirements/business-rules.md`. Other documents name a rule by its id. The line `**Business rules**` at the top of a spec lists every rule that the criteria of that feature cite.

**Acceptance criteria.** Each acceptance scenario of a story is one line:

```
3. **AC-003-US3-03** **Given** … **When** … **Then** … (T-1.3-1) **Rules:** BR16.
```

- The id is `AC-<feature>-US<story of the spec>-<nn>`. It is unique in the repository and **never changes and is never reused**: a new criterion gets the next number at the end of its story; a criterion that no longer applies stays in place with its id and the text "(retired on <date>: <why>)".
- `**Rules:**` names the business rules that this criterion checks, in ascending order, or `none` when it checks a requirement that is not a business rule (input validation, a technical guarantee). A criterion cites a rule only when its Then-part would be wrong if the rule were different.
- `(T-x.y-n)` is the case of the test plan in `docs/testing/` that covers the criterion, when there is one.

**Tests.** The table "Acceptance scenarios and their tests" at the end of each `tasks.md` has one row per criterion id with the tests that prove it. A new or changed test names its criterion in its title, so that a failing test points at the criterion directly:

```ts
it('AC-002-US1-12 locks local sign-in for an e-mail after 5 failures', …)
```

Tests written before 19 Nov 2026 are found through the table; they get the id in their title when they are next touched. On 22 Nov 2026 no test of Sprint 1 on `main` carried an id yet, and the tables of 002 to 004 still named test files that were merged into other files; feature 002 is the first to be corrected (its tests get their ids and its table the real titles in the pull request that adds `spec_trace.py --tests`). From Sprint 2 on: a test is written with the id in its title from the start, and the pull request that adds, renames or merges a test file corrects the row of the table in the same commit.

### When a business rule changes or turns out to be wrong

One rule is shared by several stories (BR16 is checked by 14 stories of 6 features), so a fix in one place is not enough. Go down the chain:

1. Change the rule in `docs/requirements/business-rules.md` (add a dated line under "Decisions").
2. Open the rule's section in `specs/traceability.md`. It lists every feature, story and criterion that cites the rule, and the functional requirements that cite it.
3. For each listed criterion decide: still right, to be reworded (same id), or replaced (retire it, add a new id). Do the same for the listed requirements, then for `plan.md` and `contracts/api.md` of those features.
4. For each changed criterion take its tests from section 2 of `specs/traceability.md` (or the feature's `tasks.md`), change the tests first, then the code they exercise.
5. Run `python scripts/spec_trace.py`, commit the regenerated file with the change, and name the rule id in the pull request.

### When a test fails or a bug is reported

Go up the chain: the test title or the test table gives the criterion id → the criterion gives its rules → the rule's section in `specs/traceability.md` gives every other story that depends on the same rule. Then decide where the fault is:

- the code does not do what the criterion says → fix the code; the criterion and the rule stay;
- the criterion is wrong but the rule is right → fix the criterion and its tests;
- the rule itself is wrong or incomplete → follow "When a business rule changes" above, which reaches all the stories that share it.

A bug without a criterion means a criterion is missing: add it (new id, with its rules) before fixing the code.

