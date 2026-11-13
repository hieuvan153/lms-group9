# Implementation Plan: Exam taking

**Branch**: `007-exam-taking` | **Date**: 2026-11-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/007-exam-taking/spec.md`

## Summary

Fill the module `attempts` with the messages of Sequence 5: start or resume an attempt, save each answer with a confirmation, submit, and finalize overdue attempts every 30 seconds. The feature is the riskiest of the project because saves, the manual submission and the automatic submission run at the same time. The design therefore has one idea: **every state change is one SQL statement whose outcome the database decides**, guarded by the constraints and triggers that already exist (R7, R8 of `02_business_rules.sql`, `uq_attempts_one_active`, `uq_attempts_no`). The service adds no lock, no cache and no in-memory state; it chooses the statement, maps the rule that refuses, and never trusts a time or a revision that it computed itself. The client shows "Saved" only for an answer the server reports as stored, keeps a per-question queue with revision numbers, and takes the time left from the server's clock. Grading is not called from here: feature 008 picks up finalized attempts (D8).

## Technical Context

**Language/Version**: TypeScript on Node.js 24 LTS (as feature 001)

**Primary Dependencies**: from 001, 002, 005, 006. Nothing new in the API or the client (the 30-second timer is `setInterval`). k6 (already named in the constitution) for the load test, run from the command line.

**Storage**: PostgreSQL 18; tables written: `attempts`, `responses`, `audit_logs`, and through `NotificationsService`: `notification_events`, `notifications`; read: `assessments`, `assessment_items`, `question_versions`, `question_options`, `enrollments`, `classes`, `courses`, `teaching_assignments`, `assessment_exceptions`, `question_bank_grants` (through `BankPolicy`)

**Testing**: Jest unit tests beside the code (real database), Supertest API tests in `backend/test/attempts` (including tests that send requests at the same moment), Playwright journeys in `e2e/tests` (with network interception for lost, slow and reordered saves), k6 load test in `e2e/load`

**Target Platform**: as feature 001

**Project Type**: Web application (API + client)

**Performance Goals**: NFR1: with 30 students in one assessment, 95% of saves confirmed within 1 second; a save is two short statements. NFR3: an overdue attempt is finalized within 60 seconds.

**Constraints**: the server clock decides (deadline, save time, finalization time are set by triggers); default isolation READ COMMITTED, which the triggers are written for; no queue, cache, WebSocket or in-process lock (Constitution III); `attempts` may depend only on `assessments`, `notifications`, `auth`, `policy`, `prisma` (Architecture 3.3), so it does not call `results`; no answer key ever leaves the API in this feature

**Scale/Scope**: 6 endpoints, 1 timer job, 2 screens, 53 tasks

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Result |
|---|---|
| I. Requirements come first | Pass. Implements US-4.1 to US-4.4, F4.1 to F4.4, BR5 to BR7, BR23, NFR1 to NFR4, NFR8. One `[NEEDS CLARIFICATION]` (form of the BR23 record) with a default in one function (`afterFinalize`, D6). |
| II. The database guards data, the application guards access | Pass, and central here. Window, attempt limit, one active attempt, deadline, "no save after the deadline", "stale revision ignored", "finalized once" are decided by the statements and rules of D3 to D6. The service does not pre-check them; it maps the rule id. The service checks only what the database does not know: whose attempt it is, whether the caller may know the assessment exists, and the conflict of interest of BR17. |
| III. Simplicity first | Pass. Four SQL statements carry the feature. The job is a `setInterval` in one class. No new dependency. The client queue is one small module without a library. |
| IV. Think before coding | Pass. The races are listed with the mechanism that settles each (D7); assumptions in the spec; deviations from Sequence 5 in D1. |
| V. Surgical changes | Pass. Outside `attempts` only: `rule-messages.ts`, `env.ts` and `.env.example` (one setting), `factories.ts`, one menu entry in `AppLayout.tsx`. |
| VI. Goal-driven, test-first work | Pass. Every scenario maps to a test at the end of tasks.md; the races have tests that send the requests at the same moment; NFR1 has a load test. |

Re-check after design: one deviation from a design document is recorded (D8: grading is not called by `AttemptsService`); it follows the architecture, so Complexity Tracking stays empty.

## Project Structure

### Documentation (this feature)

```text
specs/007-exam-taking/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md, tasks.md
├── contracts/api.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
.env.example                               CHANGED: AUTO_SUBMIT_INTERVAL_MS
backend/
├── scripts/load-fixture.ts                NEW: class with 30 students and a 20-question quiz for the load test
├── src/
│   ├── config/env.ts                      CHANGED: AUTO_SUBMIT_INTERVAL_MS (default 30000; 0 = job off)
│   ├── prisma/rule-messages.ts            CHANGED: messages for the rule ids of this feature
│   └── attempts/
│       ├── attempts.module.ts             CHANGED: imports AuthModule, PolicyModule, NotificationsModule
│       ├── attempts.controller.ts         AttemptsController
│       ├── attempts.service.ts            AttemptsService
│       ├── attempt-statements.ts          the four SQL statements S1 to S4 as functions of a Prisma client or transaction
│       ├── attempt-views.ts               AttemptView, AttemptConfirmation, StudentAssessment (contracts/api.md); never a key field
│       ├── auto-submit.job.ts             AutoSubmitJob (the Scheduler of Sequence 5)
│       ├── dto/save-response.dto.ts, list-my-assessments.dto.ts
│       └── *.spec.ts
└── test/
    ├── helpers/factories.ts               CHANGED: makePublishedAssessment, makeAttempt, makeResponse
    └── attempts/
        ├── attempt-start.api-spec.ts, attempt-start-concurrency.api-spec.ts
        ├── response-save.api-spec.ts, response-save-concurrency.api-spec.ts
        ├── attempt-submit.api-spec.ts, auto-submit.api-spec.ts, finalize-concurrency.api-spec.ts
        ├── my-assessments.api-spec.ts, attempt-roles.api-spec.ts, attempt-durability.api-spec.ts
