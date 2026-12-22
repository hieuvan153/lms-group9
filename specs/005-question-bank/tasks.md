---

description: "Task list for feature 005 Question bank"
---

# Tasks: Question bank

**Input**: Design documents from `/specs/005-question-bank/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.md, quickstart.md

**Depends on**: 001 (skeleton, `PrismaService.transaction`, `ruleIdOf`, `rule-messages.ts`, envelope, seed script, factories; Vitest, React Testing Library and `renderWithProviders` for the client unit tests), 002 (`SessionGuard`, `RolesGuard`, `@Roles`, `@CurrentUser`, `UsersService.getActiveRoles`, `loginAs`, `AppLayout`), 003 (courses and `GET /api/courses`, classes and enrollments for the conflict check, the factories `createCourse`, `createClass`, `createEnrollment`). Names and paths of the Sprint 1 code are in `specs/README.md`, "As built after Sprint 1". The journey tasks (T010, T023, T036, T056, T064) also depend on the Playwright project, which is not built yet: 001 T004 and T056, 002 T016 (`e2e/helpers/sign-in.ts`), 003 T006 (`e2e/helpers/seed.ts`). Features 006 and 007 depend on `BankPolicy` (T005) and on the question list of this feature (T028, T029). T061 to T067 (the question type multiple answers) also depend on the schema change SCR-1 of plan.md, which the database owner makes; no other task waits for it.

**Tests**: required (Constitution VI). In every story the tests are written first and must fail before the implementation.

**Organization**: one phase per user story of spec.md: US1 bank and access (US-3.1), US2 questions and versions (US-3.2), US3 review and approval (US-3.3), US4 retirement. The tasks added after the answers of 13 and 14 Nov 2026 continue the numbering: the client unit tests (T051 to T054) stand in the phase of their story; US5 (archive a question, T055 to T060) and the question type multiple answers (T061 to T067, blocked by SCR-1) are in the two sections at the end.

## Format: `- [ ] T000 [P] [US0] Description with file path → verify: how`

- **[P]**: can run in parallel with its neighbours
- Every task is half a day or less for one person
- Start condition (decided 22 Nov 2026, `Questions_Human.md` F10): no code task of this feature starts before SRS version 2 is accepted and gives the use cases of this feature their numbers (plan task 2.3). **Met on 24 Nov 2026**: SRS version 2 is accepted, the use case numbers are in the header of spec.md, and the specification and the plan are approved; the code tasks start. The schema change SCR-1 (plan task 2.5), the screen design (plan task 2.4) and the test cases (plan task 2.6) are not code of the feature and do not wait
- `(Sprint 3, plan task 3.8)` after the story label: the task belongs to a story that moved to Sprint 3 on 22 Nov 2026 (`Questions_Human.md` F2) and was not started in Sprint 2. It is built under task 3.8 of the Sprint 3 plan. What Sprint 2 already built for these stories: "Changes of 1 Dec 2026" at the end of this file
- API tests sign in with `loginAs` (feature 002), read seed rows, and change only banks, questions, lecturers and classes they create with `backend/test/helpers/factories.ts`. A user made by `createUser` can sign in only when it is created with a `passwordHash` (as in `backend/test/classes/classes.api-spec.ts`)
- The title of every new test starts with the id of the criterion it proves (`specs/README.md`, "Traceability"), for example `it('AC-005-US1-01 …', …)`. The ids of a test file are the rows of the table "Acceptance scenarios and their tests" at the end of this file that name the file; a test that proves several criteria carries each id. A test file that is renamed or merged is corrected in that table in the same pull request
- With a coding assistant: load the skill `karpathy-guidelines` for code tasks and use `evon:ui-ux` for the screens (`docs/process/working-with-specs.md`, section 3)
- Client unit tests (`*.test.tsx`) render with `renderWithProviders` of `frontend/src/test/render.tsx` and replace `shared/api/http` with `vi.mock` (feature 001); they are run with `npx vitest run <file>` in `frontend/`
- The mark `(blocked by SCR-1)` after a story label was removed on 1 Dec 2026: the schema change SCR-1 (plan.md, "Schema change request") was merged into `database/` on 28 Nov 2026 (pull request #27), and the tasks T061 to T067 that carried the mark are done

## Suggested split

| Person | Tasks |
|---|---|
| Backend developer | T001–T005, T008, T011–T016, T021–T022, T024–T029, T035, T037–T038, T040–T041, T046, T048–T049, T057–T058; after SCR-1: T061–T063, T065 |
| Frontend developer | T006, T017–T020, T030–T034, T039, T042, T050–T054, T059–T060; after SCR-1: T066–T067 |
| Tester | T007, T009–T010, T023, T036, T043–T045, T047, T055–T056; after SCR-1: T064 |

The tester writes the Playwright journeys from quickstart.md and, in T043, the role and permission matrix of the API tests.

Sprint 3 backend: `QuestionsService` and the API now support both state changes and the archive filter. The role matrix covers both endpoints. `backend/test/assessments/question-review.api-spec.ts` covers the audit records, repeated writes, and refusal to add or approve a version of an archived question.

---

## Phase 1: Setup (Shared Infrastructure)

- [x] T001 Wire `backend/src/assessments/assessments.module.ts`: import `AuthModule` and `PolicyModule`; declare `QuestionBanksController`, `QuestionBanksService`, `QuestionsController`, `QuestionsService` as empty classes in the files named in plan.md → verify: the application starts; the tests of features 001 to 003 still pass
- [x] T002 [P] Add the eight messages of plan.md "Database rules and API errors" to `backend/src/prisma/rule-messages.ts` → verify: `backend/src/prisma/rule-messages.spec.ts` checks that each listed rule id has a message
- [x] T003 [P] Add to `backend/test/helpers/factories.ts`, in the form of the existing factories (`db` first, then one options object): `createQuestionBank(db, { courseId, createdBy })`, `createBankGrant(db, { bankId, lecturerId, permission, grantedBy })`, `createQuestionVersion(db, { bankId, authorId, type, approvedBy? })` (inserts question, version 1 as `draft`, a valid key for the type, then approves when `approvedBy` is given; names unique per call) → verify: a throwaway test creates one approved version of each type and reads it back; `npm run typecheck`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: what every story of this feature (and features 006, 007) uses

- [x] T004 Write the failing test `backend/src/policy/bank-policy.service.spec.ts`: `permissionOf` returns `use`, `author`, `manage` for the matching current grant; null for no grant, a revoked grant, a user without the LECTURER role, an unknown bank; `require` passes at and above the minimum and throws `not_allowed` below it; `hasGrantInCourse` true only with a current grant on a bank of that course → verify: `npm test -- bank-policy` fails because the class is missing
- [x] T005 Implement `BankPolicy` in `backend/src/policy/bank-policy.service.ts` (plan D2: one read of `question_bank_grants` with `revoked_at IS NULL`; order use < author < manage) and provide and export it in `backend/src/policy/policy.module.ts` → verify: T004 passes
- [x] T006 [P] Create the types of contracts/api.md (QuestionBank, BankGrant, QuestionSummary, Question, QuestionVersion, the answer-key request types) in `frontend/src/features/assessments/api.ts` with no hooks yet; add a `NavLink` "Question banks" to `frontend/src/app/AppLayout.tsx` in the Admin block (→ `/admin/question-banks`) and one in the block of lecturers and students, shown in the Lecturer view only (→ `/question-banks`), with the breadcrumb texts of the two paths → verify: `npm run typecheck`; the entry shows in both views and not in the Student view
- [x] T007 [P] Extend the seed with the rows of data-model.md section 6: `database/seed/seed-data.json`, `backend/scripts/seed.ts` (the interface `SeedData` gets the new sections; versions inserted as drafts, key rows next, approval of Q1 to Q3 last), the expectations in `backend/test/prisma/seed.api-spec.ts`, and the names QB1, Q1 to Q5 in `e2e/helpers/seed.ts` (when 003 T006 has created that file; else with the first journey task) → verify: `npm run db:reset && npm run db:seed` exits 0; `npm run test:api -- seed` passes; `SELECT status, count(*) FROM question_versions GROUP BY 1` gives approved 3, draft 2

**Checkpoint**: the module compiles and the permission check exists; stories can start

---

## Phase 3: User Story 1 - Create a question bank and grant access (Priority: P1) MVP

**Goal**: US-3.1, F3.1

**Independent Test**: quickstart.md part A

### Tests for User Story 1

> Write these tests first; they must fail before the implementation.

- [x] T008 [P] [US1] Write `backend/test/assessments/question-banks.api-spec.ts`: Admin creates a bank (201, course shown); same name in the same course → 409 `uq_question_banks_course_name`; same name in another course → 201; unknown course → 400; archived course → 409 `course_archived`; Admin list with `courseId` filter; `mine=true` as a lecturer lists only banks with a current grant and `myPermission`; `GET /:bankId` as Admin, as a granted lecturer, as a lecturer without grant (403) and for an unknown id (Admin 404, lecturer 403) → verify: fails (404 on the routes)
- [x] T009 [P] [US1] Write `backend/test/assessments/bank-grants.api-spec.ts`: grant `author` → 201 with `grantedBy`; the lecturer then lists the bank; second grant → 409 `uq_question_bank_grants_active`; grantee without the Lecturer role → 409 `lecturer_role_required`; grantee with an active enrollment in a class of the bank's course → 409 `grant_conflict_of_interest`, and the same person with a `withdrawn` enrollment → 201; revoke → 200, the lecturer's next `GET /:bankId` → 403; revoke again → 409 `question_bank_grants_revoked_once`; grant list shows current then revoked; `audit_logs` has one `question_bank.grant` and one `question_bank.revoke` row with bank, lecturer and permission; a student, a lecturer without a grant and a lecturer with author on the bank calling grant or revoke → 403 (a lecturer with manage is allowed, T048) → verify: fails
- [x] T010 [P] [US1] Write `e2e/tests/question-bank-access.spec.ts` from quickstart.md part A steps 1 to 12 (two browser contexts: A1 and L3). Steps 8, 10 and 11 open the question list of a bank, which is the page of T031 (story 2). As the first journey of Sprint 2 this task also adds `reloadSeed()` to `e2e/helpers/seed.ts`, if it is not there yet, and calls it before the first step (`specs/README.md`, "Data of the journeys") → verify: fails

### Backend for User Story 1

- [x] T011 [P] [US1] Write the DTOs `backend/src/assessments/dto/create-question-bank.dto.ts` (`courseId` UUID, `name` 1–150 trimmed, `description` 0–2,000 optional), `list-question-banks.dto.ts` (`mine` boolean optional, `courseId` UUID optional, extends `PageQueryDto`), `grant-bank-permission.dto.ts` (`lecturerId` UUID, `permission` in `use` | `author` | `manage`) → verify: `npm run typecheck`; the 400 cases of T008 and T009 pass once the routes exist
- [x] T012 [US1] Implement `QuestionBanksService.create`, `list`, `get` in `backend/src/assessments/question-banks.service.ts` and the mapper to QuestionBank in `backend/src/assessments/question-views.ts` (plan D4; `get` answers 404 to an Admin and `notAllowed()` to others for an unknown bank) → verify: unit test `question-banks.service.spec.ts` for the three operations passes
- [x] T013 [US1] Add `GET /api/question-banks`, `POST /api/question-banks`, `GET /api/question-banks/:bankId` to `backend/src/assessments/question-banks.controller.ts` (without `mine`: `ADMIN` only; with `mine=true`: `LECTURER`) → verify: T008 passes
- [x] T014 [US1] Implement `QuestionBanksService.grantAccess` (plan D4 steps 1 to 4, one transaction, audit row `question_bank.grant`) → verify: the grant cases of T009 pass at service level (`question-banks.service.spec.ts`)
- [x] T015 [US1] Implement `QuestionBanksService.revokeGrant` (conditional `UPDATE … WHERE revoked_at IS NULL`, `statement_timestamp()`, audit row `question_bank.revoke`; 0 rows → 404 or 409 `question_bank_grants_revoked_once`) and `listGrants` → verify: unit tests for revoke, revoke twice and the list order pass
- [x] T016 [US1] Add `GET /api/question-banks/:bankId/grants`, `POST …/grants`, `POST …/grants/:grantId/revoke` to `question-banks.controller.ts` with `@Roles('ADMIN')` (T049 then also lets in a lecturer with manage on the bank, decided 13 Nov 2026) → verify: T009 passes

### Frontend for User Story 1

- [x] T051 [P] [US1] Write the client unit tests `frontend/src/features/assessments/BankGrantsDialog.test.tsx` (current grants are listed before past ones; "Revoke" is shown only on a current grant; the permission select offers use, author and manage with one explaining line each; the message of a 409 answer to "Grant access" is shown inside the dialog) and `MyQuestionBanksPage.test.tsx` (each bank shows my permission; with no bank the empty-state text of plan D7) → verify: `npx vitest run src/features/assessments/BankGrantsDialog.test.tsx src/features/assessments/MyQuestionBanksPage.test.tsx` fails (components missing); passes after T019 and T020
- [x] T017 [P] [US1] Add the hooks `useQuestionBanks(filter)`, `useMyQuestionBanks()`, `useQuestionBank(bankId)`, `useCreateQuestionBank()`, `useBankGrants(bankId)`, `useGrantBankPermission()`, `useRevokeBankGrant()`, `useGrantCandidates(bankId, search)` (calls `GET /api/question-banks/:bankId/grant-candidates`, enabled from 2 characters), `useCourses()` (calls `GET /api/courses`; written here, not imported from `features/classes`) to `frontend/src/features/assessments/api.ts` → verify: `npm run typecheck`
- [x] T018 [US1] Build `frontend/src/features/assessments/QuestionBanksAdminPage.tsx` and `CreateBankDialog.tsx` (table name, course, created; course filter; "New bank"; the 409 message shown in the dialog) create `frontend/src/features/assessments/routes.tsx` with `/admin/question-banks` inside `<RequireRole role="ADMIN">`, and add its routes to `frontend/src/app/router.tsx`; the screens follow the design chosen in T070 → verify: quickstart.md part A steps 1 to 4
- [x] T019 [US1] Build `frontend/src/features/assessments/BankGrantsDialog.tsx`: current and past grants, "Grant access" (lecturer search through `useGrantCandidates` of T017, permission select with one explaining line per level), "Revoke" behind a confirmation "Lecturer X will lose access to this bank at once." → verify: quickstart.md part A steps 5, 6, 9
- [x] T020 [US1] Build `frontend/src/features/assessments/MyQuestionBanksPage.tsx` (banks with my permission, empty state text of plan D7) and register `/question-banks` → verify: quickstart.md part A step 7 and the empty list of step 10; T010 passes up to step 7, and completely once T031 exists

**Checkpoint**: an Admin can create banks and control who sees them

---

## Phase 4: User Story 2 - Write questions and versions (Priority: P2)

**Goal**: US-3.2, F3.2

**Independent Test**: quickstart.md part B

### Tests for User Story 2

- [x] T021 [P] [US2] Write `backend/src/assessments/answer-key.spec.ts`: `validateAnswerKey` for each type: valid key; single choice with 1 option, 11 options, no correct, two correct, empty option text, option text of 5,001 characters; true/false without `correctAnswer`; fill in the blank with no answer, 21 answers, an answer of 501 characters, an answer of spaces only, the same answer twice; key fields of another type present. `toKeyRows`: positions 1..n in order, "True"/"False" rows, answers unchanged → verify: fails (module missing)
- [x] T022 [P] [US2] Write `backend/test/assessments/questions.api-spec.ts`: author creates one question of each type (201, version 1, `draft`, author); the invalid keys of AC-005-US2-02 and AC-005-US2-05 → 400 and no row stored; new version → 201 with `versionNo` 2 and version 1 unchanged; new version of a question whose version 1 is approved → version 2 `draft`, version 1 still `approved` with the same content; the type of a new version equals the type of version 1 and a `questionType` field in the body → 400; lecturer with `use` → 403 on create and on new version; `use` lists only questions with an approved version and `GET /questions/:id` returns only approved versions (403 when none); filters `search`, `type`, `hasApproved`; two parallel new-version requests → one 201 and one 409 `uq_question_versions_no` → verify: fails
- [x] T023 [P] [US2] Write `e2e/tests/question-authoring.spec.ts` from quickstart.md part B steps 1 to 9 → verify: fails

### Backend for User Story 2

- [x] T024 [US2] Implement `validateAnswerKey(type, dto)` and `toKeyRows(type, dto)` in `backend/src/assessments/answer-key.ts` (plan D5; limits: 2–10 options, option text 1–5,000 after trimming, 1–20 accepted answers of 1–500 characters and not only white space, no two equal) → verify: T021 passes
- [x] T025 [P] [US2] Write `backend/src/assessments/dto/create-question.dto.ts` (`topic` 0–150 optional, `questionType`, `prompt` 1–5,000, `feedback` 0–5,000 optional, key fields optional and typed), `save-question-version.dto.ts` (the same without `topic` and `questionType`), `list-questions.dto.ts` (`search`, `type`, `hasApproved`, page) → verify: `npm run typecheck`
- [x] T026 [US2] Implement `QuestionsService.create(bankId, dto, actor)` in `backend/src/assessments/questions.service.ts`: `BankPolicy.require(actor, bankId, 'author')`, `validateAnswerKey`, one transaction inserting `questions`, `question_versions` (`version_no` 1) and the key rows → verify: unit test `questions.service.spec.ts` "create" for the three types passes
- [x] T027 [US2] Implement `QuestionsService.addVersion(questionId, dto, actor)`: resolve the bank, `require(..., 'author')`, type of version 1, `validateAnswerKey`, insert with `version_no = max + 1` and the key rows in one transaction; no existing row is updated → verify: unit tests "new version" and "approved version untouched" pass
- [x] T028 [US2] Implement `QuestionsService.listForBank` and `get` with the visibility rule of plan D5 (permission `use` → approved versions only) and the mappers to QuestionSummary, Question, QuestionVersion in `backend/src/assessments/question-views.ts` → verify: unit tests for the three permission levels pass
- [x] T029 [US2] Add `GET /api/question-banks/:bankId/questions`, `POST /api/question-banks/:bankId/questions`, `GET /api/questions/:questionId`, `POST /api/questions/:questionId/versions` to `backend/src/assessments/questions.controller.ts` with `@Roles('LECTURER')` → verify: T022 passes

### Frontend for User Story 2

- [x] T052 [P] [US2] Write the client unit tests `frontend/src/features/assessments/AnswerKeyFields.test.tsx` (single choice: fewer than two options, no correct option, an empty option text each show their message and no request is sent; fill in the blank: no accepted answer, the same answer twice; true/false: one of the two radios must be chosen; a valid key of each of the three types shows no message) and `QuestionBankPage.test.tsx` ("New question" is shown with `myPermission` author or manage and absent with use; the state label of the newest version) → verify: `npx vitest run src/features/assessments/AnswerKeyFields.test.tsx src/features/assessments/QuestionBankPage.test.tsx` fails (components missing); passes after T031 and T032
- [x] T030 [P] [US2] Add the hooks `useQuestions(bankId, filter)`, `useQuestion(questionId)`, `useCreateQuestion(bankId)`, `useAddQuestionVersion(questionId)` to `frontend/src/features/assessments/api.ts` → verify: `npm run typecheck`
- [x] T031 [US2] Build `frontend/src/features/assessments/QuestionBankPage.tsx` (table topic, type, newest version with the state label Draft / Approved / Retired, number of versions; filters search, type, "Available for assessments"; "New question" only when `myPermission` is author or manage) and register `/question-banks/:bankId` → verify: quickstart.md part B steps 1 and 9
- [x] T032 [P] [US2] Build `frontend/src/features/assessments/AnswerKeyFields.tsx`: single choice (option rows with add and remove, one radio "Correct"), true/false (two radios), fill in the blank (answer rows, check boxes "Match case" and "Ignore extra spaces"); client-side messages that mirror `validateAnswerKey` → verify: quickstart.md part B steps 2 and 5 show the messages without a server call
- [x] T033 [US2] Build `frontend/src/features/assessments/QuestionEditorPage.tsx` for `/question-banks/:bankId/questions/new` (type select) and `/questions/:questionId/edit` (type fixed, fields filled from the newest version); after a save, open the question page; show the 409 `uq_question_versions_no` message with a "Reload" action → verify: quickstart.md part B steps 3, 4, 6
- [x] T034 [US2] Build `frontend/src/features/assessments/QuestionPage.tsx` for `/questions/:questionId`: every visible version with number, state label, content, answer key, author, reviewer and dates, newest first; "Edit (saves a new version)" with author or manage → verify: quickstart.md part B steps 7 and 8; T023 passes

**Checkpoint**: lecturers can fill a bank with versioned questions of the three types

---

## Phase 5: User Story 3 - Review and approve a question version (Priority: P3)

**Goal**: US-3.3, F3.3

**Independent Test**: quickstart.md part C

### Tests for User Story 3

- [x] T035 [P] [US3] Write `backend/test/assessments/question-review.api-spec.ts`: manage approves a draft of another author → 200 with `reviewer` and `reviewedAt`; the author with manage → 409 `ck_question_versions_reviewer_not_author` and the version stays `draft`; author-level and use-level lecturers → 403; approve an approved version → 409 `question_versions_status_transition`; approve version 2 while version 1 is approved → both approved; a draft is absent from `?hasApproved=true`; direct database statements against an approved version (update `prompt`, update an option, insert an accepted answer, delete the version) are each refused with `question_versions_immutable`; a draft whose key was emptied by a direct statement is refused at approval with `question_versions_answer_key` → verify: fails
- [x] T036 [P] [US3] Write `e2e/tests/question-review.spec.ts` from quickstart.md part C steps 1 to 4 and part D step 1 → verify: fails

### Backend for User Story 3

- [x] T037 [US3] Implement `QuestionsService.approve(versionId, reviewer)`: resolve the bank, `require(..., 'manage')`, author check → 409 `ck_question_versions_reviewer_not_author`, then the conditional update of plan D5 (`status = 'draft'` in the WHERE clause, `reviewed_at = statement_timestamp()`); 0 rows → 409 `question_versions_status_transition` → verify: unit tests "approve", "author refused", "not a draft" pass
- [x] T038 [US3] Add `POST /api/question-versions/:versionId/approve` to `questions.controller.ts` → verify: the approval cases of T035 pass

### Frontend for User Story 3

- [x] T053 [P] [US3] Write the client unit test `frontend/src/features/assessments/QuestionPage.test.tsx`: with `myPermission` manage and a draft written by someone else, "Approve" is shown; when the viewer is the author, no "Approve" and the hint "Written by you: another lecturer with the manage permission must approve it."; with author or use, no "Approve"; an approved version shows reviewer and review time; "Edit (saves a new version)" is absent with use → verify: `npx vitest run src/features/assessments/QuestionPage.test.tsx` fails on the approval cases; passes after T039
- [x] T039 [US3] Add to `frontend/src/features/assessments/QuestionPage.tsx` and `api.ts`: hook `useApproveQuestionVersion()`; "Approve" on each draft when `myPermission` is manage and the viewer is not the author; for the author the hint "Written by you: another lecturer with the manage permission must approve it."; reviewer and review time on approved versions → verify: quickstart.md part C steps 1 to 4

**Checkpoint**: approved versions exist and can be selected by feature 006

---

## Phase 6: User Story 4 - Retire an approved version (Priority: P4)

**Goal**: `QuestionVersion.retire()` of Class Diagram 2, rule R4

**Independent Test**: quickstart.md part D

### Tests for User Story 4

- [x] T040 [P] [US4] (Sprint 3, plan task 3.8) Add to `backend/test/assessments/question-review.api-spec.ts` (the file has the scenario of `createBankScenario` with `scenario.manage`, `scenario.author` and `scenario.use`): manage retires an approved version → 200 `retired`, absent from `?hasApproved=true` when it was the only approved version; retire a draft → 409 `question_versions_status_transition`; approve a retired version → 409 `question_versions_status_transition`; author-level and use-level lecturers → 403; an `assessment_items` row that references the version is unchanged afterwards (the test makes a class of the scenario's course with `createClass` and the draft assessment and its item with `createAssessment` and `addAssessmentItem` of `backend/test/helpers/factories.ts` before the retirement). The two cases of AC-005-US3-04 in this file that set `status = 'retired'` with a direct statement retire through the route instead. One more case (AC-005-US4-05; decided 5 Dec 2026, G19): after the retirement `audit_logs` has exactly one row `question_version.retire` with `actor_id` the manage lecturer, `entity_type` `question_version`, `entity_id` the version, `old_data` `{ status: 'approved' }`, `new_data` `{ status: 'retired', bank_id, question_id, version_no }` and no other key (no prompt, option, accepted answer or feedback), and the refused retirements of this file (draft, author and use level) add no such row → verify: fails (404 on the retire route)

### Backend for User Story 4

- [x] T041 [US4] (Sprint 3, plan task 3.8) Implement `QuestionsService.retire(versionId, actor)` in `backend/src/assessments/questions.service.ts` (plan D5: the bank id is loaded as in `approve`, `require(..., 'manage')`, conditional update `WHERE status = 'approved'`, no row updated → 409 `question_versions_status_transition`; in the same `PrismaService.transaction` the audit row `question_version.retire` of plan D6, written only when the update changed the row, with `ip_address` = `actor.ip` as the other audit rows of this module (decided 5 Dec 2026, G19: about one hour more); it returns the QuestionVersion as `approve` does) and `POST /api/question-versions/:versionId/retire` with `@HttpCode(200)` in `questions.controller.ts`; add the route to the list `ENDPOINTS` of `backend/test/assessments/question-bank-roles.api-spec.ts` (allowed: manage 200; the entry needs an approved version of its own, because a retirement is final) → verify: T040 and the role matrix pass; the coverage table of `npm test` still shows at least 80% of statements for `questions.service.ts` (T046)

### Frontend for User Story 4

- [x] T054 [P] [US4] (Sprint 3, plan task 3.8) Add to `frontend/src/features/assessments/QuestionPage.test.tsx`: "Retire" is shown only on an approved version and only with `myPermission` manage; pressing it opens the confirmation text of T042 before any request is sent → verify: the new cases fail; pass after T042
- [x] T042 [US4] (Sprint 3, plan task 3.8) Add the hook `useRetireQuestionVersion()` to `frontend/src/features/assessments/api.ts` (it invalidates the queries `['question']` and `['questions']`, as `useApproveQuestionVersion` does) and the action "Retire" on approved versions (manage only) to `VersionCard` in `frontend/src/features/assessments/QuestionPage.tsx`, behind the existing `ConfirmActionDialog` with the confirm button "Retire" and the message "A retired version can no longer be selected for new assessments. Assessments that already use it are not changed." → verify: quickstart.md part D; T054 passes; step D1 of `e2e/tests/question-review.spec.ts` (T036) is already written and marked `test.fixme`: remove the mark and the step passes

---

## Phase 7: Polish & Cross-Cutting Concerns

- [x] T043 [P] Write `backend/test/assessments/question-bank-roles.api-spec.ts`: every endpoint of contracts/api.md called by Admin (without Lecturer role), lecturer with manage, author, use, lecturer without grant, student, and without a session; expected status per cell; the answer for a foreign bank equals the answer for a made-up id (status, code and message) → verify: passes; a deliberately removed `BankPolicy.require` call makes it fail
- [x] T044 [P] Check that no question content reaches the logs or the audit trail: run the API tests with the request log captured and assert in `backend/test/assessments/question-bank-roles.api-spec.ts` that `audit_logs.new_data` / `old_data` of this feature hold only `bank_id`, `lecturer_id`, `permission` → verify: passes
- [ ] T045 Run quickstart.md parts A to F on a fresh seed in Chrome, Edge and Firefox and record the two timings (part G is run with T067, after SCR-1) → verify: every expected result is met; findings filed as cards
- [x] T046 [P] Add `src/assessments/answer-key.ts` to `collectCoverageFrom` in `backend/jest.config.ts` and check coverage of `backend/src/assessments/question-banks.service.ts`, `questions.service.ts`, `answer-key.ts` and `backend/src/policy/bank-policy.service.ts` → verify: the coverage table of `npm test` shows at least 80% of statements for each of the four files
- [ ] T047 [P] Update the documents that name these classes: add `QuestionBanksController`, `QuestionBanksService`, `QuestionsController`, `QuestionsService`, `BankPolicy` to the list for the Sprint 2 design class diagram in `docs/design/class-diagram.md`, together with the three points the answers of 13 and 14 Nov 2026 add to Class Diagram 2 and Use Case Diagram 2: the operation `Question.archive()`, the lecturer with manage as a second actor of "Grant bank permission", and (only once SCR-1 is merged) the question type multiple answers → verify: reviewed by one other member

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 → stories. T005 (`BankPolicy`) blocks every backend task of stories 2 to 4.
- US1 has no dependency on the other stories, except in its journey T010: steps 8, 10 and 11 need the question list page of T031. US2 needs a bank and a grant: in its tests they come from the factories of T003, so US2 can be built in parallel with US1. US3 needs draft versions (factory) and can start when T028 exists. US4 needs T037. US5 needs T028 (list and mappers) and T037 (the approval it refuses).
- T061 to T067 start when SCR-1 is merged into `database/`; they need T024 to T034 and T039. Nothing else waits for them: a sprint can end with the three existing types and these seven tasks open.
- Within a story: tests, then DTOs and service, then controller, then the client unit test, then the client.

### Parallel opportunities

- After Phase 2, one backend developer takes US1 (T011–T016) while a second takes US2 (T024–T029).
- The frontend developer starts T017 as soon as contracts/api.md is agreed and works one story behind the backend.
- T008, T009, T010, T021, T022, T023 are in different files and can be written at the same time.

## Implementation Strategy

1. Setup and Foundational, then US1: the Admin can create a bank and decide who sees it (demo: quickstart part A).
2. US2: questions of the three types with versions (part B).
3. US3: approval; from here feature 006 can select real questions (part C).
4. US5: archive a question (part F); small, and asked for by the Product Owner on 14 Nov 2026.
5. US4 and US5 are not part of Sprint 2 (decided 22 Nov 2026, F2); they are built in Sprint 3 under plan task 3.8.
6. Multiple answers (T061 to T067, part G) as soon as SCR-1 is merged; if that is after the sprint, these tasks move to the next sprint together with the matching tasks of features 007 and 008.

## Acceptance scenarios and their tests

| Acceptance criterion | Scenario | Test |
|---|---|---|
| AC-005-US1-01 | create bank | `question-banks.api-spec.ts` "create"; `question-bank-access.spec.ts`; `question-banks.service.spec.ts` "create, get and list"; `QuestionBanksAdminPage.test.tsx` "pages", "New bank" |
| AC-005-US1-02 | same name | `question-banks.api-spec.ts` "uq_question_banks_course_name", "other course" |
| AC-005-US1-03 | grant | `bank-grants.api-spec.ts` "grant"; `question-bank-access.spec.ts`; `bank-policy.service.spec.ts` "permissionOf"; `question-banks.service.spec.ts` "grantAccess"; `BankGrantsDialog.test.tsx` "grants"; `MyQuestionBanksPage.test.tsx` "my permission" |
| AC-005-US1-04 | no permission, by address | `question-banks.api-spec.ts` "403"; `question-bank-roles.api-spec.ts`; `question-bank-access.spec.ts`; `bank-policy.service.spec.ts` "permissionOf is null"; `questions.api-spec.ts` "403"; `MyQuestionBanksPage.test.tsx` "empty"; `QuestionBankPage.test.tsx` "Not allowed" |
| AC-005-US1-05 | revoke | `bank-grants.api-spec.ts` "revoke"; `bank-policy.service.spec.ts` "revoked"; `question-banks.service.spec.ts` "revokeGrant"; `BankGrantsDialog.test.tsx` "Revoke" |
| AC-005-US1-06 | second grant | `bank-grants.api-spec.ts` "uq_question_bank_grants_active"; `BankGrantsDialog.test.tsx` "409" |
| AC-005-US1-07 | not a lecturer | `bank-grants.api-spec.ts` "lecturer_role_required"; `question-banks.service.spec.ts` "grantAccess" |
| AC-005-US1-08 | conflict of interest | `bank-grants.api-spec.ts` "grant_conflict_of_interest"; `question-banks.service.spec.ts` "grantAccess" |
| AC-005-US1-09 | Admin does not read questions | `question-bank-roles.api-spec.ts` "Admin"; `question-bank-access.spec.ts` step 11; `question-banks.api-spec.ts` "the Admin reads the bank data"; `questions.api-spec.ts` "403"; `QuestionBankPage.test.tsx` "Not allowed" |
| AC-005-US1-10 | student, or lecturer without manage, manages grants | `bank-grants.api-spec.ts` "403"; `question-banks.api-spec.ts` "only an Admin creates", "author cannot manage grants" |
| AC-005-US1-11 | lecturer with manage grants and revokes | `question-banks.api-spec.ts` "manage grants", "other bank 403", "own_grant" (T048); `question-banks.service.spec.ts` "revokeGrant"; `QuestionBankPage.test.tsx` "Access" (T050) |
| AC-005-US2-01 | single choice | `questions.api-spec.ts` "single_choice"; `question-authoring.spec.ts`; `answer-key.spec.ts` "toKeyRows"; `questions.service.spec.ts` "create"; `AnswerKeyFields.test.tsx` "valid single-choice key"; `QuestionBankPage.test.tsx` "state label" |
| AC-005-US2-02 | invalid single-choice key | `answer-key.spec.ts`; `questions.api-spec.ts` "400"; `AnswerKeyFields.test.tsx` |
| AC-005-US2-03 | true/false | `questions.api-spec.ts` "true_false"; `answer-key.spec.ts` "toKeyRows"; `questions.service.spec.ts` "create"; `AnswerKeyFields.test.tsx` "true/false" |
| AC-005-US2-04 | fill in the blank | `questions.api-spec.ts` "fill_blank"; `answer-key.spec.ts` "fill_blank"; `questions.service.spec.ts` "create"; `AnswerKeyFields.test.tsx` "fill-in-the-blank key" |
| AC-005-US2-05 | invalid fill-in key | `answer-key.spec.ts`; `questions.api-spec.ts` "400"; `AnswerKeyFields.test.tsx` |
| AC-005-US2-06 | edit a draft | `questions.api-spec.ts` "new version"; `question-authoring.spec.ts` step 7; `questions.service.spec.ts` "new version" |
| AC-005-US2-07 | edit an approved version | `questions.api-spec.ts` "approved untouched"; `question-review.api-spec.ts` "question_versions_immutable"; `questions.service.spec.ts` "approved version untouched" |
| AC-005-US2-08 | use cannot write | `questions.api-spec.ts` "use 403"; `QuestionBankPage.test.tsx` "New question"; `QuestionPage.test.tsx` "Edit"; `bank-policy.service.spec.ts` "require"; `QuestionEditorPage.test.tsx` "no editor with use" |
| AC-005-US2-09 | use sees approved only | `questions.api-spec.ts` "use visibility"; `question-authoring.spec.ts` step 9; `questions.service.spec.ts` "listForBank and get" |
| AC-005-US2-10 | two saves at once | `questions.api-spec.ts` "uq_question_versions_no"; `QuestionEditorPage.test.tsx` "uq_question_versions_no", "Reload" |
| AC-005-US2-11 | type fixed | `questions.api-spec.ts` "type of new version"; `questions.api-spec.ts` "multiple_choice: a new version keeps the type" |
| AC-005-US2-12 | multiple answers | `questions.api-spec.ts` "multiple_choice"; `answer-key.spec.ts` "multiple_choice"; `question-authoring.spec.ts` part G; `AnswerKeyFields.test.tsx` "several ticked options"; `QuestionBankPage.test.tsx` "Multiple answers" |
| AC-005-US2-13 | invalid multiple-answers key | `answer-key.spec.ts` "multiple_choice"; `questions.api-spec.ts` "multiple_choice 400"; `AnswerKeyFields.test.tsx` "multiple answers" |
| AC-005-US2-14 | another type = new question, old one archived | `questions.api-spec.ts` "type of new version"; `question-review.api-spec.ts` "archives without changing versions"; `AnswerKeyFields.test.tsx` "type of a new version as fixed text"; `question-archive.spec.ts` (T056) |
| AC-005-US3-01 | approve | `question-review.api-spec.ts` "approve"; `question-review.spec.ts`; `questions.service.spec.ts` "approve"; `QuestionPage.test.tsx` "Approve", "reviewer" |
| AC-005-US3-02 | author cannot approve | `question-review.api-spec.ts` "ck_question_versions_reviewer_not_author"; `question-review.spec.ts` step 3; `QuestionPage.test.tsx` "author hint"; `questions.service.spec.ts` "author refused" |
| AC-005-US3-03 | author or use level | `question-review.api-spec.ts` "403"; `bank-policy.service.spec.ts` "require"; `QuestionPage.test.tsx` "no Approve" |
| AC-005-US3-04 | already approved or retired | `question-review.api-spec.ts` "question_versions_status_transition"; `questions.service.spec.ts` "not a draft" |
| AC-005-US3-05 | draft not offered | `question-review.api-spec.ts` "hasApproved"; `QuestionBankPage.test.tsx` "Available for assessments" |
| AC-005-US3-06 | two approved versions | `question-review.api-spec.ts` "version 2" |
| AC-005-US3-07 | review of a multiple-answers version | `QuestionPage.test.tsx` "multiple answers"; `question-review.api-spec.ts` "multiple_choice"; `question-authoring.spec.ts` part G |
| AC-005-US4-01 | retire | `question-review.api-spec.ts` "retire"; `question-review.spec.ts` part D |
| AC-005-US4-02 | retire a draft | `question-review.api-spec.ts` "retire draft" |
| AC-005-US4-03 | retired is final | `question-review.api-spec.ts` "approve retired", "question_versions_immutable" |
| AC-005-US4-04 | author or use level | `question-review.api-spec.ts` "retire 403"; `QuestionPage.test.tsx` "Retire" |
| AC-005-US4-05 | retirement in the audit trail | `question-review.api-spec.ts` "retire audit" (T040); quickstart D4; feature 012 `audit-coverage.api-spec.ts` "question_version.retire" |
| AC-005-US5-01 | archive | `question-review.api-spec.ts`; `question-archive.spec.ts` (T056) |
| AC-005-US5-02 | assessment unchanged | `question-review.api-spec.ts` "archives without changing versions" |
| AC-005-US5-03 | no new version, no approval | `question-review.api-spec.ts` "refuses further writes" |
| AC-005-US5-04 | filter "Archived" | `question-review.api-spec.ts`; `QuestionBankPage.test.tsx` "Archived"; `question-archive.spec.ts` (T056) |
| AC-005-US5-05 | use level | `question-review.api-spec.ts`; `question-bank-roles.api-spec.ts`; `QuestionPage.test.tsx` "Archive" |
| AC-005-US5-06 | archive twice | `question-review.api-spec.ts` "refuses further writes" |
| AC-005-US5-07 | nothing is deleted | `question-review.api-spec.ts` "archives without changing versions" |
| – | FR-010 audit; FR-030 audit of archiving; FR-025 audit of retirement | `bank-grants.api-spec.ts` "audit"; `question-review.api-spec.ts` "retires an approved version" and "archives without changing versions"; T044 |
| – | FR-027 server-side checks | `question-bank-roles.api-spec.ts` |
| – | F11 lecturer search of the grant dialog (T068) | `bank-grants.api-spec.ts` "grant-candidates"; `question-banks.service.spec.ts` "searchGrantCandidates" |

## Changes after the decisions of 13 Nov 2026

- [x] T048 [P] [US1] Add to the grant cases of `backend/test/assessments/question-banks.api-spec.ts`: a lecturer with manage lists, grants and revokes on that bank → 200 / 201; the same lecturer on another bank → 403; a lecturer with author → 403; a manage holder revoking the own grant → 409 `own_grant` → verify: fails before T049
- [x] T049 [US1] In the grant endpoints of `backend/src/assessments/` accept the Admin role or `BankPolicy.require(user, bankId, 'manage')`, and refuse revoking the own grant → verify: T048 passes
- [x] T050 [US1] Show the grant dialog in `frontend/src/features/assessments/QuestionBankPage.tsx` to holders of manage → verify: the journey of the quickstart works signed in as a lecturer with manage

## Changes after the decisions of 14 Nov 2026

`Questions_Human.md` C1 to C6 and E8. C1, C2, C4, C5 and C6 confirm the draft and change no task. New work:

- Client unit tests (E8): T051 to T054, placed above in the phase of their story, before its frontend tasks.
- US5, archive a question (C3): T055 to T060 below. No schema change is needed.
- The question type multiple answers (C3): T061 to T067 below, all blocked by SCR-1.

### User Story 5 - Archive a question (Priority: P4)

**Goal**: spec story 5, FR-030 to FR-032

**Independent Test**: quickstart.md part F

- [x] T055 [P] [US5] (Sprint 3, plan task 3.8) Add archive cases to `backend/test/assessments/question-review.api-spec.ts` using its `createBankScenario` fixture: a lecturer with author archives a question that has an approved version and a draft → 200 with `archivedAt`, the versions unchanged; the question is absent from `GET /api/question-banks/:bankId/questions` and from `?hasApproved=true`, and present with `?archived=true` (also for a lecturer with use, approved version only; before T058 this query is answered 400, because `ListQuestionsDto` does not know the field); `GET /api/questions/:questionId` still answers 200 with `archivedAt`; new version → 409 `question_archived` with the message of plan.md ("Errors raised by the application") and no row stored; approval of its draft → 409 `question_archived`; archive again → 409 `question_archived`; lecturer with use, lecturer without grant, Admin without the Lecturer role, student → 403 and the question stays in use; an `assessment_items` row that references its approved version (made with `createClass`, `createAssessment` and `addAssessmentItem` of `backend/test/helpers/factories.ts` before the archiving) is unchanged; `audit_logs` has one row `question.archive` with `entity_type` `question` and only `bank_id` in `new_data`; `DELETE /api/questions/:questionId` → 404 (no such route) and the row counts of `questions`, `question_versions`, `question_options` are the same before and after the file's requests → verify: fails (404 on the archive route)
- [x] T056 [P] [US5] (Sprint 3, plan task 3.8) Write `e2e/tests/question-archive.spec.ts` from quickstart.md part F steps 1 to 3 and 6. Like the other journeys the file calls `reloadSeed()` first and uses `e2e/helpers/` (`accounts`, `banks`, `questions`, `newSignedInPage`). A fresh seed holds Q1 to Q5 only, so the journey first creates the question of step 1 as L2 ("New question", single choice, as in part B steps 2 and 3) → verify: fails
- [x] T057 [US5] (Sprint 3, plan task 3.8) Implement `QuestionsService.archive(questionId, actor)` in `backend/src/assessments/questions.service.ts` (plan D5: resolve the bank, `require(..., 'author')`, conditional `UPDATE questions SET archived_at = statement_timestamp() … WHERE archived_at IS NULL`, audit row `question.archive` in the same transaction, 0 rows → 409 `question_archived`), and make `addVersion` and `approve` answer 409 `question_archived` for a question with `archived_at` set (plan D5: in `approve` after the permission check and before the checks of the state and of the author that Sprint 2 built). The message of the code is in plan.md, "Errors raised by the application": "This question is archived. It takes no new version and no approval." (decided 5 Dec 2026, G24); the constant of the same name in `assessments.service.ts` belongs to feature 006 and has another text → verify: unit tests "archive", "archive twice", "new version of an archived question", "approve on an archived question" in `questions.service.spec.ts` pass
- [x] T058 [US5] (Sprint 3, plan task 3.8) Add `archived` (optional, written like `hasApproved`: a string checked with `@IsIn`) to `backend/src/assessments/dto/list-questions.dto.ts` and to `QuestionFilter`, the filter to `QuestionsService.listForBank` (left out: `archived_at IS NULL`; `true`: `archived_at IS NOT NULL`; as built in Sprint 2 the list does not read `archived_at` at all), and `POST /api/questions/:questionId/archive` with `@HttpCode(200)` to `questions.controller.ts`; add the route to the list `ENDPOINTS` of `backend/test/assessments/question-bank-roles.api-spec.ts` (allowed: manage 200, author 200; the entry needs a question of its own, because archiving is final). The mappers Question and QuestionSummary in `backend/src/assessments/question-views.ts` already return `archivedAt` → verify: T055 and the role matrix pass; T022 and T035 still pass (`questions.api-spec.ts` still expects 400 for `archived=maybe`)
- [x] T059 [P] [US5] (Sprint 3, plan task 3.8) Add to `frontend/src/features/assessments/QuestionPage.test.tsx` and `QuestionBankPage.test.tsx`: "Archive" is shown with `myPermission` author or manage and absent with use; pressing it shows the confirmation text of plan D7 before any request is sent; a question with `archivedAt` shows the label "Archived" and none of "Edit", "Approve", "Archive"; ticking the filter "Archived" asks the list with `archived=true` and the rows carry the label → verify: the new cases fail; pass after T060
- [x] T060 [US5] (Sprint 3, plan task 3.8) Add the hook `useArchiveQuestion()` and the field `archived` of `QuestionFilter` to `frontend/src/features/assessments/api.ts` (the types `Question` and `QuestionSummary` already have `archivedAt`); the action "Archive" behind the existing `ConfirmActionDialog` with the text of plan D7, and the label "Archived" with the time, to `QuestionPage.tsx`; the filter "Archived" and the row label to `QuestionBankPage.tsx`. `QuestionEditorPage.tsx` already shows the message of any refused save (`getErrorMessage`), so the 409 `question_archived` needs a check, not new code → verify: quickstart.md part F steps 1 to 3 and 6; T056 and T059 pass

### Question type multiple answers (after SCR-1, merged on 28 Nov 2026)

Status on 1 Dec 2026: SCR-1 is merged into `main` (28 Nov 2026, pull request #27). The text of this section is kept as it was written before the merge.

**Goal**: AC-005-US2-12 and AC-005-US2-13, AC-005-US3-07, FR-028 and FR-029

**Start condition**: SCR-1 (plan.md, "Schema change request") is merged into `database/`; `SELECT enum_range(NULL::question_type)` contains `multiple_choice` and the index `uq_question_options_one_correct` no longer exists. If the merged names differ from the proposal, use the merged names in these tasks. Since 24 Nov 2026 the change exists as a pull request with exactly the proposed names; these tasks start when it is merged.

**Independent Test**: quickstart.md part G

- [x] T061 [US2] Reload the development and test databases from `database/`, run `npm run db:pull` in `backend/` and commit `backend/prisma/schema.prisma` with the new enum value; extend `createQuestionVersion` in `backend/test/helpers/factories.ts` for the type `multiple_choice` (options and the set of correct positions given by the caller; default four options, two correct) → verify: `npm run db:check` exits 0; a throwaway test creates an approved `multiple_choice` version with two correct options and reads it back; the tests of T021, T022 and T035 still pass
- [x] T062 [P] [US2] Add to `backend/src/assessments/answer-key.spec.ts` the cases of `multiple_choice`: valid with one correct option, with several, with all options correct; 1 option, 11 options, no correct option, an empty option text, an option text of 5,001 characters, `correctAnswer` or `acceptedAnswers` present → a message each; `toKeyRows` gives positions 1..n in the order given with `is_correct` on every ticked option → verify: the new cases fail
- [x] T063 [P] [US2] Add to `backend/test/assessments/questions.api-spec.ts`: author creates a `multiple_choice` question → 201 with several options `isCorrect`; fewer than two options or no correct option → 400 and no row stored; a new version keeps the type; `?type=multiple_choice` lists only such questions. Add to `question-review.api-spec.ts`: manage approves a `multiple_choice` draft → 200; a `multiple_choice` draft whose correct marks were cleared by a direct statement → 409 `question_versions_answer_key`; a `single_choice` draft that got a second correct option by a direct statement → 409 `question_versions_answer_key` at approval → verify: the new cases fail
- [x] T064 [P] [US2] Add to `e2e/tests/question-authoring.spec.ts` the journey of quickstart.md part G steps 1 to 5 → verify: fails
- [x] T065 [US2] Add the branch `multiple_choice` to `validateAnswerKey` and `toKeyRows` in `backend/src/assessments/answer-key.ts` (plan D5: 2 to 5 options, option text 1 to 5,000 after trimming, at least one `isCorrect`) and accept the value in `questionType` of `backend/src/assessments/dto/create-question.dto.ts` and in `type` of `list-questions.dto.ts` → verify: T062 and T063 pass; the cases of the three other types still pass
- [x] T066 [P] [US2] Add to `frontend/src/features/assessments/AnswerKeyFields.test.tsx` and `QuestionPage.test.tsx`: for the type multiple answers each option row has a check box "Correct" and no radio button; with no box ticked the message is shown and no request is sent; several ticked boxes are accepted; the question page marks every correct option and shows the note "Full mark only when exactly the marked options are ticked."; a new version shows the type as fixed text → verify: the new cases fail; pass after T067
- [x] T067 [US2] Add `multiple_choice` with the label "Multiple answers" to the types in `frontend/src/features/assessments/api.ts`, to the type select of `QuestionEditorPage.tsx` and to the type filter and type column of `QuestionBankPage.tsx`; add the check-box variant and its hint to `AnswerKeyFields.tsx`; show the correct marks and the note on `QuestionPage.tsx` (plan D7) → verify: quickstart.md part G on a fresh seed; T064 and T066 pass

## Changes of 22 Nov 2026 (Sprint 1 as built)

Reason and design: plan.md, "Changes of 22 Nov 2026". The tasks above were corrected in place where they named something that Sprint 1 built differently (T003, T006, T007, T017 to T019, T040, T046). New work:

- [x] T068 [P] [US1] Add to `backend/test/assessments/bank-grants.api-spec.ts` the cases of `GET /api/question-banks/:bankId/grant-candidates`: Admin and a lecturer with manage get the active lecturers whose name, e-mail or staff code contains `search` (`id`, `fullName`, `staffCode`, `email` only, at most 20, ordered by name); a suspended lecturer, a lecturer whose role was revoked, a student and an Admin without the Lecturer role are not listed; a lecturer with author, a lecturer without grant and a student → 403; a manage holder of another bank → 403; `search` shorter than 2 characters → 400 `validation_failed`; unknown bank → 404 for the Admin and 403 for a lecturer → verify: fails before T069
- [x] T069 [US1] Implement `QuestionBanksService.searchGrantCandidates` (plan D4) and the route in `backend/src/assessments/question-banks.controller.ts` with `dto/grant-candidates.dto.ts`; authorization as the grant endpoints after T049 (Admin role or `BankPolicy.require(user, bankId, 'manage')`) → verify: T068 passes; `GET /api/users` still answers 403 to a lecturer
- [ ] T070 [P] Design the screens of plan D7 before T018 (plan task 2.4): the UI/UX designer runs `/evon:ui-ux` with D7 and the user stories of spec.md as the brief, for the five screens and two dialogs together, and chooses one of the wireframes with the frontend developer of this feature → verify: the chosen design and the screens are recorded in `DESIGN.md` at the repository root; no field, label or message of D7 was added or dropped (a difference is a change to the spec first)

Order: T068 and T069 after T049 (they share its authorization) and before T019 and T050. T070 before T018. In "Suggested split": T068, T069 backend developer; T070 UI/UX designer.

Acceptance scenarios: no criterion is added or changed. T068 tests the lecturer search that the grant dialog needs; no criterion describes that search, so its tests carry no criterion id and the table names them in the line "F11 lecturer search of the grant dialog" (corrected on 28 Nov 2026 in the review of the code; it was first listed under AC-005-US1-11).

## Changes after the sprint planning of 22 Nov 2026

`Questions_Human.md`, section F. Scope of this feature in Sprint 2: 70 tasks, of which 10 moved to Sprint 3 (US4: T040, T041, T042, T054; US5: T055 to T060) and 7 wait for SCR-1 (T061 to T067); 53 tasks are started in Sprint 2 once SRS version 2 has the UC numbers.

- F2: the tasks of US4 and US5 carry the mark `(Sprint 3)`. In the polish phase, T043 and T045 leave out the routes `retire` and `archive` until those stories are built.
- F4: T065 checks 2 to 5 options; its tests use the boundaries 2 and 5 and refuse 6.
- F13: T021 and T024 cover an accepted answer of spaces only.

## PR #31 corrections (30 Nov 2026)

T022/T029, AC-005-US2-02: option elements must be objects before nested validation. `questions.api-spec.ts` "malformed option elements" checks nested arrays and null elements on both create and add-version, 400 `validation_failed`, and no inserted question or version. The regression failed before the DTO fix.

## Changes of 1 Dec 2026 (Sprint 2 as built, for the stories carried to Sprint 3)

The tasks of US4 (T040, T041, T042, T054) and US5 (T055 to T060) were checked against the code of Sprint 2 on `main` and corrected in place. Their mark is now `(Sprint 3, plan task 3.8)`. No criterion and no task id changed. No task was ticked.

Already on `main`, so a task no longer asks for it:

- `archivedAt` is returned by the mappers of `backend/src/assessments/question-views.ts` and is in the types `Question` and `QuestionSummary` of `frontend/src/features/assessments/api.ts` (T058, T060).
- The state `retired` has its label and badge in the client (`VERSION_STATUS_LABELS`, `VersionStatusBadge`).
- `frontend/src/features/assessments/ConfirmActionDialog.tsx` is the confirmation dialog for "Retire" and "Archive" (T042, T060).
- Step D1 of quickstart.md is written in `e2e/tests/question-review.spec.ts` and marked `test.fixme` (T042).
- The factories `createClass`, `createAssessment` and `addAssessmentItem` exist, so T040 and T055 no longer insert an assessment directly.
- Feature 006 refuses to add a version of an archived question (`assessments.service.ts`, `addItem`).

Not on `main`: `QuestionsService.retire` and `archive`, their two routes, the query field `archived` (a request with it is answered 400 today), the check `question_archived` in `addVersion` and `approve`, the hooks, the actions "Retire" and "Archive", the filter "Archived", `question-archive.api-spec.ts` and `e2e/tests/question-archive.spec.ts`. Until T058 is built the question list also shows a question whose `archived_at` was set by a direct statement.

Other open tasks of this file (T045, T047, T070) are not changed here.

## Changes of 5 Dec 2026 (answers to section G of `Questions_Human.md`)

Reason and design: plan.md, "Decisions of 5 Dec 2026". Only tasks of story 4 and story 5 changed; no task id changed and no task was ticked.

- G19 (the retirement of a version is audited): new criterion AC-005-US4-05 with its row in the table above. T040 has one more case (the audit row, and none for a refused retirement); T041 writes the row in the transaction of `retire` (about one hour more). The task is still half a day or less.
- G24 (kept as written): T057 names the message of `question_archived`.
