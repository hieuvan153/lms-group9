# Test Report, Sprint 2 (task 2.11)

Initial run of [test-plan-sprint-2.md](test-plan-sprint-2.md) (the cases of task 2.6 and the section "System test (task 2.11)") on 30 Nov 2026. Tester: Dovydas Gelmanas.

- **Application under test:** `main` at `2bb184dca8d185781ed16a96d27c8d9efbb0a857` (after #27, #28, #29, #30, #31, #32 and #36).
- **Initial E2E harness:** PR #40 at `4a2cd602e46b461d9292e3624dccea806cb26495`.

A separate dry run on the PR stack with #38 was also performed that day. Its exact application revision was not recorded, so its results are not treated as revision-specific evidence below.

## Initial-run summary

| | Cases |
|---|---|
| Planned | 23 (10 exam-rule cases, 13 system test cases) |
| Run | 23 |
| Passed | 20 |
| Failed | 1 |
| Incomplete | 2 |
| Not run | 0 |
| Open bugs | 0 critical, 0 high, 0 medium, 3 low |

| Group | Pass | Fail | Incomplete | Not run |
|---|---|---|---|---|
| Exam rules BR4 to BR8 (task 2.6) | 10 | 0 | 0 | 0 |
| Full exam flow (T-FLOW) | 3 | 0 | 0 | 0 |
| Non-functional NFR1 to NFR4 (T-NFR) | 6 | 0 | 1 | 0 |
| Exam page (T-UI-1) | 0 | 0 | 1 | 0 |
| Regression of Sprint 1 (T-REG) | 1 | 1 | 0 | 0 |

How the cases were run:

- The BR cases through the API, with the steps and checks of the plan (a script per case; database checks with `psql`).
- T-FLOW, T-NFR1 to T-NFR3 and T-UI-1 in the browser with Playwright, in Chromium and Firefox: [e2e/tests/system-sprint-2.spec.ts](../../e2e/tests/system-sprint-2.spec.ts) (the load test with `E2E_LOAD=1`, once, in Chromium). One T-FLOW-3 step timed out during a 15-minute pause of the test machine; the case passed on three Chromium retests and in Firefox. T-NFR2-2 did not assert `Not saved` during the outage, and Edge was not run for T-UI-1, so those cases were incomplete.
- T-NFR4-1 from the API tests, as the plan says.
- A short exploratory look at the screens as S1 and L1 by the tester found nothing new.

Automated checks on the same commit:

- Backend: 534 unit tests and 550 API tests pass (1,084 in all).
- Frontend: 291 of 292 tests pass. The one failure is a flaky test (B5); it passes when run alone.
- Playwright journeys of features 002, 005 and 006: 134 pass, 2 fail and 4 are skipped. The 2 failures are one outdated step (B4), run in both browsers. The 4 skipped are `test.fixme` steps for Sprint 3.
- `spec_trace.py --check`: 0 errors.

Coverage goal (at least 80 % of the statements of services and permission policies): met. All 20 files are at 85 % or more; all files together 97.6 % (1,301 of 1,333 statements). The lowest are `roster-import.service.ts` 85.5 % and `enrollments.service.ts` 93.2 %. The new services: `assessments.service.ts` 98.7 %, `assessment-approvals.service.ts` 97.1 %, `questions.service.ts` 98.5 %, `question-banks.service.ts` 100 %, `attempts.service.ts` 100 %, `grading.service.ts` 97.1 %, `assessment-policy.service.ts` 100 %, `bank-policy.service.ts` 100 %.

**Initial-run exit criteria: not met.**

- T-REG-1 had two failing assertions, and T-NFR2-2 and T-UI-1 did not verify all expected outcomes.
- No critical or high bug is open.
- The frontend suite had one failure (B5), and the Playwright regression suite had two failures (B4).
- The coverage goal is met.

## Bugs

All three were reported as low in the initial run. B4 is a test-selector defect; B5 is a test failure not reproduced in focused runs; B1 is cosmetic.

| ID | Severity | Where | Steps | Expected | Actual | Owner |
|---|---|---|---|---|---|---|
| B4 | Low | `e2e/tests/assessment-build.spec.ts:192` | Run the journey (part A step 9) | S1's class page has no class tab "Assessments" | The original global link selector matched the student sidebar item. The assertion now targets `a[href$="/assessments"]`; all 11 assessment-build tests passed on Chromium in the 1 Dec retest | Hieu |
| B5 | Low | `frontend/src/features/attempts/AttemptPage.test.tsx`, "AC-007-US2-11 … removes it once saved" | `npm test` in `frontend/` | Passes | Failed in two historical full runs (`expected true to be false` at line 499); the focused file passed 11/11 in the 1 Dec retest. No code change was made because the failure did not reproduce | ntmy12 |
| B1 | Low | `AppLayout.tsx` (from Sprint 1) | Sign in as S1 or L2 | No "View as" menu for an account with one role | The menu is still shown | – |

B2 and B3 of Sprint 1 were not seen again.

## Retests after the initial run

These checks are separate from the initial-run totals above. The initial E2E harness was
`4a2cd602e46b461d9292e3624dccea806cb26495`; the retests use the PR #40 harness, earlier at
`f05b470773dee3e39884dd618d35c68fe4287b91` and finally at `ddd4d7e` for the CI browser matrix.

| Area | Retest evidence | Status |
|---|---|---|
| B4 assessment access selector | `assessment-build.spec.ts` passed 11/11 on Chromium; the student sidebar link remains visible while the class-specific assessments tab is absent and editor access is denied | Pass |
| T-NFR2-2 API outage | T-NFR2-1 and T-NFR2-2 passed in order on Chromium. The API was stopped before entering Q3; the test observed `Not saved`, restarted the API, then observed `Saved` and verified answers and deadline after reload | Pass |
| B5 frontend test | The focused `AttemptPage.test.tsx` suite passed 11/11 on 1 Dec; no speculative code change was made | Pass |
| Full Chromium suite | 87 passed, 3 intentionally skipped, 0 failed. The skips are two documented Sprint 3 `fixme` cases and the opt-in load test | Pass |
| Full Google Chrome suite | 87 passed, 3 intentionally skipped, 0 failed. This repeat run also passed the publish journey that failed during the earlier run with `net::ERR_NETWORK_CHANGED` | Pass |
| Full Firefox suite | 87 passed, 3 intentionally skipped, 0 failed on 1 Dec; the skips are the two documented Sprint 3 `fixme` cases and the opt-in load test | Pass |
| T-UI-1 on Google Chrome | At 1366 × 768 the remaining time and save status stayed visible; saved answers returned after reload in 1.4 seconds, within the 5-second limit | Pass |
| Full CI browser matrix (Chrome, Edge, Firefox) | PR #40 CI run 46548804511 at `ddd4d7e`: the `chrome`, `edge` and `firefox` projects each passed 87, skipped 3 and failed 0; the protected `CI passed` check succeeded | Pass |
| Edge on the updated harness | The `edge` project of the CI matrix above passed 87, skipped 3, failed 0, so T-UI-1 and the cancellation receipt run on Edge too | Pass |

The full Chromium run is evidence for Chromium only; it does not substitute for Google Chrome,
Edge or Firefox. The local Chrome, Firefox and Chromium suites passed, and the CI browser matrix
now covers Edge as well. Two causes of the earlier red matrix are fixed. The first attempt failed
during Playwright browser installation because Playwright 1.56.1 does not support ffmpeg on the
`ubuntu-26.04` runner image, before any browser journey ran; the workflow is pinned to
`ubuntu-24.04`. A second attempt then reached the journeys but failed only on the `T-FLOW-3`
cancellation receipt, where the sentence "This assessment was cancelled." matched three elements
while the exam workspace was still shown; the assertion is now scoped to the receipt. With both
fixes the matrix passes on Chrome, Edge and Firefox.
T-REG-1 and the full T-UI-1 browser-matrix verification are satisfied by that passing run.

## Findings on the test plan and the quickstarts

1. **T-BR7-1** names the save status "Saving", then "Saved". The BR case was run through the API (the answer is stored and is there after a reload). The status on the screen was checked by T-FLOW-1, T-NFR2-1 and T-UI-1, which wait for "Saved" after each answer.
2. **T-NFR3-1**: the banner "Time is up. Your saved answers are being submitted." is shown only while the submission runs, often for less than a second, before the confirmation "Submitted automatically". Both the banner and the disabled inputs were seen in both browsers. A person may not notice the banner; this is a remark, not a bug.
3. **Quickstart 006, part C step 11** expects the message "The exam window has not been recorded by an administrator." when L1 publishes. The screen disables "Publish" instead while the readiness list misses "Exam window", so the message is never shown. The journey marks the step `fixme`. The quickstart should say that "Publish" is disabled.
4. **T-UI-1** names Chrome, Edge and Firefox. The initial run covered Chromium and Firefox only (Edge was not run). PR #40 now adds actual Chrome, Edge (`channel: 'msedge'`) and Firefox projects plus a CI browser matrix; that matrix passed on all three browsers (see the retest section).
5. **Environment**: the original Compose setup did not pass `.env`'s `NODE_ENV` through to the API, so the test run needed an external override. PR #40 now passes `NODE_ENV` through while retaining production as the default.

## Environment

- **Test machine:** Windows 11, Docker Desktop. The system ran with Docker Compose at `2bb184d` with the values of the plan's "Environment" section.
- **Browsers:** Chromium and Firefox from Playwright 1.56.1.
- **Load test:** k6 0.57.0 in Docker on the host network, through Caddy (`https://localhost`).
- **Data:** the seed was reloaded before each case group. The load fixture (class `LOAD-A`, 30 students, "Load quiz") was loaded for T-NFR1.

## Initial-run results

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
| T-NFR2-2 | Q3 was typed during `docker compose restart api`; after recovery it showed "Saved" without a click and Q1, Q2, Q3 remained after reload with the deadline unchanged. The original test never asserted "Not saved" during the outage, so this expected result was not verified. Chromium and Firefox | Incomplete |
| T-NFR3-1 | On the page: at 0:00 the inputs were disabled and the "Time is up" banner shown, then "Submitted automatically", "1 of 2 answered". Browser closed: the attempt was `auto_submitted` less than 60 s after its deadline. Chromium and Firefox | Pass |
| T-NFR3-2 | A save made offline 10 s before the deadline and sent after it was refused; the page showed "Submitted automatically"; no answer stored for the attempt. Chromium and Firefox | Pass |
| T-NFR4-1 | `finalize-concurrency`, `grading-concurrency` and `auto-submit` API tests: 12 of 12 pass on `2bb184d` | Pass |
| T-UI-1 | At 1366 × 768 the time left and the save status stay in view at the last question; reload to the saved answers in 192 ms (Chromium) and 485 ms (Firefox), limit 5 s. Edge was not run separately | Incomplete |
| T-REG-1 | Playwright journeys on `main`: 134 pass; 2 fail (B4, an overly broad selector); 4 skipped (`fixme`, Sprint 3) | Fail |
| T-REG-2 | Sprint 1 cases again: 61 pass on the system and 3 from the integration tests (T-2.3-5 to T-2.3-7), as in the Sprint 1 report; browser checks 13 of 13 | Pass |
