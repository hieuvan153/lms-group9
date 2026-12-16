# Test Report, Sprint 3 (task 3.11)

Tester: Dovydas Gelmanas. Plan: [test-plan-sprint-3.md](test-plan-sprint-3.md) (task 3.10) with the [acceptance checklist](acceptance-checklist-sprint-3.md).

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

### Still to do in task 3.11

1. J1, J2 and J5 and the notification steps of J3 and J4, when features 011 and 012 are merged.
2. J3 and J4 once in the browser, with their screens.
3. The acceptance checklist, line by line (section 4 of the plan).
4. NFR1d to NFR1f, NFR8 and NFR10 by hand, as the checklist says.
5. Retest B6 and B7 after their fixes.
