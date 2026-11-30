# Test Plan and Test Cases, Sprint 2

Tester: Dovydas Gelmanas. This version holds the test cases for the exam rules BR4 to BR8 (task 2.6): one positive and one negative case for each rule. The rules are in [business-rules.md](../requirements/business-rules.md). Section "System test (task 2.11)" plans the integration and system test of the sprint: the full exam flow, the non-functional requirements NFR1 to NFR4 (including 30 students at once) and the regression of Sprint 1.

## Test data

Accounts and class A as in [test-plan-sprint-1.md](test-plan-sprint-1.md) section 4: class A = `SE101-A` with L1 responsible, L2 supporting, S1 and S2 enrolled.

The Sprint 2 seed adds:

- Bank "SE101 question bank": L1 manage, L2 author; Q1 to Q3 approved.
- AS1 "Week 3 quiz" of class A: practice, published and open, 20 minutes, 3 attempts, no attempts in the seed. Items: Q1 single choice, 2 marks, key "Incremental development"; Q2 true/false, 1 mark, key True; Q3 fill in the blank, 2 marks, accepted answers "scrum", "stand-up", "standup", match case off, ignore extra spaces on.

Reload the seed before each rule. Grading results (BR8) have no screen in Sprint 2; they are read with query Q of the [quickstart of feature 008](../../specs/008-auto-grading/quickstart.md), 15 seconds after the submission.

Type P = positive (the rule allows the action and the system does it); N = negative (the rule forbids the action and the system refuses it, nothing is stored).

## Test cases

| ID | Rule | Type | Story | Technique | Precondition | Input / steps | Expected result | Actual | Pass/Fail |
|---|---|---|---|---|---|---|---|---|---|
| T-BR4-1 | BR4 | P | US-3.6 | EP valid; UC basic | L2 has created the draft "Week 4 quiz" in class A: practice, opens tomorrow 08:00, closes the day after 22:00, duration 20, attempts 3, items Q1 (2 marks) and Q2 (1 mark) | L1 (responsible lecturer) publishes "Week 4 quiz" | State Published; L1 and the publication time recorded; the quiz appears in S1's assessment list | | |
| T-BR4-2 | BR4 | N | US-3.6 | EP invalid | L2 has created the draft "Empty quiz" in class A with times and a duration but no question | L1 publishes "Empty quiz" | Refused with the missing part named ("At least one question"); the quiz stays a draft | | |
| T-BR5-1 | BR5 | P | US-4.2 | EP valid; UC basic | AS1 is open; S1 has no attempt | S1 starts AS1 | Attempt 1 is in progress; the time left is just under 20:00; the deadline is the start time (server time) + 20 minutes | | |
| T-BR5-2 | BR5 | N | US-4.2 | EP invalid | L1 has published "Week 4 quiz", which opens tomorrow (as in T-BR4-1) | S1 starts "Week 4 quiz" (no "Start" in the list, so with the developer tools: `POST /api/assessments/<id>/attempts`) | Refused: the assessment is not open now; no attempt is created | | |
| T-BR6-1 | BR6 | P | US-4.2 | EP valid | AS1 allows 3 attempts; S2 has none | S2 starts and submits attempt 1, then starts AS1 again | The second start is allowed: attempt 2 is created; the list showed 1 used, 2 left | | |
| T-BR6-2 | BR6 | N | US-4.2 | BVA | After T-BR6-1: S2 submits attempt 2, then starts and submits attempt 3 | S2 starts AS1 a fourth time | Refused: no attempts left; no attempt 4; the list shows 3 used, 0 left | | |
| T-BR7-1 | BR7 | P | US-4.3 | UC basic | S1 has an attempt of AS1 in progress | S1 selects "Incremental development" for Q1, waits for "Saved", then reloads the page | The status showed "Saving", then "Saved"; after the reload Q1 still shows "Incremental development" | | |
| T-BR7-2 | BR7 | N | US-4.3 | EP invalid | After T-BR7-1: S1 submits the attempt | S1 changes the answer of Q1 (with the developer tools: `PUT /api/attempts/<id>/responses/<Q1 item id>` with another option and a higher revision) | Refused: the attempt is closed; the stored answer is still "Incremental development" | | |
| T-BR8-1 | BR8 | P | US-5.1 | EP valid; UC basic | AS1, no attempts | S1 starts AS1, answers Q1 "Incremental development", Q2 "True", Q3 `  SCRUM ` (spaces before and after), submits | Graded: Q1 2, Q2 1, Q3 2 (case and extra spaces ignored), total 5 | | |
| T-BR8-2 | BR8 | N | US-5.1 | EP invalid | AS1 | S2 starts AS1, answers Q1 "Waterfall", Q2 "False", Q3 `scrum master`, submits | Graded with 0 for every question and total 0: wrong answers get no marks and no partial marks; the result is "graded", not missing | | |

