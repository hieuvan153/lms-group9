# Test Plan, Sprint 3

Task 3.10, 9 and 10 Dec 2026. Tester: Dovydas Gelmanas; acceptance checklist with Hoàng Bảo Long (Scrum Master, Business Analyst). The baseline is [SRS version 3](../requirements/srs-v3.md), accepted by the Product Owner on 5 Dec 2026 and merged in PR #44.

This document holds two things:

1. **Regression test cases**: the five most important user journeys of the release, J1 to J5, run end to end in the browser (section 3).
2. **Acceptance test checklist**: one line per requirement of SRS version 3, in [acceptance-checklist-sprint-3.md](acceptance-checklist-sprint-3.md) (section 4).

The system test of task 3.11 runs both and adds its own section to this document, as task 2.11 did in the [Sprint 2 plan](test-plan-sprint-2.md). The method is the one of the [Sprint 1 plan](test-plan-sprint-1.md): test levels (section 2.1), integration (2.2), regression (2.3), entry, exit and severity (2.5), reporting (8).

## 1. Scope

In scope: everything that SRS version 3 adds (features 009 to 012, the three use cases moved from Sprint 2: UC-34, UC-44, UC-45, and the exceptions of US-4.5), and the regression of Sprints 1 and 2 along the five journeys.

Cut order (SRS version 3, decisions 43 and 48): if task 3.7 runs late, the exceptions (US-4.5) are cut first, then the regrading (US-5.9); if task 3.8 runs late, the deadline reminder is cut. A step or a checklist line of a cut part is reported as **Not run (cut)**, not as failed. The steps concerned are marked "(cut order)" below.

Not in scope: essay questions, AI assistance and integrity monitoring (BR9, BR14: "Later"), e-mail.

## 2. Test data

Accounts and class as in the [Sprint 1 plan](test-plan-sprint-1.md) section 4, from `database/seed/seed-data.json`. All accounts use the password `SEED_PASSWORD` of `.env`.

| Short | Account | In class `SE101-A` |
|---|---|---|
| A1 | `admin@lms.test`, Admin One | – |
| L1 | `l1@lms.test`, Lecturer One | responsible lecturer |
| L2 | `l2@lms.test`, Lecturer Two | supporting lecturer |
| L3 | `l3@lms.test`, Lecturer Three | none |
| S1 | `s1@lms.test`, Student One, code `20260001` | enrolled |
| S2 | `s2@lms.test`, Student Two, code `20260002` | enrolled |
| S3 | `s3@lms.test`, Student Three, code `20260003` | not enrolled |

Seed rows the journeys use:

- Materials "Week 1 slides" (published) and "Week 2 slides" (not published).
- "SE101 question bank" with Q1 to Q3 approved; L1 has the manage permission, L2 the author permission.
- AS1 "Week 3 quiz": practice, open, 20 minutes, 3 attempts, no attempt.
- AS3 "Week 2 test": assessed, closed two days ago, maximum 10 (Q1 4 marks, Q2 3, Q3 3), one attempt each, results not published, nothing released. S1 answered "Incremental development", "False", "Scrum" (4 + 0 + 3 = 7); S2 answered "Waterfall", "True", "stand up" (0 + 3 + 0 = 3).
- Q3 version 2, approved, which also accepts "stand up" (added by task T003 of feature 010; J4 step 9 needs it).

The journeys do not use the announcement and the closed "Week 1 quiz" that the quickstart of feature 011 names, because the seed on `main` does not have them yet.

## 3. Regression test cases: top 5 user journeys

### 3.1 Why these five

Each journey is a path that a real user of the release follows from start to end, and each crosses the features of several sprints, so a break anywhere along it shows up. Together they touch every business process BP1 to BP7:

| Journey | Who | Business processes | Features |
|---|---|---|---|
| J1 A student follows the class | Student, Lecturer | BP1, BP2, BP6 | 002, 003, 004, 011 |
| J2 A quiz from the question to the submission | Lecturer, Student | BP3, BP4, BP5, BP6 | 005, 006, 007, 008, 009, 010, 011 |
| J3 Results go out | Lecturer, Student | BP5, BP6 | 009, 011 |
| J4 A student questions a mark | Student, Lecturer | BP5, BP6 | 009, 010, 011 |
| J5 The Admin checks the trail and keeps the data safe | Admin | BP1, BP7 | 002, 004, 009, 012 |

The column "Checks" names the acceptance criteria that a step checks; [specs/traceability.md](../../specs/traceability.md) gives the rule and the automated tests of each. Steps marked "regression" check a criterion of Sprint 1 or 2 again.

