# Implementation Plan: Exam taking

**Branch**: `007-exam-taking` | **Date**: 2026-11-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/007-exam-taking/spec.md`

**Status**: Approved by the Product Owner and the Tech Lead on 24 Nov 2026, together with the specification. A later change of this plan is made by pull request and named in a dated section at its end.

## Summary

Fill the module `attempts` with the messages of Sequence 5: start or resume an attempt, save each answer with a confirmation, submit, and finalize overdue attempts every 30 seconds. The feature is the riskiest of the project because saves, the manual submission and the automatic submission run at the same time. The design therefore has one idea: **every state change is one SQL statement whose outcome the database decides**, guarded by the constraints and triggers that already exist (R7, R8 of `02_business_rules.sql`, `uq_attempts_one_active`, `uq_attempts_no`). The service adds no lock, no cache and no in-memory state; it chooses the statement, maps the rule that refuses, and never trusts a time or a revision that it computed itself. The client shows "Saved" only for an answer the server reports as stored, keeps a per-question queue with revision numbers, and takes the time left from the server's clock. Grading is not called from here: feature 008 picks up finalized attempts (D8).

The answers of 14 Nov 2026 add three things, each kept as small as the decision allows. The questions and options of an attempt are shown in a shuffled order that is computed in the API from the attempt id and stored nowhere (D10). Cancelling an assessment cancels its attempts in progress: one more statement (S5), run for one attempt when its student next contacts the API and for all of them by the existing 30-second job, plus one application check on the save (D11). Multiple-answers questions are answered by saving a set of options; that part waits for the schema change request SCR-1 of `specs/005-question-bank/plan.md` (D12). The attempt limits of C7 need no change here (D13).

## Technical Context

**Language/Version**: TypeScript on Node.js 24 LTS (as feature 001)

**Primary Dependencies**: from 001, 002, 005, 006. Nothing new in the API or the client (the 30-second timer is `setInterval`; the shuffled order uses `createHash` of Node's built-in `node:crypto`). k6 (already named in the constitution) for the load test, run from the command line.

**Storage**: PostgreSQL 18; tables written: `attempts`, `responses`, `audit_logs`, and through `NotificationsService`: `notification_events`, `notifications`; after SCR-1 also `response_options` (D12); read: `assessments`, `assessment_items`, `question_versions`, `question_options`, `enrollments`, `classes`, `courses`, `teaching_assignments`, `assessment_exceptions`, `question_bank_grants` (through `BankPolicy`)

**Testing**: Jest unit tests beside the code (real database), Supertest API tests in `backend/test/attempts` (including tests that send requests at the same moment), Vitest with React Testing Library for the client logic (`*.test.ts` / `*.test.tsx` beside the code in `frontend/src/features/attempts/`; installed by feature 001), Playwright journeys in `e2e/tests` (with network interception for lost, slow and reordered saves), k6 load test in `e2e/load`

**Target Platform**: as feature 001

**Project Type**: Web application (API + client)

**Performance Goals**: NFR1: with 30 students in one assessment, 95% of saves confirmed within 1 second; a save is two short statements. NFR3: an overdue attempt is finalized within 60 seconds.

**Constraints**: the server clock decides (deadline, save time, finalization time are set by triggers); default isolation READ COMMITTED, which the triggers are written for; no queue, cache, WebSocket or in-process lock (Constitution III); `attempts` may depend only on `assessments`, `notifications`, `auth`, `policy`, `prisma` (Architecture 3.3), so it does not call `results`; no answer key ever leaves the API in this feature

**Scale/Scope**: 6 endpoints, 1 timer job, 2 screens, 70 tasks (5 of them waited for SCR-1, merged on 28 Nov 2026)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Result |
|---|---|
| I. Requirements come first | Pass. Implements US-4.1 to US-4.4, F4.1 to F4.4, BR5 to BR7, BR23, NFR1 to NFR4, NFR8, and the answers of 14 Nov 2026 (C3, C6, C7, C9, C15 to C19). No `[NEEDS CLARIFICATION]` remains; the details the answers left open were confirmed on 22 Nov 2026 (F8). |
| II. The database guards data, the application guards access | Pass, and central here. Window, attempt limit, one active attempt, deadline, "no save after the deadline", "stale revision ignored", "finalized once" are decided by the statements and rules of D3 to D6. The service does not pre-check them; it maps the rule id. The service checks only what the database does not know: whose attempt it is, whether the caller may know the assessment exists, the conflict of interest of BR17 and, since 14 Nov 2026, that the assessment of a running attempt was cancelled (no database rule ties a running attempt to the state of its assessment, D11). No table, column or rule is assumed that the scripts do not have; the one answer the schema cannot hold (multiple answers) is behind SCR-1. |
| III. Simplicity first | Pass. Five SQL statements carry the feature. The job is a `setInterval` in one class. No new dependency. The client queue is one small module without a library. The shuffled order is one pure function and no stored data. |
| IV. Think before coding | Pass. The races are listed with the mechanism that settles each (D7); assumptions in the spec; deviations from Sequence 5 in D1. |
| V. Surgical changes | Pass. Outside `attempts` only: `rule-messages.ts`, `env.ts`, `.env.example` and `docker-compose.yml` (one setting), `factories.ts`, one `NavLink` in `AppLayout.tsx` and the route list of `router.tsx`. |
| VI. Goal-driven, test-first work | Pass. Every scenario maps to a test at the end of tasks.md; the races have tests that send the requests at the same moment; NFR1 has a load test. |

Re-check after design: one deviation from a design document is recorded (D8: grading is not called by `AttemptsService`); it follows the architecture and is no violation. "Complexity Tracking" holds the data rules that the application keeps alone (since 22 Nov 2026).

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
│       ├── attempt-statements.ts          the SQL statements S1 to S5 as functions of a Prisma client or transaction (S6 after SCR-1)
│       ├── attempt-order.ts               orderKey, orderItems, orderOptions: the shuffled order of an attempt (D10); pure, no database
│       ├── attempt-views.ts               AttemptView, AttemptConfirmation, StudentAssessment (contracts/api.md); never a key field, never a position
│       ├── auto-submit.job.ts             AutoSubmitJob (the Scheduler of Sequence 5)
│       ├── dto/save-response.dto.ts, list-my-assessments.dto.ts
│       └── *.spec.ts
└── test/
    ├── helpers/factories.ts               CHANGED: createPublishedAssessment, createAttempt, createResponse
    └── attempts/
        ├── attempt-start.api-spec.ts, attempt-start-concurrency.api-spec.ts, attempt-order.api-spec.ts
        ├── response-save.api-spec.ts, response-save-concurrency.api-spec.ts
        ├── attempt-submit.api-spec.ts, auto-submit.api-spec.ts, finalize-concurrency.api-spec.ts
        ├── assessment-cancelled.api-spec.ts
        ├── my-assessments.api-spec.ts, attempt-roles.api-spec.ts, attempt-durability.api-spec.ts
        └── response-save-multiple.api-spec.ts          (after SCR-1)
frontend/src/
├── app/AppLayout.tsx                      CHANGED: NavLink "Assessments" in the block of lecturers and students, shown in the Student view only (→ /my-assessments); breadcrumb texts
├── app/router.tsx                         CHANGED: adds the routes exported by features/attempts/routes.tsx
└── features/attempts/
    ├── routes.tsx                         NEW (this feature creates the folder): /my-assessments, /attempts/:attemptId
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
    └── useCountdown.test.ts, AttemptPage.test.tsx, autosave.test.ts, SaveStatus.test.tsx,
        SubmitDialog.test.tsx, AttemptConfirmation.test.tsx, MyAssessmentsPage.test.tsx   client unit tests (Vitest)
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
| `AttemptsService` | `startOrResume(assessmentId, student)`, `saveResponse(attemptId, itemId, answer, revision)`, `submit(attemptId, student)`, `finalizeOverdueAttempts()` | `get(attemptId, student)`, `listMyAssessments(student, query)`, `getMyAssessment(assessmentId, student)`, `cancelAttemptsOfCancelledAssessments()` (D11); private `findOwnAttempt`, `afterFinalize` |
| `Scheduler` | calls `finalizeOverdueAttempts()` every 30 s | implemented as `AutoSubmitJob` (`start()`, `stop()`, `tick()`); each tick first calls `cancelAttemptsOfCancelledAssessments()` (D11) |
| `GradingService` | `grade(attemptId)`, called by `AttemptsService` | **not called from this module**: see D8 |

Deviations from Sequence 5, each for a stated reason:

1. **`checkEligibility()` is not a method.** Enrollment, class state, window, attempt limit and "answers released" are decided by the trigger `attempts_guard` when the row is inserted; the service maps the rule id to the message (Constitution II). The service itself checks only visibility (may the caller know the assessment) and BR17.
2. **A refused start answers 409 with the rule id**, not 403 with a reason: 403 is "not allowed" without revealing existence; a student who may see the assessment gets the business reason as 409 (`specs/README.md`).
3. **`saveResponse` also takes the student** (ownership check) and returns the stored state, not only "saved".
4. **`AttemptsService` does not call `GradingService`** (D8).
5. **`get(attemptId)` is added**: a reload must reopen the attempt by its id. Calling "start or resume" again after a reload could start a new attempt if the previous one was finalized in the meantime.

### D2. Who may call what

- All endpoints: `@Roles('STUDENT')`. Lecturers and Admins have no endpoint here (403 by the role guard).
- **Own attempt** (`findOwnAttempt(attemptId, student)`): one read `attempts ⨝ enrollments ⨝ assessments` with `enrollments.student_id = student.id`; not found → `notAllowed()`. The status of the enrollment is deliberately not checked: a running attempt stays usable when the enrollment stops being active (BR23). The read also returns `assessments.status`; what follows from the value `cancelled` is in D11.
- **Assessment visible to the student**: the assessment exists, it was published (`published_at IS NOT NULL`: its state is `published`, or `cancelled` after a publication), and the student has an `enrollments` row in its class (any status); otherwise `notAllowed()`, the same for a draft, a foreign class and a made-up id. A draft or an approved exam that was cancelled without ever being published (the database allows `draft` → `cancelled` and `approved` → `cancelled`) was never visible to students (AC-006-US6-02), so it is refused like a draft; the state `cancelled` alone is not enough (corrected 22 Nov 2026).

### D3. Start or resume (`AttemptsService.startOrResume(assessmentId, student)`)

1. Assessment visible to the student (D2), else `notAllowed()`.
2. The assessment is `published` and an attempt of this enrollment and assessment with `status = 'in_progress'` exists → return its AttemptView with `resumed: true` (HTTP 200). No other check: resuming must always work (BR7, BR23). An attempt that is in progress but past its deadline is returned as it is; the client sees no time left and submits it (D9), or the job finalizes it. When the assessment is `cancelled`, this step is skipped whether or not an attempt is in progress: the flow continues, and S1 is refused by rule `attempts_published_assessment` (the trigger runs before the unique index is checked). The attempt left in progress is cancelled by D11.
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
   - `ruleIdOf(error)` is `attempts_limit` → read the attempt in progress once more: one exists → return it with `resumed: true`; none → 409 `attempts_limit`. This is the case of two starts where the first one commits between step 2 and S1 of the second: the second then counts the new attempt, computes the next number and, when the limit is 1 (every assessed assessment), is refused by the trigger before any unique index is reached (added 22 Nov 2026; AC-007-US1-07);
   - any other rule (`attempts_window`, `attempts_active_enrollment`, `attempts_class_active`, `attempts_published_assessment`, `attempts_answers_released`) → the error filter of feature 001 answers 409 with the rule id and the message of `rule-messages.ts`.

The service never computes `started_at` and `deadline_at`. S1 returns the id of the new row; the AttemptView is built from a read of that row after S1, not from `RETURNING`: a time extension granted before the start (feature 010) is applied by the trigger `attempts_apply_extensions` after the insert, so the row in `RETURNING` can still carry the deadline without the extension (corrected 22 Nov 2026).

### D4. Save an answer (`AttemptsService.saveResponse(attemptId, itemId, dto, student)`)

1. `findOwnAttempt` (also returns `deadline_at`, the statement time and the status of the assessment), else `notAllowed()`. The assessment is `cancelled` → 409 `attempt_assessment_cancelled`, nothing stored (D11).
2. Statement **S2**, as a single statement outside any transaction (`$queryRaw`; with S6 in one transaction for multiple answers):

```sql
-- S2: save one answer. The trigger responses_guard locks the attempt row FOR SHARE, refuses when the
-- attempt is not in progress or the server time is after the deadline, checks item and option, and
-- sets saved_at. A revision that is not higher than the stored one changes nothing and returns no row.
WITH locked_attempt AS MATERIALIZED (
    SELECT id, assessment_id, status FROM attempts WHERE id = $1 FOR SHARE),
