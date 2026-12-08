# Implementation Plan: Review requests, regrading and exceptions

**Branch**: `010-review-regrade-exceptions` | **Date**: 2026-11-12, revised 2026-12-01 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/010-review-regrade-exceptions/spec.md`

## Summary

Three additions to module `results` and one to module `attempts`, all on tables and rules that already exist (R9 to R12 of `02_business_rules.sql`). `ReviewRequestsController` / `ReviewRequestsService` carry the messages of Sequence Diagram 6, parts 2 and 3: a student files a request (the 7-day period, counted from the first publication of a result of the attempt, is checked in the service, "one open request per target" by the index `uq_review_requests_open`), the responsible lecturer accepts or rejects it. `ResultCorrectionService` is the shared "Correct score": it writes the next result version with copied and changed item marks. `RegradesController` / `RegradeService` record a `regrade_decisions` row and create a new version for every graded attempt of the assessment, marking the question with the corrected version through the marking rule of feature 008; the first grading of later attempts uses the same "effective marking version". `ExceptionsController` / `ExceptionsService` in module `attempts` insert `assessment_exceptions` and, where the exception applies to an attempt, `exception_attempts`; the database triggers then move the deadline or cancel the attempt; the automatic submission of the exam screen of feature 007 learns that a deadline can move (D8). A cancellation writes nothing to `results`: the `results` module takes "cancelled" from `attempts.status` when it reads (decision E1 of 14 Nov 2026). Every operation is one transaction with its notification and its audit row. Every operation that creates a result version or publishes results of an assessment takes one lock per assessment, shared with feature 009, and every path of features 009 and 010 takes its locks in one order ("Lock order").

## Technical Context

**Language/Version**: TypeScript (strict) on Node.js 24 LTS (feature 001)

**Primary Dependencies**: from 001 and 002. No new package.

**Storage**: PostgreSQL 18; tables written: `review_requests`, `results`, `result_item_marks`, `regrade_decisions` (module `results`); `assessment_exceptions`, `exception_attempts` (module `attempts`); `audit_logs`; through `NotificationsService`: `notification_events`, `notifications`. Changed by database triggers as a consequence: `attempts.deadline_at`, `attempts.status`. Read: `attempts`, `responses`, `enrollments`, `student_profiles`, `users`, `classes`, `teaching_assignments`, `assessments`, `assessment_items`, `question_versions`, `question_options`, `question_accepted_answers`, `response_options`; views `v_current_results`, `v_published_results`

**Testing**: Jest unit tests beside the code, Supertest API tests in `backend/test/results/` and `backend/test/attempts/`, Vitest and React Testing Library unit tests beside the client code (`*.test.tsx`), Playwright journeys in `e2e/tests/`

**Target Platform**: as feature 001

**Project Type**: Web application (API + client)

**Performance Goals**: a regrading of one question for 30 attempts in one transaction within 10 seconds (SC-004); an extension is one insert and takes effect in the same transaction (SC-005). `PrismaService.transaction` runs with the default limit of Prisma for an interactive transaction (5 seconds), and the default is kept (decided 5 Dec 2026, G34): no timeout option is added to `PrismaService.transaction`, and every operation of this feature uses it, except two. The acceptance of a review request (D4) and a regrading (D7) can wait for the results lock behind a regrading of the same assessment ("Lock order"), and that wait counts against the limit of the transaction, so a second regrading of 30 attempts could run out of time without any fault. These two run with Prisma's own option, `this.prisma.$transaction(work, { timeout: 30_000 })`, the call that `holdTransaction` of `backend/test/helpers/locks.ts` already makes; `PrismaService.transaction` itself is not changed (plan review of 5 Dec 2026, second round). A transaction that still runs past its limit fails with the Prisma code P2028, which answers 409 `concurrent_change` ("Lock order", safety net), never 500; nothing is retried automatically. T054 measures one regrading of 30 attempts against SC-004, and T029 sends two of them at the same moment

**Constraints**: `results` may depend only on `attempts`, `notifications`, `auth`, `policy`, `prisma`; `attempts` only on `assessments`, `notifications`, `auth`, `policy`, `prisma` (Architecture 3.3); each table is written by its owner module; no schema change; `notification_event_type` is fixed; one marking rule in the code base (feature 008's), never a second copy. The schema change SCR-1 (`multiple_choice`, `response_options`) is merged, so all four question types are regraded on the database as it is

**Scale/Scope**: 4 stories, 9 endpoints, 3 new screens and 3 dialogs, changes to 3 pages of feature 009, to the student's list of feature 007 (T065) and to its submission and exam screen (T068, T069)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Result |
|---|---|
| I. Requirements come first | Pass. Traces to US-5.7, US-5.8, US-5.9, US-4.5, F5.7 to F5.9, F4.5, BR5, BR6, BR11, BR13, BR18, BR19, the decisions of 12 Nov 2026 (cancelled attempt counts; make-up only as extra attempt), Sequence 6. The three open points of the draft were answered on 13 and 14 Nov 2026 (spec, last two sections); no marker remains. Nothing of the class diagram is built without a story (`withdraw()`). |
| II. The database guards data, the application guards access | Pass. One open request per target, final decisions, append-only decisions and versions, complete and consistent item marks, valid regrade chains, the effect of each exception and the attempt limit are the database's (R9 to R12, R7). The services decide who may act (responsible lecturer, owner student) and the rules the database leaves to them: the 7-day period, "a closed assessment needs a make-up window", "the result of a cancelled attempt is not corrected" (rule `results_attempt_finalized` refuses only an attempt in progress), and, since 5 Dec 2026, "no review request for an attempt of a cancelled assessment" (G4) and "no time extension or extra attempt in a closed class" (G11); the last two are listed under Complexity Tracking. Refusals are mapped by rule id. |
| III. Simplicity first | Pass. No new dependency. One shared correction function for review and regrade. Exceptions are plain inserts; their effects are the existing triggers. No job, no queue. |
| IV. Think before coding | Pass. Assumptions in the spec; decisions and rejected alternatives in research.md; open questions below. |
| V. Surgical changes | Pass. Outside the new files: one changed loader in the grading of feature 008 (`grading-input.ts`, D6), one more field in the student's list of feature 007 (T065), the flag `automatic` of the submission of feature 007 and its use on the exam screen (D8, T068, T069), additions to three pages of feature 009, one line in `app/router.tsx`, `rule-messages.ts`, two SQLSTATEs and the Prisma code P2028 in `ruleIdOf` (`db-error.ts`, "Lock order"), the seed, `factories.ts`. |
| VI. Goal-driven, test-first work | Pass. Every scenario maps to a test (tasks.md, last table); every rule has an allowed and a refused case; access is tested per role. |

Re-check after design: no violation. Complexity Tracking lists the two rules of 5 Dec 2026 that only the application keeps.

## Project Structure

### Documentation (this feature)

```text
specs/010-review-regrade-exceptions/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md, tasks.md
├── contracts/api.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
database/seed/seed-data.json               CHANGED: question Q3 version 2 (data-model.md section 8)
backend/
├── scripts/seed.ts                        CHANGED: insert the row above
├── src/
│   ├── prisma/rule-messages.ts            CHANGED: messages for the rule ids of this feature (and rule-messages.spec.ts)
│   ├── prisma/db-error.ts                 CHANGED: ruleIdOf maps SQLSTATE 40P01 and 40001 and Prisma P2028 to concurrent_change (and db-error.spec.ts; "Lock order")
│   ├── results/
│   │   ├── results.module.ts              CHANGED: classes below (imports PolicyModule, NotificationsModule since feature 009)
│   │   ├── result-locks.ts                lockAssessmentResults(tx, assessmentId), RESULTS_LOCK_SPACE ("Lock order"; shared with feature 009, whose T021 may write it first)
│   │   ├── review-window.ts               REVIEW_WINDOW_DAYS = 7; reviewDeadline(firstPublishedAt)
│   │   ├── review-requests.controller.ts  ReviewRequestsController
│   │   ├── review-requests.service.ts     ReviewRequestsService
│   │   ├── result-correction.service.ts   ResultCorrectionService ("Correct score")
│   │   ├── regrades.controller.ts         RegradesController
│   │   ├── regrade.service.ts             RegradeService
│   │   ├── marking-basis.ts               effectiveMarkingVersions, loadVersionKey, translateAnswer
│   │   ├── grading-input.ts               CHANGED (feature 008): keys of the effective marking versions; answers translated by position
│   │   ├── dto/request-review.dto.ts, decide-review.dto.ts, list-review-requests.dto.ts, regrade.dto.ts
│   │   └── *.spec.ts
│   └── attempts/
│       ├── attempts.module.ts             CHANGED: classes below (it already imports AuthModule, PolicyModule, NotificationsModule)
│       ├── attempts.service.ts            CHANGED (feature 007, T065): toStudentAssessments passes the caller's open make-up window; (T068) submit passes `automatic`
│       ├── attempt-views.ts               CHANGED (feature 007, T065): toStudentAssessment returns state open and makeupUntil for it
│       ├── attempts.controller.ts         CHANGED (feature 007, T068): submit takes the body SubmitAttemptDto
│       ├── attempt-statements.ts          CHANGED (feature 007, T068): finalizeAttempt(db, attemptId, { automatic }) (D8, last list)
│       ├── exceptions.controller.ts       ExceptionsController
│       ├── exceptions.service.ts          ExceptionsService
│       ├── dto/record-exception.dto.ts
│       ├── dto/submit-attempt.dto.ts      automatic?: boolean (feature 007's endpoint, T068)
│       └── exceptions.service.spec.ts
└── test/
    ├── helpers/factories.ts               CHANGED: createReviewRequest(db, options), createQuestionVersionOf(db, options) (a further approved version of an existing question; optional type and number of options)
    ├── prisma/seed.api-spec.ts            CHANGED: expects Q3 version 2
    ├── results/
    │   ├── review-requests.api-spec.ts, review-decisions.api-spec.ts
    │   ├── regrades.api-spec.ts, regrade-later-attempts.api-spec.ts
    │   ├── result-locks.api-spec.ts       publication of feature 009 and regrading in both orders (T070)
    │   └── review-regrade-roles.api-spec.ts
    └── attempts/
        ├── exceptions-extension.api-spec.ts, exceptions-extra-attempt.api-spec.ts
        ├── exceptions-cancellation.api-spec.ts, exceptions-roles.api-spec.ts
        └── my-assessments.api-spec.ts     CHANGED (feature 007, T065): cases "make-up window"
frontend/src/
├── app/router.tsx                         CHANGED: adds the new `classRoutes` of features/attempts to the class tabs
├── features/results/                      (folder of feature 009)
│   ├── routes.tsx                         CHANGED: `classRoutes` entries "Review requests" (tab) and RegradePage (not a tab)
│   ├── api.ts                             CHANGED: types and hooks of this feature
│   ├── MyResultPage.tsx                   CHANGED: mounts ReviewPanel
│   ├── ReviewPanel.tsx                    review panel (period, own requests, "Request a review")
│   ├── RequestReviewDialog.tsx
│   ├── ReviewRequestsTab.tsx              class tab for lecturers
│   ├── DecideReviewDialog.tsx
│   ├── ClassResultsPage.tsx               CHANGED: links "Regrade a question", "Exceptions", "Cancel attempt"
│   ├── AttemptResultPage.tsx              CHANGED: cause label "Regrade" in the versions table, if not shown yet
│   ├── RegradePage.tsx                    questions of the assessment, key in use, candidate versions, decisions so far
│   └── ReviewPanel.test.tsx, RequestReviewDialog.test.tsx, DecideReviewDialog.test.tsx, RegradePage.test.tsx   client unit tests (Vitest)
└── features/attempts/
    ├── routes.tsx                         CHANGED: new export `classRoutes` with ExceptionsPage (not a tab)
    ├── api.ts                             CHANGED: types and hooks for exceptions; `makeupUntil` in StudentAssessment (T065); `useSubmitAttempt` sends `automatic` (T069); `useAssessmentAttempts` (T049)
    ├── AttemptPage.tsx                    CHANGED (feature 007, T069): automatic submission with `automatic: true`; 409 `deadline_extended` keeps the attempt open
    ├── MyAssessmentsPage.tsx              CHANGED (feature 007, T065): "Make-up attempt until …"
    ├── ExceptionsPage.tsx                 list and "Record exception"
    ├── RecordExceptionDialog.tsx
    ├── RecordExceptionDialog.test.tsx     client unit test (Vitest)
    └── AttemptPage.test.tsx               CHANGED (feature 007, T067): case "deadline_extended"
e2e/
├── helpers/seed.ts                        CHANGED: name of Q3 version 2
└── tests/review-request.spec.ts, regrade.spec.ts, exceptions.spec.ts
```

**Structure Decision**: review requests, corrections and regrading in module `results` (the architecture's list for BP5), exceptions in module `attempts` (the architecture's list for BP4), each with the client folder of the same name. The exceptions page is reached from the results page of feature 009 by a link, not by an import (client rule: a feature folder imports only `shared`).

## Design decisions

### D1. Design classes and the messages of Sequence 6

Sequence 6 puts `requestReview` and `decide` on `ResultsController` and `requestReview`, `decideReview` on `ResultsService`, and calls these names provisional. This plan moves them to classes of their own so that `results.service.ts` of feature 009 does not grow past one concern. "Sequence 6" in this section is the picture of 12 Nov 2026. On 1 Dec 2026 the diagrams were redrawn from the plans: the review request and its decision are now Sequence 10 (`docs/design/sequence-diagram.md`, section 10), with the classes of this plan, so the deviations below are now on the picture.

| Class | Operations of Sequence 6 | Added |
|---|---|---|
| `MyResultPage` (feature 009), through its component `ReviewPanel` | `requestReview(reason, item)` | `loadReviewRequests()` |
| `ReviewRequestsTab` (the lecturer's page of part 3; the diagram reuses `ClassResultsPage`) | `decide(requestId, decision, note)` | `load(status)` |
| `ReviewRequestsController` | `requestReview(attemptId, dto)`, `decide(requestId, dto)` (on `ResultsController` in the diagram) | `listForAttempt(attemptId)`, `listForClass(classId, query)` |
| `ReviewRequestsService` | `requestReview(attemptId, dto, student)`, `decideReview(requestId, dto, actor)` (on `ResultsService` in the diagram) | `listForAttempt(attemptId, user)`, `listForClass(classId, actor, query)` |
| `ResultCorrectionService` | "create Result version n+1 (reason, item marks)" inside the decide transaction; Class Diagram 3: `Result.correct(reason)` | `correct(tx, input): CorrectionOutcome` |
| `RegradesController` | not drawn | `listForAssessment(assessmentId)`, `listOptions(itemId)`, `regrade(assessmentId, dto)` |
| `RegradeService` | not drawn; Class Diagram 3: `RegradeDecision.apply()` | `listForAssessment(assessmentId, actor)`, `listOptions(itemId, actor)`, `regrade(assessmentId, dto, actor)` |
| `ExceptionsController` | not drawn | `listForAssessment(assessmentId)`, `record(assessmentId, dto)` |
| `ExceptionsService` | not drawn; Class Diagram 3: `Attempt.cancel()` | `listForAssessment(assessmentId, actor)`, `record(assessmentId, dto, actor)` |
| `ClassPolicy` | `isResponsibleLecturer(actor, classId)` | uses `classRoleOf(user, classId)` of feature 002 |
| `NotificationsService` | "notify student" | `notify(tx, event, recipientIds)` of feature 006; `event` is a `NotificationEvent` `{ eventType, entityType, entityId, payload, actorId }` |

Deviations from Sequence 6, each for a stated reason:

1. **No "NotificationEvent for the lecturer"** when a request is filed: decided on 14 Nov 2026 (question D9; spec FR-006); `notification_event_type` has no value for it either.
2. **A refused request answers 409 with a code**, not 422 (the endpoint table under the diagram is an illustration; `specs/README.md` fixes 409).
3. **"findMany(ReviewRequest, open, same target)" is not a query**: the unique index `uq_review_requests_open` refuses the duplicate (Constitution II). Only the time of the first publication is read, for the 7-day check.
4. **"close request as accepted" comes before "create Result version"** in the transaction: the conditional update of the request (`status = 'open'`) is the lock that stops two decisions at once.
5. **`ReviewRequest.withdraw()`** of Class Diagram 3 is not built (decided 14 Nov 2026, question D10).

### D2. Who may do what

| Operation | Check |
|---|---|
| `requestReview`, `listForAttempt` as a student | `@CurrentUser` holds STUDENT and the attempt's `enrollments.student_id` is the caller; a published result version exists (`v_published_results`). Otherwise `notAllowed()`, the same for a foreign, an unknown and an unpublished attempt. The enrollment status is not checked (BR2) |
| `listForAttempt` as a lecturer, `listForClass`, `RegradeService.listForAssessment`, `ExceptionsService.listForAssessment` | `classRoleOf(actor, classId)` is `responsible` or `supporting` |
| `decideReview`, `regrade`, `listOptions`, `record` | `isResponsibleLecturer(actor, classId)`; the class comes from the request's attempt, the assessment, or the item's assessment. Otherwise `notAllowed()`, also for an unknown id |

An Admin without teaching assignment fails every check (BR12).

### D3. Review requests (`ReviewRequestsService`)

`review-window.ts`: `REVIEW_WINDOW_DAYS = 7`; `reviewDeadline(firstPublishedAt) = firstPublishedAt + 7 × 24 h`.

Start of the period (decided 14 Nov 2026, questions D7 and D8; changed from the draft): `firstPublishedAt` is the earliest `results.published_at` among the result versions of the attempt, read with one aggregate, `SELECT min(published_at) FROM results WHERE attempt_id = $1 AND published_at IS NOT NULL` (through Prisma: `results.aggregate({ _min: { published_at: true }, where: { attempt_id, published_at: { not: null } } })`). The view `v_published_results` is not used for this, because it returns the latest published version; it is still what D2 uses to know that the student has a published result. A corrected version (review or regrade) gets a later `published_at` and therefore never moves the minimum; `published_at` cannot be changed or removed once set (rule `results_published_once`) and result rows are never deleted, so the deadline of an attempt is fixed from its first publication on. The database does not check the period (comment of rule R11: the 7-day limit is left to the service); `trg_review_requests_guard` only requires a submitted attempt with at least one published result version.

What the student sees after a correction, with the first publication on day 0:

| Corrected version published | `reviewDeadline` | Result page | A new request |
|---|---|---|---|
| on day 6 (accepted review or regrading) | unchanged: day 0 + 7 × 24 h | new total, "Corrected", "You can request a review until <the same date as before>." | accepted until day 0 + 7 × 24 h, also about the corrected version; refused from that moment on |
| on day 8 (regrading, or decision of a request filed in time) | unchanged, already past | new total, "Corrected", "The review period has ended.", no "Request a review" button | 409 `review_window_closed` |

`requestReview(attemptId, { assessmentItemId?, reason }, student)`, one transaction:

1. Ownership and published version (D2).
2. Read the row of the attempt's assessment with `SELECT … FOR SHARE`, so that a cancellation at the same moment is seen in its new state. `status <> 'published'` → `ruleRefused('assessment_not_published', 'This assessment was cancelled. A review cannot be requested.')` (decided 5 Dec 2026, G4: nothing more of a cancelled assessment is published, also of an original that was cancelled because its replacement was published). The assessment of a published result is either `published` or `cancelled`, so the message names the cancellation. This step comes after step 1, so that a foreign or unknown attempt still answers `not_allowed` and tells nothing, and before the period, so that the reason given is the cancellation.
3. `DbClock.now() >= reviewDeadline(firstPublishedAt)` → 409 `review_window_closed` "The review period of 7 days after the first publication of the result has ended."
4. `assigned_to` = `lecturer_id` of the current responsible assignment of the class (`teaching_role = 'responsible'`, `valid_to IS NULL`), or NULL when the class has none.
5. Insert `review_requests` (`attempt_id`, `assessment_item_id` or NULL, `reason`, `assigned_to`; `status` stays `open` by default; `submitted_at` by the database default).
6. The database may refuse: `uq_review_requests_open` (same target already open), `review_requests_published_result` (attempt not `submitted` or `auto_submitted`, that is cancelled), `review_requests_item_in_assessment` (the item is not of this attempt's assessment). Mapped to 409 with their messages. The refusal of a cancelled attempt is the database's; the service adds no check of its own for it (decision E1: the result of a cancelled attempt is not eligible for a review request).

No notification and no audit row: the request is the student's own record, NFR7 lists changes by staff, and the lecturer is not notified of a new request (decided 14 Nov 2026, question D9).

`listForAttempt(attemptId, user)`: for the owner student or a lecturer of the class: `{ reviewDeadline, windowOpen, assessmentCancelled, requests }`, requests newest first, each with the version it led to (`results.review_request_id`). `reviewDeadline` is `reviewDeadline(firstPublishedAt)` as above and `windowOpen` is `DbClock.now() < reviewDeadline`; both are the same before and after a correction. `assessmentCancelled` is `assessments.status = 'cancelled'` (decided 5 Dec 2026, G4); the panel offers no "Request a review" when it is true.

`listForClass(classId, actor, { status?, page, limit })`: requests whose attempt belongs to an assessment of the class, with student, assessment title, item position; ordered by `submitted_at` descending.

### D4. Decision (`ReviewRequestsService.decideReview(requestId, dto, actor)`)

DTO: `decision` `accepted` or `rejected`; `note` 1–2,000 characters; `itemMarks`: array of `{ assessmentItemId, awardedMark }`, required and not empty for `accepted`, forbidden for `rejected`; `awardedMark` a number ≥ 0 with at most two decimals; no item twice; `baseVersionNo`: an integer ≥ 1, required for `accepted`, forbidden for `rejected`: the number of the result version whose marks the lecturer saw in the dialog (D9).

One transaction, run with `this.prisma.$transaction(work, { timeout: 30_000 })` (Performance Goals; plan review of 5 Dec 2026, second round):

1. Load the request with attempt, assessment and class; `isResponsibleLecturer`, else `notAllowed()`.
2. `accepted` only: `lockAssessmentResults(tx, assessmentId)` ("Lock order", step 3), then read the attempt row again with `SELECT status FROM attempts WHERE id = $1 FOR SHARE` (step 4); `cancelled` → 409 `attempt_cancelled` with its message (decision E1: the result of a cancelled attempt does not count and is not corrected; the database would accept the new version, because rule `results_attempt_finalized` refuses only an attempt in progress). A cancellation that commits while the acceptance waits for the lock is seen here (plan review of 5 Dec 2026). A rejection takes neither lock and is allowed for a cancelled attempt.
3. `updateMany({ where: { id, status: 'open' }, data: { status, decided_by: actor.id, decision_note: note } })`; count 0 → 409 `review_requests_final` (the id of the database rule for a decided request). The trigger sets `closed_at`.
4. `accepted`: `ResultCorrectionService.correct(tx, { attemptId, changes: itemMarks, baseVersionNo, basis: 'review', reviewRequestId, reason: note, actor })`. When the current version is no longer `baseVersionNo` (a regrading or another acceptance came first), `correct` answers 409 `result_changed` (D5 step 1); the transaction rolls back, so the request stays `open`, and no notification and no audit row are written. When the acceptance comes first, a regrading that waited for the results lock then creates the next version from the corrected one (D7 step 5; spec, edge case "Decisions and a regrading at the same moment").
5. Notify the student: `review_decision`, `entityType` `'review_request'`, `entityId` = request id, payload `{ title: assessment.title, classId, attemptId, decision }`, `actorId` = `actor.id`.
6. Audit rows (D10): `review_request.decide` (`entity_type` `review_request`, old `{ status: 'open' }`, new `{ status }` plus `result_id` when accepted, `reason` = note) and, when accepted, `result.correct` (D5).

The review period is not checked here: a request filed in time is decided whenever the lecturer gets to it (spec, AC-010-US2-11). Nor is the state of the assessment: a request that was sent before its assessment was cancelled is decided as usual, as in a closed class, because a decision corrects a result and is not a new publication (decided 5 Dec 2026, G4; spec AC-010-US2-12). An acceptance publishes its version at once when the replaced version was published (D5 step 3; decided 14 Nov 2026, question D13); that publication does not move `reviewDeadline` (D3).

### D5. Correct score (`ResultCorrectionService.correct(tx, input)`)

Input: `attemptId`; `changes`: `{ assessmentItemId, awardedMark, markingVersionId? }[]`; `baseVersionNo` (review only: the version the lecturer saw); `basis` `'review'` or `'regrade'`; `reviewRequestId` or `regradeDecisionId`; `reason`; `actor` (the `CurrentUser` of feature 002, with `id` and `ip`); `requireChange` (true for a review).

The caller holds the results lock of the assessment and has read the attempt row `FOR SHARE` ("Lock order"), so no publication of feature 009, other correction or regrading of the same assessment runs between step 1 and step 4.

1. Read the current version (highest `version_no`) of the attempt with its `result_item_marks`. None → 409 `result_not_graded`. `baseVersionNo` given and not the `version_no` of the current version → `ruleRefused('result_changed', 'The result was changed. Reload the page.')` (plan review of 5 Dec 2026; SRS UC-53, exception 6b). Every result row has `status = 'graded'`: no code writes `results.status = 'cancelled'` (decision E1), so the status is not tested. `correct` is never called for a cancelled attempt: `decideReview` refuses the acceptance first (D4 step 2) and `regrade` selects only `submitted` and `auto_submitted` attempts (D7 step 5), both after reading the attempt row `FOR SHARE` under the results lock.
2. Every `assessmentItemId` of `changes` must be an item of the attempt's assessment, that is one of the items of the current marks; otherwise → `ruleRefused('result_item_marks_valid', …)` with the message of `rule-messages.ts`, before anything is written (plan review of 5 Dec 2026). New marks = the current marks with the changed items replaced (`marking_version_id` replaced only when given). `requireChange` and no `awarded_mark` differs → 409 `review_no_change` "An accepted review must change at least one mark."
3. Insert `results`: `attempt_id`, `version_no` + 1, `status` `graded`, `total_marks` = sum, `basis`, the link column, `change_reason` = reason, `created_by` = actor; `published_by` = actor when the replaced version has `published_at` (the trigger then sets `published_at` at insert), else NULL (spec FR-011).
4. Insert one `result_item_marks` row per item of the assessment.
5. `tx.audit_logs.create`: `action` `result.correct`, `entity_type` `result`, `entity_id` = the new row, old `{ result_id, version_no }`, new `{ version_no, basis }`, `reason`. No mark (feature 012, D4). A regrade writes one `regrade.decide` row instead of one `result.correct` per attempt (D7), so `correct` takes a flag `audit` that the regrade sets to false.
6. Return `{ previous: { id, versionNo, totalMarks, published }, created: { id, versionNo, totalMarks, published } }`.

The database checks the rest: a mark above the item's maximum → `result_item_marks_valid` (an item of another assessment is refused by step 2 with the same id and message, and the rule stays the guard); two corrections of one attempt at the same moment → `uq_results_version` (not reached through this feature, which takes the results lock first); completeness and the total at COMMIT → `results_marks_consistent` (never reached when step 4 is right).

### Lock order

Added by the plan review of 5 Dec 2026 and rewritten by its second round, so that one order holds for every path of features 009 and 010 and fits the paths that exist since Sprints 1 and 2.

**The results lock.** Every operation that **creates a result version or publishes results of an assessment** takes one transaction lock per assessment: `lockAssessmentResults(tx, assessmentId)` in `backend/src/results/result-locks.ts`, which runs `SELECT pg_advisory_xact_lock(RESULTS_LOCK_SPACE, hashtext($1::uuid::text))` with the id as `$1` (the two-key form, with a constant of the same file, so it never meets the one-key lock of `users.service.ts`; the lock ends with the transaction). The id is cast to `uuid` before it is hashed, so one assessment always gives one key: the id of a route is checked by `ParseUUIDPipe` but not rewritten and may come in capitals, while feature 009 passes the id it read from the database (second round). This feature creates the file and feature 009 uses it; whichever of 010 T020 and 009 T021 is coded first writes it, with this signature. The lock is taken by:

- the publication of results of feature 009 (its plan.md D4 step 1, before step 2 locks the attempts and chooses the current versions);
- the acceptance of a review request (D4 step 2);
- a regrading (D7 step 2).

It is not taken by the first grading of feature 008 (that one is held back by the item lock of D7 step 2), by the save or the submission of an attempt, nor by an exception (D8).

**The order.** Each path of features 009 and 010 takes the locks it needs in this order and leaves out the others:

0. the student's row of `enrollments`, `FOR NO KEY UPDATE`: an exception only (D8, all three types). The change of an enrollment status locks this row before the class row (below), so an exception does the same;
1. the row of `classes`, `FOR SHARE`, where the path checks that the class is not closed (009 D4 and D8, 010 D8);
2. the row of `assessments`, `FOR SHARE`, where the path checks the state of the assessment, kept to the end of the transaction (009 D4 and 010 D3, D7 and D8; the releases of 009 D8 take it `FOR NO KEY UPDATE` at once, because they update it (plan review of 9 Dec 2026)). A cancellation of the assessment updates this row: it waits for the path, and a path that comes after it reads `cancelled`;
3. the results lock of the assessment (009 D4, 010 D4 and D7);
4. rows of `attempts`: `FOR SHARE` in the order of `id` (009 D4 step 2, 010 D4 and D7), or the one attempt of an exception, `FOR UPDATE` (D8 step 5) or `FOR NO KEY UPDATE` (trigger `exception_attempts_guard`);
5. rows of `assessment_items`: the regraded item `FOR NO KEY UPDATE` (D7 step 2); the items of the assessment `FOR SHARE` in the order of `id` in `loadGradingInput` (T031);
6. rows of `results` (the insert of a version, or the update of a publication). The other rows these paths write are new rows (`regrade_decisions`, `result_item_marks`, the exception rows, notifications, audit rows), except the row of a review request (D4 step 3), which only the decisions of that request write; a rejection takes no other lock of this list.

The check of the responsible lecturer (`ClassPolicy.classRoleOf` reads the teaching assignments without a lock) that decides is made inside the transaction after the class row was read `FOR SHARE` (step 1): a change of the responsible lecturer holds the class row, so it either commits first and the check sees the new lecturer, or waits for this path. The same rule holds for D8, the only operation of this feature that reads the class row (step 1): its check of the responsible lecturer is made again inside the transaction after the class row `FOR SHARE` (plan review of 9 Dec 2026, second round); a check before the transaction may stay for the early 403, but it does not decide (plan review of 9 Dec 2026).

One exception, kept from the first round: D7 takes its item (step 5) right after the results lock (step 3) and before it reads the attempts (step 4). The first grading does not take the results lock, so the item lock must be held before the attempts are chosen (G31, D7 step 2). This closes no cycle: the first grading holds no lock of steps 0 to 4 when it waits for the item, and every other path that locks attempts and items here waits for the results lock first.

**A property of PostgreSQL used below.** A `FOR SHARE` request waits only for a transaction that holds the row with a stronger lock (`FOR NO KEY UPDATE`, `FOR UPDATE`, an update); beside other share locks it is granted at once, also while a writer waits for the row. No path of 009 or 010 holds a row of `classes` or `assessments` with a stronger lock while it waits for another lock: the one path that locks such a row, a release of 009 D8, takes the assessment row `FOR NO KEY UPDATE` as its last lock, after the class row `FOR SHARE` (plan review of 9 Dec 2026).

**The paths that exist, checked against this order.** Every path that locks rows of two or more of the tables above, found on 5 Dec 2026 with a search for `FOR SHARE`, `FOR UPDATE`, `FOR NO KEY UPDATE` and `UPDATE` in `backend/src` and in the triggers of `database/02_business_rules.sql`:

| Path | Its locks, in order | Why no cycle with the paths of 009 and 010 |
|---|---|---|
| Change of an enrollment status: `EnrollmentsService.changeStatus` (`enrollments.service.ts:162`, `:179`) | enrollment `FOR NO KEY UPDATE` → `UPDATE enrollments`, whose trigger `enrollments_exclusive` locks the class `FOR NO KEY UPDATE` (`02_business_rules.sql:205`) | Steps 0 → 1. D8 takes the enrollment before the class, so the two meet at the enrollment, and the one that waits there holds no class row. With D8 taking the class first (the first round) they waited for each other (T038 "enrollment status changed at the same moment"). No other path of 009 or 010 locks an enrollment. |
| Start of an attempt: `insertAttempt` (`attempt-statements.ts:44`), triggers `attempts_guard` (`02_business_rules.sql:782`, `:788`) and `attempts_apply_extensions` | enrollment and class `FOR SHARE` (one statement, `FOR SHARE OF e, c`) → assessment `FOR SHARE` → the new attempt row → `exception_attempts` (the new attempt `FOR NO KEY UPDATE`, then its `deadline_at`) | Steps 0, 1, 2, 4. Only share locks on the enrollment, the class and the assessment: it meets D8 at the enrollment, and a path that holds the class or the assessment `FOR SHARE` never blocks it. The attempt is a new row that no other path can hold. |
| Roster import (`roster-import.service.ts:116`) and the operations on teaching assignments (`lockClass`, `classes.service.ts:66`) | class `FOR NO KEY UPDATE` → insert of a new enrollment or of a teaching assignment (their triggers lock the same class row again) | They write only new rows after the class (`enroll` skips an enrollment that exists), so they never wait for an enrollment that D8 holds. A path of 009 or 010 waits for them at step 1 and holds nothing they want. |
| Closing a class: `ClassesService.changeStatus` (`classes.service.ts:393`) | `UPDATE classes`, one row (the deferred trigger locks the same row) | One row: it waits for the share locks of step 1 and holds nothing else. |
| Cancellation of an assessment: `AssessmentsService.cancel` (`assessments.service.ts:475`) | `UPDATE assessments`, one row (for `published → cancelled` the trigger `assessments_guard` locks nothing else) | One row: it waits for the share locks of step 2 and holds nothing else; D3, D7, D8 and 009 D4 then read `cancelled`. |
| Publication of an assessment: `AssessmentsService.publish` (`assessments.service.ts:357`); publication of a replacement with the cancellation of its original (006 plan D5 step 3, story 5 of Sprint 3) | `UPDATE assessments` of the published one → trigger: class `FOR SHARE` (`02_business_rules.sql:601`) → for a replacement, `UPDATE assessments` of the original | The class comes after the assessment, against steps 1 → 2, but only `FOR SHARE`, which no path of 009 or 010 blocks. It waits for the original only until the paths that hold that row `FOR SHARE` commit; those never wait for the replacement, which they could only read in a state other than `published` and refuse. |
| Changes of a draft or of an exam in approval: `updateDraft` (`assessments.service.ts:231`), `recordExamWindow` (`:429`), `submitForApproval` (`assessment-approvals.service.ts:62`), `withdraw`, `returnToDraft`, the decision of the lead lecturer | the assessment `FOR UPDATE` or updated, and `assessment_approvals` (its trigger: the assessment `FOR SHARE`) | They hold an assessment that is not published. A path of 009 or 010 waits for it at step 2, holding at most steps 0 and 1, which these paths never ask for, and then refuses it. |
| Changes of the items: `updateItem`, `removeItem`, `reorderItems` (`assessments.service.ts:319`) | the item written, or every item of the assessment `FOR UPDATE` in the order of `id` (reorder) → trigger `assessment_items_guard`: the assessment `FOR SHARE` (`02_business_rules.sql:689`), which refuses any change of an assessment that is not a draft | Items before the assessment, against 2 → 5, but the assessment only `FOR SHARE`. On a published assessment the trigger refuses them, so a path that waits for their item locks (the foreign key of `result_item_marks` takes `FOR KEY SHARE` on every item of the assessment) waits only until that refusal. T031 reads the items `FOR SHARE` in the order of `id`, the order of `reorderItems`, so a first grading and a reorder wait for each other without a cycle. One case remains, below. |
| Save of an answer: `upsertResponse` (`attempt-statements.ts:70`), triggers `responses_guard` (`02_business_rules.sql:883`) and `response_options_guard` (`:943`) | attempt `FOR SHARE` → assessment `FOR SHARE` → `responses` (attempt `FOR SHARE` again; item `FOR KEY SHARE` by the foreign key) | The attempt comes before the assessment, against 2 → 4, but both are share locks, which a path of 009 or 010 holding the assessment never blocks. `FOR KEY SHARE` does not conflict with the `FOR NO KEY UPDATE` of D7 (T029 "save not held up"). |
| Submission: `finalizeAttempt` (`attempt-statements.ts:102`); the job of automatic submissions: `finalizeOverdue` (`:126`) | attempt `FOR UPDATE` (the job: `SKIP LOCKED`, then the assessments `ORDER BY id`) → assessment `FOR SHARE` → `UPDATE attempts` | The attempt comes before the assessment, against 2 → 4. The submission asks the assessment only `FOR SHARE`, granted beside the share locks of 009 and 010, so it never waits for them: a path of 009 or 010 may wait for its attempt, never the other way round. It waits only for a cancellation that holds the assessment row, and that one holds nothing else. |
| Cancellation of the attempts of a cancelled assessment: `cancelForCancelledAssessment` (`attempt-statements.ts:154`) | `UPDATE attempts` in progress (the assessment read without a lock) | One table. The paths of 009 and 010 lock submitted attempts only, or refuse a cancelled assessment at step 2. |
| First grading: `GradingService.grade` (`grading.service.ts:29`), with `loadGradingInput` changed by T031 | the attempt and its results read without a lock → items `FOR SHARE` in the order of `id` → insert of `results` and `result_item_marks` | Steps 5 → 6. It holds no lock of steps 0 to 4 when it waits for the item of D7. |
| Releases of responses and answers of feature 009 (its plan.md D8) | class `FOR SHARE` → assessment `FOR NO KEY UPDATE` (009 D8 step 2; was `FOR SHARE` in the first text of this table, corrected (plan review of 9 Dec 2026)) → `UPDATE assessments` | Steps 1 → 2, with the assessment row locked for writing at once as the last lock: it waits until the paths that hold that row `FOR SHARE` commit and holds nothing they want (with an extra attempt of D8: T039 "answers released at the same moment"). Two releases of the same assessment run one after the other. |

Not covered by this order (reported with the second round): PostgreSQL ends one of the two transactions with `40P01`, which the safety net answers with 409 `concurrent_change`. (Two releases of feature 009 D8 for the same assessment no longer wait for each other: 009 D8 step 2 locks the assessment row `FOR NO KEY UPDATE` at once.)

- a regrading (D7) or an acceptance (D4) and a request to reorder the items of the same published assessment (`reorderItems` of feature 006, which the client offers for a draft only, and which locks the items before its trigger checks the state of the assessment): the reorder locks the items `FOR UPDATE` in the order of `id` and stops at an item that the other holds (the item of D7 `FOR NO KEY UPDATE`, or an item whose mark the other already inserted, `FOR KEY SHARE`), while the item marks that the other still inserts need `FOR KEY SHARE` on items the reorder already holds. The reorder would be refused anyway (`assessment_items_locked`).

**Safety net.** `ruleIdOf` of `backend/src/prisma/db-error.ts` also maps SQLSTATE `40P01` (deadlock) and `40001` (serialization failure), and the Prisma code P2028 (an interactive transaction that ran past its limit, Performance Goals), to the id `concurrent_change`, so they answer 409 "Another change was saved at the same moment. Reload the page and try again." and never 500 (T002). Nothing is retried automatically. The mapping is shared by all features, so its message names no record: a deadlock elsewhere also answers this 409 instead of 500. `result_changed` is never answered for these errors: it is answered only for an acceptance whose `baseVersionNo` is no longer the current version (D5 step 1).

### D6. One marking rule, and the effective marking version

Feature 008 owns the marking rule and this feature calls it unchanged. As built in Sprint 2:

- `gradeItem(key: FrozenKey, answer: Answer, maxMark: Prisma.Decimal): Prisma.Decimal` in `backend/src/results/grading.rules.ts`. `FrozenKey` is `{ questionType: 'single_choice' | 'true_false', correctOptionId }`, `{ questionType: 'fill_blank', acceptedAnswers, caseSensitive, normalizeWhitespace }` or `{ questionType: 'multiple_choice', correctOptionIds }`. `Answer` is `{ selectedOptionId, textAnswer, selectedOptionIds }` or `undefined` for a question without a response. Single choice and true/false: `answer.selectedOptionId === key.correctOptionId`; multiple answers: the set `answer.selectedOptionIds` equals the set `key.correctOptionIds`, an empty selection scores 0; fill in the blank: `matchesAccepted(textAnswer, key)`.
- `loadGradingInput(tx, attemptId): Promise<GradingEntry[]>` in `backend/src/results/grading-input.ts`. A `GradingEntry` is `{ itemId, maxMark, versionId, key, answer }`: the item, the key of its delivered version, and the response read from `responses` and, for the ticked options of a multiple-answer question, from `response_options`.
- `GradingService.grade(attemptId)` in `backend/src/results/grading.service.ts` writes version 1 and stores `entry.versionId` as `marking_version_id` of each item mark.

The plan of 008 names `gradeItem` and `loadGradingInput` as what a regrade re-uses (its D6).

`gradeItem` compares option ids. A corrected version has option rows of its own, so an answer must be translated before it is marked against another version. `marking-basis.ts` holds the three small pieces:

- `effectiveMarkingVersions(tx, assessmentId): Map<assessmentItemId, questionVersionId>`: for each item the `to_question_version_id` of its latest `regrade_decisions` row (`decided_at DESC, id DESC`), else the item's `question_version_id`.
- `loadVersionKey(tx, questionVersionId): { key: FrozenKey; options: { id, position }[] }`: the key of one version and its options with their positions. The key is built by the function that builds it for the first grading (`frozenKey` of `grading-input.ts`, which T031 exports), not by a second copy.
- `translateAnswer(answer: Answer, deliveredOptions, markingOptions): Answer`: replaces `selectedOptionId` and every id of `selectedOptionIds` by the id of the marking version's option at the same `position`; no selection stays no selection; `textAnswer` is returned unchanged; `undefined` stays `undefined`.

Regrade: mark = `gradeItem(loadVersionKey(to).key, translateAnswer(answer, options of the delivered version, options of to), item.max_mark)`, with `answer` the stored response in the option ids of the delivered version. The regrade does not read responses on its own: once the decision row is inserted (D7 step 4), the changed `loadGradingInput` returns exactly this for the regraded item (the key of `to`, the answer translated from the delivered version, `versionId` = `to`), so `regrade` takes the item's entry from `loadGradingInput(tx, attemptId)` and calls `gradeItem(entry.key, entry.answer, entry.maxMark)`. The first grading and the regrading share one path.

First grading (spec FR-015): `loadGradingInput` of feature 008 is changed so that an item with a regrade decision gets the key of its effective version, its answer translated in the same way, and that version as `versionId` of its entry. `GradingService.grade` already stores `entry.versionId`, so `grading.service.ts` is not changed. Without a decision the input is exactly what it is today, so no test of feature 008 changes. Marks stay `Decimal` values as in feature 008 (its D5); totals are summed with `Decimal.add`.

**Where the corrected version comes from.** An approved version, its options and its accepted answers never change (database rule R4), and the items of an assessment that is no longer a draft never change (rule `assessment_items_locked`). A wrong key is therefore corrected in the question bank with what feature 005 built: a lecturer with the author permission saves a new version of the same question (`POST /api/questions/:questionId/versions`, `QuestionsService.addVersion`), and another lecturer with the manage permission approves it (`POST /api/question-versions/:versionId/approve`, `QuestionsService.approve`). The type of a question is fixed by its version 1, so the new version always has the type of the delivered one; only its number of options can differ. Approving a new version does not retire the earlier one. The regrading decision then names the new version as `to`. The database accepts only a `to` with status `approved` (rule `regrade_decisions_versions`), so a version that was retired with story 4 of feature 005 before the regrading cannot be chosen; a version that is retired after the regrading stays the marking version.

**Multiple answers.** The question type `multiple_choice` (decision C3 of 14 Nov 2026) exists since the schema change SCR-1 was merged in Sprint 2, and `gradeItem` marks it all or nothing. This feature keeps calling `gradeItem` unchanged; its two helpers cover the type as written above (T063, T064):

- `loadVersionKey` returns `{ questionType: 'multiple_choice', correctOptionIds }` plus `options: [{ id, position }]` as for the other types.
- `translateAnswer` maps every id in `selectedOptionIds` to the id of the marking version's option at the same `position`; an empty selection stays empty.

The check "same question type and same number of options" (D7 step 3) covers `multiple_choice` like `single_choice` and `true_false`. Nothing else in this feature depends on the type: `ResultCorrectionService`, the review decision (the lecturer types the mark) and the exceptions are the same for every question type.

### D7. Regrading (`RegradeService`)

`listForAssessment(assessmentId, actor)`: `{ items, decisions }`: every item with position, maximum, a short prompt, question type and the version number in use (`effectiveMarkingVersions`); every decision with item position, from and to version numbers, reason, lecturer, time and the number of result versions that carry it.

`listOptions(itemId, actor)`: the version in use and the candidate versions with their keys (contract `VersionKey`): candidates = versions of the same question with `status = 'approved'`, the same `question_type` and, for the types with options (`single_choice`, `true_false`, `multiple_choice`), the same number of options, other than the version in use.

`regrade(assessmentId, { assessmentItemId, toQuestionVersionId, reason }, actor)`, one transaction, run with `this.prisma.$transaction(work, { timeout: 30_000 })` (Performance Goals; plan review of 5 Dec 2026, second round):

1. Item of this assessment and `isResponsibleLecturer`, else `notAllowed()` (read without a lock). Then read the assessment row with `SELECT status FROM assessments WHERE id = $1 FOR SHARE` ("Lock order", step 2), before the results lock is requested, and keep it to the end of the transaction, as the publication of feature 009 does (its D4 step 1): `status <> 'published'` → 409 `assessment_not_published`; this also refuses a cancelled assessment (decided 5 Dec 2026, G4, unchanged). A cancellation of the assessment updates this row: one that committed before, also while this statement waited for the row, is seen here; one that comes later waits for the end of the regrading. Without the lock, a cancellation that committed while the regrading waited for the results lock would not be seen, and the regrading would create, publish and notify versions of a cancelled assessment (plan review of 5 Dec 2026, second round).
2. `lockAssessmentResults(tx, assessmentId)` ("Lock order", step 3): regradings, acceptances and publications of the same assessment run one after the other (plan review of 5 Dec 2026). Then lock the item against a first grading at the same moment: `SELECT id FROM assessment_items WHERE id = $1 FOR NO KEY UPDATE` (a raw statement; the row is not changed). `FOR NO KEY UPDATE` conflicts with the `FOR SHARE` of a first grading but not with the `FOR KEY SHARE` that PostgreSQL takes for a foreign key, so a save of an answer to this item (`responses`) and the item marks of another correction are not held up (changed from `FOR UPDATE` by the plan review of 5 Dec 2026). `loadGradingInput` reads the items of the attempt's assessment `FOR SHARE`, in the order of `id`, before it reads the decisions (T031). A first grading therefore either commits before this lock is granted, and step 5 finds its result, or waits for this transaction and then reads the new decision. Without the lock, an attempt that the grading job marks while the regrading runs would keep the old key and get no new version (proposal of 1 Dec 2026, decided 5 Dec 2026, G31: open question 12).
3. `from` = the item's effective marking version. Load `to`. First: `to` is not a version of the item's question, or not `approved` → `ruleRefused('regrade_decisions_versions', …)` with the message of `rule-messages.ts` (the database rule of step 4 stays the guard). Then: question type differs from the delivered version, or the number of options differs for a type with options → 409 `regrade_version_mismatch`. In this order a version of another question is named as such, whatever its type (quickstart C8), and a version of the right question with another number of options gets `regrade_version_mismatch` (quickstart C12; plan review of 5 Dec 2026).
4. Insert `regrade_decisions` (`assessment_item_id`, `from_question_version_id`, `to_question_version_id`, `reason`, `decided_by`) with `tx.$queryRaw … RETURNING`, and `decided_at` = `statement_timestamp()` of this INSERT, after the locks of step 2 are held: not `DbClock.now()` and not the column default `now()`, which is the start of the transaction, before a wait for the lock (plan review of 5 Dec 2026). The database refuses a wrong version: `regrade_decisions_versions` (not approved or another question), `ck_regrade_decisions_versions` (`to` equals `from`), `regrade_decisions_from_version` (another regrading of the item was recorded in between).
5. The attempts of the assessment with `status` in (`submitted`, `auto_submitted`) that have a result version, read after the locks of step 2 with `SELECT … ORDER BY id FOR SHARE` ("Lock order", step 4); an attempt that is cancelled while this statement waits for its row is left out, because the row is read again in its new state (plan review of 5 Dec 2026). For each of them (decided 14 Nov 2026, question D12: every graded attempt, also when its total does not change): mark = `gradeItem` with the key of `to` and the translated response (D6); `ResultCorrectionService.correct(tx, { attemptId, changes: [{ assessmentItemId, awardedMark: mark, markingVersionId: to }], basis: 'regrade', regradeDecisionId, reason, actor, requireChange: false, audit: false })`. The mark of each attempt comes from D6.
6. For each outcome with `created.published` and `created.totalMarks <> previous.totalMarks`: notify the student `result_corrected`, `entityType` `'attempt'`, `entityId` = attempt id, payload `{ title, classId, assessmentId, attemptId, cause: 'regrade' }`, `actorId` = `actor.id`.
7. One audit row `regrade.decide` (D10): `entity_type` `regrade_decision`, new `{ assessment_item_id, from_question_version_id, to_question_version_id, results_created }`, `reason`.
8. Return `{ decision, resultsCreated, totalsChanged }`.

Attempts in progress and cancelled attempts are skipped; attempts submitted later are covered by D6. A cancelled attempt keeps its result versions as they are and gets no new one, whatever cancelled it: a `cancellation` exception (D8) or the cancellation of its assessment by feature 007 (decision E1).

### D8. Exceptions (`ExceptionsService.record(assessmentId, dto, actor)`, module `attempts`)

DTO (`record-exception.dto.ts`): `type` one of `time_extension`, `extra_attempt`, `cancellation`; `reason` 1–1,000 characters; by type:

| Type | Required | Optional | Forbidden |
|---|---|---|---|
| `time_extension` | `studentCode`, `extraMinutes` (integer 1–600) | – | `scorePolicy`, `effectiveFrom`, `effectiveUntil`, `attemptId` |
| `extra_attempt` | `studentCode`, `scorePolicy` (`highest` or `latest`) | `effectiveFrom` and `effectiveUntil` (both or none; ISO instants; until after from), `attemptId` (the submitted attempt it replaces) | `extraMinutes` |
| `cancellation` | `attemptId` | – | `studentCode`, `extraMinutes`, `scorePolicy`, `effectiveFrom`, `effectiveUntil` |

One transaction, `now` = `DbClock.now()`:

1. Assessment with class, read without a lock; `isResponsibleLecturer`, else `notAllowed()` (the early 403; the check that decides is made again inside the transaction right after the class row `FOR SHARE`, "Lock order" (plan review of 9 Dec 2026, second round)). Then find the enrollment, also without a lock: for `cancellation` the enrollment of the attempt (the attempt must be of this assessment, else `notAllowed()`); otherwise the enrollment of the student with that code in the class of the assessment, any status. Then take the locks in the order of "Lock order" (plan review of 5 Dec 2026, second round), each kept to the end of the transaction:
   - the enrollment row, when one was found: `SELECT id FROM enrollments WHERE id = $1 FOR NO KEY UPDATE` ("Lock order", step 0), for all three types, so that D8 has one order whatever the type. It comes before the class because the change of an enrollment status (`EnrollmentsService.changeStatus`) locks the enrollment and then, through the trigger `enrollments_exclusive`, the class row: with the class first (the first round) the two waited for each other;
   - the class row with `SELECT … FOR SHARE` (step 1), as feature 009 does for a publication (G27), so that a class that is being closed at the same moment is seen in its new state;
   - the assessment row with `SELECT status, kind, close_at, answers_released_at … FOR SHARE` (step 2; the read of the state for G12 and G4, and of `answers_released_at` for step 3; plan review of 5 Dec 2026). A release of answers of feature 009 updates the assessment row, so it either commits first and step 3 sees `answers_released_at`, or waits for this transaction and its trigger then sees the make-up window (`assessments_answers_sittings_open`).

   Then, in this order: `status <> 'published'` → 409 `assessment_not_published` (exceptions only for a published assessment: decided 5 Dec 2026, G12; a cancelled assessment takes none, G4). Class `status = 'closed'` and `type` `time_extension` or `extra_attempt` → `ruleRefused('class_closed', 'The class is closed. It is read-only.')` (decided 5 Dec 2026, G11 and G26). A `cancellation` is recorded in a closed class as in an active one. The code `class_closed` and its message are those of features 003, 004 and 009; the service throws it itself.
2. No enrollment found in step 1 → 409 `student_not_in_class` "No student with this code is enrolled in the class." The lock of the enrollment row conflicts with the `FOR SHARE` that the start of an attempt takes on it (rule R7, trigger `attempts_guard`), so an exception and a start of the same student wait for each other (plan review of 5 Dec 2026; the first round took this lock for a time extension only). For a time extension, a start that came first is found by step 5; a start that comes after finds the extension through the trigger `attempts_apply_extensions`. Either way exactly one `exception_attempts` row links the extension to the started attempt.
3. Rules of the service (the database leaves them open):
   - `extra_attempt`, `assessments.kind = 'assessed'` and `answers_released_at` set → 409 `attempts_answers_released` (the id of the database rule that would refuse the start; the message is the one feature 007 gave this rule id in `rule-messages.ts`).
   - `extra_attempt` without window while `now >= close_at` → 409 `makeup_window_required` "The assessment is closed. An extra attempt needs its own time window." (decided 14 Nov 2026, question D14)
   - `extra_attempt` with `effectiveUntil <= now` → 409 `makeup_window_past`.
4. Insert `assessment_exceptions` (`assessment_id`, `enrollment_id`, `exception_type`, `reason`, `extra_minutes`, `score_policy`, `effective_from`, `effective_until`, `approved_by` = actor, `approved_at` = now).
5. Link to an attempt (`exception_attempts`):
   - `time_extension`: read the enrollment's attempt of the assessment with `status = 'in_progress'` with `SELECT … FOR UPDATE` (plan review of 5 Dec 2026): a submission or an automatic submission that holds the row is waited for, and an attempt it finalized no longer matches and is not found. Found → insert the link; the trigger `exception_attempts_apply` adds the minutes to `deadline_at`. Not found (no attempt, or one that was just submitted) → no link is inserted; the trigger `attempts_apply_extensions` links the extension to the student's next attempt (spec, edge case "Extension during the last minute"). An extension at the moment of a submission is therefore recorded with `attempt: null` and never answers 409.
   - `extra_attempt`: insert the link only when `attemptId` is given (the replaced attempt).
   - `cancellation`: insert the link; the trigger sets the attempt to `cancelled`.
   The database refuses a link that does not fit: `exception_attempts_match` (attempt of another student or assessment), `exception_attempts_state` (extension for an attempt no longer in progress; replacement of an attempt that is not submitted; cancellation of a cancelled attempt). On any refusal the whole transaction rolls back, so no exception row stays without its effect.
6. Notify the student: `exception_decision`, `entityType` `'assessment_exception'`, `entityId` = exception id, payload `{ title, classId, assessmentId, exceptionType, extraMinutes?, effectiveFrom?, effectiveUntil? }`, `actorId` = `actor.id`.
7. Audit row `assessment_exception.record` (D10): `entity_type` `assessment_exception`, new `{ exception_type, assessment_id, enrollment_id, attempt_id, extra_minutes, score_policy, effective_from, effective_until }`, `reason`.
8. Return the exception with `attempt` (the linked attempt with its new `deadlineAt` or `status`) or `attempt: null`.

Order of the locks of D8 (plan review of 5 Dec 2026, second round): enrollment `FOR NO KEY UPDATE` (all three types) → class `FOR SHARE` → assessment `FOR SHARE` → attempt (`FOR UPDATE` for a time extension; the trigger `exception_attempts_guard` takes `FOR NO KEY UPDATE` for every link), that is steps 0, 1, 2 and 4 of "Lock order". D8 does not take the results lock (step 3).

`listForAssessment(assessmentId, actor)`: all exceptions of the assessment, newest first, with student, linked attempt and lecturer.

The effects on attempts are not written by this service: `attempts.deadline_at` and `attempts.status` change only through the triggers (rule `attempts_deadline_locked` refuses any other change of a deadline). The limit of attempts needs no code either: the database counts `extra_attempt` exceptions when an attempt starts (`attempts_limit`: `attempt_no` may not exceed `max_attempts` plus the number of `extra_attempt` exceptions of the enrollment), and a cancelled attempt keeps its number and so counts as used (decision 1 of 12 Nov 2026). Since the decision of 14 Nov 2026 on the number of attempts (question C7, feature 006), a midterm or final exam has `max_attempts` 1, so an `extra_attempt` exception is the only way to a further sitting of it; a practice assessment has the `max_attempts` its lecturer set, and the exception adds one. The code of this feature is the same for both.

A cancellation writes nothing to `results` (decision E1 of 14 Nov 2026): the trigger `exception_attempts_apply` sets `attempts.status = 'cancelled'` and that is the whole effect. No result version is added, no `results.status` is changed (no code writes the value `cancelled` of `result_status`), and module `attempts` does not call module `results`, which the dependency rule forbids. The `results` module derives "cancelled" from `attempts.status` when it reads (features 008 and 009); in this feature that means: no review request (database rule `review_requests_published_result`, D3), no correction (`attempt_cancelled`, D4) and no regrade (D7) for the result of a cancelled attempt. The same holds for an attempt that feature 007 cancelled because its assessment was cancelled; such an attempt has no exception row.

What feature 007 built for exceptions (Sprint 2), and what is still missing:

- The student's list counts the caller's `extra_attempt` rows of `assessment_exceptions`: `attemptsAllowed` = `max_attempts` plus that count (`toStudentAssessments` in `backend/src/attempts/attempts.service.ts`, `toStudentAssessment` in `attempt-views.ts`). Nothing is needed here for the count.
- `AttemptsService.startOrResume` reads the attempt row after the insert, so a time extension that the trigger `attempts_apply_extensions` adds at the start is in the answer. `saveResponse` returns `deadlineAt` and `serverNow` with every save, and the exam screen (`AttemptPage.tsx`) moves its timer to them.
- Changed by this feature (plan review of 5 Dec 2026; T067 to T069; spec AC-010-US4-20): the automatic submission of the exam screen. When the timer of `AttemptPage.tsx` reaches zero, the screen calls the same submission as the button "Submit" (`useSubmitAttempt`), and `finalizeAttempt` of `backend/src/attempts/attempt-statements.ts` finalizes an attempt as `submitted` while its deadline is still ahead. After an extension that the screen has not read yet (no save, no reload, no return to the window since), the attempt would be closed at the old deadline. So `POST /api/attempts/:attemptId/submit` gets an optional body `{ automatic?: boolean }` (`backend/src/attempts/dto/submit-attempt.dto.ts`), and the screen sends `automatic: true` from its timer. `AttemptsService.submit` passes it to `finalizeAttempt(db, attemptId, { automatic })`: with `automatic`, the statement finalizes the locked attempt only when `statement_timestamp() >= deadline_at` (as `auto_submitted`), or cancels it as before when its assessment was cancelled; an attempt in progress whose deadline is still ahead is not changed, and the service answers `ruleRefused('deadline_extended', 'The deadline of this attempt was extended. Keep working.')`; an attempt that is already finalized gets its confirmation as before. The check and the finalization are one statement on the locked attempt row, the row that an extension also locks (D8 step 5). On 409 `deadline_extended` the screen does not retry and shows no error: it reads the attempt again (`GET /api/attempts/:attemptId`, which returns the new `deadlineAt` and `serverNow`; the error envelope of `specs/README.md` carries only `code` and `message`), sets its timer to them, unlocks the answers and stays open; at the new deadline it sends the automatic submission again. The button "Submit" sends no body and is unchanged, and so is the auto-submit job of feature 007, which finalizes only attempts whose `deadline_at` has passed.
- Missing: the entry point of a make-up attempt. `toStudentAssessment` takes `state` only from `open_at` and `close_at`, so the list offers no "Start" inside a make-up window after the closing time, although the database allows the start (rule `attempts_window`). Task T065 adds it: `toStudentAssessments` also reads `effective_from` and `effective_until` of the caller's `extra_attempt` exceptions; for a window that contains the database time, `toStudentAssessment` returns `state` `open` and the new field `makeupUntil`. This changes two files of module `attempts`, which owns both the list and the exceptions, and adds the field to StudentAssessment in the contract of feature 007.

### D9. Client

- `MyResultPage` (feature 009) gets a panel "Review", the component `ReviewPanel` of this feature, which the page mounts with the attempt id, the numbered questions and the cancelled flag of the result: "You can request a review until <date>." or "The review period has ended." (the date is `reviewDeadline` of the API, first publication plus 7 days, and stays the same after a correction); the student's requests (target, reason, state label, decision note, times); button "Request a review" while the period is open, the attempt is not cancelled and the assessment is not cancelled; for a cancelled assessment (`assessmentCancelled`) the panel says "This assessment was cancelled. A review cannot be requested." and keeps the list of the student's requests (decided 5 Dec 2026, G4) → `RequestReviewDialog`: target ("The whole result" or one of the numbered questions), reason (required, counter to 2,000), "Cancel" left of "Send request". 409 messages are shown in the dialog.
- `ReviewRequestsTab`: `classRoutes` entry of `features/results/routes.tsx` `{ path: 'review-requests', label: 'Review requests', element: <ReviewRequestsTab />, visible: (classDetail) => classDetail.myRole === 'responsible' || classDetail.myRole === 'supporting' }` (type `ClassTabRoute` of `features/classes/api.ts`); filter by state (Open by default); table: student, assessment, target, reason, requested at, state; "Open attempt" links to `AttemptResultPage` of feature 009; "Decide" (responsible lecturer only) → `DecideReviewDialog`: the attempt's questions with answer, key and current mark (data of `GET /api/attempts/:attemptId/result`), a mark field per question prefilled with the current mark, "Accept" / "Reject" choice, note (required); "Accept" is disabled until a mark differs. A mark field takes 0 to the maximum of its question; another value shows "The mark must be between 0 and <maximum>." under the field and keeps "Save decision" disabled (plan review of 5 Dec 2026). An acceptance sends `baseVersionNo` = the `versionNo` of the newest entry of `versions` of the same `GET /api/attempts/:attemptId/result`, the version whose marks the dialog shows (plan review of 5 Dec 2026); a 409 `result_changed` is shown in the dialog like any 409.
- `RegradePage` (`/classes/:classId/results/:assessmentId/regrade`, a `classRoutes` entry with `path: 'results/:assessmentId/regrade'` and `visible: () => false`, the way feature 009 adds its two lecturer pages that are not tabs; linked from `ClassResultsPage` as "Regrade a question", responsible lecturer only): the questions of the assessment with the version in use; choosing one shows the key in use beside the key of each candidate version; reason (required); confirmation "Every graded attempt gets a new result version. Published results change at once and the students concerned are notified."; below, the decisions recorded so far.
- In a closed class `RecordExceptionDialog` offers only the type "Cancellation"; a 409 `class_closed` is shown in the dialog (decided 5 Dec 2026, G11).
- The links that this feature adds to `ClassResultsPage` ("Regrade a question", "Exceptions", "Cancel attempt") are hidden for a cancelled assessment, like the actions of 009 D9 (G4), and stay shown in a closed class, where regrading and cancellations are still allowed (G11); they do not use `classDetail.readOnly`, which hides the actions of 009 in a closed class.
- `ExceptionsPage` (`features/attempts`, `/classes/:classId/assessments/:assessmentId/exceptions`: `features/attempts/routes.tsx` exports today only `attemptAppLayoutRoutes` and `attemptStandaloneRoutes`, so it gets a new export `classRoutes` with the entry `{ path: 'assessments/:assessmentId/exceptions', label: 'Exceptions', element: <ExceptionsPage />, visible: () => false }`, which is added by hand to the class tabs in `app/router.tsx`; linked from `ClassResultsPage` as "Exceptions"): table of exceptions (type, student, effect, reason, by, at); "Record exception" (responsible lecturer only) → `RecordExceptionDialog`: type; for extension: student code, minutes; for extra attempt: student code, score rule, optional window (from, until, local time sent with offset), optional replaced attempt (attempt number of that student); for cancellation: the attempt, chosen from the row of the results list ("Cancel attempt" link with `attemptId` in the address); reason (required). Where the attempts come from (plan review of 5 Dec 2026): the dialog reads the rows of `GET /api/assessments/:assessmentId/results` of feature 009 (`AttemptResultRow`: `attemptId`, `attemptNo`, `attemptStatus`, `student.studentCode`, `student.fullName`), all pages with `limit=100`, through a hook `useAssessmentAttempts(assessmentId)` of `features/attempts/api.ts` (a folder imports only `shared`, so the hook of feature 009 is not imported). For an extra attempt, once the student code is typed, "Replaces attempt" offers that student's attempts with status `submitted` or `auto_submitted` by their number and sends the `attemptId` of the chosen one; for a cancellation, the row with the `attemptId` of the address gives the student and the attempt number shown. No endpoint of this feature lists attempts. The confirmation of a cancellation says "The attempt still counts as used. A retake needs an extra attempt."
- `MyAssessmentsPage` (feature 007, T065): a row whose `makeupUntil` is set shows "Make-up attempt until <date>" and offers "Start" by the existing rule of the page (state `open`, attempts left).
- State labels and times as elsewhere; every 409 message is shown where the action started.
- The screens are designed before the first client task (task T066, plan task 3.4): the UI/UX designer runs `/evon:ui-ux` with this section as the brief, on the design recorded in `DESIGN.md`. A difference in text, state or rule is a change to the spec first.

### D10. Audit rows

Written with `tx.audit_logs.create` in the same transaction (the convention of features 002 to 007 and 009; there is no audit module). Every row also carries `actor_id` = `actor.id` and `ip_address` = `actor.ip ?? null`, as the rows of the earlier features do (for example `auditAssessment` in `backend/src/assessments/assessments.service.ts`):

| `action` | `entity_type` | `entity_id` | Data |
|---|---|---|---|
| `review_request.decide` | `review_request` | request | old `{ status: 'open' }`, new `{ status }` and `result_id` when accepted; `reason` = decision note |
| `result.correct` | `result` | the new version | old `{ result_id, version_no }`, new `{ version_no, basis }`; `reason` |
| `regrade.decide` | `regrade_decision` | decision | new `{ assessment_item_id, from_question_version_id, to_question_version_id, results_created }`; `reason` |
| `assessment_exception.record` | `assessment_exception` | exception | new `{ exception_type, assessment_id, enrollment_id, attempt_id, extra_minutes, score_policy, effective_from, effective_until }`; `reason` |

No mark, answer or key is written (BR12; feature 012, D4). The `reason` is stored and shown to the Admin as the lecturer typed it (decided 5 Dec 2026, G17).

## Database rules and API errors

Raised by the database, mapped by feature 001 to 409 with `error.code` = rule id (`ruleIdOf` reads the rule id of a trigger and the name of a violated index or check, so `uq_review_requests_open` and `uq_results_version` arrive as codes too); this feature adds the twelve messages that `rule-messages.ts` does not have yet, and the message of `result_changed` (application table below; T002):

| Rule id | Raised by | Message |
|---|---|---|
| `uq_review_requests_open` | request a review | "A review request for this result or question is already open." |
| `review_requests_published_result` | request a review of an attempt that is not submitted (cancelled) | "A review can be requested only for a submitted attempt whose result is published." |
| `review_requests_item_in_assessment` | request a review of a question of another assessment | "The question does not belong to this assessment." |
| `review_requests_final` | decide a decided request (also raised by the service) | "This review request has already been decided." |
| `result_item_marks_valid` | accept with a mark above the maximum or for a question of another assessment (the second is refused first by the service, D5 step 2, with the same id and message) | "A mark must belong to a question of this assessment and cannot be higher than its maximum." |
| `uq_results_version` | two corrections of one result at the same moment | "The result was changed at the same moment. Reload and try again." |
| `regrade_decisions_versions` | regrade with a version that is not approved or of another question (refused first by the service, D7 step 3, before the type is compared) | "The corrected version must be an approved version of the same question." |
| `ck_regrade_decisions_versions` | regrade with the version already in use | "This version is already used for marking." |
| `regrade_decisions_from_version` | two regradings of one question at the same moment | "Another regrading of this question was recorded at the same moment. Reload and try again." |
| `exception_attempts_state` | extension for an attempt no longer in progress; replacement of an attempt that is not submitted; cancellation of a cancelled attempt | "The exception cannot be applied to the attempt in its present state." |
| `exception_attempts_match` | the named attempt is of another student | "The attempt does not belong to this student and assessment." |
| `ck_assessment_exceptions_period` | reached only when the DTO check is bypassed | "The end of the time window must be after its start." |
| `attempts_answers_released` | extra attempt after the answers were released (raised by the service) | already in `rule-messages.ts` since feature 007 and kept: "The answers of this assessment have been released; it can no longer be taken." |

Raised by the database on the student's side as a consequence of an exception and mapped by feature 007: `attempts_limit` (start after a cancelled attempt without extra attempt), `attempts_window` (start outside every window), `responses_attempt_open` (save into a cancelled attempt).

Must never surface (a defect if they do): `review_requests_initial_status`, `review_requests_immutable`, `review_requests_no_delete`, `ck_review_requests_closed`, `ck_review_requests_decider`, `ck_review_requests_note`; `results_attempt_finalized`, `results_review_same_attempt`, `results_regrade_same_assessment`, `results_marks_consistent`, `result_item_marks_marking_basis`, `ck_results_reason`, `ck_results_actor`, `ck_results_regrade`, `ck_results_review`, `ck_results_total`, `results_immutable`, `result_item_marks_append_only`; `regrade_decisions_append_only`; `assessment_exceptions_same_class` (the enrollment is looked up in the class of the assessment), `assessment_exceptions_immutable`, `assessment_exceptions_no_delete`, `exception_attempts_append_only`, `ck_assessment_exceptions_minutes`, `ck_assessment_exceptions_extension`, `ck_assessment_exceptions_policy` (the DTO enforces the same shape), `attempts_deadline_locked`, `attempts_status_transition` (only the triggers change attempts).

Errors raised by the application:

| Status | Code | When |
|---|---|---|
| 403 | `not_allowed` | role, class or ownership check failed; unknown id; a result that is not published (student) |
| 400 | `validation_failed` | DTO rule: reason or note missing or too long; marks shape; fields that do not fit the exception type; minutes out of range; window incomplete or reversed |
| 409 | `review_window_closed` | request 7 × 24 hours or more after the first publication of a result of the attempt, whether or not a corrected version was published later |
| 409 | `review_no_change` | accepted review that changes no mark |
| 409 | `result_not_graded` | correction of an attempt that has no result version yet |
| 409 | `attempt_cancelled` | accept a review of a cancelled attempt (its result does not count and is not corrected) |
| 409 | `assessment_not_published` | regrade or exception for an assessment that is not published; review request for an attempt of a cancelled assessment, message "This assessment was cancelled. A review cannot be requested." (decided 5 Dec 2026, G4) |
| 409 | `class_closed` | time extension or extra attempt in a closed class; message "The class is closed. It is read-only." (decided 5 Dec 2026, G11; the code of features 003, 004 and 009) |
| 409 | `regrade_version_mismatch` | corrected version of another question type or with another number of options |
| 409 | `student_not_in_class` | exception for a student code without enrollment in the class |
| 409 | `makeup_window_required` | extra attempt without window for a closed assessment |
| 409 | `makeup_window_past` | extra attempt whose window has already ended |
| 409 | `result_changed` | acceptance whose `baseVersionNo` is no longer the current version of the result (D5 step 1); message "The result was changed. Reload the page." (plan review of 5 Dec 2026) |
| 409 | `concurrent_change` | a deadlock or serialization failure, SQLSTATE `40P01` or `40001`, or an interactive transaction that ran past its limit, Prisma code P2028, mapped by `ruleIdOf` for every feature ("Lock order", safety net); message "Another change was saved at the same moment. Reload the page and try again." (plan review of 5 Dec 2026; P2028 added by its second round). Never `result_changed`, which is kept for a stale `baseVersionNo` |
| 409 | `deadline_extended` | automatic submission (`automatic: true`) of an attempt whose deadline in the database is still ahead, after a time extension; the attempt stays in progress; message "The deadline of this attempt was extended. Keep working." (D8, last list; plan review of 5 Dec 2026) |

## Test approach

| Level | What | Where |
|---|---|---|
| Unit (real database) | `review-window.ts` at the boundary (one millisecond before and exactly at 7 days, `DbClock` overridden); the first publication with two published versions (the earlier `published_at` counts); `ResultCorrectionService.correct`: copied and changed marks, total, publication rule, no-change refusal, version collision; `effectiveMarkingVersions` with zero, one and two decisions; `translateAnswer` for the three question types; `RegradeService.regrade` on a small class; `ExceptionsService.record` for each type and each service rule, also the closed class | `backend/src/results/*.spec.ts`, `backend/src/attempts/exceptions.service.spec.ts` |
| API | every endpoint: allowed case and refused case per role (responsible, supporting, lecturer of another class, owner student, other student, Admin, no session); every rule id and application code of the tables above; notification and audit rows; the effect of each exception on the attempt and on the start of the next attempt (through direct inserts of attempts, which the same triggers guard); same answer for a foreign and an unknown id; the operations at the same moment of "Lock order" and D8 (T017, T029, T038, T039, T070), each driven in a fixed order with `holdTransaction` and `waitForLockWaiters` of `backend/test/helpers/locks.ts`, and the automatic submission after an extension (T067, which waits for the real new deadline under its own timeout) | `backend/test/results/*.api-spec.ts`, `backend/test/attempts/*.api-spec.ts` |
| Client unit (Vitest, React Testing Library) | client logic only, not what Playwright covers: the review panel by state (period open, period ended, attempt cancelled, assessment cancelled), the validation of the three dialogs (reason required and counted, "Accept" disabled until a mark differs, fields by exception type), the regrade page by role and its confirmation | `frontend/src/features/results/*.test.tsx`, `frontend/src/features/attempts/RecordExceptionDialog.test.tsx` |
| System | student requests, lecturer accepts, student sees the new total; lecturer regrades and both students' results change as expected; extension, cancellation and make-up attempt | `e2e/tests/review-request.spec.ts`, `regrade.spec.ts`, `exceptions.spec.ts` |
| Manual | SC-004 with 30 attempts built by the factories; the exam screen of feature 007 after an extension and after a cancellation; three browsers | quickstart.md |

Tests never change the seed class: each test builds its own class, lecturers, students, question versions, assessment, attempts and results with the factories of `backend/test/helpers/factories.ts`, all of the form `createX(db, options)`: those of features 005 to 008 (`createQuestionVersion`, `createPublishedAssessment`, `createAttempt`, `createResponse`, `createGradingAssessment`, `addGradingAttempt`, `finalizeAttemptRow`, `createFinalizedAttempt`), those that feature 009 adds (`createSubmittedAttempt`, `createResult`, `closeAssessmentWindow`), and `createReviewRequest` and `createQuestionVersionOf` of this feature (T004). Each journey file calls `reloadSeed()` first.

## Complexity Tracking

Two rules of 5 Dec 2026 are kept by the application only, like the rules of feature 009 (its Complexity Tracking; accepted for the MVP on 5 Dec 2026, G27):

| Rule | Why the database does not keep it | Simpler alternative rejected because |
|---|---|---|
| No review request for an attempt of an assessment that is not published (`assessment_not_published`, `ReviewRequestsService.requestReview` only; G4) | `trg_review_requests_guard` checks the attempt and its published result, not the state of the assessment | A change of the trigger: a schema change in a sprint without one. The service reads the assessment row `FOR SHARE` instead (D3 step 2) |
| No time extension or extra attempt in a closed class (`class_closed`, `ExceptionsService.record` only; G11) | The database refuses the start of an attempt in a class that is not active (`attempts_class_active`), not the exception itself | A trigger on `assessment_exceptions` that reads the class: a schema change. The service reads the class row `FOR SHARE` instead (D8 step 1) |

## Open questions

1. **Notification of the lecturer** (spec FR-006). Resolved 14 Nov 2026 (question D9): no notification; the list of requests is enough. No schema change.
2. **Start of the 7 days** (spec, story 1). Resolved 14 Nov 2026 (questions D7 and D8), changed from the draft: exactly 7 × 24 hours from the first publication, the earliest `results.published_at` of the attempt; a corrected score does not restart the period (D3).
3. **Closed class** (spec, edge cases). Resolved 13 Nov 2026 (question A5): review requests, decisions and regrading are allowed in a closed class, so none of these operations gets the `class_closed` check of feature 009. Exceptions: answered 5 Dec 2026 (G11, option C, changed from the draft): a time extension and an extra attempt are refused with `class_closed`; a cancellation is still recorded (D8 step 1, T044; spec AC-010-US4-18, AC-010-US4-19, FR-031). The draft had checked none of the three against the class state.
4. **`loadGradingInput` of feature 008** (D6) is changed by this feature so that later attempts are marked with the corrected version. The owner of feature 008 reviews the change; `gradeItem` itself is not touched.
5. **Deadline on the open exam screen.** The code of Sprint 2 moves the timer at the next save: `AttemptsService.saveResponse` returns `deadlineAt` and `serverNow` with every save and `AttemptPage.tsx` moves its timer to them (checked by hand in T052). Changed by the plan review of 5 Dec 2026: a timer that reaches the old deadline before any save sent the submission, and the backend closed the attempt as `submitted`. The automatic submission now says that it is automatic and is refused with 409 `deadline_extended` while the deadline in the database is ahead (D8, last list; T067 to T069; spec AC-010-US4-20).
6. **`result_status` value `cancelled`.** Resolved 14 Nov 2026 (question E1, option A): no code writes this value. The `results` module derives "cancelled" from `attempts.status` when it reads; a cancellation through a `cancellation` exception does not write to `results` (D8). The enum value stays in the schema, unused.
7. **Review columns of `results`** (`reviewed_by`, `reviewed_at`) stay unused, as in feature 009.
8. **Names for the diagrams**: see D1. Sequence 6 should move `requestReview` and `decide` to `ReviewRequestsController` / `ReviewRequestsService`, add `ResultCorrectionService` and `NotificationsService` as lifelines in part 3, drop "NotificationEvent for the lecturer" (question D9), replace "findMany(ReviewRequest, open, same target)" by the insert that the database may refuse, and change "422" to "409". `RegradesController`, `RegradeService`, `ExceptionsController` and `ExceptionsService` are new. Done on 1 Dec 2026 for the review request and its decision: they are the new Sequence 10; `ReviewRequest.withdraw()` is removed from Class Diagram 3. Regrading and exceptions have no sequence diagram.
9. **Regrading a `multiple_choice` item** (D6, last paragraph). The wait is over: SCR-1 is merged and `gradeItem` of feature 008 marks the type, so T063 and T064 are ordinary tasks. Answered 5 Dec 2026 (G32): as assumed, the ticked options are compared by their place in the list, and the corrected version must have the same number of options, as for the other types with options (spec, Assumptions).
10. **Entry point of a make-up attempt** (found 22 Nov 2026, proposal of 23 Nov 2026). The student's list of feature 007 offers "Start" only while the assessment itself is open; a make-up window after the closing time would give the student no way to start, although the database allows the start. This feature creates such windows, so it extends the list (task T065): an assessment whose own window is closed and whose make-up window for the caller is open is listed as open, with the end of that window. Checked on 1 Dec 2026 against the code of Sprint 2: the gap is real (`toStudentAssessment` takes `state` from `open_at` and `close_at` only), and T065 now names the two functions it changes (D8, last list). The change to StudentAssessment (`makeupUntil`) is a change to the contract of feature 007. Answered 5 Dec 2026 (G33): `makeupUntil` is added and `state` is `open` inside the window, as proposed; T065 also writes the field into the contract of feature 007.
11. **One review period per attempt** (spec, Assumptions). Answered 5 Dec 2026 (G10): per attempt, as written. A student with several attempts of one assessment has a period for each attempt, counted from the first publication of that attempt's result, because BR13 speaks of "their own published result" and each attempt has its own result.
12. **A grading and a regrading at the same moment** (D7 step 2). Answered 5 Dec 2026 (G31): the proposal is the decision. The regrading locks the item row (`FOR NO KEY UPDATE` since the plan review of 5 Dec 2026) and `loadGradingInput` reads the items `FOR SHARE`. The other way would be to accept the gap and let `listForAssessment` show the items whose count of results with the decision is lower than the count of graded attempts.
13. **Results of a cancelled assessment** (the same question as open question 15 of feature 009). Answered 5 Dec 2026 (G4, option B, changed from the draft): nothing more of a cancelled assessment is published. An assessment that was cancelled after attempts were submitted keeps their results. A student can no longer request a review of such a result: D3 step 2 refuses it with `assessment_not_published` (T007, T010; spec AC-010-US1-12, FR-030). A regrading and an exception answer `assessment_not_published` as before (D7 step 1, D8 step 1; T033 unchanged). Also decided: a request that was sent before the cancellation is still decided (D4 does not look at the state of the assessment; spec AC-010-US2-12), as in a closed class, and results published before the cancellation stay visible to their students (feature 009).
14. **Start condition of the code tasks** (tasks.md, "Format"). Decision F10 of 22 Nov 2026 was taken for Sprint 2. tasks.md repeats it for Sprint 3 (SRS version 3, plan task 3.3). Answered 5 Dec 2026 (G1): kept; no code task starts before the Product Owner accepts SRS version 3.

## Decisions of 14 Nov 2026

From `Questions_Human.md` (D7 to D14, E1). One answer changes the design, one settles an open technical point, the others confirm the draft:

1. **Start of the review period (D8, with D7): changed.** The 7 × 24 hours count from the earliest `results.published_at` among the result versions of the attempt, not from the version the student now sees. `ReviewRequestsService` reads `min(published_at)` of the attempt's `results` rows for the check in `requestReview` and for `reviewDeadline` in `listForAttempt` (D3). A corrected score never moves the deadline: after a correction on day 6 the student keeps the rest of the 7 days, after a correction on day 8 the panel shows "The review period has ended." and a request answers 409 `review_window_closed`. No schema change; the database does not check the period.
2. **Result state `cancelled` (E1, option A): settled.** No code writes `results.status = 'cancelled'`. `ExceptionsService` in module `attempts` writes nothing to `results`; the `results` module reads `attempts.status`. In this feature the result of a cancelled attempt gets no review request (database rule `review_requests_published_result`), no correction (`attempt_cancelled` in `decideReview`) and no regrade (`regrade` selects `submitted` and `auto_submitted` attempts only). `ResultCorrectionService.correct` no longer tests the result status (D5 step 1).
3. **Confirmed, no change:** D9 (no notification of the lecturer for a new request), D10 (no withdrawal), D11 (no correction without a review request or a regrading), D12 (a regrading gives every graded attempt a new version; only changed published totals are notified), D13 (a correction is published at once when the replaced version was published), D14 (`makeup_window_required` for an extra attempt of a closed assessment).

Decisions of the same day in other features that this plan follows:

4. **Multiple answers (C3, C20):** D6, last paragraph; open question 9; tasks T063 and T064 (no longer blocked since SCR-1 was merged in Sprint 2).
5. **Number of attempts (C7) and cancelled assessments (C9):** no code here; D8, last two paragraphs, states what they mean for an `extra_attempt` exception and for cancelled attempts.
6. **Unit tests of the web client (E8):** one Vitest task per story before its client tasks (Test approach; tasks.md).

## Changes of 1 Dec 2026 (Sprint 2 as built)

The plan was read against the code and the database scripts on `main` after Sprint 2 (features 005 to 008 built, SCR-1 merged). No decision D1 to D10 changes its meaning; names and steps are corrected in place.

1. **SCR-1 is merged.** `question_type` has the value `multiple_choice`, the table `response_options` holds the ticked options, and `gradeItem` marks the type. Technical Context, D6 (last paragraph), open question 9 and the tasks T063 and T064 no longer wait.
2. **The marking rule as built (D6).** The real types are `FrozenKey`, `Answer` and `GradingEntry`. `loadVersionKey` returns `{ key, options }`; `translateAnswer` also translates `selectedOptionIds`. `GradingService.grade` already stores `entry.versionId`, so `grading.service.ts` is not changed; only `grading-input.ts` is (T031).
3. **How a key is corrected (D6, new paragraph).** With the two endpoints of feature 005 for a new version and its approval; the regrading names an approved version; a retired version cannot be chosen.
4. **A grading and a regrading at the same moment (D7 step 2, new; open question 12).** The steps of D7 after it moved down by one.
5. **Notifications and audit rows.** Every `notify` call passes `actorId` (the `NotificationEvent` of feature 006 requires it); every audit row carries `actor_id` and `ip_address` (D10).
6. **Messages.** `attempts_answers_released` already has a message from feature 007; this feature adds twelve messages, not thirteen (T002).
7. **Modules.** `attempts.module.ts` already imports `AuthModule`, `PolicyModule` and `NotificationsModule`; `results.module.ts` gets them with T001 of feature 009.
8. **Exceptions and feature 007 (D8, last list).** The count of extra attempts and the moving timer are built; the entry point of a make-up attempt is not (T065, with the real function names).
9. **Client (D9).** The routes are written the way the code base writes them: `classRoutes` entries with `visible` as a function; a page inside the class page that is not a tab has `visible: () => false`; `features/attempts/routes.tsx` gets a `classRoutes` export and one line in `app/router.tsx`. The design task is T066 (plan task 3.4).
10. **Tests.** The factories have the form `createX(db, options)`; the names of features 005 to 008 are the real ones; those of feature 009 are new with its T004.
11. **Transaction limit.** `PrismaService.transaction` uses the 5-second default of Prisma; noted under "Performance Goals".

## Changes of 5 Dec 2026 (answers to part G of `Questions_Human.md`)

1. **G4, option B (changed from the draft): no review request for an attempt of a cancelled assessment.** D3 has a new step 2 (the assessment row read `FOR SHARE`; `assessment_not_published` with its own message); the later steps moved down by one. `listForAttempt` returns `assessmentCancelled`; the panel of D9 hides "Request a review" and shows a notice. D4 does not change: a request sent before the cancellation is still decided, as in a closed class (also decided on 5 Dec 2026). Regrading and exceptions already refused a cancelled assessment. Spec: AC-010-US1-12, AC-010-US2-12, FR-030; open question 13.
2. **G11, option C (changed from the draft): in a closed class only a cancellation is recorded.** D8 step 1 reads the class row `FOR SHARE` and refuses a time extension and an extra attempt with `class_closed`; the dialog of D9 offers only "Cancellation" in a closed class. Spec: AC-010-US4-18, AC-010-US4-19, FR-031; open question 3.
3. **Complexity Tracking** lists the two rules above, which only the application keeps (accepted with G27 for feature 009); the constitution row II names them.
4. **Kept as written (decided)**: G10 (open question 11), G12 (spec, Assumptions), G17 (D10), G31 (D7 step 2, open question 12), G32 (open question 9), G33 (open question 10), G34 (Performance Goals), G1 (open question 14). G2, G29 and G35 concern tasks.md only.
5. **Plan review of 5 Dec 2026** (two independent reviews of the plan; every finding fixed): new section "Lock order" (one results lock per assessment, `lockAssessmentResults` in `result-locks.ts`, shared with feature 009 D4; `ruleIdOf` maps SQLSTATE `40P01` and `40001` to 409 `concurrent_change`); D4 (`baseVersionNo`; the acceptance takes the lock and reads the attempt `FOR SHARE` again); D5 (`result_changed`; an item of another assessment refused by the service); D7 (the lock, the item `FOR NO KEY UPDATE`, `regrade_decisions_versions` checked before `regrade_version_mismatch`, `decided_at` = `statement_timestamp()`, attempts read `FOR SHARE`); D8 (assessment row `FOR SHARE` before `answers_released_at`; enrollment `FOR NO KEY UPDATE` and attempt `FOR UPDATE` for an extension; the automatic submission with `automatic` and 409 `deadline_extended`, which replaces "Nothing is needed here for the timer"); D9 (`baseVersionNo`, the message of the mark field, where the dialog of exceptions takes `attemptId`); the error tables; open questions 5 and 12; tasks T067 to T070. Second round (second review of the plan, R2-01 to R2-08; every finding fixed): "Lock order" rewritten with one order for all paths of 009 and 010 (enrollment, class, assessment, results lock, attempts, items, results), the paths that exist checked one by one, two cycles it does not cover named; the results lock hashes `$1::uuid::text`; D7 step 1 reads the assessment `FOR SHARE` before the results lock; D8 locks the enrollment first, for all three types; D4 and D7 run with `$transaction(work, { timeout: 30_000 })` and P2028 answers 409 `concurrent_change` (Performance Goals, error table); D4 states that a regrading after an acceptance builds on the corrected version.