frontend/src/
├── app/AppLayout.tsx                      CHANGED: menu entry "Assessments" (Student view → /my-assessments)
└── features/attempts/
    ├── routes.tsx                         CHANGED: /my-assessments, /attempts/:attemptId
    ├── api.ts                             types and data hooks
    ├── MyAssessmentsPage.tsx              list with rules, "Start", "Resume"
    ├── AssessmentRulesDialog.tsx          rules and instructions before the start
    ├── AttemptPage.tsx                    AttemptPage of Sequence 5
    ├── QuestionView.tsx                   one question with its input, by type
    ├── autosave.ts                        SaveQueue: per-question revisions, states, retry (no React, no DOM)
    ├── useAutosave.ts                     binds SaveQueue to the page
    ├── useCountdown.ts                    time left from deadline and server time
    ├── SaveStatus.tsx                     "Saving" / "Saved" / "Not saved"
    ├── SubmitDialog.tsx, AttemptConfirmation.tsx
e2e/
├── load/exam-autosave.js                  k6: 30 virtual students
└── tests/attempt-start.spec.ts, exam-autosave.spec.ts, exam-submit.spec.ts, my-assessments.spec.ts
```

**Structure Decision**: inside the existing module `attempts` and the client folder `features/attempts`. The SQL statements live in one file so that they can be read, reviewed and tested as a unit; the service is the only caller.

## Design decisions

### D1. Design classes and the messages of Sequence 5

| Class | Operations of Sequence 5 | Added |
|---|---|---|
| `AttemptPage` | `start()`, `changeAnswer(item, answer)`, `submit()` | `load()`, `showConfirmation()` |
| `AttemptsController` | `startOrResume(assessmentId)`, `saveResponse(attemptId, itemId, answer, revision)`, `submit(attemptId)` | `get(attemptId)`, `listMyAssessments(query)`, `getMyAssessment(assessmentId)` |
| `AttemptsService` | `startOrResume(assessmentId, student)`, `saveResponse(attemptId, itemId, answer, revision)`, `submit(attemptId, student)`, `finalizeOverdueAttempts()` | `get(attemptId, student)`, `listMyAssessments(student, query)`, `getMyAssessment(assessmentId, student)`; private `findOwnAttempt`, `afterFinalize` |
| `Scheduler` | calls `finalizeOverdueAttempts()` every 30 s | implemented as `AutoSubmitJob` (`start()`, `stop()`, `tick()`) |
| `GradingService` | `grade(attemptId)`, called by `AttemptsService` | **not called from this module**: see D8 |

Deviations from Sequence 5, each for a stated reason:

1. **`checkEligibility()` is not a method.** Enrollment, class state, window, attempt limit and "answers released" are decided by the trigger `attempts_guard` when the row is inserted; the service maps the rule id to the message (Constitution II). The service itself checks only visibility (may the caller know the assessment) and BR17.
2. **A refused start answers 409 with the rule id**, not 403 with a reason: 403 is "not allowed" without revealing existence; a student who may see the assessment gets the business reason as 409 (`specs/README.md`).
3. **`saveResponse` also takes the student** (ownership check) and returns the stored state, not only "saved".
4. **`AttemptsService` does not call `GradingService`** (D8).
5. **`get(attemptId)` is added**: a reload must reopen the attempt by its id. Calling "start or resume" again after a reload could start a new attempt if the previous one was finalized in the meantime.

### D2. Who may call what

- All endpoints: `@Roles('STUDENT')`. Lecturers and Admins have no endpoint here (403 by the role guard).
- **Own attempt** (`findOwnAttempt(attemptId, student)`): one read `attempts ⨝ enrollments` with `enrollments.student_id = student.id`; not found → `notAllowed()`. The status of the enrollment is deliberately not checked: a running attempt stays usable when the enrollment stops being active (BR23).
- **Assessment visible to the student**: the assessment exists, its state is `published` or `cancelled` (a cancelled one was visible before), and the student has an `enrollments` row in its class (any status); otherwise `notAllowed()`, the same for a draft, a foreign class and a made-up id.

### D3. Start or resume (`AttemptsService.startOrResume(assessmentId, student)`)

1. Assessment visible to the student (D2), else `notAllowed()`.
2. An attempt of this enrollment and assessment with `status = 'in_progress'` exists → return its AttemptView with `resumed: true` (HTTP 200). No other check: resuming must always work (BR7, BR23). An attempt that is in progress but past its deadline is returned as it is; the client sees no time left and submits it (D9), or the job finalizes it.
3. `BankPolicy.hasGrantInCourse(student.id, courseId)` → 409 `attempt_conflict_of_interest` (BR17).
4. Statement **S1**, as a single statement outside any transaction:

```sql
-- S1: start an attempt. The trigger attempts_guard sets started_at and deadline_at and refuses.
INSERT INTO attempts (enrollment_id, assessment_id, attempt_no)
SELECT $1::uuid, $2::uuid, coalesce(max(attempt_no), 0) + 1
  FROM attempts
 WHERE enrollment_id = $1 AND assessment_id = $2
