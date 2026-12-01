# Quickstart: check exam taking by hand

For a developer or the tester. Contract: [contracts/api.md](contracts/api.md). Seed accounts sign in with `SEED_PASSWORD` on the "Admin sign-in" form (they are test accounts).

## Prerequisites

1. Features 001 to 003, 005 and 006 are running (`docker compose up -d --build`), with `OIDC_STUB=true`, `ALLOW_TEST_ACCOUNTS=true` and `AUTO_SUBMIT_INTERVAL_MS=30000`.
2. Reset and reload the seed (quickstart of feature 001, part B step 7). Class `SE101-A`: S1 and S2 enrolled, L1 responsible, L2 supporting. Assessment AS1 "Week 3 quiz" is published and open: 3 questions (Q1 single choice, Q2 true/false, Q3 fill in the blank), 20 minutes, 3 attempts, score rule Highest. AS1 has no attempt in the seed.
3. `psql` is reachable for the database checks: `docker compose exec db psql -U lms -d lms`.
4. Run the parts in order.
5. Since 14 Nov 2026 the questions, and the four options of Q1, are shown in an order that is shuffled per attempt. The steps name the questions Q1, Q2, Q3 by their content (Q1 "Which process model …?", Q2 the true/false question, Q3 the fill-in question), not by their place on the page.

## A. List, start, resume (US-4.1, US-4.2)

Sign in as `s1@lms.test`.

| # | Step | Expected result |
|---|---|---|
| 1 | Menu "Assessments" | "Week 3 quiz" of `SE101-A`: Open, opening and closing time, 20 minutes, attempts 3 allowed / 0 used / 3 left, score rule Highest, action "Start". "Midterm exam" (a draft) is not listed |
| 2 | "Start" | A dialog shows the instructions, the duration, the attempts left and the sentence that the time starts now and does not stop |
| 3 | Confirm "Start" | The exam page opens at `/attempts/<id>`: three questions with their options, no answer marked, time left just under 20:00 in a header that stays visible, save status "Saved" |
| 4 | Reload the page | The same attempt; the time left has gone on (it is not 20:00 again); the questions and the options of Q1 are in the same order as before the reload |
| 5 | Open "Assessments" in a second tab | "Week 3 quiz": 1 used / 2 left, action "Resume" |
| 6 | "Resume" | The same attempt page with the same deadline |
| 7 | Set the clock of the computer two hours ahead, reload the page, then set the clock back | The time left is unchanged by the clock change |
| 8 | Database check: `SELECT t.attempt_no, t.status, t.deadline_at - t.started_at AS length FROM attempts t JOIN assessments a ON a.id = t.assessment_id WHERE a.title = 'Week 3 quiz';` | One row: `1`, `in_progress`, `00:20:00` |
| 9 | Copy the address of the exam page. Second browser as `s2@lms.test`: paste it; then replace the id by a made-up UUID | "Not allowed" both times |
| 10 | Second browser as `s3@lms.test` (not enrolled): menu "Assessments" | "No assessment is available yet." |
| 11 | As S3 with the developer tools: `POST /api/assessments/<AS1 id>/attempts` with the CSRF header; then the same with the id of "Midterm exam" as S1 | 403 `not_allowed` both times |
| 12 | Second browser as `l1@lms.test`: open `https://localhost/my-assessments` | "Not allowed" |

## B. Answers and save status (US-4.3)

As S1 on the exam page of part A.

