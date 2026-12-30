# System Architecture

How the LMS is built and deployed. The end-to-end pipelines and the reasons for each technology are in the "Pipeline & Tech stack" tab of the team document; this page states the structure the code must follow.

The page covers what the System Architecture lectures ask of an architecture: computers and networks (sections 1 and 5), interfaces and protocols (section 2), the database (sections 2 and 3), security (section 4), operations (section 6), and the software environment and testing framework (section 2.3). It contains three UML models. Each model is a diagram followed by its specification: the diagram gives the overall picture, the specification gives what is needed to implement it.

| Model | Shows | Section |
|---|---|---|
| Component diagram | The components of the system and the interfaces between them | 2 |
| Package diagram | The modules of the API, the folders of the client and the dependencies allowed between them | 3 |
| Deployment diagram | The nodes, the containers that run on them and the protocols on the connections | 5 |

Text inside the diagrams is English.

## 1. Overview

The LMS is a client–server web system with three logical layers. A layer is a functional division of the software; a tier is a layer that runs on infrastructure of its own.

| Layer | Components | Does |
|---|---|---|
| Presentation | Web client (React SPA), delivered by the reverse proxy | Screens per role, forms, save status and time left |
| Application | API (NestJS, one process): modules BP1–BP7, access control, scheduler | Authentication, permission checks, validation, business rules |
| Data | PostgreSQL 18, file storage volume | Persistent data and the rules that span tables; material files |

All server-side components (reverse proxy, API, database, file storage) are deployed on one node, the server machine. The presentation layer is served from that node and runs in the browser on the user's device. The system is therefore three layers but not three tiers: the application and data layers share one machine.

It becomes a three-tier system when the data layer moves to infrastructure separate from the API: PostgreSQL on its own server or a managed database service, and the material files on separate storage such as an S3-compatible service. The interfaces already allow this, because the API reaches the database only through SQL over TCP and the files only through the `materials` service; the connection settings and the storage adapter change, the modules do not. The step is needed when more than one API machine must share the same data, for example for the stretch goal of 150 to 200 concurrent users. The acceptance target of 30 concurrent users on one laptop does not need it.

External dependency: Microsoft Entra ID, used only for sign-in of students and lecturers.

## 2. Components and responsibilities

### 2.1 Component diagram

![Architecture 1: component diagram](../design/images/architecture-1-thanh-phan.svg)

How to read it: a rectangle with the component symbol is a component; a circle is an interface; the solid line joins an interface to the component that provides it; a dashed arrow goes from a component to an interface it uses. The components inside the API are its modules (section 3).

### 2.2 Specification

Components:

| Component | Technology | Responsible for | Not responsible for |
|---|---|---|---|
| Web client | React, TypeScript, Vite, TanStack Query, shadcn/ui | Screens per role, forms, showing save status and time left | Deciding permissions or deadlines |
| Reverse proxy | Caddy | Serving the built client, forwarding `/api` to the API | Any business logic |
| API | NestJS on Node.js, Prisma | Authentication, permission checks, validation, business rules, scheduled auto-submit and deadline reminders, audit logging | Rendering pages |
| Scheduler | Timers inside the API process | Starting the auto-submit job of the `attempts` module, so that an overdue attempt is submitted within 60 seconds (NFR3), the grading job of the `results` module, which grades submitted attempts, and the deadline reminder job of the `notifications` module, which reminds students before an assessment closes (decided on 14 Nov 2026) | Deciding whether an attempt is overdue or a reminder is due; the services and the database rules decide |
| Database | PostgreSQL 18 | Persisting data; keys, constraints and the cross-table rules listed in Database Design | Permissions (who may do what) |
| File storage | Docker volume, read through the API | Material files | Access decisions; every download goes through the API |
| Identity provider | Microsoft Entra ID (OpenID Connect) | Proving who a student or lecturer is | Deciding what they may do in the LMS |

Interfaces:

| Interface | Provided by | Used by | Protocol and content |
|---|---|---|---|
| HTTPS | Reverse proxy | Web client | HTTPS from the browser. Static files of the built client; requests under `/api` are forwarded to the API; the session cookie travels with every request |
| REST/JSON API | API | Reverse proxy, on behalf of the web client | HTTP inside the Docker network. Resources per module, JSON request and response bodies, file upload and download as binary streams, errors as JSON with a clear message |
| SQL | Database | API, only through the `prisma` package | PostgreSQL protocol over TCP port 5432. Parameterized queries; a multi-step change is one transaction |
| File I/O | File storage | API, `materials` module | Reading and writing files on the mounted volume. The files are not reachable from the network |
| OpenID Connect | Microsoft identity platform | The browser (redirect to the Microsoft sign-in page) and the API (exchange of the authorization code for tokens) | HTTPS to Microsoft Entra ID, authorization code flow (section 4) |

A component can be replaced by another one that provides the same interfaces: any current browser can run the client, the proxy can be exchanged for another HTTP server, and the database server can move to another machine without a change to the modules.

### 2.3 Software environment and testing framework

| Concern | Choice | Used for |
|---|---|---|
| Language | TypeScript | Client and API (NFR11) |
| Runtime | Node.js | The API process; build and test tools |
| Client framework | React with Vite, TanStack Query, shadcn/ui | Presentation layer |
| Server framework | NestJS; Prisma for database access | Application layer |
| Database system | PostgreSQL 18 | Data layer; scripts in `database/` |
| Packaging and deployment | Docker Compose; Caddy as reverse proxy | Section 5 |
| Unit tests | Jest | Business rules in services, permission policy |
| API tests | Jest with Supertest | Each endpoint: allowed and refused cases per role |
| Database tests | SQL smoke tests in `database/tests` | Constraints and triggers |
| End-to-end tests | Playwright | The user journeys in a real browser |
| Load tests | k6 | 30 virtual users in one exam (NFR1) |

The automated checks run on every pull request. Who runs which test and when is in the test plan.

## 3. API structure

### 3.1 Modules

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
| notifications (BP6) | Announcements, notification events, progress, deadline reminder job |

Besides the modules there are three shared packages: `prisma` (the Prisma client and the transaction helper, the only code that talks to PostgreSQL), `common` (error format, pagination, request log) and `config` (the checked settings of `.env`).

Rules for every module: controllers validate input and call a service; services call `policy` before touching data; multi-step changes run in one database transaction; an error raised by a database rule is mapped to a clear API error.

### 3.2 Package diagram

![Architecture 3: package diagram](../design/images/architecture-3-goi.svg)

How to read it: a rectangle with a tab is a package; a dashed arrow from A to B means that A may import what B exports. An arrow that starts or ends on an enclosing package applies to every package inside it.

### 3.3 Specification: coupling and cohesion

Cohesion. A feature module holds everything of one business process (controllers, services, data transfer objects, tests) and nothing of another process. `auth` and `policy` hold the two concerns that every process shares: who the user is, and what the user may do. A change to one business process therefore stays inside one module, and one team member can own a module from the screen to the database.

Coupling. Modules are joined only by the dependencies below.

| Package | May depend on |
|---|---|
| prisma | Nothing in the application |
| auth | prisma |
| policy | prisma |
| admin | auth, policy, prisma |
| classes | auth, policy, prisma |
| materials | notifications, auth, policy, prisma |
| assessments | notifications, auth, policy, prisma |
| attempts | notifications, auth, policy, prisma |
| results | notifications, auth, policy, prisma |
| notifications | auth, policy, prisma |

Rules:

1. A module is used only through the services it exports from its NestJS module. No module imports a controller or an internal file of another module.
2. Every feature module depends on `auth` (session guard, current user) and on `policy` (permission checks). `auth` and `policy` never depend on a feature module. `policy` reads roles, teaching assignments, enrollments and publication state through `prisma`, so it needs no feature module to answer.
3. Feature modules do not import each other, except `notifications` (rule 4). The business flow `classes` → `assessments` → `attempts` → `results` is in the data: a module reads the tables of an earlier step through `prisma` (corrected on 29 Dec 2026 to match the code).
4. `notifications` is a sink: `materials`, `assessments`, `attempts` and `results` call it to notify the affected users; it calls no feature module. Data that it shows about other processes (progress, deadlines) is read through `prisma`.
5. There is no cycle. If a new need would close one, the module reads the data through `prisma` or the shared part moves down into `policy`; it does not import the module above it.
6. Only `prisma` opens a database connection. Each table is written by one module, its owner; other modules read it.

