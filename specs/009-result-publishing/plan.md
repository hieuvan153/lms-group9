# Implementation Plan: Result publishing and export

**Branch**: `009-result-publishing` | **Date**: 2026-11-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/009-result-publishing/spec.md`

## Summary

Add the reading and publishing side to module `results` with the messages of Sequence Diagram 6, parts 1 and 2: `ResultsController` and `ResultsService` list the results of a class and of an assessment for its lecturers, show one attempt with responses, keys and marks, publish the unpublished current results of an assessment in one statement (responsible lecturer; publication time set by the database trigger `results_release_once`), and give a student their own published results through the views `v_published_results` and `v_published_assessment_scores`. `ResultsExportService` writes the class results as an .xlsx workbook with `exceljs`. The two releases of US-5.4 change the table `assessments`, which module `assessments` owns, so `AssessmentReleaseController` and `AssessmentReleaseService` are added there. Publication notifies the students through `NotificationsService.notify` and writes an audit row in the same transaction.

## Technical Context

**Language/Version**: TypeScript (strict) on Node.js 24 LTS (feature 001)

**Primary Dependencies**: from 001 and 002; `exceljs` (added by feature 003 for the roster import; here it writes a workbook). No new package.

**Storage**: PostgreSQL 18; tables written: `results` (columns `published_by`, `published_at` only), `assessments` (columns `responses_released_by`, `responses_released_at`, `answers_released_by`, `answers_released_at` only), `audit_logs`, and through `NotificationsService`: `notification_events`, `notifications`; read: `attempts`, `responses`, `result_item_marks`, `assessment_items`, `question_versions`, `question_options`, `question_accepted_answers`, `enrollments`, `classes`, `users`, `student_profiles`, `exception_attempts`, `assessment_exceptions`; views read: `v_current_results`, `v_published_results`, `v_assessment_totals`, `v_assessment_scores`, `v_published_assessment_scores`

**Testing**: Jest unit tests beside the code, Supertest API tests in `backend/test/results/` and `backend/test/assessments/`, Playwright journeys in `e2e/tests/`

**Target Platform**: as feature 001

**Project Type**: Web application (API + client)

**Performance Goals**: publication of 30 results in one statement, answered within 3 seconds including 30 notifications (SC-002); export of 30 students × 5 assessments within 5 seconds (SC-005); the score views are always filtered by a constant id or array of ids, as the Database Design requires

**Constraints**: `results` may depend only on `attempts`, `notifications`, `auth`, `policy`, `prisma`; `assessments` only on `classes`, `notifications`, `auth`, `policy`, `prisma` (Architecture 3.3); each table is written by its owner module; no schema change; publication and release times from the database; the Admin role alone reads nothing here

**Scale/Scope**: 5 stories, 9 endpoints, 5 screens; classes of about 30 students, a handful of assessments per class

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Result |
|---|---|
| I. Requirements come first | Pass. Traces to US-5.2 to US-5.6, F5.2 to F5.6, BR10, BR12, BR16, BR2, BR6, BR8, Sequence 6, Use Case Diagram 3. Two open points are marked in the spec (closed class; marks per question). No "mark as reviewed", no automatic publication, no un-publish is added. |
| II. The database guards data, the application guards access | Pass. "Published once", the publication time, "answers only after the close and after every sitting" and the selected score are the database's (`results_release_once`, `ck_assessments_answers_after_close`, `assessments_answers_sittings_open`, the score views). The services decide who may read and act: teaching assignment, responsible lecturer, ownership of the attempt, publication and release state. A refused request never tells whether the record exists. |
| III. Simplicity first | Pass. No new dependency; publication is one UPDATE; the student's view is the existing views; three visibility levels are three `if` blocks in one mapper. |
| IV. Think before coding | Pass. Assumptions in the spec; decisions and rejected alternatives in research.md; open questions below. |
| V. Surgical changes | Pass. Outside `results`: two new files in `assessments` and one line in its module file; the seed; `factories.ts`; `rule-messages.ts`; one menu entry. `GradingService` of feature 008 is not touched. |
| VI. Goal-driven, test-first work | Pass. Every scenario maps to a test (tasks.md, last table); each endpoint has allowed and refused cases per role; visibility is tested for each of the four states of a result (unpublished, marks, responses, answers). |

Re-check after design: no violation; Complexity Tracking is empty.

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
database/seed/seed-data.json               CHANGED: assessment AS3 with two submitted attempts and their results (data-model.md section 7)
backend/
├── scripts/seed.ts                        CHANGED: insert the rows above
├── src/
│   ├── prisma/rule-messages.ts            CHANGED: messages for the two rule ids of this feature
│   ├── results/
│   │   ├── results.module.ts              CHANGED: imports NotificationsModule, PolicyModule, AuthModule; classes below
│   │   ├── results.controller.ts          ResultsController
│   │   ├── results.service.ts             ResultsService: lists, one attempt, publish, own results
│   │   ├── results-export.service.ts      ResultsExportService: the workbook
│   │   ├── result-queries.ts              the raw queries on the five views, with their row types
│   │   ├── result-views.ts                rows → objects of the contract; the three visibility levels
│   │   ├── dto/list-results.dto.ts
│   │   └── *.spec.ts
│   └── assessments/
│       ├── assessments.module.ts          CHANGED: declares the two classes below
│       ├── assessment-release.controller.ts   AssessmentReleaseController
│       ├── assessment-release.service.ts      AssessmentReleaseService
│       └── assessment-release.service.spec.ts
└── test/
    ├── helpers/factories.ts               CHANGED: makeSubmittedAttempt (composes the builders of 007 and 008), makeResult, closeAssessmentWindow
    ├── prisma/seed.api-spec.ts            CHANGED: expects the new seed rows
    ├── results/
    │   ├── class-results.api-spec.ts, attempt-result.api-spec.ts, publish-results.api-spec.ts
    │   ├── my-results.api-spec.ts, result-visibility.api-spec.ts, results-export.api-spec.ts
    │   └── results-roles.api-spec.ts
    └── assessments/assessment-release.api-spec.ts
frontend/src/
├── app/AppLayout.tsx                      CHANGED: menu entry "My results" (Student view)
└── features/results/
    ├── routes.tsx                         CHANGED: `classRoutes` entry "Results"; routes of D9
    ├── api.ts                             types and hooks
    ├── ClassResultsTab.tsx                class tab: assessments with counts and figures, "Export to Excel"
    ├── ClassResultsPage.tsx               ClassResultsPage of Sequence 6: attempts of one assessment, "Publish results", releases
    ├── AttemptResultPage.tsx              lecturer: one attempt with responses, keys, marks, versions
    ├── MyResultsPage.tsx                  student: list of published results
    ├── MyResultPage.tsx                   MyResultPage of Sequence 6: one published result at its visibility level
    ├── ResultItemList.tsx                 questions with answer, key and mark (shared by the two detail pages)
    └── PublishResultsDialog.tsx, ReleaseDialog.tsx
e2e/
├── helpers/seed.ts                        CHANGED: names AS3, AT1, AT2
└── tests/results-review-publish.spec.ts, my-results.spec.ts, results-release.spec.ts, results-export.spec.ts
```

