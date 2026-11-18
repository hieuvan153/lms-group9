# Quickstart: check classes and enrollment by hand

For a developer or the tester. Contract: [contracts/api.md](contracts/api.md). Seed accounts sign in with `SEED_PASSWORD` on the "Admin sign-in" form (they are test accounts). Roster files: `e2e/fixtures/rosters/` (written by `npm run fixtures:rosters` in `backend/`).

## Prerequisites

1. Features 001 and 002 are running (`docker compose up -d --build`), with `OIDC_STUB=true` and `ALLOW_TEST_ACCOUNTS=true`.
2. Reset and reload the seed (quickstart of feature 001, part B step 7).
3. Run the parts in order. A step that changes the seed ends by putting it back, as in the test plan.

## A. Courses and terms (US-1.1)

Sign in as `admin@lms.test`.

| # | Step | Expected result |
|---|---|---|
| 1 | Menu "Courses" | `DB101` and `SE101` are listed with title, credits and department |
| 2 | "New course": code `SE102`, title "Software Testing", 3 credits, department "Software Engineering Department" | Saved and listed (T-1.1-3) |
| 3 | "New course": code `SE101`, title "Copy", 3 credits | Refused in the form: "This course code is already used." (T-1.1-1) |
| 4 | Edit `SE102`: title "Software Testing and QA" | Saved |
| 5 | Delete `SE101` | Refused: "The course is in use and cannot be deleted. Archive it instead." |
| 6 | Delete `SE102` | Removed from the list |
| 7 | Menu "Terms" → "New term": code `2026-2`, name "Semester 2", start 01 Feb 2027, end 31 Jan 2027 | Refused: "The end date must be after the start date." (T-1.1-2) |
| 8 | Same form with end 30 Jun 2027 | Saved and listed |
| 9 | Delete term `2026-1` | Refused: "The term has classes and cannot be deleted." Delete `2026-2` → removed |
| 10 | Second browser as `l1@lms.test`: open `https://localhost/admin/courses` | "Not allowed" |

## B. Classes and "My classes" (US-1.2)

