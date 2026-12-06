# Quickstart: check Review requests, regrading and exceptions by hand

Accounts are those of the seed: `admin@lms.test` (A1), `l1@lms.test` (L1, responsible lecturer of class `SE101-A`), `l2@lms.test` (L2, supporting), `l3@lms.test` (L3, no class), `s1@lms.test` (S1) and `s2@lms.test` (S2), both enrolled in `SE101-A`. All use the password `SEED_PASSWORD` of `.env`. The site is `https://localhost`.

Seed rows used: AS3 "Week 2 test" (assessed, maximum 10, 30 minutes, one attempt, closed two days ago) with the submitted attempts AT1 of S1 (4 + 0 + 3 = 7) and AT2 of S2 (0 + 3 + 0 = 3; S2 answered question 3 with "stand up", which version 1 of the question does not accept), both added by feature 009; question Q3 version 2, approved, which accepts "stand up" (added by this feature, T003); AS1 "Week 3 quiz" (practice, open, 20 minutes, 3 attempts; in the seed since feature 006).

## Prerequisites

1. Features 001 to 009 are running (`docker compose up -d --build`), with `OIDC_STUB=true` and `ALLOW_TEST_ACCOUNTS=true`. Features 011 ("Notifications") and 012 ("Audit log") make the notification and audit steps visible in the browser; without them use the `psql` lines given.
2. Reset and reload the seed (quickstart of feature 001, part B step 7) **before part A and again before part C**.
3. Part A starts with published results: as `l1@lms.test` open class `SE101-A` → "Results" → "Week 2 test" → "Publish results" (quickstart of feature 009, part B step 3).
4. Two browsers (or one normal and one private window).

## A. Request a review (story 1)

| # | Step | Expected result |
|---|---|---|
| 1 | As `s2@lms.test`: "My results" → "Week 2 test" → "Open" | Total 3 of 10. Panel "Review": "You can request a review until <time of the first publication + 7 days>." and the button "Request a review". Note the date for part B |
| 2 | "Request a review": target "Question 3", reason "I wrote 'stand up', which is the same as 'stand-up'." → "Send request" | The request is listed: Question 3, "Open", the time |
| 3 | The same again for "Question 3" | Refused in the dialog: "A review request for this result or question is already open." |
| 4 | "Request a review": target "The whole result", reason "Please check my total." | Accepted; two open requests |
| 5 | "Request a review" with an empty reason | "Send request" stays disabled; a direct `POST` without reason answers 400 `validation_failed` |
| 6 | As `s1@lms.test`: `POST /api/attempts/<id of AT2>/review-requests` with a reason, from the browser tools | 403 `not_allowed` |
| 7 | Late request: `npm run test:api -- review-requests -t "after 7 days"` in `backend/` (the test moves the clock; a result cannot be made 8 days old by hand because the database sets and locks the publication time) | The case passes: 409 `review_window_closed` "The review period of 7 days after the first publication of the result has ended." |
| 8 | As `admin@lms.test`: suspend Student Two in the roster with reason "Quickstart". As S2: open the result | The requests are still shown and "Request a review" is still offered. Put Student Two back to Active |

## B. Decide (story 2)

