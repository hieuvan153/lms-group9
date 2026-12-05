# Quickstart: check assessment setup and publishing by hand

For a developer or the tester. Contract: [contracts/api.md](contracts/api.md). Seed accounts sign in with `SEED_PASSWORD` on the "Admin sign-in" form (they are test accounts). Seed rows of this feature: [data-model.md](data-model.md) section 6.

## Prerequisites

1. Features 001 to 003 and 005 are running (`docker compose up -d --build`), with `OIDC_STUB=true` and `ALLOW_TEST_ACCOUNTS=true`.
2. Reset and reload the seed (quickstart of feature 001, part B step 7). Class `SE101-A`: L1 responsible, L2 supporting, S1 and S2 enrolled. L3 is the lead lecturer of the subject group and teaches no class. Bank QB1: L1 manage, L2 author; Q1 to Q3 approved. Assessments: AS1 "Week 3 quiz" (published), AS2 "Midterm exam" (draft with Q1 and Q2, no times, no window).
3. Run the parts in order. Dates below are examples: choose dates after today. Part D steps 2 to 4 and 11 need story 5 ("Replace"), which is built in Sprint 3 (plan task 3.6); until then step 7 cancels the published "Week 4 quiz" itself and step 8 shows no row `assessment.replace` (state on 1 Dec 2026).

## A. Build a draft (US-3.4)

Sign in as `l2@lms.test`.

| # | Step | Expected result |
|---|---|---|
| 1 | "My classes" → `SE101-A` → tab "Assessments" | "Week 3 quiz" (Published, 3 questions, 5 marks) and "Midterm exam" (Draft, 2 questions, 10 marks) |
| 2 | "New assessment": title "Week 4 quiz", kind Practice, purpose Weekly quiz, opens tomorrow 08:00, closes the day after 22:00, duration 20, attempts 3 (the score rule shows Highest and cannot be changed for a practice assessment) | The editor opens: state Draft, no questions, totals 0 questions, 0 marks |
| 3 | "Add questions" → bank "SE101 question bank" | Q1, Q2 and Q3 are offered; the drafts Q4 and Q5 are not |
| 4 | Pick Q1 with 2 marks and Q2 with 1 mark | Both listed in that order; totals "2 questions, 3 marks" |
| 5 | "Add questions" → pick Q1 again | Refused: "This question is already in the assessment." |
| 6 | Change the marks of Q2 to 2; then remove Q2; then add Q2 (1 mark) and Q3 (2 marks) | Totals follow each step: 4 marks; 1 question, 2 marks; 3 questions, 5 marks |
| 7 | Settings: set the closing time before the opening time, Save | Refused in the form: the closing time must be after the opening time |
| 8 | Settings: choose kind Assessed, do not save; choose Practice again. Then developer tools as L2: `PATCH /api/assessments/<id>` with `{ "kind": "assessed" }`, and with `{ "scorePolicy": "latest" }` | With Assessed the attempts field shows 1 and is disabled; with Practice it is editable again and the score rule is fixed at Highest. Both requests: 400 `validation_failed` (an assessed activity allows one attempt; the highest score of a practice assessment counts). The draft still has 3 attempts |
| 9 | Copy the address of the editor. Second browser as `s1@lms.test`: open the class page, then paste the address | The class page of S1 has no tab "Assessments" (the tab is for the lecturers of the class); the address shows "Not allowed" |
| 10 | Same address as `l3@lms.test` and as `admin@lms.test` | "Not allowed" both times (L3 teaches no class; the Admin does not read assessments) |
| 11 | As L2 in "Week 4 quiz": "Move up" on Q3 twice; reload the page | Order Q3, Q1, Q2 with the numbers 1, 2, 3, also after the reload; totals still "3 questions, 5 marks"; "Move up" is disabled on the first row and "Move down" on the last. Under the table: students see a shuffled order |
| 12 | Developer tools as L2: `PUT /api/assessments/<id>/items/order` with `{ "itemIds": [<two of the three item ids>] }` | 409 `assessment_items_changed`; the order is unchanged |

## B. Publish (US-3.6)

