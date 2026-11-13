---

description: "Task list for feature 009 Result publishing and export"
---

# Tasks: Result publishing and export

**Input**: Design documents from `/specs/009-result-publishing/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.md, quickstart.md

**Depends on**: 001 (skeleton, `PrismaService.transaction`, `DbClock`, `ruleIdOf`, `rule-messages.ts`, envelope, `PageQueryDto`, seed, factories), 002 (`SessionGuard`, `RolesGuard`, `@Roles`, `@CurrentUser`, `ClassPolicy.classRoleOf` / `isResponsibleLecturer`, `loginAs`, `AppLayout`), 003 (classes, enrollments, the class page frame and `classRoutes`, `exceljs`), 005 (question versions with options and accepted answers; factory `makeQuestionVersion`), 006 (assessments and items; `NotificationsService.notify`; factories `makeAssessment`, `addAssessmentItem`, `publishAssessment`), 007 (tables `attempts` and `responses` filled by the exam; factories `makeAttempt`, `makeResponse`), 008 (`GradingService` and its job write a `results` row version 1 with its `result_item_marks` for every finalized attempt, within about 10 seconds; factories `finalizeAttemptRow`, `makeFinalizedAttempt`). The tests of this feature insert results directly with the builder of T004 (the grading job is off in the Jest runs), so they do not wait for grading. Feature 010 depends on this feature (T004, the result pages); feature 011 displays the notification written by T022.

**Tests**: required (Constitution VI). In every story the tests are written first and must fail before the implementation.

**Organization**: one phase per user story of spec.md: US1 review (US-5.2), US2 publish (US-5.3), US3 own results (US-5.6), US4 export (US-5.5), US5 releases (US-5.4).

## Format: `- [ ] T000 [P] [US0] Description with file path → verify: how`

- **[P]**: can run in parallel with its neighbours
- Every task is half a day or less for one person
- API tests sign in with `loginAs` (feature 002), read seed rows, and change only classes, users, assessments, attempts and results they create with `backend/test/helpers/factories.ts`

## Suggested split

| Person | Tasks |
|---|---|
| Backend developer | T001–T005, T007–T013, T018–T023, T027–T032, T036–T039, T042–T047 |
| Frontend developer | T006, T014–T016, T024–T025, T033–T034, T040, T048–T049 |
| Tester | T017, T026, T035, T041, T050–T055 |

With two backend developers: one takes stories 1 and 2 (T007–T023), the other stories 3 to 5 (T027–T047); both need T001 to T005 first.

---

## Phase 1: Setup (Shared Infrastructure)

- [ ] T001 Wire `backend/src/results/results.module.ts`: import `AuthModule`, `PolicyModule`, `NotificationsModule`; declare `ResultsController`, `ResultsService`, `ResultsExportService` as empty classes in the files of plan.md (next to the grading classes of feature 008, which stay as they are). In `backend/src/assessments/assessments.module.ts` declare the empty `AssessmentReleaseController` and `AssessmentReleaseService` → verify: the application starts; the tests of features 006 and 008 still pass
- [ ] T002 [P] Add the two messages of plan.md "Database rules and API errors" (`ck_assessments_answers_after_close`, `assessments_answers_sittings_open`) to `backend/src/prisma/rule-messages.ts` → verify: `backend/src/prisma/rule-messages.spec.ts` checks that both ids have a message
- [ ] T003 [P] Add the seed rows of data-model.md section 7 to `database/seed/seed-data.json` and `backend/scripts/seed.ts` (AS3 as draft with three items, published, attempts AT1 and AT2, responses, submission, results RS1 and RS2 with their item marks, then the window moved into the past; all in the seed transaction) and extend `backend/test/prisma/seed.api-spec.ts` (AS3 is published and closed; AT1 and AT2 are `submitted`; RS1 has `total_marks` 7.00 and RS2 3.00; neither is published) → verify: `npm run db:reset && npm run db:seed` exits 0; `npm run test:api -- seed` passes

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: what every story uses

- [ ] T004 Add to `backend/test/helpers/factories.ts`, on top of the builders of features 007 (`makeAttempt`, `makeResponse`) and 008 (`finalizeAttemptRow`, `makeFinalizedAttempt`): `makeSubmittedAttempt(assessmentId, enrollmentId, answers, { status? })` (a thin composition: the attempt while the assessment window contains the database time, one response per given answer `{ position, optionPosition }` or `{ position, text }`, then `status` `submitted`; with `status: 'in_progress'` it stops before that; with `'cancelled'` it sets that status instead); `makeResult(attemptId, marksByPosition, { basis?, changeReason?, createdBy?, publishedBy? })` (inserts the next `version_no` with `total_marks` = sum and one `result_item_marks` row per item with `marking_version_id` = the item's delivered version, in one transaction; sets `published_by` afterwards when given); `closeAssessmentWindow(assessmentId)` (moves `open_at` and `close_at` two days into the past). Where a builder of 007 or 008 already does one of these things, call it instead of repeating it → verify: a throw-away test builds a class with an assessment of three items, two attempts and their results without a database refusal
- [ ] T005 Write `backend/src/results/result-queries.ts`: the functions of plan.md D3 (`attemptRows`, `selectedAttemptIds`, `figures`, `overview`, `ownPublished`, `ownPublishedOne`, `exportRows`) with `prisma.$queryRaw` tagged templates and one row interface each; `v_assessment_scores` and `v_published_assessment_scores` are filtered only with `= $1` or `= ANY($1)` on values passed in → verify: unit test `backend/src/results/result-queries.spec.ts` runs each function on rows of T004 and compares with hand-computed values (two attempts of one student under `highest`: the higher one is selected; figures of marks 7 and 3: count 2, average 5, highest 7, lowest 3)
- [ ] T006 [P] Create `frontend/src/features/results/api.ts` with the types of contracts/api.md (`AssessmentResultsOverview`, `AttemptResultRow`, `AttemptResultDetail`, `ResultSummary`, `ResultItem`, `MyResultSummary`, `MyResultDetail`, `PublishOutcome`, `ReleaseState`) and no hooks yet; add the menu entry "My results" (`/my-results`, Student view) to `frontend/src/app/AppLayout.tsx` → verify: `npm run typecheck`; the Student view shows the entry, the other views do not

**Checkpoint**: builders and queries exist; stories can start

---

## Phase 3: User Story 1 - Review the responses and results of my class (Priority: P1) MVP

**Goal**: US-5.2, F5.2

**Independent Test**: quickstart.md part A

### Tests for User Story 1 (write first, must fail)

- [ ] T007 [P] [US1] Write `backend/test/results/class-results.api-spec.ts` on a test class (responsible and supporting lecturer, students a, b, c) with a practice assessment of three items (`max_attempts` 2, `highest`; a: attempts 1 (3 marks) and 2 (5 marks), b: one attempt with 0 marks, c: an attempt in progress) and a second assessment with one cancelled attempt and one submitted attempt without result: `GET /api/classes/:classId/results` as each lecturer returns both assessments with `maxTotal`, `attempts` `{ submitted, inProgress, cancelled }`, `results` `{ published, unpublished, notGraded }`, `figures` (first assessment: 2 students, average 2.5, highest 5, lowest 0; second: `studentsWithScore` 0 and nulls), release times null; `GET /api/assessments/:id/results` returns one row per attempt ordered by student code then attempt number, with `attemptStatus`, `result.totalMarks` (5, 3, 0), `result: null` for the attempt in progress and for the ungraded one, `publishedVersionNo: null`, `counts` true only for a's attempt 2 and b's attempt, pagination with `meta`; the row of 0 marks has `totalMarks` 0 and is distinct from `result: null` and from `attemptStatus: 'cancelled'`; a draft assessment is not in the class list; a closed class is still answered → verify: fails (404)
- [ ] T008 [P] [US1] Write `backend/test/results/attempt-result.api-spec.ts`: `GET /api/attempts/:attemptId/result` as a lecturer of the class returns student, attempt, `maxTotal`, `versions` (newest first; a second version built with `makeResult` has `basis`, `changeReason`, `createdBy`) and `items` in position order with `prompt`, `questionType`, `options` (position, content), `response.selectedPosition` or `textAnswer` (both null for an unanswered item), `awardedMark`, `maxMark`, `correctPosition` for the two choice types, `acceptedAnswers` for the fill-in item, `feedback`, `markingVersionNo`; the marks are those of the current version; an attempt in progress gives `versions: []` and `awardedMark: null`; an attempt with an `exception_attempts` link to an `extra_attempt` exception has `replaced: true` and `counts: false` → verify: fails
- [ ] T009 [P] [US1] Write the review part of `backend/test/results/results-roles.api-spec.ts`: the three endpoints of T007 and T008 answer 403 `not_allowed` to a lecturer of another class, a lecturer whose assignment has ended, a student of the class (also for their own attempt), an Admin, and for random UUIDs; the body is identical for a foreign and an unknown id; no session gets 401 → verify: fails

### Implementation for User Story 1

- [ ] T010 [US1] Write `backend/src/results/result-views.ts` (part 1): `toOverview`, `toAttemptRow`, `toResultSummary`, `toLecturerItem` (plan.md D5: key of the marking version as `correctPosition` or `acceptedAnswers`; the selected option as its `position`) with unit cases in `backend/src/results/result-views.spec.ts` (line state rule of data-model.md section 6: zero, not graded and cancelled map to three different outputs) → verify: the unit cases pass
- [ ] T011 [US1] Write `ResultsService.listForClass(classId, actor)` and `listForAssessment(assessmentId, actor, query)` in `backend/src/results/results.service.ts` (plan.md D2 check through `classRoleOf`; D3 queries) and `backend/src/results/dto/list-results.dto.ts` (extends `PageQueryDto`) → verify: T007 passes once T013 exists
- [ ] T012 [US1] Write `ResultsService.getAttemptResult(attemptId, actor)` (plan.md D5: class from the attempt's assessment; all versions; items of the current version joined to responses, delivered version and marking version) → verify: T008 passes once T013 exists
- [ ] T013 [US1] Write `ResultsController` in `backend/src/results/results.controller.ts` with `listForClass` (`GET /api/classes/:classId/results`), `listForAssessment` (`GET /api/assessments/:assessmentId/results`), `getAttemptResult` (`GET /api/attempts/:attemptId/result`); ids validated as UUIDs → verify: T007, T008 and T009 pass
- [ ] T014 [US1] Add the hooks `useClassResults(classId)`, `useAssessmentResults(assessmentId, page)`, `useAttemptResult(attemptId)` to `frontend/src/features/results/api.ts`; write `frontend/src/features/results/ClassResultsTab.tsx` (plan.md D9: table per assessment with counts, figures "of max", release state, "Open"; "No assessment with attempts yet.") and add the `classRoutes` entry `{ path: 'results', label: 'Results', visible: myRole is responsible or supporting }` to `frontend/src/features/results/routes.tsx` → verify: quickstart.md part A step 1
- [ ] T015 [US1] Write `frontend/src/features/results/ClassResultsPage.tsx` without its action buttons (header with the figures; table: student code, name, attempt, state label, marks "7 / 10" or "Not graded" or "Cancelled", "Counts", "Replaced", "Published" with date or "Not published", and "published: version n" when the current version is newer; pagination; operations `open()`, `openAttempt(attemptId)`) at the route `/classes/:classId/results/:assessmentId` → verify: quickstart.md part A step 2
- [ ] T016 [P] [US1] Write `frontend/src/features/results/ResultItemList.tsx` (one block per question: number, text, options with the student's choice marked, or the typed answer, or "No answer"; in lecturer mode and at level Answers also the correct option or the accepted answers, the mark "0 / 3" and the explanation) and `frontend/src/features/results/AttemptResultPage.tsx` (student, attempt, versions table with number, cause label, total, reason, by, created, published; the list in lecturer mode) at `/classes/:classId/attempts/:attemptId/result` → verify: quickstart.md part A steps 3 and 4
- [ ] T017 [US1] Write `e2e/tests/results-review-publish.spec.ts` (first half): L2 opens "Results" of class A, sees the figures of "Week 2 test", opens it, sees both lines with 7 and 3, opens Student One's attempt and sees the three questions with answers and marks; L3 opening the address sees "Not allowed" → verify: `npx playwright test results-review-publish` passes

**Checkpoint**: lecturers of the class can check every result before publication

---

## Phase 4: User Story 2 - Publish results (Priority: P2)

**Goal**: US-5.3, F5.3

**Independent Test**: quickstart.md part B

### Tests for User Story 2 (write first, must fail)

- [ ] T018 [P] [US2] Write `backend/test/results/publish-results.api-spec.ts` on a test class with an assessment and four attempts (a: submitted with result; b: submitted with result versions 1 and 2; c: in progress; d: cancelled with a result): `POST /api/assessments/:id/results/publish` as the responsible lecturer answers 200 `{ publishedCount: 2, publishedAt }`; the current versions of a and b have `published_by` = the lecturer and a `published_at` set by the database; version 1 of b, the result of d and nothing of c are published; one `notification_events` row `result_published` (`entity_type` `assessment`, `payload` with `title`, `classId` and no mark) and one notification each for a and b only; one `audit_logs` row `result.publish` with `new_data` `{ results_published: 2 }` and no mark; a second call answers `{ publishedCount: 0, publishedAt: null }` and adds no event and no audit row; after c is submitted and graded (builders) a third call publishes 1 and notifies only c; the list of T007 now shows `publishedVersionNo`; publishing in a closed class answers 409 `class_closed` and publishes nothing → verify: fails (404)
- [ ] T019 [P] [US2] Add to `backend/test/results/publish-results.api-spec.ts`: two publish requests sent at the same time publish each result once (sum of the two `publishedCount` is the number of results; one notification per student); a direct `UPDATE results SET published_at = NULL` with the owner connection is refused with rule `results_published_once`; no route answers `DELETE /api/assessments/:id/results/publish` or `POST /api/assessments/:id/results/unpublish` (404) → verify: the database case passes at once; the others fail until T021
- [ ] T020 [P] [US2] Write the publish part of `backend/test/results/results-roles.api-spec.ts`: the supporting lecturer, a lecturer of another class, a student, an Admin get 403 `not_allowed` and no result is published; a random assessment id gets 403; no session 401; no CSRF token 403 `csrf_token_invalid` → verify: fails

### Implementation for User Story 2

- [ ] T021 [US2] Write `ResultsService.publish(assessmentId, actor)` in `backend/src/results/results.service.ts` exactly as plan.md D4 (one transaction: check, closed class, the `UPDATE … RETURNING` through `tx.$queryRaw`, `NotificationsService.notify` with the distinct students of the returned attempts, `tx.audit_logs.create`), with unit cases in `backend/src/results/results.service.spec.ts` (a forced failure of the audit insert leaves nothing published and nobody notified) → verify: the unit cases pass
- [ ] T022 [US2] Add `publish` to `backend/src/results/results.controller.ts`: `POST /api/assessments/:assessmentId/results/publish` answering 200 with the PublishOutcome → verify: T018, T019 and T020 pass
- [ ] T023 [P] [US2] Add a unit case to `backend/src/results/results.service.spec.ts` for SC-002: an assessment with 30 submitted attempts and results built by the factories is published in one call in under 3 seconds with 30 notifications → verify: passes
- [ ] T024 [US2] Add the hook `usePublishResults(assessmentId)` (invalidates the class and assessment result queries) to `frontend/src/features/results/api.ts` and write `frontend/src/features/results/PublishResultsDialog.tsx` ("Students will see the marks of N results. This cannot be undone.", N = unpublished results of the overview; "Cancel" left of "Publish") → verify: `npm run typecheck`
- [ ] T025 [US2] Add "Publish results" to `frontend/src/features/results/ClassResultsPage.tsx` (operation `publishResults()`; shown only for the responsible lecturer and when the class is not closed; after the call the lines show "Published"; with `publishedCount` 0 the notice "There was nothing new to publish."; a 409 message above the table) → verify: quickstart.md part B steps 3 and 6
- [ ] T026 [US2] Extend `e2e/tests/results-review-publish.spec.ts` (second half): before publication S1 sees "No published results yet."; L1 publishes the results of "Week 2 test"; both lines show "Published"; L2 has no "Publish results" button → verify: `npx playwright test results-review-publish` passes

**Checkpoint**: the responsible lecturer publishes; publication is notified and logged

---

## Phase 5: User Story 3 - See my own published results (Priority: P3)

**Goal**: US-5.6, F5.6

**Independent Test**: quickstart.md part C

### Tests for User Story 3 (write first, must fail)

- [ ] T027 [P] [US3] Write `backend/test/results/my-results.api-spec.ts` on two test classes with students x and y: `GET /api/me/results` as x returns only x's attempts that have a published result (an unpublished one and y's are absent), newest publication first, with `class`, `assessment`, `attemptNo`, `versionNo`, `totalMarks`, `maxTotal`, `publishedAt`, `corrected`, `counts`; with two published attempts of a practice assessment under `highest`, `counts` is true for the higher; when the higher attempt's result is not published, `counts` is true for the published lower one; `classId` filters; pagination; after x's enrollment is set to `withdrawn` and after the class is closed, the list is unchanged; an attempt cancelled after publication is listed with `cancelled: true` and `totalMarks: null`; a lecturer and an Admin without Student role get 403; no session 401 → verify: fails (404)
- [ ] T028 [P] [US3] Write `backend/test/results/result-visibility.api-spec.ts` (first part, level `marks`): `GET /api/me/results/:attemptId` as the owner with a published result and nothing released returns `level: 'marks'`, totals, `history` with one entry, and items whose keys are exactly `assessmentItemId`, `position`, `maxMark`; the serialized answer contains none of the strings of the question prompts, option contents or accepted answers of the test questions; with versions 1 (published) and 2 (not published) the answer shows version 1 everywhere; after version 2 is published it shows version 2, `corrected: true` and a `history` of two entries with the `changeReason`; another student, an unknown UUID and an attempt whose result is unpublished all give 403 `not_allowed` with identical bodies → verify: fails
- [ ] T029 [P] [US3] Write unit cases in `backend/src/results/result-views.spec.ts` for `toStudentDetail` at the three levels and for a cancelled attempt: at each level the set of keys of an item is exactly the one of contracts/api.md; `responses_released_at` null and `answers_released_at` set gives the responses fields too → verify: fails

### Implementation for User Story 3

- [ ] T030 [US3] Write `result-views.ts` (part 2): `toMyResultSummary` and `toStudentDetail(row, items, releases)` building the object level by level (plan.md D6; higher-level keys are not added at all) → verify: T029 passes
- [ ] T031 [US3] Write `ResultsService.listOwnResults(student, query)` and `getOwnResult(attemptId, student)` in `backend/src/results/results.service.ts` (plan.md D2 and D6: only `ownPublished` and `ownPublishedOne`; nothing found → `notAllowed()`; item marks from the published version) → verify: the service part of T027 and T028 passes once T032 exists
- [ ] T032 [US3] Add `listOwnResults` (`GET /api/me/results`, query `classId` optional UUID plus paging) and `getOwnResult` (`GET /api/me/results/:attemptId`) to `backend/src/results/results.controller.ts`, both `@Roles('STUDENT')` → verify: T027 and T028 pass
- [ ] T033 [US3] Add the hooks `useMyResults(page, classId?)` and `useMyResult(attemptId)` to `frontend/src/features/results/api.ts` and write `frontend/src/features/results/MyResultsPage.tsx` (table: class, assessment, attempt, marks or "Cancelled", "Counts", published on, "Open"; "No published results yet.") at `/my-results` inside `RequireRole` (STUDENT) → verify: quickstart.md part C step 1
- [ ] T034 [US3] Write `frontend/src/features/results/MyResultPage.tsx` (operation `open()`; total and maximum; the "Corrected" notice with the history table when `corrected`; `ResultItemList` in student mode at the level of the answer; the notices "Your responses have not been released." and "The correct answers have not been released."; "This attempt was cancelled." for a cancelled attempt) at `/my-results/:attemptId` → verify: quickstart.md part C steps 2 to 4
- [ ] T035 [US3] Write `e2e/tests/my-results.spec.ts`: after L1 published "Week 2 test" (through the API in the test's set-up), S1 opens "My results", sees "7 / 10", opens the result and sees three numbered questions without text; S1 opening the address of S2's result sees "Not allowed"; S3 sees "No published results yet." → verify: `npx playwright test my-results` passes

**Checkpoint**: the three "Must" stories of the sprint work end to end

---

## Phase 6: User Story 4 - Export class results to Excel (Priority: P4)

**Goal**: US-5.5, F5.5

**Independent Test**: quickstart.md part D

### Tests for User Story 4 (write first, must fail)

- [ ] T036 [P] [US4] Write `backend/test/results/results-export.api-spec.ts` on a test class with three enrollments (two active, one withdrawn) and three published assessments plus a draft: `GET /api/classes/:classId/results/export` as the responsible lecturer answers 200 with the content type of contracts/api.md and a `Content-Disposition` whose file name is `results-<class code>-<YYYYMMDD>.xlsx`; the body, read back with `exceljs`, has one sheet "Results", the header row of contracts/api.md with one column per published assessment in `open_at` order headed "<title> (max <max>)" and no column for the draft, and exactly three data rows ordered by student code with code, name, e-mail, enrollment status; a published score is a number cell, a student without published score (no attempt; unpublished result; cancelled attempt) has an empty cell, a published score of 0 is the number 0; with two published attempts under `highest` the cell holds the higher; a class without enrollments gives the header row only; the supporting lecturer, a lecturer of another class, a student and an Admin get 403 `not_allowed` as an envelope; no session 401 → verify: fails (404)

### Implementation for User Story 4

- [ ] T037 [US4] Write `ResultsExportService.exportClassResults(classId, actor)` in `backend/src/results/results-export.service.ts` (plan.md D7: `isResponsibleLecturer`; `exportRows`; workbook with `exceljs`, bold header, numbers as numbers; returns `{ fileName, buffer }`, the date in the name from `DbClock`) with unit cases in `backend/src/results/results-export.service.spec.ts` (empty cell against 0; column order) → verify: the unit cases pass
- [ ] T038 [US4] Add `exportClassResults` to `backend/src/results/results.controller.ts`: `GET /api/classes/:classId/results/export` returning a `StreamableFile` with the two headers → verify: T036 passes
- [ ] T039 [P] [US4] Add a unit case for SC-005 to `backend/src/results/results-export.service.spec.ts`: a class of 30 students and 5 assessments is exported in under 5 seconds and has 30 data rows → verify: passes
- [ ] T040 [US4] Add the button "Export to Excel" to `frontend/src/features/results/ClassResultsTab.tsx` (operation `exportToExcel()`: a link to `/api/classes/<classId>/results/export` so that the browser downloads the file; shown only for the responsible lecturer) → verify: quickstart.md part D steps 1 and 3
- [ ] T041 [US4] Write `e2e/tests/results-export.spec.ts`: L1 presses "Export to Excel" and a download named `results-SE101-A-….xlsx` starts; L2 does not see the button; then open the downloaded file of quickstart.md part D in Excel by hand → verify: the journey passes; the file opens without a warning and has the rows of quickstart.md part D step 2

**Checkpoint**: the responsible lecturer hands over one file per class

---

## Phase 7: User Story 5 - Release responses and correct answers separately from marks (Priority: P5)

**Goal**: US-5.4, F5.4

**Independent Test**: quickstart.md part E

### Tests for User Story 5 (write first, must fail)

- [ ] T042 [P] [US5] Write `backend/test/assessments/assessment-release.api-spec.ts` on test classes: `POST /api/assessments/:id/release-responses` as the responsible lecturer of a published assessment answers 200 with `responsesReleasedAt` set and `answersReleasedAt` null; `responses_released_by` is the lecturer; one audit row `assessment.release_responses`; a second call answers 200 with the same time and adds no audit row; `release-answers` on an assessed assessment whose window was moved into the past (`closeAssessmentWindow`) and whose attempts are all submitted answers 200, sets `answers_released_by`, writes `assessment.release_answers`; on an assessed assessment that is still open: 409 `ck_assessments_answers_after_close` with the message of plan.md; on a closed assessed assessment with an attempt in progress (attempt built, then window moved): 409 `assessments_answers_sittings_open`; with an `assessment_exceptions` row of type `extra_attempt` whose `effective_until` is tomorrow: 409 `assessments_answers_sittings_open`; with an unused `time_extension` exception: 200; on an open practice assessment: 200; on a draft assessment: 409 `assessment_not_published`; in a closed class: 409 `class_closed`; the supporting lecturer, a lecturer of another class, a student and an Admin get 403 `not_allowed`; random id 403; no session 401; no notification row is written by any release → verify: fails (404)
- [ ] T043 [P] [US5] Write `backend/test/results/result-visibility.api-spec.ts` (second part, the matrix of data-model.md section 5): for one published result, as the owner: responses released → `level: 'responses'`, items have `prompt`, `questionType`, `options`, `response` and no `awardedMark`, `correctPosition`, `acceptedAnswers`, `feedback`; the serialized answer does not contain the text of an accepted answer the student did not type; answers released too → `level: 'answers'` with all fields, `correctPosition` equal to the position of the correct option, `acceptedAnswers` for the fill-in item; answers released without responses → `level: 'answers'` with all fields; releases set but the result unpublished → 403 `not_allowed`; another student of the same class → 403 at every level → verify: fails

### Implementation for User Story 5

- [ ] T044 [US5] Write `AssessmentReleaseService.releaseResponses(assessmentId, actor)` and `releaseAnswers(assessmentId, actor)` in `backend/src/assessments/assessment-release.service.ts` (plan.md D8: check, status, closed class, conditional `updateMany` with the time from `DbClock`, audit row only when a row changed, no own test of the two database rules) with unit cases in `backend/src/assessments/assessment-release.service.spec.ts` → verify: the unit cases pass
- [ ] T045 [US5] Write `AssessmentReleaseController` in `backend/src/assessments/assessment-release.controller.ts`: `POST /api/assessments/:assessmentId/release-responses` and `POST /api/assessments/:assessmentId/release-answers`, both answering 200 with the ReleaseState → verify: T042 passes
- [ ] T046 [US5] Check `toStudentDetail` against T043 and correct it where a case fails (plan.md D6: the Responses fields also appear when only the answers are released) → verify: T043 passes
- [ ] T047 [P] [US5] Add the release state to the lecturer's answers where it is missing: `responsesReleasedAt` and `answersReleasedAt` in `toOverview` (T010) come from the assessment row → verify: the release cases of T007 (extended with one released assessment) pass
- [ ] T048 [US5] Add the hooks `useReleaseResponses(assessmentId)` and `useReleaseAnswers(assessmentId)` to `frontend/src/features/results/api.ts` and write `frontend/src/features/results/ReleaseDialog.tsx` (responses: "Students will see the questions and their own answers in their published results. This cannot be undone."; answers: "Students will see the correct answers, the marks per question and the explanations. This cannot be undone." plus, for an assessed assessment, "No new attempt can be started afterwards."; "Cancel" left of "Release") → verify: `npm run typecheck`
- [ ] T049 [US5] Add "Release responses" and "Release answers" to `frontend/src/features/results/ClassResultsPage.tsx` (operations `releaseResponses()`, `releaseAnswers()`; shown for the responsible lecturer of a class that is not closed; replaced by "Responses released <time>" / "Answers released <time>" once done; the 409 messages above the table) → verify: quickstart.md part E steps 1, 3, 5, 8
- [ ] T050 [US5] Write `e2e/tests/results-release.spec.ts`: with the results of "Week 2 test" published, S1 sees numbered questions only; L1 releases the responses and S1 sees the question texts and own answers without marks; L1 releases the answers and S1 sees "0 / 3" and the correct answer of question 2 → verify: `npx playwright test results-release` passes

**Checkpoint**: marks, responses and answers are three separate decisions of the responsible lecturer

---

## Phase 8: Polish & Cross-Cutting Concerns

- [ ] T051 [P] Complete `backend/test/results/results-roles.api-spec.ts` so that every endpoint of contracts/api.md has an allowed case and a refused case per role (responsible, supporting, lecturer of another class, owner student, other student, Admin, no session) in one table-driven block; a user who holds LECTURER and STUDENT in different classes gets each view only where the role applies → verify: `npm run test:api -- results` passes
- [ ] T052 [P] SC-001 check in `backend/test/results/result-visibility.api-spec.ts`: before publication, the owner student is refused on `GET /api/me/results/:attemptId`, the attempt is absent from `GET /api/me/results`, and the student is refused on the lecturer's three endpoints and on the export → verify: passes
- [ ] T053 [P] Compare the figures of the page with a hand calculation for the seeded class (SC-006) and check the pages in Chrome, Edge and Firefox on a laptop screen (NFR8): long question texts wrap, marks print with at most two decimals → verify: figures 2, 5, 7, 3 of 10; no layout defect; findings filed as bugs
- [ ] T054 Run quickstart.md parts A to E on a freshly seeded system, with features 011 and 012 installed when they exist (steps B4, B5, E7 in the browser) → verify: results as written; deviations filed as bugs
- [ ] T055 Run `npm run lint && npm run typecheck && npm test && npm run test:api` in `backend/` and `npm run lint && npm run typecheck && npm run build` in `frontend/` → verify: all green; coverage of `src/results/*.service.ts` and `src/assessments/assessment-release.service.ts` is at least 80% of statements

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: needs 001, 002, 003, 005, 006 and the module files of 008 (or the empty `results` module of 001).
- **Foundational (Phase 2)**: after Setup. T004 and T005 block every story.
- **US1 (Phase 3)**: after Foundational.
- **US2 (Phase 4)**: after Foundational; the page tasks T024 and T025 extend the page of T015.
- **US3 (Phase 5)**: after Foundational; its tests publish through the builder (`publishedBy`), so it does not wait for US2.
- **US4 (Phase 6)**: after Foundational; independent of US1 to US3.
- **US5 (Phase 7)**: T042, T044, T045 after Foundational; T043 and T046 after US3; T049 after T015.
- **Polish (Phase 8)**: after the stories.

### Within Each User Story

Tests first (they fail), then mapper, then service, then controller, then hooks and pages, then the Playwright journey.

### Parallel Opportunities

- T002 and T003 touch different files; T006 is client only.
- T007, T008, T009 are three test files; T014, T015, T016 three client files.
- US3 (student side) and US1 with US2 (lecturer side) share only `results.service.ts` and `results.controller.ts`; two developers agree on the order of their additions or work in short pull requests.
- US4 has its own service file; US5 lives in module `assessments`: both can be built beside the other stories.

---

## Parallel Example: User Story 1

```bash
# Tests together:
Task: "T007 API cases in backend/test/results/class-results.api-spec.ts"
Task: "T008 API cases in backend/test/results/attempt-result.api-spec.ts"
Task: "T009 role cases in backend/test/results/results-roles.api-spec.ts"

# Client side by side with the backend once contracts/api.md is fixed:
Task: "T014 ClassResultsTab"
Task: "T016 ResultItemList and AttemptResultPage"
```

---

## Implementation Strategy

### MVP First (User Stories 1 to 3)

The three "Must" stories of Sprint 3 are US1, US2 and US3; together they are the sprint goal "the responsible lecturer publishes results and students see their own".

1. Phases 1 and 2.
2. Phase 3 (review), Phase 4 (publish), Phase 5 (own results).
3. Stop and validate with quickstart.md parts A to C.

### Incremental Delivery

1. US1 → US2 → US3: demonstrable end to end.
2. US4 (export, rank 10) and US5 (releases, rank 13): "Could".

If the sprint falls behind, the Product Owner drops US5 first, then US4. Without US5 students see totals only (level "marks"), which is complete and safe.

---

## Acceptance scenarios and their tests

| Story | Scenario | Test |
|---|---|---|
| US1 | 1 class overview | `class-results.api-spec.ts` "overview"; `results-review-publish.spec.ts` |
| US1 | 2 one line per attempt | `class-results.api-spec.ts` "rows"; `results-review-publish.spec.ts` |
| US1 | 3 attempt that counts | `class-results.api-spec.ts` "counts"; `result-queries.spec.ts` |
| US1 | 4 zero, not graded, cancelled | `class-results.api-spec.ts` "three states"; `result-views.spec.ts` |
| US1 | 5 class figures | `class-results.api-spec.ts` "figures"; `result-queries.spec.ts`; quickstart A1 (T053) |
| US1 | 6 one attempt with answers, keys, marks | `attempt-result.api-spec.ts` "items"; `results-review-publish.spec.ts` |
| US1 | 7 versions of a result | `attempt-result.api-spec.ts` "versions" |
| US1 | 8 who may review | `results-roles.api-spec.ts` "review" |
| US1 | 9 closed class readable | `class-results.api-spec.ts` "closed class" |
| US2 | 1 publish current results | `publish-results.api-spec.ts` "publish"; `results.service.spec.ts`; `results-review-publish.spec.ts` |
| US2 | 2 students notified once | `publish-results.api-spec.ts` "notifications" |
| US2 | 3 audit entry | `publish-results.api-spec.ts` "audit"; `audit-coverage.api-spec.ts` (feature 012) |
| US2 | 4 who may publish | `results-roles.api-spec.ts` "publish"; `results-review-publish.spec.ts` "L2" |
| US2 | 5 later publication of new results | `publish-results.api-spec.ts` "third call" |
| US2 | 6 nothing to publish | `publish-results.api-spec.ts` "second call" |
| US2 | 7 publication is permanent | `publish-results.api-spec.ts` "published once", "no unpublish route" |
| US2 | 8 nothing visible before publication | `result-visibility.api-spec.ts` "before publication" (T052); `results-review-publish.spec.ts` |
| US2 | 9 closed class | `publish-results.api-spec.ts` "closed class" |
| US3 | 1 list of own published results | `my-results.api-spec.ts` "list"; `my-results.spec.ts` |
| US3 | 2 unpublished attempt absent | `my-results.api-spec.ts` "unpublished absent"; `result-visibility.api-spec.ts` |
| US3 | 3 another student's result | `result-visibility.api-spec.ts` "identical 403"; `my-results.spec.ts` |
| US3 | 4 attempt that counts, published only | `my-results.api-spec.ts` "counts" |
| US3 | 5 corrected result and history | `result-visibility.api-spec.ts` "versions" |
| US3 | 6 marks only | `result-visibility.api-spec.ts` "level marks"; `result-views.spec.ts`; `my-results.spec.ts` |
| US3 | 7 after enrollment ends or class closes | `my-results.api-spec.ts` "withdrawn", "closed" |
| US3 | 8 cancelled after publication | `my-results.api-spec.ts` "cancelled" |
| US3 | 9 not a student | `my-results.api-spec.ts` "403" |
| US4 | 1 file with one row per student | `results-export.api-spec.ts` "workbook"; `results-export.spec.ts`; quickstart D2 |
| US4 | 2 empty cell, not 0 | `results-export.api-spec.ts` "empty cell"; `results-export.service.spec.ts` |
| US4 | 3 selected score | `results-export.api-spec.ts` "highest" |
| US4 | 4 who may export | `results-export.api-spec.ts` "403"; `results-export.spec.ts` "L2" |
| US4 | 5 empty class | `results-export.api-spec.ts` "header only" |
| US5 | 1 responses released | `assessment-release.api-spec.ts` "responses"; `result-visibility.api-spec.ts` "level responses"; `results-release.spec.ts` |
| US5 | 2 answers released | `assessment-release.api-spec.ts` "answers"; `result-visibility.api-spec.ts` "level answers"; `results-release.spec.ts` |
| US5 | 3 before the closing time | `assessment-release.api-spec.ts` "after close" |
| US5 | 4 attempt in progress or make-up open | `assessment-release.api-spec.ts` "sittings open" (two cases) |
| US5 | 5 practice quiz | `assessment-release.api-spec.ts` "practice" |
| US5 | 6 who may release | `assessment-release.api-spec.ts` "403" |
| US5 | 7 release once | `assessment-release.api-spec.ts` "second call" |
| US5 | 8 audit entry | `assessment-release.api-spec.ts` "audit"; `audit-coverage.api-spec.ts` (feature 012) |
| US5 | 9 nothing without a published result | `result-visibility.api-spec.ts` "released but unpublished" |

## Notes

- This feature never inserts a `results` row and never changes `GradingService`.
- `result-views.ts` is the only place that decides which fields a student receives; a new field for students is added there with a level, and `result-visibility.api-spec.ts` gets a case.
- The two release operations are in module `assessments`; do not move them into `results` (Architecture 3.3 rule 6).
