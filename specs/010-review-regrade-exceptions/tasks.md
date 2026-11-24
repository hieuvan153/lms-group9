---

description: "Task list for feature 010 Review requests, regrading and exceptions"
---

# Tasks: Review requests, regrading and exceptions

**Input**: Design documents from `/specs/010-review-regrade-exceptions/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.md, quickstart.md

**Depends on**: 001 (skeleton, `PrismaService.transaction`, `DbClock`, `ruleIdOf`, `rule-messages.ts`, envelope, seed, factories, Vitest and React Testing Library in `frontend/` for the client unit tests), 002 (`SessionGuard`, `RolesGuard`, `@Roles`, `@CurrentUser`, `ClassPolicy.classRoleOf` / `isResponsibleLecturer`, `loginAs`), 003 (classes, enrollments, `classRoutes`), 005 (question versions; factory `createQuestionVersion`), 006 (assessments, items, `NotificationsService.notify`; factories `createAssessment`, `addAssessmentItem`, `publishAssessment`), 007 (attempts, deadlines, the start of an attempt; module `attempts`; factories `createAttempt`, `createResponse`), 008 (`GradingService.grade`, `gradeItem` in `grading.rules.ts`, `loadGradingInput` in `grading-input.ts`; factory `createFinalizedAttempt`), 009 (factories `createSubmittedAttempt`, `createResult`, `closeAssessmentWindow` of its T004; `result-queries.ts`; the pages `MyResultPage`, `ClassResultsPage`, `AttemptResultPage`; `GET /api/attempts/:attemptId/result`). Stories 1 and 2 need 009 and not 007 or 008. Story 3 needs `gradeItem` and `loadGradingInput` of 008 (T028, T031). Story 4 needs module `attempts` of 007. Feature 011 displays the notifications written here; feature 012 reads the audit rows. T063 and T064 (regrading a multiple-answer question) are blocked by SCR-1, the schema change request in `specs/005-question-bank/plan.md`, and by the `multiple_choice` marking of feature 008; every other task is buildable on the current schema.

**Tests**: required (Constitution VI). In every story the tests are written first and must fail before the implementation. Each story has one task of client unit tests (Vitest, React Testing Library; files `*.test.tsx` beside the components, rendered with `renderWithProviders` of feature 001, run with `npm test` in `frontend/`) placed directly before its client tasks; they cover client logic only (form validation, rendering by role or state), not what the Playwright journeys cover.

**Organization**: one phase per user story of spec.md: US1 request a review (US-5.7), US2 decide and correct (US-5.8), US3 regrade (US-5.9), US4 exceptions (US-4.5).

## Format: `- [ ] T000 [P] [US0] Description with file path → verify: how`

- **[P]**: can run in parallel with its neighbours
- Every task is half a day or less for one person
- The title of every new test starts with the id of the criterion it proves (`specs/README.md`, "Traceability"), for example `it('AC-010-US1-01 …', …)`. The ids of a test file are the rows of the table "Acceptance scenarios and their tests" at the end of this file that name the file; a test that proves several criteria carries each id. A test file that is renamed or merged is corrected in that table in the same pull request
- API tests sign in with `loginAs` (feature 002), read seed rows, and change only classes, users, questions, assessments, attempts, results and requests they create with `backend/test/helpers/factories.ts`

## Suggested split

| Person | Tasks |
|---|---|
| Backend developer | T001–T005, T007–T011, T015–T021, T025–T034, T038–T047, T063–T064 (blocked by SCR-1) |
| Frontend developer | T006, T059, T012–T013, T060, T022–T023, T061, T035–T036, T062, T048–T050 |
| Tester | T014, T024, T037, T051–T058 |

With two backend developers: one takes stories 1 to 3 (module `results`), the other story 4 (module `attempts`, T038–T047), which shares no file with the first three.

---

## Phase 1: Setup (Shared Infrastructure)

- [ ] T001 Declare the empty classes `ReviewRequestsController`, `ReviewRequestsService`, `ResultCorrectionService`, `RegradesController`, `RegradeService` in the files of plan.md and register them in `backend/src/results/results.module.ts`; declare `ExceptionsController`, `ExceptionsService` in `backend/src/attempts/` and register them in `backend/src/attempts/attempts.module.ts` (which imports `NotificationsModule` and `PolicyModule` if it does not yet) → verify: the application starts; the tests of features 007, 008 and 009 still pass
- [ ] T002 [P] Add the thirteen messages of plan.md "Database rules and API errors" to `backend/src/prisma/rule-messages.ts` → verify: `backend/src/prisma/rule-messages.spec.ts` checks that each listed rule id has a message
- [ ] T003 [P] Add the seed row of data-model.md section 8 to `database/seed/seed-data.json` and `backend/scripts/seed.ts` (Q3 version 2 as draft, its four accepted answers, then approved by L1) and extend `backend/test/prisma/seed.api-spec.ts` (Q3 has an approved version 2 with four accepted answers; AS3 still delivers version 1) → verify: `npm run db:reset && npm run db:seed` exits 0; `npm run test:api -- seed` passes

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: what the stories share

- [ ] T004 Add to `backend/test/helpers/factories.ts`: `createReviewRequest(attemptId, { assessmentItemId?, reason?, assignedTo? })` (inserts an open request; the attempt must have a published result) and `createQuestionVersionOf(questionId, authorId, approvedBy, key)` (inserts the next `version_no` of an existing question as draft with the given options or accepted answers, then approves it) → verify: a throw-away test builds a published result with an open request and a second approved version of its question without a database refusal
- [ ] T005 Write `backend/src/results/review-window.ts`: `REVIEW_WINDOW_DAYS = 7` and `reviewDeadline(firstPublishedAt: Date): Date` (plus 7 × 24 hours; the caller passes the earliest `results.published_at` of the attempt, plan.md D3), with unit cases in `backend/src/results/review-window.spec.ts` → verify: the unit cases pass
- [ ] T006 [P] Add the types of contracts/api.md to `frontend/src/features/results/api.ts` (`ReviewRequest`, `AttemptReviewState`, `VersionKey`, `RegradeItem`, `RegradeDecision`, `RegradeOutcome`) and to `frontend/src/features/attempts/api.ts` (`AssessmentException`, `RecordExceptionBody`); no hooks yet → verify: `npm run typecheck`

**Checkpoint**: builders and shared pieces exist; stories can start

---

## Phase 3: User Story 1 - Request a review of my result (Priority: P1) MVP

**Goal**: US-5.7, F5.7

**Independent Test**: quickstart.md part A

### Tests for User Story 1 (write first, must fail)

- [ ] T007 [P] [US1] Write `backend/test/results/review-requests.api-spec.ts` on a test class with student x (published result of an assessment with three items) and student y: `POST /api/attempts/:attemptId/review-requests` as x with a reason answers 201 with `status: 'open'`, `item: null`; the row has `assigned_to` = the responsible lecturer and no notification and no audit row is written; with `assessmentItemId` of the attempt's assessment → `item.position`; a second request for the same item → 409 `uq_review_requests_open`; for the whole result twice → 409 `uq_review_requests_open`; whole result and one item, or two different items, are all accepted; empty reason, reason of 2,001 characters, `assessmentItemId` not a UUID → 400; an item of another assessment → 409 `review_requests_item_in_assessment`; a cancelled attempt with a published result → 409 `review_requests_published_result`; y's attempt, a random UUID and x's own attempt whose result is not published → 403 `not_allowed` with identical bodies; after x's enrollment is set to `withdrawn` a request is still accepted; a lecturer and an Admin get 403; no session 401 → verify: fails (404)
- [ ] T008 [P] [US1] Add the period cases to `backend/test/results/review-requests.api-spec.ts` with `overrideProvider(DbClock)`: with the clock at publication + 7 days − 1 second the request is accepted; at exactly + 7 days ("after 7 days") → 409 `review_window_closed` with the message of plan.md D3; and the cases "first publication" (decided 14 Nov 2026, D8) on an attempt with a second published version (builder `createResult`, published after version 1): `GET …/review-requests` returns the same `reviewDeadline` as before version 2 existed, equal to `published_at` of version 1 + 7 days; with the clock one millisecond before that moment a request is accepted ("correction on day 6": version 2 does not shorten the period); with the clock exactly at that moment → 409 `review_window_closed` although version 2 was published later ("correction on day 8": version 2 does not reopen it), and `windowOpen` is false → verify: fails
- [ ] T009 [P] [US1] Add the read cases: `GET /api/attempts/:attemptId/review-requests` as the owner returns `{ reviewDeadline, windowOpen, requests }` with the requests newest first and no `student` field; as a lecturer of the class the same with `student`; a decided request (builder sets it through the service of T018 later; here by direct update) shows `status`, `decisionNote`, `closedAt`; y, a lecturer of another class and an Admin get 403; an attempt without published result → 403 → verify: fails

### Implementation for User Story 1

- [ ] T010 [US1] Write `backend/src/results/dto/request-review.dto.ts` (`reason`: string, trimmed, 1–2,000 characters; `assessmentItemId`: optional UUID) and `ReviewRequestsService.requestReview(attemptId, dto, student)` and `listForAttempt(attemptId, user)` in `backend/src/results/review-requests.service.ts` (plan.md D2 and D3: ownership and published version in one query on `v_published_results`; the first publication time with one aggregate `min(published_at)` on the attempt's `results` rows; period with `DbClock` and `reviewDeadline`, the same value in `requestReview` and in `listForAttempt`; `assigned_to`; insert; the three database refusals are left to the mapping) → verify: the service part of T007 to T009 passes once T011 exists
- [ ] T011 [US1] Write `ReviewRequestsController` in `backend/src/results/review-requests.controller.ts` with `requestReview` (`POST /api/attempts/:attemptId/review-requests`, 201, `@Roles('STUDENT')`) and `listForAttempt` (`GET /api/attempts/:attemptId/review-requests`, no `@Roles`: the service decides between owner and lecturer) → verify: T007, T008 and T009 pass
- [ ] T059 [P] [US1] Write the client unit tests `frontend/src/features/results/ReviewPanel.test.tsx` and `frontend/src/features/results/RequestReviewDialog.test.tsx` (Vitest, React Testing Library, the hooks of `api.ts` mocked): the panel with `windowOpen: true` shows "You can request a review until <date>." with the `reviewDeadline` it was given and the button "Request a review"; with `windowOpen: false` it shows "The review period has ended." and no button; for a cancelled attempt no button; a decided request shows its state label and decision note; the dialog keeps "Send request" disabled while the reason is empty or only spaces, counts to 2,000, sends `assessmentItemId` only for "Question n", and shows the message of a 409 answer → verify: `npm test` in `frontend/` fails (the components do not exist)
- [ ] T012 [US1] Add the hooks `useAttemptReviewState(attemptId)` and `useRequestReview(attemptId)` (invalidates the state) to `frontend/src/features/results/api.ts` and write `frontend/src/features/results/RequestReviewDialog.tsx` (target: "The whole result" or "Question n" from the items of the result; reason with a counter to 2,000; "Cancel" left of "Send request", disabled while the reason is empty; a 409 message is shown in the dialog) → verify: `npm run typecheck`; the dialog cases of T059 pass
- [ ] T013 [US1] Write the panel "Review" as `frontend/src/features/results/ReviewPanel.tsx` and mount it in `frontend/src/features/results/MyResultPage.tsx` with the attempt id, the numbered questions and the cancelled flag (operations `loadReviewRequests()`, `requestReview(reason, item)`: "You can request a review until <date>." with `reviewDeadline` of the API, or "The review period has ended."; the student's requests with target, reason, state label, decision note and times; "Request a review" only while `windowOpen` and the attempt is not cancelled) → verify: the panel cases of T059 pass; quickstart.md part A steps 1 to 5 and 8
- [ ] T014 [US1] Write `e2e/tests/review-request.spec.ts` (first half): with the results of "Week 2 test" published in the set-up, S2 opens the result, requests a review of question 3, sees it as "Open", tries the same again and sees "already open", then requests a review of the whole result → verify: `npx playwright test review-request` passes

**Checkpoint**: a student can ask; the request is stored and visible to its owner

---

## Phase 4: User Story 2 - Decide a review request and correct the score (Priority: P2)

**Goal**: US-5.8, F5.8, use case "Correct score"

**Independent Test**: quickstart.md part B

### Tests for User Story 2 (write first, must fail)

- [ ] T015 [P] [US2] Write unit cases in `backend/src/results/result-correction.service.spec.ts` for `ResultCorrectionService.correct`: from a published version 1 with marks 0, 3, 0, a change of item 3 to 3 creates version 2 with `total_marks` 6, `basis` `review`, `review_request_id`, `change_reason`, `created_by`, the other two marks and all `marking_version_id` copied, `published_by` set and `published_at` set by the database; from an unpublished version 1 the new version is unpublished; version 1 is unchanged afterwards; `requireChange` with equal marks → `review_no_change`; an attempt without a result → `result_not_graded` (no case with `results.status = 'cancelled'`: no code writes that value, decided 14 Nov 2026, E1); a mark above `max_mark` → the database rule `result_item_marks_valid`; an item of another assessment → `result_item_marks_valid`; `markingVersionId` given → stored for that item only; with `audit: false` no `result.correct` row, otherwise one row with old `{ result_id, version_no }`, new `{ version_no, basis }` and no mark → verify: fails
- [ ] T016 [P] [US2] Write `backend/test/results/review-decisions.api-spec.ts`: `GET /api/classes/:classId/review-requests` as the responsible and the supporting lecturer lists the requests of the class with `student`, `assessment`, `item`, newest first; `status=open` filters; pagination; `POST /api/review-requests/:id/decision` `accepted` with one changed mark and a note answers 200 with `status: 'accepted'`, `decidedBy`, `decisionNote`, `closedAt`, `resultingVersionNo: 2`; the result has version 2 published; one notification `review_decision` for the student with payload `title`, `classId`, `attemptId`, `decision: 'accepted'` and no mark; audit rows `review_request.decide` and `result.correct`; `rejected` with a note answers 200, creates no version, notifies with `decision: 'rejected'`, writes one `review_request.decide`; `accepted` without `itemMarks` or with an empty array, `rejected` with `itemMarks`, a missing note, a note of 2,001 characters, a negative mark, a mark with three decimals, the same item twice → 400; `accepted` with marks equal to the current ones → 409 `review_no_change`; a mark above the maximum → 409 `result_item_marks_valid`; deciding a decided request → 409 `review_requests_final`; `accepted` for an attempt cancelled after the request → 409 `attempt_cancelled` and no new result version, while `rejected` works; a request sent in time is decided with the clock moved past the review period (`overrideProvider(DbClock)`) → 200; after an acceptance `GET /api/attempts/:attemptId/review-requests` returns the same `reviewDeadline` as before it; a refused decision leaves the request open and writes nothing → verify: fails (404)
- [ ] T017 [P] [US2] Add to `backend/test/results/review-decisions.api-spec.ts`: two acceptances of two requests of the same attempt sent at the same moment end with one version 2 and one version 3, or one 409 `uq_results_version` and both requests in a consistent state (the refused one still open); a direct `UPDATE review_requests SET decision_note = 'x'` on a decided request is refused with rule `review_requests_final`; and write the decision part of `backend/test/results/review-regrade-roles.api-spec.ts`: the supporting lecturer, a lecturer of another class, the student and an Admin get 403 `not_allowed` on the decision; a lecturer of another class, a student and an Admin get 403 on the class list; random ids 403; no session 401; no CSRF token 403 `csrf_token_invalid` → verify: fails

### Implementation for User Story 2

- [ ] T018 [US2] Write `ResultCorrectionService.correct(tx, input)` in `backend/src/results/result-correction.service.ts` exactly as plan.md D5 (read the current version and its marks; build the new marks; insert `results` with the publication rule; insert all `result_item_marks`; optional audit row; return previous and created) → verify: T015 passes
- [ ] T019 [US2] Write `backend/src/results/dto/decide-review.dto.ts` (`decision`: `accepted` | `rejected`; `note`: string, trimmed, 1–2,000 characters; `itemMarks`: for `accepted` an array with at least one `{ assessmentItemId: UUID, awardedMark: number ≥ 0 with at most two decimals }` and no item twice; for `rejected` absent) and `backend/src/results/dto/list-review-requests.dto.ts` (extends `PageQueryDto`; `status` optional, one of `open`, `accepted`, `rejected`) → verify: unit test of the DTO rules in `backend/src/results/dto/decide-review.dto.spec.ts`
- [ ] T020 [US2] Write `ReviewRequestsService.decideReview(requestId, dto, actor)` and `listForClass(classId, actor, query)` in `backend/src/results/review-requests.service.ts` (plan.md D4: one transaction; conditional update of the request first; `correct` for an acceptance; notification; audit row `review_request.decide`) → verify: the service part of T016 passes once T021 exists
- [ ] T021 [US2] Add `decide` (`POST /api/review-requests/:requestId/decision`, 200) and `listForClass` (`GET /api/classes/:classId/review-requests`) to `backend/src/results/review-requests.controller.ts` → verify: T016 and T017 pass
- [ ] T060 [P] [US2] Write the client unit tests `frontend/src/features/results/DecideReviewDialog.test.tsx` (Vitest, React Testing Library, hooks mocked): the mark fields are prefilled with the current marks; with "Accept" chosen "Save decision" stays disabled until a mark differs and the note is not empty; a mark above the maximum of its question or below 0 is not accepted by the field; with "Reject" chosen only the note is required and no `itemMarks` are sent; with "Accept" the changed marks are sent as `itemMarks`; a 409 message is shown in the dialog. In the same file, `ReviewRequestsTab` rendered with `myRole` `supporting` has no "Decide" button and with `responsible` has one → verify: `npm test` in `frontend/` fails (the components do not exist)
- [ ] T022 [US2] Add the hooks `useClassReviewRequests(classId, status, page)` and `useDecideReview()` (invalidates the request lists and the result queries of feature 009) to `frontend/src/features/results/api.ts` and write `frontend/src/features/results/ReviewRequestsTab.tsx` (operations `load(status)`, `decide(requestId, decision, note)`; filter by state, "Open" by default; table: student, assessment, target, reason, requested at, state; "Open attempt" link to `AttemptResultPage`; "Decide" only for the responsible lecturer; "No review requests."); add the `classRoutes` entry `{ path: 'review-requests', label: 'Review requests', visible: myRole is responsible or supporting }` to `frontend/src/features/results/routes.tsx` → verify: the tab cases of T060 pass; quickstart.md part B steps 1 and 10
- [ ] T023 [US2] Write `frontend/src/features/results/DecideReviewDialog.tsx` (the attempt's questions from `useAttemptResult` of feature 009 with answer, key and current mark; one mark field per question prefilled with the current mark, limited to 0 … maximum; choice "Accept" / "Reject"; note required; "Accept" disabled until a mark differs; "Cancel" left of "Save decision"; 409 messages in the dialog) → verify: the dialog cases of T060 pass; quickstart.md part B steps 2 to 5, 8, 9
- [ ] T024 [US2] Extend `e2e/tests/review-request.spec.ts` (second half): L1 opens "Review requests", accepts S2's request for question 3 with the mark 3 and a note; the results list shows "6 / 10"; S2 sees 6, "Corrected" and the note; L1 rejects the second request and the total stays 6; L2 has no "Decide" button → verify: `npx playwright test review-request` passes

**Checkpoint**: a grading mistake of one student is corrected with a traceable reason

---

## Phase 5: User Story 3 - Regrade after an answer-key correction (Priority: P3)

**Goal**: US-5.9, F5.9

**Independent Test**: quickstart.md part C

### Tests for User Story 3 (write first, must fail)

- [ ] T025 [P] [US3] Write unit cases in `backend/src/results/marking-basis.spec.ts`: `effectiveMarkingVersions(tx, assessmentId)`: without a decision every item maps to its delivered version; after one decision the item maps to its `to` version and the others are unchanged; after a second decision (v2 → v3) to v3. `translateAnswer`: a choice answer at position 2 of the delivered options becomes the id of the marking version's option at position 2; no selection stays null; a fill-in answer is unchanged. `loadVersionKey`: correct option id, accepted answers, the two fill-in flags and the options with positions of a version. And one case through `gradeItem` of feature 008: an answer that is wrong under version 1 and right under version 2 (another correct position; an added accepted answer) → verify: fails
- [ ] T026 [P] [US3] Write `backend/test/results/regrades.api-spec.ts` on a test class with an assessment of three items (choice, true/false, fill-in), four attempts (a and b submitted with published results, c submitted with an unpublished result, d cancelled with a result) and a second approved version of the fill-in question that accepts b's and c's answer: `GET /api/assessments/:id/regrades` lists the three items with `versionInUseNo` 1 and no decision; `GET /api/assessment-items/:itemId/regrade-options` as the responsible lecturer returns `inUse` and one candidate with their keys; `POST /api/assessments/:id/regrades` answers 201 `{ resultsCreated: 3, totalsChanged: 2 }`; `regrade_decisions` has the row with `from` = delivered version, `to`, reason, `decided_by`; a, b, c each have version 2 with `basis` `regrade`, `regrade_decision_id`, the reason, the fill-in item's `marking_version_id` = `to` and the other items copied; b's and c's totals rose, a's is equal; a's and b's version 2 are published, c's is not; d has no new version; one notification `result_corrected` for b only (payload `title`, `classId`, `assessmentId`, `attemptId`, `cause: 'regrade'`, no mark); one audit row `regrade.decide` with `results_created: 3` and no `result.correct` rows; afterwards `versionInUseNo` is 2 and the decision is listed with `resultsCreated` 3; the lecturer's attempt view of feature 009 shows the delivered prompt and the accepted answers of version 2 → verify: fails (404)
- [ ] T027 [P] [US3] Add the refusal and chain cases to `backend/test/results/regrades.api-spec.ts`: `to` = the version in use → 409 `ck_regrade_decisions_versions`; a draft version, or a version of another question → 409 `regrade_decisions_versions`; a version with another question type or, for a choice question, another number of options → 409 `regrade_version_mismatch`; a draft assessment → 409 `assessment_not_published`; an item of another assessment → 403 `not_allowed`; missing reason → 400; a second regrading with a version 3 starts from version 2 (`fromVersionNo` 2) and gives every graded attempt a version 3; a choice question regraded to a version whose correct option is at another position changes the marks by position; direct `UPDATE` and `DELETE` on `regrade_decisions` are refused with `regrade_decisions_append_only`; and the regrade part of `backend/test/results/review-regrade-roles.api-spec.ts`: supporting lecturer 403 on `POST` and on `regrade-options`, allowed on `GET …/regrades`; lecturer of another class, student, Admin 403 on all three → verify: fails
- [ ] T028 [US3] Write `loadVersionKey(tx, questionVersionId)` and `translateAnswer(answer, deliveredOptions, markingOptions)` in `backend/src/results/marking-basis.ts` (plan.md D6; the key has the shape that `gradeItem` of `backend/src/results/grading.rules.ts` takes; `gradeItem` itself is not changed) → verify: the `translateAnswer`, `loadVersionKey` and `gradeItem` cases of T025 pass; every test of feature 008 still passes
- [ ] T029 [P] [US3] Write `backend/test/results/regrade-later-attempts.api-spec.ts`: after a regrading of an item, an attempt that is submitted and graded through the grading operation of feature 008 gets version 1 with `basis` `auto` whose mark for that item follows the corrected version and whose `marking_version_id` is the `to` version; an attempt graded in an assessment without decisions is unchanged → verify: fails

### Implementation for User Story 3

- [ ] T030 [US3] Add `effectiveMarkingVersions(tx, assessmentId)` to `backend/src/results/marking-basis.ts` (plan.md D6: latest decision per item by `decided_at DESC, id DESC`, else the delivered version) → verify: the `effectiveMarkingVersions` cases of T025 pass
- [ ] T031 [US3] Change `loadGradingInput` in `backend/src/results/grading-input.ts` (feature 008) so that an item with a regrade decision gets the key of its effective version (`effectiveMarkingVersions`, `loadVersionKey`), its answer translated with `translateAnswer`, and the effective version as the marking version; `GradingService.grade` in `backend/src/results/grading.service.ts` stores that version as `marking_version_id`. Without a decision the input is unchanged → verify: T029 passes; every test of feature 008 still passes
- [ ] T032 [US3] Write `backend/src/results/dto/regrade.dto.ts` (`assessmentItemId`: UUID; `toQuestionVersionId`: UUID; `reason`: string, trimmed, 1–2,000 characters) and `RegradeService.listForAssessment(assessmentId, actor)` and `listOptions(itemId, actor)` in `backend/src/results/regrade.service.ts` (plan.md D7: items with the version in use; decisions with the count of results that carry them; candidates = approved versions of the same question with the same type and option count) → verify: the two `GET` cases of T026 pass once T034 exists
- [ ] T033 [US3] Write `RegradeService.regrade(assessmentId, dto, actor)` in `backend/src/results/regrade.service.ts` exactly as plan.md D7 (one transaction: checks, `regrade_version_mismatch`, insert the decision, one `correct` per graded submitted attempt with `gradeItem` on the key of `to` and the answer translated by position, notifications for changed published totals, one audit row) with unit cases in `backend/src/results/regrade.service.spec.ts` (a forced failure in the middle leaves no decision and no new version) → verify: the unit cases pass
- [ ] T034 [US3] Write `RegradesController` in `backend/src/results/regrades.controller.ts`: `GET /api/assessments/:assessmentId/regrades`, `GET /api/assessment-items/:itemId/regrade-options`, `POST /api/assessments/:assessmentId/regrades` (201) → verify: T026 and T027 pass
- [ ] T061 [P] [US3] Write the client unit tests `frontend/src/features/results/RegradePage.test.tsx` (Vitest, React Testing Library, hooks mocked): the questions are listed with "version in use"; choosing a question shows the key in use beside the key of each candidate, with every option that has `isCorrect` marked; a question without candidates shows no version to choose; "Confirm" stays disabled until a version is chosen and the reason is not empty; the confirmation text of plan.md D9 is shown before sending; after success the outcome "N result versions created, M totals changed." is shown; a 409 message is shown on the page; rendered with `myRole` `supporting` the page offers no regrading → verify: `npm test` in `frontend/` fails (the page does not exist)
- [ ] T035 [US3] Add the hooks `useRegrades(assessmentId)`, `useRegradeOptions(itemId)` and `useRegrade(assessmentId)` (invalidates the regrades and the result queries of feature 009) to `frontend/src/features/results/api.ts` and write `frontend/src/features/results/RegradePage.tsx` (plan.md D9: questions with the version in use; for the chosen question the key in use beside the key of each candidate; reason; the confirmation text; the outcome "N result versions created, M totals changed."; the decisions so far) at `/classes/:classId/results/:assessmentId/regrade` → verify: T061 passes; quickstart.md part C steps 1 to 3 and 7
- [ ] T036 [P] [US3] Add the link "Regrade a question" (responsible lecturer only) to `frontend/src/features/results/ClassResultsPage.tsx` and show the cause label "Regrade" with the reason in the versions table of `AttemptResultPage.tsx` if it is not shown yet → verify: quickstart.md part C steps 4 and 5
- [ ] T037 [US3] Write `e2e/tests/regrade.spec.ts`: on the seed with published results, L1 regrades question 3 of "Week 2 test" with version 2; the list shows Student Two "6 / 10" and Student One "7 / 10"; S2 sees 6 and "Corrected"; L2 has no "Regrade a question" link → verify: `npx playwright test regrade` passes
- [ ] T063 [P] [US3] (blocked by SCR-1) Add the multiple-answer cases: in `backend/src/results/marking-basis.spec.ts`, `loadVersionKey` of a `multiple_choice` version returns its correct options and the options with positions; `translateAnswer` maps a selection of positions 1 and 3 of the delivered options to the marking version's options at positions 1 and 3, and an empty selection stays empty; through `gradeItem` of feature 008 the translated selection scores the full mark only when it equals the correct set of the corrected version (exact set, a subset, a superset, empty). In `backend/test/results/regrades.api-spec.ts`, an assessment with a `multiple_choice` item of four options (delivered key: positions 1 and 2; corrected version: positions 1 and 3) and three graded attempts (ticked 1 and 3; ticked 1 and 2; ticked 1) is regraded: the first attempt gets the full mark, the other two get 0, no partial mark; a corrected version with five options → 409 `regrade_version_mismatch` → verify: fails; cannot be written before SCR-1 (`specs/005-question-bank/plan.md`) is merged and feature 008 marks `multiple_choice`
- [ ] T064 [US3] (blocked by SCR-1) Extend `loadVersionKey` and `translateAnswer` in `backend/src/results/marking-basis.ts` for `multiple_choice` as plan.md D6, last paragraph (the key in the shape feature 008 defines for the type, with `correctOptionIds`; every id in `selectedOptionIds` translated by position), and make `RegradeService.regrade`, `listOptions` and the changed `loadGradingInput` treat `multiple_choice` as a type with options in the check of the option count; `gradeItem` is not changed here → verify: T063 passes; T025 to T029 and every test of feature 008 still pass

**Checkpoint**: one wrong key is corrected for every student in one decision (the three existing question types without T063 and T064)

---

## Phase 6: User Story 4 - Record an exception for one student (Priority: P4)

**Goal**: US-4.5, F4.5

**Independent Test**: quickstart.md part D

### Tests for User Story 4 (write first, must fail)

- [ ] T038 [P] [US4] Write `backend/test/attempts/exceptions-extension.api-spec.ts` on a test class with an open assessment (30 minutes) and students a (attempt in progress, builder), b (no attempt): `POST /api/assessments/:id/exceptions` `{ type: 'time_extension', studentCode: a, extraMinutes: 10, reason }` answers 201 with `attempt.deadlineAt` exactly 10 minutes later than before; rows in `assessment_exceptions` (`approved_by`, `approved_at`, `extra_minutes`) and `exception_attempts`; one notification `exception_decision` for a (payload `title`, `classId`, `assessmentId`, `exceptionType`, `extraMinutes`); one audit row `assessment_exception.record`; for b: 201 with `attempt: null`, no link row; when an attempt is then inserted for b its `deadline_at` is start + 30 + 10 minutes and the link row exists; for a student whose attempt is already submitted: 201 with `attempt: null` (it waits for the next attempt); after the assessment window is moved into the past (`closeAssessmentWindow`), inserting an attempt for b is refused by the database with `attempts_window` although b has an extension; `extraMinutes` 0, 601, missing, or with `scorePolicy` → 400; missing reason → 400; unknown student code → 409 `student_not_in_class`; a draft assessment → 409 `assessment_not_published` → verify: fails (404)
- [ ] T039 [P] [US4] Write `backend/test/attempts/exceptions-extra-attempt.api-spec.ts`: on an open assessment with `max_attempts` 1 where student a has a submitted attempt: inserting a second attempt is refused with `attempts_limit`; after `POST` `{ type: 'extra_attempt', studentCode: a, scorePolicy: 'latest', reason }` (201, `attempt: null`) the second attempt can be inserted and a third is refused; with `attemptId` = the first attempt (201, `attempt` = that attempt) the first attempt is absent from `v_assessment_scores` and the selected score is the second attempt's under `latest`; on a closed assessment: without window → 409 `makeup_window_required`; with `effectiveUntil` in the past → 409 `makeup_window_past`; with only one of the two instants, or until before from → 400; with a window around now → 201, an attempt inserted for a now is accepted and its `deadline_at` is the earlier of start + duration and `effectiveUntil`, while an attempt for student b is refused with `attempts_window`; `attemptId` of an attempt in progress → 409 `exception_attempts_state`; `attemptId` of another student's attempt → 409 `exception_attempts_match`, and no exception row remains after either refusal; an assessed assessment with released answers → 409 `attempts_answers_released`; missing `scorePolicy`, or with `extraMinutes` → 400; notification and audit row as in T038 with `effectiveFrom`, `effectiveUntil` in the payload → verify: fails
- [ ] T040 [P] [US4] Write `backend/test/attempts/exceptions-cancellation.api-spec.ts`: `POST` `{ type: 'cancellation', attemptId, reason }` on a submitted attempt with a result answers 201 with `attempt.status: 'cancelled'`; the `results` and `result_item_marks` rows of the attempt are the same before and after (same count, `status` still `graded`: a cancellation writes nothing to `results`, decided 14 Nov 2026, E1); the attempt is absent from `v_assessment_scores`; the results list of feature 009 shows it as cancelled; on an attempt in progress → 201, `status` `cancelled`, `finalized_at` set, and a later insert into `responses` for it is refused with `responses_attempt_open`; with `max_attempts` 1, inserting a new attempt for that student is refused with `attempts_limit` (the cancelled attempt counts), and accepted after an extra-attempt exception; cancelling again → 409 `exception_attempts_state` and no second exception row; `attemptId` of another assessment → 403 `not_allowed`; with `studentCode` or `extraMinutes` → 400; notification `exception_decision` with `exceptionType: 'cancellation'` and one audit row → verify: fails
- [ ] T041 [P] [US4] Write `backend/test/attempts/exceptions-roles.api-spec.ts`: `GET /api/assessments/:id/exceptions` as the responsible and the supporting lecturer lists the exceptions newest first with type, student, effect, attempt, `approvedBy`, `approvedAt`, with `meta`; `POST` by the supporting lecturer, a lecturer of another class, a student, an Admin → 403 `not_allowed` and nothing is written; `GET` by a lecturer of another class, a student, an Admin → 403; random assessment id → 403; no session 401; no CSRF token 403 `csrf_token_invalid`; direct `UPDATE assessment_exceptions SET reason = 'x'` → rule `assessment_exceptions_immutable`; direct `DELETE` → `assessment_exceptions_no_delete` → verify: fails
- [ ] T042 [P] [US4] Write unit cases in `backend/src/attempts/exceptions.service.spec.ts` for the three rules of the service with `DbClock` overridden: `makeup_window_required` exactly at `close_at` and not one millisecond before; `makeup_window_past` exactly at `effectiveUntil`; `attempts_answers_released` only for `kind = 'assessed'`; and that a database refusal of the link rolls the exception row back → verify: fails

### Implementation for User Story 4

- [ ] T043 [US4] Write `backend/src/attempts/dto/record-exception.dto.ts` with the table of plan.md D8 (fields required, optional and forbidden by `type`; `reason` trimmed 1–1,000; `studentCode` 1–20 characters; `extraMinutes` integer 1–600; `scorePolicy` `highest` | `latest`; `effectiveFrom`, `effectiveUntil` ISO instants, both or none, until later than from; `attemptId` UUID) → verify: unit test `backend/src/attempts/dto/record-exception.dto.spec.ts` with one valid and the invalid bodies of T038 to T040 per type
- [ ] T044 [US4] Write `ExceptionsService.record(assessmentId, dto, actor)` in `backend/src/attempts/exceptions.service.ts`, steps 1 to 4 of plan.md D8 (check, published, enrollment by student code or by attempt, the three service rules, insert `assessment_exceptions` with `approved_at` from `DbClock`) → verify: T042 passes
- [ ] T045 [US4] Add steps 5 to 8 of plan.md D8 to `ExceptionsService.record` (the link row by type; the database applies the effect; notification `exception_decision`; audit row; return the exception with the linked attempt read back) and write `listForAssessment(assessmentId, actor, query)` → verify: the service part of T038 to T041 passes once T046 exists
- [ ] T046 [US4] Write `ExceptionsController` in `backend/src/attempts/exceptions.controller.ts`: `GET /api/assessments/:assessmentId/exceptions`, `POST /api/assessments/:assessmentId/exceptions` (201) → verify: T038, T039, T040 and T041 pass
- [ ] T047 [P] [US4] Measure SC-005 in `backend/test/attempts/exceptions-extension.api-spec.ts`: the extension request for a running attempt answers within 5 seconds and the attempt is not selected by the due query of the auto-submit job (`deadline_at < now`) until the new deadline → verify: passes
- [ ] T062 [P] [US4] Write the client unit tests `frontend/src/features/attempts/RecordExceptionDialog.test.tsx` (Vitest, React Testing Library, hooks mocked): the fields follow the type (time extension: student code and minutes; extra attempt: student code, score rule, optional window, optional "replaces attempt number"; cancellation: the attempt of `?cancel=<attemptId>` and no student code); "Record" stays disabled without a reason, with minutes outside 1 to 600, without a score rule, or with only one end of the window or the end before the start; the body sent holds only the fields of the chosen type and the window as instants with offset; the confirmation text of a cancellation is shown; a 409 message (for example `makeup_window_required`) is shown in the dialog → verify: `npm test` in `frontend/` fails (the dialog does not exist)
- [ ] T048 [US4] Add the hooks `useExceptions(assessmentId, page)` and `useRecordException(assessmentId)` to `frontend/src/features/attempts/api.ts` and write `frontend/src/features/attempts/ExceptionsPage.tsx` (table: type label, student, effect (minutes; score rule and window; attempt number), reason, by, at; "Record exception" only for the responsible lecturer; "No exceptions recorded.") at `/classes/:classId/assessments/:assessmentId/exceptions` in `frontend/src/features/attempts/routes.tsx` → verify: quickstart.md part D steps 2, 9, 14
- [ ] T049 [US4] Write `frontend/src/features/attempts/RecordExceptionDialog.tsx` (type select; fields by type as in plan.md D9: student code and minutes; student code, score rule, optional window with local date-times sent with offset, optional "replaces attempt number"; for a cancellation the attempt given in the address `?cancel=<attemptId>` shown with student and attempt number; reason required; the confirmation text of a cancellation; "Cancel" left of "Record"; 409 messages in the dialog) → verify: T062 passes; quickstart.md part D steps 4, 8, 13
- [ ] T050 [P] [US4] Add to `frontend/src/features/results/ClassResultsPage.tsx` the link "Exceptions" to the exceptions page of the assessment and, per attempt row that is not cancelled, the link "Cancel attempt" to the same page with `?cancel=<attemptId>` (responsible lecturer only) → verify: quickstart.md part D step 4
- [ ] T051 [US4] Write `e2e/tests/exceptions.spec.ts`: L1 grants S2 an extra attempt of the closed "Week 2 test" with a window of two hours and S2 can start it while S1 cannot; L1 cancels an attempt and the results list shows "Cancelled"; L2 sees the list of exceptions and no "Record exception" button → verify: `npx playwright test exceptions` passes
- [ ] T052 [US4] Run quickstart.md part D steps 1 to 6 on the test machine with the exam screen of feature 007 (extension seen by the student after a save or reload; a save into the cancelled attempt is refused) → verify: results as written; the new time left appears at the next save without a reload (feature 007 returns `deadlineAt` with every save)

**Checkpoint**: exceptional cases are handled and traceable

---

## Phase 7: Polish & Cross-Cutting Concerns

- [ ] T053 [P] Complete `backend/test/results/review-regrade-roles.api-spec.ts` and `backend/test/attempts/exceptions-roles.api-spec.ts` so that every endpoint of contracts/api.md has an allowed case and a refused case per role in one table-driven block; a lecturer whose assignment has ended is refused everywhere; the new responsible lecturer after a replacement can decide a request filed before → verify: `npm run test:api -- results attempts` passes
- [ ] T054 [P] Measure SC-004 in `backend/test/results/regrades.api-spec.ts`: an assessment with 30 graded attempts built by the factories is regraded in one request within 10 seconds, and 30 of 30 current versions carry the corrected version for the item → verify: the case passes in CI
- [ ] T055 [P] SC-003 check in `backend/test/results/review-decisions.api-spec.ts` and `regrades.api-spec.ts`: after a review correction followed by a regrading, versions 1, 2 and 3 of the attempt are all readable through the lecturer's attempt view with their totals and reasons, and versions 1 and 2 are byte-for-byte what they were (compared with a snapshot taken before) → verify: passes
- [ ] T056 [P] Check the new pages and dialogs in Chrome, Edge and Firefox on a laptop screen (NFR8): long reasons wrap; date-time fields of the make-up window work in all three → verify: no layout defect; findings filed as bugs
- [ ] T057 Run quickstart.md parts A to D on a freshly seeded system (seed reloaded before A and before C), with features 011 and 012 installed when they exist → verify: results as written; deviations filed as bugs
- [ ] T058 Run `npm run lint && npm run typecheck && npm test && npm run test:api` in `backend/` and `npm run lint && npm run typecheck && npm test && npm run build` in `frontend/` (`npm test` is the Vitest script that feature 001 adds) → verify: all green; coverage of the new `*.service.ts` files in `src/results/` and `src/attempts/` is at least 80% of statements

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: needs 001, 002, 003, 005, 006, the module files of 007 and 008, and 009 (T004 and the result pages).
- **Foundational (Phase 2)**: after Setup.
- **US1 (Phase 3)**: after Foundational.
- **US2 (Phase 4)**: after US1 (a decision needs a request; tests use the builder of T004, so the backend can start in parallel with US1).
- **US3 (Phase 5)**: needs T018 (`ResultCorrectionService`) of US2 and `grading.rules.ts` and `grading-input.ts` of feature 008 (T028, T031). T063 and T064 wait for SCR-1 and are done after the rest of the phase; the phase is complete for the three existing question types without them.
- **US4 (Phase 6)**: after Foundational; independent of US1 to US3; needs module `attempts` of feature 007.
- **Polish (Phase 7)**: after the stories.

### Within Each User Story

Tests first (they fail), then DTO, then service, then controller, then the client unit tests (they fail), then hooks and pages, then the Playwright journey.

### Parallel Opportunities

- T002 and T003 touch different files; T006 is client only.
- US4 lives in module `attempts` and `features/attempts`: a second backend developer and the frontend developer can build it while stories 1 to 3 proceed.
- T025, T026, T027 and T029 are separate test files; T038 to T042 likewise.
- T012 and T013 (student side) can be built while T015 to T021 (lecturer side) are in work.
- T059, T060, T061 and T062 are separate client test files and need only the types of T006.

---

## Parallel Example: User Story 4

```bash
# Tests together (five files):
Task: "T038 exceptions-extension.api-spec.ts"
Task: "T039 exceptions-extra-attempt.api-spec.ts"
Task: "T040 exceptions-cancellation.api-spec.ts"
Task: "T041 exceptions-roles.api-spec.ts"
Task: "T042 exceptions.service.spec.ts"