## Traceability

| Rule | Positive | Negative | Acceptance scenarios |
|---|---|---|---|
| BR4 Assessment configuration | T-BR4-1 | T-BR4-2 | AC-006-US2-01, AC-006-US2-03 |
| BR5 Assessment timing | T-BR5-1 | T-BR5-2 | AC-007-US1-01, AC-007-US1-03 |
| BR6 Attempt limits | T-BR6-1 | T-BR6-2 | AC-007-US1-04 (submitted attempts); AC-007-US4-05 partly (see below) |
| BR7 Interruption and submission | T-BR7-1 | T-BR7-2 | AC-007-US2-01, AC-007-US2-02, AC-007-US2-04 |
| BR8 Objective grading | T-BR8-1 | T-BR8-2 | AC-008-US1-01, AC-008-US2-01, AC-008-US2-05, AC-008-US3-01 |

Total: 10 cases, one positive and one negative for each of BR4 to BR8.

Partial coverage: BR6 also says that a cancelled attempt counts as a used attempt (AC-007-US1-04, AC-007-US4-05). T-BR6-1 and T-BR6-2 use submitted attempts only, so a system that left cancelled attempts out of the count could still pass them. A cancelled attempt arises only when its assessment is cancelled (after which nobody can start it, so "attempts left" cannot be checked) or through an exception of feature 010, which is not in Sprint 2. The cancelled-attempt count is therefore left to the API test of feature 007 (task T042, `backend/test/attempts/my-assessments.api-spec.ts`, where `attemptsUsed` counts cancelled attempts) and is tested here once feature 010 is built.

## System test (task 2.11)

The method is the one of [test-plan-sprint-1.md](test-plan-sprint-1.md): system test level (section 2.1), bottom-up integration (2.2), regression (2.3), entry and exit criteria and severity (2.5), reporting (8). This section names only what is new in Sprint 2.

### Scope and schedule

In scope: features 005 to 008 (question bank, assessment setup, exam taking, automatic grading) and the exam screens of the client, the rules BR4 to BR8, and NFR1 to NFR4, which Sprint 1 left out because they need the exam module. Not in scope: result publishing, review and regrading, exceptions (features 009 and 010, later sprints).

**Planned schedule:** 3 and 4 Dec 2026 on `main`, after tasks 2.7 to 2.10 are merged. Day 1: steps 1 to 4 of the order below; day 2: steps 5 to 7, the retests of fixed bugs, and the report.

**Actual execution:** the initial run was brought forward to 30 Nov 2026. The report records the exact application and test-harness revisions for that run and for subsequent retests.

Entry: features 005 to 008 and the exam screens are merged into `main`; CI is green on `main`; the system runs on the test machine with the seed.

Exit: every case of this document has run; no critical or high bug is open; CI is green on `main`; unit coverage of the services and policies is at least 80 % or the gap is written in the report. Severity as in the Sprint 1 plan, section 2.5; in addition a lost confirmed answer (NFR2) or a wrong mark (BR8) is **critical**, and a failed load-test threshold (NFR1) is **high**.

### Environment

The test machine runs the whole system with Docker Compose (quickstart of feature 001, part A), with these values for the API:

| Variable | Value | Why |
|---|---|---|
| `NODE_ENV` | `development` | the stub sign-in is refused in production; Compose reads this value from `.env` and defaults to production |
| `OIDC_STUB` | `true` | Microsoft sign-in without the university tenant |
| `ALLOW_TEST_ACCOUNTS` | `true` | seed and load accounts sign in with a password |
| `AUTO_SUBMIT_INTERVAL_MS` | `30000` | overdue attempts are finalized within 60 seconds (NFR3) |
| `GRADING_INTERVAL_MS` | `10000` | results appear about 10 seconds after a submission |

Browsers: current Chrome, Edge and Firefox, window 1366 × 768 or larger. The Playwright CI workflow runs the journeys in all three browsers. Tools: Playwright (`e2e/`), k6 for the load test (`e2e/load/exam-autosave.js`; without a local k6: `docker run --rm -i --network host grafana/k6`), `psql` for the database checks (`docker compose exec db psql -U lms -d lms`).

