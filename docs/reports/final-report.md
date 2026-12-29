# Final Report: Online Learning & Assessment System (LMS)

Plan task 4.3, Course Milestone 4.

| Item | Value |
|---|---|
| Course | IT4082E Introduction to Software Engineering, HUST / SoICT |
| Group | Group 9 |
| Date | 23 Dec 2026 |
| Version of the code | `main` at `2feb09b` plus pull request #63 (merged on 22 Dec, merge commit `931a538`). `v1.0` is not tagged |

| Member | Role |
|---|---|
| Hoàng Bảo Long | Scrum Master, Business Analyst, Product Owner |
| Nguyễn Lê Hiểu Văn | Tech Lead, Project Manager |
| Nguyễn Trà My | UI/UX, Frontend |
| Nguyễn Lê Minh Hoàng | Backend, Database |
| Phạm Trung Kiên | Backend, DevOps |
| Nguyễn Hồng Quân | Frontend |
| Dovydas Gelmanas | QA / Tester |

The roles follow the plan Sheet. Hoàng Bảo Long has been the Product Owner since the start of the project.

## 1. Summary

**What was built.** A web application for university courses. An Admin sets up classes and rosters. Lecturers publish materials, write questions, build assessments and publish results. Students take timed assessments, see their results and ask for a review. The system also has notifications, progress pages, an audit log and backup. It consists of a React client, a NestJS API and a PostgreSQL database, started with Docker Compose on one machine.

**State of the release on 22 Dec 2026.**

- All 12 features of [`specs/`](../../specs/README.md) are merged into `main`.
- The [acceptance checklist](../testing/acceptance-checklist-sprint-3.md) has 247 lines: 245 Pass, 0 Fail, 0 Blocked and 2 open. It was run on `main` at `4035cbd`.
- With pull requests #63, #64 and #65 the whole API suite has 81 suites with 917 tests passed and no todo (CI of 23 Dec). The backend has 712 unit tests and the frontend has 619.
- The plan Sheet shows 175 of 184 story points done.

**Still open.**

- The system was accepted with conditions on 29 Dec, on commit `f54c598`. The Product Owner, the Tech Lead and the Tester signed the [acceptance report](../testing/acceptance-report.md); its section 4 lists the conditions.
- The restore on a second laptop is not done.
- Sign-in with a real university Microsoft account was never run. Tests use a stub page.
- The Sprint 3 review and retrospective (task 3.14) are not held.
- `v1.0` is not tagged.
- The rehearsal and the final presentation have not happened.
- Bug B6 (low) is open. Section 7 also lists three small screen defects that are still in the code.

## 2. The project

### 2.1 Client and problem

There is no external client. The team plays the client, from its own experience as students. The Product Owner speaks for this assumed client. The course lecturer evaluates the result at the final presentation on 31 Dec 2026.

Classes today use separate tools for materials, quizzes, announcements and grades. Students look in several places for one class. Lecturers mark objective questions by hand or copy scores between tools. The LMS puts this work in one place and grades objective questions automatically. See the [feasibility report](feasibility-report.md) and the [stakeholder analysis](../requirements/stakeholder-analysis.md).

### 2.2 Scope

| Process | Content |
|---|---|
| BP1 Class setup and enrollment | Courses, terms, classes, teaching assignments, rosters from Excel |
| BP2 Learning content | Versioned materials, published per class with release conditions |
| BP3 Assessment preparation | Question banks, reviewed question versions, assessments, exam windows, exam approval |
| BP4 Assessment participation | Timed attempts with autosave, resume and automatic submission; exceptions |
| BP5 Grading and results | Automatic grading, publication, export, review requests, corrections, regrading |
| BP6 Progress and notifications | Announcements, in-app notifications, progress and participation |
| BP7 Accounts and operations | Sign-in, accounts and roles, audit log, backup and restore |

Question types are single choice, multiple answers, true/false and fill in the blank. Outside the release: attendance, file assignments, essay marking, forums, a teaching-assistant role, AI help, advanced analytics, proctoring, tuition, room scheduling, video calls, self-registration, e-mail and a mobile app.