| # | Step | Expected result |
|---|---|---|
| 1 | Select an option of Q1 | The status shows "Saving…" and then "Saved" with a time |
| 2 | Type `scrum` in Q3 and stop typing | "Saving…" about a second after the last key, then "Saved" |
| 3 | Reload the page | The option of Q1 and the text of Q3 are there |
| 4 | Developer tools → Network → Offline. Select another option of Q1 | The new option stays selected; the status shows "Not saved" and that it retries |
| 5 | Try to close the tab | The browser asks for confirmation; stay on the page |
| 6 | Network → Online | Within a few seconds the status changes to "Saved" without any click |
| 7 | Empty the text of Q3 | "Saved"; after a reload Q3 is empty |
| 8 | Open the same address in a second tab; there select "True" for Q2; return to the first tab | The first tab shows "True" for Q2 after it gets the focus |
| 9 | In the first tab select "False" for Q2; reload the second tab | Both tabs show "False" |
| 10 | Developer tools: `PUT /api/attempts/<id>/responses/<Q1 item id>` with `{ "revision": 1, "selectedOptionId": "<any option of Q1>", "textAnswer": null }` | 200 with `applied: false` and the stored answer and revision (higher than 1); the page still shows the stored option after a reload |
| 11 | Same request with `"selectedOptionId"` = an option of Q2 and a revision of 99 | 409 `responses_option_in_version`; nothing changed |
| 12 | Database check: `SELECT revision, saved_at FROM responses WHERE attempt_id = '<attempt id>' ORDER BY saved_at;` | One row per answered question; revisions above 1 where the answer was changed |

## C. Submit (US-4.4)

| # | Step | Expected result |
|---|---|---|
| 1 | As S1: "Submit" | The dialog shows "1 of 3 questions unanswered" (Q3) |
| 2 | Confirm | Confirmation: "Submitted", the time, "2 of 3 answered"; no question is shown |
| 3 | Reload | The same confirmation |
| 4 | Developer tools: `POST /api/attempts/<id>/submit` again | 200 with the same `finalizedAt` |
| 5 | Developer tools: the `PUT` of part B step 10 with revision 100 | 409 `responses_attempt_open` |
| 6 | Database check: `SELECT count(*) FROM notification_events WHERE event_type = 'submission_confirmed' AND entity_id = '<attempt id>';` | `1` |
| 7 | Menu "Assessments" | "Week 3 quiz": 1 used / 2 left, last attempt "Submitted", action "Start" |

## D. Deadline and automatic submission (US-4.4, NFR3)

Preparation: as `l2@lms.test` create "One minute quiz" in `SE101-A` (practice, weekly quiz, opens today 00:00, closes tomorrow, duration 1 minute, 3 attempts) with Q1 and Q2; as `l1@lms.test` publish it.

| # | Step | Expected result |
|---|---|---|
| 1 | As `s2@lms.test`: start "One minute quiz", select an option of Q1, wait | At 0:00 the inputs are disabled, "Time is up. Your saved answers are being submitted." appears, then the confirmation "Submitted automatically", "1 of 2 answered" |
| 2 | Start again (attempt 2), select an option of Q1, wait for "Saved", close the browser window at once. Wait two minutes, then run: `SELECT t.attempt_no, t.status, t.finalized_at - t.deadline_at AS delay FROM attempts t JOIN assessments a ON a.id = t.assessment_id WHERE a.title = 'One minute quiz' AND t.attempt_no = 2;` | `auto_submitted` with a delay under 60 seconds |
| 3 | Start again (attempt 3). At about 0:10 left set Network → Offline and select an option of Q2 (it shows "Not saved"); wait until after 0:00; set Network → Online | The retried save is refused: Q2 stays "Not saved" and the page then shows the confirmation "Submitted automatically"; Q2 was not stored (`SELECT count(*) FROM responses WHERE attempt_id = '<id>'` gives 0) |
| 4 | "Start" a fourth time | Refused: "You have no attempts left for this assessment." |

## E. Start rules and enrollment change (BR5, BR6, BR23)

