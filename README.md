# LMS — Online Learning & Assessment System

Web application for university courses: class setup and enrollment, learning materials, question banks, online exams with automatic grading, result publication and review, notifications and audit.

Software Engineering course project, Group 9. This is a **web application** (browser client + server API + PostgreSQL). A native mobile app is outside the MVP.

## Status

| Sprint | State |
|---|---|
| Sprint 0 — Feasibility & preparation | Documents are in [docs/](docs/README.md): feasibility report, stakeholder analysis, requirements outline, product backlog, Definition of Done. Drafts until the team review confirms them. |
| Sprint 1 — Foundation & class setup | In progress. SRS v1, architecture, UML diagrams, ERD and the database scripts are under team review and arrive by pull request. |
| Later sprints | Not started. |

## Repository layout

```
.
├── docs/                Project documents, one folder per kind (see docs/README.md)
├── .github/             Pull request and issue templates
└── CONTRIBUTING.md      Branching, pull requests, reviews
```

`database/`, `backend/` and `frontend/` are added in Sprint 1; do not create empty placeholders.

## Working together

Read [CONTRIBUTING.md](CONTRIBUTING.md) before your first change. In short: nobody pushes to `main`; every change goes through a feature branch and a reviewed pull request.

## Security

Never commit `.env`, passwords, API keys, session secrets, database dumps with real data, or uploaded files.