### 2.3 Users and roles

There are three roles: Student, Lecturer and Admin. One user may have several roles. Two designations add rights: the **responsible lecturer** of a class publishes and decides, and the **lead lecturer** of a subject group approves midterm and final exams. The Admin role gives no access to answer keys or student answers.

### 2.4 Feature owners

The plan gives each process a backend and a frontend owner. Testing is with Dovydas.

| Process | Backend | Frontend |
|---|---|---|
| BP1 | Kiên | Trà My |
| BP2 | Minh Hoàng | Quân |
| BP3 | Minh Hoàng, Kiên | Quân |
| BP4 | Văn | Trà My |
| BP5 | Minh Hoàng, Kiên, Văn | Quân |
| BP6 | Minh Hoàng | Trà My |
| BP7 | Văn, Kiên | Quân |

## 3. Process

### 3.1 Scrum

The team planned Scrum with these events ([Definition of Done](../process/definition-of-done.md)): sprint planning on the first day, a daily scrum of 15 minutes, backlog refinement in the middle of the sprint, and a sprint review and a retrospective on the last day. The Product Owner orders the backlog and accepts stories. The Scrum Master runs the events and keeps the Trello board and the burndown chart. All seven members form the development team. The repository holds no minutes of these events, so this report does not describe them.

A story is done when its acceptance criteria pass, permission checks have negative tests, the code is reviewed and merged with green checks, the tester has run its cases and the documents are updated.

### 3.2 Sprints: planned and finished

The plan has 184 story points and was made for 22 Oct to 25 Dec 2026. The final presentation is now on 31 Dec, with the rehearsal planned for 30 Dec. Of the points, 171 are for tasks of one person and 13 for whole-team tasks. 84 of the points are the 40 user stories of the [product backlog](../requirements/product-backlog.md).

| Sprint | Dates | Goal | Planned | Done on 22 Dec | Result |
|---|---|---|---|---|---|
| 0 | 22 Oct to 6 Nov | Planning documents and set-up | 15 | 15 | Done |
| 1 | 9 to 20 Nov | Sign-in by role, class setup with roster, published material | 55 | 55 | Last pull requests and final test on 22 Nov, after the sprint end |
| 2 | 23 Nov to 4 Dec | Timed assessment published, taken and graded | 57 | 57 | Features merged by 30 Nov; retests on 1 Dec |
| 3 | 7 to 18 Dec | Results, reviews, notifications, audit and backup | 49 | 48 | **Late**: finished on 22 Dec; task 3.14 open |
| Week 16 | 21 to 25 Dec; presentation on 31 Dec | Acceptance, final report, presentation | 8 | 0 | In progress |
| Total | | | 184 | 175 | |

**Sprint 3 finished late.** Points left at the end of each working day:

| Day in December | 7 | 8 | 9 | 10 | 11 | 14 | 15 | 16 | 17 | 18 |
|---|---|---|---|---|---|---|---|---|---|---|
| Planned | 48 | 42 | 39 | 27 | 27 | 9 | 9 | 4 | 2 | 0 |
| Actual | 45 | 39 | 39 | 30 | 30 | 19 | 19 | 19 | 14 | 13 |