### 3.2 How the journeys are run

- **Order:** reload the seed once (quickstart of feature 001, part B step 7), then run J1, J2, J3, J4 and J5 in this order without reloading. J4 needs the results that J3 publishes; J5 reads the audit entries that J1 to J4 leave and then restores a backup.
- **Browsers:** two at a time (or a normal and a private window), one for a lecturer and one for a student. The run of task 3.11 uses Chrome; J1 to J3 are repeated in Edge and Firefox (NFR8e).
- **Environment:** Docker Compose as in the Sprint 2 plan, section "Environment", with `OIDC_STUB=true`, `ALLOW_TEST_ACCOUNTS=true`, `NODE_ENV=development`, `GRADING_INTERVAL_MS=10000` and `DEADLINE_REMINDER_INTERVAL_MS` at its default. The folder `backups/` must be writable by the API (quickstart of feature 012, prerequisite 3).
- **When:** in the system test of task 3.11 on `main` after tasks 3.6 to 3.9 are merged, and again after every fix of a high or critical bug before the demo.
- **Result:** "Pass", or "Fail" with the bug number of Trello. A step that cannot run because an earlier step failed is "Blocked".

### 3.3 R0 Automated regression

| # | Step | Expected result | Checks | Result |
|---|---|---|---|---|
| R0.1 | CI run of `main` at the revision under test: backend unit and API tests, SQL smoke test, client tests | All green; copy the coverage of services and policies from the report | NFR11a | |
| R0.2 | In `e2e/`: `npm test` on Chrome, Edge and Firefox | Every journey passes; documented `fixme` cases are listed in the report | regression 001 to 009 | |
| R0.3 | `python scripts/spec_trace.py --check` | 0 errors: every criterion has a test in the table of its `tasks.md` | NFR11a | |

### 3.4 J1 A student follows the class

Precondition: seed reloaded. Browser 1: S1. Browser 2: L1, then L2.

| # | Step | Expected result | Checks | Result |
|---|---|---|---|---|
| J1.1 | Browser 1: sign in as S1 | "My classes" shows `SE101-A Software Engineering`; the notification symbol is in the header. Write down its number N (N = 0 when it shows no number) | regression 002, 003; AC-011-US1-02 | |
| J1.2 | Open `SE101-A` → "Materials" → "Week 1 slides" | The PDF opens; "Week 2 slides" is not listed | regression 004 | |
| J1.3 | Browser 2: as L1, `SE101-A` → "Materials" → publish "Week 2 slides" to week 2 without a release time. Browser 1: leave the page open and do not touch it | Within 60 seconds, without a reload, the symbol shows N + 1 | AC-011-US2-01, AC-011-US1-03, NFR3d | |
| J1.4 | Browser 1: select the symbol | "Notifications" lists "New material: Week 2 slides" first, in bold, with class `SE101-A` and the time | AC-011-US1-01 | |
| J1.5 | Select that line | It is marked as read, the symbol shows N, and the materials of `SE101-A` open with "Week 2 slides" | AC-011-US1-10, AC-011-US1-04 | |
| J1.6 | Browser 2: sign in as L2 (supporting), `SE101-A` → "Announcements" → "Post announcement": title "Room change", text "Thursday in D9-301." on two lines | Posted; listed first with "Lecturer Two", the time and both lines | AC-011-US3-01 | |
| J1.7 | Browser 1: "Notifications" → "Mark as read" on "Announcement: Room change"; reload | The line stays read; "Unread only" does not list it | AC-011-US1-04, AC-011-US1-08 | |
| J1.8 | Browser 2: sign in as S2 → "Notifications" | "Announcement: Room change" is unread for S2 | AC-011-US1-05 | |
| J1.9 | Browser 1 (S1): `SE101-A` → "Announcements" | "Room change" with title, text, author and time; no "Post announcement" button | AC-011-US3-02, AC-011-US3-06 | |
| J1.10 | Browser 2: sign in as S3; open the address of the announcements of `SE101-A` from step J1.9 | "Not allowed" | AC-011-US3-03 | |

### 3.5 J2 A quiz from the question to the submission

Precondition: J1 done. Browser 1: S1. Browser 2: L2, then L1.