**Structure Decision**: module `results` and client folder `features/results`, next to the grading code of feature 008. The two release operations sit in module `assessments` because they write `assessments` (Architecture 3.3 rule 6); their buttons are on a page of `features/results`, which calls them through `shared/api` like any other endpoint.

## Design decisions

### D1. Design classes and the messages of Sequence 6

Names of Sequence 6 are kept where they exist (the diagram calls them provisional).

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
| `ClassPolicy` | `isTeaching(actor, classId)`, `isResponsibleLecturer(actor, classId)` | uses `classRoleOf(user, classId)` of feature 002 for "lecturer of the class" |
| `PrismaService` | `findMany(Result, current versions)`, `transaction(update Result: publishedAt on current versions; NotificationEvent)`, `findUnique(Result, attemptId, published)` | – |

Deviations from Sequence 6, each for a stated reason:

1. **"Lecturer of the class" is `classRoleOf(actor, classId)` in (`responsible`, `supporting`)**, not `isTeaching(actor, classId)`: `isTeaching` takes a user id and ignores roles (feature 002, D7), and every access decision must respect a revoked role.
2. **`publish` does not set `publishedAt`.** It sets `published_by`; the trigger `results_release_once` sets `published_at` (Constitution: the database clock).
3. **The notification is not a `NotificationEvent` written by `results`.** It goes through `NotificationsService.notify` (feature 006), because `notifications` owns its tables.
4. **`getOwnResult` reads the view `v_published_results`**, joined to the attempt's enrollment with `student_id` = the caller, in one query; "published version, own attempt only" of the diagram is the WHERE clause.
5. **Illustrative paths of the diagram** (`/me/results/{attempt}`, `/assessments/{id}/results/publish`) are kept, with the prefix `/api`.