| # | Step | Expected result |
|---|---|---|
| 1 | As `l2@lms.test`: class `SE101-A` → tab "Review requests" | Two open requests of Student Two with target, reason and time. No "Decide" button for L2 |
| 2 | As `l1@lms.test`: the same tab → "Decide" on the request for Question 3 | The dialog shows the three questions of the attempt with answer, key and mark (0, 3, 0) |
| 3 | Choose "Accept" without changing a mark | "Accept" cannot be sent ("change at least one mark") |
| 4 | Set the mark of question 3 to 4 (maximum 3), note "Accepted." | Under the field: "The mark must be between 0 and 3."; "Save decision" stays disabled, so nothing is sent. The refusal of the API for a mark above the maximum (409 `result_item_marks_valid`) is checked by `npm run test:api -- review-decisions -t "above maximum"` (T016) |
| 5 | Set the mark of question 3 to 3, note "\"stand up\" is the same answer as \"stand-up\".", send | The request shows "Accepted" with the note. In "Results" → "Week 2 test", Student Two shows "6 / 10", "Published" |
| 6 | Open Student Two's attempt | Two versions: 2 (Review, 6, the note, Lecturer One, published) and 1 (Automatic, 3) |
| 7 | As `s2@lms.test`: "My results" → "Open" | Total 6 of 10, "Corrected", history: version 2 with the reason, version 1 with 3. The request shows "Accepted" and the note. The panel "Review" still shows the date of part A step 1: the correction did not move it. With feature 011: a notification "Your review request was accepted: Week 2 test" |
| 8 | As L1: "Decide" on the request for the whole result → "Reject", note "The total is the sum of the three questions." | "Rejected" with the note; the result stays 6 (no third version) |
| 9 | As L1: `POST /api/review-requests/<id of the first request>/decision` again from the browser tools | 409 `review_requests_final` "This review request has already been decided." |
| 10 | As L2 and as `admin@lms.test`: the same `POST` on any request | 403 `not_allowed` |
| 11 | As A1: "Audit log", or `docker compose exec db psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select action, old_data, new_data, reason from audit_logs where action in ('review_request.decide','result.correct') order by occurred_at"` | Two `review_request.decide` (accepted, rejected) and one `result.correct` with `version_no` 1 → 2 and the note; no mark in any row |
| 12 | As S2: "Request a review" for "Question 3" again, reason "Thank you, one more point." | Accepted: the earlier request is closed and the 7 days from the first publication have not ended. The date in the panel is still that of part A step 1 |
| 13 | Late request after a correction: `npm run test:api -- review-requests -t "first publication"` in `backend/` (the test publishes a version 2 and moves the clock to 7 days after the publication of version 1) | The case passes: `reviewDeadline` is unchanged by version 2, and the request answers 409 `review_window_closed` although version 2 is younger than 7 days |

## C. Regrade (story 3)

Reload the seed and publish the results of "Week 2 test" (prerequisites 2 and 3).

| # | Step | Expected result |
|---|---|---|
| 1 | As `l1@lms.test`: "Results" → "Week 2 test" → "Regrade a question" | The three questions with "version in use: 1"; no decision yet |
| 2 | Choose question 3 | Key in use: accepted answers "scrum", "stand-up", "standup". Candidate: version 2 with "scrum", "stand-up", "standup", "stand up" |
| 3 | Choose version 2, reason "\"stand up\" must be accepted.", confirm | "2 result versions created, 1 total changed." The decision is listed: question 3, version 1 → 2, Lecturer One, the time |
| 4 | Back to "Week 2 test" | Student One "7 / 10", Student Two "6 / 10", both "Published" |
| 5 | Open both attempts | Each has version 2 (Regrade, the reason). Student Two: question 3 now 3 / 3. Student One: marks unchanged. Question 3 shows the text that was delivered, and as accepted answers the four of version 2 |
| 6 | As `s2@lms.test` | "My results": 6 of 10, "Corrected". The panel "Review" shows the same date as before the regrading. With feature 011: "Your result was corrected: Week 2 test". As `s1@lms.test`: 7 of 10, "Corrected" in the history, no notification |
| 7 | As L1: regrade question 3 again with version 2 | Version 2 is no longer offered; a direct `POST` answers 409 `ck_regrade_decisions_versions` "This version is already used for marking." |
| 8 | As L1: `POST /api/assessments/<id of AS3>/regrades` with question 1 and the id of Q3 version 2 | 409 `regrade_decisions_versions` "The corrected version must be an approved version of the same question." (checked before the question type, so not `regrade_version_mismatch`) |
| 9 | As L2 and as A1: the `POST` of step 3 | 403 `not_allowed` |
| 10 | `… psql … -c "select action, new_data, reason from audit_logs where action = 'regrade.decide'"` | One row with the item, the two version ids, `results_created` 2 and the reason; no mark |
| 11 | `… psql … -c "delete from regrade_decisions"` | Error naming `regrade_decisions_append_only` |
| 12 | Same question, another number of options (plan review of 5 Dec 2026): as `l2@lms.test`, "Question banks" → "SE101 question bank" → Q1 → "Edit (saves a new version)": add a fifth option "Spiral model" (not correct), Save; as L1 "Approve" on that version. Then as L1: "Regrade a question" → question 1, and `POST /api/assessments/<id of AS3>/regrades` with question 1 and the id of the new Q1 version | The new version is not offered as a candidate; the `POST` answers 409 `regrade_version_mismatch` and no decision is listed |

