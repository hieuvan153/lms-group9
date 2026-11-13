# Test Plan and Test Cases, Sprint 1

Covers the stories of SRS version 1: US-7.1 to US-7.4, US-1.1 to US-1.5, US-2.1 to US-2.3.

The plan has two parts: the test strategy (what, why, when and how we test) and the test logistics (who tests, where, with which tools). The test cases follow.

## 1. Scope

In scope: the twelve stories above and the non-functional requirements that apply to them (NFR5 security, NFR6 privacy, NFR8 usability, NFR12 sign-in with Microsoft).

Not in scope in this sprint: performance and load (NFR1 to NFR4 need the exam module of Sprint 2), Microsoft's own sign-in pages, and the stories of later sprints.

## 2. Test strategy

### 2.1 Test levels

| Level | What is tested | Earlier name in this plan | Approach | Tool | Who | When |
|---|---|---|---|---|---|---|
| Unit test | One module at a time: business rules in services, the permission policy | Unit | Black box (equivalence partitioning, boundary values, decision table) and white box (coverage) | Jest | Developer of the story | With the code |
| Integration test | Linked modules, in two steps: database constraints and triggers; then each API endpoint through service, policy and database, with allowed and refused cases per role | Database, API | Bottom-up | SQL smoke test; Jest with Supertest | Database developer; backend developer | On every schema change; with the code |
| System test | The whole system in a real browser on the test machine: the test cases of section 6 | End to end | Black box | Playwright or manual | Tester | Days 9–10 of the sprint (19–20 Nov) |
| Acceptance test | The stories from the user's point of view: each story's "Done when" on the demo machine with seed data, and the NFR8 usability check with 5 first-time users | (new) | Black box | Manual | Product Owner, standing in for the client, with the Tester | Sprint review (20 Nov); final acceptance against the SRS on 21–25 Dec |

### 2.2 Integration approach

Bottom-up. The lowest layer is tested first and each layer is added on top of tested ones:

1. database rules (constraints and triggers) with the SQL smoke test;
2. services and the permission policy on a real test database;
3. API endpoints through HTTP;
4. the web client on the running API (system test).

The Jest tests are the drivers. Stubs are used only for Microsoft sign-in: a stub identity provider returns the email chosen by the test, so tests do not depend on Microsoft. Everything else runs on the real components, including PostgreSQL in Docker.

### 2.3 Regression

The whole automated suite (unit tests, integration tests, SQL smoke test) runs on every pull request. A pull request with a failing test is not merged. After a bug fix the Tester runs the failed case again, together with the other cases of the same story.

### 2.4 Coverage goal

Unit tests cover at least 80% of the statements of services and permission policies. The number comes from the Jest coverage report in CI. There is no coverage goal for controllers and screens in this sprint.

### 2.5 Entry, exit and severity

Entry: the story is merged and deployed on the test machine with seed data.

Exit: every test case below has run, no critical or high bug is open, the automated suite is green on `main`, and the coverage goal is met or the gap is written in the test report.

Severity: critical = data loss or access to another user's data; high = a story's main flow fails; medium = an alternative flow fails; low = cosmetic.

### 2.6 Test risks

| Risk | Effect | Response |
|---|---|---|
| The university tenant does not accept the application yet | Microsoft sign-in cannot be tested for real | T-7.1 cases run against the stub; T-7.1-1 is run once by hand with a team member's own university account when the registration works; until then it is reported as not run with real Microsoft |
| Stories are merged late in the sprint | Less than two days for the system test | Test cases are written before the code (this document); the Tester tests each story when it is merged, Must stories first |
| Most developers are new to Jest | Few or weak unit tests | The example feature of the skeleton has example tests; the reviewer checks tests against item 3 of the Definition of Done |
| Test data differs between machines | Results cannot be repeated | One seed script; the seed is reloaded before each group of cases |
| Cases depend on the clock or on an exact file size | Cannot be done reliably by hand | These cases are automated at the integration level, where the test sets the clock and builds the file |
| Only one Tester | System test is a bottleneck | Acceptance criteria are first checked by another developer (item 1 of the Definition of Done) |

## 3. Test logistics