| # | Step | Expected result |
|---|---|---|
| 1 | As L2 (supporting) look at "Week 4 quiz" | No "Publish" action |
| 2 | As L2 with the developer tools: `POST /api/assessments/<id>/publish` with the CSRF header | 403 `not_allowed` |
| 3 | As `l1@lms.test` open "Week 4 quiz" | The readiness list is complete; "Publish" is enabled |
| 4 | "Publish", confirm | State Published, "Published by Lecturer One" with the time; the notice that questions and settings are frozen; no "Add questions", no editable field |
| 5 | Developer tools as L1: `PATCH /api/assessments/<id>` with `{ "title": "x" }`; `POST /api/assessments/<id>/items` with any approved version; `PUT /api/assessments/<id>/items/order` with the three item ids in another order | 409 `assessment_not_draft`; 409 `assessment_items_locked`; 409 `assessment_items_locked` |
| 6 | Developer tools as L1: `POST /api/assessments/<id>/publish` again | 409 `assessments_status_transition`; publisher and time unchanged |
| 7 | Database check: `SELECT u.email FROM notifications n JOIN notification_events e ON e.id = n.event_id JOIN users u ON u.id = n.recipient_id WHERE e.entity_id = '<id>' AND e.payload->>'change' = 'published';` | `s1@lms.test` and `s2@lms.test` |
| 8 | As L2 create "Empty quiz" (practice, weekly quiz, with times and duration, no question). As L1 open it | "Publish" is disabled; the readiness list names "At least one question" |
| 9 | Developer tools as L1: publish "Empty quiz" | 409 `assessments_have_items` |

## C. Midterm: approval and exam window (US-3.7, US-3.5)

| # | Step | Expected result |
|---|---|---|
| 1 | As L2 open "Midterm exam" | Readiness list: times, duration, exam window and approval are missing |
| 2 | Set opens 10 Dec 09:00, closes 10 Dec 11:00, duration 90; Save | Saved |
| 3 | Developer tools as L1: publish "Midterm exam" | 409 `assessments_need_approval` |
| 4 | As L2: "Submit for approval" | State "Pending approval"; settings and questions are read-only; the approval history shows the request by Lecturer Two |
| 5 | As `l3@lms.test`: menu "Exam approvals" | The request for "Midterm exam" of `SE101-A` is listed |
| 6 | Open it | The exam is shown read-only with its questions and answer keys; actions "Approve" and "Reject" |
| 7 | "Reject" with an empty reason | Refused: a reason is required |
| 8 | "Reject" with the reason "Add a question on Scrum events." | The request is Rejected with the reason |
| 9 | As L2 open "Midterm exam" | State Draft; the history shows the rejection with its reason. Add Q3 with 5 marks; "Submit for approval" again |
| 10 | As L3: "Approve" the new request | State "Approved"; the history shows two requests: rejected, approved |
| 11 | As L1 open "Midterm exam" and look at "Publish" and the list "Before publishing". Then, with the developer tools as L1: `POST /api/assessments/<id>/publish` with the CSRF header | "Publish" is disabled and the list shows "Exam window" as missing. The request is answered 409 `ck_assessments_exam_window`: "The exam window has not been recorded by an administrator." |
| 12 | As `admin@lms.test`: menu "Exam windows" → class `SE101-A` | "Midterm exam" with its times and no window; no question is shown anywhere on the page |
| 13 | "Record window": 10 Dec 09:30 to 12:00 | Refused: "The opening and closing times must lie inside the exam window." |
| 14 | "Record window": 10 Dec 08:00 to 12:00 | Saved, "Recorded by Admin One" |
| 15 | As L1: "Publish", confirm | Published |
| 16 | As L1 open "Exam approvals" | Empty list (L1 leads no subject group) |
| 17 | Developer tools as L2 on a new draft weekly quiz with one question and times: `POST /api/assessments/<id>/approval-requests` | 409 `assessment_approvals_exam_only` |
| 18 | Developer tools as L1: `POST /api/assessment-approvals/<approval id>/decision` with `{ "decision": "approved" }` | 403 `not_allowed` |
| 19 | As A1 on "Exam windows": change the window of the published midterm | Refused: `exam_window_locked` |
| 20 | As L2: "New assessment" "Final exam", kind Assessed, purpose Final, opens 20 Dec 09:00, closes 20 Dec 11:00, duration 90; add Q1 with 10 marks; "Submit for approval" | State "Pending approval"; the attempts field showed 1 and was disabled |
| 21 | As L2: "Withdraw from approval", confirm. Then as L3 open "Exam approvals" | State Draft, settings and questions editable again; the approval history shows the request as "Withdrawn". L3 does not see "Final exam" in the list |
| 22 | As L2 change the marks of Q1 to 8; "Submit for approval" again. As L3 open the request | State "Pending approval"; the history shows one request with the time of the first submission; L3 sees the exam with 8 marks and the actions "Approve" and "Reject" |
| 23 | As L2 withdraw again. Developer tools as L3: `POST /api/assessment-approvals/<approval id>/decision` with `{ "decision": "approved" }` | 409 `assessment_approvals_state`; the exam stays a draft |
| 24 | Database check: `SELECT action FROM audit_logs WHERE entity_type = 'assessment' AND entity_id = '<final exam id>' ORDER BY occurred_at;` | `assessment.submit_for_approval`, `assessment.withdraw_from_approval`, `assessment.submit_for_approval`, `assessment.withdraw_from_approval` |