On 18 Dec, the last planned day, 13 points were left. The user guide and installation guide (task 3.12) were merged on 20 Dec (#60). The backend of notifications and progress (3.8) was merged on 21 Dec (#61). The system test (3.11) ended on 22 Dec (#62, #64). The plan had set a feature freeze on 18 Dec, with unfinished work left out. The team kept task 3.8 in the release and finished it in week 16.

### 3.3 Recorded blockers

Seven blockers are recorded. Numbers 2 to 4 (19 and 20 Nov) were Sprint 1 pull requests of BP2 and BP7 (#14, #11, #12) that waited for corrections after review or for each other. Number 5 (22 Nov): BP1 had no HTTP API on `main`, because #9 had brought only the services. This blocked 25 of the 64 cases of the Sprint 1 system test until #18 was merged on 22 Nov. Number 6 (12 Dec): pull request #51 was merged into the branch of #50 just after #50 had been merged, so its code was missing on `main` until #53. Number 7 (17 Dec): the backend of task 3.8 was late. Pull request #61 resolved it on 21 Dec.

### 3.4 Change control

A change to an agreed requirement, schema or design starts as a Trello card. The Product Owner and the Tech Lead accept, postpone or reject it ([CONTRIBUTING](../../CONTRIBUTING.md)). Examples:

- A fourth question type (multiple answers) needed a database change, SCR-1. It was merged on 28 Nov (#27).
- On 22 Nov three stories moved from Sprint 2 to Sprint 3: replace a published assessment, retire a question version and archive a question.
- On 5 Dec the team answered 38 open questions before Sprint 3 (#44). It also fixed which parts to cut first if Sprint 3 ran late. The final checklist shows that nothing was cut.

### 3.5 Specifications, pull requests and CI

Each feature has a folder in `specs/` with the specification, plan, data model, API contract, quickstart and task list ([working with specs](../process/working-with-specs.md)). Changes go to `main` through branches and pull requests.

CI runs on every pull request and on every push to `main`. It runs the backend, database, frontend, specification and browser checks that the changed folders need. The job "CI passed" sums them up.

From 12 Nov to 22 Dec the repository got 260 commits, 198 without merge commits. There are 65 pull requests: 63 merged and 2 closed without merge. CONTRIBUTING asks for one approving review on each pull request, and a rule on `main` has required it since 19 Nov. An administrator can skip the rule. GitHub shows no approval for 17 of the 63 merged pull requests; 5 of the 17 were merged before the rule existed.

## 4. Requirements

### 4.1 Documents

| Document | Scope | State |
|---|---|---|
| [Requirements outline](../requirements/requirements-outline.md) | Whole system, NFR1 to NFR12 | Sprint 0 |
| [SRS version 1](../requirements/srs-v1.md) | Accounts, classes, materials | Sprint 1 |
| [SRS version 2](../requirements/srs-v2.md) | Question bank, assessments, attempts, grading | Accepted 24 Nov, tag `srs-v2` |
| [SRS version 3](../requirements/srs-v3.md) | Results, reviews, exceptions, notifications, progress, audit, backup | Accepted 5 Dec, tag `srs-v3` |

Each later version adds its sprint scope and lists what it changes in the earlier ones. The three versions together cover every function of the release.

### 4.2 Business rules

The [business rules](../requirements/business-rules.md) BR1 to BR23 are written in one file. Other documents use the ids and do not restate the rules. BR9 (human approval of AI output) and BR14 (integrity monitoring) are marked "Later". Three rules show their character:

- BR5: each attempt has its own deadline and the server decides the time.
- BR7: an answer is saved only after the server confirms it; an attempt is finalized once.
- BR10: students see results only after the responsible lecturer publishes them.

### 4.3 Traceability

A rule is linked to stories, acceptance criteria and tests by ids. Each criterion has an id such as `AC-010-US1-04` and names its rules. The test names start with the same id. For example, BR13 (review requests) leads to story 1 of feature 010, then to criterion `AC-010-US1-04` (a request after 7 days is refused), then to `review-requests.api-spec.ts`.

The file [`specs/traceability.md`](../../specs/traceability.md) is generated from these sources, and CI checks that it is up to date. `python3 scripts/spec_trace.py --check` on this version reports: 23 rules, 12 features, 543 acceptance criteria, 0 errors. The check proves that ids and links are consistent. It does not prove that each test is complete.

## 5. Design

### 5.1 Architecture

The LMS is a client and server web system with three logical layers on one machine ([architecture](../architecture/architecture.md)). Four containers run under Docker Compose: the proxy (Caddy with the built client), the API, the database and a one-off job that applies the database scripts. Only the proxy is published to the network. The database port is open to the server machine itself. Microsoft Entra ID is the only external service, used for sign-in.

![Component diagram](../design/images/architecture-1-thanh-phan.svg)

![Deployment diagram](../design/images/architecture-2-trien-khai.svg)

The API is one NestJS application split into modules by business process. Shared modules handle authentication and permission checks. The client has one feature folder per module. Three timer jobs run inside the API: automatic submission, grading and deadline reminders.

### 5.2 Technology choices

The feasibility report chose free and widely documented components. The reasons for the design decisions in the second table come from section 8 of the architecture document.

| Part | Choice |
|---|---|
| Language | TypeScript (API 6.0, client 5.7); Node.js 24.22.3 |
| Client | React 19, Vite 6, TanStack Query 5, React Router 7, Tailwind CSS 3.4 |
| API | NestJS 12, Prisma 7.10.1 |
| Database | PostgreSQL 18 |
| Sign-in | `openid-client` for Microsoft; Argon2 for local passwords; sessions in PostgreSQL |
| Packaging | Docker Compose, Caddy 2 |
| Tests | Jest 30, Supertest, Vitest 3, Playwright 1.56.1, k6 |

| Decision | Reason given |
|---|---|
| One API process, not microservices | Seven people, one deployment target, 30 concurrent users |
| Three layers on one node | One laptop runs the demo; the data layer can move later |
| Server-side sessions, not JWT | Suspension and role changes must take effect at once |
| Rules that span tables are enforced in the database | Autosave, submit and automatic submission run at the same time |
| Files are served through the API | A direct link must not pass the permission check |
| Polling for notifications, no WebSocket | Simpler, and enough at this load |

### 5.3 Data model

The database has 39 tables (38 business tables and the session table), 6 views and 69 triggers. The scripts in [`database/`](../../database/README.md) are the source of the schema. Prisma reads the schema from the database and does not change it.

History is kept and not overwritten. Materials and questions have versions. A corrected score is a new result version. Audit entries can only be added. The design has an [ERD](../design/erd.md), a [relational schema](../design/relational-schema.md) and a [data dictionary](../design/data-dictionary.md) that CI compares with the database. Some rules are kept by the API and not by the database, for example that answers are released only once; the [data review](../design/erd-v3-review.md) lists them.

![ERD overview](../design/images/er-schema-0-tong-quan.svg)

### 5.4 Security and access control

- **Sign-in.** Students and lecturers use the Microsoft authorization code flow. The LMS never receives a Microsoft password. Admin and test accounts use a local password, stored as an Argon2 hash. A temporary password must be changed at the first sign-in. 5 wrong passwords lock the local sign-in of that e-mail for 15 minutes.
- **Sessions.** Server-side, ending after 24 hours without a request. The browser holds only a session id in an HttpOnly cookie with SameSite "lax". The cookie is marked Secure only when `NODE_ENV=production`; the demo setting is `development`. State-changing requests need a CSRF token.
- **Permissions.** The server checks every request for role, class, assignment or enrollment, and publication state. The client only hides buttons. A refused request does not show whether the item exists.
- **Data.** The database role of the application cannot change or delete audit and history rows. Backups cannot be downloaded through the application. Secrets come from `.env`, which is not committed.

More design documents, with use case, activity, state, class and sequence diagrams and screen sketches, are in [`docs/design/`](../design/README.md).

## 6. Implementation

The project skeleton (feature [001](../../specs/001-project-skeleton/spec.md)) gives the repository layout, Docker Compose, CI and seed data. The [user guide](user-guide.md) explains each screen by role.

**BP1 Class setup and enrollment**

| Features | Main screens | Specification |
|---|---|---|
| Courses, terms, classes, one responsible lecturer per active class, teaching history, roster import, enrollment status with history, delegated roster | "My classes", "Courses", "Terms", "Classes", "Lecturers", "Roster" | [003](../../specs/003-classes-enrollment/spec.md) |

**BP2 Learning content**

| Features | Main screens | Specification |
|---|---|---|
| Upload of file or link versions, publication by week or chapter with release and end time, hide and show, view-only PDF and images, course syllabus | Class tab "Materials", "Syllabus" | [004](../../specs/004-learning-materials/spec.md) |

**BP3 Assessment preparation**

| Features | Main screens | Specification |
|---|---|---|
| Question banks with Use, Author and Manage permissions; versions approved by a second lecturer; retire and archive | "Question banks", bank and question pages | [005](../../specs/005-question-bank/spec.md) |
| Draft assessments, publication that freezes the question set, lead lecturer approval, exam windows, replace and cancel | Class tab "Assessments", "Exam approvals", "Exam windows" | [006](../../specs/006-assessment-setup/spec.md) |

**BP4 Assessment participation**

| Features | Main screens | Specification |
|---|---|---|
| Start and resume, shuffled order, autosave with a save state, submit, automatic submission | "Assessments", attempt page | [007](../../specs/007-exam-taking/spec.md) |
| Time extension, extra attempt, cancellation | "Exceptions" | [010](../../specs/010-review-regrade-exceptions/spec.md) |

**BP5 Grading and results**

| Features | Main screens | Specification |
|---|---|---|
| Automatic grading against the frozen answer key | No screen of its own | [008](../../specs/008-auto-grading/spec.md) |
| Class results, publication, release of responses and answers, Excel export, own results | Class tab "Results", "My results" | [009](../../specs/009-result-publishing/spec.md) |
| Review requests, score corrections, regrading | Class tab "Review requests", "Regrade a question" | [010](../../specs/010-review-regrade-exceptions/spec.md) |

**BP6 Progress and notifications**

| Features | Main screens | Specification |
|---|---|---|
| Notifications with unread count, announcements, "My progress", participation, reminder 24 hours before closing | Bell, "Notifications", class tabs "Announcements" and "Participation", "My progress" | [011](../../specs/011-notifications-progress/spec.md) |

**BP7 Accounts and operations**

| Features | Main screens | Specification |
|---|---|---|
| Microsoft and local sign-in, password change, accounts and roles, suspension | Sign-in, "Change password", "Accounts" | [002](../../specs/002-sign-in-access-control/spec.md) |
| Audit log, backup on the page, restore by script | "Audit log", "Backups" | [012](../../specs/012-audit-backup/spec.md) |

**Size of the code**, measured on `2feb09b`, with blank lines and comments, without generated files. The API has 114 HTTP endpoints.

| Part | Lines |
|---|---|
| Backend TypeScript without tests | 14,147 |
| Frontend without tests | 29,920 |
| Database SQL | 3,309 |
| Backend tests (unit and API) | 33,686 |
| Frontend tests | 15,191 |
| End-to-end TypeScript | 4,896 |
| Total | 101,149 |

The three test parts are 53,773 lines, more than the 47,376 lines of the other three.

## 7. Testing and quality

### 7.1 Levels of test

| Level | Tool | What it checks |
|---|---|---|
| Unit, backend | Jest | Business rules and permission policy. The run fails below 80% statement coverage of services and policies |
| API | Jest, Supertest, real PostgreSQL | Each endpoint, with allowed and refused cases |
| Database | SQL smoke test | Constraints and triggers |
| Unit, frontend | Vitest | Screens and client logic |
| Browser journeys | Playwright, 22 files; Chrome, Edge, Firefox | User flows |
| Load | k6 | 30 students in one exam |
| System and acceptance | Tester | Planned cases, five journeys, checklist |

No Playwright file covers classes and rosters, learning materials, account management or the Microsoft stub sign-in as a journey. These rest on unit and API tests and on the Sprint 1 system test.

### 7.2 Results per sprint

| Sprint | Date and version | System test | Automated tests |
|---|---|---|---|
| 1 ([report](../testing/test-report-sprint-1.md)) | 22 Nov, `70b12e3` | 64 of 64 cases passed | 180 backend unit, 213 API, 136 frontend; coverage 92.0% |
| 2 ([report](../testing/test-report-sprint-2.md)) | 30 Nov, `2bb184d` | 23 cases: 20 passed, 1 failed, 2 incomplete; all passed in later retests | 534 unit, 550 API; 291 of 292 frontend; coverage 97.6% |
| 3 ([report](../testing/test-report-sprint-3.md)) | 22 Dec, `4035cbd` | Journeys J1 to J5 passed through the API; browser journeys 149 passed and 3 skipped in each browser | 711 unit passed, 1 skipped; 912 of 914 API, 1 failed (B9), 1 todo; 619 frontend |
| After #63, #64 and #65 | 23 Dec | Not a new system test | 712 unit; 917 API in 81 suites, no todo; 619 frontend |

Sprint 3 had a pre-run on 14 Dec, a separate [test of audit and backup](../testing/test-report-sprint-3-audit-backup.md) on 15 Dec and a system test on 20 Dec, when feature 011 was still missing.

### 7.3 Acceptance checklist

| Part | Lines | Pass | Open |
|---|---|---|---|
| Functional requirements of SRS version 3 | 197 | 196 | 1 |
| Non-functional requirements | 50 | 49 | 1 |
| Total | 247 | 245 | 2 |

Both open lines are about the restore on a second machine. The checklist covers SRS version 3; the Sprint 1 and 2 scope rests on the earlier reports and the regression journeys. The signature line of the Product Owner is empty.

### 7.4 Non-functional results

| Requirement | Limit | Measured | Result |
|---|---|---|---|
| NFR1 save an answer, 30 students, 5 minutes (30 Nov) | 95% within 1 s | 95th percentile 24.5 ms; 0 of 1,341 requests failed | Pass |
| NFR1 publish 30 results | 3 s | 0.10 to 0.13 s | Pass |
| NFR1 export a class | 5 s | 0.12 s | Pass |
| NFR1 regrade one question, 30 attempts | 10 s | 0.97 s | Pass |
| NFR1 time extension reaches the attempt | 5 s | 0.2 s | Pass |
| NFR1 post an announcement to 30 students | 3 s | 0.09 s | Pass |
| NFR1 page loads, new pages, no load test running | 3 s | 0.61 to 1.02 s | Pass |
| NFR2 no confirmed answer lost after a restart (Sprint 2) | None lost | Kept after an API restart and reload | Pass |
| NFR3 overdue attempt submitted (Sprint 2) | 60 s | Within 60 s | Pass |
| NFR3 unread count follows a notification | 60 s | 60 s | Pass, at the limit |
| NFR8 find a mark / file a review / find an audit entry | 1 / 2 / 1 minutes | Just under 1 minute / 50 s / 50 s | Pass |
| NFR10 backup of the demo data | 2 minutes | 0.5 to 0.7 s | Pass |
| NFR10 restore on a second machine | 15 minutes | Not run; a fresh installation on the same laptop took 66 s | Open |
| NFR11 every rule has a test | All rules | 543 criteria, 0 errors | Pass |

The NFR8 times come from one tester who knows the system. The outline also asks that 4 of 5 first-time users open a material within 3 minutes; the repository records no such test. The k6 load test was run in Sprint 2; the test reports record no later run. The stretch goal of 150 to 200 users was not measured.

### 7.5 Bugs

No critical or high bug is recorded in the system test reports.

| Bug | Severity | Short description | State |
|---|---|---|---|
| B1 | Low | A user with one role still sees the "View as" menu | Reported in Sprint 1; no fix recorded. The menu in the code still offers all three roles |
| B2 | Low | Students see "Classes you teach or support" on "My classes" | The Sprint 2 report says "not seen again"; the text is still in the code |
| B3 | Low | The "Not allowed" page talks about class rosters | Same as B2 |
| B4 | Low | A browser test used a selector that was too broad | Fixed, retest on 1 Dec |
| B5 | Low | One frontend test failed in full runs | Not reproduced, no change |
| B6 | Low | Some concurrency tests depend on timing under load | **Open** |
| B7 | Low | Frontend test timeout under load | Fixed by #58 |
| B8 | None | Seed data reported as wrong | Withdrawn on 16 Dec; the data was correct |
| B9 | Medium | A test changed seed enrollments, so another test failed in some orders | Fixed by #64 |

B1 to B3 were checked for this report by reading the code, not by running it.

Other problems found outside this list:

- Pull request #57 put the retire and archive buttons on `main` on 17 Dec before their backend. For four days they answered 404, until #61.
- A test compared two timestamps and failed CI by 1 ms. Pull request #65 corrected it.
- Some CI runs on 22 and 23 Dec failed because port 443 was already in use on the GitHub runner. On 23 Dec the log showed the cause: a process of the runner (`outbound-proxy`) listens on `127.0.0.2:443`, and the test system published the port on every address. CI now publishes it only on `127.0.0.1` (#66).

## 8. Comparison with the feasibility report

### 8.1 Scope

All items that the [feasibility report](feasibility-report.md) included are built: class setup and enrollment, materials with release conditions, versioned question banks, practice quizzes and exams, timed attempts with autosave, automatic grading, results with review requests and corrections, announcements, notifications, progress, accounts, audit log and backup. The excluded items stayed out. Microsoft sign-in is built but was tested only against a stub.

The draft schema of the report had 37 tables with a smoke test of 162 cases. The release has 38 business tables; the smoke test had 200 cases when last recorded (8 Dec).

The budget was 448 person-hours of capacity and 276 planned hours. The repository holds no record of hours worked, so the estimate of 1.5 hours per point cannot be checked.

### 8.2 Schedule

| Planned | Delivered |
|---|---|
| SRS version 1 by 20 Nov | Merged on 17 Nov (#1) |
| Sprint 1 increment by 20 Nov | 22 Nov |
| Sprint 2 increment by 4 Dec | 30 Nov |
| SRS version 3 in Sprint 3 | Accepted early, on 5 Dec |
| Release candidate and feature freeze on 18 Dec | Not met. Task 3.8 merged on 21 Dec, system test on 22 Dec |
| Guides in week 16 | Merged on 20 Dec (#60) |
| Acceptance and presentation in week 16 (21 to 25 Dec) | Accepted with conditions on 29 Dec. The presentation moved to 31 Dec |

### 8.3 Risks

Only risks with evidence are listed.

| Risk in the report | What happened |
|---|---|
| Exam timer or autosave loses answers | Not seen. The NFR2 and NFR3 tests passed |
| Sprint 1 slips | Sprint 1 ended two days late. BP1 had no HTTP API on `main`, which blocked 25 of the 64 system test cases until 22 Nov (blocker 5, section 3.3) |
| University tenant blocks sign-in | Unknown. No application was registered, so this was not tried. The local sign-in fallback works, and the demo uses it |
| Demo machine fails | Not happened. The second laptop is not prepared yet |

Problems that the risk list did not foresee were about integration: code merged into the wrong branch, a frontend merged before its backend, and tests that disturb each other.

## 9. Known limits and further work

**Before the demo**

- Close the conditions in section 4 of the [acceptance report](../testing/acceptance-report.md).
- Restore a backup on a second laptop ([installation guide](installation-guide.md), section 7).
- Run the release check on `main` and tag `v1.0`.
- Rehearse with the [demo script](demo-script.md).

**Limits of the release**

- Real Microsoft sign-in needs an application registered by the university, and a test with a university account.
- One machine holds everything. The certificate is local, so the browser shows a warning.
- Backups are deleted and copied off the machine by hand. A restore is a script on the server, not a page.
- No e-mail. Reminders and notices are only in the application.
- The reminder job assumes one API process. More processes could create a reminder twice.
- The unread count refreshes every 60 s, with no margin against NFR3.
- Some rules for closed classes and releases are enforced only by the API, not by the database.

**Open points from the requirements** (SRS version 3, "Still an assumption"): the progress state "In progress", the limit of 5,000 characters for an announcement, the rule that a cancelled replacement draft blocks a second replacement, who may retire a version, the session state after a restore, and the time targets for backup and restore.

**Further work**

- Run the load test on the release and measure 150 to 200 users.
- Add browser journeys for classes, materials and accounts.
- Fix B1 to B3 and look at B6.
- For more load, move the database and files to separate infrastructure ([architecture](../architecture/architecture.md), section 1).
- Items marked "Later" or excluded, such as integrity monitoring, essay questions, AI help and e-mail.

**Documents to tidy.** Task lists in `specs/` still have unticked lines, partly for code that exists. Some design pages still say "draft until the team review".

## 10. Lessons learned (draft for the team to confirm in the retrospective)

These items come only from what the repository and the plan record. The team has not discussed them yet.

1. **Stacked pull requests can lose code.** *What happened:* #51 was merged into the branch of #50 after #50 was already merged (blocker recorded on 12 Dec). *Effect:* the code of feature 010 was not on `main` until #53. *Next time:* change the target to `main` before merging, and check that `main` holds the files.
2. **A frontend without its backend breaks `main`.** *What happened:* #57 was merged on 17 Dec, the backend came with #61 on 21 Dec. *Effect:* the buttons answered 404 for four days. *Next time:* merge the backend first, or keep the button hidden until both are merged.
3. **A late dependency moves the test to the end.** *What happened:* the backend of task 3.8 was late (17 Dec) although its pages had been merged on 8 Dec (#46). *Effect:* on 20 Dec the system test had 76 checklist lines blocked, and Sprint 3 ended on 22 Dec. *Next time:* set a date in the sprint on which late work is cut or gets a second person, and start the backend that other tasks wait for first.
4. **Tests must own their data.** *What happened:* B9, a test enrolled seed students and did not remove them (#61, fixed by #64). B6 and #65 show tests that depend on timing. *Effect:* `main` could turn red depending on the test order or speed. *Next time:* each test creates its own users and classes and does not compare timestamps for order.
5. **A review rule that can be skipped is skipped under time pressure.** *What happened:* 17 of 63 merged pull requests have no approval on GitHub. Five of them (#1, #2, #4, #5, #6) were merged before the rule on `main` was created on 19 Nov at 15:20. The other 12 were merged after it, the last one #65 on 22 Dec. *Effect:* #1, #25 and #28 had review comments from other members before the merge. For the other 14, GitHub shows no review by another member before the merge. *Next time:* do not let administrators skip the rule, and name a reviewer when the pull request is opened.
6. **Plan early for what needs other people or other hardware.** *What happened:* on 22 Dec the Microsoft application was not registered and no second laptop had run the restore. *Effect:* a Must story is tested only with a stub, and NFR10 is open in the last week. *Next time:* ask for the registration and book the second machine in Sprint 1.

## 11. Contents of the delivery package

| Deliverable | Path | State |
|---|---|---|
| Feasibility report | [reports/feasibility-report.md](feasibility-report.md) | Done |
| SRS version 1 | [requirements/srs-v1.md](../requirements/srs-v1.md) | Done; no tag |
| SRS version 2 | [requirements/srs-v2.md](../requirements/srs-v2.md) | Accepted 24 Nov |
| SRS version 3 | [requirements/srs-v3.md](../requirements/srs-v3.md) | Accepted 5 Dec |
| Design | [architecture](../architecture/architecture.md), [design/](../design/README.md), [database/](../../database/README.md) | Done |
| Source code | [README](../../README.md): `backend/`, `frontend/`, `database/`, `e2e/`, `scripts/` | `main` with #63; `v1.0` not tagged |
| Test plans | [Sprint 1](../testing/test-plan-sprint-1.md), [Sprint 2](../testing/test-plan-sprint-2.md), [Sprint 3](../testing/test-plan-sprint-3.md) | Done |
| Test reports | [Sprint 1](../testing/test-report-sprint-1.md), [Sprint 2](../testing/test-report-sprint-2.md), [Sprint 3](../testing/test-report-sprint-3.md), [audit and backup](../testing/test-report-sprint-3-audit-backup.md) | Done |
| Acceptance checklist | [testing/acceptance-checklist-sprint-3.md](../testing/acceptance-checklist-sprint-3.md) | 245 of 247 Pass; not signed |
| Acceptance report | [testing/acceptance-report.md](../testing/acceptance-report.md) | Accepted with conditions, signed on 29 Dec |
| User guide | [reports/user-guide.md](user-guide.md) | Updated in #63 |
| Installation guide | [reports/installation-guide.md](installation-guide.md) | Done; second-machine restore not run |
| Final report | This file | Draft for the team to check |
| Presentation | [Demo script](demo-script.md); the slides and the backup video are kept outside the repository | Rehearsal and presentation not held |
