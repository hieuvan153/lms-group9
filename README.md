# LMS — Online Learning & Assessment System

Web application for university courses: class setup and enrollment, learning materials, question banks, online exams with automatic grading, result publication and review, notifications and audit.

Software Engineering course project, Group 9. This is a **web application** (browser client + server API + PostgreSQL). A native mobile app is outside the MVP.

## Status

| Part | State |
|---|---|
| `database/` | Schema, business-rule triggers, views and a self-checking smoke test for PostgreSQL 18. Proposed design, pending team review. |
| `backend/` | NestJS + Prisma with shared sign-in/access control and learning-materials endpoints, tested against PostgreSQL. See [materials setup and integration](docs/api/learning-materials.md). |
| `frontend/` | React + TypeScript + Vite class/roster, materials, sign-in and account screens with unit tests. |
| `docs/` | Sprint 0 documents and the Sprint 1 drafts: SRS v1 with use case specifications, architecture, test plan, UI sketches, and version 1 of the UML diagrams and the ERD in [docs/design/](docs/design/README.md). Index in [docs/README.md](docs/README.md). |

## Repository layout

```
.
├── database/            SQL schema (01 → 02 → 03), ERD, design document, tests
├── docs/                Design diagrams and notes; requirements, architecture, API and reports
├── specs/               Feature specifications, plans and task lists (Spec Kit), one folder per feature
├── .specify/            Spec Kit templates and the project constitution
├── .github/             Pull request and issue templates, CI workflows
├── docker-compose.yml   Local PostgreSQL 18, database setup, API and HTTPS proxy with the client
├── .env.example         Environment variables; copy to .env
└── CONTRIBUTING.md      Branching, pull requests, reviews, Definition of Done
```

`backend/` and `frontend/` exist. The remaining feature modules are filled by their owners according to `specs/`.

## Getting started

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
