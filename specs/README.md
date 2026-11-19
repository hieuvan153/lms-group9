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

All twelve folders are written. 001 to 004 (Sprint 1) are under review; 005 to 012 (Sprints 2 and 3) are first drafts for the Product Owner. Open questions for the Product Owner and the Scrum Master are collected in `Questions_Human.md` at the repository root; how each member uses these folders is in `docs/process/working-with-specs.md`.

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
  src/shared/ui/             shadcn/ui components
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

**Tasks.** Format `- [ ] T001 [P] [US1] Description with file path`. `[P]` means it can run in parallel with its neighbours. Every task ends with how to verify it. Tests come before the code they test.
