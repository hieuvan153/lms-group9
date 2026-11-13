---

description: "Task list for feature 005 Question bank"
---

# Tasks: Question bank

**Input**: Design documents from `/specs/005-question-bank/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.md, quickstart.md

**Depends on**: 001 (skeleton, `PrismaService.transaction`, `ruleIdOf`, `rule-messages.ts`, envelope, seed script, factories), 002 (`SessionGuard`, `RolesGuard`, `@Roles`, `@CurrentUser`, `loginAs`, `AppLayout`, lecturer search `GET /api/users?role=LECTURER`), 003 (courses and `GET /api/courses`, classes and enrollments for the conflict check, factories for classes and enrollments). Features 006 and 007 depend on `BankPolicy` (T005) and on the question list of this feature (T028, T029).

**Tests**: required (Constitution VI). In every story the tests are written first and must fail before the implementation.

**Organization**: one phase per user story of spec.md: US1 bank and access (US-3.1), US2 questions and versions (US-3.2), US3 review and approval (US-3.3), US4 retirement.

## Format: `- [ ] T000 [P] [US0] Description with file path → verify: how`

- **[P]**: can run in parallel with its neighbours
- Every task is half a day or less for one person
- API tests sign in with `loginAs` (feature 002), read seed rows, and change only banks, questions, lecturers and classes they create with `backend/test/helpers/factories.ts`

## Suggested split

| Person | Tasks |
|---|---|
| Backend developer | T001–T005, T008, T011–T016, T021–T022, T024–T029, T035, T037–T038, T040–T041, T046 |
| Frontend developer | T006, T017–T020, T030–T034, T039, T042 |
| Tester | T007, T009–T010, T023, T036, T043–T045, T047 |

The tester writes the Playwright journeys from quickstart.md and, in T043, the role and permission matrix of the API tests.

---

## Phase 1: Setup (Shared Infrastructure)

- [ ] T001 Wire `backend/src/assessments/assessments.module.ts`: import `AuthModule` and `PolicyModule`; declare `QuestionBanksController`, `QuestionBanksService`, `QuestionsController`, `QuestionsService` as empty classes in the files named in plan.md → verify: the application starts; the tests of features 001 to 003 still pass
- [ ] T002 [P] Add the eight messages of plan.md "Database rules and API errors" to `backend/src/prisma/rule-messages.ts` → verify: `backend/src/prisma/rule-messages.spec.ts` checks that each listed rule id has a message
- [ ] T003 [P] Add to `backend/test/helpers/factories.ts`: `makeQuestionBank(courseId, createdBy)`, `makeBankGrant(bankId, lecturerId, permission, grantedBy)`, `makeQuestionVersion(bankId, authorId, type, { approvedBy? })` (inserts question, version 1 as `draft`, a valid key for the type, then approves when `approvedBy` is given; names unique per call) → verify: a throwaway test creates one approved version of each type and reads it back; `npm run typecheck`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: what every story of this feature (and features 006, 007) uses

- [ ] T004 Write the failing test `backend/src/policy/bank-policy.service.spec.ts`: `permissionOf` returns `use`, `author`, `manage` for the matching current grant; null for no grant, a revoked grant, a user without the LECTURER role, an unknown bank; `require` passes at and above the minimum and throws `not_allowed` below it; `hasGrantInCourse` true only with a current grant on a bank of that course → verify: `npm test -- bank-policy` fails because the class is missing
- [ ] T005 Implement `BankPolicy` in `backend/src/policy/bank-policy.service.ts` (plan D2: one read of `question_bank_grants` with `revoked_at IS NULL`; order use < author < manage) and provide and export it in `backend/src/policy/policy.module.ts` → verify: T004 passes
- [ ] T006 [P] Create the types of contracts/api.md (QuestionBank, BankGrant, QuestionSummary, Question, QuestionVersion, the answer-key request types) in `frontend/src/features/assessments/api.ts` with no hooks yet; add the menu entry "Question banks" to `frontend/src/app/AppLayout.tsx` (Admin view → `/admin/question-banks`, Lecturer view → `/question-banks`) → verify: `npm run typecheck`; the entry shows in both views and not in the Student view
- [ ] T007 [P] Extend the seed with the rows of data-model.md section 6: `database/seed/seed-data.json`, `backend/scripts/seed.ts` (versions inserted as drafts, key rows next, approval of Q1 to Q3 last), the expectations in `backend/test/prisma/seed.api-spec.ts`, and the names QB1, Q1 to Q5 in `e2e/helpers/seed.ts` → verify: `npm run db:reset && npm run db:seed` exits 0; `npm run test:api -- seed` passes; `SELECT status, count(*) FROM question_versions GROUP BY 1` gives approved 3, draft 2

**Checkpoint**: the module compiles and the permission check exists; stories can start

---

## Phase 3: User Story 1 - Create a question bank and grant access (Priority: P1) MVP

**Goal**: US-3.1, F3.1

**Independent Test**: quickstart.md part A

### Tests for User Story 1

> Write these tests first; they must fail before the implementation.

- [ ] T008 [P] [US1] Write `backend/test/assessments/question-banks.api-spec.ts`: Admin creates a bank (201, course shown); same name in the same course → 409 `uq_question_banks_course_name`; same name in another course → 201; unknown course → 400; archived course → 409 `course_archived`; Admin list with `courseId` filter; `mine=true` as a lecturer lists only banks with a current grant and `myPermission`; `GET /:bankId` as Admin, as a granted lecturer, as a lecturer without grant (403) and for an unknown id (Admin 404, lecturer 403) → verify: fails (404 on the routes)
- [ ] T009 [P] [US1] Write `backend/test/assessments/bank-grants.api-spec.ts`: grant `author` → 201 with `grantedBy`; the lecturer then lists the bank; second grant → 409 `uq_question_bank_grants_active`; grantee without the Lecturer role → 409 `lecturer_role_required`; grantee with an active enrollment in a class of the bank's course → 409 `grant_conflict_of_interest`, and the same person with a `withdrawn` enrollment → 201; revoke → 200, the lecturer's next `GET /:bankId` → 403; revoke again → 409 `question_bank_grants_revoked_once`; grant list shows current then revoked; `audit_logs` has one `question_bank.grant` and one `question_bank.revoke` row with bank, lecturer and permission; lecturer and student calling grant or revoke → 403 → verify: fails
- [ ] T010 [P] [US1] Write `e2e/tests/question-bank-access.spec.ts` from quickstart.md part A steps 1 to 12 (two browser contexts: A1 and L3) → verify: fails

### Backend for User Story 1

- [ ] T011 [P] [US1] Write the DTOs `backend/src/assessments/dto/create-question-bank.dto.ts` (`courseId` UUID, `name` 1–150 trimmed, `description` 0–2,000 optional), `list-question-banks.dto.ts` (`mine` boolean optional, `courseId` UUID optional, extends `PageQueryDto`), `grant-bank-permission.dto.ts` (`lecturerId` UUID, `permission` in `use` | `author` | `manage`) → verify: `npm run typecheck`; the 400 cases of T008 and T009 pass once the routes exist
- [ ] T012 [US1] Implement `QuestionBanksService.create`, `list`, `get` in `backend/src/assessments/question-banks.service.ts` and the mapper to QuestionBank in `backend/src/assessments/question-views.ts` (plan D4; `get` answers 404 to an Admin and `notAllowed()` to others for an unknown bank) → verify: unit test `question-banks.service.spec.ts` for the three operations passes
- [ ] T013 [US1] Add `GET /api/question-banks`, `POST /api/question-banks`, `GET /api/question-banks/:bankId` to `backend/src/assessments/question-banks.controller.ts` (without `mine`: `ADMIN` only; with `mine=true`: `LECTURER`) → verify: T008 passes
- [ ] T014 [US1] Implement `QuestionBanksService.grantAccess` (plan D4 steps 1 to 4, one transaction, audit row `question_bank.grant`) → verify: the grant cases of T009 pass at service level (`question-banks.service.spec.ts`)
- [ ] T015 [US1] Implement `QuestionBanksService.revokeGrant` (conditional `UPDATE … WHERE revoked_at IS NULL`, `statement_timestamp()`, audit row `question_bank.revoke`; 0 rows → 404 or 409 `question_bank_grants_revoked_once`) and `listGrants` → verify: unit tests for revoke, revoke twice and the list order pass
- [ ] T016 [US1] Add `GET /api/question-banks/:bankId/grants`, `POST …/grants`, `POST …/grants/:grantId/revoke` to `question-banks.controller.ts` with `@Roles('ADMIN')` → verify: T009 passes

### Frontend for User Story 1

- [ ] T017 [P] [US1] Add the hooks `useQuestionBanks(filter)`, `useMyQuestionBanks()`, `useQuestionBank(bankId)`, `useCreateQuestionBank()`, `useBankGrants(bankId)`, `useGrantBankPermission()`, `useRevokeBankGrant()`, `useCourses()` (calls `GET /api/courses`) to `frontend/src/features/assessments/api.ts` → verify: `npm run typecheck`
- [ ] T018 [US1] Build `frontend/src/features/assessments/QuestionBanksAdminPage.tsx` and `CreateBankDialog.tsx` (table name, course, created; course filter; "New bank"; the 409 message shown in the dialog) and register `/admin/question-banks` inside `RequireRole` ADMIN in `frontend/src/features/assessments/routes.tsx` → verify: quickstart.md part A steps 1 to 4
- [ ] T019 [US1] Build `frontend/src/features/assessments/BankGrantsDialog.tsx`: current and past grants, "Grant access" (lecturer search through `GET /api/users?role=LECTURER&search=`, permission select with one explaining line per level), "Revoke" behind a confirmation "Lecturer X will lose access to this bank at once." → verify: quickstart.md part A steps 5, 6, 9
- [ ] T020 [US1] Build `frontend/src/features/assessments/MyQuestionBanksPage.tsx` (banks with my permission, empty state text of plan D7) and register `/question-banks` → verify: quickstart.md part A steps 7, 10; T010 passes

**Checkpoint**: an Admin can create banks and control who sees them

---

## Phase 4: User Story 2 - Write questions and versions (Priority: P2)

**Goal**: US-3.2, F3.2

**Independent Test**: quickstart.md part B

### Tests for User Story 2

- [ ] T021 [P] [US2] Write `backend/src/assessments/answer-key.spec.ts`: `validateAnswerKey` for each type: valid key; single choice with 1 option, 11 options, no correct, two correct, empty option text, option text of 5,001 characters; true/false without `correctAnswer`; fill in the blank with no answer, 21 answers, an answer of 501 characters, the same answer twice; key fields of another type present. `toKeyRows`: positions 1..n in order, "True"/"False" rows, answers unchanged → verify: fails (module missing)
- [ ] T022 [P] [US2] Write `backend/test/assessments/questions.api-spec.ts`: author creates one question of each type (201, version 1, `draft`, author); the invalid keys of spec story 2 scenarios 2 and 5 → 400 and no row stored; new version → 201 with `versionNo` 2 and version 1 unchanged; new version of a question whose version 1 is approved → version 2 `draft`, version 1 still `approved` with the same content; the type of a new version equals the type of version 1 and a `questionType` field in the body → 400; lecturer with `use` → 403 on create and on new version; `use` lists only questions with an approved version and `GET /questions/:id` returns only approved versions (403 when none); filters `search`, `type`, `hasApproved`; two parallel new-version requests → one 201 and one 409 `uq_question_versions_no` → verify: fails
- [ ] T023 [P] [US2] Write `e2e/tests/question-authoring.spec.ts` from quickstart.md part B steps 1 to 9 → verify: fails

### Backend for User Story 2

- [ ] T024 [US2] Implement `validateAnswerKey(type, dto)` and `toKeyRows(type, dto)` in `backend/src/assessments/answer-key.ts` (plan D5; limits: 2–10 options, option text 1–5,000 after trimming, 1–20 accepted answers of 1–500 characters, no two equal) → verify: T021 passes
- [ ] T025 [P] [US2] Write `backend/src/assessments/dto/create-question.dto.ts` (`topic` 0–150 optional, `questionType`, `prompt` 1–5,000, `feedback` 0–5,000 optional, key fields optional and typed), `save-question-version.dto.ts` (the same without `topic` and `questionType`), `list-questions.dto.ts` (`search`, `type`, `hasApproved`, page) → verify: `npm run typecheck`
- [ ] T026 [US2] Implement `QuestionsService.create(bankId, dto, actor)` in `backend/src/assessments/questions.service.ts`: `BankPolicy.require(actor, bankId, 'author')`, `validateAnswerKey`, one transaction inserting `questions`, `question_versions` (`version_no` 1) and the key rows → verify: unit test `questions.service.spec.ts` "create" for the three types passes
- [ ] T027 [US2] Implement `QuestionsService.addVersion(questionId, dto, actor)`: resolve the bank, `require(..., 'author')`, type of version 1, `validateAnswerKey`, insert with `version_no = max + 1` and the key rows in one transaction; no existing row is updated → verify: unit tests "new version" and "approved version untouched" pass
- [ ] T028 [US2] Implement `QuestionsService.listForBank` and `get` with the visibility rule of plan D5 (permission `use` → approved versions only) and the mappers to QuestionSummary, Question, QuestionVersion in `backend/src/assessments/question-views.ts` → verify: unit tests for the three permission levels pass
- [ ] T029 [US2] Add `GET /api/question-banks/:bankId/questions`, `POST /api/question-banks/:bankId/questions`, `GET /api/questions/:questionId`, `POST /api/questions/:questionId/versions` to `backend/src/assessments/questions.controller.ts` with `@Roles('LECTURER')` → verify: T022 passes

### Frontend for User Story 2

- [ ] T030 [P] [US2] Add the hooks `useQuestions(bankId, filter)`, `useQuestion(questionId)`, `useCreateQuestion(bankId)`, `useAddQuestionVersion(questionId)` to `frontend/src/features/assessments/api.ts` → verify: `npm run typecheck`
- [ ] T031 [US2] Build `frontend/src/features/assessments/QuestionBankPage.tsx` (table topic, type, newest version with the state label Draft / Approved / Retired, number of versions; filters search, type, "Available for assessments"; "New question" only when `myPermission` is author or manage) and register `/question-banks/:bankId` → verify: quickstart.md part B steps 1 and 9
- [ ] T032 [P] [US2] Build `frontend/src/features/assessments/AnswerKeyFields.tsx`: single choice (option rows with add and remove, one radio "Correct"), true/false (two radios), fill in the blank (answer rows, check boxes "Match case" and "Ignore extra spaces"); client-side messages that mirror `validateAnswerKey` → verify: quickstart.md part B steps 2 and 5 show the messages without a server call
- [ ] T033 [US2] Build `frontend/src/features/assessments/QuestionEditorPage.tsx` for `/question-banks/:bankId/questions/new` (type select) and `/questions/:questionId/edit` (type fixed, fields filled from the newest version); after a save, open the question page; show the 409 `uq_question_versions_no` message with a "Reload" action → verify: quickstart.md part B steps 3, 4, 6
- [ ] T034 [US2] Build `frontend/src/features/assessments/QuestionPage.tsx` for `/questions/:questionId`: every visible version with number, state label, content, answer key, author, reviewer and dates, newest first; "Edit (saves a new version)" with author or manage → verify: quickstart.md part B steps 7 and 8; T023 passes

**Checkpoint**: lecturers can fill a bank with versioned questions of the three types

---

## Phase 5: User Story 3 - Review and approve a question version (Priority: P3)

**Goal**: US-3.3, F3.3

**Independent Test**: quickstart.md part C

### Tests for User Story 3

- [ ] T035 [P] [US3] Write `backend/test/assessments/question-review.api-spec.ts`: manage approves a draft of another author → 200 with `reviewer` and `reviewedAt`; the author with manage → 409 `ck_question_versions_reviewer_not_author` and the version stays `draft`; author-level and use-level lecturers → 403; approve an approved version → 409 `question_versions_status_transition`; approve version 2 while version 1 is approved → both approved; a draft is absent from `?hasApproved=true`; direct database statements against an approved version (update `prompt`, update an option, insert an accepted answer, delete the version) are each refused with `question_versions_immutable`; a draft whose key was emptied by a direct statement is refused at approval with `question_versions_answer_key` → verify: fails
- [ ] T036 [P] [US3] Write `e2e/tests/question-review.spec.ts` from quickstart.md part C steps 1 to 4 and part D step 1 → verify: fails

### Backend for User Story 3

- [ ] T037 [US3] Implement `QuestionsService.approve(versionId, reviewer)`: resolve the bank, `require(..., 'manage')`, author check → 409 `ck_question_versions_reviewer_not_author`, then the conditional update of plan D5 (`status = 'draft'` in the WHERE clause, `reviewed_at = statement_timestamp()`); 0 rows → 409 `question_versions_status_transition` → verify: unit tests "approve", "author refused", "not a draft" pass
- [ ] T038 [US3] Add `POST /api/question-versions/:versionId/approve` to `questions.controller.ts` → verify: the approval cases of T035 pass

### Frontend for User Story 3

- [ ] T039 [US3] Add to `frontend/src/features/assessments/QuestionPage.tsx` and `api.ts`: hook `useApproveQuestionVersion()`; "Approve" on each draft when `myPermission` is manage and the viewer is not the author; for the author the hint "Written by you: another lecturer with the manage permission must approve it."; reviewer and review time on approved versions → verify: quickstart.md part C steps 1 to 4

**Checkpoint**: approved versions exist and can be selected by feature 006

---

## Phase 6: User Story 4 - Retire an approved version (Priority: P4)

**Goal**: `QuestionVersion.retire()` of Class Diagram 2, rule R4

**Independent Test**: quickstart.md part D

### Tests for User Story 4

- [ ] T040 [P] [US4] Add to `backend/test/assessments/question-review.api-spec.ts`: manage retires an approved version → 200 `retired`, absent from `?hasApproved=true` when it was the only approved version; retire a draft → 409 `question_versions_status_transition`; approve a retired version → 409 `question_versions_status_transition`; author-level and use-level lecturers → 403; an `assessment_items` row that references the version (inserted with a factory before the retirement) is unchanged afterwards → verify: fails

### Backend for User Story 4

- [ ] T041 [US4] Implement `QuestionsService.retire(versionId, actor)` (conditional update `WHERE status = 'approved'`) and `POST /api/question-versions/:versionId/retire` in `questions.controller.ts` → verify: T040 passes

### Frontend for User Story 4

- [ ] T042 [US4] Add the hook `useRetireQuestionVersion()` and the action "Retire" on approved versions (manage only) with the confirmation "A retired version can no longer be selected for new assessments. Assessments that already use it are not changed." to `frontend/src/features/assessments/QuestionPage.tsx` → verify: quickstart.md part D; T036 passes

---

## Phase 7: Polish & Cross-Cutting Concerns

- [ ] T043 [P] Write `backend/test/assessments/question-bank-roles.api-spec.ts`: every endpoint of contracts/api.md called by Admin (without Lecturer role), lecturer with manage, author, use, lecturer without grant, student, and without a session; expected status per cell; the answer for a foreign bank equals the answer for a made-up id (status, code and message) → verify: passes; a deliberately removed `BankPolicy.require` call makes it fail
- [ ] T044 [P] Check that no question content reaches the logs or the audit trail: run the API tests with the request log captured and assert in `backend/test/assessments/question-bank-roles.api-spec.ts` that `audit_logs.new_data` / `old_data` of this feature hold only `bank_id`, `lecturer_id`, `permission` → verify: passes
- [ ] T045 Run quickstart.md parts A to E on a fresh seed in Chrome, Edge and Firefox and record the two timings → verify: every expected result is met; findings filed as cards
- [ ] T046 [P] Check coverage of `backend/src/assessments/question-banks.service.ts`, `questions.service.ts`, `answer-key.ts` and `backend/src/policy/bank-policy.service.ts` → verify: `npm test -- --coverage` shows at least 80% of statements for each file
- [ ] T047 [P] Update the documents that name these classes: add `QuestionBanksController`, `QuestionBanksService`, `QuestionsController`, `QuestionsService`, `BankPolicy` to the list for the Sprint 2 design class diagram in `docs/design/class-diagram.md`, and record the answer to FR-011 in spec.md when the Product Owner gives it → verify: reviewed by one other member

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 → stories. T005 (`BankPolicy`) blocks every backend task of stories 2 to 4.
- US1 has no dependency on the other stories. US2 needs a bank and a grant: in its tests they come from the factories of T003, so US2 can be built in parallel with US1. US3 needs draft versions (factory) and can start when T028 exists. US4 needs T037.
- Within a story: tests, then DTOs and service, then controller, then client.

### Parallel opportunities

- After Phase 2, one backend developer takes US1 (T011–T016) while a second takes US2 (T024–T029).
- The frontend developer starts T017 as soon as contracts/api.md is agreed and works one story behind the backend.
- T008, T009, T010, T021, T022, T023 are in different files and can be written at the same time.

## Implementation Strategy

1. Setup and Foundational, then US1: the Admin can create a bank and decide who sees it (demo: quickstart part A).
2. US2: questions of the three types with versions (part B).
3. US3: approval; from here feature 006 can select real questions (part C).
4. US4 only if time allows; it is the first candidate to drop.

## Acceptance scenarios and their tests

| Story | Scenario | Test |
|---|---|---|
| US1 | 1 create bank | `question-banks.api-spec.ts` "create"; `question-bank-access.spec.ts` |
| US1 | 2 same name | `question-banks.api-spec.ts` "uq_question_banks_course_name", "other course" |
| US1 | 3 grant | `bank-grants.api-spec.ts` "grant"; `question-bank-access.spec.ts` |
| US1 | 4 no permission, by address | `question-banks.api-spec.ts` "403"; `question-bank-roles.api-spec.ts`; `question-bank-access.spec.ts` |
| US1 | 5 revoke | `bank-grants.api-spec.ts` "revoke"; `bank-policy.service.spec.ts` "revoked" |
| US1 | 6 second grant | `bank-grants.api-spec.ts` "uq_question_bank_grants_active" |
| US1 | 7 not a lecturer | `bank-grants.api-spec.ts` "lecturer_role_required" |
| US1 | 8 conflict of interest | `bank-grants.api-spec.ts` "grant_conflict_of_interest" |
| US1 | 9 Admin does not read questions | `question-bank-roles.api-spec.ts` "Admin"; `question-bank-access.spec.ts` step 11 |
| US1 | 10 lecturer or student manages grants | `bank-grants.api-spec.ts` "403" |
| US2 | 1 single choice | `questions.api-spec.ts` "single_choice"; `question-authoring.spec.ts` |
| US2 | 2 invalid single-choice key | `answer-key.spec.ts`; `questions.api-spec.ts` "400" |
| US2 | 3 true/false | `questions.api-spec.ts` "true_false"; `answer-key.spec.ts` "toKeyRows" |
| US2 | 4 fill in the blank | `questions.api-spec.ts` "fill_blank" |
| US2 | 5 invalid fill-in key | `answer-key.spec.ts`; `questions.api-spec.ts` "400" |
| US2 | 6 edit a draft | `questions.api-spec.ts` "new version"; `question-authoring.spec.ts` step 7 |
| US2 | 7 edit an approved version | `questions.api-spec.ts` "approved untouched"; `question-review.api-spec.ts` "question_versions_immutable" |
| US2 | 8 use cannot write | `questions.api-spec.ts` "use 403" |
| US2 | 9 use sees approved only | `questions.api-spec.ts` "use visibility"; `question-authoring.spec.ts` step 9 |
| US2 | 10 two saves at once | `questions.api-spec.ts` "uq_question_versions_no" |
| US2 | 11 type fixed | `questions.api-spec.ts` "type of new version" |
| US3 | 1 approve | `question-review.api-spec.ts` "approve"; `question-review.spec.ts` |
| US3 | 2 author cannot approve | `question-review.api-spec.ts` "ck_question_versions_reviewer_not_author"; `question-review.spec.ts` step 3 |
| US3 | 3 author or use level | `question-review.api-spec.ts` "403" |
| US3 | 4 already approved or retired | `question-review.api-spec.ts` "question_versions_status_transition" |
| US3 | 5 draft not offered | `question-review.api-spec.ts` "hasApproved" |
| US3 | 6 two approved versions | `question-review.api-spec.ts` "version 2" |
| US4 | 1 retire | `question-review.api-spec.ts` "retire"; `question-review.spec.ts` part D |
| US4 | 2 retire a draft | `question-review.api-spec.ts` "retire draft" |
| US4 | 3 retired is final | `question-review.api-spec.ts` "approve retired", "question_versions_immutable" |
| US4 | 4 author or use level | `question-review.api-spec.ts` "retire 403" |
| – | FR-010 audit | `bank-grants.api-spec.ts` "audit"; T044 |
| – | FR-027 server-side checks | `question-bank-roles.api-spec.ts` |

## Changes after the decisions of 13 Nov 2026

- [ ] T048 [P] [US1] Add to the grant cases of `backend/test/assessments/question-banks.api-spec.ts`: a lecturer with manage lists, grants and revokes on that bank → 200 / 201; the same lecturer on another bank → 403; a lecturer with author → 403; a manage holder revoking the own grant → 409 `own_grant` → verify: fails before T049
- [ ] T049 [US1] In the grant endpoints of `backend/src/assessments/` accept the Admin role or `BankPolicy.require(user, bankId, 'manage')`, and refuse revoking the own grant → verify: T048 passes
- [ ] T050 [US1] Show the grant dialog in `frontend/src/features/assessments/QuestionBankPage.tsx` to holders of manage → verify: the journey of the quickstart works signed in as a lecturer with manage
