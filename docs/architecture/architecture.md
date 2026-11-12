# System Architecture

How the LMS is built and deployed. The end-to-end pipelines and the reasons for each technology are in the "Pipeline & Tech stack" tab of the team document; this page states the structure the code must follow.

## 1. Overview

A three-tier web application deployed on one machine.

```
Browser (React SPA)
      │  HTTPS, JSON, session cookie
Reverse proxy (Caddy) ── serves the built frontend
      │
API (NestJS, one process, modules BP1–BP7)
      │                         │
PostgreSQL 18              File storage (Docker volume)
```

External dependency: Microsoft Entra ID, used only for sign-in of students and lecturers.

## 2. Components and responsibilities

| Component | Technology | Responsible for | Not responsible for |
|---|---|---|---|
| Web client | React, TypeScript, Vite, TanStack Query, shadcn/ui | Screens per role, forms, showing save status and time left | Deciding permissions or deadlines |
| Reverse proxy | Caddy | Serving the built client, forwarding `/api` to the API | Any business logic |
| API | NestJS on Node.js, Prisma | Authentication, permission checks, validation, business rules, scheduled auto-submit, audit logging | Rendering pages |
| Database | PostgreSQL 18 | Persisting data; keys, constraints and the cross-table rules listed in Database Design | Permissions (who may do what) |
| File storage | Docker volume, read through the API | Material files | Access decisions; every download goes through the API |
| Identity provider | Microsoft Entra ID (OpenID Connect) | Proving who a student or lecturer is | Deciding what they may do in the LMS |

## 3. API structure

One NestJS application, a modular monolith. Each module owns its controllers, services and tests.

| Module | Covers |
|---|---|
| auth | Microsoft sign-in, local login, sessions, password change |
| policy | Shared permission checks by role, class, assignment and publication state |
| admin (BP7) | Accounts, roles, audit log, backup |
| classes (BP1) | Courses, terms, classes, teaching assignments, enrollments, roster import |
| materials (BP2) | Materials, versions, publications, file download |
| assessments (BP3) | Question banks, questions, assessments, approval, publication |
| attempts (BP4) | Attempts, responses, exceptions, auto-submit job |
| results (BP5) | Grading, results, review requests, regrading, export |
| notifications (BP6) | Announcements, notification events, progress |

Rules for every module: controllers validate input and call a service; services call `policy` before touching data; multi-step changes run in one database transaction; an error raised by a database rule is mapped to a clear API error.

## 4. Authentication and sessions

- Students and lecturers: OpenID Connect authorization code flow with Microsoft. The API receives the verified email, looks up the LMS account, and creates a session only if the account exists and is active.
- Admin and test accounts: email and password, stored as an Argon2 hash.
- Both paths end in the same server-side session, stored in PostgreSQL. The browser holds only a session id in an HttpOnly, SameSite cookie. State-changing requests carry a CSRF token.
- Suspending an account or revoking a role takes effect on the next request because the session is checked on the server each time.

## 5. Deployment

Docker Compose starts four containers: proxy, API, database, and a one-off job that applies the database scripts. Material files and database data live in named volumes. The same compose file runs on a developer laptop and on the demo laptop. Secrets (session secret, Microsoft client secret, database password) come from an `.env` file that is not committed.

## 6. Decisions and their reasons

| Decision | Reason |
|---|---|
| One API process, not microservices | Seven people, one deployment target, 30 concurrent users |
| Server-side sessions, not JWT | Suspension and role changes must take effect at once |
| Rules that span tables are enforced in the database | Autosave, submit and the auto-submit job run concurrently; the database is the only place that sees all of them |
| Files served through the API | A direct link must not bypass the permission check |
| Polling for notifications, no WebSocket | Simpler, and enough at this load |