| Who | Does what |
|---|---|
| Tester (QA) | Owns this plan and the test cases; runs the system test; files bugs; writes the sprint test report |
| Developer of a story | Writes unit tests with the code; fixes bugs of the story |
| Backend developers | Write the integration tests of each endpoint |
| Database developer | Maintains the SQL smoke test |
| Product Owner | Runs the acceptance test in the sprint review and accepts or rejects each story |
| Scrum Master | Makes sure every open bug on the Trello board has an owner |

Environment: the test machine runs the whole system with Docker Compose and the seed data. Browsers: current Chrome, Edge and Firefox on a laptop screen. Automated tests also run in CI on every pull request.

## 4. Test data

All data is fictional. The university domain configured on the test machine is `lms.test`.

Seed accounts have local passwords so tests do not depend on Microsoft. The passwords are set by the seed script and are not written in this document.

| Key | Email | Role | Code | State in the seed |
|---|---|---|---|---|
| A1 | `admin@lms.test` | Admin | – | Active |
| A2 | `admin2@lms.test` | Admin | – | Has a temporary password |
| L1 | `l1@lms.test` | Lecturer | GV001 | Responsible lecturer of class A |
| L2 | `l2@lms.test` | Lecturer | GV002 | Supporting lecturer of class A |
| L3 | `l3@lms.test` | Lecturer | GV003 | No teaching assignment |
| S1 | `s1@lms.test` | Student | 20260001 | Enrolled in class A |
| S2 | `s2@lms.test` | Student | 20260002 | Enrolled in class A |
| S3 | `s3@lms.test` | Student | 20260003 | Not enrolled |

Structure: term `2026-1` (07 Sep 2026 – 17 Jan 2027). Courses `SE101` Software Engineering and `DB101` Databases. Class A = `SE101-A` (active; L1 responsible, L2 supporting; S1 and S2 enrolled; no roster delegation). Class B = `SE101-B` (draft, no lecturer).

Materials:

- M1 "Week 1 slides" (course SE101), versions 1 and 2 (PDF). Version 1 is published to class A in Week 1: visible, no release time, no end time, download allowed.
- M2 "Week 2 slides" (course SE101), one version, not published.
- M3 "DB syllabus" (course DB101), one version, not published.

Files for upload: `week1-v3.pdf` (1 MB), `setup.exe` (1 MB), `exact-50MB.pdf` (52,428,800 bytes), `over-50MB.pdf` (52,428,801 bytes).

Roster files (row 1 is the header: student code, full name, email):

| File | Rows |
|---|---|
| `roster-new.xlsx` | 20260003, Student Three, `s3@lms.test`; 20260004, Student Four, `n4@lms.test` |
| `roster-missing-email.xlsx` | Row 2: 20260005, Student Five, (empty); row 3: 20260006, Student Six, `n6@lms.test` |
| `roster-enrolled.xlsx` | 20260001, Student One, `s1@lms.test` |
| `roster-lecturer.xlsx` | 20260009, Lecturer One, `l1@lms.test` |
| `roster-delegated.xlsx` | 20260008, Student Eight, `n8@lms.test` |
| `roster-bad-email.xlsx` | 20260007, Student Seven, `n7-at-lms.test` |
| `roster-other-code.xlsx` | 20260010, Student Two, `s2@lms.test` |

Reload the seed before each of the three groups of section 6. Inside a group, run the cases in ID order unless a precondition says otherwise. A case that changes the seed ends with the step that puts it back.

## 5. Test design techniques

The test cases are black-box cases. Four techniques are used. The Technique column of section 6 says which one produced each case: EP = equivalence partitioning, BVA = boundary value analysis, DT = decision table (with the rule number), UC = use-case-based (basic or alternative flow).

### 5.1 Equivalence partitioning

Each input is divided into classes whose members must give the same result. One case may cover several valid classes. Each invalid class has its own case.

