---

description: "Task list for feature 006 Assessment setup and publishing"
---

# Tasks: Assessment setup and publishing

**Input**: Design documents from `/specs/006-assessment-setup/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.md, quickstart.md

**Depends on**: 001 (skeleton, `PrismaService.transaction`, `DbClock`, `ruleIdOf`, `rule-messages.ts`, envelope, seed script, factories, Vitest and React Testing Library in `frontend/`), 002 (`SessionGuard`, `RolesGuard`, `@Roles`, `@CurrentUser`, `ClassPolicy.classRoleOf` / `isResponsibleLecturer`, `loginAs`, `AppLayout`), 003 (classes, teaching assignments, enrollments, the class page frame with `classRoutes`, the Admin class list), 005 (`BankPolicy.require`, approved question versions, the QuestionVersion object, the question list endpoints, the factories `createQuestionBank`, `createBankGrant`, `createQuestionVersion`; the error code `question_archived`). Names and paths of the Sprint 1 code are in `specs/README.md`, "As built after Sprint 1". The journey tasks also depend on the Playwright project, which is not built yet: 001 T004 and T056, 002 T016 (`e2e/helpers/sign-in.ts`), 003 T006 (`e2e/helpers/seed.ts`). Feature 007 depends on published assessments (T028), on `NotificationsService.notify` (T007) and on the state `cancelled` set by T053 and T049 (it cancels the attempts in progress); feature 008 on the frozen items.

**Tests**: required (Constitution VI). In every story the tests are written first and must fail before the implementation. Client unit tests (Vitest, React Testing Library) are files `*.test.tsx` / `*.test.ts` next to the code in `frontend/src/features/assessments/`; they cover client logic only (form rules, computed lists, rendering by role or state), not what a Playwright journey already covers. Run them with `npx vitest run src/features/assessments` in `frontend/`.

**Organization**: one phase per user story of spec.md: US1 draft and items (US-3.4), US2 publish (US-3.6), US3 approval (US-3.7), US4 exam window (US-3.5), US5 replacement (US-3.8), US6 cancellation.

## Format: `- [ ] T000 [P] [US0] Description with file path → verify: how`

- **[P]**: can run in parallel with its neighbours
- Every task is half a day or less for one person
- Start condition (decided 22 Nov 2026, `Questions_Human.md` F10): no code task of this feature starts before SRS version 2 is accepted and gives the use cases of this feature their numbers (plan task 2.3). **Met on 24 Nov 2026**: SRS version 2 is accepted, the use case numbers are in the header of spec.md, and the specification and the plan are approved; the code tasks start. The schema change SCR-1 (plan task 2.5), the screen design (plan task 2.4) and the test cases (plan task 2.6) are not code of the feature and do not wait
- `(Sprint 3, plan task 3.6)` after the story label: the task belongs to a story that moved to Sprint 3 on 22 Nov 2026 (`Questions_Human.md` F2) and was not started in Sprint 2. It is built under task 3.6 of the Sprint 3 plan. What Sprint 2 already built for this story: "Changes of 1 Dec 2026" at the end of this file
- API tests sign in with `loginAs`, read seed rows, and change only departments, classes, banks, versions and assessments they create with `backend/test/helpers/factories.ts`. A user made by `createUser` can sign in only when it is created with a `passwordHash`
- The title of every new test starts with the id of the criterion it proves (`specs/README.md`, "Traceability"), for example `it('AC-006-US1-01 …', …)`. The ids of a test file are the rows of the table "Acceptance scenarios and their tests" at the end of this file that name the file; a test that proves several criteria carries each id. A test file that is renamed or merged is corrected in that table in the same pull request
- With a coding assistant: load the skill `karpathy-guidelines` for code tasks and use `evon:ui-ux` for the screens (`docs/process/working-with-specs.md`, section 3)

## Suggested split

| Person | Tasks |
|---|---|
| Backend developer | T001–T008, T011–T012, T014–T020, T026, T028–T029, T031, T033–T037, T042–T044, T047–T049, T052–T053, T059, T061–T062, T066–T067 |
| Frontend developer | T009, T021–T025, T030, T038–T041, T045, T050–T051, T054, T063–T065, T068–T072 |
| Tester | T010, T013, T027, T032, T046, T055–T058, T060 |

If two people work on the backend, one takes stories 1, 2, 5 and 6 (`assessments.service.ts`) and the other stories 3 and 4 (`assessment-approvals.service.ts`, the exam window).

---

## Phase 1: Setup (Shared Infrastructure)

- [x] T001 Wire `backend/src/assessments/assessments.module.ts`: import `NotificationsModule`; declare `AssessmentsController`, `AssessmentsService`, `AssessmentApprovalsController`, `AssessmentApprovalsService` as empty classes in the files named in plan.md → verify: the application starts; the tests of features 001 to 005 still pass
- [x] T002 [P] Add the messages of plan.md "Database rules and API errors" to `backend/src/prisma/rule-messages.ts` (sixteen rule ids of the table and the six constraint ids of its last row) → verify: `rule-messages.spec.ts` checks that each listed rule id has a message
- [x] T003 [P] Add to `backend/test/helpers/factories.ts`, in the form of the existing factories (`db` first, then one options object; the arguments shown here are the fields of that object): `setDepartmentLeader(departmentId, lecturerId)`, `createAssessment(classId, createdBy, overrides?)` (draft with times and duration by default), `addAssessmentItem(assessmentId, questionVersionId, maxMark)`, `publishAssessment(assessmentId, publishedBy)` (update of `status` and `published_by` only), `createApprovedExam(classId, lecturerId, leaderId)` (midterm draft with one item, request inserted, exam set to `pending_approval`, request approved by the leader, exam set to `approved`) → verify: a throwaway test builds a published quiz and an approved midterm; `npm run typecheck`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: what every story of this feature uses

- [x] T004 Write the failing test `backend/src/policy/assessment-policy.service.spec.ts`: `isLeadLecturerOfClass` true for the leader of the department of the class's course, false for another lecturer, for the leader of another department, for a leader whose Lecturer role was revoked, for an unknown class; `ledDepartmentIds` returns the led departments or an empty list → verify: `npm test -- assessment-policy` fails because the class is missing
- [x] T005 Implement `AssessmentPolicy` in `backend/src/policy/assessment-policy.service.ts` (plan D2) and provide and export it in `backend/src/policy/policy.module.ts` → verify: T004 passes
- [x] T006 Write the failing test `backend/src/notifications/notifications.service.spec.ts`: `notify(tx, event, [a, b, a])` inside a transaction inserts one `notification_events` row with the given `event_type`, `entity_type`, `entity_id`, `payload`, `actor_id` and exactly two `notifications` rows; an empty recipient list writes nothing; a rollback of the transaction leaves no row → verify: fails
- [x] T007 Implement `NotificationsService.notify(tx, event, recipientIds)` in `backend/src/notifications/notifications.service.ts` (plan D11) and provide and export it in `backend/src/notifications/notifications.module.ts` → verify: T006 passes
- [x] T008 Write `backend/src/assessments/assessment-views.ts`: mappers from rows to AssessmentSummary, AssessmentDetail, AssessmentItem (re-using the QuestionVersion mapper of feature 005), ApprovalRequest (with `withdrawn` = request `pending` and assessment not `pending_approval`), ExamWindowRow; a helper that reads `item_count` and `max_total` for a list of assessment ids from `v_assessment_totals` with `$queryRaw` (0 and 0 when the view has no row); decimals to JSON numbers → verify: unit test `assessment-views.spec.ts` maps a seed assessment and checks the totals of AS1 (3 and 5); a pending request of a draft exam maps to `withdrawn: true`, of a pending exam to `false`
- [x] T009 [P] Add the types of contracts/api.md to `frontend/src/features/assessments/api.ts`; add the `NavLink`s "Exam approvals" (block of lecturers and students, Lecturer view only → `/exam-approvals`) and "Exam windows" (Admin block → `/admin/exam-windows`) with their breadcrumb texts to `frontend/src/app/AppLayout.tsx`; export from `frontend/src/features/assessments/routes.tsx` a `classRoutes` array with the entry `{ path: 'assessments', label: 'Assessments', element, visible: myRole is 'responsible' or 'supporting' }` and a placeholder `ClassAssessmentsPage.tsx`, and add that array to the list of class tabs in `frontend/src/app/router.tsx` → verify: `npm run typecheck`; as L1 the class page shows the tab, as S1 and as A1 it does not
- [x] T010 [P] Extend the seed with the rows of data-model.md section 6: `database/seed/seed-data.json`, `backend/scripts/seed.ts` (the interface `SeedData` gets the new sections; the leader of the department `SE` is set, row 23; assessments inserted as drafts, items next, AS1 published last), the expectations in `backend/test/prisma/seed.api-spec.ts`, the names AS1 and AS2 in `e2e/helpers/seed.ts` (when 003 T006 has created that file; else with the first journey task) → verify: `npm run db:reset && npm run db:seed` exits 0; `npm run test:api -- seed` passes; `SELECT title, status FROM assessments` gives "Week 3 quiz" published and "Midterm exam" draft

**Checkpoint**: policy, notification write path and mappers exist; stories can start

---

## Phase 3: User Story 1 - Build a draft assessment from approved questions (Priority: P1) MVP

**Goal**: US-3.4, F3.4

**Independent Test**: quickstart.md part A

### Tests for User Story 1

> Write these tests first; they must fail before the implementation.

- [x] T011 [P] [US1] Write `backend/test/assessments/assessment-drafts.api-spec.ts`: supporting and responsible lecturer create a draft (201, `status` `draft`, defaults `maxAttempts` 1 and `scorePolicy` `highest`); each invalid setting of AC-006-US1-07 → 400; `kind` assessed with `maxAttempts` 2 → 400, for a weekly quiz and for a midterm; `kind` practice with `maxAttempts` 100 → 201; `kind` practice with `scorePolicy` `latest` → 400; `PATCH` of a practice draft with 3 attempts to `kind` assessed alone → 400, together with `maxAttempts` 1 → 200; closed class → 409 `assessments_class_closed`; list for the class shows all states with totals, `?status=draft` only the drafts, and `page` and `limit` are answered with `meta`; `GET` detail; `PATCH` every setting of a draft; `PATCH` of a published, pending, approved and cancelled assessment (built with the factories) → 409 `assessment_not_draft`; lecturer of another class, student, Admin → 403 on create, list, get and patch; the answer for a foreign assessment equals the answer for a made-up id → verify: fails (404 on the routes)
- [x] T012 [P] [US1] Write `backend/test/assessments/assessment-items.api-spec.ts`: add two approved versions (201, positions 1 and 2, totals 2 and the sum); same question again, in the same and in another approved version → 409 `uq_assessment_items_question`; draft version and retired version → 409 `assessment_items_version`; approved version of a bank of another course → 409 `assessment_items_version`; approved version of a question that is archived (`questions.archived_at` set with SQL) → 409 `question_archived`; lecturer of the class without a permission on the bank → 403; unknown version id → 403; `maxMark` 0, negative, three decimals, 10000 → 400; change marks → totals change; remove → 204 and totals change; change or remove with an unknown item id → 404 → verify: fails
- [x] T013 [P] [US1] Write `e2e/tests/assessment-build.spec.ts` from quickstart.md part A steps 1 to 11 (the developer-tools requests of step 8 are left to the API tests) → verify: fails

### Backend for User Story 1

- [x] T014 [P] [US1] Write `backend/src/assessments/dto/create-assessment.dto.ts` and `update-assessment.dto.ts` with the rules of contracts/api.md "Settings in a request" (cross-field: `closeAt` after `openAt`; midterm and final require `kind` assessed; and the function `attemptRuleErrors(kind, maxAttempts, scorePolicy)` of plan D3: `kind` assessed requires `maxAttempts` 1, `kind` practice requires `scorePolicy` `highest`), and `add-assessment-item.dto.ts`, `update-assessment-item.dto.ts` (`maxMark` > 0, ≤ 9999.99, at most two decimals) → verify: `npm run typecheck`; DTO unit test for each cross-field rule passes
- [x] T015 [US1] Implement `AssessmentsService.createDraft`, `listForClass` (with the `status` filter and `PageQueryDto` of the contract) and `get` in `backend/src/assessments/assessments.service.ts` (plan D2, D3: class-lecturer check with `ClassPolicy.classRoleOf`; closed class → 409 `assessments_class_closed`; `get` for the class lecturers only in this task) → verify: unit test `assessments.service.spec.ts` "createDraft", "listForClass", "get" passes
- [x] T016 [US1] Implement `AssessmentsService.updateDraft`: merged-row cross-field checks (including `attemptRuleErrors` on the merged row), then `updateMany` with `status: 'draft'` in the WHERE clause and `updated_at` from `DbClock`; count 0 → 409 `assessment_not_draft` → verify: unit tests "update draft", "kind changed to assessed with 3 attempts stored" and "not a draft" (for each other state) pass
- [x] T017 [US1] Add `POST /api/classes/:classId/assessments`, `GET /api/classes/:classId/assessments`, `GET /api/assessments/:assessmentId`, `PATCH /api/assessments/:assessmentId` to `backend/src/assessments/assessments.controller.ts` with `@Roles('LECTURER')` → verify: T011 passes
- [x] T018 [US1] Implement `AssessmentsService.addItem` (plan D4: load version, question and bank; `BankPolicy.require(actor, bankId, 'use')`; unknown version or no permission → `notAllowed()`; archived question → 409 `question_archived`; insert with `position` = highest + 1) → verify: unit tests "add", "no bank permission", "archived question", "question twice" pass
- [x] T019 [US1] Implement `AssessmentsService.updateItem` and `removeItem` (item of that assessment or 404) → verify: unit tests pass, including `assessment_items_locked` on a published assessment
- [x] T020 [US1] Add `POST /api/assessments/:assessmentId/items`, `PATCH …/items/:itemId`, `DELETE …/items/:itemId` to `assessments.controller.ts` → verify: T012 passes
- [x] T061 [P] [US1] Add the cases "reorder" to `backend/test/assessments/assessment-items.api-spec.ts` (AC-006-US1-13 and AC-006-US1-14): a draft with items A, B, C and `PUT …/items/order` with `[C, A, B]` → 200, `GET` lists C, A, B with positions 1, 2, 3 and the same totals; by the supporting and by the responsible lecturer; after a removal (positions 1 and 3 left) a reorder gives 1 and 2; a list with a missing id, with a foreign item id, and for an assessment without items → 409 `assessment_items_changed` and the order unchanged; an id twice, an empty list → 400; a published, a pending and an approved assessment → 409 `assessment_items_locked`; a draft holding an item whose version was retired with SQL → reorder and change of marks 409 `assessment_items_version`, and after removing that item the reorder succeeds; lecturer of another class, student, Admin → 403; two reorders at the same moment (`Promise.all`, repeated 20 times) → both 200 or one 409, never a 500, and the positions are 1..n without a gap → verify: fails (404 on the route)
- [x] T062 [US1] Write `backend/src/assessments/dto/reorder-assessment-items.dto.ts` (`itemIds`: UUIDs, at least one, no duplicate), implement `AssessmentsService.reorderItems` (plan D4: in one transaction lock the items `ORDER BY id FOR UPDATE`, compare the id sets → 409 `assessment_items_changed`, add the highest position to every position, write 1..n with `unnest … WITH ORDINALITY`) and add `PUT /api/assessments/:assessmentId/items/order` to `assessments.controller.ts` → verify: unit test "reorder" passes; T061 passes

### Frontend for User Story 1

- [x] T063 [P] [US1] Write the client unit tests `frontend/src/features/assessments/AssessmentSettingsForm.test.tsx` (choosing Assessed sets the attempts to 1 and disables the field; choosing Practice enables the attempts and shows the score rule Highest, disabled; a closing time before the opening time shows the message and does not call the save function; the submitted values carry `maxAttempts` 1 for Assessed and `scorePolicy` `highest` for Practice) and `frontend/src/features/assessments/item-order.test.ts` (`moveItem(itemIds, itemId, 'up' | 'down')` returns the new list; the first item up and the last item down return the same list) → verify: `npx vitest run src/features/assessments` fails because the form and `item-order.ts` are missing
- [x] T021 [P] [US1] Add the hooks `useClassAssessments(classId)`, `useAssessment(assessmentId)`, `useCreateAssessment(classId)`, `useUpdateAssessment()`, `useAddAssessmentItem()`, `useUpdateAssessmentItem()`, `useRemoveAssessmentItem()`, `useReorderAssessmentItems()` to `frontend/src/features/assessments/api.ts` → verify: `npm run typecheck`
- [x] T022 [US1] Build `frontend/src/features/assessments/AssessmentSettingsForm.tsx` (fields of contracts/api.md; date-time inputs in the browser's time zone sent with offset; attempts fixed to 1 and disabled when the kind is Assessed; score rule fixed to Highest and disabled when the kind is Practice; switching the kind sets the dependent field; client-side messages that mirror the DTO) and `ClassAssessmentsPage.tsx` (table: title, kind, purpose, state label, opens, closes, questions, total marks; "New assessment" in a dialog, hidden in a closed class) → verify: quickstart.md part A steps 1, 2, 7, 8; the form cases of T063 pass
- [x] T023 [US1] Build `frontend/src/features/assessments/AssessmentEditorPage.tsx` at `/assessments/:assessmentId/edit`: breadcrumb to the class tab, state label, settings panel (editable in a draft), item table with marks (inline change, remove) and the totals line "n questions, m marks" → verify: quickstart.md part A step 6
- [x] T024 [US1] Build `frontend/src/features/assessments/QuestionPickerDialog.tsx`: bank select from `GET /api/question-banks?mine=true`, question list from `GET /api/question-banks/:bankId/questions?hasApproved=true` with search, a marks field per row, "Add"; questions already in the assessment are marked "Added"; the 409 message is shown in the dialog → verify: quickstart.md part A steps 3, 4, 5
- [x] T025 [US1] Register the routes of plan D10 for this story in `frontend/src/features/assessments/routes.tsx`, add them to `frontend/src/app/router.tsx`, and show "Not allowed" for a 403 on the editor → verify: quickstart.md part A steps 9, 10
- [x] T064 [US1] Write `frontend/src/features/assessments/item-order.ts` (`moveItem`) and add to the item table of `AssessmentEditorPage.tsx`, in a draft only, the buttons "Move up" and "Move down" per row (disabled on the first and last row): a click sends the new id list with `useReorderAssessmentItems()`, a 409 shows its message and reloads the items; under the table the line "This is the order for lecturers, reviews and exports. Students see the questions in a shuffled order." → verify: quickstart.md part A steps 11, 12; the `item-order` cases of T063 pass; T013 passes

**Checkpoint**: lecturers can prepare drafts

---

## Phase 4: User Story 2 - Publish an assessment (Priority: P2)

**Goal**: US-3.6, F3.6

**Independent Test**: quickstart.md part B

### Tests for User Story 2

- [x] T026 [P] [US2] Write `backend/test/assessments/assessment-publish.api-spec.ts`: responsible lecturer publishes a complete quiz → 200, `publishedBy`, `publishedAt` within 5 seconds of the database time and independent of any client value; supporting lecturer, lecturer of another class, student, Admin → 403; missing times or duration → 409 `ck_assessments_publish_ready`; no item → 409 `assessments_have_items`; unapproved midterm → 409 `assessments_need_approval`; closed class → 409 `assessments_class_closed`; second publication → 409 `assessments_status_transition` and unchanged `publishedAt`; after publication every change is refused: `PATCH` settings (409 `assessment_not_draft`), add, change, remove item (409 `assessment_items_locked`); one `notification_events` row (`assessment_change`, `payload.change` `published`) and one `notifications` row per student with an active enrollment, none for a suspended student or a lecturer; a version retired after publication is still the item's version with the same content; an add-item request sent in parallel with the publication ends either inside the published set or with 409 → verify: fails
- [x] T027 [P] [US2] Write `e2e/tests/assessment-publish.spec.ts` from quickstart.md part B steps 1 to 4 and 8 → verify: fails

### Backend for User Story 2

- [x] T028 [US2] Implement `AssessmentsService.publish` (plan D5 steps 1, 2, 4, 5 in one `prisma.transaction`; step 3 comes with story 5) → verify: unit tests "publish", "pending exam → assessments_need_approval", "rollback leaves no notification" pass
- [x] T029 [US2] Add `POST /api/assessments/:assessmentId/publish` to `assessments.controller.ts` → verify: T026 passes

### Frontend for User Story 2

- [x] T065 [P] [US2] Write the client unit tests `frontend/src/features/assessments/readiness.test.ts` (`publishReadiness(assessment)` names "Opening and closing time", "Duration", "At least one question" when missing, adds "Exam window" and "Approved by the lead lecturer" only for a midterm or final exam, and is complete for a ready quiz) and `frontend/src/features/assessments/AssessmentEditorPage.test.tsx` (with the data hooks mocked: "Publish" is rendered only when `myClassRole` is `responsible`; it is disabled while the readiness list is incomplete; a published assessment shows the frozen notice and no editable field, no "Add questions", no "Move up") → verify: `npx vitest run src/features/assessments` fails for these cases
- [x] T030 [US2] Add to `AssessmentEditorPage.tsx` and `api.ts`: hook `usePublishAssessment()`; the readiness list of plan D10 computed from the assessment data by `publishReadiness(assessment)` in `frontend/src/features/assessments/readiness.ts`; "Publish" only for the responsible lecturer, disabled while the list is incomplete; the confirmation text of plan D10; the read-only view with the frozen notice after publication → verify: quickstart.md part B steps 1, 3, 4, 8; T065 and T027 pass

**Checkpoint**: a quiz can be published; feature 007 can start on real data

---

## Phase 5: User Story 3 - Lead lecturer approves midterm and final exams (Priority: P3)

**Goal**: US-3.7, F3.8, BR21

**Independent Test**: quickstart.md part C steps 1 to 10 and, for the withdrawal, steps 20 to 24

### Tests for User Story 3

- [x] T031 [P] [US3] Write `backend/test/assessments/assessment-approvals.api-spec.ts`: class lecturer submits a midterm with items and times → 201, assessment `pending_approval`; submit without items → 409 `assessments_have_items`; without times → 409 `ck_assessments_publish_ready`; weekly quiz → 409 `assessment_approvals_exam_only`; second submission while pending → 409; submission of an approved, a published and a cancelled exam (built with the factories) → 409 `assessments_status_transition` each, never `assessment_approvals_state`; two submissions at the same moment (`Promise.all`, repeated 20 times) → one 201 and one 409, never a 500; a lead lecturer who has no teaching assignment in the class and no permission on the bank lists the request and reads the exam with its answer keys (AC-006-US3-14), and gets 403 for an exam of the subject group that was never submitted; the lead lecturer approves → `approved` with `decidedBy` and `decidedAt`; reject without note → 400; reject with note → request `rejected`, assessment `draft`, note visible in the detail for the class lecturers; decide again → 409 `assessment_approvals_final`; lecturer who leads another department, class lecturer, student, Admin → 403 on decision and an empty or refused list; while pending or approved every change of settings or items is refused; return to draft → `draft`, then publish → 409 `assessments_need_approval`, then resubmit and approve → publishable (window set by factory); the history lists all requests newest first; two parallel decisions → one 200 and one 409 → verify: fails
- [x] T032 [P] [US3] Write `e2e/tests/exam-approval.spec.ts` from quickstart.md part C steps 1 to 10 (three contexts: L2, L3, L1) → verify: fails

### Backend for User Story 3

- [x] T033 [US3] Implement `AssessmentApprovalsService.submitForApproval` in `backend/src/assessments/assessment-approvals.service.ts` (plan D6: schedule check; then in one transaction, in this order: lock the assessment row `FOR UPDATE` and read its state and purpose; insert the request, or, when a pending request of an earlier withdrawal exists, check the purpose and use that request again; change the state; write the audit row, with `resubmitted: true` in the second case) → verify: unit tests "submit", "no schedule", "not an exam", "already pending → uq_assessment_approvals_pending" pass
- [x] T034 [US3] Implement `AssessmentApprovalsService.decide` (plan D6: policy check, conditional update of the request with `statement_timestamp()`, state change of the exam, audit) and `backend/src/assessments/dto/decide-approval.dto.ts` (`decision` in `approved` | `rejected`; `note` 0–2,000, required for `rejected`) → verify: unit tests "approve", "reject", "already decided", "not the lead lecturer" pass
- [x] T035 [US3] Implement `AssessmentApprovalsService.returnToDraft` and `listForLead` (with `list-approvals.dto.ts`: `status` default `pending`, page; a `pending` request is listed only while its assessment is `pending_approval`) → verify: unit tests "return to draft", "old approval no longer counts", "list for a lecturer who leads nothing is empty", "withdrawn request not listed" pass
- [x] T036 [US3] Add `POST /api/assessments/:assessmentId/approval-requests`, `POST /api/assessments/:assessmentId/return-to-draft`, `GET /api/assessment-approvals`, `POST /api/assessment-approvals/:approvalId/decision` to `backend/src/assessments/assessment-approvals.controller.ts` with `@Roles('LECTURER')` → verify: the submission and decision cases of T031 pass
- [x] T037 [US3] Extend `AssessmentsService.get` so that the lead lecturer may read a midterm or final exam that has at least one approval request (`AssessmentPolicy.isLeadLecturerOfClass`), with `approvals`, `myClassRole` and `canDecideApproval` (lead lecturer and the assessment is `pending_approval`) filled → verify: T031 passes completely
- [x] T066 [P] [US3] Add the cases "withdraw" to `backend/test/assessments/assessment-approvals.api-spec.ts` (AC-006-US3-10 to AC-006-US3-13): supporting and responsible lecturer withdraw a pending midterm → 200, assessment `draft`, the request still `pending` in the database and `withdrawn: true` in the detail, one audit row `assessment.withdraw_from_approval`; settings and items can be changed again; the lead lecturer's list (`pending` and `all`) no longer contains the request; decision on the withdrawn request → 409 `assessment_approvals_state`; submit again by the other lecturer → 201 with the same request id, `requestedBy` and `requestedAt`, `withdrawn: false`, exactly one `assessment_approvals` row for the exam, the request listed for the lead lecturer again, audit row `assessment.submit_for_approval` with `resubmitted: true`; approve it → `approved` and publishable (window set by factory); withdraw a draft, an approved, a published and a cancelled exam → 409 `assessments_status_transition`; a withdrawn exam whose purpose was changed to weekly quiz: submit → 409 `assessment_approvals_exam_only`, publish → 200; lecturer of another class, lead lecturer without assignment, student, Admin → 403; a withdrawal and a decision at the same moment (`Promise.all`, repeated 20 times) → exactly one 200 and one 409, never a 500, and the final state is consistent → verify: fails (404 on the route)
- [x] T067 [US3] Implement `AssessmentApprovalsService.withdraw` (plan D6: `updateMany` `pending_approval` → `draft`, count 0 → 409 `assessments_status_transition`; audit `assessment.withdraw_from_approval` with old `{ status: 'pending_approval' }` and new `{ status: 'draft', approval_id }`; the request row is not written) and add `POST /api/assessments/:assessmentId/withdraw-from-approval` to `backend/src/assessments/assessment-approvals.controller.ts` → verify: unit tests "withdraw", "withdraw when not pending" pass; T066 passes

### Frontend for User Story 3

- [x] T068 [P] [US3] Write the client unit tests `frontend/src/features/assessments/ApprovalHistoryPanel.test.tsx` (labels "Pending", "Withdrawn" for `withdrawn: true`, "Approved", "Rejected" with its reason), cases in `AssessmentEditorPage.test.tsx` ("Submit for approval" only on a draft midterm or final; "Withdraw from approval" only on a pending exam for a viewer with a class role; "Return to draft" only on an approved exam; none of them for a weekly quiz) and `frontend/src/features/assessments/ExamReviewPage.test.tsx` ("Reject" with an empty reason sends nothing and shows the message; with `canDecideApproval` false no action is rendered, and for a withdrawn request the notice "The lecturer withdrew this exam from approval.") → verify: `npx vitest run src/features/assessments` fails for these cases
- [x] T038 [P] [US3] Add the hooks `useSubmitForApproval()`, `useWithdrawFromApproval()`, `useReturnToDraft()`, `useApprovalRequests(filter)`, `useDecideApproval()` to `frontend/src/features/assessments/api.ts` → verify: `npm run typecheck`
- [x] T039 [US3] Add to `AssessmentEditorPage.tsx`: `ApprovalHistoryPanel.tsx` (requests with submitter, time, decision, decider, reason), "Submit for approval" on a draft midterm or final, "Return to draft" on an approved exam, the state texts "Waiting for the lead lecturer" and "Approved by …" → verify: quickstart.md part C steps 1, 4, 9
- [x] T040 [US3] Build `frontend/src/features/assessments/ExamApprovalsPage.tsx` at `/exam-approvals` (pending requests; filter for decided ones; empty state "No exam is waiting for your approval.") → verify: quickstart.md part C steps 5, 16
- [x] T041 [US3] Build `frontend/src/features/assessments/ExamReviewPage.tsx` at `/exam-approvals/:assessmentId` (it loads `GET /api/assessments/:assessmentId` and decides with the id of the pending request in `approvals`; a reload shows the same page): the exam read-only with settings, window, questions and answer keys; "Approve"; "Reject" with a required reason; the notice "The lecturer withdrew this exam from approval." and no action when the request is withdrawn → verify: quickstart.md part C steps 6 to 8, 10; T032 passes
- [x] T069 [US3] Add to `AssessmentEditorPage.tsx` and `ApprovalHistoryPanel.tsx`: the action "Withdraw from approval" on a pending exam for the lecturers of the class, behind the confirmation of plan D10, and the label "Withdrawn" for a request with `withdrawn: true` → verify: quickstart.md part C steps 20 to 23; T068 passes

**Checkpoint**: a midterm reaches the state "approved"

---

## Phase 6: User Story 4 - Admin records the exam window (Priority: P4)

**Goal**: US-3.5, F3.5

**Independent Test**: quickstart.md part C steps 11 to 15 and 19

### Tests for User Story 4

- [x] T042 [P] [US4] Write `backend/test/assessments/exam-windows.api-spec.ts`: Admin records a window on a draft midterm → 200 with `recordedBy`; lecturer then sets times outside → 409 `ck_assessments_in_window`, inside → 200; window that does not contain existing times → 409 `ck_assessments_in_window`; end not after start → 400; weekly quiz → 409 `exam_window_exam_only`; published and cancelled exam → 409 `exam_window_locked`; window recorded while pending approval → 200; approved midterm without window → publish 409 `ck_assessments_exam_window`, with window → 200; list for a class returns only midterm and final exams that are not cancelled and no item field; lecturer and student → 403 on both endpoints; Admin calling `GET /api/assessments/:id` → 403; unknown assessment → 404 for the Admin → verify: fails

### Backend for User Story 4

- [x] T043 [US4] Implement `AssessmentsService.recordExamWindow` and `listExamWindows` (plan D7) and `backend/src/assessments/dto/record-exam-window.dto.ts` → verify: unit tests "record", "exam only", "locked", "times outside" pass
- [x] T044 [US4] Add `GET /api/classes/:classId/exam-windows` and `PUT /api/assessments/:assessmentId/exam-window` to `assessments.controller.ts` with `@Roles('ADMIN')` → verify: T042 passes

### Frontend for User Story 4

- [x] T070 [P] [US4] Write the client unit tests `frontend/src/features/assessments/RecordWindowDialog.test.tsx` (an end that is not after the start shows the message and sends nothing; a 409 `ck_assessments_in_window` answer shows its message inside the dialog) and `frontend/src/features/assessments/ExamWindowsPage.test.tsx` (the table renders title, purpose, state, times, window and "recorded by" and no question field; a 409 `exam_window_locked` answer shows its message) → verify: `npx vitest run src/features/assessments` fails for these cases
- [x] T045 [US4] Build `frontend/src/features/assessments/ExamWindowsPage.tsx` at `/admin/exam-windows` (class select from the Admin class list `GET /api/classes` of feature 003; table title, purpose, state, opens, closes, window, recorded by) and `RecordWindowDialog.tsx`; show the window read-only in `AssessmentEditorPage.tsx` and in the readiness list → verify: quickstart.md part C steps 11 to 14, 19; T070 passes
- [x] T046 [P] [US4] Extend `e2e/tests/exam-approval.spec.ts` with quickstart.md part C steps 11 to 15 (window refused, window saved, midterm published) → verify: passes after T045

**Checkpoint**: a midterm can be published end to end

---

## Phase 7: User Story 5 - Replace a published assessment (Priority: P5)

**Goal**: US-3.8, F3.7

**Independent Test**: quickstart.md part D steps 1 to 4

### Tests for User Story 5

- [ ] T047 [P] [US5] (Sprint 3, plan task 3.6) Write `backend/test/assessments/assessment-replacement.api-spec.ts` (scenario: `createAssessmentScenario` of `backend/test/assessments/helpers.ts`; the published original from `createAssessment`, `addAssessmentItem` and `publishAssessment` of `backend/test/helpers/factories.ts`): responsible lecturer replaces a published quiz → 201, new draft with `replacesAssessmentId`, same settings and items, original still `published` with `replacedByAssessmentId` set, one audit row `assessment.replace` on the original with `replacement_id`; an attempt row on the original (made with `createAttempt` for the student of the scenario) still references the original after the replacement is published; publishing the replacement → original `cancelled` in the same transaction, exactly two audit rows (`assessment.publish` on the replacement, `assessment.cancel` on the original with the reason "Replaced by a corrected assessment"), and one notification event with `change` `published` and `replacesAssessmentId` = the original, none with `change` `cancelled` (decided 5 Dec 2026, G25); an original that was cancelled directly before its replacement is published → the publication succeeds and writes no second `assessment.cancel` row; second replacement of the same original → 409 `uq_assessments_replaces`; replace a draft, an approved exam, a cancelled assessment → 409 `assessment_not_published` with the message "Only a published assessment can be replaced." (decided 5 Dec 2026, G24); supporting lecturer → 403; an item whose version was retired is not copied and is listed in `skippedItems`; an item whose question was archived since is still copied (F7); a published assessment of a class that was closed since → 409 `assessments_class_closed` (title with AC-006-US1-10; decided 5 Dec 2026, G21); a replacement of a midterm cannot be published before its own approval (409 `assessments_need_approval`). The versions are retired and the question archived with a direct statement, as `assessment-items.api-spec.ts` does, so the file does not wait for the stories 4 and 5 of feature 005 → verify: fails (404 on the replacement route)

### Backend for User Story 5

- [ ] T048 [US5] (Sprint 3, plan task 3.6) Implement `AssessmentsService.replace(assessmentId, actor)` in `backend/src/assessments/assessments.service.ts` (plan D8: `responsibleAccess`; a closed class → `refuseRule('assessments_class_closed')`, read as in `createDraft` (decided 5 Dec 2026, G21); a state other than `published` → `refuse('assessment_not_published')`, after the code and its message "Only a published assessment can be replaced." of plan.md are added to `MESSAGES` (decided 5 Dec 2026, G24); insert the copy; `INSERT … SELECT` of the items with an approved version; `auditAssessment(tx, actor, 'assessment.replace', <original id>, { new_data: { replacement_id } })`; `skippedItems`) → verify: unit tests "replace", "retired version skipped", "second replacement" in `backend/src/assessments/assessments.service.spec.ts` pass
- [ ] T049 [US5] (Sprint 3, plan task 3.6) Add step 3 of plan D5 to `AssessmentsService.publish` (cancel the published original of a replacement; its audit row `assessment.cancel` only when the original row was changed; no notification of its own: the payload of the publication already carries `replacesAssessmentId`, decided 5 Dec 2026, G25) and `POST /api/assessments/:assessmentId/replacement` to `assessments.controller.ts` (`@Roles('LECTURER')`, answer 201); add the route to the list `ENDPOINTS` of `backend/test/assessments/assessment-roles.api-spec.ts` (allowed: responsible 201) → verify: T047 and the role matrix pass; `assessment-publish.api-spec.ts` and `assessment-audit.api-spec.ts` still pass

### Frontend for User Story 5

- [x] T071 [P] [US5] (Sprint 3, plan task 3.6) Add client unit test cases "replace" to `frontend/src/features/assessments/AssessmentEditorPage.test.tsx`: "Replace" is rendered only on a published assessment without a replacement for the responsible lecturer (decided 5 Dec 2026, G23); pressing it shows the confirmation text of plan D10 before any request is sent; the lines "Replaces: …" and "Replaced by: …" appear only when the ids are set; the notice lists the questions of `skippedItems` and is absent when the list is empty → verify: `npx vitest run src/features/assessments` fails for these cases
- [ ] T050 [P] [US5] (Sprint 3, plan task 3.6) Add the hook `useReplaceAssessment()` to `frontend/src/features/assessments/api.ts`: `POST /api/assessments/:assessmentId/replacement`, result `{ assessment, skippedItems }`; on success it invalidates the queries `['assessment', <original id>]` and `['class-assessments']`, because the original now has `replacedByAssessmentId`. The types already have `replacesAssessmentId` and `replacedByAssessmentId`; no hook is added for the titles of the linked assessments, `useAssessment` reads them (decided 5 Dec 2026, G22) → verify: `npm run typecheck`
- [ ] T051 [US5] (Sprint 3, plan task 3.6) Add "Replace" to `frontend/src/features/assessments/AssessmentActions.tsx`, where the other actions of the editor are (`canCancel`, the type `Confirm`): shown on a published assessment for the responsible lecturer, behind the existing `ConfirmActionDialog` with the text "A new draft is created with the same settings and questions. The current assessment stays open until the replacement is published; it is then cancelled, together with the attempts that are in progress on it."; after the answer the replacement opens (`/assessments/<new id>/edit`). When the original already has a replacement (`replacedByAssessmentId` is set), the action is not offered and the line "Replaced by: …" opens the existing replacement (AC-006-US5-03; decided 5 Dec 2026, G23). Add the lines "Replaces: …" and "Replaced by: …" with links to `AssessmentEditorPage.tsx` and to the rows of `ClassAssessmentsPage.tsx`; the API gives only the ids, so the title of the linked assessment is read with `useAssessment(<linked id>)` (plan D10; decided 5 Dec 2026, G22). Add the notice that lists the skipped questions to the page of the replacement; `skippedItems` is answered only once, so it is carried there in the navigation state → verify: quickstart.md part D steps 1 to 3; T071 passes
- [ ] T074 [US5] (Sprint 3, plan task 3.6) Complete `e2e/tests/assessment-replace-cancel.spec.ts`: the file holds steps 1, 5, 6 and 7 of quickstart.md part D (T057). Add to step 1 that L2 has no "Replace"; add steps 2 to 4; change step 7 so that it cancels the published replacement. After step 2 two assessments are named "Week 4 quiz", and `openAssessment` of `e2e/helpers/assessments.ts` finds a row by its title: add a way to open a row by title and state → verify: `npx playwright test assessment-replace-cancel` passes; T057 is then complete

---

## Phase 8: User Story 6 - Cancel an assessment (Priority: P6)

**Goal**: ER7 cancellation; discarding drafts

**Independent Test**: quickstart.md part D steps 5 to 9 (step 10 with feature 007)

### Tests for User Story 6

- [x] T052 [P] [US6] Write `backend/test/assessments/assessment-cancel.api-spec.ts`: responsible lecturer cancels a published assessment with a reason → `cancelled`, notification rows (`payload.change` `cancelled`) for the active students, exactly one `audit_logs` row `assessment.cancel` for the assessment, with the reason; a published assessment that has an `in_progress` attempt row (inserted with SQL) is cancelled all the same (200, never refused); a `submitted` attempt row (inserted and submitted with SQL) is unchanged; no assertion on the `in_progress` row after the cancellation (feature 007 cancels it and tests that); cancel a draft and an approved exam → `cancelled`, no notification; cancel a pending exam → 409 `assessments_status_transition`, and after a withdrawal → `cancelled`; cancel twice → 409; empty reason → 400; supporting lecturer, student, Admin → 403; publish, patch, submit on a cancelled assessment → 409; `DELETE FROM assessments` by direct statement → `assessments_no_delete` → verify: fails

### Backend for User Story 6

- [x] T053 [US6] Implement `AssessmentsService.cancel` (plan D9), `backend/src/assessments/dto/cancel-assessment.dto.ts` (`reason` 1–500 after trimming) and `POST /api/assessments/:assessmentId/cancel` in `assessments.controller.ts` → verify: T052 passes

### Frontend for User Story 6

- [x] T072 [P] [US6] Write the client unit tests `frontend/src/features/assessments/CancelAssessmentDialog.test.tsx` (an empty reason sends nothing and shows the message; for a published assessment the text says that attempts in progress are cancelled and submitted attempts are kept; for a replacement draft the extra warning is shown; for a draft neither text) and cases in `AssessmentEditorPage.test.tsx` ("Cancel" is rendered for the responsible lecturer on a draft, an approved and a published assessment, not on a pending or cancelled one and never for a supporting lecturer) → verify: `npx vitest run src/features/assessments` fails for these cases
- [x] T054 [US6] Build `frontend/src/features/assessments/CancelAssessmentDialog.tsx` (reason required; text for a published assessment: "Students can no longer start this assessment. Attempts in progress are cancelled: students who are taking it now are stopped and get no result. Submitted attempts are kept."; extra warning for a replacement draft: "The original cannot be replaced a second time.") and the action "Cancel" for the responsible lecturer in `AssessmentEditorPage.tsx` → verify: quickstart.md part D steps 5 to 7; T072 passes

---

## Phase 9: Polish & Cross-Cutting Concerns

- [x] T055 [P] Write `backend/test/assessments/assessment-roles.api-spec.ts`: every endpoint of contracts/api.md called by responsible lecturer, supporting lecturer, lecturer of another class, lead lecturer without assignment, student of the class, Admin, and without a session; expected status per cell; no answer to a student or an Admin contains `items`, `options`, `isCorrect` or `acceptedAnswers`; foreign assessment and made-up id answer the same → verify: passes; removing one policy call makes it fail
- [x] T056 [P] Write `backend/test/assessments/assessment-audit.api-spec.ts`: one `audit_logs` row with actor, action and data of plan D12 for publish, submit, withdraw from approval (`assessment.withdraw_from_approval`), submit again (`resubmitted: true`), approve, reject (reason), return to draft, exam window (old and new), replace, cancel (reason); a cancellation writes exactly one row, and the publication of a replacement exactly two (`assessment.publish`, `assessment.cancel` on the original); a reorder writes none; no row contains question text → verify: passes
- [ ] T057 [P] Write `e2e/tests/assessment-replace-cancel.spec.ts` from quickstart.md part D steps 1 to 7 → verify: passes
- [ ] T058 Run quickstart.md parts A to E on a fresh seed in Chrome, Edge and Firefox (part D step 10 only when feature 007 is merged) and record the timing of part E and of one reorder in a draft of 10 questions (SC-009) → verify: every expected result is met; findings filed as cards
- [x] T059 [P] Check coverage of `assessments.service.ts`, `assessment-approvals.service.ts`, `backend/src/policy/assessment-policy.service.ts` and `backend/src/notifications/notifications.service.ts` → verify: `npm test -- --coverage` shows at least 80% of statements for each file
- [ ] T060 [P] Update the documents: the names and deviations of plan D1 in the note under Sequence 4 of `docs/design/sequence-diagram.md` (409 instead of 422; `BankPolicy`, `AssessmentPolicy`, `NotificationsService`; no `checkItem()` / `validateForPublication()`; the operations `reorderItems` and `withdraw`), and the transition `pending_approval` → `draft` by a withdrawal in the state diagram of the assessment (plan open question 9). The three clarifications of spec.md were answered on 14 Nov 2026 and are already applied → verify: reviewed by one other member

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 → stories. T005 and T007 block stories 2 and 3; T008 blocks every endpoint that returns an assessment.
- US1 first. US2 needs US1's draft and items (or the factories in tests). US3 and US4 are independent of each other in the API tests (the window comes from a factory in T031, the approval from `createApprovedExam` in T042); together they give the published midterm. US5 needs US2 (T028). US6 needs US1 for its service. Its test T052 also calls routes of other stories: publish (US2) for the notification case and for "publish on a cancelled assessment", submit (US3) for the pending exam, withdraw (T067) for "after a withdrawal"; T052 passes completely when those exist, which the order US1, US2, US3, US6 gives. That a withdrawn exam can be cancelled is checked there and no longer in T066 (corrected 23 Nov 2026).
- Within a story: tests, then DTOs and service, then controller, then client. The client unit test task of a story (T063, T065, T068, T070, T071, T072) comes before its frontend tasks.
- T062 (reorder) needs T018 to T020; T067 (withdraw) needs T033 and T036; T064 needs T023; T069 needs T039.

### Parallel opportunities

- After T020, one backend developer continues with US2, US5, US6 while a second takes US3 and US4.
- T011, T012, T013, T026, T031, T042, T047, T052 are in different files. T061 extends the file of T012 and T066 the file of T031, so each is written after its base task or by the same person.
- The frontend developer builds T022 to T025 against the contract while the backend of US1 is written.

## Implementation Strategy

1. Setup, Foundational, US1, US2: a lecturer builds, orders and publishes a quiz (the Must stories; demo: quickstart parts A and B). Feature 007 can start as soon as T010 or T028 exists.
2. US3 and US4 together: a midterm from draft to published. Both are Must since 13 Nov 2026. Withdrawal (T066, T067, T069) is the last part of US3.
3. US6 (small) before US5 if time is short: without cancellation a mistaken draft stays in the list for ever.
4. US5 is not part of Sprint 2 (decided 22 Nov 2026, F2); it is built in Sprint 3 under plan task 3.6.

## Acceptance scenarios and their tests

| Acceptance criterion | Scenario | Test |
|---|---|---|
| AC-006-US1-01 | create draft | `assessment-drafts.api-spec.ts` "create"; `assessment-build.spec.ts` |
| AC-006-US1-02 | add items, totals | `assessment-items.api-spec.ts` "add"; `assessment-build.spec.ts` |
| AC-006-US1-03 | same question | `assessment-items.api-spec.ts` "uq_assessment_items_question" |
| AC-006-US1-04 | draft, retired, other course, archived | `assessment-items.api-spec.ts` "assessment_items_version", "question_archived" |
| AC-006-US1-05 | no bank permission | `assessment-items.api-spec.ts` "403" |
| AC-006-US1-06 | change marks, remove | `assessment-items.api-spec.ts` "change", "remove" |
| AC-006-US1-07 | invalid settings | `assessment-drafts.api-spec.ts` "400"; DTO unit test; `AssessmentSettingsForm.test.tsx` "closing time", "midterm of kind Practice" |
| AC-006-US1-08 | exam and assessed: one attempt | `assessment-drafts.api-spec.ts` "assessed attempts"; DTO unit test; `AssessmentSettingsForm.test.tsx` |
| AC-006-US1-09 | not allowed | `assessment-drafts.api-spec.ts` "403"; `assessment-roles.api-spec.ts`; `assessment-build.spec.ts` steps 9, 10 |
| AC-006-US1-10 | closed class | `assessment-drafts.api-spec.ts` "assessments_class_closed"; `assessment-replacement.api-spec.ts` "assessments_class_closed" |
| AC-006-US1-11 | change only in draft | `assessment-drafts.api-spec.ts` "patch", "assessment_not_draft" |
| AC-006-US1-12 | practice: attempts set, highest score | `assessment-drafts.api-spec.ts` "practice attempts", "practice score rule"; `AssessmentSettingsForm.test.tsx` |
| AC-006-US1-13 | reorder | `assessment-items.api-spec.ts` "reorder"; `item-order.test.ts`; `assessment-build.spec.ts`; `AssessmentEditorPage.test.tsx` "Move up" |
| AC-006-US1-14 | reorder refused | `assessment-items.api-spec.ts` "assessment_items_locked", "assessment_items_changed" |
| AC-006-US2-01 | publish | `assessment-publish.api-spec.ts` "publish", "notifications"; `assessment-publish.spec.ts`; `AssessmentEditorPage.test.tsx` "publishes a ready quiz" |
| AC-006-US2-02 | others refused | `assessment-publish.api-spec.ts` "403"; `AssessmentEditorPage.test.tsx` "Publish for the responsible lecturer only" |
| AC-006-US2-03 | incomplete | `assessment-publish.api-spec.ts` "ck_assessments_publish_ready", "assessments_have_items"; `readiness.test.ts`; `AssessmentEditorPage.test.tsx` "disables Publish" |
| AC-006-US2-04 | frozen | `assessment-publish.api-spec.ts` "frozen", "parallel add"; `assessment-items.api-spec.ts` "assessment_items_locked" (reorder); `AssessmentEditorPage.test.tsx` |
| AC-006-US2-05 | unapproved exam | `assessment-publish.api-spec.ts` "assessments_need_approval"; `readiness.test.ts` "midterm or final exam" |
| AC-006-US2-06 | closed class | `assessment-publish.api-spec.ts` "assessments_class_closed"; `AssessmentEditorPage.test.tsx` "refused publication" |
| AC-006-US2-07 | publish twice | `assessment-publish.api-spec.ts` "assessments_status_transition" |
| AC-006-US2-08 | version retired later | `assessment-publish.api-spec.ts` "retired after publication" |
| AC-006-US2-09 | audit | `assessment-audit.api-spec.ts` "publish" |
| AC-006-US3-01 | submit | `assessment-approvals.api-spec.ts` "submit"; `exam-approval.spec.ts`; `ApprovalHistoryPanel.test.tsx` "pending request"; `AssessmentEditorPage.test.tsx` "Submit for approval"; `ExamApprovalsPage.test.tsx` "lists the pending requests" |
| AC-006-US3-02 | approve | `assessment-approvals.api-spec.ts` "approve"; `ApprovalHistoryPanel.test.tsx` "decisions"; `ExamReviewPage.test.tsx` "approves"; `ExamApprovalsPage.test.tsx` "filter" |
| AC-006-US3-03 | reject with reason | `assessment-approvals.api-spec.ts` "reject"; `exam-approval.spec.ts`; `ApprovalHistoryPanel.test.tsx` "rejection with its reason"; `ExamReviewPage.test.tsx` "Reject" |
| AC-006-US3-04 | not the lead lecturer | `assessment-approvals.api-spec.ts` "403"; `assessment-policy.service.spec.ts`; `ExamApprovalsPage.test.tsx` "no exam is waiting"; `ExamReviewPage.test.tsx` "Not allowed" |
| AC-006-US3-05 | locked under approval | `assessment-approvals.api-spec.ts` "locked"; `AssessmentEditorPage.test.tsx` "pending exam read-only" |
| AC-006-US3-06 | return to draft, new approval | `assessment-approvals.api-spec.ts` "return to draft"; `AssessmentEditorPage.test.tsx` "Return to draft" |
| AC-006-US3-07 | quiz not submitted | `assessment-approvals.api-spec.ts` "assessment_approvals_exam_only"; `AssessmentEditorPage.test.tsx` "no approval action on a weekly quiz" |
| AC-006-US3-08 | incomplete exam | `assessment-approvals.api-spec.ts` "assessments_have_items", "ck_assessments_publish_ready" |
| AC-006-US3-09 | decided twice | `assessment-approvals.api-spec.ts` "assessment_approvals_final", "parallel decisions"; `ExamReviewPage.test.tsx` "decided" |
| AC-006-US3-10 | withdraw | `assessment-approvals.api-spec.ts` "withdraw"; `ApprovalHistoryPanel.test.tsx`; `assessment-audit.api-spec.ts`; `AssessmentEditorPage.test.tsx` "withdraws" |
| AC-006-US3-11 | submit again after a withdrawal | `assessment-approvals.api-spec.ts` "submit again" |
| AC-006-US3-12 | withdrawn request not decided | `assessment-approvals.api-spec.ts` "assessment_approvals_state", "withdrawal against decision"; `ExamReviewPage.test.tsx` |
| AC-006-US3-13 | withdraw refused | `assessment-approvals.api-spec.ts` "withdraw wrong state", "403"; `AssessmentEditorPage.test.tsx` |
| AC-006-US3-14 | lead lecturer reads the keys without assignment or bank permission | `assessment-approvals.api-spec.ts` "reads the exam with its answer keys", "never submitted 403" (T031); `ExamReviewPage.test.tsx` "answer keys" |
| AC-006-US4-01 | record window | `exam-windows.api-spec.ts` "record"; `RecordWindowDialog.test.tsx` "records the window", "end that is not after the start" |
| AC-006-US4-02 | times outside | `exam-windows.api-spec.ts` "lecturer times" |
| AC-006-US4-03 | window does not contain times | `exam-windows.api-spec.ts` "ck_assessments_in_window"; `exam-approval.spec.ts`; `RecordWindowDialog.test.tsx` "ck_assessments_in_window" |
| AC-006-US4-04 | publish without window | `exam-windows.api-spec.ts` "ck_assessments_exam_window"; `exam-approval.spec.ts`; `readiness.test.ts` "exam window" |
| AC-006-US4-05 | not an exam | `exam-windows.api-spec.ts` "exam_window_exam_only" |
| AC-006-US4-06 | Admin sees no questions | `exam-windows.api-spec.ts` "list"; `assessment-roles.api-spec.ts`; `ExamWindowsPage.test.tsx` "nothing of the questions" |
| AC-006-US4-07 | lecturer or student | `exam-windows.api-spec.ts` "403" |
| AC-006-US4-08 | published or cancelled | `exam-windows.api-spec.ts` "exam_window_locked"; `ExamWindowsPage.test.tsx` "exam_window_locked" |
| AC-006-US5-01 | replacement draft | `assessment-replacement.api-spec.ts` "replace", "archived question copied"; `assessment-replace-cancel.spec.ts`; `AssessmentEditorPage.test.tsx` "replace" |
| AC-006-US5-02 | publish cancels original | `assessment-replacement.api-spec.ts` "publish replacement", "attempt stays"; attempts in progress: tests of feature 007 |
| AC-006-US5-03 | second replacement | `assessment-replacement.api-spec.ts` "uq_assessments_replaces"; `AssessmentEditorPage.test.tsx` "replace" |
| AC-006-US5-04 | not published | `assessment-replacement.api-spec.ts` "assessment_not_published" |
| AC-006-US5-05 | supporting lecturer | `assessment-replacement.api-spec.ts` "403"; `AssessmentEditorPage.test.tsx` "replace" |
| AC-006-US5-06 | retired version left out | `assessment-replacement.api-spec.ts` "skippedItems"; `AssessmentEditorPage.test.tsx` "replace" |
| AC-006-US5-07 | exam replacement needs approval | `assessment-replacement.api-spec.ts` "midterm" |
| AC-006-US6-01 | cancel published | `assessment-cancel.api-spec.ts` "published"; `assessment-replace-cancel.spec.ts`; `CancelAssessmentDialog.test.tsx` "cancels with the reason"; `AssessmentEditorPage.test.tsx` "Cancel assessment" |
| AC-006-US6-02 | cancel draft, approved | `assessment-cancel.api-spec.ts` "draft", "approved"; `CancelAssessmentDialog.test.tsx` "replacement draft", "neither text"; `AssessmentEditorPage.test.tsx` "Cancel assessment" |
| AC-006-US6-03 | final | `assessment-cancel.api-spec.ts` "after cancel", "no delete"; `AssessmentEditorPage.test.tsx` "no action left", "no Cancel assessment" |
| AC-006-US6-04 | pending approval | `assessment-cancel.api-spec.ts` "pending", "after withdrawal"; `AssessmentEditorPage.test.tsx` "no Cancel assessment" |
| AC-006-US6-05 | reason, roles | `assessment-cancel.api-spec.ts` "400", "403"; `CancelAssessmentDialog.test.tsx`; `AssessmentEditorPage.test.tsx` "supporting lecturer" |
| AC-006-US6-06 | attempts in progress | `assessment-cancel.api-spec.ts` "not refused with an attempt in progress"; `CancelAssessmentDialog.test.tsx`; the cancellation of the attempts: tests of feature 007 |
| – | FR-034, FR-035 access | `assessment-roles.api-spec.ts` |
| – | FR-036 audit | `assessment-audit.api-spec.ts` |
| – | SC-008 attempt and score rules | `assessment-drafts.api-spec.ts` "assessed attempts", "practice score rule" |
| – | SC-009 reorder timing | by hand, T058 |

## Changes after the decisions of 14 Nov 2026

From `Questions_Human.md` C7 to C14 (spec.md "Decisions of 14 Nov 2026", plan.md "Decisions of 14 Nov 2026"). The tasks above already carry the changes; this list says where.

- C7 (attempts): changed T011, T014, T016, T022; new client test T063.
- C9 (cancelling also cancels attempts in progress): changed T051, T052, T054; the cancellation of the attempts is a task of feature 007.
- C12 (withdrawal): changed T008, T033, T035, T037, T038, T041, T056; new T066, T067, T068, T069.
- C14 (reorder): changed T013, T021, T025 (the journey T013 now passes with T064); new T061, T062, T063, T064.
- C8, C10, C11, C13 (confirmed): no task changed; T060 no longer waits for answers.
- Archived questions of feature 005 (C3): changed T012, T018.
- Client unit tests (E8): new T063, T065, T068, T070, T071, T072; changed T030 (the readiness list is the function `publishReadiness`); the verify lines of T022, T030, T045, T051 and T054 name their client test.
- Polish: changed T058 (reorder timing, part D step 10) and T060 (diagrams).
- Numbering: T061 to T072 are new and stand in the phase of their story, so they are not in numeric order; no existing number changed.

## Changes of 22 Nov 2026 (Sprint 1 as built)

Reason and design: plan.md, "Changes of 22 Nov 2026". Corrected in place: T003 (form of the factories), T009 and T025 (`AppLayout.tsx`, `router.tsx`), T010 (seed), T011 and T015 (filter and pagination of the class list), T031 (submission of an exam that is not a draft; the code is answered by step 0 of `submitForApproval`, built in T033), T041 (review page keyed by the exam). The rows of `ExamApprovalsPage` (T040) link to `/exam-approvals/<assessment id>`. New work:

- [ ] T073 [P] Design the screens of plan D10 before T021 (plan task 2.4): the UI/UX designer runs `/evon:ui-ux` with D10 and the user stories of spec.md as the brief, on the design recorded in `DESIGN.md` by 005 T070, for the five screens and their dialogs together, and chooses one of the wireframes with the frontend developer of this feature → verify: `DESIGN.md` lists the screens; no field, label, message or action of D10 was added or dropped (a difference is a change to the spec first)

In "Suggested split": T073 UI/UX designer. No criterion is added or changed.

## Changes after the sprint planning of 22 Nov 2026

`Questions_Human.md`, section F. Scope of this feature in Sprint 2: 73 tasks, of which 6 moved to Sprint 3 (US5: T047 to T051, T071); 67 tasks are started in Sprint 2 once SRS version 2 has the UC numbers.

- F2: the tasks of US5 carry the mark `(Sprint 3)`. The journey T013 and the role matrix leave out the route `replace` until the story is built.
- F6: T031 names the lead lecturer without teaching assignment and bank permission; the criterion AC-006-US3-14 has its row in the table.

## PR #31 corrections (30 Nov 2026)

T023/T030/T063, AC-006-US1-06: the editor blocks publication and submission for approval while item writes or their totals refresh are pending. Unsaved or failed mark edits keep both actions blocked until saved or reverted. `AssessmentEditorPage.test.tsx` covers delayed save/refresh on each transition and recovery from a failed save; all three regressions failed before the fix.

## Changes of 1 Dec 2026 (Sprint 2 as built, for the story carried to Sprint 3)

The tasks of US5 (T047 to T051, T071) were checked against the code of Sprint 2 on `main` and corrected in place. Their mark is now `(Sprint 3, plan task 3.6)`. No criterion changed and no existing task id changed. No task was ticked. Reason and design: plan.md, "Changes of 1 Dec 2026".

Already on `main`, so a task no longer asks for it:

- `replacesAssessmentId` and `replacedByAssessmentId` are returned by `toAssessmentSummary` (`backend/src/assessments/assessment-views.ts`) and are in the client types (T050).
- The notification of a publication already carries `replacesAssessmentId` (`AssessmentsService.publish`).
- The message of `uq_assessments_replaces` is in `backend/src/prisma/rule-messages.ts`.
- The cancel dialog warns for a replacement draft that the original cannot be replaced a second time (`CancelAssessmentDialog.tsx`, T054).
- `e2e/tests/assessment-replace-cancel.spec.ts` exists with steps 1, 5, 6 and 7 of quickstart.md part D.
- The factories for assessments and attempts exist (`createAssessment`, `addAssessmentItem`, `publishAssessment`, `createAttempt`), so T047 makes no assessment and no attempt with SQL.

Not on `main`: `AssessmentsService.replace`, the route `replacement`, step 3 of `publish`, the code `assessment_not_published`, the hook, the action "Replace", the lines "Replaces: …" and "Replaced by: …", the notice of skipped questions, `assessment-replacement.api-spec.ts`, and steps 2 to 4 of the journey.

Corrected:

- T051 named `AssessmentEditorPage.tsx` and `ClassAssessmentsPage.tsx` for the action "Replace". The actions of the editor are in `AssessmentActions.tsx`, and the class list has no action besides "Open" (plan D10), so "Replace" goes to `AssessmentActions.tsx` only. The list gets the two lines.
- T047 takes over the cases of the replacement that T056 names (the row `assessment.replace`; two rows for the publication of a replacement). `assessment-audit.api-spec.ts` does not have them, because the route did not exist when the file was written.
- T047 and T048 name the refusal in a closed class (FR-009; plan D8).
- New task T074 (journey steps 2 to 4), placed after T051. T057 stays open until T074 is done. In "Suggested split": T074 tester.
- The table "Acceptance scenarios and their tests" names the client test of T071 in the rows of story 5, and the new closed-class case in the row AC-006-US1-10.

Quickstart: part C step 11 was corrected (finding 3 of `docs/testing/test-report-sprint-2.md`); see quickstart.md.

Other open tasks of this file (T057, T058, T060, T073) are not changed here.

## Changes of 5 Dec 2026 (answers to section G of `Questions_Human.md`)

Reason: plan.md, "Decisions of 5 Dec 2026". G21 to G25 keep what the revision of 1 Dec 2026 wrote; the tasks of story 5 only name the decision where they rely on it: T047 (G21, G24, G25), T048 (G21, G24), T049 (G25), T050 (G22), T051 (G22, G23), T071 (G23). No criterion and no task id changed, no task was added, ticked or re-estimated.