Data: the seed of the section "Test data" above. The load test also needs the load fixture: class `LOAD-A` with the accounts `load01@lms.test` to `load30@lms.test` and the published 20-question "Load quiz" (`docker compose run --rm --no-deps api node dist/scripts/load-fixture.js`). Reload the seed before each step of the order below.

### Order of the run

1. **Automated suite** (integration level): CI run of `main` green: backend unit tests, API tests, SQL smoke test, client tests, and Playwright journeys on Chrome, Edge and Firefox. Copy the coverage of services and policies from the coverage report.
2. **Exam rules**: T-BR4-1 to T-BR8-2 (section "Test cases" above).
3. **Full exam flow**: T-FLOW-1 to T-FLOW-3.
4. **Non-functional**: T-NFR1-1 to T-NFR4-1.
5. **Screens**: T-UI-1.
6. **Regression of Sprint 1**: T-REG-1 and T-REG-2.
7. **Retest** of each fixed bug together with the other cases of the same story (Sprint 1 plan, section 2.3), then the report.

### Test cases of the system test

The quickstarts named in the steps describe each step and database check in detail: [005](../../specs/005-question-bank/quickstart.md), [006](../../specs/006-assessment-setup/quickstart.md), [007](../../specs/007-exam-taking/quickstart.md), [008](../../specs/008-auto-grading/quickstart.md). "Q" is query Q of the quickstart of feature 008, with the title of the assessment of the case.