| # | Step | Expected result |
|---|---|---|
| 1 | As L2 create "Tomorrow quiz" (opens tomorrow) with Q1; as L1 publish it. As S1 open "Assessments" | "Tomorrow quiz" is "Upcoming" with no "Start" |
| 2 | As S1 with the developer tools: `POST /api/assessments/<Tomorrow quiz id>/attempts` | 409 `attempts_window`: "This assessment is not open now." |
| 3 | As S2: start "Week 3 quiz" and answer Q1 | Attempt in progress, "Saved" |
| 4 | As `admin@lms.test`: class `SE101-A` → Roster → S2 → "Change status" → Suspended, reason "Test" | Saved |
| 5 | As S2 reload the exam page; select another option; "Submit" | The page still opens; "Saved"; the submission is confirmed |
| 6 | As S2 open "Assessments" | "Week 3 quiz" is no longer listed |
| 7 | As S2 with the developer tools: `POST /api/assessments/<AS1 id>/attempts` | 409 `attempts_active_enrollment` |
| 8 | Database check: `SELECT action, new_data FROM audit_logs WHERE action = 'attempt.finalized_enrollment_inactive';` and `SELECT u.email FROM notifications n JOIN notification_events e ON e.id = n.event_id JOIN users u ON u.id = n.recipient_id WHERE e.payload->>'change' = 'enrollment_changed_during_attempt';` | One audit row with `enrollment_status` `suspended`; one notification for `l1@lms.test` |
| 9 | As A1 set S2 back to Active (reason "End of test") | The seed state is restored |

## F. Restart of the server (NFR2)

| # | Step | Expected result |
|---|---|---|
| 1 | As S1 start "Week 3 quiz" (attempt 2), answer Q1 and Q2, wait for "Saved" | Saved |
| 2 | `docker compose restart api`; while it restarts, type an answer in Q3 | "Not saved", retrying |
| 3 | When the API is up again | "Saved" without a click (sign in again if the page asks; the saved answers are there) |
| 4 | Reload | Q1, Q2 and Q3 are there; the deadline is the one from before the restart |

## G. Screen checks (SC-006, SC-007)

In Chrome, Edge and Firefox with a window of 1366 × 768 pixels (the smallest laptop screen that is checked, SC-007): during an attempt scroll to the last question: the time left and the save status stay visible. With a stopwatch: from pressing reload to seeing the questions with the saved answers takes under 5 seconds.

## H. Load test (NFR1, SC-001)

```bash
cd backend && npm run load:fixture          # class LOAD-A, 30 students, a published 20-question quiz
cd ../e2e && k6 run load/exam-autosave.js   # 30 virtual students: start, save every 5–10 s for 5 minutes, submit
```

Expected: no failed request; the 95th percentile of the save request is under 1,000 ms; afterwards `SELECT status, count(*) FROM attempts a JOIN assessments s ON s.id = a.assessment_id WHERE s.title = 'Load quiz' GROUP BY 1;` shows 30 attempts, none `in_progress` one minute after the run.

## I. Order of questions and options (decision C18)

Uses "Week 3 quiz", after part F. S1 needs an attempt in progress (the one of part F; if its time is over, start the next one), and S2 an attempt left to start (after part E, S2 has used one of three).

| # | Step | Expected result |
|---|---|---|
| 1 | As S1 on the attempt in progress: write down the order of the three questions and of the four options of Q1 | – |
| 2 | Reload twice; then open the same address in another browser, signed in as S1 | The same order every time |
| 3 | As S2 start "Week 3 quiz" and write down the two orders | The same three questions and the same four options. Each attempt has its own order: with three questions and four options, two attempts show exactly the same two orders only in about 1 case of 144, so S2's order normally differs from S1's |
| 4 | In both attempts look at Q2 | "True" is above "False" in every attempt |
| 5 | As S1 with the developer tools: look at the answer of `GET /api/attempts/<id>` | `items` and `options` are in the order shown on the page; no item and no option has a field `position` |
| 6 | As S1 select the option of Q1 that is shown first; database check: `SELECT o.content FROM responses r JOIN question_options o ON o.id = r.selected_option_id WHERE r.attempt_id = '<attempt id>';` | The text of the option that was selected, whatever its place on the page |
| 7 | As `l1@lms.test`: `SE101-A` → "Assessments" → "Week 3 quiz" (feature 006) | The lecturer sees the questions in the order set for the assessment (Q1, Q2, Q3), not in the order of any attempt |

## J. Cancelled assessment (decision C9)