| Input | Valid classes | Invalid classes |
|---|---|---|
| Microsoft account at sign-in (US-7.1) | Email of an active LMS account (T-7.1-1) | No LMS account (T-7.1-2); suspended account (T-7.1-3); email outside the university domain (T-7.1-5) |
| Local login (US-7.2) | Correct password of an active account (T-7.2-7) | Wrong password (T-7.2-3); suspended account (T-7.2-4) |
| New password (US-7.2) | 10 characters or more and different from the temporary one (T-7.2-6) | Shorter than 10 characters (T-7.2-2); same as the temporary one (T-7.2-5) |
| Page request (US-7.3) | Member of the class (T-7.3-5) | Wrong role (T-7.3-1); student not enrolled (T-7.3-2); lecturer not assigned (T-7.3-3); no session (T-7.3-4) |
| New account (US-7.4) | New email and code (T-7.4-4) | Email already used (T-7.4-1) |
| Roster row (US-1.4) | Existing student who is not enrolled, new student (both in T-1.4-1) | Email missing (T-1.4-2); already enrolled (T-1.4-3); teaches the class (T-1.4-4); badly formed email (T-1.4-7); email of another student code (T-1.4-8) |
| Person who imports (US-1.4) | Admin (T-1.4-1); responsible lecturer with delegation (T-1.4-6) | Responsible lecturer without delegation (T-1.4-5) |
| Content of a version (US-2.1) | File of an allowed type, PDF (T-2.1-1); external link (T-2.1-3) | File type not on the list, .exe (T-2.1-2) |
| File size (US-2.1) | Up to 50 MB (T-2.1-1, T-2.1-4) | Over 50 MB (T-2.1-5) |
| Person who publishes (US-2.2) | Responsible lecturer (T-2.2-2) | Supporting lecturer (T-2.2-1) |

### 5.2 Boundary value analysis

| Rule | Boundary | Values tested | Expected | Cases |
|---|---|---|---|---|
| A new local password has at least 10 characters | 10 characters | 9 characters; 10 characters | Refused; accepted | T-7.2-2; T-7.2-6 |
| A file is at most 50 MB | 52,428,800 bytes | Exactly 52,428,800 bytes; 52,428,801 bytes | Accepted; refused | T-2.1-4; T-2.1-5 |
| A material is visible from its release time | The release time | Now equals the release time; now is 1 second before it | Visible; not allowed | T-2.3-5; T-2.3-6 |

50 MB is taken as 50 × 1024 × 1024 bytes. The limit is a configuration value (SRS, assumption 2). At the release time itself the material is visible.

### 5.3 Decision table: access to a material

Conditions: role, enrollment or assignment in the class, publication state, release window. "–" in a condition means it does not matter. The 24 combinations reduce to 7 rules.

| | R1 | R2 | R3 | R4 | R5 | R6 | R7 |
|---|---|---|---|---|---|---|---|
| Role | Student | Student | Student | Student | Student | Lecturer | Lecturer |
| Active enrollment (student) or current assignment (lecturer) in the class | Y | Y | Y | Y | N | Y | N |
| Publication is visible (not hidden) | Y | Y | Y | N | – | – | – |
| Now is inside the release window | Y | N, before release | N, after end | – | – | – | – |
| **Action: the material opens** | X | – | – | – | – | X | – |
| **Action: not allowed** | – | X | X | X | X | – | X |
| Test cases | T-2.3-1, T-2.3-5 | T-2.2-3, T-2.3-6 | T-2.3-7 | T-2.3-2 | T-2.3-3, T-1.5-1 | T-2.3-8 | T-2.3-9 |

Two points to confirm at backlog refinement. Rule R6 assumes that a lecturer of the class still opens a hidden or unreleased publication; SRS version 1 does not say this in words. Admin is not in the table because SRS version 1 does not say whether an Admin opens class materials.

### 5.4 Use-case-based cases

For each use case of SRS section 3 that is built in Sprint 1 there is one case for the basic flow and one for each alternative flow. UC-23 View audit log, UC-24 Back up data and UC-25 Restore data are built in Sprint 3 and are tested there.

