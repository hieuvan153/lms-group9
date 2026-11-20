# Feature Specification: Project skeleton

**Feature Branch**: `001-project-skeleton` (Spec Kit feature id; working branches follow `CONTRIBUTING.md`)

**Created**: 2026-11-12

**Status**: Draft

**Sprint**: 1

**Plan task**: 1.7

**Stories**: none from the Product Backlog. The stories below are developer stories: they describe what a team member needs before the Sprint 1 user stories (features 002 to 004) can be built.

**Use cases / function codes**: none

**Business rules and requirements served**: NFR9 (the whole system starts from the repository with one documented command), NFR11 (automated checks on every pull request, 80% unit coverage of services and permission policies), Constitution principle II (the database guards data; each database rule name reaches the caller as a clear error), test plan Sprint 1 section 4 (test data)

**Input**: Plan task 1.7: a repository in which the web client, the API, the database and the reverse proxy start together, with typed access to the existing database, one shape for answers and errors, the Sprint 1 test data, and automatic checks for pull requests.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Run the whole system from a clean clone (Priority: P1)

A new team member clones the repository, copies the example settings file, runs one documented command, and gets the complete system on their laptop: the database built from the team's SQL scripts, the API, and the web client served over a secure connection.

**Why this priority**: Nothing else can be built, demonstrated or tested until every member can start the same system. It is also requirement NFR9.

**Independent Test**: On a machine that has only the container runtime installed, follow the installation steps of the repository README and open the start page; it reports that the API and the database are reachable.

**Acceptance Scenarios**:

1. **AC-001-US1-01** **Given** a fresh clone and a settings file copied from the example with a database password filled in, **When** the member runs the documented start command, **Then** the database is created from the three SQL scripts in their order, the API and the web client start, and the start page opens in the browser and shows "API: ok, database: ok". **Rules:** none.
2. **AC-001-US1-02** **Given** the system is running, **When** anyone requests the health address of the API, **Then** the answer says that the API is up and the database is reachable, without needing to sign in. **Rules:** none.
3. **AC-001-US1-03** **Given** the system is running and the database is then stopped, **When** the health address is requested, **Then** the answer is a failure that says the database is unavailable and shows no technical detail. **Rules:** none.
4. **AC-001-US1-04** **Given** the system was started before and holds data, **When** it is stopped and started again, **Then** the data is still there and the SQL scripts are not applied a second time. **Rules:** none.
5. **AC-001-US1-05** **Given** a required setting (for example the database password) is missing, **When** the member runs the start command, **Then** the start stops with a message that names the missing setting. **Rules:** none.
6. **AC-001-US1-06** **Given** a member wants to change code, **When** they run the documented development commands, **Then** the API and the web client run in development mode against the same database and reload after a change. **Rules:** none.

---

### User Story 2 - Typed database access that keeps the database rules (Priority: P2)

A developer writes a service against the existing database. The table and column names come from the SQL scripts and are checked when the code is compiled. A change of several tables is all-or-nothing. When the database refuses a change because of one of its rules, the developer does not write any mapping code: the caller receives the name of the rule.

**Why this priority**: Every later feature reads and writes the database. The rule-to-error mapping must exist once, before the first feature relies on a database rule (Constitution II).

**Independent Test**: Regenerate the data-access definitions from a database built from the scripts and compare them with the committed ones; run the test that provokes one refusal of each kind and checks the error that reaches the caller.

**Acceptance Scenarios**:

1. **AC-001-US2-01** **Given** a database built from the SQL scripts, **When** a developer regenerates the data-access definitions, **Then** every table and enumeration of the scripts is present with exactly the names of the scripts, and the result is identical to the definitions committed in the repository. **Rules:** none.
2. **AC-001-US2-02** **Given** a change that writes two tables inside one transaction, **When** the second write fails, **Then** the first write is not stored. **Rules:** none.
3. **AC-001-US2-03** **Given** a write that a database rule refuses through the rule function (for example an active enrollment for a person who teaches the class, rule `membership_exclusive`), **When** the write is attempted through the API, **Then** the caller receives the answer "refused by a business rule" whose error code is `membership_exclusive`. **Rules:** none.
4. **AC-001-US2-04** **Given** a write that breaks a named constraint (for example a second user with the same e-mail, `uq_users_email`), **When** it is attempted, **Then** the caller receives the same kind of answer with the constraint name as error code. **Rules:** none.
5. **AC-001-US2-05** **Given** a rule that the database checks only at the end of the transaction (for example `enrollments_history_in_sync`), **When** the transaction ends and the rule refuses it, **Then** the caller receives the same kind of answer with that rule name, and nothing of the transaction is stored. **Rules:** none.
6. **AC-001-US2-06** **Given** a database error that is not a rule or constraint (for example the connection is lost), **When** it happens, **Then** the caller receives a neutral "internal error" answer with a request number, and the detail is written only to the server log. **Rules:** none.
7. **AC-001-US2-07** **Given** a service needs the current time for a deadline or a publication time, **When** it asks the shared clock, **Then** it gets the time of the database, and an automated test can replace that clock by a fixed time. **Rules:** none.