### D2. Who may do what

| Operation | Check |
|---|---|
| `listForClass`, `listForAssessment`, `getAttemptResult` | `classRoleOf(actor, classId)` is `responsible` or `supporting`; the class is taken from the assessment or from the attempt's assessment. Unknown id or other class → `notAllowed()` |
| `publish`, `exportClassResults`, `releaseResponses`, `releaseAnswers` | `isResponsibleLecturer(actor, classId)`, else `notAllowed()` |
| `listOwnResults`, `getOwnResult` | `@Roles('STUDENT')`; rows are restricted in the query to attempts whose `enrollments.student_id` = the caller. Not found → `notAllowed()` (same answer for a foreign attempt, an unknown one and an unpublished result) |

No operation checks the Admin role: an Admin without a teaching assignment fails the class check like anyone else (BR12). The student's enrollment status is not checked for own results (BR2).

### D3. Queries on the views (`result-queries.ts`)

Views are not in the Prisma schema (feature 001, D3), so they are read with `prisma.$queryRaw` and typed by interfaces in the same file. Every query on `v_assessment_scores` and `v_published_assessment_scores` filters with `assessment_id = $1`, `assessment_id = ANY($1)` or `enrollment_id = ANY($1)` on a constant, never with a join condition (Database Design 3.5).

| Function | Reads | For |
|---|---|---|
| `attemptRows(assessmentId, page)` | `attempts` ⨝ `enrollments` ⨝ `student_profiles` ⨝ `users`, left join `v_current_results`, left join `v_published_results` (for the published version number), left join `exception_attempts` ⨝ `assessment_exceptions` (type `extra_attempt`: "replaced") | the lecturer's list |
| `selectedAttemptIds(assessmentId)` | `v_assessment_scores` | the "counts" mark of the list and the figures |
| `figures(assessmentId)` | `v_assessment_scores`: `count(*)`, `avg`, `max`, `min` of `selected_marks`; `v_assessment_totals.max_total` | class figures |
| `overview(classId)` | per assessment of the class with `status` in (`published`, `cancelled`): counts of attempts by status, of current results with and without `published_at` | the class tab |
| `ownPublished(studentId, page)` and `ownPublishedOne(studentId, attemptId)` | `v_published_results` ⨝ `attempts` ⨝ `enrollments` (`student_id = $1`) ⨝ `assessments` ⨝ `classes`; `v_assessment_totals`; `v_published_assessment_scores` with `enrollment_id = ANY` | the student's pages |
| `exportRows(classId)` | `enrollments` of the class with `student_profiles`, `users`; `v_published_assessment_scores` with `assessment_id = ANY(<published assessments of the class>)` | the workbook |

### D4. Publication (`ResultsService.publish(assessmentId, actor)`)

One transaction:

1. Load the assessment with its class; `isResponsibleLecturer`, else `notAllowed()`. Class `status = 'closed'` → 409 `class_closed` (the code of feature 003).
2. One statement, through `tx.$queryRaw`:

   ```sql
   UPDATE results r SET published_by = $actor
    WHERE r.published_at IS NULL
      AND r.attempt_id IN (SELECT t.id FROM attempts t
                            WHERE t.assessment_id = $assessment
                              AND t.status IN ('submitted', 'auto_submitted'))
      AND NOT EXISTS (SELECT 1 FROM results n
                       WHERE n.attempt_id = r.attempt_id AND n.version_no > r.version_no)
   RETURNING r.id, r.attempt_id, r.published_at;
   ```

   Only the current version of each submitted attempt; the trigger sets `published_at`. Two lecturers at the same moment: the second finds no row.