## D. Exceptions (story 4)

| # | Step | Expected result |
|---|---|---|
| 1 | As `s1@lms.test`: start AS1 "Week 3 quiz" and leave the exam open | The screen shows about 20 minutes left |
| 2 | As `l1@lms.test`: "Results" → "Week 3 quiz" → "Exceptions" → "Record exception": type "Time extension", student code `20260001`, 10 minutes, reason "Network failure in the room." | Listed: Time extension, Student One, 10 minutes, attempt 1 with a deadline 10 minutes later than before |
| 3 | As S1: save an answer or reload the exam | About 10 minutes more are shown. With feature 011: "A time extension was recorded for you: Week 3 quiz" |
| 4 | As L1: "Results" → "Week 3 quiz" → "Cancel attempt" on Student One's attempt, reason "Started by mistake on a shared computer." | The confirmation says "The attempt still counts as used. A retake needs an extra attempt." After confirming, the attempt shows "Cancelled". `… psql … -c "select count(*) from results where status = 'cancelled'"` answers 0: the cancellation is kept on the attempt only |
| 5 | As S1: try to save an answer | Refused; the exam screen says the attempt was cancelled. On the assessment page, 1 of 3 attempts is used (the cancelled one counts) |
| 6 | As L1: "Cancel attempt" on the same attempt again (direct `POST`) | 409 `exception_attempts_state` |
| 7 | Make-up sitting: as `s2@lms.test` open "Assessments" | "Week 2 test" is listed as closed, 1 allowed · 1 used · 0 left, without "Start": the test closed two days ago and S2 has used the one attempt. A direct `POST /api/assessments/<id of AS3>/attempts` answers 409 `attempts_limit` |
| 8 | As L1: "Results" → "Week 2 test" → "Exceptions" → "Record exception": type "Extra attempt", student code `20260002`, score rule "Latest", no window, reason "Medical certificate." | Refused: "The assessment is closed. An extra attempt needs its own time window." |
| 9 | The same with a window from now until two hours from now, and "replaces attempt 1" | Listed: Extra attempt, Student Two, the window, Latest, attempt 1 |
| 10 | As S2: "Assessments" | "Week 2 test" is listed as open with "Make-up attempt until <end of the window>", 2 allowed · 1 used · 1 left. "Start": the attempt starts (attempt 2); its deadline is 30 minutes from now. As S1: "Week 2 test" is still closed and has no "Start" |
| 11 | As L1: "Results" → "Week 2 test" | Student Two's attempt 1 is marked "Replaced" and no longer "Counts"; attempt 2 is "In progress" |
| 12 | As L1: `POST /api/assessments/<id of AS3>/release-answers` (feature 009) | 409 `assessments_answers_sittings_open`: the make-up window has not ended |
| 13 | As L1: record a time extension with student code `99999999` | Refused: "No student with this code is enrolled in the class." |
| 14 | As L2 and as A1: `POST /api/assessments/<id of AS1>/exceptions` with a valid body | 403 `not_allowed`. As L2: `GET` of the same address lists the exceptions |
| 15 | `… psql … -c "update assessment_exceptions set reason = 'x'"` | Error naming `assessment_exceptions_immutable` |
| 16 | `… psql … -c "select action, new_data, reason from audit_logs where action = 'assessment_exception.record' order by occurred_at"` | Three rows (extension, cancellation, extra attempt) with type, enrollment, effect and reason |
| 17 | Extension seen by an open exam screen (plan review of 5 Dec 2026; AC-010-US4-20): as S1 start AS1 "Week 3 quiz" again (attempt 2) and leave the exam open. When it shows about 2 minutes left, as L1 record a time extension of 5 minutes for `20260001`. Do not save, reload or click into S1's window | When S1's timer reaches zero the screen does not close the attempt: it shows about 5 minutes left and the answers can still be changed; no error is shown. On L1's "Results" → "Week 3 quiz" attempt 2 is still "In progress". At the new deadline the attempt is submitted automatically |