| # | Step | Expected result | Checks | Result |
|---|---|---|---|---|
| J2.1 | Browser 2: as L2, "Question banks" → "SE101 question bank" → new single-choice question "Which role owns the sprint backlog?" with the options "Developers" (correct) and "Scrum Master"; submit for review. As L1: approve it | The version is approved with reviewer Lecturer One | regression 005 (US-3.2, US-3.3) | |
| J2.2 | As L2: `SE101-A` → "Assessments" → new practice assessment "Flow quiz": opens now, closes in 3 days, 20 minutes, 2 attempts; the new question (2 marks) and Q2 (1 mark). As L1: publish it | Published by Lecturer One | regression 006 (US-3.4, US-3.6) | |
| J2.3 | Browser 1 (S1): "Notifications" → select "New assessment: Flow quiz" | The page "Assessments" opens with "Flow quiz", "Open", 2 attempts left and "Start" | AC-011-US1-10, AC-011-US2-07 | |
| J2.4 | S1: "My progress" | The card `SE101-A` lists "Flow quiz" as "Open" with its opening and closing time; the page has no "Start" and no number of attempts | AC-011-US4-01, AC-011-US4-04, SRS 4.4 US-6.1 last line | |
| J2.5 | Browser 2 (L1): `SE101-A` → "Participation" | "Flow quiz": 0 submitted, 0 in progress, 2 not submitted; "Not submitted" lists Student One and Student Two, "Not started"; no mark anywhere | AC-011-US5-01, AC-011-US5-02, AC-011-US5-05 | |
| J2.6 | S1: "Assessments" → "Flow quiz" → "Start"; answer "Developers" and wait for "Saved" | About 20:00 left; "Saved" | regression 007 (US-4.2, US-4.3) | |
| J2.7 | L1: "Results" → "Flow quiz" → "Exceptions" → "Record exception": "Time extension", student code `20260001`, 10 minutes, reason "Network failure in the room." (cut order) | Listed with type, Student One, reason, effect, Lecturer One and the time; the deadline of attempt 1 is 10 minutes later | AC-010-US4-01, AC-010-US4-14 | |
| J2.8 | S1: answer "True" for the second question and wait for "Saved" (cut order) | Within 5 seconds of the save the time left is about 10 minutes longer than before | AC-010-US4-01, NFR1d | |
| J2.9 | L1: "Participation" | "Flow quiz": 0 submitted, 1 in progress, 1 not submitted; Student One "In progress" | AC-011-US5-01, AC-011-US5-02 | |
| J2.10 | S1: if J2.7–J2.8 were cut, answer "True" for the second question and wait for "Saved"; then reload the exam page, "Submit" and confirm | After the reload both answers are there; "Submitted", "2 of 2 answered". A new notification "Submission received: Flow quiz" | regression 007 (US-4.3, US-4.4); AC-011-US2-05 | |
| J2.11 | S1: "My progress" | "Flow quiz" is "Submitted", without a score | AC-011-US4-02, AC-011-US4-05 | |
| J2.12 | L1, 15 seconds later: "Results" → "Flow quiz" | One line: Student One, attempt 1, "Submitted", 3 / 3, not published. "Open" shows both questions with the answer, the key and the marks, in the order of the assessment | regression 008 (US-5.1); AC-009-US1-02, AC-009-US1-06 | |
| J2.13 | S1: "My results" | "Flow quiz" is not listed | AC-009-US3-02, AC-009-US2-08 | |

### 3.6 J3 Results go out

Precondition: J2 done. Uses AS3 "Week 2 test" of the seed.

| # | Step | Expected result | Checks | Result |
|---|---|---|---|---|
| J3.1 | As L2: `SE101-A` → "Results" | "Week 2 test": 2 submitted, 0 published, 2 not published; average 5.00, highest 7, lowest 3 (hand calculation: (7 + 3) / 2) | AC-009-US1-01, AC-009-US1-05, NFR4b | |
| J3.2 | L2: "Week 2 test" → open Student Two's attempt; time it from the class page | Q1 0 / 4, Q2 3 / 3, Q3 0 / 3 with answers and keys, found in under 1 minute. L2 has no "Publish results" | AC-009-US1-06, AC-009-US2-04, NFR8a | |
| J3.3 | As S1: "My results" | "Week 2 test" is not listed | AC-009-US2-08 | |
| J3.4 | As L1: "Week 2 test" → "Publish results" → confirm | Both lines "Published" with Lecturer One and the time | AC-009-US2-01 | |
| J3.5 | As S1 and as S2: "Notifications" | Each has exactly one "Results published: Week 2 test"; it names no mark | AC-009-US2-02, AC-011-US2-07, NFR6e | |
| J3.6 | L1: "Publish results" again | The page says there was nothing new to publish; S1 and S2 get no second notification | AC-009-US2-06 | |
| J3.7 | S1: "My results" → "Week 2 test" → "Open" | Listed with `SE101-A`, attempt 1, 7 / 10 and the date of publication; the result shows the total and the numbers of the three questions with their maximum, no question text and no mark per question | AC-009-US3-01, AC-009-US3-06 | |
| J3.8 | S1: open the address of S2's result (copy the id from L1's page) | "Not allowed", the same as for an address that does not exist | AC-009-US3-03, NFR6d | |
| J3.9 | S1: "My progress" | "Week 2 test" is "Submitted" with 7 / 10 | AC-011-US4-05 | |
| J3.10 | L1: "Release responses" → confirm. S1: reload the result | S1 sees each question text, its options and the own answer, but no key and no mark per question | AC-009-US5-01, NFR6c | |
| J3.11 | L1: "Release answers" → confirm. S1: reload | S1 also sees the correct answer, the mark and the explanation of each question. L1's page no longer offers "Release answers" and shows the first release time | AC-009-US5-02, AC-009-US5-07 | |
| J3.12 | L1: "Results" → "Export to Excel"; open the file in Excel | `results-SE101-A-<YYYYMMDD>.xlsx` opens without a warning; header row and one row each for Student One and Student Two; "Week 2 test" 7 and 3; the cells of "Flow quiz" and "Week 3 quiz" are empty, not 0 | AC-009-US4-01, AC-009-US4-02, NFR8g | |
| J3.13 | As L2: "Results" | No "Export to Excel" | AC-009-US4-04 | |