## D. Replace and cancel (US-3.8, cancellation)

| # | Step | Expected result |
|---|---|---|
| 1 | As L2 (supporting) open "Week 4 quiz" | No "Replace", no "Cancel" |
| 2 | As L1 open "Week 4 quiz" → "Replace", confirm | A new draft "Week 4 quiz" opens with the line "Replaces: Week 4 quiz", the same settings and the same three questions; the original is still Published, shows the line "Replaced by: Week 4 quiz" and no longer offers "Replace" (decided 5 Dec 2026, G23) |
| 3 | In the replacement change the marks of Q1 to 3; "Publish", confirm | The replacement is Published; in the list the original is now Cancelled with "Replaced by: Week 4 quiz" |
| 4 | Developer tools as L1: `POST /api/assessments/<original id>/replacement` | 409 `assessment_not_published` with the message "Only a published assessment can be replaced." (the original is cancelled) |
| 5 | As L1 open "Empty quiz" → "Cancel" with an empty reason | Refused: a reason is required |
| 6 | "Cancel" with the reason "Created by mistake" | State Cancelled; no action left on the page |
| 7 | As L1 cancel the published replacement with the reason "Withdrawn" | Cancelled |
| 8 | Database check: `SELECT action, reason FROM audit_logs WHERE entity_type = 'assessment' ORDER BY occurred_at DESC LIMIT 6;` | Rows `assessment.cancel` ("Withdrawn", "Created by mistake", "Replaced by a corrected assessment"), `assessment.publish`, `assessment.replace` among them |
| 9 | Database check as the owner: `DELETE FROM assessments WHERE status = 'cancelled';` | Refused with `assessments_no_delete` |
| 10 | Only when feature 007 is running: as L1 publish a new practice quiz with one question; as `s1@lms.test` start an attempt and leave it open; as L1 cancel the quiz with a reason | The cancel dialog says that attempts in progress are cancelled. The quiz is Cancelled at once. On the screen of S1 the next save is refused and the screen shows "This assessment was cancelled"; within a minute `SELECT status FROM attempts WHERE assessment_id = '<id>';` gives `cancelled`. `SELECT count(*) FROM audit_logs WHERE entity_id = '<id>' AND action = 'assessment.cancel';` gives 1. (The checks on the attempt belong to the quickstart of feature 007.) |
| 11 | Database check of step 3: `SELECT entity_id, payload->>'change' AS change FROM notification_events WHERE entity_id = '<original id>' OR payload->>'replacesAssessmentId' = '<original id>';` | Apart from the row `published` of the original's own publication, one row `published` whose `entity_id` is the replacement; no row `cancelled` for the original (decided 5 Dec 2026, G25) |

## E. Timing (SC-001)

With a stopwatch: a lecturer who knows the screens creates a draft with its settings and adds 10 approved questions in under 5 minutes (create seven more approved questions first, or use a bank prepared for the test).

## Automated checks

```bash
cd backend && npm test -- assessments policy notifications   # unit tests
npm run test:api -- assessments                              # API tests
cd ../frontend && npx vitest run src/features/assessments    # client unit tests
cd ../e2e && npx playwright test assessment- exam-approval   # journeys
```