RETURNING id, attempt_no, status, started_at, deadline_at;
```

5. Outcome:
   - a row → AttemptView with `resumed: false` (HTTP 201);
   - `ruleIdOf(error)` is `uq_attempts_one_active` or `uq_attempts_no` → a parallel request of the same student created the attempt: read the attempt in progress and return it with `resumed: true`; if none is in progress any more → 409 `attempt_start_conflict` ("Please try again.");
   - any other rule (`attempts_window`, `attempts_limit`, `attempts_active_enrollment`, `attempts_class_active`, `attempts_published_assessment`, `attempts_answers_released`) → the error filter of feature 001 answers 409 with the rule id and the message of `rule-messages.ts`.

The values of `started_at` and `deadline_at` are read from `RETURNING`; the service never computes them.

### D4. Save an answer (`AttemptsService.saveResponse(attemptId, itemId, dto, student)`)

1. `findOwnAttempt` (also returns `deadline_at` and the statement time), else `notAllowed()`.
2. Statement **S2**, as a single statement outside any transaction (`$queryRaw`):

```sql
-- S2: save one answer. The trigger responses_guard locks the attempt row FOR SHARE, refuses when the
-- attempt is not in progress or the server time is after the deadline, checks item and option, and
-- sets saved_at. A revision that is not higher than the stored one changes nothing and returns no row.
INSERT INTO responses (attempt_id, assessment_item_id, selected_option_id, text_answer, revision)
VALUES ($1, $2, $3, $4, $5)
ON CONFLICT (attempt_id, assessment_item_id) DO UPDATE
   SET selected_option_id = EXCLUDED.selected_option_id,
       text_answer        = EXCLUDED.text_answer,
       revision           = EXCLUDED.revision
 WHERE responses.revision < EXCLUDED.revision