locked_assessment AS MATERIALIZED (
    SELECT a.status AS assessment_status, t.status AS attempt_status
      FROM assessments a JOIN locked_attempt t ON t.assessment_id = a.id FOR SHARE OF a)
INSERT INTO responses (attempt_id, assessment_item_id, selected_option_id, text_answer, revision)
SELECT $1, $2, $3, $4, $5 FROM locked_assessment
 WHERE assessment_status <> 'cancelled' OR attempt_status <> 'in_progress'
ON CONFLICT (attempt_id, assessment_item_id) DO UPDATE
   SET selected_option_id = EXCLUDED.selected_option_id,
       text_answer        = EXCLUDED.text_answer,
       revision           = EXCLUDED.revision
 WHERE responses.revision < EXCLUDED.revision
RETURNING selected_option_id, text_answer, revision, saved_at;
```

3. Outcome:
   - one row → the answer is stored: `applied: true` with the returned revision and `saved_at`;
   - no row → check cancellation again: when the assessment was cancelled during the request, cancel the running attempt and answer 409 `attempt_assessment_cancelled`; otherwise the stored revision is equal or higher (a repeated or an old request): read the stored row and answer `applied: false` with **the stored** answer, revision and `saved_at`. This is HTTP 200, not an error;
   - `responses_attempt_open` → 409: the attempt is finalized or its deadline has passed. Nothing was stored;
   - `responses_item_in_assessment`, `responses_option_in_version`, `responses_text_for_fill_blank` → 409 (a defect of the client or a manipulated request).
4. The answer also carries `deadlineAt` and `serverNow`, so the timer follows a changed deadline (time extension, feature 010) at the next save.

DTO (`save-response.dto.ts`): `revision` integer 1 to 2,147,483,647; `selectedOptionId` UUID or null; `textAnswer` string of at most 1,000 characters or null; not both set (400). Both null = unanswered. The text is stored as typed; matching rules are applied by grading (feature 008).

The save names the option by its id, never by a place on the page, so the shuffled order of D10 has no effect on what is stored or marked (FR-039). The third answer form, a set of options for a multiple-answers question, is D12 (after SCR-1).

Prisma's `upsert` is not used: for an old request it cannot tell "ignored" from "failed" (Database Design, notes on Prisma).

### D5. Submit (`AttemptsService.submit(attemptId, student)`)

`findOwnAttempt`, then one `prisma.transaction`:

```sql
-- S3: finalize one attempt, once. The trigger sets finalized_at. After the deadline the state is
-- auto_submitted (the trigger accepts that state only at or after the deadline, and the same
-- statement timestamp is used on both sides).
WITH locked_attempt AS MATERIALIZED (
    SELECT id, assessment_id FROM attempts
     WHERE id = $1 AND status = 'in_progress' FOR UPDATE),