---

### User Story 3 - One shape for every answer and every error (Priority: P3)

A backend developer returns data from an endpoint and a frontend developer reads it. Both rely on one envelope for answers and one for errors, on the status codes agreed in `specs/README.md`, and on input validation at the edge of the API, so that no feature defines its own.

**Why this priority**: The contracts of features 002 to 004 assume this shape. It is small, but it must be in place before the first real endpoint.

**Independent Test**: Call the example endpoint (health) and three failing requests (invalid input, unknown address, forced internal error) and compare the answers with the shared conventions; call the same endpoint through the client's request helper.

**Acceptance Scenarios**:

1. **AC-001-US3-01** **Given** an endpoint that returns an object, **When** it is called, **Then** the answer is `{ "success": true, "data": <object>, "error": null }`. **Rules:** none.
2. **AC-001-US3-02** **Given** an endpoint that returns one page of a list, **When** it is called with `page` and `limit`, **Then** the answer also carries `meta` with `total`, `page` and `limit`; `limit` defaults to 20 and a value above 100 is refused as invalid input. **Rules:** none.
3. **AC-001-US3-03** **Given** a request whose body breaks a validation rule of the endpoint, **When** it is sent, **Then** the answer has status 400, `success` false, `data` null and `error` with code `validation_failed` and a message that names the fields; nothing is stored. **Rules:** none.
4. **AC-001-US3-04** **Given** a request to an address that does not exist, **When** it is sent, **Then** the answer has status 404 and the same error shape with code `not_found`. **Rules:** none.
5. **AC-001-US3-05** **Given** an unexpected failure inside an endpoint, **When** it happens, **Then** the answer has status 500, code `internal_error`, a neutral message and the request number; the server log holds one line for the request and the error detail under the same request number, and never a password, token or session identifier. **Rules:** none.
6. **AC-001-US3-06** **Given** a screen of the web client calls the API through the shared request helper, **When** the answer is a success, **Then** the helper returns `data` (and `meta` for lists); **When** it is a failure, **Then** the helper raises an error that carries the status, the code and the message. **Rules:** none.

---

### User Story 4 - Load the Sprint 1 test data (Priority: P4)

The tester, and every developer writing API tests, loads one agreed set of fictional data: the accounts, term, courses, classes and materials of section 4 of the Sprint 1 test plan. The set can be put back to its starting state before each group of test cases.

**Why this priority**: The test plan names "test data differs between machines" as a risk and answers it with one seed script. The stories of 002 to 004 are checked against this data.

**Independent Test**: On an empty database built from the scripts, load the seed and compare the rows with section 4 of the test plan; change something, reset and reload, and compare again.

**Acceptance Scenarios**:

1. **AC-001-US4-01** **Given** an empty database built from the SQL scripts and the two seed passwords set in the local settings, **When** the tester runs the seed command, **Then** the accounts A1, A2, L1, L2, L3, S1, S2, S3 exist with the e-mails, roles and codes of the test plan; A2 is marked as having a temporary password; all eight accounts have a local password. **Rules:** none.
2. **AC-001-US4-02** **Given** the seed is loaded, **Then** term `2026-1` (07 Sep 2026 to 17 Jan 2027), courses `SE101` and `DB101`, class `SE101-A` (active, L1 responsible, L2 supporting, S1 and S2 actively enrolled, no roster delegation) and class `SE101-B` (draft, no lecturer) exist. **Rules:** none.
3. **AC-001-US4-03** **Given** the seed is loaded, **Then** material M1 "Week 1 slides" has versions 1 and 2 as PDF files, version 1 is published to class A in week 1 with no release time, no end time and download allowed, and its publication history has one row; M2 "Week 2 slides" (one version) and M3 "DB syllabus" of course `DB101` (one version) are not published; the stored file of every version can be read. **Rules:** none.
4. **AC-001-US4-04** **Given** the data was changed by tests, **When** the tester runs the documented "reset and reload" commands, **Then** the database is again exactly in the state of scenarios 1 to 3. **Rules:** none.
5. **AC-001-US4-05** **Given** a seed password is missing from the local settings or is shorter than 10 characters, **When** the seed command runs, **Then** it stops with a message and writes nothing. **Rules:** none.
6. **AC-001-US4-06** **Given** the database already holds accounts, **When** the seed command runs, **Then** it stops with a message that says to reset first, and changes nothing. **Rules:** none.

---

### User Story 5 - Automatic checks on every pull request (Priority: P5)

A developer opens a pull request. The style, type, unit and API checks run without anyone starting them, on a database built from the SQL scripts, and the result is visible on the pull request. The same checks can be run locally with the same commands.

**Why this priority**: NFR11 and the Definition of Done (item 4) require green checks before a merge. It comes last because it automates what stories 1 to 4 provide.

**Independent Test**: Open a pull request with a deliberately failing test, a style error, and an out-of-date data-access definition (one at a time); each makes the matching check fail.

**Acceptance Scenarios**:

1. **AC-001-US5-01** **Given** a pull request that changes API code or the SQL scripts, **When** it is opened or updated, **Then** the API checks run: style, formatting, types, unit tests with a coverage report, and API tests against a database built from the scripts and loaded with the seed. **Rules:** none.
2. **AC-001-US5-02** **Given** a pull request that changes web client code, **When** it is opened or updated, **Then** the client checks run: style, formatting, types, the unit tests of the client and a production build. (Unit tests added by the decision of 14 Nov 2026.) **Rules:** none.
3. **AC-001-US5-03** **Given** the committed data-access definitions no longer match the SQL scripts, **When** the API checks run, **Then** they fail and name the definitions as out of date. **Rules:** none.
4. **AC-001-US5-04** **Given** the unit tests cover less than 80% of the statements of services and permission policies, **When** the API checks run, **Then** they fail. **Rules:** none.
5. **AC-001-US5-05** **Given** a developer wants to check before pushing, **When** they run the documented commands locally, **Then** the same checks run with the same result. **Rules:** none.

---

### Edge Cases

