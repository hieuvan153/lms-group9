# LMS — Online Learning & Assessment System

Web application for university courses: class setup and enrollment, learning materials, question banks, online exams with automatic grading, result publication and review, notifications and audit.

Software Engineering course project, Group 9. This is a **web application** (browser client + server API + PostgreSQL). A native mobile app is outside the MVP.

## Status

State of `main` on 24 Dec 2026: the release candidate for `v1.0`. All 12 features (001 to 012) are merged.

- **Tests:** 712 backend unit tests, 917 API tests and 635 frontend tests pass, plus Playwright journeys in Chrome, Firefox and Edge.
- **Acceptance checklist:** 245 of 247 lines pass, none fail and 2 are open ([checklist](docs/testing/acceptance-checklist-sprint-3.md)).
- **Acceptance:** accepted with conditions on 29 Dec 2026, on commit `f54c598` ([acceptance report](docs/testing/acceptance-report.md)).
- **Still open:** the restore on a second machine, the test with first-time users (NFR8), sign-in with a real university Microsoft account (tested with a stub only) and the `v1.0` tag. The final presentation is on 31 Dec 2026.

The [final report](docs/reports/final-report.md) has the details, the known limits and the open bugs.

| Part | State |
|---|---|
| `database/` | Schema, business-rule triggers, views and seed data for PostgreSQL 18, applied by the `db-setup` service; a self-checking smoke test. See [database/README.md](database/README.md). |
| `backend/` | NestJS + Prisma API with sign-in and access control, classes and enrollment, learning materials, question banks (including retirement and archiving), assessment setup and publishing, exam taking, automatic grading, result publishing and export, review requests, regrading and exceptions, notifications, announcements, progress, participation, deadline reminders, the audit log, and backup (the restore is `scripts/restore.sh`). |
| `frontend/` | React + TypeScript + Vite client with the screens of the three roles (Student, Lecturer, Admin), served by the `proxy` service over HTTPS. |
| `e2e/` | Playwright browser journeys and a k6 load test. |
| `docs/` | SRS versions 1 to 3, architecture, UML and ERD (version 3, as built), test plans, reports and acceptance checklist of Sprints 1 to 3, the [final report](docs/reports/final-report.md), and the [user guide](docs/reports/user-guide.md) and [installation guide](docs/reports/installation-guide.md). Index in [docs/README.md](docs/README.md). |

## Repository layout

```
.
├── backend/             NestJS + Prisma API, unit and API tests, database seed script
├── frontend/            React + TypeScript + Vite web client, unit tests, Caddy HTTPS proxy
├── database/            SQL schema (01 → 02 → 03), ERD, design document, seed fixtures, smoke test
├── e2e/                 Playwright browser journeys and k6 load test
├── scripts/             Operational and check scripts (`restore.sh`, traceability, data dictionary)
├── backups/             Local backup target mounted into the API container (backup folders are git-ignored)
├── docs/                SRS, architecture, UML/ERD diagrams, test plans/reports, user & installation guides
├── specs/               Feature specifications, plans, tasks and quickstarts (Spec Kit)
├── .specify/            Spec Kit templates and the project constitution
├── .github/             Pull request and issue templates, CI workflows
├── docker-compose.yml   Local PostgreSQL 18, database setup, API and HTTPS proxy with the client
├── .env.example         Environment variables; copy to .env
└── CONTRIBUTING.md      Branching, pull requests, reviews, Definition of Done
```

Each feature is specified in `specs/<number>-<name>/` (spec, plan, tasks, quickstart) and built in `backend/`, `frontend/` and `database/`.

## Getting started

- To install and run the whole system, load the demo data, make a backup and restore it, follow the [installation guide](docs/reports/installation-guide.md).
- To learn what a Student, a Lecturer and an Admin can do in the system, read the [user guide](docs/reports/user-guide.md).

The steps below are the short version for developers.

### 1. Clone

```bash
git clone <repository-url>
cd <repository-folder>
cp .env.example .env    # then set your own POSTGRES_PASSWORD and APP_DB_PASSWORD
```

### 2. Start a database

The schema needs **PostgreSQL 18** (it uses `uuidv7()`).

With Docker:

```bash
docker compose up -d db db-setup
docker compose wait db-setup
```

The `db-setup` service applies the schema, business rules and views if they are missing and configures the application role. Run `docker compose logs db-setup` to see the result.

For the whole system, run `docker compose up -d --build`. It also starts the API and the `proxy` service (Caddy with the built client, `frontend/Dockerfile` and `frontend/Caddyfile`). Open `https://localhost` and accept the local certificate once; `curl -k https://localhost/api/health` checks the API through the proxy. For the API without the proxy, run `docker compose up -d --build db db-setup api`. See the [skeleton quickstart](specs/001-project-skeleton/quickstart.md#a-clean-clone-to-running-system-story-1) for the full-stack checks.

Without Docker, on a local PostgreSQL 18:

```bash
createdb lms
psql -d lms -v ON_ERROR_STOP=1 -f database/01_schema.sql
psql -d lms -v ON_ERROR_STOP=1 -f database/02_business_rules.sql
psql -d lms -v ON_ERROR_STOP=1 -f database/03_views.sql
```

### 3. Check the database

```bash
psql -d lms -v ON_ERROR_STOP=1 -f database/tests/smoke_test.sql
```

The test runs in one transaction and rolls back, so it leaves no data. More detail in [database/README.md](database/README.md).

## Working together

Read [CONTRIBUTING.md](CONTRIBUTING.md) before your first change. In short: nobody pushes to `main`; every change goes through a feature branch and a reviewed pull request.

## Security

Never commit `.env`, passwords, API keys, session secrets, database dumps with real data, or uploaded files. `.env.example` holds names and safe placeholders only.