3. No row → return `{ publishedCount: 0, publishedAt: null }`; no notification, no audit row.
4. Recipients = distinct `enrollments.student_id` of the returned attempts. `NotificationsService.notify(tx, { eventType: 'result_published', entityType: 'assessment', entityId: assessment.id, payload: { title: assessment.title, classId }, actorId: actor.id }, recipients)`.
5. `tx.audit_logs.create`: `action` `result.publish`, `entity_type` `assessment`, `entity_id`, `new_data` `{ results_published: <count> }`, `actor_id`, `ip_address`. No mark in the row (feature 012, D4).
6. Return `{ publishedCount, publishedAt }` (the `published_at` of the returned rows).

### D5. The lecturer's view of one attempt (`getAttemptResult`)

Returns the attempt, the student, every version of the result (`version_no`, `status`, `total_marks`, `basis`, `change_reason`, creator name, `created_at`, `published_at`), and for the current version one entry per assessment item in `position` order: prompt, `question_type`, options (`position`, `content`) of the delivered version, the response (`selected_option_id` → its `position`; `text_answer`), `awarded_mark`, `max_mark`, and the key of the marking version (`result_item_marks.marking_version_id`): `correctPosition` (the `position` of its option with `is_correct`) for `single_choice` and `true_false`, `acceptedAnswers` for `fill_blank`, plus its `feedback`. The key is expressed as a position because a marking version changed by a regrade (feature 010) has option rows of its own; positions are how the two versions are compared.

An attempt without a result (in progress, or not graded): `versions: []`, `items` with the responses only and `awardedMark: null`.

### D6. The student's view and its three levels (`result-views.ts`)

`getOwnResult(attemptId, student)` → `ownPublishedOne`; nothing found → `notAllowed()`. The mapper builds the answer in levels (spec FR-020), from the assessment's two release columns:

| Level | Condition | Fields added |
|---|---|---|
| Marks | always, for a published result | attempt, assessment, class, `versionNo`, `status`, `totalMarks`, `maxTotal`, `publishedAt`, `corrected` (`version_no > 1`), `counts` (this attempt is the selected one), `history` (the published versions: `versionNo`, `totalMarks`, `publishedAt`, `changeReason`), `items`: `position`, `maxMark` only |
| Responses | `responses_released_at` is not null, or `answers_released_at` is not null (a key without its question means nothing) | per item: `prompt`, `questionType`, `options` (`position`, `content`), `response` (`selectedPosition`, `textAnswer`) |
| Answers | `answers_released_at` is not null | per item: `awardedMark`, `correctPosition` or `acceptedAnswers`, `feedback` |

An attempt with `status = 'cancelled'`: `cancelled: true`, `totalMarks: null`, `items: []` at every level. The fields of a higher level are absent from the JSON, not null, so a test can assert that the key does not exist. Marks per item come from the published version, never from a later unpublished one.

### D7. Export (`ResultsExportService.exportClassResults`)

Responsible lecturer. Workbook with `exceljs`, one sheet "Results":

- Row 1 (bold): "Student code", "Full name", "E-mail", "Enrollment status", then per assessment of the class with `status = 'published'`, ordered by `open_at` then `title`: "<title> (max <max_total>)".
- One row per enrollment of the class (every status), ordered by `student_code`: the four values, then the `selected_marks` of `v_published_assessment_scores` for that enrollment and assessment as a number, or an empty cell.
- Returned as `StreamableFile` with content type `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` and `Content-Disposition: attachment; filename="results-<class code>-<YYYYMMDD>.xlsx"` (date from `DbClock`). Not wrapped in the envelope (feature 001, D5). No audit row: nothing changes.

### D8. Releases (`AssessmentReleaseService`, module `assessments`)

`releaseResponses(assessmentId, actor)` and `releaseAnswers(assessmentId, actor)`, each one transaction:

1. Load the assessment with its class; `isResponsibleLecturer`, else `notAllowed()`. `status <> 'published'` → 409 `assessment_not_published`. Class closed → 409 `class_closed`.
2. `updateMany({ where: { id, responses_released_at: null }, data: { responses_released_by: actor.id, responses_released_at: <DbClock.now()> } })` (or the `answers_*` pair). Count 0: already released → return the assessment unchanged, no audit row.
3. For answers the database may refuse: `ck_assessments_answers_after_close` (assessed and the time is before `close_at`) or `assessments_answers_sittings_open` (an attempt in progress, or an `extra_attempt` exception whose `effective_until` has not passed). Both become 409 with the rule id through feature 001; this feature adds their messages. The service does not test these conditions itself (Constitution II).
4. `tx.audit_logs.create`: `action` `assessment.release_responses` or `assessment.release_answers`, `entity_type` `assessment`, `new_data` `{ responses_released_at }` or `{ answers_released_at }`.
5. Return `{ id, responsesReleasedAt, answersReleasedAt }`.

No notification (spec assumption). After the answers of an assessed assessment are released the database refuses new attempts (`attempts_answers_released`, feature 007); the dialog warns about it.

### D9. Client

- Routes: `classRoutes` entry `{ path: 'results', label: 'Results', visible: myRole is responsible or supporting }` → `ClassResultsTab`; `/classes/:classId/results/:assessmentId` → `ClassResultsPage`; `/classes/:classId/attempts/:attemptId/result` → `AttemptResultPage`; `/my-results` → `MyResultsPage`; `/my-results/:attemptId` → `MyResultPage` (both inside `RequireRole` STUDENT). Menu entry "My results" in the Student view.
- `ClassResultsTab`: table per assessment: title, kind, closes, submitted attempts, published and unpublished results, figures (students with a score, average, highest, lowest "of max"), release state; "Open". Button "Export to Excel" for the responsible lecturer (plain link to the export endpoint, so the browser downloads the file).
- `ClassResultsPage`: header with the figures; table of attempts: student code, name, attempt number, state label, marks "7 / 10" or "Not graded" or "Cancelled", "Counts" mark, "Replaced" mark, "Published" (date) or "Not published" (and "published: version n" when the current version is newer); actions for the responsible lecturer: "Publish results" (`PublishResultsDialog`: "Students will see the marks of N results. This cannot be undone."), "Release responses", "Release answers" (`ReleaseDialog` with the consequence; for answers of an assessed assessment: "No new attempt can be started afterwards."). After publishing with nothing to publish: "There was nothing new to publish." 409 messages are shown above the table.
- `AttemptResultPage`: student, attempt, versions table, and `ResultItemList` in lecturer mode (answer, key, mark).
- `MyResultsPage`: table: class, assessment, attempt, marks or "Cancelled", "Counts" mark, published on, "Open". Empty state "No published results yet."
- `MyResultPage`: total and maximum, "Corrected" notice with the history when `corrected`, and `ResultItemList` in student mode: at level Marks the numbered questions with their maximum; at level Responses the texts and the student's answers; at level Answers also key, mark and explanation. Notices: "Your responses have not been released." / "The correct answers have not been released."
- Marks are printed with up to two decimals; times in the browser's time zone.

### D10. Audit rows

Written with `tx.audit_logs.create` in the same transaction as the change (the convention of features 002 to 006); `entity_type` `assessment`, `entity_id` = the assessment id:

| `action` | Data |
|---|---|
| `result.publish` | new `{ results_published: <count> }` |
| `assessment.release_responses` | new `{ responses_released_at }` |
| `assessment.release_answers` | new `{ answers_released_at }` |

No mark, answer or key is written (BR12; feature 012, D4).

## Database rules and API errors

Raised by the database, mapped by feature 001 to 409 with `error.code` = rule id; this feature adds the messages to `rule-messages.ts`:

| Rule id | Raised by | Message |
|---|---|---|
| `ck_assessments_answers_after_close` | release answers of an assessed assessment before its closing time | "The correct answers of an assessed assessment can be released only after its closing time." |
| `assessments_answers_sittings_open` | release answers while an attempt is in progress or a make-up sitting has not ended | "The answers cannot be released yet: an attempt is still in progress or a make-up sitting has not ended." |

