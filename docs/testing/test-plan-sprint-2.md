# Test Plan and Test Cases, Sprint 2

Tester: Dovydas Gelmanas. This version holds the test cases for the exam rules BR4 to BR8 (task 2.6): one positive and one negative case for each rule. The rules are in [business-rules.md](../requirements/business-rules.md).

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