locked_assessment AS MATERIALIZED (
    SELECT a.status FROM assessments a
      JOIN locked_attempt t ON t.assessment_id = a.id FOR SHARE OF a),
finalized AS (
    UPDATE attempts t
       SET status = CASE WHEN a.status = 'cancelled' THEN 'cancelled'
                         WHEN statement_timestamp() >= t.deadline_at THEN 'auto_submitted'
                         ELSE 'submitted' END::attempt_status
      FROM locked_attempt l CROSS JOIN locked_assessment a
     WHERE t.id = l.id AND t.status = 'in_progress'
    RETURNING t.id, t.enrollment_id, t.assessment_id, t.attempt_no, t.status, t.finalized_at)
SELECT * FROM finalized WHERE status IN ('submitted', 'auto_submitted');
```

- One row → this request finalized the attempt: call `afterFinalize(tx, [row], student.id)` (D6) in the same transaction.
- No row → the attempt was finalized before, or S3 cancelled it with its assessment: no notification is written.
- In both cases the answer is the AttemptConfirmation read from the current row, so a repeated submission returns the same confirmation (FR-025).
- `findOwnAttempt` handles an already-cancelled assessment (D11). S3 repeats that decision under row locks to cover cancellation after the earlier read: lock the attempt first, then its assessment. Cancellation committed during an attempt-lock wait is observed; cancellation that waits for the assessment lock follows finalization and its notification. A cancelled attempt never appears in the rows returned for `afterFinalize`.

### D6. Automatic submission (`AttemptsService.finalizeOverdueAttempts()` and `AutoSubmitJob`)

```sql
-- S4: finalize every overdue attempt. SKIP LOCKED: an attempt that a save or a submission holds at this
-- instant is left for the next run; several API processes can run this at once.
-- An attempt of a cancelled assessment is never submitted automatically: S5 cancels it (D11).
WITH due AS MATERIALIZED (
    SELECT id, assessment_id FROM attempts
     WHERE status = 'in_progress' AND deadline_at < statement_timestamp()
       AND NOT EXISTS (SELECT 1 FROM assessments a
                        WHERE a.id = attempts.assessment_id AND a.status = 'cancelled')
     ORDER BY deadline_at
     FOR UPDATE SKIP LOCKED
     LIMIT 200),
locked_assessments AS MATERIALIZED (
    SELECT id, status FROM assessments
     WHERE id IN (SELECT assessment_id FROM due) ORDER BY id FOR SHARE),
finalized AS (
    UPDATE attempts t
       SET status = CASE WHEN a.status = 'cancelled' THEN 'cancelled'
                         ELSE 'auto_submitted' END::attempt_status
      FROM due d JOIN locked_assessments a ON a.id = d.assessment_id
     WHERE t.id = d.id AND t.status = 'in_progress'
    RETURNING t.id, t.enrollment_id, t.assessment_id, t.attempt_no, t.status, t.finalized_at)
