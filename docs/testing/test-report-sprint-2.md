# Test Report, Sprint 2 (task 2.11)

Run of [test-plan-sprint-2.md](test-plan-sprint-2.md) (the cases of task 2.6 and the section "System test (task 2.11)") on `main` at `2bb184d` (after #27, #28, #29, #30, #31, #32 and #36), 30 Nov 2026. Tester: Dovydas Gelmanas.

A dry run on the PR stack (#38 merged into `main`) the same day gave the same results: BR cases 10 of 10, load test passed.

## Summary

| | Cases |
|---|---|
| Planned | 23 (10 exam-rule cases, 13 system test cases) |
| Run | 23 |
| Passed | 23 |
| Failed | 0 |
| Not run | 0 |
| Open bugs | 0 critical, 0 high, 0 medium, 3 low |

| Group | Pass | Fail | Not run |
|---|---|---|---|
| Exam rules BR4 to BR8 (task 2.6) | 10 | 0 | 0 |
| Full exam flow (T-FLOW) | 3 | 0 | 0 |
| Non-functional NFR1 to NFR4 (T-NFR) | 7 | 0 | 0 |
| Exam page (T-UI-1) | 1 | 0 | 0 |
| Regression of Sprint 1 (T-REG) | 2 | 0 | 0 |

How the cases were run:

- The BR cases through the API, with the steps and checks of the plan (a script per case; database checks with `psql`).
- T-FLOW, T-NFR1 to T-NFR3 and T-UI-1 in the browser with Playwright, in Chromium and Firefox: [e2e/tests/system-sprint-2.spec.ts](../../e2e/tests/system-sprint-2.spec.ts) (the load test with `E2E_LOAD=1`, once, in Chromium). 32 of 33 steps passed in the full run; the one failed step (T-FLOW-3, first step, Chromium) ran 15 minutes against a 30-second limit, so the test machine was paused during it. The case was run again three times in Chromium and passed each time; it also passed in Firefox.
- T-NFR4-1 from the API tests, as the plan says.
- A short exploratory look at the screens as S1 and L1 by the tester found nothing new.

Automated checks on the same commit:

- Backend: 534 unit tests and 550 API tests pass (1,084 in all).
- Frontend: 291 of 292 tests pass. The one failure is a flaky test (B5); it passes when run alone.
- Playwright journeys of features 002, 005 and 006: 134 pass, 2 fail and 4 are skipped. The 2 failures are one outdated step (B4), run in both browsers. The 4 skipped are `test.fixme` steps for Sprint 3.
- `spec_trace.py --check`: 0 errors.

Coverage goal (at least 80 % of the statements of services and permission policies): met. All 20 files are at 85 % or more; all files together 97.6 % (1,301 of 1,333 statements). The lowest are `roster-import.service.ts` 85.5 % and `enrollments.service.ts` 93.2 %. The new services: `assessments.service.ts` 98.7 %, `assessment-approvals.service.ts` 97.1 %, `questions.service.ts` 98.5 %, `question-banks.service.ts` 100 %, `attempts.service.ts` 100 %, `grading.service.ts` 97.1 %, `assessment-policy.service.ts` 100 %, `bank-policy.service.ts` 100 %.

**Exit criteria: met.**

- Every case has run.
- No critical or high bug is open.
- The automated suite passes on `2bb184d`, apart from the low test bugs B4 and B5.
- The coverage goal is met.

## Bugs

All three are low. None is in the application code: B4 and B5 are defects of tests, B1 is cosmetic.

| ID | Severity | Where | Steps | Expected | Actual | Owner |
|---|---|---|---|---|---|---|
| B4 | Low | `e2e/tests/assessment-build.spec.ts:192` | Run the journey (part A step 9) | S1's class page has no tab "Assessments": passes | Fails in both browsers. The check looks for any link named "Assessments" on the page and finds the sidebar entry that students have had since #32. The class tab itself is not shown. With the locator limited to the class tab (`a[href$="/assessments"]`) the file passes 22 of 22 | Hieu |
| B5 | Low | `frontend/src/features/attempts/AttemptPage.test.tsx`, "AC-007-US2-11 … removes it once saved" | `npm test` in `frontend/` | Passes | Failed in two full runs (`expected true to be false` at line 499); passes 3 of 3 when the file runs alone. CI may fail at random | ntmy12 |
| B1 | Low | `AppLayout.tsx` (from Sprint 1) | Sign in as S1 or L2 | No "View as" menu for an account with one role | The menu is still shown | – |

B2 and B3 of Sprint 1 were not seen again.

## Findings on the test plan and the quickstarts

1. **T-BR7-1** names the save status "Saving", then "Saved". The BR case was run through the API (the answer is stored and is there after a reload). The status on the screen was checked by T-FLOW-1, T-NFR2-1 and T-UI-1, which wait for "Saved" after each answer.
2. **T-NFR3-1**: the banner "Time is up. Your saved answers are being submitted." is shown only while the submission runs, often for less than a second, before the confirmation "Submitted automatically". Both the banner and the disabled inputs were seen in both browsers. A person may not notice the banner; this is a remark, not a bug.
3. **Quickstart 006, part C step 11** expects the message "The exam window has not been recorded by an administrator." when L1 publishes. The screen disables "Publish" instead while the readiness list misses "Exam window", so the message is never shown. The journey marks the step `fixme`. The quickstart should say that "Publish" is disabled.
4. **T-UI-1** names Chrome, Edge and Firefox. Playwright runs Chromium and Firefox; Edge was not run separately. It uses the same engine as Chrome. A Playwright project for Edge (`channel: 'msedge'`) would close this gap.
5. **Environment**: the Compose file starts the API with `NODE_ENV=production`, which refuses `OIDC_STUB=true`. The test run used an override with `NODE_ENV=development`. The plan's "Environment" section says so.

## Environment

- **Test machine:** Windows 11, Docker Desktop. The system ran with Docker Compose at `2bb184d` with the values of the plan's "Environment" section.
- **Browsers:** Chromium and Firefox from Playwright 1.56.1.
- **Load test:** k6 0.57.0 in Docker on the host network, through Caddy (`https://localhost`).
- **Data:** the seed was reloaded before each case group. The load fixture (class `LOAD-A`, 30 students, "Load quiz") was loaded for T-NFR1.

## Results

### Exam rules BR4 to BR8 (task 2.6)

| ID | Type | Actual | Pass/Fail |
|---|---|---|---|
| T-BR4-1 | P | Created 201, items Q1 and Q2 added; published by Lecturer One with the time; "Week 4 quiz" is in S1's list as Upcoming | Pass |
| T-BR4-2 | N | Publish refused: 409 `assessments_have_items`, "The assessment needs at least one question."; still a draft | Pass |
| T-BR5-1 | P | Attempt 1 in progress; deadline − start = 20 minutes; time left 19:59 | Pass |
| T-BR5-2 | N | Start refused: 409 `attempts_window`, "This assessment is not open now."; no attempt stored | Pass |
| T-BR6-1 | P | Attempt 1 submitted; list 1 used / 2 left; second start creates attempt 2 | Pass |
| T-BR6-2 | N | Attempt 3 created and submitted; fourth start refused: 409 `attempts_limit`, "You have no attempts left for this assessment."; 3 attempts stored; list 3 used / 0 left | Pass |
| T-BR7-1 | P | Save of "Incremental development" stored (applied, with the save time); after a reload Q1 shows "Incremental development" | Pass |
| T-BR7-2 | N | After the submission the change is refused: 409 `responses_attempt_open`, "Not saved: the attempt is closed or its time is over."; stored answer still "Incremental development" | Pass |
| T-BR8-1 | P | Graded within 15 s: Q1 2.00, Q2 1.00, Q3 2.00 (`  SCRUM ` accepted), total 5.00 | Pass |
| T-BR8-2 | N | Graded within 15 s: 0.00 for every question, total 0.00, result `graded` | Pass |

### System test

| ID | Actual | Pass/Fail |
|---|---|---|
| T-FLOW-1 | L2 wrote the question; L1 approved it ("Approved by Lecturer One" with the time); "Flow quiz" built and published by Lecturer One; S1 saw it Open, 2 allowed · 0 used · 2 left; answers kept after the reload; "Submitted", "2 of 2 answered"; no mark shown to S1; result `graded`, total 3.00. Chromium and Firefox | Pass |
| T-FLOW-2 | Midterm submitted for approval by L2, approved by Lecturer Three, window recorded by Admin One, published by L1; S1 saw 1 allowed · 0 used · 1 left, submitted, then 1 used · 0 left and no "Start"; result `graded`. Chromium and Firefox | Pass |
| T-FLOW-3 | After L1 cancelled "Cancel quiz", S1's next save showed "This assessment was cancelled." (also after a reload) and the quiz left S1's list; within a minute both attempts were `cancelled`, each with its 1 saved answer and no result; S1's answer given after the cancellation was not stored. Firefox, and Chromium three times (see Summary) | Pass |
| T-NFR1-1 | k6, 30 students for 5 minutes: 0 failed of 1,341 requests; save median 15.6 ms, 95th percentile 24.5 ms, maximum 84 ms (limit 1,000 ms). All 30 attempts submitted and graded within 10 s. Earlier run the same evening: 0 failed of 1,350, 95th percentile 29.6 ms | Pass |
| T-NFR1-2 | During the load test S1's "Assessments" page and exam page loaded in 104, 344, 236, 174, 176 and 157 ms (limit 3 s) | Pass |
| T-NFR2-1 | Offline: "Not saved · Retrying…", the new option stayed selected; closing the tab asked first (`beforeunload`); online: "Saved" without a click; the new answer is there after a reload. Chromium and Firefox | Pass |
| T-NFR2-2 | During `docker compose restart api` an answer was typed in Q3; "Saved" without a click once the API was back; after a reload Q1, Q2 and Q3 are there and the deadline is unchanged. Chromium and Firefox | Pass |
| T-NFR3-1 | On the page: at 0:00 the inputs were disabled and the "Time is up" banner shown, then "Submitted automatically", "1 of 2 answered". Browser closed: the attempt was `auto_submitted` less than 60 s after its deadline. Chromium and Firefox | Pass |
| T-NFR3-2 | A save made offline 10 s before the deadline and sent after it was refused; the page showed "Submitted automatically"; no answer stored for the attempt. Chromium and Firefox | Pass |
| T-NFR4-1 | `finalize-concurrency`, `grading-concurrency` and `auto-submit` API tests: 12 of 12 pass on `2bb184d` | Pass |
| T-UI-1 | At 1366 × 768 the time left and the save status stay in view at the last question; reload to the saved answers in 192 ms (Chromium) and 485 ms (Firefox), limit 5 s. Edge not run separately | Pass |
| T-REG-1 | Playwright journeys on `main`: 134 pass; 2 fail (B4, a test defect; the class tab is correctly hidden); 4 skipped (`fixme`, Sprint 3) | Pass (B4 filed) |
| T-REG-2 | Sprint 1 cases again: 61 pass on the system and 3 from the integration tests (T-2.3-5 to T-2.3-7), as in the Sprint 1 report; browser checks 13 of 13 | Pass |