- The start command is run while an older database volume exists that was filled by the previous set-up (scripts loaded by the database image at first start): the scripts are recognized as already applied and are not applied again.
- Applying a SQL script fails half-way: the set-up job ends with an error, the API does not start, and the message names the script.
- The database needs longer to start than the API: the API waits for the set-up job to finish; it does not start against an empty database.
- The reset command is pointed at a database that is not a development or test database: it is refused unless the member confirms with an explicit option.
- The automated tests are pointed at the development database by mistake: the test run refuses to reset a database whose name does not end in `_test`.
- A request arrives without a request number: the API creates one and returns it in the answer.
- An endpoint returns a file or a redirect (needed by 002 and 004): such answers are not wrapped in the envelope.
- A material file of the seed is missing from the repository: the seed stops before it writes anything.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The repository MUST hold the API, the web client and the end-to-end tests as three separate projects next to the existing `database/` and `docs/` folders, with the folder layout of `specs/README.md`. (Story 1)
- **FR-002**: The system MUST start with one documented command that brings up the reverse proxy, the API, the database and a one-off database set-up job; only the reverse proxy is reachable from the network, and the database is reachable from the same machine only. (Story 1; NFR9; Architecture 5.2)
- **FR-003**: The database set-up job MUST apply `database/01_schema.sql`, `02_business_rules.sql` and `03_views.sql` in this order exactly once per database, and MUST create the separate database account that the API uses, which may not change or delete history and audit rows and may not empty any table. (Story 1; Constitution II; Architecture 4)
- **FR-004**: The API MUST offer a health address that answers without sign-in whether the API is up and the database reachable. (Story 1)
- **FR-005**: The repository MUST contain an example settings file that names every setting the system reads, with safe placeholders; the system MUST refuse to start when a required setting is missing and MUST name it. No real secret is committed. (Story 1; Constitution, Technical Constraints)
- **FR-006**: The data-access definitions MUST be generated from the database built from the SQL scripts and never edited by hand; table, column and enumeration names MUST be exactly those of the scripts. (Story 2; Constitution II)
- **FR-007**: The API MUST provide one shared way to run several writes as one transaction; no other code opens a database connection. (Story 2; `specs/README.md`, Transactions; Architecture 3.3 rule 6)
- **FR-008**: The API MUST turn every refusal by the rule function `raise_rule` or by a named constraint, including rules checked at the end of a transaction, into the answer "refused by a business rule" (status 409) whose error code is the rule or constraint name. This mapping MUST exist in exactly one place, with one table of English messages per rule name that later features extend. (Story 2; `specs/README.md`, Database rules to API errors)
- **FR-009**: The API MUST provide one shared clock that returns the database time and that automated tests can replace by a fixed time. (Story 2; `specs/README.md`, Time; test plan 2.6, cases T-2.3-5 to T-2.3-7)
- **FR-010**: Every JSON answer of the API MUST use the response envelope and the status codes of `specs/README.md`; answers that are files or redirects are exempt. (Story 3)
- **FR-011**: The API MUST validate request input at its edge and answer invalid input with status 400 and code `validation_failed`; unknown fields are refused. (Story 3; `specs/README.md`, Validation)
- **FR-012**: The API MUST answer an unexpected failure with a neutral message and a request number, and MUST write one log line per request (time, method, path, status, duration, user when known, request number) and the error detail under the same number. Passwords, tokens and session identifiers MUST never be logged. (Story 3; Architecture 6.3)
- **FR-013**: The web client MUST contain one request helper that sends requests to the API, unwraps the envelope and raises a typed error on failure; screens call the API only through it. (Story 3; Architecture 3.4)
- **FR-014**: The API and the web client MUST contain the empty modules and folders of the architecture (API: `auth`, `policy`, `admin`, `classes`, `materials`, `assessments`, `attempts`, `results`, `notifications`, and the shared `prisma` package; client: `app`, `features/<module>`, `shared/api`, `shared/ui`), so that each later feature adds files only inside its own module. (Stories 2 and 3; `specs/README.md`, feature table)
- **FR-015**: A seed command MUST load the fictional test data of section 4 of the Sprint 1 test plan (accounts, term, courses, classes, teaching assignments, enrollments, materials with their stored files and the one publication) into an empty database. (Story 4)
- **FR-016**: The seed MUST take the two seed passwords (ordinary and temporary) from the local settings, store them only in protected form, and stop without writing when one is missing or shorter than 10 characters. (Story 4; test plan section 4; US-7.2)
- **FR-017**: A documented reset command MUST bring a development or test database back to "scripts applied, no data", so that the seed can be loaded again. (Story 4; test plan section 4)
- **FR-018**: The API project and the web client project MUST each offer commands for style check, format check, type check and build; the API project also for unit tests with coverage and for API tests; the web client project also for unit tests (Decided 14 Nov 2026); the end-to-end project for running the browser journeys. (Story 5)
- **FR-019**: The automatic checks MUST run on every pull request that touches the matching part of the repository (API and SQL scripts; web client) and on `main`, on a database built from the SQL scripts. (Story 5; NFR11)
- **FR-020**: The API checks MUST fail when the committed data-access definitions differ from the ones generated from the scripts, and when unit tests cover less than 80% of the statements of services and permission policies. (Story 5; NFR11; test plan 2.4)
- **FR-021**: The skeleton MUST contain one worked example per test level (a unit test, an API test and a browser journey for the health address and the start page, and a unit test of the web client for the request helper and the start page) that later features copy. (Story 5; test plan 2.6, risk "most developers are new")
- **FR-022**: Automated tests MUST run against a real database built from the SQL scripts and loaded with the seed; a test run MUST refuse to reset a database whose name does not end in `_test`. (Stories 4 and 5; test plan 2.2)

### Key Entities