Two exceptions to these rules are accepted (decided on 14 Nov 2026):

- The table `audit_logs` is written by every module. The service that makes a change writes its audit row in the same transaction (section 6.2); `admin` owns the table and is the only module that reads it.
- The backup of the `admin` module reads the folder of the material files, which belongs to `materials`, to copy it together with the database dump (section 6.1). It only reads the files and does not use the services of `materials`.

The generator of the diagram checks the drawn dependencies for cycles; in the code the rules are checked in code review.

### 3.4 Client folders

The client mirrors the API so that one process is one folder on each side.

| Folder | Holds | May import |
|---|---|---|
| `app` | Routing, layout per role, sign-in redirect | `features`, `shared` |
| `features/<name>` | Screens, forms and data hooks of one module: auth, admin, classes, materials, assessments, attempts, results, notifications | `shared` only, not another feature folder |
| `shared/api` | The HTTP client and the TanStack Query setup; the only code that calls the REST/JSON API | Nothing in the client |
| `shared/ui` | shadcn/ui components and common widgets | Nothing in the client |

The folder names are fixed when the project skeleton is created; the rule that matters is the direction `app` → `features` → `shared`.

## 4. Security: authentication, sessions and access control

The requirements documents state what must hold (NFR5, NFR6); this section names the mechanisms.

| Concern | Mechanism |
|---|---|
| Sign-in of students and lecturers | OpenID Connect, authorization code flow, with Microsoft Entra ID. The browser is redirected to the Microsoft sign-in page; the API exchanges the returned code for tokens with its client secret. The LMS never receives a Microsoft password |
| Sign-in of Admin and test accounts | Email and local password. The password is stored only as an Argon2 hash; a temporary password must be changed at the first login |
| Session | Server-side session stored in PostgreSQL. The browser holds only a session id in an HttpOnly, SameSite cookie, so a script in the page cannot read it. The site is served over HTTPS only; with `NODE_ENV=production` the cookie is also marked Secure |
| Cross-site request forgery | CSRF protection: every state-changing request carries a CSRF token that the API verifies, in addition to the SameSite cookie |
| Authorization | Server-side checks on every request: `auth` verifies the session and that the account is active; `policy` checks role, class, teaching assignment or enrollment, and publication state. The client only hides what the user may not do; it decides nothing |
| Files | No direct link to a file. Every download goes through the API and the same permission check |
| Database access | Parameterized queries through Prisma. The database role of the application cannot change or delete audit and history rows (Database Design) |
| Secrets | Session secret, Microsoft client secret and database password come from an `.env` file that is not committed |

The same points in the order of a request:

- Students and lecturers: OpenID Connect authorization code flow with Microsoft. The API receives the verified email, looks up the LMS account, and creates a session only if the account exists and is active.
- Admin and test accounts: email and password, stored as an Argon2 hash.
- Both paths end in the same server-side session, stored in PostgreSQL. The browser holds only a session id in an HttpOnly, SameSite cookie. State-changing requests carry a CSRF token.
- Suspending an account or revoking a role takes effect on the next request because the session is checked on the server each time.

## 5. Deployment

### 5.1 Deployment diagram

![Architecture 2: deployment diagram](../design/images/architecture-2-trien-khai.svg)

How to read it: a 3-D box is a node, a machine or an execution environment; the components inside a node run on it; a cylinder is a Docker volume; a dashed arrow is a dependency labelled with its protocol.

### 5.2 Specification

