# Test Plan and Test Cases, Sprint 1

Covers the stories of SRS version 1: US-7.1 to US-7.4, US-1.1 to US-1.5, US-2.1 to US-2.3.

## 1. Approach

| Level | What | Tool | Who | When |
|---|---|---|---|---|
| Unit | Business rules in services, permission policy | Jest | Developer of the story | With the code |
| API | Each endpoint: allowed and refused cases per role | Jest with Supertest | Backend developer | With the code |
| Database | Constraints and triggers | SQL smoke test | Database developer | On every schema change |
| End to end | The user journeys below in a real browser | Playwright or manual | Tester | Days 9–10 of the sprint |

Entry: the story is merged and deployed on the test machine with seed data. Exit: every test case below has run, no critical or high bug is open.

Severity: critical = data loss or access to another user's data; high = a story's main flow fails; medium = an alternative flow fails; low = cosmetic.

## 2. Test data

Seed accounts with local passwords so tests do not depend on Microsoft: one Admin, two lecturers (L1, L2), three students (S1, S2, S3). One course with two classes in the current term: class A (active; L1 responsible, L2 supporting; S1 and S2 enrolled) and class B (draft). One material with two versions, version 1 published to class A.

## 3. Test cases

### Accounts and access

| ID | Story | Steps | Expected |
|---|---|---|---|
| T-7.1-1 | US-7.1 | Sign in with a Microsoft account whose email is a seeded student | Student home page opens |
| T-7.1-2 | US-7.1 | Sign in with a Microsoft account whose email has no LMS account | Refused with the neutral message; no session |
| T-7.1-3 | US-7.1 | Suspend S1, then S1 signs in with Microsoft | Refused with the same message |
| T-7.1-4 | US-7.1 | Sign out, then open a class page by URL | Redirected to sign-in |
| T-7.2-1 | US-7.2 | Admin logs in with a temporary password | Forced to the change-password page; no other page opens |
| T-7.2-2 | US-7.2 | Set a new password shorter than 10 characters | Refused |
| T-7.2-3 | US-7.2 | Log in with a wrong password; log in to a suspended account | Same message in both cases |
| T-7.3-1 | US-7.3 | S1 opens an Admin page by URL | Not allowed |
| T-7.3-2 | US-7.3 | S3 (not enrolled) opens class A by URL | Not allowed |
| T-7.3-3 | US-7.3 | L2 opens class B, where L2 has no assignment | Not allowed |
| T-7.3-4 | US-7.3 | Call a class API without a session | 401 |
| T-7.4-1 | US-7.4 | Admin creates an account with an email that already exists | Refused |
| T-7.4-2 | US-7.4 | Admin suspends L2 while L2 is logged in; L2 opens a page | L2's session no longer works |
| T-7.4-3 | US-7.4 | Admin revokes the Lecturer role of L2 | L2 loses lecturer pages on the next request; the change is logged |

### Class setup and enrollment

| ID | Story | Steps | Expected |
|---|---|---|---|
| T-1.1-1 | US-1.1 | Create a course with an existing code | Refused |
| T-1.1-2 | US-1.1 | Create a term whose end date is before its start date | Refused |
| T-1.2-1 | US-1.2 | Create a class with a code already used in the term | Refused |
| T-1.2-2 | US-1.2 | Activate class B, which has no responsible lecturer | Refused with the reason |
| T-1.2-3 | US-1.2 | S1 opens "my classes" | Only class A is listed |
| T-1.2-4 | US-1.2 | Close class A; S1 opens a published material | Still opens, read-only |
| T-1.3-1 | US-1.3 | Assign L2 as a second responsible lecturer of class A | Refused |
| T-1.3-2 | US-1.3 | Replace L1 by L2 as responsible | Old assignment ended, new one current, both in history |
| T-1.3-3 | US-1.3 | Assign S1's user as lecturer of class A | Refused |
| T-1.4-1 | US-1.4 | Import a file with S3 and a new student N1 | S3 enrolled; N1's account created and enrolled; summary 2 enrolled, 1 created |
| T-1.4-2 | US-1.4 | Import a file with a row without email and a valid row | Valid row imported; the other listed with its row number and reason |
| T-1.4-3 | US-1.4 | Import a file containing S1, already enrolled | Skipped and reported |
| T-1.4-4 | US-1.4 | Import a file containing L1's email with a student code | Rejected: teaches the class |
| T-1.4-5 | US-1.4 | L1 imports without delegation; then with delegation | Refused; then allowed |
| T-1.5-1 | US-1.5 | Suspend S2 with a reason | History row added; S2 no longer opens class A materials |
| T-1.5-2 | US-1.5 | Change status without a reason | Refused |

### Learning content

| ID | Story | Steps | Expected |
|---|---|---|---|
| T-2.1-1 | US-2.1 | L2 uploads a PDF as a new version | Version 3 created; versions 1 and 2 unchanged |
| T-2.1-2 | US-2.1 | Upload an .exe file; upload a 60 MB PDF | Both refused |
| T-2.1-3 | US-2.1 | Create a version from an external link | Accepted; opens in a new tab for students |
| T-2.2-1 | US-2.2 | L2 (supporting) publishes a version to class A | Not allowed |
| T-2.2-2 | US-2.2 | L1 switches the publication from version 1 to 2 | Students see version 2; history has two rows |
| T-2.2-3 | US-2.2 | L1 publishes with a release time of tomorrow | S1 does not see it today |
| T-2.2-4 | US-2.2 | L1 publishes a material of another course to class A | Refused |
| T-2.3-1 | US-2.3 | S1 opens the published PDF | Opens in the browser |
| T-2.3-2 | US-2.3 | S1 requests the file URL of a hidden publication | Not allowed |
| T-2.3-3 | US-2.3 | S3 (not enrolled) requests the file URL of class A's material | Not allowed |
| T-2.3-4 | US-2.3 | Download disabled; S1 requests the download URL | Not allowed; in-browser view still works |

## 4. Traceability

Every story of SRS version 1 has at least one positive and one negative case. Business rules covered: BR1, BR2, BR3, BR12, BR16.

## 5. Reporting

The Tester records each run in the Trello card of the story (pass or fail, bug link). Bugs are Trello cards with steps, expected and actual result, and severity. The sprint test report lists cases run, passed, failed and open bugs by severity.