- **Local settings**: the values a machine needs to run the system (database account and password, the API's database account, seed passwords, site address). Named in the example file; real values stay on the machine.
- **Database set-up job**: the one-off step that applies the SQL scripts and creates the API's database account.
- **Rule-to-error table**: for each rule or constraint name of the database, the English message that the API shows. Owned by this feature; each later feature adds its rule names.
- **Seed data set**: the fictional accounts, academic structure and materials of the Sprint 1 test plan, section 4, plus one department, which the database requires for courses and lecturers.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A team member who has never run the project gets from a fresh clone to the start page showing "API: ok, database: ok" in 15 minutes or less, using only the README, with one start command.
- **SC-002**: 100% of the tables and enumerations of the SQL scripts are available to the code with their exact names; a difference makes the automatic checks fail.
- **SC-003**: For each of the five kinds of database refusal (rule function, unique constraint, check constraint, reference constraint, rule checked at the end of a transaction) an automated test shows that the caller receives status 409 with the rule or constraint name as code.
- **SC-004**: After the seed is loaded, the database holds exactly 8 accounts, 1 term, 2 courses, 2 classes, 2 teaching assignments, 2 enrollments, 3 materials with 4 versions and 1 publication, as listed in the test plan; reset and reload takes 2 minutes or less.
- **SC-005**: The automatic checks of a pull request finish in 10 minutes or less, and a pull request with a failing test, a style error or out-of-date data-access definitions shows a failed check.
- **SC-006**: Every JSON answer produced by the skeleton (health, the three failure cases) matches the shared envelope; this is asserted by automated tests.

## Assumptions

- Each team laptop has a container runtime with the compose command installed; nothing else has to be installed to run the system. Developers who change code also install the JavaScript runtime version named in the repository.
- On a laptop the secure connection uses a locally issued certificate. A browser shows a certificate warning until that certificate is trusted on the device; this is accepted for development and the demo.
- The API's own database account is created by the set-up job from a new script kept next to the SQL scripts. It grants and removes rights only; it changes no table, constraint, trigger or view. (Decided 14 Nov 2026: it stays a separate file, `database/setup/app_role.sql`; it is not merged into the three SQL scripts.)
- The seed adds one department (`SE`, "Software Engineering Department", no leader) because the schema requires a department for every course and every lecturer; the test plan does not name one.
- The seed gives all eight accounts a local password, as the test plan says ("seed accounts have local passwords so tests do not depend on Microsoft"); students and lecturers of the seed are therefore test accounts.
- Material M3 "DB syllabus" is stored with category syllabus and with A1 as its creator, because course `DB101` has no class and no lecturer in the seed.
- The upload files and roster files named in the test plan (for example `roster-new.xlsx`, `over-50MB.pdf`) are inputs of the tests of features 003 and 004 and are created there, not by this feature.
- The browser journeys (system test) are run by the tester on the test machine and locally; they are not part of the pull-request checks, which follow section 2.3 of the test plan (unit tests, integration tests, SQL smoke test).
- The web client has unit tests of its own (Decided 14 Nov 2026; the draft had browser journeys only). They cover client logic: form validation, data hooks and what a screen shows per role or state. They sit next to the code and run in the pull-request checks of the client. Screens as a whole are still tested through the browser journeys.
- No coverage threshold is set for the web client: the 80% of NFR11 stays the goal for services and permission policies. The decision of 14 Nov 2026 does not name a figure for the client; to be confirmed.
- Sign-in, sessions and permission guards are not part of this feature; the health address is the only endpoint and needs no sign-in. Feature 002 adds them.

## Decisions of 14 Nov 2026

Answered by the Tech Lead (`Questions_Human.md`, section E):

- E3: a business rule that refuses a request answers status 409 with the rule id as error code, as `specs/README.md` says (FR-008 and SC-003 confirmed).
- E4: the SQL scripts are the only source of schema changes; Prisma migrations and `prisma db push` are not used (FR-003 and FR-006 confirmed).
- E5: the rights of the API's database account stay in a separate file, `database/setup/app_role.sql`.
- E6: the data-access model of table `classes` keeps the introspected name `classes`; the definitions are never edited by hand (FR-006 confirmed).
- E7: validation errors are joined in one `message`; the response envelope gets no per-field errors, and forms also validate in the browser (FR-011 confirmed).
- E8: the web client gets unit tests, run with Vitest and React Testing Library and included in the pull-request checks of the client (changed from the draft; FR-018, FR-021, story 5 scenario 2).
- E9: the JavaScript runtime is Node.js 24 LTS.
