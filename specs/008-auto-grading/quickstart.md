# Quickstart: check automatic grading by hand

For a developer or the tester. This feature has no screen: the checks take an attempt through the screens of feature 007 and then read the result rows in the database. Internal contract: [contracts/api.md](contracts/api.md).

Parts A to E are also what the team shows in the Sprint 2 review (decided 14 Nov 2026, C22). Part F waits for the database change SCR-1.

## Prerequisites

1. Features 001 to 003 and 005 to 007 are running (`docker compose up -d --build`), with `OIDC_STUB=true`, `ALLOW_TEST_ACCOUNTS=true`, `AUTO_SUBMIT_INTERVAL_MS=30000` and `GRADING_INTERVAL_MS=10000`.
2. Reset and reload the seed (quickstart of feature 001, part B step 7). Assessment AS1 "Week 3 quiz" (class `SE101-A`, 3 attempts) has three questions:

| Question | Type | Marks | Key |
|---|---|---|---|
| Q1 "Which process model delivers the system in a series of increments?" | single choice | 2 | "Incremental development" |
| Q2 "In Scrum, the Product Owner orders the product backlog." | true/false | 1 | True |
| Q3 "The Scrum event held every working day is the daily ____." | fill in the blank | 2 | "scrum", "stand-up", "standup"; match case off; ignore extra spaces on |

3. Open a database prompt: `docker compose exec db psql -U lms -d lms`. The query used in every part:

```sql
-- Q: attempts of "Week 3 quiz" with their result and item marks
SELECT u.email, t.attempt_no, t.status, r.version_no, r.status AS result, r.basis, r.total_marks,
       r.created_by, r.published_at,
       (SELECT string_agg(i.position || ':' || m.awarded_mark, ' ' ORDER BY i.position)
          FROM result_item_marks m JOIN assessment_items i ON i.id = m.assessment_item_id
         WHERE m.result_id = r.id) AS marks
  FROM attempts t
  JOIN enrollments e ON e.id = t.enrollment_id
  JOIN users u ON u.id = e.student_id
  JOIN assessments a ON a.id = t.assessment_id AND a.title = 'Week 3 quiz'
  LEFT JOIN results r ON r.attempt_id = t.id
 ORDER BY u.email, t.attempt_no;
```

## A. Choice questions, unanswered, total (story 1)

| # | Step | Expected result |
|---|---|---|
| 1 | As `s1@lms.test`: "Assessments" → start "Week 3 quiz"; select "Incremental development" for Q1 and "False" for Q2; leave Q3 empty; wait for "Saved" | – |
| 2 | Run query Q before submitting | S1, attempt 1, `in_progress`, no result (all result columns empty) |
| 3 | "Submit", confirm; wait 15 seconds; run query Q | `submitted`, version 1, result `graded`, basis `auto`, total `2.00`, `created_by` empty, `published_at` empty, marks `1:2.00 2:0.00 3:0.00` |
| 4 | As S1 open "Assessments" and the attempt | Only the confirmation; no mark, no result anywhere (results are published in feature 009) |
| 5 | `SELECT count(*) FROM results r WHERE r.attempt_id = '<S1 attempt 1 id>';` after waiting another 30 seconds | `1`: later runs of the job add nothing |

## B. Fill in the blank (story 2)

| # | Step | Expected result |
|---|---|---|
| 1 | As S1 start attempt 2; Q1 "Waterfall"; Q2 "True"; Q3 type two spaces, `SCRUM`, one space; submit; wait 15 seconds; run Q | S1 attempt 2: total `3.00`, marks `1:0.00 2:1.00 3:2.00` (case and extra spaces ignored) |
| 2 | As `s2@lms.test` start attempt 1; answer only Q3 with `Stand-Up`; submit; wait; run Q | S2 attempt 1: total `2.00`, marks `1:0.00 2:0.00 3:2.00` (second accepted answer) |
| 3 | As S2 start attempt 2; Q3 `scrum master`; submit; wait; run Q | S2 attempt 2: total `0.00`, marks `1:0.00 2:0.00 3:0.00` |

The other rule combinations ("match case" on, "ignore extra spaces" off, accented letters) are covered by the table of `grading.rules.spec.ts`; checking them by hand would need a new question for each combination.

## C. Zero and not graded; grading held back (story 3)

| # | Step | Expected result |
|---|---|---|
| 1 | Look at the row of S2 attempt 2 from part B | Result `graded` with total `0.00`: zero is a result |
| 2 | Stop grading: set `GRADING_INTERVAL_MS=0` in `.env`, then `docker compose up -d api` | The API restarts without the grading job |
| 3 | As S2 start attempt 3, select "Incremental development" for Q1, submit | The submission is confirmed as usual |
| 4 | Wait 30 seconds; run Q | S2 attempt 3: `submitted`, all result columns empty: **not graded**, and not 0 |
| 5 | Set `GRADING_INTERVAL_MS=10000` again, `docker compose up -d api`; wait 15 seconds after the start; run Q | S2 attempt 3 now has version 1, total `2.00`: the attempt left over from the stop was graded |
| 6 | Cancel a graded attempt as the database owner (the screen for it comes with feature 010): `UPDATE attempts SET status = 'cancelled' WHERE id = '<S2 attempt 2 id>';` wait 15 seconds; run Q | S2 attempt 2: status `cancelled`; its result row is unchanged (version 1, `graded`, total `0.00`) and no second row was added. The result no longer counts: readers take "cancelled" from the attempt |
| 7 | `SELECT count(*) FROM results WHERE status = 'cancelled';` | `0`: nothing writes the result state `cancelled` |

