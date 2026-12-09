# Quickstart: check Result publishing and export by hand

Accounts are those of the seed: `admin@lms.test` (A1), `l1@lms.test` (L1, responsible lecturer of class `SE101-A`), `l2@lms.test` (L2, supporting), `l3@lms.test` (L3, no class), `s1@lms.test` (S1) and `s2@lms.test` (S2), both enrolled in `SE101-A`, `s3@lms.test` (S3, not enrolled). All use the password `SEED_PASSWORD` of `.env`. The site is `https://localhost`.

Seed rows used (data-model.md section 7): the assessed quiz AS3 "Week 2 test" (maximum 10, closed two days ago) with the submitted attempts AT1 of S1 (4 + 0 + 3 = 7) and AT2 of S2 (0 + 3 + 0 = 3), both results unpublished, nothing released. AS1 "Week 3 quiz" (feature 006) is an open practice quiz without attempts (3 attempts, maximum 5). AS3 and its attempts and results are added to the seed by task T003 of this feature; the seed of Sprint 2 does not have them. Checked against the seed on 1 Dec 2026.

## Prerequisites

1. Features 001 to 008 are running (`docker compose up -d --build`), with `OIDC_STUB=true` and `ALLOW_TEST_ACCOUNTS=true`, and with `GRADING_INTERVAL_MS` at its default of 10000 (part F needs the grading job of feature 008; 0 switches it off). Features 011 (the "Notifications" page) and 012 (the "Audit log" page) make steps B4 and B5 visible in the browser; without them use the `psql` lines given there.
2. Reset and reload the seed (quickstart of feature 001, part B step 7).
3. Use two browsers (or one normal and one private window) for a lecturer and a student at the same time.

## A. Review (story 1)