### 3.7 J4 A student questions a mark

Precondition: J3 done (results of "Week 2 test" published, responses and answers released).

| # | Step | Expected result | Checks | Result |
|---|---|---|---|---|
| J4.1 | As S2: "My results" → "Week 2 test" → "Open" | 3 / 10; the panel "Review" says "You can request a review until <time of J3.4 + 7 days>". Write the date down | AC-010-US1-09 | |
| J4.2 | S2: "Request a review": target "Question 3", reason "I wrote 'stand up', which is the same as 'stand-up'." → "Send request"; time it from the result page | Listed: Question 3, "Open", the time; done in under 2 minutes | AC-010-US1-02, NFR8b | |
| J4.3 | S2: the same request again | Refused in the dialog: "A review request for this result or question is already open." | AC-010-US1-03 | |
| J4.4 | As S1: "Week 2 test" → "Request a review": target "The whole result", reason "Please check question 2." | Listed, "Open" | AC-010-US1-01 | |
| J4.5 | As L2: `SE101-A` → "Review requests" | Both open requests with student, assessment, target, reason and time; no "Decide" | AC-010-US2-01, AC-010-US2-06 | |
| J4.6 | As L1: "Decide" on S2's request → "Accept", mark of question 3 = 3, note "\"stand up\" is the same answer as \"stand-up\"." → save | "Accepted" with the note. In "Results" → "Week 2 test" Student Two shows 6 / 10, "Published"; the attempt lists version 2 (Review, 6, the note, Lecturer One) and version 1 (Automatic, 3) | AC-010-US2-02, AC-010-US2-09, AC-009-US1-07 | |
| J4.7 | As S2: reload the result; "Notifications" | 6 / 10, "Corrected", the history with version 1 (3) and the reason; the request "Accepted" with the note; the review date is still that of J4.1. Notification "Your review request was accepted: Week 2 test" | AC-009-US3-05, AC-010-US1-08, AC-010-US1-10 | |
| J4.8 | L1: "Decide" on S1's request → "Reject", note "The key of question 2 is True." | "Rejected" with the note; S1 still 7 / 10 with no new version; S1 gets a notification of the decision | AC-010-US2-03 | |
| J4.9 | L1: "Results" → "Week 2 test" → "Regrade a question" → question 3 → version 2, reason "\"stand up\" must be accepted." → confirm (cut order) | The decision is listed: question 3, version 1 → 2, Lecturer One, the time. Each of the two attempts has a new result version (Regrade); totals stay 7 and 6, so no student is notified | AC-010-US3-01, AC-010-US3-02, AC-010-US3-03 | |
| J4.10 | As S2: open the result (cut order) | Question 3 shows the text that was delivered, and as accepted answers the four of version 2; total 6 / 10 | AC-010-US3-06 | |
| J4.11 | L1: "Regrade a question" → question 3 (cut order) | Version 2 is no longer offered | AC-010-US3-07 | |

### 3.8 J5 The Admin checks the trail and keeps the data safe

Precondition: J1 to J4 done, without a seed reload. Sign in as A1.