Must never surface (a defect if they do): `results_published_once` (the UPDATE has `published_at IS NULL` in its WHERE clause), `results_reviewed_once` (this feature never writes the review columns), `results_immutable`, `results_no_delete`, `results_append_only`, `ck_results_published`, `ck_assessments_responses_release`, `ck_assessments_answers_release` (person and time are always written together), `assessments_config_locked`, `assessments_under_approval_locked` (only the release columns are written, on a published assessment).

Errors raised by the application:

| Status | Code | When |
|---|---|---|
| 403 | `not_allowed` | role or class check failed; a result that is not the caller's, not published, or unknown |
| 400 | `validation_failed` | paging values; an id that is not a UUID |
| 409 | `class_closed` | publish or release in a closed class; message "The class is closed. It is read-only." |
| 409 | `assessment_not_published` | release for an assessment whose status is not `published`; message "Only a published assessment can release responses or answers." |

## Test approach

| Level | What | Where |
|---|---|---|
| Unit (real database) | `result-views.ts`: the three levels and the cancelled case (keys present or absent); `ResultsService.publish`: current versions only, submitted attempts only, idempotent, notification recipients, audit row, closed class; figures against hand-computed values; `ResultsExportService`: header, one row per enrollment, empty cells, selected score; `AssessmentReleaseService`: each release once, the two database refusals | `backend/src/results/*.spec.ts`, `backend/src/assessments/assessment-release.service.spec.ts` |
| API | every endpoint: allowed case and refused case per role (responsible, supporting, lecturer of another class, owner student, other student, Admin, no session); the visibility matrix (unpublished / marks / responses / answers × owner / other student); same answer for a foreign, an unknown and an unpublished result; the workbook read back with `exceljs` | `backend/test/results/*.api-spec.ts`, `backend/test/assessments/assessment-release.api-spec.ts` |
| System | lecturer reviews and publishes, student sees the mark; releases change what the student sees; export downloads a file | `e2e/tests/results-*.spec.ts`, `my-results.spec.ts` |
| Manual | the file opened in Excel (SC-005); figures against a hand calculation (SC-006); three browsers | quickstart.md |

Tests never change the seed class: each test builds its own class, lecturers, students, assessment, attempts and results with the factories (`makeSubmittedAttempt`, `makeResult` insert rows directly, in the order the triggers require, so the tests do not depend on the endpoints of features 007 and 008).

## Complexity Tracking

No violation of the constitution; nothing to justify.

## Open questions

1. **Closed class** (spec, story 2 scenario 9). Implemented: publish and both releases are refused with `class_closed`. If results must be publishable after the class is closed, the three checks are removed (one line each).
2. **Marks per question** (spec, story 5). Implemented: with the released answers. If the answer is "with the marks", `awardedMark` moves to the first level in `result-views.ts`.
3. **Review columns.** `results.reviewed_by` and `reviewed_at` and the rule `results_reviewed_once` exist; no story uses them, so they stay NULL. If a "checked by" step is wanted before publication it needs a story.
4. **`result_status` value `cancelled`.** This feature displays a cancelled attempt from `attempts.status`. It also displays a result version with `status = 'cancelled'` as "Cancelled" if one exists, but nothing in features 009 and 010 creates such a version.
5. **What feature 008 delivers.** This plan relies only on the tables: for every finalized attempt a `results` row with `version_no = 1`, `basis = 'auto'`, and one `result_item_marks` row per item. Feature 008 grades with a job every 10 seconds; "Not graded" is the state in between, and a publication in that window simply does not include the attempt yet (spec, story 2 scenario 5).
6. **Seed.** Features 007 and 008 add no seed row; AS3 with its two attempts and results is added here (the plan of 008 refers to these results as RS1 and RS2). The names AS3, AT1 and AT2 are used by the quickstarts of 009, 010 and 011.
7. **Names for the diagrams**: see D1. Sequence 6 should show `NotificationsService` as a lifeline in part 1, replace `isTeaching` by the class-role check, show that the database sets the publication time, and change "422" to "409" in its endpoint table. `AssessmentReleaseController` and `AssessmentReleaseService` are new and belong to a Sprint 3 design class diagram.