| # | Step | Expected result |
|---|---|---|
| 1 | Sign in as `l2@lms.test`; open class `SE101-A` → tab "Results" | A line "Week 2 test": 2 submitted, 0 published, 2 not published; figures: 2 students, average 5, highest 7, lowest 3, of 10; release state "Not released" (the four texts: "Not released", "Responses released", "Answers released", "Responses and answers released" (plan review of 9 Dec 2026)). A line "Week 3 quiz" with zeros and no figures |
| 2 | "Open" of "Week 2 test" | Two lines: `20260001` Student One, attempt 1, "Submitted", "7 / 10", "Counts", "Not published"; `20260002` Student Two, attempt 1, "Submitted", "3 / 10", "Counts", "Not published". No "Publish results" button for L2 |
| 3 | Open the attempt of Student One | Three questions: question 1 answered "Incremental development", correct answer the same, 4 / 4; question 2 answered "False", correct answer "True", 0 / 3; question 3 answered "Scrum", accepted answers "scrum", "stand-up", "standup", 3 / 3. One version: 1, Automatic, 7 |
| 4 | Open the attempt of Student Two | Question 1 answered "Waterfall", 0 / 4; question 2 answered "True", 3 / 3; question 3 answered "stand up", 0 / 3; total 3 |
| 5 | Second browser as `l3@lms.test`: open the address of step 2 | "Not allowed" |
| 6 | As `admin@lms.test`: open the same address; then `GET /api/assessments/<id of AS3>/results` from the browser tools | "Not allowed"; 403 `not_allowed` |
| 7 | As `s1@lms.test`: `GET /api/attempts/<id of AT2>/result` and `GET /api/attempts/<id of AT1>/result` from the browser tools | 403 `not_allowed` for both (the lecturer's view is not for students) |

## B. Publish (story 2)

| # | Step | Expected result |
|---|---|---|
| 1 | As `s1@lms.test`: menu "My results" | "No published results yet." `GET /api/me/results/<id of AT1>` answers 403 `not_allowed` |
| 2 | As `l2@lms.test`: `POST /api/assessments/<id of AS3>/results/publish` from the browser tools | 403 `not_allowed`; nothing is published |
| 3 | As `l1@lms.test`: class `SE101-A` → "Results" → "Week 2 test" → "Publish results" | The dialog says "Students will see the marks of 2 results. This cannot be undone." After "Publish": both lines show "Published" with the time |
| 4 | As `s1@lms.test` and as `s2@lms.test`: "Notifications" (feature 011), or `docker compose exec db psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select count(*) from notifications n join notification_events e on e.id = n.event_id where e.event_type = 'result_published'"` | Each has one line "Results published: Week 2 test"; the count is 2 |
| 5 | As `admin@lms.test`: "Audit log" (feature 012), or `… -c "select action, new_data from audit_logs where action = 'result.publish'"` | One entry by Lecturer One for the assessment with `{ "results_published": 2 }` and no mark |
| 6 | As L1: "Publish results" again | "There was nothing new to publish."; no new notification, no new audit entry |
| 7 | `docker compose exec db psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "update results set published_at = null, published_by = null"` | Error naming `results_published_once` |

## C. My results (story 3)

| # | Step | Expected result |
|---|---|---|
| 1 | As `s1@lms.test`: "My results" | One line: `SE101-A`, "Week 2 test", attempt 1, "7 / 10", "Counts", the publication date |
| 2 | "Open" | Total 7 of 10; three numbered questions with their maximum marks 4, 3, 3; the notices "Your responses have not been released." and "The correct answers have not been released."; no question text, no answer, no mark per question |
| 3 | In the browser tools look at the answer of `GET /api/me/results/<id of AT1>` | `level` is `marks`; the items have only `assessmentItemId`, `position`, `maxMark` |
| 4 | Still as S1: `GET /api/me/results/<id of AT2>` (S2's attempt) and `GET /api/me/results/00000000-0000-7000-8000-000000000000` | Both 403 `not_allowed`, with the same body |
| 5 | As `admin@lms.test`: suspend Student One in the roster of `SE101-A` with reason "Quickstart". As S1: "My results" | The result is still listed and opens. Put Student One back to Active |
| 6 | As `l1@lms.test`: `GET /api/me/results` from the browser tools | 403 `not_allowed` |

## D. Export (story 4)

| # | Step | Expected result |
|---|---|---|
| 1 | As `l1@lms.test`: class `SE101-A` → "Results" → "Export to Excel" | A file `results-SE101-A-<date>.xlsx` is downloaded |
| 2 | Open it in Excel | No warning. Row 1: "Student code", "Full name", "E-mail", "Enrollment status", then one column per published assessment of the class, among them "Week 2 test (max 10)" and "Week 3 quiz (max 5)". Two data rows: `20260001`, Student One, `s1@lms.test`, active, 7 under "Week 2 test"; `20260002`, Student Two, `s2@lms.test`, active, 3. The cells of assessments nobody has taken are empty, not 0 |
| 3 | As `l2@lms.test`: no "Export to Excel" button; open `https://localhost/api/classes/<id of SE101-A>/results/export` | 403 `not_allowed` |

## E. Release responses and answers (story 5)

| # | Step | Expected result |
|---|---|---|
| 1 | As `l1@lms.test`: "Week 2 test" → "Release responses" → confirm | The page shows "Responses released" with the time |
| 2 | As `s1@lms.test`: "My results" → "Open" | Each question now shows its text, its options and S1's answer ("Incremental development", "False", "Scrum"), in the same order of questions and options as the lecturer saw in part A step 3, whatever order the attempt showed; still no correct answer and no mark per question; the notice "The correct answers have not been released." remains |
| 3 | As L1: "Release answers"; the dialog warns "No new attempt can be started afterwards." → confirm | "Answers released" with the time (AS3 closed two days ago and no attempt is in progress) |
| 4 | As S1: reload the result | Question 1: correct, 4 / 4; question 2: correct answer "True", 0 / 3; question 3: accepted answers listed, 3 / 3 |
| 5 | As L1: press "Release answers" again | Nothing changes; the first time stays |
| 6 | As `l2@lms.test`: `POST /api/assessments/<id of AS3>/release-answers` from the browser tools | 403 `not_allowed` |
| 7 | As `admin@lms.test`: "Audit log", or `psql … -c "select action from audit_logs where action like 'assessment.release%'"` | `assessment.release_responses` and `assessment.release_answers`, one each |
| 8 | Assessed assessment that is still open: as L1 create and publish an assessed weekly quiz in `SE101-A` that closes tomorrow (feature 006), then `POST /api/assessments/<its id>/release-answers` | 409 `ck_assessments_answers_after_close` "The correct answers of an assessed assessment can be released only after its closing time." |
| 9 | Practice quiz that is still open: as L1 `POST /api/assessments/<id of AS1>/release-answers` | 200: accepted for a practice quiz |

## F. Several attempts and a cancelled attempt (decisions of 14 Nov 2026)

The seed has no student with two attempts and no cancelled attempt, so this part makes them with the exam screens of feature 007 and the grading of feature 008. AS1 "Week 3 quiz" is a practice quiz with 3 attempts, open, maximum 5; a practice quiz stays open for attempts after part E step 9.

| # | Step | Expected result |
|---|---|---|
| 1 | As `s1@lms.test`: take "Week 3 quiz" twice (feature 007): submit the first attempt without answering, answer at least one question correctly in the second; wait up to a minute for the grading (feature 008 grades within 60 seconds) | Two submitted attempts |
| 2 | As `l1@lms.test`: class `SE101-A` → "Results" → "Week 3 quiz" | Two lines for Student One: attempt 1 "0 / 5" without "Counts"; attempt 2 with its marks (call them n) and "Counts". Figures: 1 student, average, highest and lowest all n |
| 3 | "Publish results"; as S1: "My results" | Both attempts of "Week 3 quiz" are listed; "Counts" stands on attempt 2 |
| 4 | As L1: "Export to Excel" and open the file | The cell of Student One under "Week 3 quiz (max 5)" holds n, the highest published score; the cell of Student Two is empty |
| 5 | Cancel attempt 2 of Student One: with feature 010, as L1 record a cancellation with the reason "Quickstart"; without it, `docker compose exec db psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "update attempts set status = 'cancelled' where id = '<id of attempt 2>'"` | Accepted |
| 6 | As L1: reload "Week 3 quiz" | Attempt 2 shows "Cancelled" and no marks; "Counts" has moved to attempt 1 ("0 / 5"); figures: 1 student, average, highest and lowest 0 |
| 7 | As L1: open attempt 2 | The notice "This attempt was cancelled. Its result does not count."; the responses and version 1 are still shown |
| 8 | As S1: "My results"; open attempt 2 | Attempt 2 is listed as "Cancelled" without marks; attempt 1 shows "0 / 5" and "Counts". The opened attempt 2 says "This attempt was cancelled." and shows no total, no history and no question |
| 9 | As L1: export again | The cell of Student One under "Week 3 quiz (max 5)" holds 0 (a number, not an empty cell) |
| 10 | `docker compose exec db psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select status, total_marks from results where attempt_id = '<id of attempt 2>'"` | Still `graded` with n: nothing rewrote the result |

## G. Reset

Reload the seed before the quickstarts of features 010 and 011: they start from unpublished results.

## H. A cancelled assessment (decided 5 Dec 2026, G4)

Nothing more of a cancelled assessment is published. Start from a freshly reloaded seed (part G): the results of "Week 2 test" are not published.

| # | Step | Expected result |
|---|---|---|
| 1 | As `l1@lms.test`: class `SE101-A` → tab "Assessments" (feature 006) → "Week 2 test" → "Cancel assessment", reason "Quickstart." | The assessment is shown as cancelled |
| 2 | As L1: "Results" | "Week 2 test" is still listed, as cancelled, with 2 submitted, 0 published, 2 not published and its figures. "Open": both lines with "7 / 10" and "3 / 10", "Not published"; the notice "This assessment was cancelled. Nothing more of it is published."; no "Publish results", "Release responses" or "Release answers". The attempts still open as in part A steps 3 and 4 |
| 3 | As L1: `POST /api/assessments/<id of AS3>/results/publish` from the browser tools | 409 `assessment_not_published` "Only the results of a published assessment can be published." `docker compose exec db psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select count(*) from results where published_at is not null"` answers 0; no notification and no audit entry `result.publish` |
| 4 | As `s1@lms.test`: "My results" | "No published results yet." |
| 5 | As L1: "Export to Excel" and open the file | No column "Week 2 test" |
| 6 | Reload the seed. As L1: publish the results of "Week 2 test" (part B step 3), then cancel it as in step 1 | Both lines "Published", then the assessment is cancelled |
| 7 | As S1: "My results" → "Open" | "Week 2 test" is still listed with "7 / 10" and opens as in part C step 2: a result published before the cancellation stays visible (AC-009-US3-10) |
| 8 | Reload the seed before the quickstarts of features 010 and 011 | |