| Use case | Basic flow | Alternative flows |
|---|---|---|
| UC-1 Sign in, UC-2 Sign out, UC-20 Change local password | T-7.1-1, T-7.2-7 | T-7.1-2 to T-7.1-5, T-7.2-1 to T-7.2-6 |
| UC-21 Manage user accounts, UC-22 Change user roles | T-7.4-4 | T-7.4-1 to T-7.4-3 |
| UC-17 Manage courses, UC-18 Manage terms | T-1.1-3 | T-1.1-1, T-1.1-2 |
| UC-15 Create class, UC-16 Change class status, UC-4 View my classes | T-1.2-5, T-1.2-3 | T-1.2-1, T-1.2-2, T-1.2-4, T-1.2-6 |
| UC-14 Assign lecturers | T-1.3-2 | T-1.3-1, T-1.3-3 |
| UC-11 Import class roster, UC-13 Delegate roster management | T-1.4-1 | T-1.4-2 to T-1.4-9 |
| UC-12 Change enrollment status | T-1.5-1 | T-1.5-2, T-1.5-3 |
| UC-5 Create material, UC-6 Upload material version, UC-19 Upload course syllabus | T-2.1-1 | T-2.1-2 to T-2.1-5 |
| UC-8 Publish material, UC-9 Switch published version, UC-10 Hide published material, UC-7 Organize content by chapter or week | T-2.2-2 | T-2.2-1, T-2.2-3, T-2.2-4, T-2.2-5 |
| UC-3 View released materials | T-2.3-1 | T-2.3-2 to T-2.3-9 |
| Access control (applies to every use case) | T-7.3-5 | T-7.3-1 to T-7.3-4 |

## 6. Test cases

The Tester fills in "Actual" and "Pass/Fail" during the run. "Not allowed" means the request is refused without showing whether the resource exists. "Seed password" means the local password that the seed script gave the account.

T-2.1-4, T-2.1-5, T-2.3-5, T-2.3-6 and T-2.3-7 need an exact file size or an exact time. They are automated at the integration level; the Tester copies their result from the CI run.

### Accounts and access

| ID | Story | Technique | Precondition | Input / steps | Expected result | Actual | Pass/Fail |
|---|---|---|---|---|---|---|---|
| T-7.1-1 | US-7.1 | EP valid; UC basic | S1 is active | Choose "Sign in with Microsoft"; authenticate as `s1@lms.test` | Student home page opens | | |
| T-7.1-2 | US-7.1 | EP invalid | No LMS account has `nobody@lms.test` | Sign in with Microsoft as `nobody@lms.test` | Refused with the neutral message; no session | | |
| T-7.1-3 | US-7.1 | EP invalid | A1 has suspended S1 | Sign in with Microsoft as `s1@lms.test`. Afterwards A1 reactivates S1 | Refused with the same message as T-7.1-2; no session | | |
| T-7.1-4 | US-7.1 | UC alternative | S1 is signed in and has copied the URL of the class A page | Sign out; open the copied URL | Redirected to sign-in | | |
| T-7.1-5 | US-7.1 | EP invalid | – | Sign in with Microsoft as `guest@other.test` | Refused with the neutral message; no session | | |
| T-7.2-1 | US-7.2 | UC alternative | A2 has a temporary password | Log in as `admin2@lms.test` with the temporary password; then open the accounts page by URL | Forced to the change-password page; no other page opens | | |
| T-7.2-2 | US-7.2 | BVA | A2 is on the change-password page (after T-7.2-1) | New password `Exam#2026` (9 characters) | Refused; the password is not changed | | |
| T-7.2-3 | US-7.2 | EP invalid | A1 is active | Log in as `admin@lms.test` with password `wrong-password-1` | Refused with the neutral login message; no session | | |
| T-7.2-4 | US-7.2 | EP invalid | A1 has suspended S2 | Log in as `s2@lms.test` with the seed password. Afterwards A1 reactivates S2 | Refused with the same message as T-7.2-3; no session | | |
| T-7.2-5 | US-7.2 | EP invalid | A2 is on the change-password page | New password = the temporary password | Refused; the password is not changed | | |
| T-7.2-6 | US-7.2 | BVA | A2 is on the change-password page | New password `Exam#2026a` (10 characters) | Accepted; Admin home page opens; the temporary password no longer works | | |
| T-7.2-7 | US-7.2 | EP valid; UC basic | A1 is active | Log in as `admin@lms.test` with the seed password | Admin home page opens | | |
| T-7.3-1 | US-7.3 | EP invalid | S1 is signed in | Open the Admin accounts page by URL | Not allowed | | |
| T-7.3-2 | US-7.3 | EP invalid | S3 is signed in; S3 is not enrolled in class A | Open the class A page by URL | Not allowed | | |
| T-7.3-3 | US-7.3 | EP invalid | L2 is signed in; L2 has no assignment in class B | Open the class B page by URL | Not allowed | | |
| T-7.3-4 | US-7.3 | EP invalid | No session (no cookie) | Call the API endpoint that returns class A | 401 | | |
| T-7.3-5 | US-7.3 | EP valid | S1 is signed in; S1 is enrolled in class A | Open the class A page | The page opens | | |
| T-7.4-1 | US-7.4 | EP invalid | S1 exists | A1 creates an account with email `s1@lms.test`, name "Student Copy", role Student, code 20260099 | Refused: the email is already used | | |
| T-7.4-2 | US-7.4 | UC alternative | L2 is logged in in a second browser | A1 suspends L2; L2 opens the class A page. Afterwards A1 reactivates L2 | L2's session no longer works | | |
| T-7.4-3 | US-7.4 | UC alternative | L2 is logged in in a second browser | A1 revokes the Lecturer role of L2; L2 opens the class A page. Afterwards A1 grants the role again | L2 loses lecturer pages on the next request; the change is logged with who and when | | |
| T-7.4-4 | US-7.4 | EP valid; UC basic | No account has `l4@lms.test` or staff code GV004 | A1 creates an account: email `l4@lms.test`, name "Lecturer Four", role Lecturer, staff code GV004 | Account created and listed as active | | |