## E. A cancelled assessment (stories 1 and 2; decided 5 Dec 2026, G4)

Reload the seed and publish the results of "Week 2 test" (prerequisites 2 and 3).

| # | Step | Expected result |
|---|---|---|
| 1 | As `s2@lms.test`: "My results" → "Week 2 test" → "Open" → "Request a review": target "Question 3", reason "Sent before the cancellation." | The request is listed as "Open" |
| 2 | As `l1@lms.test`: class `SE101-A` → tab "Assessments" → "Week 2 test" → "Cancel assessment", reason "Quickstart." | The assessment is shown as cancelled |
| 3 | As S2: open the result again | Still 3 of 10: a result published before the cancellation stays visible. The panel "Review" says "This assessment was cancelled. A review cannot be requested.", offers no "Request a review" and still lists the open request |
| 4 | As S2: `POST /api/attempts/<id of AT2>/review-requests` with target the whole result and a reason, from the browser tools | 409 `assessment_not_published` "This assessment was cancelled. A review cannot be requested."; no new request |
| 5 | As L1: tab "Review requests" → "Decide" on the request of step 1 → "Accept", mark of question 3 set to 3, note "Decided after the cancellation." | Saved: the request shows "Accepted". S2 sees 6 of 10 and "Corrected": a request sent before the cancellation is still decided, as in a closed class |
| 6 | As L1: `POST /api/assessments/<id of AS3>/regrades` with question 3 and the id of Q3 version 2 | 409 `assessment_not_published` (unchanged) |

## F. Exceptions in a closed class (story 4; decided 5 Dec 2026, G11)

Reload the seed (prerequisite 2).

| # | Step | Expected result |
|---|---|---|
| 1 | As `admin@lms.test`: "Classes" → "Close" on `SE101-A` (quickstart of feature 003) | Status Closed |
| 2 | As `l1@lms.test`: class `SE101-A` → "Results" → "Week 2 test" → "Exceptions" → "Record exception" | The type offers only "Cancellation" |
| 3 | As L1: `POST /api/assessments/<id of AS3>/exceptions` with `{ "type": "time_extension", "studentCode": "20260001", "extraMinutes": 10, "reason": "Quickstart." }`, then with `{ "type": "extra_attempt", "studentCode": "20260002", "scorePolicy": "latest", "effectiveFrom": <now>, "effectiveUntil": <in two hours>, "reason": "Quickstart." }`, from the browser tools | Both 409 `class_closed` "The class is closed. It is read-only."; the list of exceptions stays empty |
| 4 | As L1: "Cancel attempt" on Student One's attempt, reason "Quickstart, closed class." | Recorded: the attempt shows "Cancelled" and the exception is listed. With feature 011, S1 has a notification |
| 5 | Reload the seed before any other quickstart | |

## Changes of 5 Dec 2026

- Plan review of 5 Dec 2026: B4 now expects the message under the mark field and points to the API case; C8 says that the question is checked before the type; new C12 (a version of the same question with another number of options → `regrade_version_mismatch`); new D17 (an extension seen by an open exam screen, AC-010-US4-20).