An attempt cancelled before grading (no result) arises when an attempt in progress is cancelled: by cancelling its assessment (features 006 and 007) or by the cancellation exception of feature 010. It is not produced here, because cancelling "Week 3 quiz" would end the other parts; it is covered by `grading-sweep.spec.ts` "cancelled".

## D. Frozen version and immutability

| # | Step | Expected result |
|---|---|---|
| 1 | As `l2@lms.test` open Q1 in the bank → "Edit (saves a new version)": mark "Waterfall" as the correct option, save. As `l1@lms.test` approve version 2 and retire version 1 | Q1: version 2 approved, version 1 retired. "Week 3 quiz" still lists Q1 version 1 |
| 2 | As S1 start attempt 3; select "Incremental development" for Q1; submit; wait 15 seconds; run Q | S1 attempt 3: total `2.00`, marks `1:2.00 2:0.00 3:0.00`: graded with the key of version 1, the version in the assessment |
| 3 | `SELECT DISTINCT v.version_no FROM result_item_marks m JOIN assessment_items i ON i.id = m.assessment_item_id JOIN assessments a ON a.id = i.assessment_id AND a.title = 'Week 3 quiz' JOIN question_versions v ON v.id = m.marking_version_id WHERE i.position = 1;` | `1` only: the marking basis of Q1 is version 1 in every result |
| 4 | As the database owner: `UPDATE results SET total_marks = 5 WHERE version_no = 1;` | Refused: `results_immutable` |
| 5 | `DELETE FROM results;` and `UPDATE result_item_marks SET awarded_mark = 2;` | Refused: `results_no_delete`; `result_item_marks_append_only` |
| 6 | `SELECT r.id FROM results r JOIN attempts t ON t.id = r.attempt_id JOIN v_assessment_totals v ON v.assessment_id = t.assessment_id WHERE r.total_marks <> (SELECT sum(awarded_mark) FROM result_item_marks m WHERE m.result_id = r.id) OR v.item_count <> (SELECT count(*) FROM result_item_marks m WHERE m.result_id = r.id);` | No row: every total equals the sum of its item marks and every result has a mark for every question |

## E. Timing (SC-001, SC-006)

| # | Step | Expected result |
|---|---|---|
| 1 | After any submission: `SELECT r.created_at - t.finalized_at AS delay FROM results r JOIN attempts t ON t.id = r.attempt_id ORDER BY r.created_at DESC LIMIT 5;` | Every delay is under 60 seconds (usually under 11) |
| 2 | After the load test of feature 007 (quickstart part H), one minute after the run: `SELECT count(*) FILTER (WHERE r.id IS NULL) AS not_graded, count(*) AS attempts FROM attempts t JOIN assessments a ON a.id = t.assessment_id AND a.title = 'Load quiz' LEFT JOIN results r ON r.attempt_id = t.id;` | `not_graded` 0 of 30 |

## F. Multiple answers (story 4, after SCR-1)

Only when SCR-1 (`specs/005-question-bank/plan.md`) is in the database and features 005 to 007 handle the type. Preparation through their screens: a question MQ of the type "Multiple answers" ("Which of these numbers are even?"), worth 2 marks, with the four options "2", "3", "4" and "5", of which "2" and "4" are correct, approved; a published practice assessment "Multi grading quiz" in class `SE101-A` with MQ and 3 attempts. Use query Q with the title 'Multi grading quiz'. The options are named by their text, because an attempt shows them in a shuffled order (feature 007); the title differs from the "Multi quiz" of the quickstart of feature 007, so that both can be run on one database.

| # | Step | Expected result |
|---|---|---|
| 1 | As `s1@lms.test` start "Multi grading quiz"; tick "2" and "4"; submit; wait 15 seconds; run Q | S1 attempt 1: total `2.00`, marks `1:2.00` |
| 2 | As S1 start attempt 2; tick only "2"; submit; wait; run Q | S1 attempt 2: total `0.00`, marks `1:0.00` (no partial marks) |
| 3 | As `s2@lms.test` start attempt 1; tick "2", "4" and "5"; submit; wait; run Q | S2 attempt 1: total `0.00` |
| 4 | As S2 start attempt 2; tick "2", then remove the tick; submit; wait; run Q | S2 attempt 2: result `graded`, total `0.00`: nothing ticked is zero, not "not graded" |

## Automated checks

```bash
cd backend && npm test -- results          # rules table, input loader, service, sweep, job
npm run test:api -- results                # flow through the submission endpoint, concurrency, 30 × 20 timing
```