### Class setup and enrollment

| ID | Story | Technique | Precondition | Input / steps | Expected result | Actual | Pass/Fail |
|---|---|---|---|---|---|---|---|
| T-1.1-1 | US-1.1 | EP invalid | Course `SE101` exists | A1 creates a course with code `SE101`, title "Copy", 3 credits | Refused | | |
| T-1.1-2 | US-1.1 | EP invalid | – | A1 creates term `2026-2` with start 01 Feb 2027 and end 31 Jan 2027 | Refused | | |
| T-1.1-3 | US-1.1 | EP valid; UC basic | No course has code `SE102` | A1 creates a course: code `SE102`, title "Software Testing", 3 credits | Course created and listed | | |
| T-1.2-1 | US-1.2 | EP invalid | Class `SE101-A` exists in term `2026-1` | A1 creates a class with code `SE101-A` for course `SE101` in term `2026-1` | Refused | | |
| T-1.2-2 | US-1.2 | UC alternative | Class B is a draft with no responsible lecturer | A1 activates class B | Refused with the reason | | |
| T-1.2-3 | US-1.2 | UC basic | S1 is signed in | S1 opens "my classes" | Only class A is listed | | |
| T-1.2-4 | US-1.2 | UC alternative | Run last in this group. M1 is published to class A | A1 closes class A; S1 opens M1 | Still opens, read-only | | |
| T-1.2-5 | US-1.2 | EP valid; UC basic | No class `SE101-C` in term `2026-1` | A1 creates a class with code `SE101-C` for course `SE101` in term `2026-1` | Class created as a draft | | |
| T-1.2-6 | US-1.2 | EP invalid; UC alternative | A1 has created draft class `SE101-D` with S1 enrolled and L2 assigned as supporting lecturer | S1 opens "my classes"; L2 opens "my classes"; A1 opens the class administration | `SE101-D` is not listed for S1 and L2; A1 sees it with status Draft | | |
| T-1.3-1 | US-1.3 | EP invalid | L1 is the responsible lecturer of class A | A1 assigns L2 as a second responsible lecturer of class A | Refused | | |
| T-1.3-2 | US-1.3 | UC basic | L1 is the responsible lecturer of class A | A1 replaces L1 by L2 as responsible lecturer. Afterwards A1 replaces L2 by L1 again | Old assignment ended, new one current, both in the history with their dates | | |
| T-1.3-3 | US-1.3 | EP invalid | S1 is enrolled in class A; A1 has also given S1 the Lecturer role (staff code GV009) | A1 assigns S1 as supporting lecturer of class A | Refused | | |
| T-1.4-1 | US-1.4 | EP valid; UC basic | S3 is not enrolled; no account has code 20260004 | A1 imports `roster-new.xlsx` into class A | S3 enrolled; the account of 20260004 created and enrolled; summary: 2 enrolled, 1 created | | |
| T-1.4-2 | US-1.4 | EP invalid | – | A1 imports `roster-missing-email.xlsx` into class A | Row 3 imported; row 2 listed with its row number and the reason | | |
| T-1.4-3 | US-1.4 | EP invalid | S1 is enrolled in class A | A1 imports `roster-enrolled.xlsx` into class A | S1 skipped and reported; no second enrollment | | |
| T-1.4-4 | US-1.4 | EP invalid | L1 teaches class A | A1 imports `roster-lecturer.xlsx` into class A | Row rejected: teaches the class | | |
| T-1.4-5 | US-1.4 | EP invalid | L1 has no roster delegation for class A | L1 imports `roster-delegated.xlsx` into class A | Refused; nothing is imported | | |
| T-1.4-6 | US-1.4 | EP valid | A1 has granted L1 roster delegation for class A | L1 imports `roster-delegated.xlsx` into class A | Allowed; summary: 1 enrolled, 1 created | | |
| T-1.4-7 | US-1.4 | EP invalid | – | A1 imports `roster-bad-email.xlsx` into class A | Row 2 rejected: email badly formed; no account created | | |
| T-1.4-8 | US-1.4 | EP invalid | `s2@lms.test` belongs to student code 20260002 | A1 imports `roster-other-code.xlsx` into class A | Row 2 rejected: the email belongs to another student code | | |
| T-1.4-9 | US-1.4 | EP invalid | Student code 20260001 has an account with `s1@lms.test` | A1 imports `roster-email-mismatch.xlsx` (20260001, Student One, `other1@lms.test`) into class B | Row 2 rejected: email differs from the account of this student code; the account keeps `s1@lms.test`; no enrollment in class B | | |
| T-1.5-1 | US-1.5 | UC basic; DT R5 | S2 is enrolled in class A | A1 suspends S2's enrollment with reason "Long absence"; S2 opens M1 | History row added with who and when; S2 no longer opens class A materials | | |
| T-1.5-2 | US-1.5 | EP invalid | S1 is enrolled in class A | A1 changes S1's enrollment to withdrawn with an empty reason | Refused | | |
| T-1.5-3 | US-1.5 | UC alternative | S2's enrollment is suspended (after T-1.5-1) | A1 reactivates S2's enrollment with reason "Returned"; S2 opens M1 | History row added; S2 opens M1 again | | |

