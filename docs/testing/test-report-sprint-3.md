# Test Report, Sprint 3 (task 3.11)

Tester: Dovydas Gelmanas. Plan: [test-plan-sprint-3.md](test-plan-sprint-3.md) (task 3.10) with the [acceptance checklist](acceptance-checklist-sprint-3.md).

## System test, 20 Dec 2026

- **Application under test:** `main` at `77e82de` (after #54, #55, #56 feature 012, #57 the retire and archive screens of 005, #58 frontend fixes). The images were built from that checkout with `docker compose up -d --build` (`lms-group9-api` created 20 Dec 2026 07:11 UTC), and the seed was reloaded before each journey.
- **Not delivered:** feature 011 beyond the reading of notifications (no notifications, announcements, progress or participation API on `main`), and the backend of retire version and archive question (005 T055 to T058). Both belong to task 3.8. Their journey steps and checklist lines are "Blocked".
- **Machine and settings:** as in the pre-run below; `BACKUP_DIR=../backups`.

### Summary

| Check | Result |
|---|---|
| R0.1 Backend unit tests | 707 passed, 1 skipped, 0 failed (67 suites) |
| R0.1 Backend API tests | 892 of 897 passed, 1 todo. The 4 failures are the cases "while test accounts are off" and "while OIDC_STUB is off" of `accounts` and `local-login`: they need the settings of CI, and with `ALLOW_TEST_ACCOUNTS=false OIDC_STUB=false` both files passed (19 of 19). The concurrency cases of B6 passed in the full run |
| R0.1 Frontend tests | 619 of 619 passed (79 files) |
| R0.2 Playwright journeys, Chrome | 149 passed, 3 skipped (two `test.fixme`, the opt-in load test), 0 failed, 10.3 minutes |
| R0.2 Playwright journeys, Edge and Firefox | 298 passed, 6 skipped (the same three cases in each browser), 0 failed, 24.2 minutes |
| R0.3 `spec_trace.py --check` | 23 rules, 12 features, 543 criteria, 0 errors |
| J1, J2 | Blocked: they follow notifications, announcements and progress of feature 011 (task 3.8) |
| J3 Results go out | 17 of 17 checks passed through the API; J3.5 and J3.9 blocked (011) |
| J4 A student questions a mark | 19 of 19 checks passed through the API; the notification parts blocked (011) |
| J5 The Admin checks the trail and keeps the data safe | 25 of 25 checks passed through the API and `scripts/restore.sh`; J5.4 blocked (011) |
| Restore failures | A backup that cannot be read is refused before anything changes; the safety copy can be restored (below) |
| NFR1a to NFR1c | Passed again on `main` (below) |
| Browser checks | Pages, screens, time zone, page loads in Chrome, Edge and Firefox; the export opened in Excel; the time extension (below) |
| Acceptance checklist | 163 Pass, 0 Fail, 76 Blocked, 8 still open ([checklist](acceptance-checklist-sprint-3.md), section 3) |

Open bugs: 0 critical, 0 high, 0 medium, 1 low (B6). B7 is closed.

### J3 through the API

| Steps | Checked | Result |
|---|---|---|
| J3.1 | L2: "Week 2 test" 2 submitted, 0 published, 2 not published; average 5, highest 7, lowest 3 | Pass |
| J3.2 | L2 opens S2's attempt: 0 / 4, 3 / 3, 0 / 3 in the order of the assessment, with the answers and the keys; L2 cannot publish (403) | Pass |
| J3.3 | S1 does not see "Week 2 test" before publication | Pass |
| J3.4 | L1 publishes: `publishedCount` 2, both lines with the time; `published_by` is L1 in the database | Pass |
| J3.5 | Notifications "Results published" | Blocked (011) |
| J3.6 | Publishing again: `publishedCount` 0 | Pass |
| J3.7 | S1: `SE101-A`, attempt 1, 7 / 10 and the date; the three questions with their maximum only | Pass |
| J3.8 | S1 opens S2's result: the same refusal as for an id that does not exist | Pass |
| J3.9 | "My progress" | Blocked (011) |
| J3.10 | After "Release responses" S1 sees question text, options and the own answer, no key and no mark | Pass |
| J3.11 | After "Release answers" S1 also sees the marks 4, 0, 3, the keys and the explanation; releasing again keeps the first release time | Pass |
| J3.12 | Export: `results-SE101-A-20261220.xlsx`, header and the rows of Student One (7) and Student Two (3); the cells of "Week 3 quiz" are empty, not 0 | Pass (it opens in Excel without a warning, NFR8g, below) |
| J3.13 | L2 cannot export (403) | Pass |

The plan says in J3.4 "with Lecturer One and the time". The list of the page shows "Published" and the time but not who published; the criterion AC-009-US2-01 asks that the result is published with L1 and the time, which the database stores. This is a wording point of the plan, not a bug.

### J4 through the API

The same script as in the pre-run (below), on the new seed: 19 of 19 checks passed. The review deadline is the first publication + 7 days exactly (20 Dec 07:13:28 → 27 Dec 07:13:28); a second decision is refused with 409 `review_requests_final`; S2's result ends with versions 1 automatic 3, 2 review 6, 3 regrade 6, and S1's with 1 automatic 7, 2 regrade 7.

### J5 through the API and `scripts/restore.sh`

| Steps | Checked | Result |
|---|---|---|
| J5.1 | The entries of J4 and of the Admin (`regrade.decide`, `result.correct`, two `review_request.decide`, `result.publish`, `account.create`, `account.suspend`), newest first, each with actor and time | Pass |
| J5.2 | "Results" lists `result.publish`; "Assessments" does not | Pass |
| J5.3 | The correction found by action and actor `l1@`: versions 1 → 2 and the note, no mark; no password, answer or mark key in any entry | Pass |
| J5.4 | Announcements and notifications are not audit entries | Blocked (011) |
| J5.5 | Yesterday: no entry; actor "nobody": no entry; an unknown action: 400 | Pass |
| J5.6 | L1 and S1: audit log, backup list and new backup 403; without a session 401 | Pass |
| J5.7 | Backup `20261220-071405` in 0.7 s, listed, audit entry `backup.create` with the name | Pass |
| J5.8 | `after@lms.test` created after the backup | Pass |
| J5.9 | `restore.sh 20261220-071405`, answer "no": "Cancelled. Nothing was changed."; an unknown name: "not found" | Pass |
| J5.10 | Confirmed restore in 26 s: "Restored 20261220-071405", safety copy `pre-restore-20261220-071433` | Pass |
| J5.11 | S1 signs in, sees 7 / 10 and opens "Week 1 slides" (200, a PDF) | Pass |
| J5.12 | `after@lms.test` is gone; `t1@lms.test` of the backup time is there | Pass |
| J5.13 | First entry `backup.restore` by "System" with the backup name; the backup is still listed | Pass |

Restore failures (AC-012-US4-03, AC-012-US4-04):

- A copy of the backup with the database dump cut to 2000 bytes: `restore.sh` answered "pg_restore: error: could not read from input file: end of file" and "The backup cannot be read. Nothing was changed.", exit 1; the API stayed up and the data stayed the same. Pass.
- A marker account was created, the backup restored (the marker was gone, safety copy `pre-restore-20261220-074955`), then the safety copy restored with the recovery command that `restore.sh` prints: the marker was back. Pass. A failure in the middle of a restore was not forced.

### In the browser

A Playwright script (not part of `e2e/`) signed in as L1, S1 and A1, opened the pages of 009, 010 and 012, timed each from the address to the end of the network activity, and saved a screenshot. The screens match the journeys: the class results show "Average 5 · Highest 7 · Lowest 3" (J3.1); Student Two's attempt shows 0 / 4, 3 / 3, 0 / 3 with the answers and the correct answers (J3.2); S1's result shows 7 / 10, attempt 1, the publication time, three questions with their maximum only, and "You can request a review until" the publication + 7 days (J3.7, J4.1).

| Line | Check | Result |
|---|---|---|
| NFR1f | Class results, results of "Week 2 test", an attempt, review requests, My results, a result, Audit log, Backups: 0.63 to 0.85 s in Chrome, 0.63 to 1.13 s in Edge, 0.79 to 1.35 s in Firefox (limit 3 s), without the load test running. Notifications, My progress and Participation have no API on `main` | Pass for these pages; the 011 pages blocked |
| NFR8e | The same pages open and show the same content in Chrome, Edge and Firefox at 1366 × 768; the Playwright journeys passed in all three (summary) | Pass |
| NFR8f | The publication of S1's result (08:37:36 UTC) shows as 10:37:36 with the browser in Europe/Vilnius and 15:37:36 in Asia/Ho_Chi_Minh, in all three browsers; all text is English | Pass |
| NFR8g | Excel 2016 opened `results-SE101-A-20261220.xlsx` by automation within the time limit, with no repair or warning dialog: sheet "Results", header, Student One 7, Student Two 3, "Week 3 quiz" empty | Pass |
| NFR1d | Through the API: S2 starts "Week 3 quiz" (deadline 09:00:04), L1 records a time extension of 10 minutes for code `20260002` (0.12 s), S2's attempt shows the deadline 09:10:04 0.2 s after the request started (limit 5 s) | Pass |

### NFR1 on `main`

Same steps as in the pre-run, after `node dist/scripts/load-fixture.js` in the API container. Feature 012 now writes audit entries in the same transactions; the times stay well under the limits.

| Line | Limit | Measured | Result |
|---|---|---|---|
| NFR1a | 3 s | 0.10 to 0.13 s for each of the five publications of 30 results | Pass |
| NFR1b | 5 s | 0.12 s | Pass |
| NFR1c | 10 s | 0.97 s; `resultsCreated` 30 | Pass |

### Bugs

| ID | State on 20 Dec | Note |
|---|---|---|
| B6 | Open, low | Not seen in today's full runs, but no fix is merged; the cases still depend on timing |
| B7 | Closed | Fixed by #58 (`bf63fd6`): passed in the full run and 5 of 5 times alone |

No new bugs.

### Still to do

1. NFR8a, NFR8b, NFR8c: a person times the three tasks (J3.2 find a mark in under 1 minute, J4.2 file a review request in under 2 minutes, J5.3 find a change in the audit log in under 1 minute). A script cannot measure how fast a person finds something.
2. NFR10b and NFR11b (checklist line 196): restore a backup on a second machine (quickstart of 012, part E).
3. NFR9a and NFR9b, when the installation guide of task 3.12 is merged.
4. J1, J2, the blocked steps of J3 to J5 and the 76 blocked checklist lines, when task 3.8 is merged.

## Pre-run, 14 Dec 2026

Run before task 3.11 starts (15 Dec), on what was merged by then, so that the system test spends its two days on the parts that are still coming. It is not the system test: the journeys J1, J2 and J5 and most checklist lines wait for features 011 and 012.

- **Application under test:** `main` at `718bccc` (after #50, #51, #52 and #53): features 001 to 010 complete; of feature 011 only the reading of notifications and the pages; feature 012 not merged. The images were built from that checkout with `docker compose up -d --build`: `lms-group9-api` created 14 Dec 2026 11:41:52 +02:00, after `git pull` to `718bccc` at the start of the run; the seed and the API ran from it, and its `dist/scripts/seed.js` contains `furtherVersions` (Q3 version 2, feature 010 T003).
- **Machine:** Windows 11, Docker Desktop, the system started with Docker Compose as in the plan, section 3.2 (`OIDC_STUB=true`, `ALLOW_TEST_ACCOUNTS=true`, seed reloaded before each part).
- **Load fixture:** `backend/scripts/load-fixture.ts` of this branch, which adds five closed "Load result quiz" assessments with 30 graded results each (for NFR1a to NFR1c).

### Summary

| Check | Result |
|---|---|
| R0.1 Backend unit tests | 682 of 687 passed in the full run; the 5 failures passed when rerun (B6) |
| R0.1 Backend API tests | 845 of 853 passed in the full run; 4 failures came from the local settings and passed with the settings of CI, 4 passed when rerun (B6) |
| R0.1 Frontend tests | 597 of 599 passed in the full run; the failure passed 3 of 3 times alone (B7) |
| R0.2 Playwright journeys, Chrome | 147 passed, 3 skipped (two `test.fixme`, the opt-in load test), 0 failed, 10.3 minutes |
| R0.2 Playwright journeys, Edge and Firefox | Not run locally (the run of three browsers was stopped at 84 of 450, with 0 failures); CI runs them on every pull request |
| J3 Results go out | Covered by the Playwright journeys of feature 009 (`results-review-publish`, `my-results`, `results-release`, `results-export`), all passed. The notification steps (J3.5) are blocked by feature 011 |
| J4 A student questions a mark | 19 of 19 checks passed through the API on the seed's Q3 version 2 (rerun 16 Dec, below). Notification steps and screens not checked |
| J1, J2, J5 | Blocked: features 011 (task 3.8) and 012 (task 3.9) are not merged |
| NFR1a, NFR1b, NFR1c | Passed (below) |

Open bugs: 0 critical, 0 high, 0 medium, 2 low (B6, B7).

### J4 through the API

A script followed the steps of J4 with the accounts of the seed, after L1 published the results of "Week 2 test". Step J4.9 regrades with Q3 version 2 of the seed.

**Correction of 16 Dec 2026.** The first run (14 Dec) did not look for Q3 version 2 in the database: the tester assumed it was missing and had the script write a new version (which became version 3) and regrade with it, and reported the seed as faulty (B8). The seed of `718bccc` has version 2 (approved, accepting "stand up"); the image of the run had it too. B8 is withdrawn. J4 was run again on 16 Dec with the same image, after a seed reload that gave Q3 versions 1 and 2, both approved: the results below are of that rerun (S2's result ends with versions 1 automatic 3, 2 review 6, 3 regrade 6). The NFR1 measurements did not use Q3 and stand.

| Steps | Checked | Result |
|---|---|---|
| J4.1 to J4.4 | S2 requests a review of question 3; the same request again is refused (409); S1 cannot request a review of S2's attempt (403); S1 requests a review of the whole result | Pass |
| J4.5 | L2 lists both open requests and cannot decide (403) | Pass |
| J4.6, J4.7 | L1 accepts with question 3 = 3: S2 has 6 of 10, "corrected", versions 1 and 2 readable by L1 | Pass |
| J4.8 | L1 rejects S1's request: 7 of 10 unchanged; a second decision is refused with 409 `review_requests_final` | Pass |
| J4.9 to J4.11 | The regrading of question 3 to the seed's version 2 creates 2 result versions, the totals stay 7 and 6; the version in use is refused (409); L2 cannot regrade (403) | Pass |
| Review period | `reviewDeadline` is the first publication + 7 × 24 hours exactly, unchanged after the correction (version 2) and the regrading (version 3) | Pass |

### NFR1 with the load fixture

Class `LOAD-A`, 30 students, timed as the time of the request seen by the client.

| Line | Step | Limit | Measured | Result |
|---|---|---|---|---|
| NFR1a | L1 publishes the 30 results of each of "Load result quiz 1" to "5" | 3 s | 0.14 to 0.31 s; `publishedCount` 30 each time | Pass |
| NFR1b | Export of `LOAD-A` after the five publications | 5 s | 0.27 s; header and 30 rows, six assessment columns, the column of the untaken "Load quiz" empty, not 0 | Pass |
| NFR1c | L2 writes question 1 of "Load result quiz 1" with key B, L1 approves it and regrades the question (30 attempts) | 10 s | 1.04 s; `resultsCreated` 30; 30 of 30 current results marked with the corrected version | Pass |

### Bugs

| ID | Severity | Where | Steps | Expected | Actual | Owner |
|---|---|---|---|---|---|---|
| B6 | Low | Backend tests: `test/results/responsible-lecturer-change.api-spec.ts` (decision, regrade, exception), `test/results/publish-results.api-spec.ts` "a change of the responsible lecturer that holds the class row first"; unit `src/attempts/attempt-statements.spec.ts` (S3, S4) and `src/attempts/exceptions.service.spec.ts` "a closed class" | Full `npm test` and `npm run test:api` in `backend/` on a busy machine | Pass | Failed in the full run; each file passed 3 of 3 times alone. The concurrency cases of 009 and 010 depend on the timing of two transactions, the unit cases on the clock of the test; under load a random failure could hide a real lock-order fault | Hieu (010), Kiên (009) |
| B7 | Low | `frontend/src/features/classes/TeachingAssignmentsPage.test.tsx`, "shows the class code and a link back to the class list" | `npx vitest run` in `frontend/` | Passes | Failed in the full run; passed 3 of 3 times alone (a timeout under load, like B5 of Sprint 2) | Trà My |

### Still to do in task 3.11 (as of 14 Dec; see the system test above for 20 Dec)

1. J1, J2 and J5 and the notification steps of J3 and J4, when features 011 and 012 are merged.
2. J3 and J4 once in the browser, with their screens.
3. The acceptance checklist, line by line (section 4 of the plan).
4. NFR1d to NFR1f, NFR8 and NFR10 by hand, as the checklist says.
5. Retest B6 and B7 after their fixes.
