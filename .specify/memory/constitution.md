# LMS Group 9 Constitution

Rules for every specification, plan, task list and line of code in this repository. They apply to people and to coding agents alike.

## Core Principles

### I. Requirements come first (NON-NEGOTIABLE)

The agreed documents are the source of truth: the SRS (`docs/requirements/`), the business rules BR1–BR23 (`docs/requirements/business-rules.md`) and function codes, and the database scripts in `database/`.

- A spec states which user stories (US-x.y), use cases (UC-n), business rules (BR) and plan tasks it implements.
- A spec, plan or task MUST NOT contradict those documents. If something is missing or unclear, mark it `[NEEDS CLARIFICATION: question]` and ask the Product Owner; do not guess silently.
- A change to something already agreed follows the change control in `CONTRIBUTING.md`.

Reason: seven people build in parallel; one written truth keeps them consistent.

### II. The database guards data, the application guards access

- Rules about data (uniqueness, state transitions, history, deadlines) are enforced in PostgreSQL by the constraints and triggers of `database/01_schema.sql` and `02_business_rules.sql`. Application code relies on them and maps each rule name raised by the database to a clear API error; it does not re-implement them differently.
- The SQL scripts are the only source of schema changes. `prisma db push` and generated migrations are not used; the Prisma schema is introspected from the database.
- Every request is authorized on the server by role, class membership or teaching assignment, and publication state. Hiding a control in the client is never enough. A refused request does not reveal whether the resource exists.
- Admin never reads answer keys, student responses or grades unless a rule says so.

Reason: autosave, submit and the auto-submit job run concurrently; only the database can make them safe. Access rules are the main security risk of the product.

### III. Simplicity first

- Write the minimum code that makes the acceptance scenarios pass. No feature, option, abstraction or library that the current story does not need.
- One NestJS application (modular monolith), one PostgreSQL database, one React client. No queue, cache server, WebSocket, microservice or second database unless a measured problem requires it and the plan records why.
- Every new dependency is justified in `plan.md`.
- If 200 lines can be 50, write 50.

Reason: a seven-person student team must understand and explain all of it.

### IV. Think before coding

- State assumptions in the spec's Assumptions section. If two readings are possible, write both and get a decision.
- If a simpler approach exists, say so in the plan before starting.
- When something is confusing, stop and name it; do not hide it inside the code.

### V. Surgical changes

- A change touches only what its task needs. No drive-by refactoring, reformatting or renaming.
- Match the style that is already there.
- Remove what your own change made unused; report other dead code instead of deleting it.
- Every changed line traces to a task in `tasks.md`.

### VI. Goal-driven, test-first work

- Every user story has acceptance scenarios (Given / When / Then) that can be run. A task is a goal with a check: "do X → verify by Y".
- Tests for a story are written before its implementation and fail first.
- Test levels: unit (services and policy, coverage goal 80%; client logic such as form validation and data hooks), integration (API with Supertest against a real PostgreSQL; database smoke test), system (Playwright journeys), acceptance (Product Owner with the checklist).
- Each rule has at least one allowed and one refused case. Access rules are tested per role.

## Technical Constraints

- Stack: TypeScript everywhere; React + Vite + TanStack Query + shadcn/ui; NestJS + Prisma; PostgreSQL 18; Docker Compose with Caddy. Tests: Jest, Supertest, Vitest with React Testing Library (web client), Playwright, k6.
- Structure: API modules `auth`, `policy`, `admin`, `classes`, `materials`, `assessments`, `attempts`, `results`, `notifications` and the shared `prisma` package, with one-way dependencies as in `docs/architecture/architecture.md`. Client folders `app` → `features/<module>` → `shared`.
- Sign-in: university Microsoft account (OpenID Connect) for students and lecturers; local password (Argon2) only for Admin and test accounts. Server-side sessions with an HttpOnly cookie; CSRF protection on state-changing requests.
- Time: the server clock decides. Deadlines, release times and publication times are never taken from the client.
- Performance target: 30 students taking one exam at the same time; 150–200 is a stretch goal.
- Language: code, comments, commit messages, specs and API in English. User-facing text in English for the MVP.
- Secrets live in `.env` only. No real student data in the repository.

## Development Workflow

- One Trello card per task. Branch → pull request → automatic checks → one approving review → squash merge (`CONTRIBUTING.md`). Changes to sign-in, permissions, grading or `database/` also need the Tech Lead or the database owner.
- For each feature: `spec.md` is approved by the Product Owner, `plan.md` by the Tech Lead, before any code. `tasks.md` is the list the developers work from.
- A feature is done when it meets the Definition of Done in `docs/process/definition-of-done.md`.
- Coding agents: an agent that writes, changes or reviews code loads the skill `karpathy-guidelines`, which restates principles III to VI for the agent. An agent that designs, builds or reviews a screen uses the skill `evon:ui-ux` and follows `DESIGN.md` at the repository root, where the decisions about the look of the client are recorded. A skill never overrides a spec, a contract or this constitution; how the team uses the two skills is in `docs/process/working-with-specs.md`, section 3.
- Baselines are git tags created after each sprint review.

## Governance

This constitution overrides habits and personal preference. A plan that breaks a principle records the reason in its Complexity Tracking table and needs the Tech Lead's approval. Amendments are made by pull request, reviewed by the Product Owner and the Tech Lead, with the version and date updated below.

**Version**: 1.2.0 | **Ratified**: pending team review | **Last Amended**: 2026-11-22