| # | Step | Expected result |
|---|---|---|
| 1 | As A1: menu "Classes" | `SE101-A` (Active, responsible Lecturer One) and `SE101-B` (Draft, no responsible lecturer) |
| 2 | "New class": course `SE101`, term `2026-1`, code `SE101-C` | Created with status Draft (T-1.2-5) |
| 3 | "New class": course `SE101`, term `2026-1`, code `SE101-A` | Refused: "This class code is already used in the term." (T-1.2-1) |
| 4 | "Activate" on `SE101-B` | Refused: "An active class needs exactly one responsible lecturer." (T-1.2-2) |
| 5 | Sign in as `s1@lms.test` (second browser) | "My classes" lists only `SE101-A` with course "Software Engineering", term `2026-1`, status Active, role Student (T-1.2-3) |
| 6 | As S1 press "Open" | The class page of `SE101-A` opens (T-7.3-5) |
| 7 | Sign in as `s3@lms.test`; "My classes" | "You have no classes yet." |
| 8 | As S3 paste the address of the class page copied in step 6; then replace the id in the address by a made-up UUID | "Not allowed" (T-7.3-2); the made-up address gives the same "Not allowed" page |
| 9 | Sign in as `l2@lms.test`; "My classes" | `SE101-A`, role Supporting. Open the class page of `SE101-B` by its address (id from the Admin's class list) → "Not allowed" (T-7.3-3) |
| 10 | Sign in as `l1@lms.test`; "My classes" | `SE101-A`, role Responsible |

Closing class A (T-1.2-4) is checked last, in part F.

## C. Teaching assignments (US-1.3)

As A1: "Classes" → `SE101-A` → "Lecturers".

| # | Step | Expected result |
|---|---|---|
| 1 | Open the page | Current: Lecturer One (Responsible, no delegation), Lecturer Two (Supporting), each with a start date |
| 2 | "Assign lecturer": Lecturer Two as Responsible | Refused: Lecturer Two is already assigned. "Assign lecturer": Lecturer Three as Responsible → refused: "The class already has a responsible lecturer. Use 'Replace responsible lecturer'." (T-1.3-1) |
| 3 | "Replace responsible lecturer" → Lecturer Two | Current: Lecturer Two (Responsible). Past: Lecturer One (Responsible) and Lecturer Two (Supporting), each with start and end date (T-1.3-2) |
| 4 | "Replace responsible lecturer" → Lecturer One; then "Assign lecturer": Lecturer Two as Supporting | The seed state is back; the history keeps all ended rows |
| 5 | "Accounts": grant `s1@lms.test` the Lecturer role (staff code `GV009`, department). Back in "Lecturers" of `SE101-A`: "Assign lecturer": Student One as Supporting | Refused: "A person cannot teach a class and be an active student of it." (T-1.3-3). Afterwards revoke the Lecturer role of S1 |
| 6 | "End" on Lecturer One (responsible, class active) | Refused: "An active class needs exactly one responsible lecturer." |
| 7 | In `SE101-B`: "Assign lecturer": Lecturer Three as Responsible; then "Activate" `SE101-B` in "Classes" | Class B is Active. (The seed is reloaded before part D.) |

## D. Roster import (US-1.4)

Reload the seed. As A1: "Classes" → `SE101-A` → "Roster".

| # | Step | Expected result |
|---|---|---|
| 1 | Open the page | Student One and Student Two, status Active, with student code, e-mail and the date since which the status holds; the delegation check box is unticked |
| 2 | "Import from Excel": `roster-new.xlsx` | Summary: 2 enrolled, 1 account created, 0 skipped, 0 rejected. The roster now has four students (T-1.4-1). In "Accounts", `n4@lms.test` exists as Student 20260004 with sign-in Microsoft |
| 3 | Import `roster-missing-email.xlsx` | 1 enrolled, 1 created, 1 rejected; detail "Row 2: the e-mail is missing." (T-1.4-2) |
| 4 | Import `roster-enrolled.xlsx` | 0 enrolled, 1 skipped; detail "Row 2: already enrolled." Student One appears once in the roster (T-1.4-3) |
| 5 | Import `roster-lecturer.xlsx` | 1 rejected; detail "Row 2: this person teaches the class." In "Accounts", Lecturer One still has only the Lecturer role (T-1.4-4) |
| 6 | Import `roster-bad-email.xlsx` | 1 rejected; "Row 2: the e-mail is badly formed."; no account with code 20260007 (T-1.4-7) |
| 7 | Import `roster-other-code.xlsx` | 1 rejected; "Row 2: the e-mail belongs to another student code." (T-1.4-8) |
| 8 | Second browser as `l1@lms.test`: open class `SE101-A` | No "Roster" tab. Opening `/classes/<id>/roster` by its address → "Not allowed" (T-1.4-5) |
| 9 | As A1 tick the delegation check box | Saved. As L1 reload: the "Roster" tab is there |
| 10 | As L1 import `roster-delegated.xlsx` | 1 enrolled, 1 created (T-1.4-6) |
| 11 | As A1 untick the delegation check box; as L1 reload | The "Roster" tab is gone; the roster address answers "Not allowed" |
| 12 | As A1 upload a text file renamed to `.xlsx`, then an .xlsx whose third header is "phone" | Each: "The file is not a valid roster: …"; nothing is imported |

## E. Enrollment status (US-1.5)

Reload the seed. As A1 on the roster of `SE101-A`.

| # | Step | Expected result |
|---|---|---|
| 1 | "Change status" on Student Two: Suspended, reason "Long absence", "Save" | Status Suspended with today's date; the history shows Suspended, Admin One, the time and the reason above the first row "Roster import"/"Seed" (T-1.5-1) |
| 2 | Second browser as `s2@lms.test` | "My classes" is empty; the address of class `SE101-A` answers "Not allowed" |
| 3 | "Change status" on Student One: Withdrawn, empty reason | "Save" is disabled; sending the request without a reason answers 400 (T-1.5-2) |
| 4 | "Change status" on Student Two: Active, reason "Returned" | Status Active; one more history row; S2 sees class `SE101-A` again (T-1.5-3) |
| 5 | "Change status" on Student Two: Active again | Refused: the enrollment already has this status |
| 6 | `docker compose exec db psql -U lms -d lms -c "select action, reason, old_data, new_data from audit_logs where action like 'enrollment.%' order by occurred_at desc limit 3"` | Two `enrollment.status_change` rows with old and new status and the reasons |

## F. Closed class (US-1.2, run last)

| # | Step | Expected result |
|---|---|---|
| 1 | As A1: "Classes" → "Close" on `SE101-A` | Status Closed |
| 2 | As S1: "My classes" | `SE101-A` is listed as Closed with "Open (read-only)"; the class page shows "This class is closed. It is read-only." |
| 3 | As A1 on the roster of `SE101-A` | No "Import from Excel"; sending the import request answers 409 `class_closed` |
| 4 | "Activate" on the closed class (request `POST /api/classes/<id>/activate`) | 409 `class_status_transition` |
| 5 | Reload the seed | – |

The second half of T-1.2-4 (S1 still opens material M1 in the closed class) is in the quickstart of feature 004.

## G. Timing (SC-001, SC-002)

| # | Step | Expected result |
|---|---|---|
| 1 | With a stopwatch, as A1: create a course, a term, a class, assign a responsible lecturer, activate, import a roster of 40 rows | 10 minutes or less |
| 2 | Import a generated roster of 200 new students | The summary appears within 30 seconds |

## H. Automated

| Command | Expected |
|---|---|
| `npm test` in `backend/` | Unit tests of `classes` pass; coverage of services ≥ 80% |
| `npm run test:api -- classes` in `backend/` | All files of `backend/test/classes` pass |
| `npm test` in `frontend/` | The client unit tests of `features/classes` pass |
| `npm test` in `e2e/` (seed reloaded) | `class-setup`, `my-classes`, `roster`, `enrollment-status` pass |