### Learning content

| ID | Story | Technique | Precondition | Input / steps | Expected result | Actual | Pass/Fail |
|---|---|---|---|---|---|---|---|
| T-2.1-1 | US-2.1 | EP valid; UC basic | M1 has versions 1 and 2 | L2 uploads `week1-v3.pdf` (1 MB) to M1 with change note "Fix typo" | Version 3 created; versions 1 and 2 unchanged | | |
| T-2.1-2 | US-2.1 | EP invalid | – | L2 uploads `setup.exe` (1 MB) to M1 | Refused; no version created | | |
| T-2.1-3 | US-2.1 | EP valid | – | L1 creates the material "Reading list" with the external link `https://example.org/reading` as first version and publishes it to class A; S1 opens it | Accepted; opens in a new tab for S1 | | |
| T-2.1-4 | US-2.1 | BVA | – | L2 uploads `exact-50MB.pdf` (52,428,800 bytes) to M1 | Accepted; a new version is created | | |
| T-2.1-5 | US-2.1 | BVA | – | L2 uploads `over-50MB.pdf` (52,428,801 bytes) to M1 | Refused before the upload completes; no version created | | |
| T-2.2-1 | US-2.2 | EP invalid | L2 is a supporting lecturer of class A | L2 publishes version 1 of M2 to class A | Not allowed | | |
| T-2.2-2 | US-2.2 | EP valid; UC basic | Version 1 of M1 is published to class A | L1 switches the publication of M1 from version 1 to version 2 | S1 sees version 2; the history has two rows | | |
| T-2.2-3 | US-2.2 | DT R2 | M2 is not published | L1 publishes version 1 of M2 to class A in Week 2 with release time tomorrow 08:00; S1 opens the materials of class A | S1 does not see M2 today | | |
| T-2.2-4 | US-2.2 | UC alternative | M3 belongs to course `DB101` | L1 publishes M3 to class A | Refused | | |
| T-2.2-5 | US-2.2 | EP invalid; EP valid | M2 has version 1 (PDF) and version 2 (`week2-notes.docx`) | L1 publishes version 2 with download not allowed; then L1 publishes version 1 with download not allowed | The first request is refused: download can be switched off only for PDF files and images. The second is accepted | | |
| T-2.3-1 | US-2.3 | DT R1; UC basic | M1 is published and visible; S1 is enrolled | S1 opens M1 and copies the file URL | The PDF opens in the browser | | |
| T-2.3-2 | US-2.3 | DT R4 | L1 has hidden the publication of M1 | S1 requests the file URL copied in T-2.3-1. Afterwards L1 shows M1 again | Not allowed | | |
| T-2.3-3 | US-2.3 | DT R5 | S3 is not enrolled in class A | S3 requests the file URL of M1 | Not allowed | | |
| T-2.3-4 | US-2.3 | UC alternative | L1 has set "download not allowed" on the publication of M1 | S1 requests the download URL of M1; then opens M1 in the browser | Download not allowed; the in-browser view still works | | |
| T-2.3-5 | US-2.3 | BVA; DT R1 | Test clock is 19 Nov 2026 10:00:00; M2 is published to class A with release time 19 Nov 2026 10:00:00 | S1 lists the materials of class A and opens M2 | M2 is listed and opens | | |
| T-2.3-6 | US-2.3 | BVA; DT R2 | Same publication; test clock is 19 Nov 2026 09:59:59 | S1 lists the materials of class A and requests the file URL of M2 | M2 is not listed; the request is not allowed | | |
| T-2.3-7 | US-2.3 | DT R3 | Test clock is 19 Nov 2026 10:00:00; M2 is published to class A with end time 19 Nov 2026 09:00:00 | S1 requests the file URL of M2 | Not allowed | | |
| T-2.3-8 | US-2.3 | DT R6 | L1 has hidden the publication of M1; L2 is a supporting lecturer of class A | L2 opens M1 from the materials of class A. Afterwards L1 shows M1 again | M1 opens for L2 | | |
| T-2.3-9 | US-2.3 | DT R7 | L3 has no assignment in class A | L3 requests the file URL of M1 | Not allowed | | |