SELECT * FROM finalized WHERE status = 'auto_submitted';
```

- `finalizeOverdueAttempts()`: repeat { one `prisma.transaction`: S4, then `afterFinalize(tx, rows, null)` } until S4 returns fewer than 200 rows; return the number finalized. The query uses the index `ix_attempts_due`.
- `afterFinalize(tx, rows, actorId)`, for each finalized attempt (`actorId` = the student for a submission through the endpoint, null for the job):
  1. `NotificationsService.notify(tx, { eventType: 'submission_confirmed', entityType: 'attempt', entityId: attempt.id, payload: { title, classId, assessmentId, submittedAt: finalized_at, automatic: status === 'auto_submitted' }, actorId }, [studentUserId])` (FR-029). The payload is the one feature 011 displays (its plan, D4), so feature 011 adds only its test. It runs only in the transaction that finalized the attempt, so there is exactly one notification per attempt.
  2. BR23 (FR-011): when the enrollment of the attempt has a status other than `active`: one `audit_logs` row (`actor_id` NULL, `action` `attempt.finalized_enrollment_inactive`, `entity_type` `attempt`, `entity_id`, `new_data` `{ enrollment_id, enrollment_status, assessment_id, attempt_status }`) and one notification to the current responsible lecturer of the class (`eventType` `assessment_change`, `entityType` `attempt`, `payload` `{ change: 'enrollment_changed_during_attempt', title, classId, assessmentId, studentId, attemptNo, enrollmentStatus }`; feature 011 needs a text for this `change` value, until then it shows the title); no responsible lecturer → the audit row only. Decided 14 Nov 2026 (C15): this is the record, written at finalization. It is written for attempts that end as `submitted` or `auto_submitted`; `afterFinalize` is not called for an attempt cancelled with its assessment (D11).
- `AutoSubmitJob` (`auto-submit.job.ts`): on module start, when `AUTO_SUBMIT_INTERVAL_MS` > 0, run `tick()` once and then every `AUTO_SUBMIT_INTERVAL_MS` (default 30,000); `tick()` returns at once when the previous tick is still running, calls `cancelAttemptsOfCancelledAssessments()` (D11) and then `finalizeOverdueAttempts()`, each in its own `try`/`catch` so that a failure of one does not skip the other, logs each count when it is not zero, and logs every error (the next tick tries again); on module stop the timer is cleared. API tests set the interval to 0 and call the service directly.
- Why this meets NFR3 (60 seconds): a deadline falls at most 30 seconds before the next tick; an attempt skipped because it was locked at that instant is taken by the following tick, 30 seconds later. After a restart the first tick runs at start (FR-031).
- What does **not** depend on the job: refusing saves after the deadline. `responses_guard` compares the server time with `deadline_at` on every save, whatever the state of the attempt. A late or stopped job delays only the label and the grading, never lets an answer in.

### D7. Concurrency: every race and what settles it

Isolation level is the default READ COMMITTED everywhere; the triggers lock the parent row they read, so a statement that waited sees the committed result of the other one. S1, S2 and S5 run as single statements (their locks live for one statement); S3 and S4 run in a short transaction with the notification inserts. Nothing in the API process serializes requests.

| Race | Mechanism in the database | Result |
|---|---|---|
| Two start requests of one student at once | `uq_attempts_one_active` (one row with `status = 'in_progress'` per enrollment and assessment) and `uq_attempts_no` (attempt number unique) | One insert succeeds; the other fails with a unique violation, or with `attempts_limit` when the first one had already committed and the limit is reached, and in both cases the service returns the attempt that exists (D3 step 5). Never two attempts, never an attempt beyond the limit |
| Start while the enrollment is suspended, the class is closed, or answers are released | `attempts_guard` locks the enrollment, class and assessment rows `FOR SHARE` before it reads their state | The start either commits before the other change or is refused after it; it cannot slip in between |
| Two saves of one answer arriving in the wrong order | The row lock on the `responses` row, the condition `responses.revision < EXCLUDED.revision` of S2, and the trigger returning no row for a revision that is not higher | The save with the highest revision is the stored one, whatever the order of arrival; the other returns no row |
| The same save sent twice | Same as above (equal revision) | Stored once; the second answer is `applied: false` with the same revision and answer |
| A save and a submission (manual or automatic) at once | `responses_guard` takes `FOR SHARE` on the attempt row; S3 and S4 need the row lock for their update; the two conflict, so one waits for the other | Save first: it commits, then the attempt is finalized with that answer. Finalization first: the save waits, then reads the new state and is refused with `responses_attempt_open`. Never a stored answer after finalization, never a confirmed answer missing from the finalized attempt |
| A save after the deadline, before the job has run | `responses_guard`: `statement_timestamp() > deadline_at` | Refused; the state of the attempt does not matter |
| Two submissions at once; a submission and the job; two job runs | `WHERE status = 'in_progress'` in S3 and S4 with the row lock: the second statement waits, re-checks, and finds no row; S4 skips locked rows | One statement finalizes; `finalized_at` is set once by the trigger (`attempts_finalized_once` guards it); the others change nothing |
| Job tick while the previous tick still runs; several API processes | the `running` flag inside one process; `FOR UPDATE SKIP LOCKED` across processes | No attempt is taken twice |
| A time extension (feature 010) during a save | the extension updates the attempt row and waits for the `FOR SHARE` lock of a running save, or the save waits for it | The save is judged against the old or the new deadline, consistently |
| Finalization and grading (feature 008) | `results_attempt_finalized` accepts a result only for a finalized attempt; after finalization no save is stored | Grading always reads the final answers |
| A save and the cancellation of the assessment (feature 006) at once | S2 locks the attempt and then its assessment `FOR SHARE`, and checks the assessment under that lock | Cancellation first: S2 writes no answer, the service cancels the attempt and returns `attempt_assessment_cancelled`. Save first: cancellation waits for the save (including S6), then cancels the attempt |
| A submission or auto-submit and the cancellation of the assessment at once | S3/S4 lock the attempt for update, then its assessment `FOR SHARE`, and check the locked assessment state | Cancellation first: the attempt becomes `cancelled`, with no submission confirmation. Finalization first: cancellation waits for finalization and its notification; that already-finalized attempt stays unchanged (FR-042) |
| S5 against a save, a submission, S4 or another S5 on the same attempt | the row lock of the update; `responses_guard` holds `FOR SHARE` for the length of one save; the waiting statement re-checks `status = 'in_progress'`; S4 skips locked rows and leaves out cancelled assessments | The attempt ends in exactly one final state. After S5 a save is refused by `responses_attempt_open` |

What is deliberately **not** done: no advisory locks, no `SELECT … FOR UPDATE` in the service, no SERIALIZABLE transactions, no retry loops on the server, no in-memory map of running attempts. Each would add a second source of truth next to the rules above.

### D8. Grading is triggered by feature 008, not called from here

Until 23 Nov 2026 Sequence 5 drew `AttemptsService → GradingService.grade(attemptId)`. Architecture 3.3 puts grading in `results` and allows `results` → `attempts`, not the reverse (rule 5: a module never imports the module above it). This plan follows the architecture: `attempts` finalizes and stops. Feature 008 grades every finalized attempt that has no result, from its own timer (its plan, D4). Two further reasons: a failure of grading must never make a submission fail, and an attempt finalized just before a crash must still be graded after the restart; a sweep over "finalized without result" gives both. The diagram should be updated (Open questions).

### D9. Client: exam screen

**Loading.** `AttemptPage` at `/attempts/:attemptId` loads `GET /api/attempts/:attemptId` once. `status = 'in_progress'` → the questions with the saved answers, rendered in the order of the arrays `items` and `options` exactly as received (the API has shuffled them, D10; the client never sorts them) and numbered 1, 2, 3 … by their place in the array; any other status → `AttemptConfirmation`, which adds the sentence "This assessment was cancelled." when `assessment.status` is `cancelled` (D11). 403 → "Not allowed". The start (`POST /api/assessments/:id/attempts`) happens on `MyAssessmentsPage` and then navigates to the attempt page, so a reload never starts anything.

**Time left** (`useCountdown`). At every answer from the server that carries `serverNow` and `deadlineAt`, the hook remembers `serverNow` together with the local monotonic time (`performance.now()`) of its arrival. Time left = `deadlineAt − (serverNow + monotonic time elapsed since that arrival)`. The device's wall clock is never used, so changing it has no effect. Shown as `mm:ss` (or `h:mm:ss`) in a header that stays visible while scrolling. At zero: inputs are disabled, the text "Time is up. Your saved answers are being submitted." is shown, and the page calls the submit endpoint (the server records `auto_submitted`, D5); on failure it retries every 5 seconds and the job finalizes anyway.

**Saving** (`autosave.ts`, class `SaveQueue`, no React and no DOM so that it can be tested alone). Per question it keeps `{ value, revision, status, inFlight, dirty }`, with `revision` starting at the stored revision from the server (0 when there is no answer).

- `change(itemId, value)`: store the value; `revision = revision + 1`; status `saving`; if a request for this question is in flight, set `dirty`, else send.
- Send: `PUT /api/attempts/:attemptId/responses/:itemId` with the value and the revision; time-out 10 seconds.
- Answer 200 for the revision that was sent:
  - a newer change is waiting (`dirty`) → send the newest value with the newest revision; status stays `saving`;
  - `applied: true`, or `applied: false` with the same revision and the same answer (the earlier request had arrived) → status `saved`, with `savedAt`;
  - `applied: false` and the server holds a different answer with an equal or higher revision (another tab or device wrote) → set `revision` to the server's revision + 1 and send again: the change the student just made here wins.
- No answer (network error, time-out), 5xx or 429 → status `not_saved`; retry the same value with the same revision after 1, 2, 4, 8 seconds and then every 15 seconds, and at once when the browser reports `online`. A retry is safe: an equal revision is stored once.
- 409 `responses_attempt_open` or 409 `attempt_assessment_cancelled` → status `not_saved`, stop all retries, reload the attempt (it shows the confirmation, "Time is up", or "This assessment was cancelled.").
- Any other 4xx → status `not_saved`, no retry, the server's message is shown.
- Choice questions save on every change; the text field of a fill-in-the-blank question saves 800 ms after the last key and when the field loses focus; the field refuses more than 1,000 characters.

**Status shown** (`SaveStatus`): in the header, one state for the whole attempt: "Not saved" if any question is `not_saved` (with "Retrying…" or the reason), else "Saving…" if any is `saving`, else "Saved" with the time of the last confirmed save. Each question also shows its own small state. "Saved" is derived only from the answers of the server described above; the page never sets it itself.

**Leaving and returning.** `beforeunload` asks for confirmation while any question is `saving` or `not_saved`. When the window gets the focus again, the attempt is fetched again: `deadlineAt` and `status` are taken over, and for every question that is `saved` locally and has a higher revision on the server (changed in another tab) the server's answer replaces the local one.

**Submitting** (`SubmitDialog`): shows the number of unanswered questions and, if any, the questions that are not saved ("These answers are not saved and will not count unless saving succeeds."); on "Submit" it waits up to 5 seconds for requests in flight, then calls the submit endpoint and shows `AttemptConfirmation` (state, time, answered n of m). The button is disabled while the request runs; a repeated call is harmless.

**List** (`MyAssessmentsPage` at `/my-assessments`): table of StudentAssessment with the state label (Upcoming, Open, Closed), "Start" (through `AssessmentRulesDialog`: instructions, duration, attempts left, score rule, the sentence "The time starts when you press Start and does not stop.") and "Resume"; refusals of the start show the message of the rule id; empty state "No assessment is available yet."

Client unit tests (decided 14 Nov 2026, E8): the client logic of this feature is unit-tested with Vitest and React Testing Library in `*.test.ts` / `*.test.tsx` files beside the code. `SaveQueue` is the first candidate: it has no React and no DOM, and its transport and timers are passed in, so every row of the table "How the client must read the answers of a save" is one test. Playwright keeps the journeys with intercepted requests (delayed, dropped, answered out of order).

### D10. Order of questions and options (C18)

Decided 14 Nov 2026: each attempt shows the questions, and the options of the choice questions, in its own shuffled order. The order is **derived, not stored**: no column, no table, no schema change.

**Where it runs.** In the API, in `attempt-order.ts`, called by `buildAttemptView` (`attempt-views.ts`). The client receives `items` and `options` already in the order to show and renders them as received. The view carries no `position` of an item or an option, so the lecturer's order is not sent (FR-039).

**The derivation.** One helper and two functions, all pure:

```ts
// key of one element: SHA-256 over the ids joined by ':', as 64 lower-case hex characters
orderKey(...ids: string[]): string =
    createHash('sha256').update(ids.join(':')).digest('hex')