| ID | Requirement | Type | Technique | Precondition | Input / steps | Expected result | Actual | Pass/Fail |
|---|---|---|---|---|---|---|---|---|
| T-FLOW-1 | US-3.2, US-3.3, US-3.4, US-3.6, US-4.1 to US-4.4, US-5.1 | P | UC basic, end to end | Seed loaded | L2 creates the single-choice question "Which role owns the sprint backlog?" with the options "Developers" (correct) and "Scrum Master" in "SE101 question bank". L1 approves it. L2 creates "Flow quiz" in `SE101-A` (practice, opens now, closes tomorrow, 20 minutes, 2 attempts) with the new question (2 marks) and Q2 (1 mark). L1 publishes it. S1 opens "Assessments", starts "Flow quiz", answers "Developers" and "True", reloads the page, submits. After 15 seconds run Q | Every step succeeds in the screens: the question is approved with reviewer Lecturer One; the quiz is published by Lecturer One; S1 sees it as Open with 2 attempts left; after the reload both answers are there; confirmation "Submitted", "2 of 2 answered"; Q: result `graded`, total 3.00. S1 sees no mark (results are published in feature 009) | | |
| T-FLOW-2 | US-3.5, US-3.6, US-3.7, US-4.2, BR4, BR6 | P | UC basic, end to end | Seed loaded | L2 sets "Midterm exam" to open now and close in 2 hours, duration 30; "Submit for approval". L3 approves it in "Exam approvals". A1 records the exam window from 1 hour ago to 3 hours from now. L1 publishes it. S1 starts the midterm, answers every question, submits; then starts it again | The approval history shows the request by Lecturer Two and the approval by Lecturer Three; the window shows "Recorded by Admin One"; the exam is published; S1's attempt is submitted and graded (Q); the second start is refused: no attempts left (an exam has exactly one attempt) | | |
| T-FLOW-3 | US-3.8, US-4.4 (decision C9) | N | UC alternative | Seed loaded | Quickstart 007 part J: S1 and S2 have attempts in progress on "Cancel quiz"; L1 cancels it with a reason; S1 changes an answer on the open page | S1's page shows "This assessment was cancelled."; both attempts are `cancelled` within one minute with their saved answers kept; no result is created; "Cancel quiz" is no longer in the students' lists | | |
| T-NFR1-1 | NFR1 (SC-001 of 007) | P | Load test, 30 users | Seed and load fixture loaded; nobody else uses the system | In `e2e/`: `E2E_SEED_PASSWORD=<SEED_PASSWORD> k6 run load/exam-autosave.js`: 30 students sign in, start "Load quiz", save an answer every 5 to 10 seconds for 5 minutes, submit. One minute later run the queries of quickstart 007 part H and quickstart 008 part E step 2 | The k6 thresholds pass: no failed request; 95th percentile of the save request below 1,000 ms. 30 attempts, none `in_progress`; `not_graded` 0 of 30. Write the median, the 95th percentile and the maximum of the save time in Actual | | |
| T-NFR1-2 | NFR1 | P | Measurement | During T-NFR1-1 | As S1 in the browser: open "Assessments" and the exam page of "Week 3 quiz"; read the load time in the developer tools (Network, "Load") | Each page loads within 3 seconds while the 30 load students are saving | | |
| T-NFR2-1 | NFR2, US-4.3 | N | UC alternative | S1 has an attempt of "Week 3 quiz" in progress | Quickstart 007 part B steps 4 to 6: Network → Offline, change the answer of Q1, try to close the tab; then Online | "Not saved" with retry while offline; the browser asks before closing the tab; "Saved" without a click when online; after a reload the new answer is there | | |
| T-NFR2-2 | NFR2 | N | UC alternative | Same | Quickstart 007 part F: answer Q1 and Q2, wait for "Saved"; run `docker compose stop api`; type Q3 and wait for "Not saved"; run `docker compose start api` | Q3 shows "Not saved" while the API is stopped, then "Saved" without a click when the API is back; after a reload Q1, Q2 and Q3 are there and the deadline is unchanged | | |
| T-NFR3-1 | NFR3, BR7 | N | BVA (deadline) | "One minute quiz" published (quickstart 007 part D, preparation) | Quickstart 007 part D steps 1 and 2: S2 stays on the page until 0:00; then starts attempt 2, answers Q1, closes the browser and waits two minutes | Attempt 1: the inputs are disabled at 0:00, then "Submitted automatically"; attempt 2: `auto_submitted` with `finalized_at − deadline_at` under 60 seconds | | |
| T-NFR3-2 | NFR3, BR7 | N | BVA (deadline) | After T-NFR3-1 | Quickstart 007 part D step 3: offline 10 seconds before the deadline, change Q2, online after the deadline | The late save is refused; Q2 is not stored; the page shows "Submitted automatically" | | |
| T-NFR4-1 | NFR4, BR7 | N | Concurrency (automated) | CI run of `main` | Copy the results of `backend/test/attempts/finalize-concurrency.api-spec.ts` (two submissions and the job at the same moment, also after the deadline) and `backend/test/results/grading-concurrency.api-spec.ts` | Every test passes: an attempt is finalized exactly once and has exactly one result | | |
| T-UI-1 | NFR8 (SC-006, SC-007 of 007) | P | Checklist | S1 has an attempt in progress | Quickstart 007 part G in Chrome, Edge and Firefox at 1366 × 768: scroll to the last question; reload with a stopwatch | The time left and the save status stay visible; the questions with the saved answers are back within 5 seconds | | |
| T-REG-1 | Sprint 1 stories, 005, 006 | P | Regression (automated) | Seed loaded | In `e2e/`: `npm test` (every journey on `main`, Chrome, Edge and Firefox) | Every in-scope journey passes; documented `fixme` cases for Sprint 3 remain skipped | | |
| T-REG-2 | Sprint 1 stories | P/N | Regression | Seed reloaded before each group | Run the 64 cases of the Sprint 1 plan again, as for the [Sprint 1 report](test-report-sprint-1.md) | The results of the Sprint 1 report: 64 pass; bugs B1 to B3 as reported or fixed | | |

T-NFR1-2 needs a person in the browser while k6 runs; all other cases need the system to themselves, because they reload the seed.

### Traceability of the system test

| Requirement | Cases |
|---|---|
| Full exam flow | T-FLOW-1 (practice quiz), T-FLOW-2 (midterm with approval and exam window), T-FLOW-3 (cancelled during attempts) |
| NFR1 Performance, 30 users at once | T-NFR1-1, T-NFR1-2 |
| NFR2 Reliability | T-NFR2-1, T-NFR2-2 |
| NFR3 Timing | T-NFR3-1, T-NFR3-2 |
| NFR4 Correctness | T-NFR4-1 |
| NFR8 Usability of the exam page | T-UI-1 |
| BR4 to BR8 | T-BR4-1 to T-BR8-2; also T-FLOW-1 and T-FLOW-2 |
| Regression of Sprint 1 | T-REG-1, T-REG-2 |

Total for task 2.11: the 10 BR cases, 13 system test cases and the automated suite.

### Report

`docs/testing/test-report-sprint-2.md`, in the form of the Sprint 1 report: every table of this document with Actual and Pass/Fail filled in; the load-test numbers; cases run, passed, failed and not run; open bugs by severity (on the Trello board, Sprint 1 plan section 8); the unit coverage of services and policies; the decision on the exit criteria.