## 7. Traceability

Every story of SRS version 1 has at least one positive and one negative case. Every use case of SRS section 3 has a basic-flow case and alternative-flow cases (section 5.4). Business rules covered: BR1, BR2, BR3, BR12, BR16.

| Story | Cases | Story | Cases |
|---|---|---|---|
| US-7.1 | T-7.1-1 to T-7.1-5 | US-1.3 | T-1.3-1 to T-1.3-3 |
| US-7.2 | T-7.2-1 to T-7.2-7 | US-1.4 | T-1.4-1 to T-1.4-9 |
| US-7.3 | T-7.3-1 to T-7.3-5 | US-1.5 | T-1.5-1 to T-1.5-3 |
| US-7.4 | T-7.4-1 to T-7.4-4 | US-2.1 | T-2.1-1 to T-2.1-5 |
| US-1.1 | T-1.1-1 to T-1.1-3 | US-2.2 | T-2.2-1 to T-2.2-5 |
| US-1.2 | T-1.2-1 to T-1.2-6 | US-2.3 | T-2.3-1 to T-2.3-9 |

Total: 64 cases.

## 8. Reporting

Bugs and test results are tracked on the team's Trello board. The Tester records each run in the Trello card of the story (pass or fail, bug link). Bugs are Trello cards with steps, expected and actual result, and severity, linked to the card of the story.

The sprint test report is this section 6 with "Actual" and "Pass/Fail" filled in, plus a summary: cases run, passed, failed, not run, open bugs by severity, and the unit coverage of services and policies.