// questions: ascending by orderKey(attemptId, itemId)
orderItems(attemptId, items)

// options of one question:
//   true_false: ascending by question_options.position (not shuffled)
//   every other type: ascending by orderKey(attemptId, itemId, optionId)
//     (today single_choice; fill_blank has no options; multiple_choice after SCR-1 needs no change here)
orderOptions(attemptId, itemId, questionType, options)
```

- `attemptId` is `attempts.id`, `itemId` is `assessment_items.id`, `optionId` is `question_options.id`, each in the lower-case text form PostgreSQL returns. Keys are compared as strings; two equal keys (not expected with SHA-256) are ordered by the id.
- Sorting by a hash of the ids gives each attempt a fixed, evenly mixed order without a random generator to seed or to keep identical between versions; the result does not depend on the order in which the rows come from the database; and a test can recompute the expected order in two lines.
- The key of an option includes the item id, so two questions that share nothing are mixed independently; it includes the attempt id, so two attempts (of two students, or two attempts of one student) get different orders.

**Why it is stable.** The three ids never change (`attempts_identity_immutable`; the items of a published assessment are frozen by rule `assessment_items_locked`, the options of an approved version by trigger `trg_answer_key_lock`). So every load of the attempt, on any device and after a restart of the API, gives the same order (FR-038).

**What does not depend on the order.** A save names `assessment_item_id` and `selected_option_id` (D4); `responses` stores those ids; grading (feature 008) compares ids. Nothing that is stored or marked refers to a place on the page. `SubmitDialog` and the per-question save state number the questions by their place in the received array.

**Where the lecturer's order stays.** `assessment_items.position` and `question_options.position` remain the order of every lecturer view, of the review of responses and answers, and of exports (features 006 and 009). This feature reads `question_options.position` only to keep the two options of a true/false question in place.

**No switch.** Shuffling applies to every assessment; `assessments` has no column for a per-assessment choice (confirmed 22 Nov 2026, F8).

**Known limit.** Ids are UUIDv7 (`DEFAULT uuidv7()`), which grow with the time of creation. A student who inspects the traffic and sorts the option ids of a question recovers the order in which the options were created, which is normally the lecturer's order. The ids must be sent, because a save names them. Hiding this would need opaque ids per attempt (a stored mapping or encryption), which the decision does not ask for; what is asked for, that two students do not see the same order on their screens, is met. Listed under Open questions.

### D11. Cancelled assessment (C9)

Decided 14 Nov 2026: cancelling an assessment, directly or as the original of a published replacement, also cancels its attempts in progress. Feature 006 only sets `assessments.status` to `cancelled` (module `assessments` may not depend on `attempts`); everything that happens to the attempts is here.

**What the database does and does not do** (checked in `database/02_business_rules.sql`):

- A **start** on a cancelled assessment is refused by rule `attempts_published_assessment` (`trg_attempts_guard`, on insert).
- A **save** is not refused. `trg_responses_guard` reads `status` and `deadline_at` of the attempt (rule `responses_attempt_open`) and never `assessments.status`. While the attempt row is still `in_progress`, a save into an attempt of a cancelled assessment would be stored. An **application check** is therefore needed until the attempt row itself is `cancelled`; from then on `responses_attempt_open` refuses saves by itself.
- A **submission** is not refused either: `trg_attempts_guard` checks only the change of the attempt's own status.
- The change `in_progress` → `cancelled` of an attempt is allowed by rule `attempts_status_transition`, and the trigger sets `finalized_at`. `published` → `cancelled` of the assessment is allowed whatever its attempts are.
- `assessments` stores no time of cancellation.

**Statement S5**, as a single statement outside any transaction:

```sql
-- S5: cancel the attempts in progress of cancelled assessments.
-- $1 = one attempt id (at the student's next request), or NULL = all of them (the job).
-- The trigger attempts_guard allows in_progress → cancelled and sets finalized_at.
UPDATE attempts t
   SET status = 'cancelled'
  FROM assessments a
 WHERE a.id = t.assessment_id
   AND a.status = 'cancelled'
   AND t.status = 'in_progress'
   AND ($1::uuid IS NULL OR t.id = $1)
RETURNING t.id;
```

**On the student's next request.** `findOwnAttempt` returns the status of the assessment. When the attempt is `in_progress` and the assessment is `cancelled`, `findOwnAttempt` runs S5 for this attempt and reads the attempt again. S2, S3 and S4 also lock the attempt before its assessment and check the assessment under that lock, so cancellation between the earlier access read and the write cannot be missed. S2 refuses the save; S3/S4 cancel the attempt and return no row for submission notifications. Its callers then see the real, final state of the row:

- `get` → AttemptConfirmation with `attempt.status` `cancelled` and `assessment.status` `cancelled`; the screen shows "This assessment was cancelled." (FR-041).
- `saveResponse` → 409 `attempt_assessment_cancelled` whenever the assessment is `cancelled`, before S2 (D4 step 1). This is the application check named above.
- `submit` → S3 finds no attempt in progress; the answer is the same AttemptConfirmation (`cancelled`). Nothing is submitted, `afterFinalize` is not called (D5).
- `startOrResume` → 409 `attempts_published_assessment` (D3 step 2).
- `listMyAssessments`, `getMyAssessment` → only `published` assessments, also in the part "an attempt in progress of the caller"; a cancelled assessment is never listed.

**For everyone else: the job.** `AttemptsService.cancelAttemptsOfCancelledAssessments()` runs S5 with NULL and returns the number of cancelled attempts. `AutoSubmitJob.tick()` calls it before `finalizeOverdueAttempts()` (D6). An attempt whose student is not on the exam screen is therefore cancelled at most one interval (30 seconds) after the cancellation, within the 60 seconds of FR-040 by the reasoning of D6. S4 leaves out attempts of cancelled assessments, so the order of the two calls inside a tick does not decide the outcome.

- The set S5 looks at is "attempts in progress", a few dozen rows at most; the planner finds them through the partial index `ix_attempts_due` (`WHERE status = 'in_progress'`) or through `ix_attempts_assessment (assessment_id, status)`. No new index.
- S5 has no `SKIP LOCKED`: it waits for the short lock of a running save or submission and then re-checks `status = 'in_progress'`. It runs alone, not in a transaction with other writes.

**What is written, and what is not.**

- The attempt: `status` `cancelled`, `finalized_at` set by the trigger at the moment S5 runs (up to one interval after the cancellation of the assessment). Its `responses` rows stay (rule `responses_no_delete`); nothing reads them again.
- **No audit row.** Neither the job nor the request path writes `audit_logs` for an attempt cancelled this way. The one row `assessment.cancel` of feature 006 (who, when, why) is the record, and the attempts are found through the assessment it names; an automatic submission writes no audit row either. Agreed with feature 012.
- **No notification.** Feature 006 notifies the students of the class once about the cancelled assessment; there is no second notification per attempt, no `submission_confirmed` event, and no BR23 record.
- **No result.** Feature 008 grades `submitted` and `auto_submitted` attempts only.
- The attempt keeps its `attempt_no` and counts as used (rule `attempts_limit`; decision 1 of 12 Nov 2026). This matters only if an extra attempt is granted later (feature 010).

**Attempts that were already final.** `submitted` and `auto_submitted` attempts of the assessment are not touched (FR-042).

**Assumption recorded in the spec.** An attempt whose deadline passed a few seconds before the cancellation, and which the job had not yet submitted, is cancelled like the others: without a stored time of cancellation the two cases cannot be told apart.

**What the student notices.** Nothing is pushed to an open exam screen. The student learns of the cancellation at the next save (409 → the page reloads the attempt), when the window gets the focus again (the attempt is fetched again, D9), or when the time ends (the page calls submit and gets the confirmation `cancelled`).

### D12. Multiple-answers questions (C3) (after SCR-1, merged on 28 Nov 2026)

Status on 1 Dec 2026: SCR-1 is merged into `main` (28 Nov 2026, pull request #27). The text of this section is kept as it was written before the merge.

The question type `multiple_choice` ("Multiple answers") cannot be stored by the current schema. The change is requested once, as SCR-1 in `specs/005-question-bank/plan.md`, and is not restated here. Table and column names below are those proposed there and follow the merged change. Nothing of D1 to D11 depends on this section; tasks T065 to T069 hold it. Until then a published assessment cannot contain such a question (feature 005 refuses the type).

Once SCR-1 is merged and `backend/prisma/schema.prisma` is introspected again:

- **View.** `buildAttemptView` returns `questionType: 'multiple_choice'` with its options shuffled like those of a single-choice question (D10). Nothing in the view says how many options are correct (FR-013). Each entry of `responses` gets `selectedOptionIds`: the ids of the ticked options (`[]` for the other types and when nothing is ticked).
- **Answer form.** The save DTO gets `selectedOptionIds`: an array of at most 5 distinct UUIDs (the largest number of options feature 005 allows for this type, decided 22 Nov 2026), or null. At most one of `selectedOptionId`, `textAnswer`, `selectedOptionIds` is set (400 otherwise). An empty array means "unanswered".
- **Save**, when the request carries `selectedOptionIds`: one `prisma.transaction` with two statements.
  1. S2 with both answer columns NULL and the revision of the request. It creates or updates the `responses` row, which must exist before its option rows, and decides by the revision whether this request counts.
  2. Only when S2 returned a row, statement **S6** replaces the set:

```sql
-- S6 (after SCR-1): make the ticked options of one answer equal to the set $3.
WITH removed AS (
    DELETE FROM response_options
     WHERE attempt_id = $1 AND assessment_item_id = $2 AND option_id <> ALL ($3::uuid[]))
INSERT INTO response_options (attempt_id, assessment_item_id, option_id)
SELECT $1, $2, o FROM unnest($3::uuid[]) AS o
ON CONFLICT DO NOTHING;
```

  When S2 returned no row (an old or repeated request), S6 is not run and the answer is `applied: false` with the stored set. This is the point SCR-1 leaves to this feature: `response_options` has no revision, so its rows change only in the transaction in which the `responses` row was really written. It is a data rule kept by the application only ("Complexity Tracking"). The row lock S2 takes on the `responses` row is held until the transaction ends, so two saves of one answer cannot interleave their option rows; the `FOR SHARE` lock on the attempt keeps a finalization out until the set is complete (D7 stays valid).
- **Refusals** come from the database as for every save: the attempt is not open (`responses_attempt_open` from S2, which runs first; `response_options_attempt_open` only when the deadline passes between the two statements); option rows for a question of another type (`response_options_multiple_choice_only`); an option that does not belong to the question version (`response_options_option_in_version`); `selectedOptionId` sent for a multiple-answers question (`responses_option_in_version`, whose condition SCR-1 widens). The ids are those proposed in SCR-1 on 23 Nov 2026; their messages are added to `rule-messages.ts` with the blocked tasks. A refusal by S6 undoes S2 of the same request, because both are in one transaction.
- **Counting.** `answeredCount` counts a multiple-answers question when at least one option is ticked.
- **Client.** `QuestionView` shows check boxes for this type; every tick or untick calls `SaveQueue.change(itemId, { selectedOptionIds })`, one revision per change of the set. `SaveQueue` compares two answers of this form as sets, not as lists.
- **Marking** is feature 008 (all or nothing, C20); `createResponse` of `factories.ts` is extended so that feature 008 can build ticked options.

### D13. Attempts allowed and left (C7)

Decided 14 Nov 2026: 1 attempt for a midterm or final exam; for a practice assessment the lecturer sets the number and the highest score counts. Feature 006 sets and checks `assessments.max_attempts` and `score_policy` (application checks in module `assessments`; the database accepts any `max_attempts` from 1 to 100). Nothing changes in this module:

- the limit is enforced at the start by rule `attempts_limit`: `attempt_no > max_attempts + number of extra_attempt exceptions` is refused; this feature never looks at `kind` or `purpose` to decide it;
- the list shows `attemptsAllowed` = `max_attempts` + the `extra_attempt` exceptions of this enrollment and assessment, `attemptsUsed` = all `attempts` rows of this enrollment and assessment whatever their status (also `cancelled`, also one cancelled with its assessment), `attemptsLeft` = `attemptsAllowed − attemptsUsed`, not below 0 (FR-044);
- `scorePolicy` is shown as stored ("Highest score counts" for `highest`).

## Database rules and API errors

Raised by the database, mapped by feature 001 to 409 with `error.code` = rule id; this feature adds the messages to `rule-messages.ts`:

| Rule id | Raised by | Message |
|---|---|---|
| `attempts_window` | start | "This assessment is not open now." |
| `attempts_limit` | start | "You have no attempts left for this assessment." |
| `attempts_active_enrollment` | start | "Your enrollment in this class is not active, so you cannot start a new attempt." |
| `attempts_class_active` | start | "This class is not active." |
| `attempts_published_assessment` | start (cancelled assessment, also when the student had an attempt in progress on it, D3 step 2) | "This assessment is no longer available." |
| `attempts_answers_released` | start | "The answers of this assessment have been released; it can no longer be taken." |
| `responses_attempt_open` | save | "Not saved: the attempt is closed or its time is over." |
| `responses_item_in_assessment` | save | "This question does not belong to the attempt." |
| `responses_option_in_version` | save | "This option does not belong to the question." |
| `responses_text_for_fill_blank` | save | "Only a fill-in-the-blank question takes a text answer." |

Handled inside the service and never returned: `uq_attempts_one_active`, `uq_attempts_no` (D3 step 5).

Must never surface (a defect if they do): `attempts_same_class`, `attempts_initial_status`, `attempts_identity_immutable`, `attempts_deadline_locked`, `attempts_finalized_once`, `attempts_status_transition` (S3, S4 and S5 change only attempts in progress, and S3 chooses the state by the same clock as the trigger), `attempts_no_delete`, `ck_attempts_deadline`, `ck_attempts_finalized`, `responses_identity_immutable`, `responses_no_delete`, `ck_responses_single_form`, `ck_responses_revision` (the DTO checks both first).

Errors raised by the application:

| Status | Code | When |
|---|---|---|
| 403 | `not_allowed` | not a student; not the student of the attempt; assessment not visible to the student (unpublished, foreign class, unknown) |
| 400 | `validation_failed` | DTO rule of the save |
| 409 | `attempt_conflict_of_interest` | the caller holds a permission on a question bank of the course (BR17) |
| 409 | `attempt_start_conflict` | a parallel start was finalized in the same instant; the client asks the student to try again |
| 409 | `attempt_assessment_cancelled` | a save into an attempt whose assessment is cancelled (D11); message "This assessment was cancelled." No database rule covers this case while the attempt row is still `in_progress` |

After SCR-1 (D12) the rule ids of the guard of `response_options` are added to the first table with the blocked tasks. Names as proposed in SCR-1 on 23 Nov 2026; if the merged names differ, the merged names are used:

| Rule id | Raised by | Message |
|---|---|---|
| `response_options_attempt_open` | save of a set of options | "Not saved: the attempt is closed or its time is over." (the message of `responses_attempt_open`) |
| `response_options_multiple_choice_only` | save of a set of options for a question of another type | "Only a multiple-answers question takes several options." |
| `response_options_option_in_version` | save of a set of options | "This option does not belong to the question." (the message of `responses_option_in_version`) |

`response_options_no_update` joins the rules that must never surface: S6 inserts and deletes rows and never updates one.

## Test approach

| Level | What | Where |
|---|---|---|
| Unit (real database) | the five statements: S1 numbering and server-set times; S2 new, higher, equal and lower revision, unanswered; S3 once, state by deadline; S4 only overdue, skip locked, not for a cancelled assessment; S5 only attempts in progress of cancelled assessments, one or all. `attempt-order.ts` (no database): the same input always gives the same order, the result is a permutation, it does not depend on the order of the input, fixed attempt ids give different orders, true/false stays in place. `attempt-views.ts`: no key field and no `position` in any view. `AttemptsService` operations; `afterFinalize` (one notification, BR23 record); `AutoSubmitJob.tick` (not re-entrant, survives an error, cancels before it submits) | `backend/src/attempts/*.spec.ts` |
| Unit (web client, Vitest and React Testing Library) | client logic only: `SaveQueue` against every row of the contract table and the retry schedule (injected transport and timers); `useCountdown` with a fake monotonic clock; what `AttemptPage`, `SaveStatus`, `SubmitDialog`, `AttemptConfirmation` and `MyAssessmentsPage` render for each state. Not repeated here: what the Playwright journeys already cover | `frontend/src/features/attempts/*.test.ts(x)` |
| API | every endpoint: allowed and refused per role; each rule id; visibility (draft, foreign, unknown answer the same). **At the same moment** (`Promise.all` on separate connections, repeated 20 times): two starts; saves in reversed order; save against submit; two submits against the job. Deadline cases with an assessment that closes 3 seconds after the start. Durability: a second application instance reads what the first confirmed. Order: the view equals the derivation of D10 recomputed by the test, is the same on every read, and has no `position`. Cancelled assessment: save refused, attempt cancelled on the next request and by the job, nothing submitted, no notification, no audit row, submitted attempts untouched | `backend/test/attempts/*.api-spec.ts` |
| System | start, answer, "Saved", reload, answers restored in the same order; connection cut → "Not saved" → restored → "Saved"; delayed and reordered saves; two tabs; submit and confirmation; expiry with the page open and with the page closed | `e2e/tests/*.spec.ts` |
| Load | 30 virtual students: start, save every 5 to 10 seconds for 5 minutes, submit; 95th percentile of the save below 1 second; no failed save | `e2e/load/exam-autosave.js` (k6), run by hand before the sprint review |
| Manual | restart of the API during an attempt (NFR2); time left and status visible in three browsers (NFR8); auto-submission within 60 seconds with the real 30-second job (NFR3) | quickstart.md |

Tests build their own class, students, published assessment and attempts with the factories and never use attempts of the seed. Time-dependent cases never mock the database clock (the triggers use it): they use short real windows of a few seconds. No test of the order relies on chance: the expected order is recomputed from the ids, and "two attempts differ" is checked in the unit test with fixed ids. A cancelled assessment is produced in tests by a direct `UPDATE assessments SET status = 'cancelled'` (the cancel endpoint is feature 006).

## Complexity Tracking

Accepted for the MVP on 22 Nov 2026 (`Questions_Human.md` F13): the data rules below are kept by the application only, although principle II puts data rules in the database. Everything else: no violation.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| A save on an assessment that was cancelled is refused by the application (D11: one check before S2); the database refuses a save only for an attempt that is no longer in progress or past its deadline | The cancellation of attempts with their assessment (C9) came after the schema was fixed; the attempt itself is cancelled within a minute by S5, and from then on the database refuses | A condition on `assessments.status` in `trg_responses_guard`: a schema change, and the trigger would read one more table on every autosave |
| After SCR-1: the ticked options of an answer (`response_options`) are replaced only in the transaction in which the `responses` row of the same request was really written (D12: S6 runs only when S2 returned a row); the database does not check it (proposed to the database owner on 23 Nov 2026) | `response_options` has no revision of its own; the revision of the answer is on its `responses` row, and the database skips an old or repeated save of that row without an error | A `revision` column on `response_options`: a second copy of the revision, compared by the guard for every row. A check in the guard that the `responses` row was written by the current transaction: it reads `xmin`, an internal of PostgreSQL, and is wrong inside a savepoint |

## Open questions

1. **Form of the BR23 record**: resolved on 14 Nov 2026 (C15). An audit row plus a notification to the responsible lecturer, written in `afterFinalize` when the attempt is finalized.
2. **Sequence 5 and the architecture disagree** on who calls grading (D8). The plan follows the architecture. Sequence 5 should show the `Scheduler` (or a `GradingJob`) calling `GradingService`, not `AttemptsService`. Resolved on 23 Nov 2026: the diagram was redrawn that way.
3. **Client unit tests**: resolved on 14 Nov 2026 (E8). Vitest and React Testing Library; `autosave.test.ts` is the first test written (task T058).
4. **Session loss during an attempt**: feature 002 navigates to the sign-in page on a 401; answers that were "Not saved" at that moment are lost (saved ones are not). Accepted for the MVP.
5. **Lecturer view of running attempts**: none in Sprint 2 (no story). The BR23 notification is readable only when feature 011 exists.
6. **Names for the diagrams**: `AutoSubmitJob` implements the `Scheduler` lifeline; `AttemptsController.get`, `listMyAssessments`, `getMyAssessment` are new; `checkEligibility()` is replaced by the database rule ids; a refused start is 409 with the rule id; a save answers 200 with `applied` true or false and 409 only when the attempt is closed. Since 14 Nov 2026 also: `AttemptsService.cancelAttemptsOfCancelledAssessments()`, called by the `Scheduler` before `finalizeOverdueAttempts()`, and the state change "in progress → cancelled (assessment cancelled)" of an attempt.
7. **SCR-1 is open with the database owner** (`specs/005-question-bank/plan.md`); since 24 Nov 2026 it exists as a pull request with the proposed names and rule ids. Until it is merged, D12 and tasks T065 to T069 cannot be built, and the names `multiple_choice` and `response_options` are a proposal. SCR-1 as written gives this feature what it needs: option rows may be deleted while the attempt is open, the guard locks the attempt row `FOR SHARE`, and `responses.selected_option_id` is refused for a multiple-answers question. The two points that were still open have a proposal since 23 Nov 2026, written into SCR-1 and to be confirmed by the database owner in its pull request: the rule ids of the new guard ("Database rules and API errors"), and that replacing the option rows only together with a written `responses` row stays a rule of this feature (D12, "Complexity Tracking").
8. **For the database owner, optional**: `trg_responses_guard` could also refuse a save when the assessment of the attempt is cancelled. The application check of D11 would then be a second line of defence instead of the only one during the seconds before S5 runs. Not required: S5 closes the gap at the student's next request and within one job interval.
9. **The original order can be inferred from the ids** (D10, known limit). Accepted for the MVP; revisit only if the Product Owner asks that a student who inspects the traffic cannot recover it.
10. **Time of cancellation of an attempt**: `finalized_at` of an attempt cancelled with its assessment is the moment S5 ran, up to one job interval after the cancellation of the assessment; `assessments` stores no time of cancellation (the audit row `assessment.cancel` of feature 006 has it).

## Changes of 14 Nov 2026

1. **C18, shuffled order (changed).** New D10, file `attempt-order.ts`; the view carries no `position`; tasks T054 to T056, changes in T003, T006, T007, T012, T019, T047.
2. **C9, cancelled assessment (changed).** New D11, statement S5, `cancelAttemptsOfCancelledAssessments()`, application error `attempt_assessment_cancelled`; S4 leaves out cancelled assessments; D3 step 2 resumes only on a published assessment; the list never shows a cancelled assessment; no audit row and no notification per attempt; a submission of such an attempt is answered with the confirmation of the cancelled attempt, not with an error; tasks T059 to T062, changes in T004, T009, T013, T014, T015, T029, T033, T038, T040.
3. **C3, multiple answers (changed).** New D12, blocked by SCR-1; tasks T065 to T069.
4. **C7, attempt limits (changed in feature 006).** D13: no design change here; more test cases (T042, T064).
5. **E8, client unit tests.** One test task per story with client work: T057, T058, T063, T064.
6. **C15, C16, C17, C19, C6: confirmed.** No design change; the clarification of the BR23 record is closed.

## Changes of 22 Nov 2026 (Sprint 1 as built)

Sprint 1 is on `main`. The points below bring this plan in line with that code and correct three things found when the plan was read against `database/02_business_rules.sql`. The shared list is in `specs/README.md`, "As built after Sprint 1". No acceptance criterion changes its text; seven criteria now cite BR4.

- **A cancelled assessment that was never published is not visible (correction, Constitution II).** D2 treated every `cancelled` assessment as visible. The database also allows cancelling a draft or an approved exam, and such an exam was never shown to students; a start on it answered 409 `attempts_published_assessment`, which told an enrolled student who knows the id that it exists. D2 now requires `published_at IS NOT NULL`. (T009, T013)
- **Two starts when the limit is 1 (correction).** If the first request commits between the resume check and the insert of the second, the second is refused by `attempts_limit`, not by a unique index, and the student who pressed "Start" twice would see "no attempts left" although the attempt exists. D3 step 5 now reads the attempt in progress again on `attempts_limit`. (T010, T013)
- **Deadline with an extension granted before the start (correction).** The extension is applied by an AFTER INSERT trigger, so `RETURNING` of S1 does not have it. The view is built from a read of the row after S1. It matters only once feature 010 grants extensions, but costs one read now. (T009, T013)
- **Business rules cited.** The criteria about the shuffled order (AC-007-US1-15, -16) and about attempts cancelled with their assessment (AC-007-US1-17, AC-007-US2-13, AC-007-US3-12 to -14) check the two decisions of 14 Nov 2026 recorded under BR4, but cited no rule; a change of BR4 would not have led to them through `specs/traceability.md`. They now cite BR4 (also AC-006-US1-13 and AC-006-US6-06 of feature 006).
- **Environment.** `AUTO_SUBMIT_INTERVAL_MS` is also added to the `environment` list of the service `api` in `docker-compose.yml`: Compose passes only the variables listed there, so without it the value of `.env` never reaches the container. (T001)
- **Client structure.** `frontend/src/features/attempts/` does not exist yet: T008 creates `routes.tsx` and adds its routes to `frontend/src/app/router.tsx`; the menu entry is a `NavLink` in `AppLayout.tsx`, shown in the Student view only.
- **Raw statements and rule ids.** S1 to S5 are sent with `$queryRaw`. `ruleIdOf` has a branch for errors of raw statements (`P2010`), tested in Sprint 1 only with a constructed error. T004 adds one test against the real database, because D3 and D5 depend on reading `uq_attempts_one_active` and `attempts_limit` from such an error.
- **Journeys and load test.** The Playwright project is not built yet (001 T004 and T056, 002 T016, 003 T006); the journey tasks start after them. k6 is not installed by any task: T050 names the installation.
- **Screens.** Before the first frontend task the two screens of D9 are designed with the skill `evon:ui-ux` on the design recorded in `DESIGN.md` (T070). The exam screen is the one screen where the states matter more than the layout: time left, "Saving / Saved / Not saved", "Time is up", "This assessment was cancelled". The design shows each of them; their texts and the rules behind them stay as written in D9.

## Corrections of 23 Nov 2026

- **SCR-1.** The two points that SCR-1 had left open have a proposal (D12, "Database rules and API errors", "Complexity Tracking", open question 7): the rule ids of the guard of `response_options`, and that its rows are replaced only together with a written `responses` row, as a rule of this feature. The database owner confirms or changes both in the SCR-1 pull request.
- **Entry point of a make-up attempt.** FR-002 allows a start inside a make-up window of the student, and the database rule `attempts_window` decides it (D3). The list of this feature offers "Start" only while the assessment itself is open, because `state` comes from its own opening and closing time; a student with a make-up window after the closing time would have no way to start. Make-up windows are created by feature 010 (Sprint 3), so that feature extends the list when it builds them (its task T065); nothing is built for it in Sprint 2, and nothing of this feature has to change before.
- **Order of tasks.** The third case of T022 (a save and a submission at the same moment) needs the submission of T036; T012 and T034 check of the list only what its first version shows, and T046 checks the counts; T045 keeps the journeys working when "Start" gets its dialog.
- **Measures.** "Close to the database time" in the tests is 5 seconds. The repeated tests run 20 times, and SC-004 now says so. SC-007 names the smallest screen that is checked (1366 × 768 pixels).

## Decisions of 22 Nov 2026 (sprint planning)

`Questions_Human.md`, section F: F8 confirms D10 and D11 as designed; F4 lowers the number of options of a multiple-answers question to 5 (D12, contract); F13 records the application check of D11 in "Complexity Tracking"; F10: no code task before SRS version 2 has the UC numbers (tasks.md, "Format"). F2 moves the replacement of feature 006 to Sprint 3: D11 is unchanged, because it reacts to the state `cancelled` of the assessment whatever set it.

## PR #31 correction (30 Nov 2026)

The earlier access read alone did not serialize cancellation with a later save or finalization. D4–D7 and D11 now keep the assessment-state check in S2/S3/S4 under PostgreSQL row locks, in attempt-then-assessment order. A cancellation committed while the write waits cannot be bypassed. No schema, acceptance criterion or external API changes; the triggers still decide deadlines, revisions and state transitions. The forced-order API regressions in T004/T015/T033/T059–T062 verify the correction.
