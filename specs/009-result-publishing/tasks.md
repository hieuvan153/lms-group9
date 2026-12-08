---

description: "Task list for feature 009 Result publishing and export"
---

# Tasks: Result publishing and export

**Input**: Design documents from `/specs/009-result-publishing/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.md, quickstart.md

**Depends on**: 001 (skeleton, `PrismaService.transaction`, `DbClock`, `ruleIdOf`, `rule-messages.ts`, `EnvelopeInterceptor`, `PageQueryDto`, `notAllowed()` and `ruleRefused()` of `common/api-error.ts`, the seed, the factories of the form `createX(db, options)`, and the client unit tests: Vitest with React Testing Library, run by `npm test` in `frontend/`), 002 (`SessionGuard`, `RolesGuard`, `@Roles`, `@CurrentUser` with `CurrentUser.ip`, `ClassPolicy.classRoleOf` / `isResponsibleLecturer`, `loginAs`, `AppLayout`, `RequireRole`), 003 (classes, enrollments, the class page frame with `ClassTabRoute` and the `classRoutes` list of `app/router.tsx`, `exceljs`), 005 (question versions with options and accepted answers; factory `createQuestionVersion`, also for the type `multiple_choice`), 006 (assessments and items; `NotificationsService.notify(tx, event, recipientIds)`; `AssessmentsService.responsibleAccess`, `auditAssessment`, `AssessmentActor` and the parameter decorator `Id` of module `assessments`; factories `createPublishedAssessment`, `createAssessment`, `addAssessmentItem`, `publishAssessment`), 007 (tables `attempts`, `responses` and `response_options` filled by the exam; factories `createAttempt`, `createResponse`; `attemptAppLayoutRoutes` as the model of the student routes), 008 (`GradingService` and `GradingJob` in module `results` write a `results` row version 1 with its `result_item_marks` for every finalized attempt, within 60 seconds; factories `finalizeAttemptRow`, `createGradingAssessment`, `addGradingAttempt`). All of these are built on `main` (Sprints 1 and 2); the schema change SCR-1 is merged. Story 5 of feature 006 (US-3.8, same plan task 3.6) is not needed by any task here and needs none of them: the two can be built in either order. Names and paths of the earlier code are in `specs/README.md`, "As built after Sprint 1"

**Tests**: required (Constitution VI). In every story the tests are written first and must fail before the implementation.

**Organization**: one phase per user story of spec.md: US1 review (US-5.2), US2 publish (US-5.3), US3 own results (US-5.6), US4 export (US-5.5), US5 releases (US-5.4).

## Format: `- [ ] T000 [P] [US0] Description with file path → verify: how`

- **[P]**: can run in parallel with its neighbours
- Numbers T056 to T064 were added after the decisions of 14 Nov 2026; T056 to T060 stand in the phase of their story, so the numbers are not in reading order there. T065 was added on 1 Dec 2026 and stands in Phase 2
- Every task is half a day or less for one person
- Start condition: no code task of this feature starts before SRS version 3 is accepted by the Product Owner and gives the use cases of this feature their numbers (plan task 3.3). This repeats for Sprint 3 the decision of 22 Nov 2026 (`Questions_Human.md` F10) (decided 5 Dec 2026, G1). The screen design (T065, plan task 3.4) is not code of the feature and does not wait
- A unit test that builds `NotificationsService` itself (for example the unit cases of T021 in `results.service.spec.ts`) creates it as `new NotificationsService(prisma, clock)`: feature 011 adds this constructor with its T009, which is merged in the first days of the sprint, before this feature calls `notify` (decided 5 Dec 2026, G35)
- The title of every new test starts with the id of the criterion it proves (`specs/README.md`, "Traceability"), for example `it('AC-009-US1-01 …', …)`. The ids of a test file are the rows of the table "Acceptance scenarios and their tests" at the end of this file that name the file; a test that proves several criteria carries each id. A test file that is renamed or merged is corrected in that table in the same pull request
- API tests sign in with `loginAs` (feature 002), read seed rows, and change only classes, users, assessments, attempts and results they create with `backend/test/helpers/factories.ts`. Every factory has the form `createX(db, options)`. A user made by `createUser` can sign in only when it is created with a `passwordHash`. The grading job is off in the API tests (`GRADING_INTERVAL_MS=0`), so a result exists only when the test builds it
- Each Playwright journey file calls `reloadSeed()` of `e2e/helpers/seed.ts` first, because the journeys of this feature publish and release on the seed assessment AS3; journeys run with `npx playwright test <name>` in `e2e/`
- With a coding assistant: load the skill `karpathy-guidelines` for code tasks and use `evon:ui-ux` for the screens (`docs/process/working-with-specs.md`, section 3)

## Suggested split

| Person | Tasks |
|---|---|
| Backend developer (Phạm Trung Kiên) | T001–T005, T007–T013, T018–T023, T027–T032, T036–T039, T042–T047, T061–T063 |
| Frontend developer (Nguyễn Hồng Quân) | T006, T056, T014–T016, T057, T024–T025, T058, T033–T034, T059, T040, T060, T048–T049, T064 |
| Tester | T017, T026, T035, T041, T050–T055 |
| UI/UX designer | T065 |

With two backend developers: one takes stories 1 and 2 (T007–T023), the other stories 3 to 5 (T027–T047); both need T001 to T005 first.

---

## Phase 1: Setup (Shared Infrastructure)

- [ ] T001 Wire `backend/src/results/results.module.ts`: add the imports `PolicyModule` and `NotificationsModule` (the module has none today; the guards are global, as in `AssessmentsModule`); declare `ResultsController`, `ResultsService`, `ResultsExportService` as empty classes in the files of plan.md, next to `GradingService` and `GradingJob` of feature 008, which stay providers, with `GradingService` still exported. In `backend/src/assessments/assessments.module.ts` declare the empty `AssessmentReleaseController` and `AssessmentReleaseService` → verify: the application starts; the tests of features 006 and 008 still pass
- [ ] T002 [P] Add the two messages of plan.md "Database rules and API errors" (`ck_assessments_answers_after_close`, `assessments_answers_sittings_open`) to `backend/src/prisma/rule-messages.ts` → verify: a new `it.each` block in `backend/src/prisma/rule-messages.spec.ts` checks that both ids have a message
- [ ] T003 [P] Add the seed rows of data-model.md section 7 to `database/seed/seed-data.json` and `backend/scripts/seed.ts` (the seed has no attempt and no result today: new keys for the attempts, their answers and the results in the JSON and in the type `SeedData`; AS3 as draft with three items, published, attempts AT1 and AT2, responses, submission, results RS1 and RS2 with their item marks, then the window moved into the past; all in the seed transaction), extend `backend/test/prisma/seed.api-spec.ts` (AS3 is published and closed; AT1 and AT2 are `submitted`; RS1 has `total_marks` 7.00 and RS2 3.00; neither is published) and add `as3: 'Week 2 test'` to `assessments` in `e2e/helpers/seed.ts` → verify: `npm run db:reset && npm run db:seed` exits 0; `npm run test:api -- seed` passes; the API tests and the journeys of Sprint 2 still pass with one more published assessment in class `SE101-A` (decided 5 Dec 2026, G28; plan.md, open question 20). T003 is merged first and in a pull request of its own, because features 010 and 011 build on AS3

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: what every story uses

- [ ] T004 Add to `backend/test/helpers/factories.ts`, on top of the builders of features 007 (`createAttempt`, `createResponse`) and 008 (`finalizeAttemptRow`, `createFinalizedAttempt`): `createSubmittedAttempt(db, { assessmentId, enrollmentId, answers, status? })` (a thin composition of `createAttempt`, `createResponse` and `finalizeAttemptRow`: the attempt while the assessment window contains the database time, one response per given answer `{ position, optionPosition }`, `{ position, optionPositions }` or `{ position, text }`, then `status` `submitted`; with `status: 'in_progress'` it stops before that; with `'auto_submitted'` or `'cancelled'` it sets that status instead); `createResult(db, { attemptId, marksByPosition, basis?, changeReason?, createdBy?, publishedBy? })` (inserts the next `version_no` with `total_marks` = sum and one `result_item_marks` row per item with `marking_version_id` = the item's delivered version, in one transaction; version 1 has `basis` `auto` and no author; a later version defaults to `basis` `manual` and needs `createdBy` and `changeReason`, because `regrade` and `review` need rows of feature 010; sets `published_by` afterwards when given); `closeAssessmentWindow(db, { assessmentId })` (moves `open_at` and `close_at` two days into the past). Where a builder of 007 or 008 already does one of these things, call it instead of repeating it (`createFinalizedAttempt` and `addGradingAttempt` create their own class or student, so they do not fit a test that needs two attempts of one student) → verify: a throw-away test builds a class with an assessment of three items, two attempts and their results without a database refusal
- [ ] T005 Write `backend/src/results/result-queries.ts`: the functions of plan.md D3 (`attemptRows`, `selectedAttemptIds`, `figures`, `overview`, `ownPublished`, `ownPublishedOne`, `exportRows`) with `prisma.$queryRaw` tagged templates and one row interface each; `v_assessment_scores` and `v_published_assessment_scores` are filtered only with `= $1` or `= ANY($1)` on values passed in → verify: unit test `backend/src/results/result-queries.spec.ts` runs each function on rows of T004 and compares with hand-computed values (two attempts of one student under `highest`: the higher one is selected; two attempts with equal totals: the later one is selected; a cancelled attempt with the highest total is not selected and not in the figures; with an `assessment_exceptions` row of type `extra_attempt` and `score_policy` `latest` for the student, the later attempt is selected although its total is lower; an attempt linked to that exception by `exception_attempts` is not selected; figures of marks 7 and 3: count 2, average 5, highest 7, lowest 3)
- [ ] T006 [P] Create `frontend/src/features/results/api.ts` with the types of contracts/api.md (`AssessmentResultsOverview`, `AttemptResultRow`, `AttemptResultDetail`, `ResultSummary`, `ResultItem`, `MyResultSummary`, `MyResultDetail`, `PublishOutcome`, `ReleaseState`) and no hooks yet; create `frontend/src/features/results/routes.tsx` with the empty lists `classRoutes: ClassTabRoute[]` and `resultRoutes: RouteObject[]` and add both to `frontend/src/app/router.tsx` (`classRoutes` into the list of class tabs, `resultRoutes` beside `attemptAppLayoutRoutes`); add the `NavLink` "My results" (`/my-results`, Student view, under "Assessments") to `frontend/src/app/AppLayout.tsx` and let `handleRoleChange` leave `/my-results` like `/my-assessments`; add the breadcrumbs of the three class result pages and of `/my-results` in `frontend/src/app/header-breadcrumb.ts` with cases in `header-breadcrumb.test.ts`, not in `AppLayout.tsx` (plan.md D9; plan review of 9 Dec 2026) → verify: `npm run typecheck`; `npm test` for `header-breadcrumb.test.ts`; the Student view shows the entry, the other views do not
- [x] T065 [P] Design the five screens and two dialogs of plan D9 before T014 (plan task 3.4): the UI/UX designer runs `/evon:ui-ux` with D9 and the user stories of spec.md as the brief, on the design recorded in `DESIGN.md`, showing each state the stories name (the three line states "7 / 10", "Not graded", "Cancelled"; "Counts" and "Replaced"; published and not published; the three levels of a student's result; the notices of a cancelled attempt, of a corrected result and of a cancelled assessment (AC-009-US2-10); the release buttons before and after a release), and chooses one of the wireframes with the frontend developer of this feature → verify: `DESIGN.md` lists the five screens; no text, state or rule of D9 was added or dropped (a difference is a change to the spec first)

**Checkpoint**: builders and queries exist; stories can start

---

## Phase 3: User Story 1 - Review the responses and results of my class (Priority: P1) MVP

**Goal**: US-5.2, F5.2

**Independent Test**: quickstart.md part A

### Tests for User Story 1 (write first, must fail)

- [ ] T007 [P] [US1] Write `backend/test/results/class-results.api-spec.ts` on a test class (responsible and supporting lecturer, students a, b, c) with a practice assessment of three items (`max_attempts` 2, `highest`; a: attempts 1 (3 marks) and 2 (5 marks), b: one attempt with 0 marks, c: an attempt in progress) and a second assessment with one cancelled attempt that has a graded result (built with `createResult`) and one submitted attempt without result: `GET /api/classes/:classId/results` as each lecturer returns both assessments with `maxTotal`, `attempts` `{ submitted, inProgress, cancelled }`, `results` `{ published, unpublished, notGraded }`, `figures` (first assessment: 2 students, average 2.5, highest 5, lowest 0; second: `studentsWithScore` 0 and nulls), release times null; `GET /api/assessments/:id/results` returns one row per attempt ordered by student code then attempt number, with `attemptStatus`, `result.totalMarks` (5, 3, 0), `result: null` for the attempt in progress and for the ungraded one, `publishedVersionNo: null`, `counts` true only for a's attempt 2 and b's attempt, pagination with `meta`; the row of 0 marks has `totalMarks` 0 and is distinct from `result: null` and from `attemptStatus: 'cancelled'`; the row of the cancelled attempt has `attemptStatus: 'cancelled'`, `result: null`, `publishedVersionNo: null` and `counts: false` although a result row exists (plan.md D11); a draft assessment is not in the class list, and an assessment that was cancelled as a draft is not in it either; an assessment cancelled after its publication is listed with `status: 'cancelled'`; a closed class is still answered → verify: fails (404)
- [ ] T008 [P] [US1] Write `backend/test/results/attempt-result.api-spec.ts`: `GET /api/attempts/:attemptId/result` as a lecturer of the class returns student, attempt, `maxTotal`, `versions` (newest first; a second version built with `createResult` has `basis`, `changeReason`, `createdBy`) and `items` in position order with `prompt`, `questionType`, `options` (position, content), `response.selectedPosition` or `textAnswer` (both null for an unanswered item), `awardedMark`, `maxMark`, `correctPosition` for the two choice types, `acceptedAnswers` for the fill-in item, `feedback`, `markingVersionNo`; the marks are those of the current version; an attempt in progress gives `versions: []` and `awardedMark: null`; an attempt with an `exception_attempts` link to an `extra_attempt` exception has `replaced: true` and `counts: false`; `items` are ordered by `assessment_items.position` and `options` by `question_options.position` (the test inserts the items and options in another order than their positions); a cancelled attempt with a result answers `attemptStatus: 'cancelled'`, `counts: false` and still its `versions` and `items` → verify: fails
- [ ] T009 [P] [US1] Write the review part of `backend/test/results/results-roles.api-spec.ts`: the three endpoints of T007 and T008 answer 403 `not_allowed` to a lecturer of another class, a lecturer whose assignment has ended, a student of the class (also for their own attempt), an Admin, for random UUIDs and for an id that is not a UUID; the body is identical for a foreign and an unknown id; no session gets 401 → verify: fails

### Implementation for User Story 1

- [ ] T010 [US1] Write `backend/src/results/result-views.ts` (part 1): `toOverview`, `toAttemptRow`, `toResultSummary`, `toLecturerItem` (plan.md D5: key of the marking version as `correctPosition` or `acceptedAnswers`; the selected option as its `position`) and the helper `isCancelled(attemptStatus)` used by `toAttemptRow` (plan.md D11: a cancelled attempt gets `result: null`, `publishedVersionNo: null`, `counts: false` whatever result rows exist), with unit cases in `backend/src/results/result-views.spec.ts` (line state rule of data-model.md section 6: zero, not graded and cancelled map to three different outputs; a cancelled attempt with a graded result maps like one without) → verify: the unit cases pass
- [ ] T011 [US1] Write `ResultsService.listForClass(classId, actor)` and `listForAssessment(assessmentId, actor, query)` in `backend/src/results/results.service.ts` (plan.md D2 check through `ClassPolicy.classRoleOf`; D3 queries; the answer of the list is a `Page` of `common/pagination.ts`) and `backend/src/results/dto/list-results.dto.ts` (extends `PageQueryDto`) → verify: T007 passes once T013 exists
- [ ] T012 [US1] Write `ResultsService.getAttemptResult(attemptId, actor)` (plan.md D5: class from the attempt's assessment; all versions; items of the current version joined to responses, delivered version and marking version, ordered by `assessment_items.position`, options by `question_options.position`) → verify: T008 passes once T013 exists
- [ ] T013 [US1] Write `ResultsController` in `backend/src/results/results.controller.ts` with `listForClass` (`GET /api/classes/:classId/results`), `listForAssessment` (`GET /api/assessments/:assessmentId/results`), `getAttemptResult` (`GET /api/attempts/:attemptId/result`), each with `@Roles('LECTURER')`; ids are read with a parameter decorator `Id` declared in this file like the one of `assessments.controller.ts` (`ParseUUIDPipe` whose exception is `notAllowed()`), so an id that is not a UUID answers 403; the actor passed to the service carries `CurrentUser.ip` → verify: T007, T008 and T009 pass
- [x] T056 [P] [US1] Write the client unit tests of story 1 (Vitest and React Testing Library from feature 001, `renderWithProviders` of `frontend/src/test/render.tsx`, the hooks of `api.ts` replaced by `vi.mock`). `frontend/src/features/results/ClassResultsPage.test.tsx`: for rows of the contract the marks cell prints "7 / 10", "0 / 10" for a total of 0, "Not graded" for a submitted attempt with `result: null`, "Cancelled" for `attemptStatus: 'cancelled'`; the marks "Counts" and "Replaced" follow `counts` and `replaced`; "Not published", "Published" with the date, and "published: version 1" when the current version is 2. `frontend/src/features/results/ResultItemList.test.tsx` (lecturer mode): the option at `response.selectedPosition` is marked as the student's choice, the typed answer is printed, "No answer" when both are null, the correct option or the accepted answers and the mark "0 / 3" are printed, and the questions and options keep the order of the arrays → verify: `npm test` in `frontend/` fails for both files until T015 and T016
- [ ] T014 [US1] Add the hooks `useClassResults(classId)`, `useAssessmentResults(assessmentId, page)`, `useAttemptResult(attemptId)` to `frontend/src/features/results/api.ts`; write `frontend/src/features/results/ClassResultsTab.tsx` (plan.md D9: table per assessment with counts, figures "of max", release state, "Open"; "No assessment with attempts yet.") and add the `classRoutes` entry `{ path: 'results', label: 'Results', element: <ClassResultsTab />, visible: (classDetail) => classDetail.myRole === 'responsible' || classDetail.myRole === 'supporting' }` to `frontend/src/features/results/routes.tsx` (T006), following the design of T065 → verify: quickstart.md part A step 1
- [ ] T015 [US1] Write `frontend/src/features/results/ClassResultsPage.tsx` without its action buttons (header with the figures; table: student code, name, attempt, state label, marks "7 / 10" or "Not graded" or "Cancelled", "Counts", "Replaced", "Published" with date or "Not published", and "published: version n" when the current version is newer; "Previous" and "Next" for the pages; operations `open()`, `openAttempt(attemptId)`) as the `classRoutes` entry `results/:assessmentId` with `visible: () => false` (a route inside the class page that is not a tab; address `/classes/:classId/results/:assessmentId`) → verify: the cases of T056 for this page pass; quickstart.md part A step 2
- [ ] T016 [P] [US1] Write `frontend/src/features/results/ResultItemList.tsx` (one block per question: number, text, options with the student's choice marked, or the typed answer, or "No answer"; in lecturer mode and at level Answers also the correct option or the accepted answers, the mark "0 / 3" and the explanation) and `frontend/src/features/results/AttemptResultPage.tsx` (student, attempt, versions table with number, cause label, total, reason, by, created, published; the list in lecturer mode; for a cancelled attempt the notice "This attempt was cancelled. Its result does not count." above the versions table) as the `classRoutes` entry `attempts/:attemptId/result` with `visible: () => false` (address `/classes/:classId/attempts/:attemptId/result`) → verify: the cases of T056 for `ResultItemList` pass; quickstart.md part A steps 3 and 4
- [ ] T017 [US1] Write `e2e/tests/results-review-publish.spec.ts` (first half): L2 opens "Results" of class A, sees the figures of "Week 2 test", opens it, sees both lines with 7 and 3, opens Student One's attempt and sees the three questions with answers and marks; L3 opening the address sees "Not allowed" (`expectNotAllowed` of `e2e/helpers/pages.ts`); the file calls `reloadSeed()` first and names the assessment by `assessments.as3` → verify: `npx playwright test results-review-publish` passes

**Checkpoint**: lecturers of the class can check every result before publication

---

## Phase 4: User Story 2 - Publish results (Priority: P2)

**Goal**: US-5.3, F5.3

**Independent Test**: quickstart.md part B

### Tests for User Story 2 (write first, must fail)

- [ ] T018 [P] [US2] Write `backend/test/results/publish-results.api-spec.ts` on a test class with an assessment and four attempts (a: submitted with result; b: submitted with result versions 1 and 2; c: in progress; d: cancelled with a result): `POST /api/assessments/:id/results/publish` as the responsible lecturer answers 200 `{ publishedCount: 2, publishedAt }`; the current versions of a and b have `published_by` = the lecturer and a `published_at` set by the database; neither version 1 of b, nor the result of d, nor anything of c is published (plan review of 9 Dec 2026); one `notification_events` row `result_published` (`entity_type` `assessment`, `payload` with `title`, `classId` and no mark) and one notification each for a and b only; one `audit_logs` row `result.publish` with `new_data` `{ results_published: 2 }` and no mark; a second call answers `{ publishedCount: 0, publishedAt: null }` and adds no event and no audit row; after c is submitted and graded (builders) a third call publishes 1 and notifies only c; the list of T007 now shows `publishedVersionNo`; publishing in a closed class answers 409 `class_closed` and publishes nothing; "cancelled assessment" (decided 5 Dec 2026, G4): a second assessment with two submitted attempts with unpublished results is cancelled by its responsible lecturer with `POST /api/assessments/:id/cancel` of feature 006 (the original of a replacement has the same status, US-3.8), and publishing it answers 409 `assessment_not_published` with the message of plan.md D4, publishes nothing, adds no notification and no audit row, while `GET /api/assessments/:id/results` still answers 200 with both lines for the responsible and the supporting lecturer → verify: fails (404)
- [ ] T019 [P] [US2] Add to `backend/test/results/publish-results.api-spec.ts`: two publish requests sent at the same time publish each result once (sum of the two `publishedCount` is the number of results; one notification per student); a direct `UPDATE results SET published_at = NULL` with the owner connection is refused with rule `results_published_once`; no route answers `DELETE /api/assessments/:id/results/publish` or `POST /api/assessments/:id/results/unpublish` (404); "cancelled at the same moment" (plan.md D4 step 2; second round of the plan review of feature 010): on an assessment with two submitted attempts a and b whose results are not published, a test transaction (`holdTransaction` of `backend/test/helpers/locks.ts`) sets a to `cancelled` with `UPDATE attempts SET status = 'cancelled'`, as the trigger of a cancellation of feature 010 does, and holds it; the publication is sent and waits for a's row (`waitForLockWaiters`); the test transaction commits → the publication answers 200 with `publishedCount` 1, the current version of b is published, the result of a has no `published_at`, and no `result_published` notification is written for a's student → verify: the database case passes at once; the others fail until T021
- [ ] T020 [P] [US2] Write the publish part of `backend/test/results/results-roles.api-spec.ts`: the supporting lecturer, a lecturer of another class, a student, an Admin get 403 `not_allowed` and no result is published; a random assessment id and an id that is not a UUID get 403; no session 401; no CSRF token 403 `csrf_token_invalid` → verify: fails

### Implementation for User Story 2

- [ ] T021 [US2] Write `ResultsService.publish(assessmentId, actor)` in `backend/src/results/results.service.ts` exactly as plan.md D4 (plan review of 9 Dec 2026) (one transaction run with `this.prisma.$transaction(work, { timeout: 30_000 })`, as 010 D4 and D7, not with `PrismaService.transaction`: check, the class row read `FOR SHARE`, the responsible lecturer checked again inside the transaction with `isResponsibleLecturer` before the assessment row is read (the check that decides; the one before the transaction is only the early 403), then the assessment row read `FOR SHARE`, refused with `ruleRefused('assessment_not_published', …)` when the assessment is not published and with `ruleRefused('class_closed', …)` when the class is closed, then `lockAssessmentResults(tx, assessment.id)` of `backend/src/results/result-locks.ts` (plan.md D4 step 1; created here if it does not exist yet: feature 010 T020 creates the same helper with the same signature and the key `hashtext($1::uuid::text)`, and the order of a publication and a regrading is tested by 010 T070), then the submitted attempts locked `ORDER BY id FOR SHARE` and the `UPDATE … RETURNING` on the locked ids only, both through `tx.$queryRaw` (plan.md D4 step 2; second round of the plan review of feature 010), `NotificationsService.notify(tx, event, recipientIds)` with the students of the returned attempts, `tx.audit_logs.create` with `ip_address` from the actor), with unit cases in `backend/src/results/results.service.spec.ts` (a forced failure of the audit insert leaves nothing published and nobody notified) → verify: the unit cases pass
- [ ] T022 [US2] Add `publish` to `backend/src/results/results.controller.ts`: `POST /api/assessments/:assessmentId/results/publish` answering 200 with the PublishOutcome → verify: T018, T019 and T020 pass
- [ ] T023 [P] [US2] Add a unit case to `backend/src/results/results.service.spec.ts` for SC-002: an assessment with 30 submitted attempts and results built by the factories is published in one call in under 3 seconds with 30 notifications → verify: passes
- [x] T057 [P] [US2] Add the client unit tests of story 2 to `frontend/src/features/results/ClassResultsPage.test.tsx`: "Publish results" is rendered for `myRole` `responsible` in a class that is not closed, and not for `supporting`, in a closed class, or for an assessment whose `status` is `cancelled`, which shows the notice "This assessment was cancelled. Nothing more of it is published." (decided 5 Dec 2026, G4); the dialog names the number of unpublished results of the overview; after a call that answers `publishedCount: 0` the notice "There was nothing new to publish." is shown; a 409 answer shows its message above the table → verify: `npm test` in `frontend/` fails for these cases until T025
- [ ] T024 [US2] Add the hook `usePublishResults(assessmentId)` (invalidates the class and assessment result queries) to `frontend/src/features/results/api.ts` and write `frontend/src/features/results/PublishResultsDialog.tsx` ("Students will see the marks of N results. This cannot be undone.", N = unpublished results of the overview when the dialog opened; the success message uses `publishedCount` of the answer, which may be higher (plan review of 9 Dec 2026); "Cancel" left of "Publish") → verify: `npm run typecheck`
- [ ] T025 [US2] Add "Publish results" to `frontend/src/features/results/ClassResultsPage.tsx` (operation `publishResults()`; shown only for the responsible lecturer, when the class is not closed and the assessment is not cancelled; the notice of plan.md D9 for a cancelled assessment; after the call the lines show "Published"; with `publishedCount` 0 the notice "There was nothing new to publish."; a 409 message above the table) → verify: the cases of T057 pass; quickstart.md part B steps 3 and 6
- [ ] T026 [US2] Extend `e2e/tests/results-review-publish.spec.ts` (second half): before publication S1 sees "No published results yet."; L1 publishes the results of "Week 2 test"; both lines show "Published"; L2 has no "Publish results" button → verify: `npx playwright test results-review-publish` passes

**Checkpoint**: the responsible lecturer publishes; publication is notified and logged

---

## Phase 5: User Story 3 - See my own published results (Priority: P3)

**Goal**: US-5.6, F5.6

**Independent Test**: quickstart.md part C

### Tests for User Story 3 (write first, must fail)

- [ ] T027 [P] [US3] Write `backend/test/results/my-results.api-spec.ts` on two test classes with students x and y: `GET /api/me/results` as x returns only x's attempts that have a published result (an unpublished one and y's are absent), newest publication first, with `class`, `assessment`, `attemptNo`, `versionNo`, `totalMarks`, `maxTotal`, `publishedAt`, `corrected`, `counts`; with two published attempts of a practice assessment under `highest`, `counts` is true for the higher; when the higher attempt's result is not published, `counts` is true for the published lower one; `classId` filters; pagination; after x's enrollment is set to `withdrawn` and after the class is closed, the list is unchanged; an attempt cancelled after publication is listed with `cancelled: true`, `totalMarks: null` and `counts: false`, and when it was the higher of two published attempts `counts` moves to the other one; `GET /api/me/results/:attemptId` of the cancelled attempt answers `cancelled: true`, `totalMarks: null`, `history: []` and `items: []`; "assessment cancelled after publication" (decided 5 Dec 2026, G4): x's published result of an assessment that is then cancelled with `POST /api/assessments/:id/cancel` of feature 006 is still listed with its marks and still opens with the same level and items, while y's unpublished result of that assessment stays absent; a lecturer and an Admin without Student role get 403; no session 401 → verify: fails (404)
- [ ] T028 [P] [US3] Write `backend/test/results/result-visibility.api-spec.ts` (first part, level `marks`): `GET /api/me/results/:attemptId` as the owner with a published result and nothing released returns `level: 'marks'`, totals, `history` with one entry, and items, ordered by `position`, whose keys are exactly `assessmentItemId`, `position`, `maxMark` (no `awardedMark`: decided 14 Nov 2026, D1); the serialized answer contains none of the strings of the question prompts, option contents or accepted answers of the test questions; with versions 1 (published) and 2 (not published) the answer shows version 1 everywhere and a `history` of one entry; after version 2 is published it shows version 2, `corrected: true` and a `history` of two entries, newest first, each with the `changeReason` (the older version is listed although `v_published_results` keeps only the newest published one (plan review of 9 Dec 2026)); another student, an unknown UUID and an attempt whose result is unpublished all give 403 `not_allowed` with identical bodies → verify: fails
- [ ] T029 [P] [US3] Write unit cases in `backend/src/results/result-views.spec.ts` for `toStudentDetail` at the three levels and for a cancelled attempt: at each level the set of keys of an item is exactly the one of contracts/api.md; `responses_released_at` null and `answers_released_at` set gives the responses fields too; a cancelled attempt gives `cancelled: true`, `totalMarks: null`, `counts: false`, `history: []`, `items: []` at every level → verify: fails

### Implementation for User Story 3

- [ ] T030 [US3] Write `result-views.ts` (part 2): `toMyResultSummary` and `toStudentDetail(row, items, releases)` building the object level by level (plan.md D6; higher-level keys are not added at all; a cancelled attempt through `isCancelled` of T010, plan.md D11) → verify: T029 passes
- [ ] T031 [US3] Write `ResultsService.listOwnResults(student, query)` and `getOwnResult(attemptId, student)` in `backend/src/results/results.service.ts` (plan.md D2 and D6: only `ownPublished` and `ownPublishedOne`; the summary from `v_published_results`, the `history` from `results` with `published_at IS NOT NULL` ordered by `version_no`, newest first (plan review of 9 Dec 2026); nothing found → `notAllowed()`; item marks from the published version) → verify: the service part of T027 and T028 passes once T032 exists
- [ ] T032 [US3] Add `listOwnResults` (`GET /api/me/results`, query `classId` optional UUID plus paging) and `getOwnResult` (`GET /api/me/results/:attemptId`) to `backend/src/results/results.controller.ts`, both `@Roles('STUDENT')` → verify: T027 and T028 pass
- [x] T058 [P] [US3] Write the client unit tests of story 3. `frontend/src/features/results/MyResultsPage.test.tsx`: an empty list shows "No published results yet."; a row prints "7 / 10" and the "Counts" mark only when `counts` is true; a row with `cancelled: true` prints "Cancelled" and no marks. `frontend/src/features/results/MyResultPage.test.tsx`: at `level: 'marks'` the numbered questions with their maximum and both notices ("Your responses have not been released.", "The correct answers have not been released.") are shown and no question text; `corrected: true` shows the "Corrected" notice with the history table; `cancelled: true` shows "This attempt was cancelled." and no total, no history and no question → verify: `npm test` in `frontend/` fails for both files until T033 and T034
- [ ] T033 [US3] Add the hooks `useMyResults(page, classId?)` and `useMyResult(attemptId)` to `frontend/src/features/results/api.ts` and write `frontend/src/features/results/MyResultsPage.tsx` (table: class, assessment, attempt, marks or "Cancelled", "Counts", published on, "Open"; "No published results yet.") as the `resultRoutes` entry `my-results` inside `<RequireRole role="STUDENT">`, following the design of T065; set the target of `result_published` to `/my-results` in `frontend/src/features/notifications/notification-text.ts` and change the expectation of `notification-text.test.ts` (was `null`) (plan review of 9 Dec 2026); in the same file the targets of `result_corrected` and `review_decision` become `/my-results/<attemptId>` from `payload.attemptId` (011 data-model.md section 3), `null` when the payload has no `attemptId`, with their test cases (plan review of 9 Dec 2026, second round) → verify: quickstart.md part C step 1; `npm test` in `frontend/` for the notification files
- [ ] T034 [US3] Write `frontend/src/features/results/MyResultPage.tsx` (operation `open()`; total and maximum; the "Corrected" notice with the history table when `corrected`; `ResultItemList` in student mode at the level of the answer; the notices "Your responses have not been released." and "The correct answers have not been released."; "This attempt was cancelled." for a cancelled attempt, without total, history and questions) as the `resultRoutes` entry `my-results/:attemptId` inside `<RequireRole role="STUDENT">` → verify: the cases of T058 pass; quickstart.md part C steps 2 to 4
- [ ] T035 [US3] Write `e2e/tests/my-results.spec.ts`: after L1 published "Week 2 test" (through the API in the test's set-up), S1 opens "My results", sees "7 / 10", opens the result and sees three numbered questions without text; S1 opening the address of S2's result sees "Not allowed"; S3 sees "No published results yet."; the file calls `reloadSeed()` first → verify: `npx playwright test my-results` passes

**Checkpoint**: the three "Must" stories of the sprint work end to end

---

## Phase 6: User Story 4 - Export class results to Excel (Priority: P4)

**Goal**: US-5.5, F5.5

**Independent Test**: quickstart.md part D

### Tests for User Story 4 (write first, must fail)

- [ ] T036 [P] [US4] Write `backend/test/results/results-export.api-spec.ts` on a test class with three enrollments (two active, one withdrawn) and three published assessments plus a draft: `GET /api/classes/:classId/results/export` as the responsible lecturer answers 200 with the content type of contracts/api.md and a `Content-Disposition` whose file name is `results-<class code>-<YYYYMMDD>.xlsx`, the date computed in the test from the database time (`DbClock.now()`) in the time zone `Asia/Ho_Chi_Minh` the same way as the service (`EXPORT_TIME_ZONE`, `Intl.DateTimeFormat`), so the test does not flake between 0:00 and 7:00 (plan review of 9 Dec 2026); the body, read back with `exceljs`, has one sheet "Results", the header row of contracts/api.md with one column per published assessment in `open_at` order headed "<title> (max <max>)" and no column for the draft nor for a fourth assessment that had published results and was then cancelled (decided 5 Dec 2026, G4, as before), and exactly three data rows ordered by student code with code, name, e-mail, enrollment status; a published score is a number cell, a student without published score (no attempt; unpublished result; cancelled attempt) has an empty cell, a published score of 0 is the number 0; with two published attempts of a practice assessment under `highest` the cell holds the higher; when the higher attempt is cancelled the cell holds the other published score; a class without enrollments gives the header row only; the supporting lecturer, a lecturer of another class, a student and an Admin get 403 `not_allowed` as an envelope; no session 401 → verify: fails (404)

### Implementation for User Story 4

- [ ] T037 [US4] Write `ResultsExportService.exportClassResults(classId, actor)` in `backend/src/results/results-export.service.ts` (plan.md D7: `isResponsibleLecturer`; `exportRows`; workbook with `exceljs` (`workbook.xlsx.writeBuffer()`), bold header, numbers as numbers; returns `{ fileName, buffer }`, the date in the name from `DbClock`) with unit cases in `backend/src/results/results-export.service.spec.ts` (empty cell against 0; column order) → verify: the unit cases pass
- [ ] T038 [US4] Add `exportClassResults` to `backend/src/results/results.controller.ts`: `GET /api/classes/:classId/results/export` with `@Roles('LECTURER')`, returning a `StreamableFile` with the two headers (the `EnvelopeInterceptor` passes it through) → verify: T036 passes
- [ ] T039 [P] [US4] Add a unit case for SC-005 to `backend/src/results/results-export.service.spec.ts`: a class of 30 students and 5 assessments is exported in under 5 seconds and has 30 data rows → verify: passes
- [x] T059 [P] [US4] Write the client unit test of story 4 in `frontend/src/features/results/ClassResultsTab.test.tsx`: "Export to Excel" is rendered only for `myRole` `responsible` and is a link whose address is `/api/classes/<classId>/results/export`; an overview without assessments shows "No assessment with attempts yet."; figures of an assessment with `studentsWithScore` 0 are printed as empty, not as 0 → verify: `npm test` in `frontend/` fails for the export cases until T040
- [ ] T040 [US4] Add the button "Export to Excel" to `frontend/src/features/results/ClassResultsTab.tsx` (operation `exportToExcel()`: a link to `/api/classes/<classId>/results/export` so that the browser downloads the file; shown only for the responsible lecturer) → verify: the cases of T059 pass; quickstart.md part D steps 1 and 3
- [ ] T041 [US4] Write `e2e/tests/results-export.spec.ts`: L1 presses "Export to Excel" and a download named `results-SE101-A-….xlsx` starts; L2 does not see the button; the file calls `reloadSeed()` first; then open the downloaded file of quickstart.md part D in Excel by hand → verify: the journey passes; the file opens without a warning and has the rows of quickstart.md part D step 2

**Checkpoint**: the responsible lecturer hands over one file per class

---

## Phase 7: User Story 5 - Release responses and correct answers separately from marks (Priority: P5)

**Goal**: US-5.4, F5.4

**Independent Test**: quickstart.md part E

### Tests for User Story 5 (write first, must fail)

- [ ] T042 [P] [US5] Write `backend/test/assessments/assessment-release.api-spec.ts` on test classes: `POST /api/assessments/:id/release-responses` as the responsible lecturer of a published assessment answers 200 with `responsesReleasedAt` set and `answersReleasedAt` null; `responses_released_by` is the lecturer; one audit row `assessment.release_responses`; a second call answers 200 with the same time and adds no audit row; `release-answers` on an assessed assessment whose window was moved into the past (`closeAssessmentWindow`) and whose attempts are all submitted answers 200, sets `answers_released_by`, writes `assessment.release_answers`; on an assessed assessment that is still open: 409 `ck_assessments_answers_after_close` with the message of plan.md; on a closed assessed assessment with an attempt in progress (attempt built, then window moved): 409 `assessments_answers_sittings_open`; with an `assessment_exceptions` row of type `extra_attempt` whose `effective_until` is tomorrow: 409 `assessments_answers_sittings_open`; with an unused `time_extension` exception: 200; on an open practice assessment: 200; on a draft assessment and on a cancelled assessment: 409 `assessment_not_published`; in a closed class: 409 `class_closed`; the supporting lecturer, a lecturer of another class, a student and an Admin get 403 `not_allowed`; a random id and an id that is not a UUID 403; no session 401; no notification row is written by any release; a release of responses and a release of answers of the same assessment sent at the same moment (`holdTransaction` and `waitForLockWaiters` of `backend/test/helpers/locks.ts`) both succeed and there is no deadlock (plan review of 9 Dec 2026) → verify: fails (404)
- [ ] T043 [P] [US5] Write `backend/test/results/result-visibility.api-spec.ts` (second part, the matrix of data-model.md section 5): for one published result, as the owner: responses released → `level: 'responses'`, items are ordered by `position` and their `options` by option `position` (inserted in another order), items have `prompt`, `questionType`, `options`, `response` and no `awardedMark`, `correctPosition`, `acceptedAnswers`, `feedback`; the serialized answer does not contain the text of an accepted answer the student did not type; answers released too → `level: 'answers'` with all fields, `correctPosition` equal to the position of the correct option, `acceptedAnswers` for the fill-in item; answers released without responses → `level: 'answers'` with all fields; releases set but the result unpublished → 403 `not_allowed`; another student of the same class → 403 at every level → verify: fails

### Implementation for User Story 5

- [ ] T044 [US5] Write `AssessmentReleaseService.releaseResponses(assessmentId, actor)` and `releaseAnswers(assessmentId, actor)` in `backend/src/assessments/assessment-release.service.ts` (plan.md D8: `AssessmentsService.responsibleAccess` for the early 403, in the transaction (`this.prisma.$transaction(work, { timeout: 30_000 })`, (plan review of 9 Dec 2026, second round)) the class row `FOR SHARE`, the check of the responsible lecturer again, then the assessment row `FOR NO KEY UPDATE` (plan review of 9 Dec 2026), status, closed class, conditional `updateMany` with the time from `DbClock.now()`, `auditAssessment` only when a row changed, no own test of the two database rules) with unit cases in `backend/src/assessments/assessment-release.service.spec.ts` → verify: the unit cases pass
- [ ] T045 [US5] Write `AssessmentReleaseController` in `backend/src/assessments/assessment-release.controller.ts`: `POST /api/assessments/:assessmentId/release-responses` and `POST /api/assessments/:assessmentId/release-answers`, both with `@Roles('LECTURER')` and the parameter decorator `Id` of `assessments.controller.ts`, answering 200 with the ReleaseState → verify: T042 passes
- [ ] T046 [US5] Check `toStudentDetail` against T043 and correct it where a case fails (plan.md D6: the Responses fields also appear when only the answers are released) → verify: T043 passes
- [ ] T047 [P] [US5] Add the release state to the lecturer's answers where it is missing: `responsesReleasedAt` and `answersReleasedAt` in `toOverview` (T010) come from the assessment row → verify: the release cases of T007 (extended with one released assessment) pass
- [x] T060 [P] [US5] Add the client unit tests of story 5. `frontend/src/features/results/ClassResultsPage.test.tsx`: "Release responses" and "Release answers" are rendered for `myRole` `responsible` in a class that is not closed, not for `supporting`, not in a closed class and not for an assessment whose `status` is `cancelled`; a set `responsesReleasedAt` or `answersReleasedAt` replaces the button by "Responses released <time>" or "Answers released <time>"; the dialog for the answers of an assessed assessment contains "No new attempt can be started afterwards." and the one of a practice assessment does not. `frontend/src/features/results/ResultItemList.test.tsx` (student mode): items of level `responses` show text, options and the student's choice and no key or mark; items of level `answers` also show the correct option or the accepted answers, the mark and the explanation → verify: `npm test` in `frontend/` fails for these cases until T048 and T049
- [ ] T048 [US5] Add the hooks `useReleaseResponses(assessmentId)` and `useReleaseAnswers(assessmentId)` to `frontend/src/features/results/api.ts` and write `frontend/src/features/results/ReleaseDialog.tsx` (responses: "Students will see the questions and their own answers in their published results. This cannot be undone."; answers: "Students will see the correct answers, the marks per question and the explanations. This cannot be undone." plus, for an assessed assessment, "No new attempt can be started afterwards."; "Cancel" left of "Release") → verify: `npm run typecheck`
- [ ] T049 [US5] Add "Release responses" and "Release answers" to `frontend/src/features/results/ClassResultsPage.tsx` (operations `releaseResponses()`, `releaseAnswers()`; shown for the responsible lecturer of a class that is not closed, not for a cancelled assessment; replaced by "Responses released <time>" / "Answers released <time>" once done; the 409 messages above the table) → verify: the cases of T060 pass; quickstart.md part E steps 1, 3, 5, 8
- [ ] T050 [US5] Write `e2e/tests/results-release.spec.ts`: with the results of "Week 2 test" published, S1 sees numbered questions only; L1 releases the responses and S1 sees the question texts and own answers without marks; L1 releases the answers and S1 sees "0 / 3" and the correct answer of question 2; the file calls `reloadSeed()` first → verify: `npx playwright test results-release` passes

**Checkpoint**: marks, responses and answers are three separate decisions of the responsible lecturer

---

## Phase 8: Polish & Cross-Cutting Concerns

- [ ] T051 [P] Complete `backend/test/results/results-roles.api-spec.ts` so that every endpoint of contracts/api.md has an allowed case and a refused case per role (responsible, supporting, lecturer of another class, owner student, other student, Admin, no session) in one table-driven block; a user who holds LECTURER and STUDENT in different classes gets each view only where the role applies → verify: `npm run test:api -- results` passes
- [ ] T052 [P] SC-001 check in `backend/test/results/result-visibility.api-spec.ts`: before publication, the owner student is refused on `GET /api/me/results/:attemptId`, the attempt is absent from `GET /api/me/results`, and the student is refused on the lecturer's three endpoints and on the export → verify: passes
- [ ] T053 [P] Compare the figures of the page with a hand calculation for the seeded class (SC-006) and check the pages in Chrome, Edge and Firefox on a laptop screen (NFR8): long question texts wrap, marks print with at most two decimals → verify: figures 2, 5, 7, 3 of 10; no layout defect; findings filed as bugs
- [ ] T054 Run quickstart.md parts A to F and H on a freshly seeded system, with features 011 and 012 installed when they exist (steps B4, B5, E7 in the browser) and the cancellation of feature 010 when it exists (step F5; otherwise its `psql` line) → verify: results as written; deviations filed as bugs
- [ ] T055 Run `npm run lint && npm run typecheck && npm test && npm run test:api` in `backend/` and `npm run lint && npm run typecheck && npm test && npm run build` in `frontend/`, and `npm test` in `e2e/` on the system of quickstart.md → verify: all green; coverage of `src/results/*.service.ts` and `src/assessments/assessment-release.service.ts` is at least 80% of statements

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: needs 001 to 008, which are on `main`. No code task starts before the start condition of "Format" is met.
- **Foundational (Phase 2)**: after Setup. T004 and T005 block every story. T065 (design) runs beside them and is needed by T014 and the later screen tasks.
- **US1 (Phase 3)**: after Foundational.
- **US2 (Phase 4)**: after Foundational; the page tasks T024 and T025 extend the page of T015.
- **US3 (Phase 5)**: after Foundational; its tests publish through the builder (`publishedBy`), so it does not wait for US2.
- **US4 (Phase 6)**: after Foundational; independent of US1 to US3.
- **US5 (Phase 7)**: T042, T044, T045 after Foundational; T043 and T046 after US3; T049 after T015.
- **Polish (Phase 8)**: after the stories.
- **Multiple-answer questions (T061 to T064)**: SCR-1 is merged and features 005, 007 and 008 handle the type, so they no longer wait for another feature; T061 and T062 after T008 and T043, T063 after T012 and T030, T064 after T016. No other task waits for them.
- **US-3.8 (feature 006, story 5, same plan task)**: no task here waits for it, and it waits for none here.

### Within Each User Story

Tests first (they fail), then mapper, then service, then controller, then the client unit tests (T056 to T060, they fail), then hooks and pages, then the Playwright journey.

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

| Acceptance criterion | Scenario | Test |
|---|---|---|
| AC-009-US1-01 | class overview | `class-results.api-spec.ts` "overview"; `results-review-publish.spec.ts` |
| AC-009-US1-02 | one line per attempt | `class-results.api-spec.ts` "rows"; `results-review-publish.spec.ts` |
| AC-009-US1-03 | attempt that counts (highest for practice) | `class-results.api-spec.ts` "counts"; `result-queries.spec.ts` "highest", "tie", "exception policy"; `ClassResultsPage.test.tsx` "Counts" |
| AC-009-US1-04 | zero, not graded, cancelled (also when graded before) | `class-results.api-spec.ts` "three states", "cancelled with a result"; `result-views.spec.ts`; `ClassResultsPage.test.tsx` "marks cell" |
| AC-009-US1-05 | class figures | `class-results.api-spec.ts` "figures"; `result-queries.spec.ts`; quickstart A1 (T053) |
| AC-009-US1-06 | one attempt with answers, keys, marks, in the lecturer's order | `attempt-result.api-spec.ts` "items", "order by position"; `ResultItemList.test.tsx` "lecturer mode"; `results-review-publish.spec.ts` |
| AC-009-US1-07 | versions of a result | `attempt-result.api-spec.ts` "versions" |
| AC-009-US1-08 | who may review | `results-roles.api-spec.ts` "review" |
| AC-009-US1-09 | closed class readable | `class-results.api-spec.ts` "closed class" |
| AC-009-US1-10 | multiple answers | `attempt-result.api-spec.ts` "multiple answers" (T061); `ResultItemList.test.tsx` "multiple answers" (T064) |
| AC-009-US2-01 | publish current results | `publish-results.api-spec.ts` "publish", "cancelled at the same moment"; `results.service.spec.ts`; `results-review-publish.spec.ts` |
| AC-009-US2-02 | students notified once | `publish-results.api-spec.ts` "notifications" |
| AC-009-US2-03 | audit entry | `publish-results.api-spec.ts` "audit"; `audit-coverage.api-spec.ts` (feature 012) |
| AC-009-US2-04 | who may publish | `results-roles.api-spec.ts` "publish"; `ClassResultsPage.test.tsx` "Publish results by role"; `results-review-publish.spec.ts` "L2" |
| AC-009-US2-05 | later publication of new results | `publish-results.api-spec.ts` "third call" |
| AC-009-US2-06 | nothing to publish | `publish-results.api-spec.ts` "second call"; `ClassResultsPage.test.tsx` "nothing new" |
| AC-009-US2-07 | publication is permanent | `publish-results.api-spec.ts` "published once", "no unpublish route" |
| AC-009-US2-08 | nothing visible before publication | `result-visibility.api-spec.ts` "before publication" (T052); `results-review-publish.spec.ts` |
| AC-009-US2-09 | closed class | `publish-results.api-spec.ts` "closed class"; `ClassResultsPage.test.tsx` "closed class" |
| AC-009-US2-10 | cancelled assessment: publication refused, results still read by lecturers | `publish-results.api-spec.ts` "cancelled assessment"; `results.service.spec.ts`; `ClassResultsPage.test.tsx` "cancelled assessment"; quickstart H2, H3 |
| AC-009-US3-01 | list of own published results | `my-results.api-spec.ts` "list"; `my-results.spec.ts` |
| AC-009-US3-02 | unpublished attempt absent | `my-results.api-spec.ts` "unpublished absent"; `result-visibility.api-spec.ts` |
| AC-009-US3-03 | another student's result | `result-visibility.api-spec.ts` "identical 403"; `my-results.spec.ts` |
| AC-009-US3-04 | attempt that counts (highest), published only | `my-results.api-spec.ts` "counts"; `MyResultsPage.test.tsx` "Counts" |
| AC-009-US3-05 | corrected result and history | `result-visibility.api-spec.ts` "versions" |
| AC-009-US3-06 | marks only (total, no mark per question) | `result-visibility.api-spec.ts` "level marks"; `result-views.spec.ts`; `MyResultPage.test.tsx` "level marks"; `my-results.spec.ts` |
| AC-009-US3-07 | after enrollment ends or class closes | `my-results.api-spec.ts` "withdrawn", "closed" |
| AC-009-US3-08 | cancelled after publication | `my-results.api-spec.ts` "cancelled", "counts moves"; `result-views.spec.ts` "cancelled"; `MyResultsPage.test.tsx` and `MyResultPage.test.tsx` "cancelled" |
| AC-009-US3-09 | not a student | `my-results.api-spec.ts` "403" |
| AC-009-US3-10 | published before the assessment was cancelled: still visible | `my-results.api-spec.ts` "assessment cancelled after publication"; quickstart H7 |
| AC-009-US4-01 | file with one row per student | `results-export.api-spec.ts` "workbook"; `results-export.spec.ts`; quickstart D2 |
| AC-009-US4-02 | empty cell, not 0 | `results-export.api-spec.ts` "empty cell"; `results-export.service.spec.ts` |
| AC-009-US4-03 | selected score (highest; never a cancelled attempt) | `results-export.api-spec.ts` "highest", "higher attempt cancelled" |
| AC-009-US4-04 | who may export | `results-export.api-spec.ts` "403"; `ClassResultsTab.test.tsx` "export link by role"; `results-export.spec.ts` "L2" |
| AC-009-US4-05 | empty class | `results-export.api-spec.ts` "header only" |
| AC-009-US5-01 | responses released, in the lecturer's order | `assessment-release.api-spec.ts` "responses"; `result-visibility.api-spec.ts` "level responses", "order by position"; `ResultItemList.test.tsx` "student mode"; `results-release.spec.ts` |
| AC-009-US5-02 | answers released | `assessment-release.api-spec.ts` "answers"; `result-visibility.api-spec.ts` "level answers"; `ResultItemList.test.tsx` "student mode"; `results-release.spec.ts` |
| AC-009-US5-03 | before the closing time | `assessment-release.api-spec.ts` "after close" |
| AC-009-US5-04 | attempt in progress or make-up open | `assessment-release.api-spec.ts` "sittings open" (two cases) |
| AC-009-US5-05 | practice quiz | `assessment-release.api-spec.ts` "practice" |
| AC-009-US5-06 | who may release | `assessment-release.api-spec.ts` "403"; `ClassResultsPage.test.tsx` "release buttons by role" |
| AC-009-US5-07 | release once | `assessment-release.api-spec.ts` "second call" |
| AC-009-US5-08 | audit entry | `assessment-release.api-spec.ts` "audit"; `audit-coverage.api-spec.ts` (feature 012) |
| AC-009-US5-09 | nothing without a published result | `result-visibility.api-spec.ts` "released but unpublished" |
| AC-009-US5-10 | multiple answers | `result-visibility.api-spec.ts` "multiple answers" (T062); `ResultItemList.test.tsx` "multiple answers" (T064) |

Requirements added on 14 Nov 2026 and their scenarios: FR-024 (US1 3, US3 4, US4 3), FR-025 (US1 4, US3 8, US4 2 and 3, and the case "d: cancelled with a result is not published" of `publish-results.api-spec.ts`), FR-026 (US1 6, US5 1), FR-027 (US1 10, US5 10). Requirement added on 5 Dec 2026: FR-028 (US2 10, US3 10; the refusal of the releases for a cancelled assessment is the existing case of T042, and the missing export column is a case of T036 under AC-009-US4-01).

## Changes after the decisions of 14 Nov 2026

Changed in place above (no new number): T005 (tie, cancelled attempt and exception policy in the unit test of the queries), T007 and T010 (a cancelled attempt has no result in the lecturer's list; `isCancelled`), T008 (order by `position`; a cancelled attempt opened by a lecturer), T012, T028 and T043 (order by `position`), T016 and T034 (notices for a cancelled attempt), T027, T029, T030 (cancelled attempt in the student's view: no `history`), T036 (export with a cancelled higher attempt), T054 (quickstart part F), T055 (client unit tests in the final run).

New tasks that stand in their phase above: T056 (US1), T057 (US2), T058 (US3), T059 (US4), T060 (US5): the client unit tests, each before the client tasks of its story (`Questions_Human.md` E8).

New tasks for multiple-answer questions (plan.md D12). They waited for the schema change SCR-1, which was merged in Sprint 2: `multiple_choice` and `response_options` are the names of the schema, `selectedPositions` and `correctPositions` the names of this contract. The label "(blocked by SCR-1)" was removed on 1 Dec 2026:

- [ ] T061 [P] [US1] Add to `backend/test/results/attempt-result.api-spec.ts` an assessment with one `multiple_choice` item of four options, two of them correct (the question version built with `createQuestionVersion` and `type: 'multiple_choice'`, the answer with `createResponse` and `selectedOptionIds`): `GET /api/attempts/:attemptId/result` returns for that item `questionType: 'multiple_choice'`, the four `options` in `position` order, `response.selectedPositions` with the positions of all ticked options in ascending order, `response.selectedPosition: null`, `correctPositions` with the two correct positions, `correctPosition: null`, and `awardedMark` equal to `maxMark` when the two sets are equal, else 0; an attempt without ticked option returns `selectedPositions: []` → verify: fails
- [ ] T062 [P] [US5] Add to `backend/test/results/result-visibility.api-spec.ts` and to `backend/src/results/result-views.spec.ts` the same item for the owner student: level `marks` → the item has only `assessmentItemId`, `position`, `maxMark`; level `responses` → `response.selectedPositions` is present and `correctPositions` is absent, and the serialized answer does not tell which options are correct; level `answers` → `correctPositions` and `awardedMark` are present → verify: fails
- [ ] T063 [US1] In `backend/src/results/results.service.ts` read the `response_options` rows of the attempt and all options with `is_correct` of the marking version for items of type `multiple_choice`; in `backend/src/results/result-views.ts` add `selectedPositions` and `correctPositions` to `toLecturerItem` and, by level, to `toStudentDetail` (plan.md D12); the three existing types are answered as before → verify: T061 and T062 pass; T008, T028 and T043 still pass
- [ ] T064 [US1] Add `'multiple_choice'`, `selectedPositions` and `correctPositions` to the types of `frontend/src/features/results/api.ts`; in `frontend/src/features/results/ResultItemList.tsx` print the options of such an item as check boxes, mark every ticked option, print "No answer" for an empty selection, and in lecturer mode and at level Answers mark every correct option; add the cases "multiple answers" to `frontend/src/features/results/ResultItemList.test.tsx` first → verify: `npm test` in `frontend/` passes; the single-choice cases of T056 and T060 still pass

## Changes of 1 Dec 2026 (Sprint 2 as built)

Changed in place above (no number changed): "Depends on" and the "Format" bullets (real names, the start condition, the journey rule, the coding-assistant line); T001 (imports of `ResultsModule`), T002 (the `it.each` block), T003 (the seed has no attempt or result yet; `e2e/helpers/seed.ts`; the Sprint 2 tests), T004 (factories of the form `createX(db, options)` built on the ones of 007 and 008), T006 (`routes.tsx` and `app/router.tsx`), T007 (which cancelled assessments are listed), T009, T020 and T042 (an id that is not a UUID answers 403), T011, T013, T038 and T045 (`@Roles('LECTURER')`, the `Id` decorator, `Page`), T014 to T016, T033 and T034 (routes as built), T017, T035, T041 and T050 (`reloadSeed()` first), T021 and T044 (the helpers of plan.md D4 and D8), T055 (journeys in the final run), T061 to T064 (no longer blocked; real builder names).

New task that stands in Phase 2 above: T065, the design of the screens (plan task 3.4). In "Suggested split": T065 UI/UX designer; T061 to T064 moved into the ordinary lists.

Criteria: no text changed, none added or retired; the rows of AC-009-US1-10 and AC-009-US5-10 in the table above lost the remark "(blocked by SCR-1)".

## Changes of 5 Dec 2026 (answers to part G of `Questions_Human.md`)

Changed in place above (no number changed, no task added):

- G4, option B (nothing more of a cancelled assessment is published): T018 gains the case "cancelled assessment" (409 `assessment_not_published`, lines still readable); T021 reads the assessment row `FOR SHARE` and refuses; T027 gains the case "assessment cancelled after publication" (AC-009-US3-10); T057, T025, T060 and T049 hide the actions of a cancelled assessment and show its notice; T054 runs the new quickstart part H. T036 names the cancelled assessment in its "no column" case. T011, T037 and T044 do not change: the lists still show a cancelled assessment, and the export and the releases already took published assessments only. Each changed task grows by a test case or a condition and stays within half a day.
- G1: the start condition in "Format" is decided. G28: T003 is merged first and on its own. G35: one "Format" bullet on how unit tests build `NotificationsService`.
- Criteria: AC-009-US2-10 and AC-009-US3-10 are new and have their rows in the table above; no criterion changed its text or number.
- Plan review of 5 Dec 2026 (feature 010): T021 takes the results lock of the assessment (`lockAssessmentResults` of `result-locks.ts`, created here if it does not exist yet) before the `UPDATE`; no task was added or renumbered. Second round: T021 reads the class row before the assessment row and locks the submitted attempts `ORDER BY id FOR SHARE` after the results lock, then publishes the locked ids only; T019 gains the case "cancelled at the same moment" (a cancellation that holds the attempt first: the publication waits, `publishedCount` leaves the attempt out, no `published_at` and no notification for it), named in the row AC-009-US2-01; no task was added or renumbered.

## Notes

- This feature never inserts a `results` row and never changes `GradingService`.
- No code writes `results.status = 'cancelled'`. "Cancelled" is read from `attempts.status` in one helper, `isCancelled` in `result-views.ts` (plan.md D11); a new place that shows a score uses the score views or that helper.
- No code of this feature chooses the attempt that counts: `counts` and every selected score come from `v_assessment_scores` or `v_published_assessment_scores` (plan.md D3).
- `result-views.ts` is the only place that decides which fields a student receives; a new field for students is added there with a level, and `result-visibility.api-spec.ts` gets a case.
- The two release operations are in module `assessments`; do not move them into `results` (Architecture 3.3 rule 6).
- Module `results` does not import a file of module `assessments` or `attempts`: it reads their tables and uses only `ClassPolicy`, `NotificationsService`, `PrismaService` and `DbClock` (Architecture 3.3 rule 1).

## Changes of 9 Dec 2026 (plan review before code)

Two independent reviews of the plan (Codex and a fresh reviewer, round 1) and the decisions of the Tech Lead. Changed in place above (no number of a task, criterion or rule changed, no task added); each changed sentence is marked "(plan review of 9 Dec 2026)":

- Row 1, the responsible lecturer is checked inside the transaction after the class row was read `FOR SHARE` (the early check stays for the 403 only): plan.md D4 step 1 and D8 step 2; T021 and T044 (the controller T045 only routes). `specs/010-review-regrade-exceptions/plan.md` "Lock order": one sentence that the same rule holds for every operation of 010 that checks the responsible lecturer and reads the class row.
- Row 2, the number N of the publish dialog is the count when it opened; the publication publishes what is unpublished at the confirmation and the message uses `publishedCount`: plan.md D4 (after step 6) and T024. The contract is unchanged.
- Row 3, `history` of the student's result comes from `results` with `published_at IS NOT NULL` ordered by `version_no`, the summary from `v_published_results`: plan.md D1 (decision 4) and D3; T028 and T031.
- Row 4, SC-007 of spec.md: the student's own responses are shown when the responses or the answers were released.
- Row 5, `specs/010-review-regrade-exceptions/plan.md` "Lock order" (step 2, the property of PostgreSQL and the table of flows) states the releases take the assessment row `FOR NO KEY UPDATE`, as 009 D8; T042 gains the case of two releases of the same assessment at the same moment (no deadlock).
- Row 6, T018: "neither version 1 of b, nor the result of d, nor anything of c is published".
- Row 7 (`myRole` is null for an Admin who is the responsible lecturer, behaviour of feature 003): not changed here; reported to the team.
- Row 8, T033 also sets the target of `result_published` to `/my-results` in `notification-text.ts` and its test; plan.md D9.
- Row 9, plan.md D6, level Marks: `items` carry `assessmentItemId`, `position`, `maxMark`, as the contract and T028.
- Row 10, the wording of the tasks wins: `DESIGN.md` (class Results tab and `MyResultPage`) and the prototype `docs/design/prototype/sprint3-prototype.html` use "No assessment with attempts yet." and "This attempt was cancelled."; the four release states "Not released", "Responses released", "Answers released", "Responses and answers released" are written in plan.md D9, quickstart.md part A step 1, `DESIGN.md` and the prototype. The lecturer's notice "This attempt was cancelled. Its result does not count." stays.
- Row 11, publish runs with `this.prisma.$transaction(work, { timeout: 30_000 })`: plan.md D4 and T021. `PrismaService.transaction` is not changed.
- Row 12, breadcrumbs of the class result pages and of `/my-results` are added in `frontend/src/app/header-breadcrumb.ts` (and its test), not in `AppLayout.tsx`: plan.md Constitution Check V, Project Structure and D9; T006.
- Row 13, the date of the export file name is the database time in the time zone `Asia/Ho_Chi_Minh` (`EXPORT_TIME_ZONE`, `Intl.DateTimeFormat`): plan.md D7, contracts/api.md and T036.
- Row 14, `attemptRows` marks "replaced" with an `EXISTS (…)` subquery, not a join: plan.md D3.
- Row 15, plan.md: the rule id raised by the trigger `results_no_truncate` is `results_append_only`; the list "must never surface" and the text of 1 Dec 2026 are corrected.
- Second round of the plan review of 9 Dec 2026: D8 and T044 run the release with `this.prisma.$transaction(work, { timeout: 30_000 })`, like the publication; T033 also gives `result_corrected` and `review_decision` their target `/my-results/<attemptId>`; research.md, data-model.md and the summary of plan.md say that the history of the published versions is read from `results`; in plan 010 the repeated check of the responsible lecturer is named for D8 only (the only 010 operation that reads the class row), and 010 T044 gets it.