Docker Compose starts four containers: proxy, API, database, and a one-off job that applies the database scripts. Material files and database data live in named volumes. The same compose file runs on a developer laptop and on the demo laptop. Secrets (session secret, Microsoft client secret, database password) come from an `.env` file that is not committed.

Nodes:

| Node | What it is | Runs |
|---|---|---|
| User device | Laptop or PC of a student, lecturer or Admin, with a current Chrome, Edge or Firefox | The web browser, which runs the web client |
| Server machine | One team laptop; the same setup serves development and the demo | Docker Engine with the Compose project |
| Microsoft Entra ID | Cloud service of Microsoft, outside the team's control | The Microsoft identity platform (OpenID Connect endpoints) |

Containers and volumes on the server machine:

| Element | Kind | Content | Reachable from |
|---|---|---|---|
| proxy | Container | Caddy with the built client files | The network, over HTTPS; it is the only published entry point |
| api | Container | The NestJS application on Node.js | The proxy only, inside the Docker network |
| db | Container | PostgreSQL 18 | The api container and the one-off job, inside the Docker network; published on `127.0.0.1` for development tools only |
| Database setup | Container, one-off job | Applies the scripts of `database/` in order, then exits | Not reachable; it connects to db |
| Database data | Named volume (`db-data`) | The PostgreSQL data directory | Mounted in db |
| Material files | Named volume | Uploaded material versions | Mounted in api |
| Backups | Server folder (backups/) | Database dumps, material archives and manifests | Mounted at /backups in api |

Connections:

| From | To | Protocol | Carries |
|---|---|---|---|
| Web browser | proxy | HTTPS | Client files, API calls, session cookie |
| proxy | api | HTTP inside the Docker network | Requests under `/api` |
| api | db | PostgreSQL protocol, TCP 5432 | SQL |
| Database setup | db | PostgreSQL protocol, TCP 5432 | The schema, rule and view scripts, once |
| api | Material files | File I/O on the mounted volume | Uploads and downloads |
| db | Database data | File I/O on the mounted volume | Data files |
| Web browser | Microsoft Entra ID | HTTPS | Redirect to the sign-in page and back with the authorization code |
| api | Microsoft Entra ID | HTTPS | Exchange of the authorization code for tokens |

Status: the compose file in the repository defines the four containers (`proxy`, `api`, `db` and the one-off job `db-setup`) and the volumes `db-data` and `material-files`. The proxy image is built from `frontend/Dockerfile`: the client build served by Caddy with `frontend/Caddyfile`.

## 6. Operations

### 6.1 Backup and restore

What is backed up: the database and the material files. Everything else (containers, client build) is rebuilt from the repository.

| Step | Backup | Restore |
|---|---|---|
| 1 | Dump the database in custom format with `pg_dump` in the API container | Verify both files, confirm the name, then stop the API and proxy |
| 2 | Archive the material files volume | Save a database safety copy, then have `pg_restore` recreate the database |
| 3 | Store both under the same timestamp outside the Docker volumes, with a copy off the server machine | Unpack the archive into the files volume |
| 4 | Record the backup in the audit trail | Record the restore as System and start the application |

- Order. The database is dumped first, then the files are archived. A material version is never changed in place, so a file without a database row is harmless, while a row without its file would be a broken download.
- An Admin starts a backup from **Backups**. The completed folder under `backups/<name>/` holds `database.dump`, `files.tar.gz` and `manifest.json`. Take a backup before each demo and schema change.
- The backup destination must already exist. Completed backups use mode `0700` for the folder and `0600` for its files on filesystems with POSIX permissions. The operator and the API container's `node` user (uid 1000) must be able to read a copied backup. The restore checks the archive as that container user before replacing data and creates its safety dump with private permissions.
- To restore, run `./scripts/restore.sh <name>` from the repository root, then type the backup name at the prompt. The script saves the current database in `backups/pre-restore-<time>/database.dump` before replacing it. After restart, sign in, open a material and open a published result.
- Before the demo, repeat the restore on a second laptop (NFR10). Use the same `POSTGRES_USER`, `POSTGRES_DB` and `APP_DB_USER` as on the source. Start Compose once to create the roles and volumes, copy the backup folder into `backups/`, then run the restore command. Use the backed-up account credentials for the three checks.
- Archiving. Nothing is deleted automatically. A closed class stays readable; history is kept by versions, validity periods and history tables (Database Design).