# Then in order:
Task: "T043 record-exception.dto.ts"
Task: "T044 ExceptionsService.record, steps 1 to 4"
Task: "T045 ExceptionsService.record, steps 5 to 8, and listForAssessment"
Task: "T046 ExceptionsController"
```

---

## Implementation Strategy

### MVP First (User Stories 1 and 2)

1. Phases 1 and 2.
2. Phase 3 (request) and Phase 4 (decide): BR13 and BR11 work end to end.
3. Stop and validate with quickstart.md parts A and B.

### Incremental Delivery

1. US1 → US2: the review of results ("Should", ranks 5 and 6).
2. US3: regrading ("Should", rank 7).
3. US4: exceptions ("Could", rank 14).

If the sprint falls behind, the Product Owner drops US4 first (the last-but-one rank of the sprint); then, among the "Should" stories, US3. US1 without US2 has no value: they are dropped or kept together.

---

## Acceptance scenarios and their tests

| Acceptance criterion | Scenario | Test |
|---|---|---|
| AC-010-US1-01 | request for the whole result | `review-requests.api-spec.ts` "whole result"; `review-request.spec.ts` |
| AC-010-US1-02 | request for one question | `review-requests.api-spec.ts` "item"; `review-request.spec.ts` |
| AC-010-US1-03 | duplicate refused, other targets accepted | `review-requests.api-spec.ts` "duplicate", "other target"; `review-request.spec.ts` |
| AC-010-US1-04 | after 7 days from the first publication | `review-requests.api-spec.ts` "after 7 days", "first publication"; `review-window.spec.ts` |
| AC-010-US1-05 | no reason | `review-requests.api-spec.ts` "400" |
| AC-010-US1-06 | unpublished, cancelled, foreign | `review-requests.api-spec.ts` "identical 403", "cancelled" |
| AC-010-US1-07 | enrollment ended | `review-requests.api-spec.ts` "withdrawn" |
| AC-010-US1-08 | decision visible; new request after a decision | `review-requests.api-spec.ts` "read"; `review-decisions.api-spec.ts` "accepted"; quickstart B12 |
| AC-010-US1-09 | period shown | `review-requests.api-spec.ts` "read: reviewDeadline"; `ReviewPanel.test.tsx`; quickstart A1 |
| AC-010-US1-10 | correction on day 6: same end of the period | `review-requests.api-spec.ts` "first publication: correction on day 6"; `review-decisions.api-spec.ts` "reviewDeadline unchanged"; quickstart B7, B12 |
| AC-010-US1-11 | correction on day 8: period stays ended | `review-requests.api-spec.ts` "first publication: correction on day 8"; `ReviewPanel.test.tsx` "period ended"; quickstart B13 |
| AC-010-US2-01 | lecturers list requests | `review-decisions.api-spec.ts` "class list" |
| AC-010-US2-02 | accept creates and publishes a version | `review-decisions.api-spec.ts` "accepted"; `result-correction.service.spec.ts`; `review-request.spec.ts` |
| AC-010-US2-03 | reject keeps the result | `review-decisions.api-spec.ts` "rejected"; `review-request.spec.ts` |
| AC-010-US2-04 | note and changed mark required | `review-decisions.api-spec.ts` "400", "no change"; `decide-review.dto.spec.ts` |
| AC-010-US2-05 | mark out of range | `review-decisions.api-spec.ts` "above maximum", "negative" |
| AC-010-US2-06 | who may decide | `review-regrade-roles.api-spec.ts` "decision" |
| AC-010-US2-07 | decision is final | `review-decisions.api-spec.ts` "decided twice", "direct update" |
| AC-010-US2-08 | audit entries without marks | `review-decisions.api-spec.ts` "audit"; `audit-coverage.api-spec.ts` (feature 012) |
| AC-010-US2-09 | both versions readable | `result-correction.service.spec.ts` "version 1 unchanged"; T055 |
| AC-010-US2-10 | cancelled attempt | `review-decisions.api-spec.ts` "attempt cancelled" |
| AC-010-US2-11 | decision after the period has ended | `review-decisions.api-spec.ts` "decided after the period" |
| AC-010-US3-01 | decision recorded | `regrades.api-spec.ts` "decision row" |
| AC-010-US3-02 | every graded attempt gets a version | `regrades.api-spec.ts` "versions"; `regrade.service.spec.ts` |
| AC-010-US3-03 | published at once or not; who is notified | `regrades.api-spec.ts` "published", "notification" |
| AC-010-US3-04 | later attempts use the corrected key | `regrade-later-attempts.api-spec.ts` |
| AC-010-US3-05 | cancelled attempt not regraded | `regrades.api-spec.ts` "cancelled attempt" |
| AC-010-US3-06 | delivered content, corrected key shown | `regrades.api-spec.ts` "attempt view" |
| AC-010-US3-07 | wrong version refused | `regrades.api-spec.ts` "refusals" |
| AC-010-US3-08 | second regrading starts from the first | `regrades.api-spec.ts` "chain"; `marking-basis.spec.ts` |
| AC-010-US3-09 | who may regrade | `review-regrade-roles.api-spec.ts` "regrade" |
| AC-010-US3-10 | audit entry | `regrades.api-spec.ts` "audit"; `audit-coverage.api-spec.ts` (feature 012) |
| AC-010-US3-11 | decision cannot change | `regrades.api-spec.ts` "append-only" |
| AC-010-US3-12 | multiple answers, all or nothing (blocked by SCR-1) | `marking-basis.spec.ts` "multiple answers"; `regrades.api-spec.ts` "multiple answers" (T063) |
| AC-010-US4-01 | extension of a running attempt | `exceptions-extension.api-spec.ts` "running" |
| AC-010-US4-02 | extension waits for the next attempt | `exceptions-extension.api-spec.ts` "no attempt", "next attempt" |
| AC-010-US4-03 | extension opens no sitting | `exceptions-extension.api-spec.ts` "closed window" |
| AC-010-US4-04 | extra attempt raises the limit | `exceptions-extra-attempt.api-spec.ts` "limit" |
| AC-010-US4-05 | make-up window | `exceptions-extra-attempt.api-spec.ts` "window"; `my-assessments.api-spec.ts` "make-up window" (T065); `exceptions.spec.ts` |
| AC-010-US4-06 | closed assessment needs a window | `exceptions-extra-attempt.api-spec.ts` "makeup_window_required"; `exceptions.service.spec.ts` |
| AC-010-US4-07 | replaced attempt and score rule | `exceptions-extra-attempt.api-spec.ts` "replaces" |
| AC-010-US4-08 | answers released | `exceptions-extra-attempt.api-spec.ts` "answers released" |
| AC-010-US4-09 | cancellation; nothing written to the result | `exceptions-cancellation.api-spec.ts` "submitted", "results unchanged", "in progress"; `exceptions.spec.ts` |
| AC-010-US4-10 | cancelled attempt counts as used | `exceptions-cancellation.api-spec.ts` "counts as used" |
| AC-010-US4-11 | cancel twice | `exceptions-cancellation.api-spec.ts` "again" |
| AC-010-US4-12 | missing reason, minutes, score rule | `record-exception.dto.spec.ts`; the three API files "400" |
| AC-010-US4-13 | who may record | `exceptions-roles.api-spec.ts` "POST 403" |
| AC-010-US4-14 | list of exceptions | `exceptions-roles.api-spec.ts` "list"; `exceptions.spec.ts` |
| AC-010-US4-15 | exception cannot change | `exceptions-roles.api-spec.ts` "immutable", "no delete" |
| AC-010-US4-16 | audit entry | the three API files "audit"; `audit-coverage.api-spec.ts` (feature 012) |
| AC-010-US4-17 | student not in the class | `exceptions-extension.api-spec.ts` "student_not_in_class" |

## Notes

- `ExceptionsService` never updates `attempts`; the database applies every effect. A test that expects an effect reads the attempt back.
- `ResultCorrectionService.correct` is the only code that inserts a result version after the first one.
- There is one marking rule, `gradeItem` of feature 008, and this feature does not change it; T031 changes `grading-input.ts` and one line of `grading.service.ts` together with the owner of feature 008 and keeps its tests green.
- T031 is the only task that changes a file of another feature's story besides the pages of feature 009 (T013, T036, T050).
- No task writes `results.status = 'cancelled'` or lets module `attempts` write `results`; "cancelled" is always read from `attempts.status`.

## Changes after the decisions of 14 Nov 2026

- Review period from the first publication (D8, changed from the draft): T005, T008 and T010 are corrected above; T016 gained the cases "decided after the period" and "reviewDeadline unchanged"; AC-010-US1-10, AC-010-US1-11 and AC-010-US2-11 are in the table.
- Result state `cancelled` (E1): T015 no longer has a case with a result of status `cancelled`; T040 checks that a cancellation leaves the result rows unchanged.
- Multiple answers (C3, C20): new tasks T063 and T064 in Phase 5, both blocked by SCR-1.
- Unit tests of the web client (E8): new tasks T059 (story 1), T060 (story 2), T061 (story 3) and T062 (story 4), each placed directly before the client tasks of its story; T013 now writes the panel as `ReviewPanel.tsx` so that it can be tested without the page of feature 009; T058 runs the client unit tests.
- Confirmed without a change of tasks: D7, D9, D10, D11, D12, D13, D14.
- Task numbers T059 to T064 continue the numbering; no earlier number was changed or reused.

## Changes of 23 Nov 2026

Reason: plan.md, open question 10. Without this task the journey of T051 ("S2 can start it") cannot pass, because the list of feature 007 offers no "Start" after the closing time.

- [ ] T065 [US4] Give the make-up attempt its entry point. First add the failing cases "make-up window" to `backend/test/attempts/my-assessments.api-spec.ts` (an assessment that has closed, with an `extra_attempt` exception for student a whose window is open: for a it is listed with `state` `open`, `makeupUntil` = the end of the window and `attemptsLeft` 1; before the window, after it, and for student b it is `closed` with `makeupUntil` null). Then, in `AttemptsService.listMyAssessments` and `getMyAssessment` of feature 007, read the caller's `extra_attempt` exceptions with a window and return those two fields; `MyAssessmentsPage.tsx` offers "Start" by its existing rule and shows "Make-up attempt until …" in the row; add `makeupUntil` to StudentAssessment in `specs/007-exam-taking/contracts/api.md` → verify: the new cases pass; `npm run test:api -- attempts` still passes; T051 passes

Order: after T045 (the exception exists) and before T051. In "Suggested split": the backend developer of story 4, together with the owner of feature 007.