| # | Step | Expected result | Checks | Result |
|---|---|---|---|---|
| J5.1 | Menu "Audit log" | Newest first, each with time, actor (name and e-mail), action and kind: at least `regrade.decide` (if J4.9 ran), `result.correct`, two `review_request.decide`, `assessment.release_answers`, `assessment.release_responses`, `result.publish`, `assessment_exception.record` (if J2.7 ran), `assessment.publish` and `publication.publish` from J1 to J4 | AC-012-US1-01, AC-012-US2-01 | |
| J5.2 | "Kind of change": Results | `result.publish` is listed (although it names an assessment); with "Assessments" it is not | AC-012-US1-04, AC-012-US1-10 | |
| J5.3 | Find the correction of J4.6 with the filters (today, actor `l1@`) and open its "Details"; time it | Found in under 1 minute: `result.correct`, version 1 → 2, the note of J4.6, Lecturer One; no mark, no key, no answer | AC-012-US1-09, AC-012-US2-04, NFR8c | |
| J5.4 | Look for the announcement "Room change" and the notifications of J1 to J4 | None is in the audit log | NFR7d | |
| J5.5 | "From" and "To": yesterday; then "Actor": `nobody` | "No entries match." each time | AC-012-US1-02, AC-012-US1-05 | |
| J5.6 | Second browser as L1: open `/admin/audit-log` and `/admin/backups` | "Not allowed" for both | AC-012-US1-06, AC-012-US3-05 | |
| J5.7 | A1: menu "Backups" → "Start backup"; time it | Under 2 minutes a line appears: a name like `20261215-093000`, the time, "Admin One", two sizes above 0. The audit log has `backup.create` under "Operations". Write the name down | AC-012-US3-01, AC-012-US3-02, NFR10a | |
| J5.8 | A1: "Accounts" → create the student `after@lms.test`, code `20269002`. L1: post the announcement "After backup" in `SE101-A` | Both exist: these are the changes after the backup | – | |
| J5.9 | On the server machine: `./scripts/restore.sh <name>`; answer `no` | "Cancelled. Nothing was changed."; `after@lms.test` still exists | AC-012-US4-02 | |
| J5.10 | `./scripts/restore.sh <name>`; type the backup name | The script prints stop, safety copy, restore, files, start, and ends with "Restored <name>." | AC-012-US4-01, AC-012-US4-04 | |
| J5.11 | Sign in as S1: open "Week 1 slides"; "My results" → "Week 2 test" | Sign-in works, the PDF opens, the result shows 7 / 10 | AC-012-US4-01, NFR10b | |
| J5.12 | A1: "Accounts", search `after@`; S1: announcements of `SE101-A` | No such account; no "After backup" | NFR10c | |
| J5.13 | A1: "Audit log" and "Backups"; on the server `ls backups` | The first entry is `backup.restore` with actor "System" and the name; the backup is still listed; a folder `pre-restore-<time>` exists | AC-012-US4-04, AC-012-US4-06, AC-012-US3-06 | |

### 3.9 Totals

| Journey | Steps | Acceptance criteria checked | NFR statements checked |
|---|---|---|---|
| R0 Automated regression | 3 | all, through the automated suite | NFR11a |
| J1 A student follows the class | 10 | 12 | 1 |
| J2 A quiz from the question to the submission | 13 | 16 | 1 |
| J3 Results go out | 13 | 19 | 6 |
| J4 A student questions a mark | 11 | 18 | 1 |
| J5 The Admin checks the trail and keeps the data safe | 13 | 17 | 5 |

A journey passes when every step passes. The criteria that the journeys do not reach (refusals, races, the clock, a closed class, a cancelled assessment, the reminder, the restore on a second machine) are checked by their automated tests and the quickstarts, line by line in the acceptance checklist.

## 4. Acceptance test checklist

[acceptance-checklist-sprint-3.md](acceptance-checklist-sprint-3.md) has one line for each requirement of SRS version 3: the 197 bullets of section 4 (functional requirements, by story) and the 50 statements of section 7 (non-functional requirements), 247 lines. Every line names the acceptance criterion that states it in a feature specification, the automated tests of that criterion as `specs/traceability.md` lists them, and the journey step that also shows it in the browser.

How it is used:

1. **Before the system test (task 3.11):** the Tester and the Business Analyst read every line against the merged code and mark a line "Blocked" when its feature is not merged.
2. **During the system test:** a line passes when its automated tests are green in the CI run of R0.1 and, if it names a journey step, that step passed. A line without an automated test (marked "manual") is checked by hand with the quickstart of its feature and the result written in the line.
3. **At the sprint review:** the Product Owner accepts the release against the checklist. A line that fails is a bug on Trello, named by the criterion id, with the severity of the Sprint 1 plan, section 2.5.

Exit: every line has a result; no critical or high bug is open; lines of a cut part are "Not run (cut)" with the decision that cut them.