### 6.2 Audit trail

- Stored in the table `audit_logs`: actor, action, entity type and id, old and new values, reason, IP address and time. A job of the system has no actor.
- Covers changes to roles, enrollment, publication, assessments and results (NFR7), and backups.
- Written by the service that makes the change, in the same transaction, so a change cannot be committed without its audit row.
- Append-only: database triggers refuse update, delete and truncate on the table, and the database role of the application has no right to them.
- Read by the Admin (F7.5) through the `admin` module.

### 6.3 Logs

Logs are technical and may be rotated; the audit trail is a business record and is kept.

| Source | Content | Where |
|---|---|---|
| api | One line per request: time, method, path, status, duration, user id, request id. Unexpected errors with the stack trace and the request id | Standard output of the container |
| proxy | Start, certificate and error messages of Caddy; no access log is set up, the requests are in the log of the API | Standard output of the container |
| db | PostgreSQL server log: errors, refused statements | Standard output of the container |

- Reading: `docker compose logs` on the server machine. Docker keeps the log files of a container until the container is removed. The compose file sets no size limit, so on a server that runs for a long time a limit must be set in Docker.
- Never logged: passwords, tokens, session ids, answer keys and the content of responses.
- An error shown to the user is a neutral message; the detail stays in the log under the request id.

## 7. Architectural styles

How the structure relates to the styles of the course.

| Style | Used | How |
|---|---|---|
| Client/server | Yes | The browser is the client and the proxy with the API is the server. Their control flows are independent and they talk only through HTTPS and the REST/JSON API |
| Three-tier architecture | As layers | Presentation, application and data are separate components behind interfaces, so each can be replaced. They are layers on one node today, not tiers (section 1) |
| Model/View/Controller | Yes, as a system architecture | View: the React screens render the state and send user input. Controller: the NestJS controllers receive the input, validate it and call a service; the `auth` module handles the external service. Model: the services with the database hold the state and the business rules and do not depend on the view or the controller |
| Repository with storage access layer | Yes | PostgreSQL is the one data store that all modules work on. The `prisma` package is the storage access layer between the modules and the data store |

Two differences from the textbook forms. In MVC the model notifies the view; here the view asks again through the API (TanStack Query, polling for notifications), because the model is on the server. The known weakness of the repository style is that every module is coupled to the data store; it is limited by one owner module per table, by changing the schema only through the reviewed scripts in `database/`, and by the generated Prisma types, which make the compiler point at the code that a schema change affects.

Styles not used:

- Pipe: the system answers independent requests of many users; it is not a chain in which the output of one subsystem is the input of the next.
- Master file update with batch processing: the data would not be up to date immediately. A saved answer must be confirmed within 1 second and a published result must be visible at once. The only timed work is the auto-submit, grading and deadline reminder jobs, which run inside the API under the same rules.
- Peer-to-peer: permissions, deadlines and grading need one authority, the server; a client cannot be trusted with them.
- Several services or three physical tiers: one deployment target and 30 concurrent users do not need them (sections 1 and 8).

## 8. Decisions and their reasons

| Decision | Reason |
|---|---|
| One API process, not microservices | Seven people, one deployment target, 30 concurrent users |
| Three layers on one node, not three tiers | One laptop runs the demo; the interfaces allow the data layer to move later |
| Feature modules depend only on modules earlier in the business flow, on access control and on `prisma` | Low coupling, no cycles; a module can be built and tested by one person |
| Server-side sessions, not JWT | Suspension and role changes must take effect at once |
| Rules that span tables are enforced in the database | Autosave, submit and the auto-submit job run concurrently; the database is the only place that sees all of them |
| Files served through the API | A direct link must not bypass the permission check |
| Polling for notifications, no WebSocket | Simpler, and enough at this load |