RETURNING selected_option_id, text_answer, revision, saved_at;
```

3. Outcome:
   - one row → the answer is stored: `applied: true` with the returned revision and `saved_at`;
   - no row → the stored revision is equal or higher (a repeated or an old request): read the stored row and answer `applied: false` with **the stored** answer, revision and `saved_at`. This is HTTP 200, not an error;
   - `responses_attempt_open` → 409: the attempt is finalized or its deadline has passed. Nothing was stored;
   - `responses_item_in_assessment`, `responses_option_in_version`, `responses_text_for_fill_blank` → 409 (a defect of the client or a manipulated request).
4. The answer also carries `deadlineAt` and `serverNow`, so the timer follows a changed deadline (time extension, feature 010) at the next save.

DTO (`save-response.dto.ts`): `revision` integer 1 to 2,147,483,647; `selectedOptionId` UUID or null; `textAnswer` string of at most 1,000 characters or null; not both set (400). Both null = unanswered. The text is stored as typed; matching rules are applied by grading (feature 008).

Prisma's `upsert` is not used: for an old request it cannot tell "ignored" from "failed" (Database Design, notes on Prisma).

### D5. Submit (`AttemptsService.submit(attemptId, student)`)

`findOwnAttempt`, then one `prisma.transaction`:

```sql
-- S3: finalize one attempt, once. The trigger sets finalized_at. After the deadline the state is
-- auto_submitted (the trigger accepts that state only at or after the deadline, and the same
-- statement timestamp is used on both sides).
UPDATE attempts
   SET status = CASE WHEN statement_timestamp() >= deadline_at
                     THEN 'auto_submitted' ELSE 'submitted' END::attempt_status
 WHERE id = $1 AND status = 'in_progress'
RETURNING id, enrollment_id, assessment_id, attempt_no, status, finalized_at;
```

- One row → this request finalized the attempt: call `afterFinalize(tx, [row], student.id)` (D6) in the same transaction.
- No row → the attempt was finalized before (by an earlier submission, the job, or a cancellation): nothing is written.
- In both cases the answer is the AttemptConfirmation read from the current row, so a repeated submission returns the same confirmation (FR-025).

### D6. Automatic submission (`AttemptsService.finalizeOverdueAttempts()` and `AutoSubmitJob`)

```sql
-- S4: finalize every overdue attempt. SKIP LOCKED: an attempt that a save or a submission holds at this
-- instant is left for the next run; several API processes can run this at once.
WITH due AS (
    SELECT id FROM attempts
     WHERE status = 'in_progress' AND deadline_at < statement_timestamp()
     ORDER BY deadline_at
     FOR UPDATE SKIP LOCKED
     LIMIT 200)
UPDATE attempts t SET status = 'auto_submitted'
  FROM due WHERE t.id = due.id
