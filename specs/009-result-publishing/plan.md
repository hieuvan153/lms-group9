# Implementation Plan: Result publishing and export

**Branch**: `009-result-publishing` | **Date**: 2026-11-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/009-result-publishing/spec.md`

## Summary

Add the reading and publishing side to module `results` with the messages of Sequence Diagram 6, parts 1 and 2: `ResultsController` and `ResultsService` list the results of a class and of an assessment for its lecturers, show one attempt with responses, keys and marks, publish the unpublished current results of an assessment in one statement (responsible lecturer; publication time set by the database trigger `results_release_once`), and give a student their own published results through the views `v_published_results` and `v_published_assessment_scores` (the history of the published versions from `results` with `published_at IS NOT NULL`, D3 (plan review of 9 Dec 2026, second round)). `ResultsExportService` writes the class results as an .xlsx workbook with `exceljs`. The two releases of US-5.4 change the table `assessments`, which module `assessments` owns, so `AssessmentReleaseController` and `AssessmentReleaseService` are added there. Publication notifies the students through `NotificationsService.notify(tx, event, recipientIds)` and writes an audit row in the same transaction. The plan was checked against the code of Sprints 1 and 2 on 1 Dec 2026; what that changed is listed in "Changes of 1 Dec 2026" at the end.

## Technical Context

**Language/Version**: TypeScript (strict) on Node.js 24 LTS (feature 001)

**Primary Dependencies**: from 001 and 002; `exceljs` (added by feature 003 for the roster import; here it writes a workbook). No new package.

**Storage**: PostgreSQL 18; tables written: `results` (columns `published_by`, `published_at` only), `assessments` (columns `responses_released_by`, `responses_released_at`, `answers_released_by`, `answers_released_at` only), `audit_logs`, and through `NotificationsService`: `notification_events`, `notifications`; read: `attempts`, `responses`, `result_item_marks`, `assessment_items`, `question_versions`, `question_options`, `question_accepted_answers`, `enrollments`, `classes`, `users`, `student_profiles`, `exception_attempts`, `assessment_exceptions`; `response_options` (the ticked options of a multiple-answers response; in the database since SCR-1 was merged in Sprint 2); views read: `v_current_results`, `v_published_results`, `v_assessment_totals`, `v_assessment_scores`, `v_published_assessment_scores`

**Testing**: Jest unit tests beside the code, Supertest API tests in `backend/test/results/` and `backend/test/assessments/`, Vitest with React Testing Library for client logic in `frontend/src/features/results/*.test.tsx` (installed by feature 001), Playwright journeys in `e2e/tests/` (Chrome, Edge and Firefox projects of `e2e/playwright.config.ts`, one worker)

**Target Platform**: as feature 001

**Project Type**: Web application (API + client)

**Performance Goals**: publication of 30 results in one statement, answered within 3 seconds including 30 notifications (SC-002); export of 30 students × 5 assessments within 5 seconds (SC-005); the score views are always filtered by a constant id or array of ids, as the Database Design requires

**Constraints**: `results` may depend only on `attempts`, `notifications`, `auth`, `policy`, `prisma`; `assessments` only on `classes`, `notifications`, `auth`, `policy`, `prisma` (Architecture 3.3); each table is written by its owner module; no schema change; publication and release times from the database; the Admin role alone reads nothing here

**Scale/Scope**: 5 stories, 9 endpoints, 5 screens, 65 tasks; classes of about 30 students, a handful of assessments per class

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Result |
|---|---|
| I. Requirements come first | Pass. Traces to US-5.2 to US-5.6, F5.2 to F5.6, BR10, BR12, BR16, BR2, BR6, BR8, Sequence 6, Use Case Diagram 3. The two open points of the draft are decided (closed class on 13 Nov 2026; marks per question on 14 Nov 2026) and no clarification marker remains. No "mark as reviewed", no automatic publication, no un-publish is added. |
| II. The database guards data, the application guards access | Pass, with three rules that only the application keeps (Complexity Tracking). "Published once", the publication time, "answers only after the close and after every sitting" and the selected score are the database's (trigger `results_release_once` with the rule id `results_published_once`, `ck_assessments_answers_after_close`, `assessments_answers_sittings_open`, the score views). The services decide who may read and act: teaching assignment, responsible lecturer, ownership of the attempt, publication and release state. A refused request never tells whether the record exists. |
| III. Simplicity first | Pass. No new dependency; publication is one UPDATE; the student's view is the existing views; three visibility levels are three `if` blocks in one mapper. The decisions of 14 Nov 2026 add no class and no endpoint: the attempt that counts is the choice of the existing score views, and "cancelled" is one condition on `attempts.status` in the mapper. |
| IV. Think before coding | Pass. Assumptions in the spec; decisions and rejected alternatives in research.md; open questions below. |
| V. Surgical changes | Pass. Outside `results`: two new files in `assessments` and two lines in its module file; the seed; `factories.ts`; `rule-messages.ts`; in the client one menu entry in `AppLayout.tsx`, the breadcrumbs in `header-breadcrumb.ts` and the routes in `router.tsx`. `GradingService`, `GradingJob` and the grading files of feature 008 are not touched. |
| VI. Goal-driven, test-first work | Pass. Every scenario maps to a test (tasks.md, last table); each endpoint has allowed and refused cases per role; visibility is tested for each of the four states of a result (unpublished, marks, responses, answers); each story with client work has client unit tests written before its pages. |

Re-check after design (1 Dec 2026): no violation of principles I and III to VI; the three application-only rules of principle II are recorded in Complexity Tracking.

## Project Structure

### Documentation (this feature)

```text
specs/009-result-publishing/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md, tasks.md
├── contracts/api.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
database/seed/seed-data.json               CHANGED: assessment AS3 "Week 2 test" with two submitted attempts and their results (data-model.md section 7)
backend/
├── scripts/seed.ts                        CHANGED: the type `SeedData` and the inserts for the rows above, inside the seed transaction
├── src/
│   ├── prisma/rule-messages.ts            CHANGED: messages for the two rule ids of this feature
│   ├── prisma/rule-messages.spec.ts       CHANGED: one `it.each` block for the two ids
│   ├── results/
│   │   ├── results.module.ts              CHANGED: imports `PolicyModule` and `NotificationsModule` (as `AssessmentsModule` does; the guards and the `prisma` package are global); adds the controller and the two services below; keeps `GradingService`, `GradingJob` and the export of `GradingService`
│   │   ├── results.controller.ts          new: ResultsController
│   │   ├── results.service.ts             new: ResultsService: lists, one attempt, publish, own results
│   │   ├── results-export.service.ts      new: ResultsExportService: the workbook
│   │   ├── result-queries.ts              new: the raw queries on the five views, with their row types
│   │   ├── result-views.ts                new: rows → objects of the contract; the three visibility levels
│   │   ├── dto/list-results.dto.ts        new
│   │   ├── *.spec.ts                      new, beside the files above
│   │   └── grading.service.ts, grading.job.ts, grading.rules.ts, grading-input.ts   feature 008, not touched
│   └── assessments/
│       ├── assessments.module.ts          CHANGED: adds the controller and the service below
│       ├── assessment-release.controller.ts   new: AssessmentReleaseController (uses the parameter decorator `Id` of `assessments.controller.ts`)
│       ├── assessment-release.service.ts      new: AssessmentReleaseService (uses `AssessmentsService.responsibleAccess`, `auditAssessment` and the type `AssessmentActor` of `assessments.service.ts`)
│       └── assessment-release.service.spec.ts new
└── test/
    ├── helpers/factories.ts               CHANGED: `createSubmittedAttempt` (composes `createAttempt`, `createResponse` and `finalizeAttemptRow` of 007 and 008), `createResult`, `closeAssessmentWindow`
    ├── prisma/seed.api-spec.ts            CHANGED: expects the new seed rows
    ├── results/                           holds the three grading files of 008 (`grading-flow`, `grading-concurrency`, `grading-performance`), not touched
    │   ├── class-results.api-spec.ts, attempt-result.api-spec.ts, publish-results.api-spec.ts      new
    │   ├── my-results.api-spec.ts, result-visibility.api-spec.ts, results-export.api-spec.ts       new
    │   └── results-roles.api-spec.ts                                                               new
    └── assessments/assessment-release.api-spec.ts   new
frontend/src/
├── app/AppLayout.tsx                      CHANGED: `NavLink` "My results" in the block of lecturers and students, shown in the Student view only (beside "Assessments" of feature 007)
├── app/header-breadcrumb.ts               CHANGED: the breadcrumbs of the three class result pages and of `/my-results` (plan review of 9 Dec 2026); `header-breadcrumb.test.ts` gets the cases
├── app/router.tsx                         CHANGED: adds `classRoutes` of this feature to the class tabs and `resultRoutes` beside `attemptAppLayoutRoutes`
└── features/results/                      new folder
    ├── routes.tsx                         `classRoutes` (the tab "Results" and the two lecturer pages inside the class page) and `resultRoutes` (the two student pages); routes of D9
    ├── api.ts                             types and hooks
    ├── ClassResultsTab.tsx                class tab: assessments with counts and figures, "Export to Excel"
    ├── ClassResultsPage.tsx               ClassResultsPage of Sequence 6: attempts of one assessment, "Publish results", releases
    ├── AttemptResultPage.tsx              lecturer: one attempt with responses, keys, marks, versions
    ├── MyResultsPage.tsx                  student: list of published results
    ├── MyResultPage.tsx                   MyResultPage of Sequence 6: one published result at its visibility level
    ├── ResultItemList.tsx                 questions with answer, key and mark (shared by the two detail pages)
    ├── PublishResultsDialog.tsx, ReleaseDialog.tsx
    └── ClassResultsTab.test.tsx, ClassResultsPage.test.tsx, ResultItemList.test.tsx, MyResultsPage.test.tsx, MyResultPage.test.tsx   client unit tests (Vitest, React Testing Library, `renderWithProviders` of `frontend/src/test/render.tsx`)
e2e/
├── helpers/seed.ts                        CHANGED: `assessments.as3` ("Week 2 test"); the comment of `assessments` names AS3 and its two attempts
└── tests/results-review-publish.spec.ts, my-results.spec.ts, results-release.spec.ts, results-export.spec.ts   new; each calls `reloadSeed()` first
```

**Structure Decision**: module `results` and client folder `features/results`, next to the grading code of feature 008. The two release operations sit in module `assessments` because they write `assessments` (Architecture 3.3 rule 6; agreed by the Tech Lead on 14 Nov 2026, `Questions_Human.md` E12); their buttons are on a page of `features/results`, which calls them through `shared/api` like any other endpoint.

## Design decisions

### D1. Design classes and the messages of Sequence 6

Names of Sequence 6 are kept where they exist (the diagram calls them provisional). "Sequence 6" in this section is the picture of 12 Nov 2026. On 1 Dec 2026 the diagram was redrawn from this plan (`docs/design/sequence-diagram.md`, section 6), so the deviations below are now on the picture.

| Class | Operations of Sequence 6 | Added |
|---|---|---|
| `ClassResultsPage` | `open()`, `publishResults()` | `releaseResponses()`, `releaseAnswers()`, `openAttempt(attemptId)` |
| `MyResultPage` | `open()` (and `requestReview(reason, item)`, built by feature 010) | – |
| `ClassResultsTab`, `AttemptResultPage`, `MyResultsPage` | not drawn | `load()`; `exportToExcel()` on the tab |
| `ResultsController` | `listForAssessment(assessmentId)`, `publish(assessmentId)`, `getOwnResult(attemptId)` | `listForClass(classId)`, `getAttemptResult(attemptId)`, `listOwnResults(query)`, `exportClassResults(classId)` |
| `ResultsService` | `listForAssessment(assessmentId, actor)`, `publish(assessmentId, actor)`, `getOwnResult(attemptId, student)` | `listForClass(classId, actor)`, `getAttemptResult(attemptId, actor)`, `listOwnResults(student, query)` |
| `ResultsExportService` | not drawn | `exportClassResults(classId, actor): { fileName, buffer }` |
| `AssessmentReleaseController` | not drawn (Class Diagram 2: `Assessment.releaseAnswers()`) | `releaseResponses(assessmentId)`, `releaseAnswers(assessmentId)` |
| `AssessmentReleaseService` | not drawn | `releaseResponses(assessmentId, actor)`, `releaseAnswers(assessmentId, actor)` |
| `ClassPolicy` | `isTeaching(actor, classId)`, `isResponsibleLecturer(actor, classId)` | uses `classRoleOf(user, classId)` of feature 002 for "lecturer of the class"; as built, `isTeaching(userId, classId)` takes a user id |
| `PrismaService` | `findMany(Result, current versions)`, `transaction(update Result: publishedAt on current versions; NotificationEvent)`, `findUnique(Result, attemptId, published)` | as built: `transaction(work)`, `$queryRaw` for the views |

Deviations from Sequence 6, each for a stated reason:

1. **"Lecturer of the class" is `classRoleOf(actor, classId)` in (`responsible`, `supporting`)**, not `isTeaching(actor, classId)`: `isTeaching` takes a user id and ignores roles (feature 002, D7), and every access decision must respect a revoked role.
2. **`publish` does not set `publishedAt`.** It sets `published_by`; the trigger `results_release_once` sets `published_at` (Constitution: the database clock).
3. **The notification is not a `NotificationEvent` written by `results`.** It goes through `NotificationsService.notify(tx, event, recipientIds)` (`backend/src/notifications/notifications.service.ts`, built by feature 006), because `notifications` owns its tables. The service has only this write path today; reading notifications is feature 011.
4. **`getOwnResult` reads the view `v_published_results`** for the summary, joined to the attempt's enrollment with `student_id` = the caller, in one query; "published version, own attempt only" of the diagram is the WHERE clause. Its `history` is read from `results` with `published_at IS NOT NULL` (D3) (plan review of 9 Dec 2026).
5. **Illustrative paths of the diagram** (`/me/results/{attempt}`, `/assessments/{id}/results/publish`) are kept, with the prefix `/api`.

### D2. Who may do what

| Operation | Check |
|---|---|
| `listForClass`, `listForAssessment`, `getAttemptResult` | `@Roles('LECTURER')` on the route, as on the routes of `AssessmentsController`; then `classRoleOf(actor, classId)` is `responsible` or `supporting`; the class is taken from the assessment or from the attempt's assessment. Unknown id or other class → `notAllowed()` |
| `publish`, `exportClassResults` | `@Roles('LECTURER')`; `isResponsibleLecturer(actor, classId)`, else `notAllowed()` |
| `releaseResponses`, `releaseAnswers` | `@Roles('LECTURER')`; `AssessmentsService.responsibleAccess(assessmentId, actor)` of feature 006, which makes the same check and answers `notAllowed()` also for an unknown assessment |
| `listOwnResults`, `getOwnResult` | `@Roles('STUDENT')`; rows are restricted in the query to attempts whose `enrollments.student_id` = the caller. Not found → `notAllowed()` (same answer for a foreign attempt, an unknown one and an unpublished result) |

No operation gives the Admin role a right: a user who is only Admin is stopped by `@Roles('LECTURER')` or `@Roles('STUDENT')` with 403 `not_allowed`, and a user who holds both ADMIN and LECTURER without a teaching assignment in the class fails the class check like anyone else (BR12). The student's enrollment status is not checked for own results (BR2): the queries do not go through `classRoleOf`, which answers `'student'` only for an active enrollment.

Ids in a path: the controllers use the parameter decorator of features 006 and 007 (`Id` in `backend/src/assessments/assessments.controller.ts`: `ParseUUIDPipe` with `notAllowed()` as its exception), so an id that is not a UUID is answered 403 `not_allowed` like an unknown id. `ResultsController` declares the same three lines for itself, because a module does not import an internal file of another module (Architecture 3.3 rule 1).

### D3. Queries on the views (`result-queries.ts`)

Views are not in the Prisma schema (feature 001, D3; `backend/prisma/schema.prisma` has no `view` block), so they are read with `prisma.$queryRaw` tagged templates, with `::uuid` casts on the parameters as in `attempt-statements.ts` of feature 007, and typed by interfaces in the same file. Marks come back as `Prisma.Decimal`; the mappers of `result-views.ts` turn them into numbers for the JSON (two decimals are exact in a JavaScript number at this size). Every query on `v_assessment_scores` and `v_published_assessment_scores` filters with `assessment_id = $1`, `assessment_id = ANY($1)` or `enrollment_id = ANY($1)` on a constant, never with a join condition (Database Design 3.5).

| Function | Reads | For |
|---|---|---|
| `attemptRows(assessmentId, page)` | `attempts` ⨝ `enrollments` ⨝ `student_profiles` ⨝ `users`, left join `v_current_results`, left join `v_published_results` (for the published version number), and an `EXISTS (…)` subquery on `exception_attempts` ⨝ `assessment_exceptions` (type `extra_attempt`) for "replaced", not a join, so an attempt that has two links (a time extension and an extra attempt) is one row and `meta.total` stays right (plan review of 9 Dec 2026) | the lecturer's list |
| `selectedAttemptIds(assessmentId)` | `v_assessment_scores` | the "counts" mark of the list and the figures |
| `figures(assessmentId)` | `v_assessment_scores`: `count(*)`, `avg`, `max`, `min` of `selected_marks`; `v_assessment_totals.max_total` | class figures |
| `overview(classId)` | per assessment of the class with `published_at IS NOT NULL` (status `published`, or `cancelled` after its publication; an assessment cancelled as a draft or as an approved exam was never open and is left out): counts of attempts by status, of current results with and without `published_at` | the class tab |
| `ownPublished(studentId, page)` and `ownPublishedOne(studentId, attemptId)` | the summary (the current published version) from `v_published_results` ⨝ `attempts` ⨝ `enrollments` (`student_id = $1`) ⨝ `assessments` ⨝ `classes`; `v_assessment_totals`; `v_published_assessment_scores` with `enrollment_id = ANY`. The `history` is not read from `v_published_results`, which keeps only the newest published version of an attempt: it comes from `results` of the attempt with `published_at IS NOT NULL`, ordered by `version_no` (newest first, as the contract), so an unpublished newer version never appears (plan review of 9 Dec 2026) | the student's pages |
| `exportRows(classId)` | `enrollments` of the class with `student_profiles`, `users`; `v_published_assessment_scores` with `assessment_id = ANY(<assessments of the class with status `published`>)` | the workbook |

**Which attempt counts (decided 14 Nov 2026, C7).** No TypeScript code chooses a score. `v_assessment_scores` (current results; lecturer's list and figures) and `v_published_assessment_scores` (published results only; student's list and export) return one row per enrollment and assessment with the `attempt_id` that counts and its `selected_marks`. As written in `database/03_views.sql`, both views:

- take only attempts with `status` `submitted` or `auto_submitted` whose result version is `graded`, so a cancelled attempt is never chosen (D11);
- leave out an attempt that an `exception_attempts` row links to an `extra_attempt` exception (the replaced attempt);
- take the rule from the student's latest `extra_attempt` exception (`assessment_exceptions.score_policy`, latest `approved_at`) when there is one, otherwise from `assessments.score_policy`;
- under `highest` take the highest `total_marks` and, between equal totals, the highest `attempt_no`; under `latest` take the highest `attempt_no`.

Feature 006 stores `score_policy = 'highest'` for every practice assessment and one attempt for midterm and final exams, so "the highest score counts" needs nothing more here. `counts` of an attempt is `attempt_id = <the view's attempt_id>` in all three places.

### D4. Publication (`ResultsService.publish(assessmentId, actor)`)

One transaction, run with `this.prisma.$transaction(work, { timeout: 30_000 })` and not with `PrismaService.transaction`: step 1 can wait for `lockAssessmentResults` behind a regrading of feature 010, which may take up to 10 seconds (SC-004 of 010), more than the 5-second default; the call is the one of `specs/010-review-regrade-exceptions/plan.md` D4 and D7 (Performance Goals); `PrismaService.transaction` is not changed (plan review of 9 Dec 2026).

1. Load the assessment with its class; `isResponsibleLecturer`, else `notAllowed()`: this check, before the transaction, gives the early 403 and may stay, but it does not decide (plan review of 9 Dec 2026). Inside the transaction read the class row and then the assessment row with `SELECT … FOR SHARE`, in this order (steps 1 and 2 of `specs/010-review-regrade-exceptions/plan.md`, "Lock order"; second round of the plan review of feature 010), as `MaterialsService.classForWrite` of feature 004 does for the class, so that a cancellation or a closing at the same moment is seen in its new state; both locks are kept to the end of the transaction. The check that decides is made inside the transaction, right after the class row was read `FOR SHARE` and before the assessment row is read: `isResponsibleLecturer(actor, classId)` again, else `notAllowed()`. A change of the responsible lecturer holds the class row, so it either commits first and the check sees the new lecturer, or waits for this transaction; the old lecturer cannot publish after losing the role (plan review of 9 Dec 2026). Assessment `status <> 'published'` → `ruleRefused('assessment_not_published', 'Only the results of a published assessment can be published.')` (decided 5 Dec 2026, G4: nothing more of a cancelled assessment is published, also of an original that was cancelled because its replacement was published; the code is the one of the releases, D8). Class `status = 'closed'` → `ruleRefused('class_closed', 'The class is closed. It is read-only.')` (decided 5 Dec 2026, G26). The code `class_closed` is the one the roster import (003) and the materials (004) already answer for a closed class; no helper is shared, each service throws it itself. The database has no rule for either case (Complexity Tracking). Then `lockAssessmentResults(tx, assessment.id)` of `backend/src/results/result-locks.ts`, before step 2 locks the attempts and chooses the current versions: a regrading or an accepted review of feature 010 for the same assessment either commits first, and step 2 publishes its new version, or waits for this transaction and publishes its new version at once (lock order: `specs/010-review-regrade-exceptions/plan.md`, "Lock order"; plan review of 5 Dec 2026).
2. Lock the attempts that may be published, after the results lock (step 4 of 010 "Lock order"; second round of the plan review of feature 010), through `tx.$queryRaw`:

   ```sql
   SELECT t.id FROM attempts t
    WHERE t.assessment_id = $assessment
      AND t.status IN ('submitted', 'auto_submitted')
    ORDER BY t.id
      FOR SHARE;
   ```

   A cancellation of an attempt (an exception of feature 010) locks the attempt row `FOR NO KEY UPDATE` and sets it to `cancelled` without the results lock. One that commits first, also while this statement waits for that row, leaves the attempt out: PostgreSQL reads the row again in its new state and checks the `WHERE` again. One that comes later waits for the end of this transaction. Without this lock the `UPDATE` below could read the state `submitted` of an attempt whose cancellation was written but not yet committed, and publish and notify the result of a cancelled attempt. Then one statement, on the locked ids only (`$locked`, a `uuid[]`; none → step 3 without running it):

   ```sql
   UPDATE results r SET published_by = $actor
    WHERE r.published_at IS NULL
      AND r.attempt_id = ANY($locked::uuid[])
      AND NOT EXISTS (SELECT 1 FROM results n
                       WHERE n.attempt_id = r.attempt_id AND n.version_no > r.version_no)
   RETURNING r.id, r.attempt_id, r.published_at;
   ```

   Only the current version of each submitted attempt that is still valid after the lock; the trigger sets `published_at`. Two lecturers at the same moment: the second finds no row. A refusal in step 1 changes nothing: results that were published before the assessment was cancelled keep their publication and stay visible to their students (spec AC-009-US3-10; a publication is never withdrawn).
3. No row → return `{ publishedCount: 0, publishedAt: null }`; no notification, no audit row.
4. Recipients = `enrollments.student_id` of the returned attempts (`notify` removes duplicates itself). `NotificationsService.notify(tx, { eventType: 'result_published', entityType: 'assessment', entityId: assessment.id, payload: { title: assessment.title, classId }, actorId: actor.id }, recipients)`: the signature and the event object are those of `notifications.service.ts`; the payload has the keys `title` and `classId` that the events of features 006 and 007 also carry.
5. `tx.audit_logs.create({ data: { actor_id: actor.id, action: 'result.publish', entity_type: 'assessment', entity_id: assessment.id, new_data: { results_published: <count> }, ip_address: actor.ip ?? null } })`. There is no audit module: every Sprint 1 and Sprint 2 service writes its row this way, in the transaction of the change (D10). `actor.ip` is `CurrentUser.ip`, which the controller passes on with the user. No mark in the row (feature 012, D4).
6. Return `{ publishedCount, publishedAt }` (the `published_at` of the returned rows).

The number N in the dialog of the client is the count when the dialog was opened. The publication publishes every current graded result that is not yet published at the moment of the confirmation (the grading job of feature 008 may have added one in between), and the success message uses `publishedCount` of the answer, which may be higher than N. The request carries no list of results and the contract does not change (plan review of 9 Dec 2026).

### D5. The lecturer's view of one attempt (`getAttemptResult`)

Returns the attempt, the student, every version of the result (`version_no`, `status`, `total_marks`, `basis`, `change_reason`, creator name, `created_at`, `published_at`), and for the current version one entry per assessment item in `position` order: prompt, `question_type`, options (`position`, `content`) of the delivered version, the response (`selected_option_id` → its `position`; `text_answer`), `awarded_mark`, `max_mark`, and the key of the marking version (`result_item_marks.marking_version_id`): `correctPosition` (the `position` of its option with `is_correct`) for `single_choice` and `true_false`, `acceptedAnswers` for `fill_blank`, `correctPositions` for `multiple_choice` (D12), plus its `feedback`. The key is expressed as a position because a marking version changed by a regrade (feature 010) has option rows of its own; positions are how the two versions are compared.

An attempt without a result (in progress, or not graded): `versions: []`, `items` with the responses only and `awardedMark: null`.

Order (decided 14 Nov 2026, C18): items are ordered by `assessment_items.position` and options by `question_options.position`, in the lecturer's view and in the student's view (D6). The shuffled order of an attempt is derived from the attempt id in feature 007 and stored nowhere; this feature never reads or rebuilds it.

A cancelled attempt (D11) is answered like any other: `attemptStatus: 'cancelled'`, `counts: false`, its responses and all versions of its result as a record. The page shows the notice of D9.

### D6. The student's view and its three levels (`result-views.ts`)

`getOwnResult(attemptId, student)` → `ownPublishedOne`; nothing found → `notAllowed()`. The mapper builds the answer in levels (spec FR-020), from the assessment's two release columns:

| Level | Condition | Fields added |
|---|---|---|
| Marks | always, for a published result | attempt, assessment, class, `versionNo`, `status`, `totalMarks`, `maxTotal`, `publishedAt`, `corrected` (`version_no > 1`), `counts` (this attempt is the selected one), `history` (the published versions: `versionNo`, `totalMarks`, `publishedAt`, `changeReason`), `items`: `assessmentItemId`, `position`, `maxMark` only (the id is needed by the review panel of feature 010; plan review of 9 Dec 2026) |
| Responses | `responses_released_at` is not null, or `answers_released_at` is not null (a key without its question means nothing) | per item: `prompt`, `questionType`, `options` (`position`, `content`), `response` (`selectedPosition`, `textAnswer`) |
| Answers | `answers_released_at` is not null | per item: `awardedMark`, `correctPosition` or `acceptedAnswers`, `feedback` |

An attempt with `status = 'cancelled'`: `cancelled: true`, `totalMarks: null`, `counts: false`, `history: []`, `items: []` at every level (D11). The fields of a higher level are absent from the JSON, not null, so a test can assert that the key does not exist. Marks per item come from the published version, never from a later unpublished one. `awardedMark` stays at the level Answers (decided 14 Nov 2026, D1). Items and options are ordered as in D5.

### D7. Export (`ResultsExportService.exportClassResults`)

Responsible lecturer. Workbook with `exceljs`, one sheet "Results":

- Row 1 (bold): "Student code", "Full name", "E-mail", "Enrollment status", then per assessment of the class with `status = 'published'`, ordered by `open_at` then `title`: "<title> (max <max_total>)".
- One row per enrollment of the class (every status), ordered by `student_code`: the four values, then the `selected_marks` of `v_published_assessment_scores` for that enrollment and assessment as a number, or an empty cell. Published scores only (decided 14 Nov 2026, D3); the view already gives the highest published score of a practice assessment and never the score of a cancelled attempt (D3 "Which attempt counts", D11), so the export has no rule of its own.
- Written with `exceljs` (`^4.4.0`, the library `roster-workbook.ts` of feature 003 reads with; `workbook.xlsx.writeBuffer()`). Returned as `StreamableFile` with content type `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` and `Content-Disposition: attachment; filename="results-<class code>-<YYYYMMDD>.xlsx"`. The date is the date of the database time (`DbClock.now()`) in the time zone `Asia/Ho_Chi_Minh`, a constant `EXPORT_TIME_ZONE` in `ResultsExportService`, formatted with `Intl.DateTimeFormat` (the API runs in UTC and the users in UTC+7, so the name does not change at 0:00 and 7:00 in a way the user does not expect) (plan review of 9 Dec 2026). Not wrapped in the envelope: `EnvelopeInterceptor` passes a `StreamableFile` through, as for the material files of feature 004. No audit row: nothing changes.

### D8. Releases (`AssessmentReleaseService`, module `assessments`)

`releaseResponses(assessmentId, actor)` and `releaseAnswers(assessmentId, actor)`; `actor` is an `AssessmentActor` (`assessments.service.ts`: the policy user plus `ip`). The service is built like `AssessmentApprovalsService` of feature 006: it injects `PrismaService`, `DbClock` and `AssessmentsService`. Each operation:

1. `AssessmentsService.responsibleAccess(assessmentId, actor)`: `notAllowed()` unless the caller is the responsible lecturer of the class of the assessment, also for an unknown id. This check, before the transaction, gives the early 403 and may stay, but it does not decide (plan review of 9 Dec 2026). `now = DbClock.now()`.
2. One transaction, run with `this.prisma.$transaction(work, { timeout: 30_000 })` as D4, because the assessment row `FOR NO KEY UPDATE` can wait behind a regrading of feature 010 that holds it `FOR SHARE` (plan review of 9 Dec 2026, second round). Read the class row with `SELECT … FOR SHARE`; then, before the assessment row is read, check the responsible lecturer again inside the transaction (`ClassPolicy.isResponsibleLecturer(actor, classId)`, else `notAllowed()`), because a change of the responsible lecturer holds the class row and either commits first or waits for this transaction: this is the check that decides (plan review of 9 Dec 2026). Then read the assessment (`status`, the four release columns) with `SELECT … FOR NO KEY UPDATE`, in this order (as in D4 step 1). The assessment row is locked for writing at once because step 3 updates it: two releases of the same assessment at the same moment then run one after the other instead of both holding the row `FOR SHARE` and waiting for each other (plan review of 5 Dec 2026). An extra attempt of feature 010 (D8), which reads the row `FOR SHARE`, waits for the release or the release waits for it. `status <> 'published'` → 409 `assessment_not_published`. Class closed → 409 `class_closed`. The two codes are raised with `ruleRefused(code, message)`; they are new in this module, and their messages are in "Errors raised by the application".
3. `tx.assessments.updateMany({ where: { id, status: 'published', responses_released_at: null }, data: { responses_released_by: actor.id, responses_released_at: now, updated_at: now } })` (or the `answers_*` pair). The database does not set a release time; the service writes the database time, as `AssessmentsService` does for `updated_at`. Count 0: already released → return the state unchanged, no audit row.
4. For answers the database may refuse: `ck_assessments_answers_after_close` (kind `assessed` and the written time is before `close_at`) or `assessments_answers_sittings_open` (kind `assessed` and an attempt of the assessment is `in_progress`, or an `assessment_exceptions` row of type `extra_attempt` has `effective_until` after the statement time). Both become 409 with the rule id through `toApiError` of feature 001; this feature adds their messages. The service does not test these conditions itself (Constitution II).
5. `auditAssessment(tx, actor, 'assessment.release_responses' | 'assessment.release_answers', assessmentId, { new_data: { responses_released_at } | { answers_released_at } })`: the helper of `assessments.service.ts` that the other operations of the module use (`entity_type` `assessment`, `ip_address` from the actor).
6. Return `{ id, responsesReleasedAt, answersReleasedAt }`.

No notification (decided 14 Nov 2026, D5). After the answers of an assessed assessment are released the database refuses new attempts (`attempts_answers_released`, already mapped by feature 007: "The answers of this assessment have been released; it can no longer be taken."); the dialog warns about it. `AssessmentsService` and the pages of feature 006 are not changed: the editor of an assessment does not show the releases.

### D9. Client

- Routes (`features/results/routes.tsx`, added by hand to `app/router.tsx`). `classRoutes: ClassTabRoute[]` (the type of `features/classes/api.ts`, as the tabs of features 004 and 006): `{ path: 'results', label: 'Results', element: <ClassResultsTab />, visible: (classDetail) => classDetail.myRole === 'responsible' || classDetail.myRole === 'supporting' }`, and two routes inside the class page that are not tabs (`visible: () => false`, like `materials/:publicationId` of feature 004): `results/:assessmentId` → `ClassResultsPage` and `attempts/:attemptId/result` → `AttemptResultPage`. `resultRoutes: RouteObject[]` for the student, inside `AppLayout` beside `attemptAppLayoutRoutes` of feature 007: `my-results` → `MyResultsPage` and `my-results/:attemptId` → `MyResultPage`, each wrapped in `<RequireRole role="STUDENT">`. The addresses are `/classes/:classId/results`, `/classes/:classId/results/:assessmentId`, `/classes/:classId/attempts/:attemptId/result`, `/my-results`, `/my-results/:attemptId`.
- Menu: a `NavLink` "My results" (`/my-results`) in `AppLayout.tsx`, in the block of lecturers and students, shown when the role view is Student, under "Assessments" of feature 007; the breadcrumbs of the three class result pages and of `/my-results` ("Home / My results") are computed in `frontend/src/app/header-breadcrumb.ts` (`headerBreadcrumb`, with its test file `header-breadcrumb.test.ts`), not in `AppLayout.tsx`, which only calls it; without a branch there, a class path ends as "Roster" and `/my-*` falls back to "Home / My classes" (plan review of 9 Dec 2026); `handleRoleChange` leaves `/my-results` when the view changes away from Student, as it does for `/my-assessments`.
- Where the student comes from: the confirmation of feature 007 (`AttemptConfirmation.tsx`) already says "Results will appear once published by your lecturer." This feature does not change the pages of 007; the student reaches a result through the menu entry and through the notification: the target of `result_published` in `frontend/src/features/notifications/notification-text.ts` is changed from `null` to `/my-results` when the route is installed (T033; `specs/011-notifications-progress/data-model.md` section 3; plan review of 9 Dec 2026).
- Class, role and closed state: the tab and the two lecturer pages read the class with `useOutletContext<ClassDetail>()`, as `ClassAssessmentsPage` of feature 006 does; `classDetail.myRole` decides who sees the actions and `classDetail.readOnly` (true for a closed class) hides them. The types `ClassDetail` and `ClassTabRoute` are imported from `features/classes/api.ts`, the one import between feature folders that the class tabs of features 004 and 006 also have.
- Shared parts: `PageHeader`, `Dialog`, `FormField` (`ErrorBanner`, `DialogActions`), `StatusBadge`, `formatDateTime` and `getErrorMessage` of `shared/ui`; `Table`, `Badge`, `Button`, `Card` of `components/ui`. `ListPager` and `formatMarks` exist only inside `features/assessments`, and a feature folder may not import another one (Architecture 3.4): this feature has its own `formatMarks` in `api.ts` and its own "Previous" / "Next" on the one paged list (decided 5 Dec 2026, G30; open question 19). The look of the five screens is decided by the design task T065 (plan task 3.4) and recorded in `DESIGN.md`.
- `ClassResultsTab`: table per assessment: title, kind, closes, submitted attempts, published and unpublished results, figures (students with a score, average, highest, lowest "of max"), release state, written "Not released", "Responses released", "Answers released" or "Responses and answers released" (these four texts are the ones of `DESIGN.md` and quickstart.md; plan review of 9 Dec 2026); "Open". Empty state "No assessment with attempts yet." (the tasks and `DESIGN.md` use this text). Button "Export to Excel" for the responsible lecturer (plain link `<a href="/api/classes/<classId>/results/export">`, so the browser downloads the file with the session cookie; a GET needs no CSRF token).
- `ClassResultsPage`: header with the figures; table of attempts: student code, name, attempt number, state label, marks "7 / 10" or "Not graded" or "Cancelled", "Counts" mark, "Replaced" mark, "Published" (date) or "Not published" (and "published: version n" when the current version is newer); actions for the responsible lecturer: "Publish results" (`PublishResultsDialog`: "Students will see the marks of N results. This cannot be undone."), "Release responses", "Release answers" (`ReleaseDialog` with the consequence; for answers of an assessed assessment: "No new attempt can be started afterwards."). After publishing with nothing to publish: "There was nothing new to publish." 409 messages are shown above the table. For an assessment whose `status` is `cancelled` the three actions are not shown, and the notice "This assessment was cancelled. Nothing more of it is published." stands above the table (decided 5 Dec 2026, G4); the lines, the figures and the attempts stay readable.
- `AttemptResultPage`: student, attempt, versions table, and `ResultItemList` in lecturer mode (answer, key, mark). For `attemptStatus` `cancelled` the notice "This attempt was cancelled. Its result does not count." stands above the versions table.
- `MyResultsPage`: table: class, assessment, attempt, marks or "Cancelled", "Counts" mark, published on, "Open". Empty state "No published results yet."
- `MyResultPage`: total and maximum, "Corrected" notice with the history when `corrected`, and `ResultItemList` in student mode: at level Marks the numbered questions with their maximum; at level Responses the texts and the student's answers; at level Answers also key, mark and explanation. Notices: "Your responses have not been released." / "The correct answers have not been released."
- Marks are printed with up to two decimals; times in the browser's time zone.

### D10. Audit rows

Written in the same transaction as the change. There is no audit module and no shared audit service: each service of Sprints 1 and 2 calls `tx.audit_logs.create` itself or through a small helper of its own module (`auditAssessment` in `assessments.service.ts`, `audit` in `materials.service.ts`, the helper of `auth/account.ts`). `ResultsService` calls `tx.audit_logs.create` (D4 step 5); `AssessmentReleaseService` calls `auditAssessment` (D8 step 5). Columns written: `actor_id`, `action`, `entity_type` `assessment`, `entity_id` = the assessment id, `new_data`, `ip_address`; `occurred_at` is the database default:

| `action` | Data |
|---|---|
| `result.publish` | new `{ results_published: <count> }` |
| `assessment.release_responses` | new `{ responses_released_at }` |
| `assessment.release_answers` | new `{ answers_released_at }` |

No mark, answer or key is written (BR12; feature 012, D4).

### D11. Results of cancelled attempts (decided 14 Nov 2026, E1)

No code of any feature writes `results.status = 'cancelled'`; the rows of `results` stay as grading wrote them. Module `results` derives "cancelled" when it reads: a result whose attempt has `attempts.status = 'cancelled'` does not count. `results` reading `attempts` is an allowed dependency (Architecture 3.3). Where the condition sits:

| Place | How the cancelled attempt is left out |
|---|---|
| Publication (D4) | the UPDATE takes only attempts with `status` `submitted` or `auto_submitted` |
| Attempt that counts, figures, export (D3, D7) | both score views take only `submitted` and `auto_submitted` attempts |
| Overview counts (D3 `overview`) | `results.published`, `unpublished` and `notGraded` count submitted attempts; cancelled attempts are counted in `attempts.cancelled` only |
| Lecturer's list (`toAttemptRow`) | a row with `attemptStatus` `cancelled` gets `result: null`, `publishedVersionNo: null`, `counts: false`, whatever result rows exist; the page prints "Cancelled" |
| Student's list and result (`toMyResultSummary`, `toStudentDetail`, D6) | `cancelled: true`, `totalMarks: null`, `counts: false`, `history: []`, `items: []`. Only an attempt whose result was published before the cancellation reaches these mappers, because the queries read `v_published_results` |
| Lecturer's view of one attempt (D5) | not left out: responses and versions are shown as a record, under the notice of D9 |

The two mappers use one helper `isCancelled(attemptStatus)` in `result-views.ts`, so the rule is written once. The same helper treats a result version with `status = 'cancelled'` as cancelled, only because the enum value exists; no feature creates such a version. Features 008 and 010 follow the same decision (a cancelled attempt is not regraded, not open to a review request and not corrected).

### D12. Multiple-answers questions (SCR-1 is merged)

The answers of 14 Nov 2026 add the question type `multiple_choice` ("Multiple answers"; `Questions_Human.md` C3). The schema change SCR-1 was merged in Sprint 2 with the names this plan had assumed: the value `multiple_choice` of the enum `question_type`, and the table `response_options (attempt_id, assessment_item_id, option_id)` whose rows are the ticked options (`database/01_schema.sql`). The `responses` row of such an answer keeps `revision` and `saved_at`, and both answer columns are NULL. A question of this type has 2 to 5 options, one or more of them correct (decided 22 Nov 2026, F4). Feature 008 already grades the type (`grading.rules.ts`, `grading-input.ts`).

For an item whose `question_type` is `multiple_choice`:

- the response is the set of `response_options` rows of the attempt and item, returned as `response.selectedPositions`: the `position` of each ticked option, ascending; an empty array means no answer. `selectedPosition` and `textAnswer` are null;
- the key is `correctPositions`: the `position` of every option with `is_correct` of the marking version, ascending. `correctPosition` is null and `acceptedAnswers` is empty;
- levels for a student (D6): `selectedPositions` belongs to `response`, so it appears at the level Responses; `correctPositions` appears at the level Answers together with `awardedMark`, which is the full `max_mark` or 0 (all or nothing, `Questions_Human.md` C20, marked by feature 008);
- `ResultItemList` prints the options as check boxes, marks every ticked option, and in lecturer mode and at the level Answers marks every correct option.

Tasks T061 to T064 hold this work. They are no longer blocked; they keep their numbers and run at the end of the story they belong to.

## Database rules and API errors

Raised by the database, mapped by feature 001 to 409 with `error.code` = rule id (`ruleIdOf` in `backend/src/prisma/db-error.ts`); this feature adds the two messages to `backend/src/prisma/rule-messages.ts`, which has no entry for them yet:

| Rule id | Raised by | Message |
|---|---|---|
| `ck_assessments_answers_after_close` | release answers of an assessed assessment before its closing time | "The correct answers of an assessed assessment can be released only after its closing time." |
| `assessments_answers_sittings_open` | release answers of an assessed assessment while an attempt is in progress or a make-up sitting (an `extra_attempt` exception) has not ended | "The answers cannot be released yet: an attempt is still in progress or a make-up sitting has not ended." |

Must never surface (a defect if they do): `results_published_once` (the UPDATE has `published_at IS NULL` in its WHERE clause), `results_reviewed_once` (this feature never writes the review columns), `results_immutable`, `results_no_delete`, `results_append_only` (raised by the trigger `results_no_truncate` through `trg_append_only()` of `database/02_business_rules.sql`; plan review of 9 Dec 2026), `result_item_marks_append_only`, `ck_results_published`, `ck_assessments_responses_release`, `ck_assessments_answers_release` (person and time are always written together), `assessments_config_locked`, `assessments_under_approval_locked` (only the release columns are written, on a published assessment).

Errors raised by the application:

| Status | Code | When |
|---|---|---|
| 403 | `not_allowed` | role or class check failed; a result that is not the caller's, not published, or unknown; an id in the path that is not a UUID |
| 400 | `validation_failed` | paging values (`page`, `limit`) |
| 409 | `class_closed` | publish or release in a closed class; message "The class is closed. It is read-only." The code exists (`roster-import.service.ts`, `materials.service.ts`); the two services of this feature raise it with `ruleRefused` (decided 5 Dec 2026, G26; open question 17) |
| 409 | `assessment_not_published` | publish or release for an assessment whose status is not `published`, in particular a cancelled one (also the original of a replacement). Messages: publish "Only the results of a published assessment can be published." (decided 5 Dec 2026, G4); release "Only a published assessment can release responses or answers." New code of this feature in modules `results` and `assessments` |

## Test approach

| Level | What | Where |
|---|---|---|
| Unit (real database) | `result-queries.ts`: the attempt that counts under `highest`, with a tie, with a cancelled attempt and with an `extra_attempt` exception of policy `latest`; `result-views.ts`: the three levels and the cancelled case (keys present or absent); `ResultsService.publish`: current versions only, submitted attempts only, idempotent, notification recipients, audit row, closed class, cancelled assessment; figures against hand-computed values; `ResultsExportService`: header, one row per enrollment, empty cells, selected score; `AssessmentReleaseService`: each release once, the two database refusals | `backend/src/results/*.spec.ts`, `backend/src/assessments/assessment-release.service.spec.ts` |
| API | every endpoint: allowed case and refused case per role (responsible, supporting, lecturer of another class, owner student, other student, Admin, no session); the visibility matrix (unpublished / marks / responses / answers × owner / other student); same answer for a foreign, an unknown and an unpublished result; the workbook read back with `exceljs` | `backend/test/results/*.api-spec.ts`, `backend/test/assessments/assessment-release.api-spec.ts` |
| Client unit | conditional rendering by role and state: the three line states ("0 / 10", "Not graded", "Cancelled"), "Counts" and "Replaced", the action buttons by class role and closed class, `ResultItemList` by mode and level, the notices of `MyResultPage`, the export link | `frontend/src/features/results/*.test.tsx` |
| System | lecturer reviews and publishes, student sees the mark; releases change what the student sees; export downloads a file. Each journey file calls `reloadSeed()` of `e2e/helpers/seed.ts` first and signs in with the helpers of `e2e/helpers/` | `e2e/tests/results-*.spec.ts`, `my-results.spec.ts` |
| Manual | the file opened in Excel (SC-005); figures against a hand calculation (SC-006); three browsers | quickstart.md |

API and unit tests never change the seed class: each test builds its own class, lecturers, students, assessment, attempts and results with the factories. All factories have the form `createX(db, options)`. The ones that exist are used as they are: `createUser`, `createClass`, `createTeachingAssignment`, `createEnrollment`, `createPublishedAssessment`, `createAttempt`, `createResponse`, `finalizeAttemptRow`, `setEnrollmentStatus`. The three new ones (`createSubmittedAttempt`, `createResult`, `closeAssessmentWindow`) insert rows directly, in the order the triggers require, so the tests do not depend on the endpoints of features 007 and 008. A test that wants the result of the real grader calls `GradingService.grade(attemptId)`; the grading job is off in tests (`GRADING_INTERVAL_MS=0` in `backend/test/helpers/global-setup.ts`). A second result version is inserted with `basis: 'manual'`, `createdBy` and `changeReason`, because the bases `regrade` and `review` need rows of feature 010 (`ck_results_regrade`, `ck_results_review`). An `assessment_exceptions` row is inserted by the test itself; its factory comes with feature 010.

Client unit tests (decided 14 Nov 2026, `Questions_Human.md` E8) use Vitest and React Testing Library, sit next to the component as `*.test.tsx`, mock the hooks of `api.ts`, and cover client logic only (what is rendered for which role, state and level); they do not repeat the Playwright journeys. Each story phase of tasks.md has one such task before its client tasks.

## Complexity Tracking

The data rules below are kept by the application only, although principle II puts data rules in the database. They are recorded here as feature 006 and 007 recorded theirs on 22 Nov 2026 (`Questions_Human.md` F13). They are accepted for the MVP (decided 5 Dec 2026, G27; open question 18): the services read the rows they depend on with `FOR SHARE` inside the transaction. Everything else: no violation.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| A release happens once: the first person and time are kept by the condition `…_released_at IS NULL` of the UPDATE in `AssessmentReleaseService` only. The database checks that person and time are set together, not that they never change | `trg_assessments_guard` protects the configuration and the items of a published assessment; the four release columns are not in its list | Adding the columns to the trigger: a schema change for a rule that one service writes through |
| Results are published, and responses and answers released, only for an assessment in the state `published` (`assessment_not_published`), by `ResultsService.publish` and `AssessmentReleaseService` only; the publication part was added on 5 Dec 2026 (G4) | The database has no rule that ties a publication of results or a release to the state of the assessment | A CHECK on `status` with the release columns, and a trigger on `results` that reads `assessments.status`: a schema change; the CHECK would also refuse the cancellation of an assessment whose answers are released. The services read the assessment row with `FOR SHARE` instead |
| A closed class is read-only for the publication of results and for the two releases (`class_closed`), by `ResultsService.publish` and `AssessmentReleaseService` only (decision of 13 Nov 2026, BR16). The database refuses in a closed class only the publication of an assessment (`assessments_class_closed`) and the start of an attempt | The decision came after the schema was fixed | Triggers on `results` and `assessments` that read `classes.status`: a schema change; the services read the class row with `FOR SHARE` instead |

## Open questions

1. **Closed class** (spec, AC-009-US2-09). Resolved on 13 Nov 2026 (`Questions_Human.md` A5; recorded under BR16 on 22 Nov 2026, F14): publish and both releases are refused with `class_closed` (D4 step 1, D8 step 2).
2. **Marks per question** (spec, story 5). Resolved on 14 Nov 2026 (D1): with the released answers, as implemented.
3. **Review columns.** Resolved on 14 Nov 2026 (D4): review is reading. `results.reviewed_by` and `reviewed_at` and the rule `results_reviewed_once` exist in the database and stay unused; the columns stay NULL.
4. **`result_status` value `cancelled`.** Resolved on 14 Nov 2026 (E1): nothing writes it; module `results` derives "cancelled" from `attempts.status` when reading (D11). The enum value and the "not graded" branch of `ck_results_total` stay in the database unused; whether to remove them is for the database owner and no feature depends on it.
5. **What feature 008 delivers.** As built: for every finalized attempt `GradingService.grade` writes a `results` row with `version_no = 1`, `status = 'graded'`, `basis = 'auto'`, `created_by` NULL, and one `result_item_marks` row per item. `GradingJob` runs every `GRADING_INTERVAL_MS` (default 10 seconds; 0 switches it off, as in the API tests); a result exists within 60 seconds (decided 22 Nov 2026, F9). "Not graded" is the state in between, and a publication in that window simply does not include the attempt yet (spec, AC-009-US2-05). This plan reads the tables only and does not call `GradingService`.
6. **Seed.** Checked on 1 Dec 2026: the seed after Sprint 2 ends with AS1 "Week 3 quiz" (published, practice) and AS2 "Midterm exam" (draft) and has no attempt and no result. AS3 with its two attempts and results is added here by T003 (the plan of 008 refers to these results as RS1 and RS2). The names AS3, AT1 and AT2 are used by the quickstarts of 009, 010 and 011. AS3 is one more published assessment of class `SE101-A`: see open question 20.
7. **Names for the diagrams**: see D1. Sequence 6 should show `NotificationsService` as a lifeline in part 1, replace `isTeaching` by the class-role check, show that the database sets the publication time, and change "422" to "409" in its endpoint table. `AssessmentReleaseController` and `AssessmentReleaseService` are new and belong to a Sprint 3 design class diagram. Done on 1 Dec 2026: Sequence 6 was redrawn from this plan; the review part moved to the new Sequence 10.
8. **Multiple-answer questions.** Resolved: SCR-1 was merged in Sprint 2. The enum value `multiple_choice` and the table `response_options` exist; D12 and tasks T061 to T064 are built with the rest. `selectedPositions` and `correctPositions` are the field names of this contract.
9. **Seed without several attempts.** The seed has no student with two attempts of a practice assessment and no cancelled attempt; the API tests build both with the factories, and quickstart.md part F makes them by hand through features 007 and 010.

Opened on 1 Dec 2026 and answered on 5 Dec 2026 (`Questions_Human.md`, part G). The numbers are kept because spec.md, tasks.md and contracts/api.md refer to them. Questions 10 to 16 were for the Product Owner, 17 to 20 for the Tech Lead.

10. **A lecturer still reads a cancelled attempt.** Answered 5 Dec 2026 (G5): as assumed. Assumed: the page of a cancelled attempt shows the responses and the versions of its result as a record, under the notice that the result does not count. Otherwise: the page shows the notice only, and `getAttemptResult` returns no items for a cancelled attempt.
11. **Score rule of an extra-attempt exception.** Answered 5 Dec 2026 (G6): as assumed; no change request for the views. Assumed: an exception that states "latest" overrides "highest" for that one student, also in a practice assessment. This is what `v_assessment_scores` and `v_published_assessment_scores` do today. Otherwise: a schema change request for the two views.
12. **Tie under "highest".** Answered 5 Dec 2026 (G7): as assumed. Assumed: when several attempts share the highest score, the latest of them is marked "Counts". The views do this (`total_marks DESC`, then `attempt_no DESC`). Otherwise: the same change request as for question 11.
13. **Question numbers of a review.** Answered 5 Dec 2026 (G9): as assumed. Assumed: lecturer and student see the lecturer's order (`assessment_items.position`), not the shuffled order of the attempt (feature 007, D10). Otherwise: the student's page orders the items with the order key of feature 007, which module `results` would have to get from an exported service of `attempts`.
14. **Multiple answers at the three levels.** Answered 5 Dec 2026 (G9): as assumed. Assumed: the ticked options appear with the released responses, the correct options and the mark with the released answers, as for the other types.
15. **Results of a cancelled assessment.** Answered 5 Dec 2026 (G4, option B, changed from the draft): nothing more of a cancelled assessment is published. An assessment can be cancelled after students have submitted attempts, also when its replacement is published (US-3.8, feature 006). Its line stays in the lecturer's lists and its lecturers read its results; "Publish results" is refused with `assessment_not_published` (D4 step 1, T018, T021; the code the releases already answer, so no new code); its responses and answers cannot be released (`assessment_not_published`, unchanged, T044), and it has no column in the export (unchanged, T037). T011 is unchanged: the lists still show the cancelled assessment. Also decided (G4): results published before the cancellation stay visible to their students (spec AC-009-US3-10; a publication of results is never withdrawn); feature 010 still lets the responsible lecturer decide a review request that was open before the cancellation, as in a closed class.
16. **Two releases, one use case.** Answered 5 Dec 2026 (G8, option C): UC-49 is renamed "Release responses and answers" (it was "Release correct answers"). BR10 and US-5.4 have two separate actions (release the responses, release the answers); UC-49 covers both, and the release of the responses is its alternative flow 1a. The screens, endpoints and audit actions stay separate. Only documents change; nothing in the code depends on the answer.
17. **Code for the closed class.** Answered 5 Dec 2026 (G26): `class_closed`, as assumed. The closed class is refused today with three codes: `class_closed` (roster import, materials), `material_publications_class_closed` and the database id `assessments_class_closed` (a draft or a publication of an assessment). Assumed: this feature answers `class_closed`, with the message "The class is closed. It is read-only." Otherwise: the two releases answer `assessments_class_closed` like the rest of module `assessments`, and contracts/api.md changes in two lines.
18. **Application-only rules.** Answered 5 Dec 2026 (G27): accepted for the MVP, as F13 did for Sprint 2; the services read the class row (and, for a publication, the assessment row) `FOR SHARE` in the transaction. The three rules of "Complexity Tracking" repeat for Sprint 3 what F13 accepted for Sprint 2. Otherwise: a schema change request to the database owner before T021 and T044.
19. **Pager and marks format in the client.** Answered 5 Dec 2026 (G30): own copies, as assumed. `ListPager` and `formatMarks` are inside `features/assessments`; `features/attempts` has its own `formatMarks`. Assumed: this feature keeps its own copies, as feature 007 did. Otherwise: one task moves both to `shared/ui` first; that changes files of features 006 and 007.
20. **AS3 in the seed class.** Answered 5 Dec 2026 (G28): as assumed; T003 is merged first and on its own, because features 010 and 011 build on AS3. AS3 becomes a second published assessment of `SE101-A`. The Sprint 2 journeys select assessments by title, so no journey was found that counts them; S1 and S2 will see one more card ("Closed", 1 used) on "My assessments", and L1 one more line in the class tab of feature 006. Assumed: accepted, and T003 runs the Sprint 2 API tests and journeys. Otherwise: AS3 goes into a new seed class with its own enrollments.

## Decisions of 14 Nov 2026

From `Questions_Human.md` (D1 to D6, E1, E12, and the part of C7 on which score counts). No answer changes an endpoint or adds a class.

Answered as assumed, no design change: D1 (open question 2), D2 (practice quizzes are published like the others), D3 (the export holds published scores only, D7), D4 (open question 3), D5 (no notification on release, D8), D6 (a lecturer of the class sees the keys: D2 and D5 check the class role only, never a bank permission), E12 (the two release classes stay in module `assessments`).

Applied with a change in this plan:

1. **E1, results of cancelled attempts (open question 4): derived when reading.** New section D11. Two small changes against the draft: the lecturer's list returns `result: null` for a cancelled attempt, and the student's detail returns `history: []` for it, so that no list or student page carries the marks of a cancelled attempt.
2. **C7, which score counts: the highest for practice assessments.** The score views already choose the attempt (D3, "Which attempt counts"); the unit test of `result-queries.ts` gets the cases tie, cancelled attempt and exception policy.
3. **C18, shuffled order (feature 007).** Reviews keep the lecturer's order (D5, D6); one assertion each in the lecturer's and the student's API tests.
4. **C3, multiple answers (feature 005).** New section D12 and tasks T061 to T064 (they waited for SCR-1 until it was merged in Sprint 2).
5. **E8, client unit tests.** One task per story phase (T056 to T060); "Test approach" above.

## Changes of 1 Dec 2026 (Sprint 2 as built)

The plan was read against `main` after Sprint 2 (code of features 001 to 008, `database/01_schema.sql`, `02_business_rules.sql`, `03_views.sql`, the seed). No endpoint, screen or decision of the Product Owner changed. Checked and left as they were: the five views and "which attempt counts" (D3), "one UPDATE publishes" with the trigger `results_release_once` setting `published_at` and refusing a later change with `results_published_once` (D4), the two database rules of the release of answers (D8), the event type `result_published`, the call of `NotificationsService.notify` (D4 step 4).

1. **SCR-1 is merged.** D12, Technical Context, open question 8 and tasks T061 to T064 no longer wait; the names `multiple_choice` and `response_options` are those of the schema.
2. **Module `results` exists** with `GradingService`, `GradingJob` and their files (feature 008). The source tree marks what is new and what changes; `ResultsModule` gains the imports `PolicyModule` and `NotificationsModule`.
3. **Releases reuse what module `assessments` has**: `AssessmentsService.responsibleAccess`, `auditAssessment`, `AssessmentActor`, the parameter decorator `Id`, `@Roles('LECTURER')` (D2, D8). The service writes the release time from `DbClock.now()`; the database sets no release time.
4. **Three rules are kept by the application only**: a release happens once, a release needs a published assessment, a closed class refuses publication and releases. They are in "Complexity Tracking" (the earlier text said "nothing to justify").
5. **Errors**: an id in the path that is not a UUID answers 403 `not_allowed`, not 400 (the convention of features 006 and 007). The list of rules that must never surface names `results_append_only` and `result_item_marks_append_only`; `results_no_truncate` is only the name of the trigger, and the rule id it raises is `results_append_only` (corrected in the plan review of 9 Dec 2026; this text said that the id does not exist). `class_closed` is an existing application code; `assessment_not_published` is new.
6. **Audit**: there is no audit service. `ResultsService` writes `tx.audit_logs.create` with `ip_address` from `CurrentUser.ip`; the releases use `auditAssessment` (D10).
7. **Seed**: the seed has no AS3, no attempt and no result today (open question 6); T003 adds them, with new keys in `seed-data.json`, code in `backend/scripts/seed.ts` and the entry `assessments.as3` in `e2e/helpers/seed.ts`.
8. **Factories** have the form `createX(db, options)`; the three new ones build on `createAttempt`, `createResponse` and `finalizeAttemptRow` ("Test approach").
9. **Client**: `app/router.tsx` is written by hand and changes; `features/results/` is a new folder; the two lecturer pages are routes inside the class page; "My results" is a `NavLink` of `AppLayout.tsx`; the shared parts are named in D9. The design of the five screens is task T065 (plan task 3.4).
10. **Assessments listed**: those with `published_at` set, so an assessment cancelled before its publication is left out; the original of a replacement (US-3.8) is listed as cancelled (D3, open question 15).
11. **Open questions 10 to 20** are new: five assumptions of the spec, the cancelled assessment, the use case of the two releases, and four points for the Tech Lead.

## Changes of 5 Dec 2026 (answers to part G of `Questions_Human.md`)

1. **G4, option B (changed from the draft): nothing more of a cancelled assessment is published.** D4 step 1 reads the assessment row `FOR SHARE` and refuses a publication with `assessment_not_published` when its status is not `published`; D9 hides the three actions of `ClassResultsPage` for a cancelled assessment and shows a notice; the errors table and Complexity Tracking name the publication too. The releases and the export already refused a cancelled assessment and are unchanged; the lists still show it. Spec: AC-009-US2-10, AC-009-US3-10, FR-028. Tasks: T018, T021, T027, T054, T057, T060 (see tasks.md).
2. **G8, option C**: UC-49 is "Release responses and answers" (open question 16). No design change.
3. **Kept as written (decided)**: G5, G6, G7, G9 (open questions 10 to 14), G26 (open question 17), G27 (open question 18 and Complexity Tracking), G30 (open question 19, D9), G28 (open question 20; T003 is merged first and on its own). G1 and G35 concern tasks.md only.
4. **Plan review of 5 Dec 2026** (feature 010): D4 step 1 takes the results lock of the assessment, `lockAssessmentResults(tx, assessment.id)` of `backend/src/results/result-locks.ts`, before step 2 chooses the current versions, so a publication and a regrading or an accepted review of feature 010 run one after the other (010 plan.md, "Lock order"). T021 creates the helper if feature 010 has not created it yet. Second round: D4 step 1 reads the class row before the assessment row, both `FOR SHARE` to the commit; D4 step 2 first locks the submitted attempts `ORDER BY id FOR SHARE` after the results lock and publishes the results of the locked attempts only, so that an attempt cancelled at the same moment is never published nor notified; D8 step 2 reads the class before the assessment, as D4 does (the order of 010 plan.md "Lock order").