Needs the cancel action of feature 006. Preparation: as `l2@lms.test` create "Cancel quiz" in `SE101-A` (practice, weekly quiz, opens today 00:00, closes tomorrow, duration 20 minutes, 2 attempts) with Q1 and Q2; as `l1@lms.test` publish it.

| # | Step | Expected result |
|---|---|---|
| 1 | As S1 start "Cancel quiz" and select an option of Q1. As S2, in a second browser, start it, select an option of Q1, wait for "Saved" and close the window | Both attempts are in progress; "Saved" |
| 2 | As L1: "Cancel quiz" → "Cancel", reason "Wrong questions" | The assessment is cancelled (feature 006) |
| 3 | As S1, on the exam page that is still open, select another option of Q1 | "Not saved"; then the page shows "Cancelled" with the sentence "This assessment was cancelled." and no question |
| 4 | As S1 reload the page | The same message |
| 5 | As S1 with the developer tools: `POST /api/attempts/<id>/submit`; then `POST /api/assessments/<Cancel quiz id>/attempts` | 200 with `attempt.status` `cancelled` (nothing is submitted); 409 `attempts_published_assessment` |
| 6 | As S1: menu "Assessments" | "Cancel quiz" is not listed |
| 7 | At most one minute after step 2, database check: `SELECT t.status, t.finalized_at IS NOT NULL AS closed, (SELECT count(*) FROM responses r WHERE r.attempt_id = t.id) AS answers FROM attempts t JOIN assessments a ON a.id = t.assessment_id WHERE a.title = 'Cancel quiz';` | Two rows `cancelled`, `t`, `1`: S2's attempt was cancelled by the job although S2 was not on the page; the saved answers are kept; S1's second option was not stored |
| 8 | Database check: `SELECT count(*) FROM notification_events e JOIN attempts t ON t.id = e.entity_id JOIN assessments a ON a.id = t.assessment_id WHERE a.title = 'Cancel quiz' AND e.event_type = 'submission_confirmed';` and `SELECT count(*) FROM audit_logs l JOIN attempts t ON t.id = l.entity_id JOIN assessments a ON a.id = t.assessment_id WHERE a.title = 'Cancel quiz';` | `0` and `0`: no submission confirmation and no audit row per attempt (the audit row of the cancellation itself is `assessment.cancel`, feature 006) |
| 9 | With feature 008 running, one minute later: `SELECT count(*) FROM results r JOIN attempts t ON t.id = r.attempt_id JOIN assessments a ON a.id = t.assessment_id WHERE a.title = 'Cancel quiz';` | `0`: a cancelled attempt is not graded |

## K. Multiple answers (after SCR-1, merged on 28 Nov 2026)

Status on 1 Dec 2026: SCR-1 is merged into `main` (28 Nov 2026, pull request #27). The text of this section is kept as it was written before the merge.

Only after the schema change request SCR-1 of `specs/005-question-bank/plan.md` is merged and features 005 and 008 support the type. Preparation: as L2 create and have approved a multiple-answers question with four options, two of them correct (feature 005); put it into a new practice assessment "Multi quiz" (20 minutes, 3 attempts) and publish it as L1.

| # | Step | Expected result |
|---|---|---|
| 1 | As S1 start "Multi quiz" | The question shows four check boxes in a shuffled order; nothing says how many options are correct |
| 2 | Tick two options | "Saving…" then "Saved" after each tick |
| 3 | Reload | The same two options are ticked, in the same places |
| 4 | Untick both; reload | "Saved"; no option is ticked; "Submit" counts the question as unanswered |
| 5 | Tick the two correct options and submit; with feature 008, database check of its quickstart | The question gets the full mark; with one correct and one wrong option ticked in another attempt it gets 0 |

## Automated checks

```bash
cd backend && npm test -- attempts            # unit tests (statements, order, views, service, job)
npm run test:api -- attempts                  # API tests, including the simultaneous-request tests
cd ../frontend && npm test -- attempts        # client unit tests (Vitest): SaveQueue, countdown, pages and dialogs
cd ../e2e && npx playwright test attempt- exam- my-assessments
```