RETURNING t.id, t.enrollment_id, t.assessment_id, t.attempt_no, t.status, t.finalized_at;
```

- `finalizeOverdueAttempts()`: repeat { one `prisma.transaction`: S4, then `afterFinalize(tx, rows, null)` } until S4 returns fewer than 200 rows; return the number finalized. The query uses the index `ix_attempts_due`.
- `afterFinalize(tx, rows, actorId)`, for each finalized attempt (`actorId` = the student for a submission through the endpoint, null for the job):
  1. `NotificationsService.notify(tx, { eventType: 'submission_confirmed', entityType: 'attempt', entityId: attempt.id, payload: { title, classId, assessmentId, submittedAt: finalized_at, automatic: status === 'auto_submitted' }, actorId }, [studentUserId])` (FR-029). The payload is the one feature 011 displays (its plan, D4), so feature 011 adds only its test. It runs only in the transaction that finalized the attempt, so there is exactly one notification per attempt.
  2. BR23 (FR-011): when the enrollment of the attempt has a status other than `active`: one `audit_logs` row (`actor_id` NULL, `action` `attempt.finalized_enrollment_inactive`, `entity_type` `attempt`, `entity_id`, `new_data` `{ enrollment_id, enrollment_status, assessment_id, attempt_status }`) and one notification to the current responsible lecturer of the class (`eventType` `assessment_change`, `entityType` `attempt`, `payload` `{ change: 'enrollment_changed_during_attempt', title, classId, assessmentId, studentId, attemptNo, enrollmentStatus }`; feature 011 needs a text for this `change` value, until then it shows the title); no responsible lecturer → the audit row only. **This is the one place to change when the clarification of the spec is answered.**
- `AutoSubmitJob` (`auto-submit.job.ts`): on module start, when `AUTO_SUBMIT_INTERVAL_MS` > 0, run `tick()` once and then every `AUTO_SUBMIT_INTERVAL_MS` (default 30,000); `tick()` returns at once when the previous tick is still running, calls `finalizeOverdueAttempts()`, logs the count when it is not zero, and catches and logs every error (the next tick tries again); on module stop the timer is cleared. API tests set the interval to 0 and call the service directly.
- Why this meets NFR3 (60 seconds): a deadline falls at most 30 seconds before the next tick; an attempt skipped because it was locked at that instant is taken by the following tick, 30 seconds later. After a restart the first tick runs at start (FR-031).
- What does **not** depend on the job: refusing saves after the deadline. `responses_guard` compares the server time with `deadline_at` on every save, whatever the state of the attempt. A late or stopped job delays only the label and the grading, never lets an answer in.

### D7. Concurrency: every race and what settles it

Isolation level is the default READ COMMITTED everywhere; the triggers lock the parent row they read, so a statement that waited sees the committed result of the other one. S1 and S2 run as single statements (their locks live for one statement); S3 and S4 run in a short transaction with the notification inserts. Nothing in the API process serializes requests.

| Race | Mechanism in the database | Result |
|---|---|---|
| Two start requests of one student at once | `uq_attempts_one_active` (one row with `status = 'in_progress'` per enrollment and assessment) and `uq_attempts_no` (attempt number unique) | One insert succeeds; the other fails with a unique violation and the service returns the attempt that exists (D3 step 5). Never two attempts, never an attempt beyond the limit |
| Start while the enrollment is suspended, the class is closed, or answers are released | `attempts_guard` locks the enrollment, class and assessment rows `FOR SHARE` before it reads their state | The start either commits before the other change or is refused after it; it cannot slip in between |
| Two saves of one answer arriving in the wrong order | The row lock on the `responses` row, the condition `responses.revision < EXCLUDED.revision` of S2, and the trigger returning no row for a revision that is not higher | The save with the highest revision is the stored one, whatever the order of arrival; the other returns no row |
| The same save sent twice | Same as above (equal revision) | Stored once; the second answer is `applied: false` with the same revision and answer |
| A save and a submission (manual or automatic) at once | `responses_guard` takes `FOR SHARE` on the attempt row; S3 and S4 need the row lock for their update; the two conflict, so one waits for the other | Save first: it commits, then the attempt is finalized with that answer. Finalization first: the save waits, then reads the new state and is refused with `responses_attempt_open`. Never a stored answer after finalization, never a confirmed answer missing from the finalized attempt |
| A save after the deadline, before the job has run | `responses_guard`: `statement_timestamp() > deadline_at` | Refused; the state of the attempt does not matter |
| Two submissions at once; a submission and the job; two job runs | `WHERE status = 'in_progress'` in S3 and S4 with the row lock: the second statement waits, re-checks, and finds no row; S4 skips locked rows | One statement finalizes; `finalized_at` is set once by the trigger (`attempts_finalized_once` guards it); the others change nothing |
| Job tick while the previous tick still runs; several API processes | the `running` flag inside one process; `FOR UPDATE SKIP LOCKED` across processes | No attempt is taken twice |
| A time extension (feature 010) during a save | the extension updates the attempt row and waits for the `FOR SHARE` lock of a running save, or the save waits for it | The save is judged against the old or the new deadline, consistently |
| Finalization and grading (feature 008) | `results_attempt_finalized` accepts a result only for a finalized attempt; after finalization no save is stored | Grading always reads the final answers |

What is deliberately **not** done: no advisory locks, no `SELECT … FOR UPDATE` in the service, no SERIALIZABLE transactions, no retry loops on the server, no in-memory map of running attempts. Each would add a second source of truth next to the rules above.

### D8. Grading is triggered by feature 008, not called from here

Sequence 5 draws `AttemptsService → GradingService.grade(attemptId)`. Architecture 3.3 puts grading in `results` and allows `results` → `attempts`, not the reverse (rule 5: a module never imports the module above it). This plan follows the architecture: `attempts` finalizes and stops. Feature 008 grades every finalized attempt that has no result, from its own timer (its plan, D4). Two further reasons: a failure of grading must never make a submission fail, and an attempt finalized just before a crash must still be graded after the restart; a sweep over "finalized without result" gives both. The diagram should be updated (Open questions).

### D9. Client: exam screen

**Loading.** `AttemptPage` at `/attempts/:attemptId` loads `GET /api/attempts/:attemptId` once. `status = 'in_progress'` → the questions with the saved answers; any other status → `AttemptConfirmation`. 403 → "Not allowed". The start (`POST /api/assessments/:id/attempts`) happens on `MyAssessmentsPage` and then navigates to the attempt page, so a reload never starts anything.

**Time left** (`useCountdown`). At every answer from the server that carries `serverNow` and `deadlineAt`, the hook remembers `serverNow` together with the local monotonic time (`performance.now()`) of its arrival. Time left = `deadlineAt − (serverNow + monotonic time elapsed since that arrival)`. The device's wall clock is never used, so changing it has no effect. Shown as `mm:ss` (or `h:mm:ss`) in a header that stays visible while scrolling. At zero: inputs are disabled, the text "Time is up. Your saved answers are being submitted." is shown, and the page calls the submit endpoint (the server records `auto_submitted`, D5); on failure it retries every 5 seconds and the job finalizes anyway.

**Saving** (`autosave.ts`, class `SaveQueue`, no React and no DOM so that it can be tested alone). Per question it keeps `{ value, revision, status, inFlight, dirty }`, with `revision` starting at the stored revision from the server (0 when there is no answer).

- `change(itemId, value)`: store the value; `revision = revision + 1`; status `saving`; if a request for this question is in flight, set `dirty`, else send.
- Send: `PUT /api/attempts/:attemptId/responses/:itemId` with the value and the revision; time-out 10 seconds.
- Answer 200 for the revision that was sent:
  - a newer change is waiting (`dirty`) → send the newest value with the newest revision; status stays `saving`;
  - `applied: true`, or `applied: false` with the same revision and the same answer (the earlier request had arrived) → status `saved`, with `savedAt`;
  - `applied: false` and the server holds a different answer with an equal or higher revision (another tab or device wrote) → set `revision` to the server's revision + 1 and send again: the change the student just made here wins.
- No answer (network error, time-out), 5xx or 429 → status `not_saved`; retry the same value with the same revision after 1, 2, 4, 8 seconds and then every 15 seconds, and at once when the browser reports `online`. A retry is safe: an equal revision is stored once.
- 409 `responses_attempt_open` → status `not_saved`, stop all retries, reload the attempt (it shows the confirmation or "Time is up").
- Any other 4xx → status `not_saved`, no retry, the server's message is shown.
- Choice questions save on every change; the text field of a fill-in-the-blank question saves 800 ms after the last key and when the field loses focus; the field refuses more than 1,000 characters.

**Status shown** (`SaveStatus`): in the header, one state for the whole attempt: "Not saved" if any question is `not_saved` (with "Retrying…" or the reason), else "Saving…" if any is `saving`, else "Saved" with the time of the last confirmed save. Each question also shows its own small state. "Saved" is derived only from the answers of the server described above; the page never sets it itself.

**Leaving and returning.** `beforeunload` asks for confirmation while any question is `saving` or `not_saved`. When the window gets the focus again, the attempt is fetched again: `deadlineAt` and `status` are taken over, and for every question that is `saved` locally and has a higher revision on the server (changed in another tab) the server's answer replaces the local one.

**Submitting** (`SubmitDialog`): shows the number of unanswered questions and, if any, the questions that are not saved ("These answers are not saved and will not count unless saving succeeds."); on "Submit" it waits up to 5 seconds for requests in flight, then calls the submit endpoint and shows `AttemptConfirmation` (state, time, answered n of m). The button is disabled while the request runs; a repeated call is harmless.

**List** (`MyAssessmentsPage` at `/my-assessments`): table of StudentAssessment with the state label (Upcoming, Open, Closed), "Start" (through `AssessmentRulesDialog`: instructions, duration, attempts left, score rule, the sentence "The time starts when you press Start and does not stop.") and "Resume"; refusals of the start show the message of the rule id; empty state "No assessment is available yet."

Client unit tests are not planned in the project (feature 001, open question 5); `SaveQueue` is exercised by Playwright with intercepted requests (delayed, dropped, answered out of order).

## Database rules and API errors

Raised by the database, mapped by feature 001 to 409 with `error.code` = rule id; this feature adds the messages to `rule-messages.ts`:

| Rule id | Raised by | Message |
|---|---|---|
| `attempts_window` | start | "This assessment is not open now." |
| `attempts_limit` | start | "You have no attempts left for this assessment." |
| `attempts_active_enrollment` | start | "Your enrollment in this class is not active, so you cannot start a new attempt." |
| `attempts_class_active` | start | "This class is not active." |
| `attempts_published_assessment` | start (cancelled assessment) | "This assessment is no longer available." |
| `attempts_answers_released` | start | "The answers of this assessment have been released; it can no longer be taken." |
| `responses_attempt_open` | save | "Not saved: the attempt is closed or its time is over." |
| `responses_item_in_assessment` | save | "This question does not belong to the attempt." |
| `responses_option_in_version` | save | "This option does not belong to the question." |
| `responses_text_for_fill_blank` | save | "Only a fill-in-the-blank question takes a text answer." |

Handled inside the service and never returned: `uq_attempts_one_active`, `uq_attempts_no` (D3 step 5).

Must never surface (a defect if they do): `attempts_same_class`, `attempts_initial_status`, `attempts_identity_immutable`, `attempts_deadline_locked`, `attempts_finalized_once`, `attempts_status_transition` (S3 and S4 change only attempts in progress, and S3 chooses the state by the same clock as the trigger), `attempts_no_delete`, `ck_attempts_deadline`, `ck_attempts_finalized`, `responses_identity_immutable`, `responses_no_delete`, `ck_responses_single_form`, `ck_responses_revision` (the DTO checks both first).

Errors raised by the application:

| Status | Code | When |
|---|---|---|
| 403 | `not_allowed` | not a student; not the student of the attempt; assessment not visible to the student (unpublished, foreign class, unknown) |
| 400 | `validation_failed` | DTO rule of the save |
| 409 | `attempt_conflict_of_interest` | the caller holds a permission on a question bank of the course (BR17) |
| 409 | `attempt_start_conflict` | a parallel start was finalized in the same instant; the client asks the student to try again |

## Test approach

| Level | What | Where |
|---|---|---|
| Unit (real database) | the four statements: S1 numbering and server-set times; S2 new, higher, equal and lower revision, unanswered; S3 once, state by deadline; S4 only overdue, skip locked. `attempt-views.ts`: no key field in any view. `AttemptsService` operations; `afterFinalize` (one notification, BR23 record); `AutoSubmitJob.tick` (not re-entrant, survives an error) | `backend/src/attempts/*.spec.ts` |
| API | every endpoint: allowed and refused per role; each rule id; visibility (draft, foreign, unknown answer the same). **At the same moment** (`Promise.all` on separate connections, repeated 20 times): two starts; saves in reversed order; save against submit; two submits against the job. Deadline cases with an assessment that closes 3 seconds after the start. Durability: a second application instance reads what the first confirmed | `backend/test/attempts/*.api-spec.ts` |
| System | start, answer, "Saved", reload, answers restored; connection cut → "Not saved" → restored → "Saved"; delayed and reordered saves; two tabs; submit and confirmation; expiry with the page open and with the page closed | `e2e/tests/*.spec.ts` |
| Load | 30 virtual students: start, save every 5 to 10 seconds for 5 minutes, submit; 95th percentile of the save below 1 second; no failed save | `e2e/load/exam-autosave.js` (k6), run by hand before the sprint review |
| Manual | restart of the API during an attempt (NFR2); time left and status visible in three browsers (NFR8); auto-submission within 60 seconds with the real 30-second job (NFR3) | quickstart.md |

Tests build their own class, students, published assessment and attempts with the factories and never use attempts of the seed. Time-dependent cases never mock the database clock (the triggers use it): they use short real windows of a few seconds.

## Complexity Tracking

No violation of the constitution; nothing to justify.

## Open questions

1. **Form of the BR23 record** (spec clarification): implemented in `afterFinalize` as an audit row plus a notification to the responsible lecturer at finalization. If the record must be written at the moment of the enrollment change, that belongs to the status change of feature 003 (module `classes`, which may read `attempts` through `prisma`), and this part of `afterFinalize` is removed.
2. **Sequence 5 and the architecture disagree** on who calls grading (D8). The plan follows the architecture. Sequence 5 should show the `Scheduler` (or a `GradingJob`) calling `GradingService`, not `AttemptsService`.
3. **Client unit tests**: `autosave.ts` is the most delicate client code and is written without React so that it can be unit-tested; the project has no client test runner (feature 001, open question 5). If one is added, `autosave.spec.ts` is the first test to write.
4. **Session loss during an attempt**: feature 002 navigates to the sign-in page on a 401; answers that were "Not saved" at that moment are lost (saved ones are not). Accepted for the MVP.
5. **Lecturer view of running attempts**: none in Sprint 2 (no story). The BR23 notification is readable only when feature 011 exists.
6. **Names for the diagrams**: `AutoSubmitJob` implements the `Scheduler` lifeline; `AttemptsController.get`, `listMyAssessments`, `getMyAssessment` are new; `checkEligibility()` is replaced by the database rule ids; a refused start is 409 with the rule id; a save answers 200 with `applied` true or false and 409 only when the attempt is closed.
