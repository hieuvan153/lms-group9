# Implementation Plan: Question bank

**Branch**: `005-question-bank` | **Date**: 2026-11-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/005-question-bank/spec.md`

## Summary

Fill the first half of the module `assessments`: question banks and their grants (Admin), questions with versions of three types (lecturers with the author permission), approval by a lecturer other than the author and retirement (lecturers with the manage permission). The bank permission check is a new service `BankPolicy` in the module `policy`. All data rules are those of the database (R0 and R4 of `02_business_rules.sql`, the constraints of section 4 of `01_schema.sql`); the services decide who may act, validate the answer key when a version is saved, and map refusals. The client gets the Admin page for banks and grants, "Question banks" for lecturers, the question list, the question editor and the version page.

## Technical Context

**Language/Version**: TypeScript on Node.js 24 LTS (as feature 001)

**Primary Dependencies**: from 001 and 002 (NestJS, Prisma, class-validator; React, TanStack Query, shadcn/ui). Nothing new.

**Storage**: PostgreSQL 18; tables written: `question_banks`, `question_bank_grants`, `questions`, `question_versions`, `question_options`, `question_accepted_answers`, `audit_logs`; read: `courses`, `users`, `user_roles`, `lecturer_profiles`, `enrollments`, `classes`

**Testing**: Jest unit tests beside the code (real database), Supertest API tests in `backend/test/assessments`, Playwright journeys in `e2e/tests`

**Target Platform**: as feature 001

**Project Type**: Web application (API + client)

**Performance Goals**: none of its own; lists are paginated and load within the 3-second page load of NFR1

**Constraints**: module `assessments` may depend only on `classes`, `notifications`, `auth`, `policy`, `prisma` (Architecture 3.3); no schema change; database rules are relied on, not re-implemented; the Admin role alone never reads question content (Constitution II, BR12)

**Scale/Scope**: 12 endpoints, 5 screens, 2 dialogs, 47 tasks

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Result |
|---|---|
| I. Requirements come first | Pass. Implements US-3.1 to US-3.3, F3.1 to F3.3, BR17, BR12, ER5. One `[NEEDS CLARIFICATION]` (who grants) with a default in one place (`@Roles('ADMIN')` on the two grant endpoints). |
| II. The database guards data, the application guards access | Pass. Immutability of approved versions, the state changes, "reviewer is not the author", unique names, one current grant and "revoke once" are left to the constraints and triggers listed below. The service adds what the database does not know: who holds which permission, the Lecturer role of a grantee, the conflict of interest of BR17, and the answer key check at save time (the database checks the key only at approval). |
| III. Simplicity first | Pass. No new dependency. One write path for content (insert a new version); no update or delete of versions; changing a permission level is "revoke, then grant". |
| IV. Think before coding | Pass. Assumptions in the spec; decisions and rejected alternatives in research.md; open questions at the end. |
| V. Surgical changes | Pass. Outside `assessments` only: `policy` (one new file, one export), `rule-messages.ts`, the seed, `factories.ts`, the menu list of `AppLayout.tsx`. |
| VI. Goal-driven, test-first work | Pass. Every scenario maps to a test at the end of tasks.md; each endpoint has an allowed and a refused case per role and permission level. |

Re-check after design: no violation.

## Project Structure

### Documentation (this feature)

```text
specs/005-question-bank/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md, tasks.md
├── contracts/api.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
database/seed/seed-data.json               CHANGED: bank, grants, five questions (data-model.md section 6)
backend/
├── scripts/seed.ts                        CHANGED: insert the rows above
├── src/
│   ├── prisma/rule-messages.ts            CHANGED: messages for the rule ids of this feature
│   ├── policy/
│   │   ├── policy.module.ts               CHANGED: provides and exports BankPolicy
│   │   ├── bank-policy.service.ts         BankPolicy
│   │   └── bank-policy.service.spec.ts
│   └── assessments/
│       ├── assessments.module.ts          CHANGED: imports AuthModule, PolicyModule; controllers and services below
│       ├── question-banks.controller.ts   QuestionBanksController
│       ├── question-banks.service.ts      QuestionBanksService
│       ├── questions.controller.ts        QuestionsController
│       ├── questions.service.ts           QuestionsService
│       ├── answer-key.ts                  validateAnswerKey(), toKeyRows(): pure functions
│       ├── question-views.ts              row → QuestionBank, BankGrant, QuestionSummary, Question, QuestionVersion (contracts/api.md)
│       ├── dto/create-question-bank.dto.ts, list-question-banks.dto.ts, grant-bank-permission.dto.ts,
│       │   create-question.dto.ts, save-question-version.dto.ts, list-questions.dto.ts
│       └── *.spec.ts
└── test/
    ├── helpers/factories.ts               CHANGED: makeQuestionBank, makeBankGrant, makeQuestionVersion
    ├── prisma/seed.api-spec.ts            CHANGED: expects the new seed rows
    └── assessments/
        ├── question-banks.api-spec.ts, bank-grants.api-spec.ts
        ├── questions.api-spec.ts, question-review.api-spec.ts
        └── question-bank-roles.api-spec.ts
frontend/src/
├── app/AppLayout.tsx                      CHANGED: menu entry "Question banks" (Admin view → /admin/question-banks; Lecturer view → /question-banks)
└── features/assessments/
    ├── routes.tsx                         CHANGED: the routes below
    ├── api.ts                             types of contracts/api.md and data hooks
    ├── QuestionBanksAdminPage.tsx         Admin: list, "New bank"
    ├── CreateBankDialog.tsx, BankGrantsDialog.tsx
    ├── MyQuestionBanksPage.tsx            Lecturer: banks with my permission
    ├── QuestionBankPage.tsx               question list of one bank
    ├── QuestionEditorPage.tsx             new question / new version
    ├── AnswerKeyFields.tsx                the key fields of the three types
    └── QuestionPage.tsx                   versions of one question; Approve, Retire
e2e/
├── helpers/seed.ts                        CHANGED: names of the Sprint 2 seed rows
└── tests/question-bank-access.spec.ts, question-authoring.spec.ts, question-review.spec.ts
```

**Structure Decision**: inside the existing module `assessments` and the client folder `features/assessments` (shared with feature 006, which adds its own files). The permission check lives in `policy`, because features 006 and 007 need it too and `policy` is the module every feature may depend on.

## Design decisions

### D1. Design classes and operations

Class Diagram 2 gives the domain operations `QuestionBank.grantAccess(lecturer, permission)`, `BankGrant.revoke()`, `Question.addVersion()`, `QuestionVersion.approve(reviewer)`, `QuestionVersion.retire()`. The solution classes of this feature (not yet drawn; to be added to the Sprint 2 design class diagram):

| Class | File | Operations |
|---|---|---|
| `QuestionBanksController` | `question-banks.controller.ts` | `list(query)`, `create(dto)`, `get(bankId)`, `listGrants(bankId)`, `grant(bankId, dto)`, `revokeGrant(bankId, grantId)` |
| `QuestionBanksService` | `question-banks.service.ts` | `list(user, query)`, `create(dto, actor)`, `get(bankId, user)`, `listGrants(bankId)`, `grantAccess(bankId, lecturerId, permission, actor)`, `revokeGrant(bankId, grantId, actor)` |
| `QuestionsController` | `questions.controller.ts` | `list(bankId, query)`, `create(bankId, dto)`, `get(questionId)`, `addVersion(questionId, dto)`, `approve(versionId)`, `retire(versionId)` |
| `QuestionsService` | `questions.service.ts` | `listForBank(bankId, user, query)`, `create(bankId, dto, actor)`, `get(questionId, user)`, `addVersion(questionId, dto, actor)`, `approve(versionId, reviewer)`, `retire(versionId, actor)` |
| `BankPolicy` | `backend/src/policy/bank-policy.service.ts` | `permissionOf(user, bankId)`, `require(user, bankId, minimum)`, `hasGrantInCourse(userId, courseId)` |
| `MyQuestionBanksPage`, `QuestionBankPage`, `QuestionEditorPage`, `QuestionPage`, `QuestionBanksAdminPage` | `frontend/src/features/assessments/` | screens |

### D2. Bank permission check (`BankPolicy`)

- `permissionOf(user, bankId): 'use' | 'author' | 'manage' | null`: null when the user does not hold LECTURER; otherwise the `permission` of the row of `question_bank_grants` with that `bank_id`, `lecturer_id = user.id` and `revoked_at IS NULL`, or null.
- `require(user, bankId, minimum)`: throws `notAllowed()` when `permissionOf` is null or lower than `minimum` in the order use < author < manage; returns the permission otherwise. A bank that does not exist gives the same 403.
- `hasGrantInCourse(userId, courseId): boolean`: the user has a current grant on any bank of that course. Not used here; feature 007 calls it before an attempt starts (BR17).
- One indexed read per request (`uq_question_bank_grants_active`). Nothing is cached, so a revocation works on the next request (SC-006).

### D3. Who may call what

- Create bank, list all banks, list grants, grant, revoke: `@Roles('ADMIN')` (FR-011 default).
- `GET /api/question-banks?mine=true`: `@Roles('LECTURER')`: banks with a current grant of the caller.
- `GET /api/question-banks/:bankId`: Admin (bank data only) or `permissionOf` not null.
- Questions: `BankPolicy.require(user, bankId, 'use')` to read, `'author'` to create a question or a version, `'manage'` to approve or retire. For `questionId` and `versionId` the service loads the bank id first; unknown id → 403, like a foreign bank.
- An Admin without the Lecturer role gets 403 on every question endpoint (BR12). 404 is answered only to the Admin, for an unknown bank id on the bank and grant endpoints.

### D4. Banks and grants (`QuestionBanksService`)

- `create(dto, actor)`: the course must exist (else 400 `validation_failed`) and not be archived (409 `course_archived`, the code of feature 003); insert with `created_by`. `uq_question_banks_course_name` decides the name.
- `grantAccess(bankId, lecturerId, permission, actor)`, one transaction:
  1. the target user has an active account, an active LECTURER role and a row in `lecturer_profiles`, else 409 `lecturer_role_required` (the code of feature 003 for the same situation);
  2. the target has no `enrollments` row with `status = 'active'` in a class of the bank's course, else 409 `grant_conflict_of_interest` (FR-007);
  3. insert `question_bank_grants` (`granted_by = actor.id`; `granted_at` by the database default);
  4. insert the audit row `question_bank.grant`.
  A second current grant for the same lecturer and bank is refused by `uq_question_bank_grants_active`.
- `revokeGrant(bankId, grantId, actor)`: `UPDATE question_bank_grants SET revoked_at = statement_timestamp(), revoked_by = $actor WHERE id = $grantId AND bank_id = $bankId AND revoked_at IS NULL RETURNING …` in one transaction with the audit row `question_bank.revoke`. No row updated: the grant does not exist (404) or is already revoked (409 `question_bank_grants_revoked_once`, the id of the database rule that guards the same fact).
- `listGrants(bankId)`: current grants first, then revoked ones, newest first.
- `list(user, query)`: `mine=true` → banks with a current grant of the caller, with `myPermission`; otherwise (Admin) all banks, filter `courseId`, ordered by course code then name.

### D5. Questions and versions (`QuestionsService`)

- `answer-key.ts`:
  - `validateAnswerKey(type, dto)` returns a list of messages (empty = valid). `single_choice`: 2 to 10 `options`, each `content` 1 to 5,000 characters after trimming, exactly one `isCorrect`. `true_false`: `correctAnswer` is a boolean. `fill_blank`: 1 to 20 `acceptedAnswers`, each 1 to 500 characters, no two equal; `caseSensitive` and `normalizeWhitespace` are booleans (defaults false and true). Fields of another type must be absent. A non-empty list → 400 `validation_failed`.
  - `toKeyRows(type, dto)` returns the rows to insert: options with `position` 1..n in the order given; for `true_false` the two options `{1, 'True'}` and `{2, 'False'}` with `is_correct` from `correctAnswer`; accepted answers as given (not trimmed, not lower-cased: the matching rules are applied by grading, feature 008).
- `create(bankId, dto, actor)`, one transaction: insert `questions` (`topic`, `created_by`); insert `question_versions` (`version_no = 1`, `question_type`, `prompt`, `feedback`, `case_sensitive`, `normalize_whitespace`, `created_by`; `status` stays the default `draft`); insert the key rows.
- `addVersion(questionId, dto, actor)`, one transaction: read the type of version 1; `validateAnswerKey` with that type; insert the version with `version_no = (SELECT max(version_no) + 1 …)`; insert the key rows. Two saves at once: the second fails on `uq_question_versions_no` → 409 with the message "Another version of this question was just saved. Reload and try again." No existing row is updated or deleted by this feature, except the two state changes below.
- `approve(versionId, reviewer)`: `BankPolicy.require(reviewer, bankId, 'manage')`; `created_by = reviewer.id` → 409 `ck_question_versions_reviewer_not_author` (the id of the constraint that guards the same fact, so the client sees one code whichever layer refuses); then `UPDATE question_versions SET status = 'approved', reviewed_by = $1, reviewed_at = statement_timestamp() WHERE id = $2 AND status = 'draft' RETURNING …`. No row updated → 409 `question_versions_status_transition`. The trigger re-checks the answer key (`question_versions_answer_key`).
- `retire(versionId, actor)`: `require(..., 'manage')`; `UPDATE … SET status = 'retired' WHERE id = $1 AND status = 'approved'`; no row updated → 409 `question_versions_status_transition`.
- `listForBank(bankId, user, query)` and `get(questionId, user)`: with the permission `use`, only versions with `status = 'approved'` are returned and a question without one is not listed (403 for `get`). With `author` or `manage`, all versions. Filters: `search` (case-insensitive contains on `topic` and on the prompt of the newest visible version), `type`, `hasApproved`. Ordered by question creation time, newest first.
- The state changes use the database clock inside the statement (`statement_timestamp()`), so no time comes from the API process.

### D6. Audit rows

Written with `tx.audit_logs.create` in the same transaction as the change (as features 002 and 003 do):

| `action` | `entity_type` | `entity_id` | Data |
|---|---|---|---|
| `question_bank.grant` | `question_bank_grant` | grant id | new: `{ bank_id, lecturer_id, permission }` |
| `question_bank.revoke` | `question_bank_grant` | grant id | old: `{ bank_id, lecturer_id, permission }` |

Approval and retirement are not written to `audit_logs`: reviewer and time are columns of the version, and question content must never be copied into the audit trail (Architecture 6.3 names answer keys among the things never logged).

### D7. Client

- Routes (`features/assessments/routes.tsx`): `/admin/question-banks` (inside `RequireRole` ADMIN), `/question-banks`, `/question-banks/:bankId`, `/question-banks/:bankId/questions/new`, `/questions/:questionId`, `/questions/:questionId/edit`.
- `QuestionBanksAdminPage`: table (name, course, created), filter by course, "New bank" (`CreateBankDialog`: course from `GET /api/courses`, name, description), row action "Access" (`BankGrantsDialog`: current and past grants; "Grant access" with the lecturer search `GET /api/users?role=LECTURER&search=` of feature 002 and a permission select with one line of explanation per level; "Revoke" behind a confirmation that states the consequence).
- `MyQuestionBanksPage`: banks with my permission; empty state "You have no question bank yet. Ask an administrator for access."
- `QuestionBankPage`: table (topic, type, newest version and its state label Draft / Approved / Retired, number of versions), filters, "New question" only with author or manage.
- `QuestionEditorPage`: topic, type (select, only for a new question; fixed text for a new version), prompt, feedback, `AnswerKeyFields` for the type; a new version starts from the content of the newest version. Client-side checks mirror `validateAnswerKey`; the server decides.
- `QuestionPage`: every visible version with its content, key, author, reviewer and dates; "Edit (saves a new version)" with author or manage; "Approve" on a draft with manage, hidden for the author with the hint "Written by you: another lecturer with the manage permission must approve it."; "Retire" on an approved version with manage, behind a confirmation.
- Messages of 409 answers are shown in the form or dialog that caused them.

## Database rules and API errors

Raised by the database, mapped by feature 001 to 409 with `error.code` = rule id; this feature adds the messages to `rule-messages.ts`:

| Rule id | Raised by | Message |
|---|---|---|
| `uq_question_banks_course_name` | create bank | "This course already has a question bank with this name." |
| `uq_question_bank_grants_active` | grant | "This lecturer already has a permission on the bank. Revoke it first." |
| `question_bank_grants_revoked_once` | revoke (also raised by the service when the grant is already revoked) | "This permission was already revoked." |
| `uq_question_versions_no` | new version, two saves at once | "Another version of this question was just saved. Reload and try again." |
| `ck_question_versions_reviewer_not_author` | approve (also raised by the service) | "The author of a version cannot approve it. Another lecturer with the manage permission must review it." |
| `question_versions_status_transition` | approve a version that is not a draft; retire a version that is not approved (also raised by the service) | "This version is not in the right state for this action." |
| `question_versions_answer_key` | approve | "The answer key does not fit the question type, so the version cannot be approved." |
| `question_versions_immutable` | any change to an approved or retired version or its key | "An approved version cannot be changed. Save a new version instead." |

Must never surface (a defect if they do): `question_versions_initial_status`, `question_versions_author_immutable`, `question_banks_immutable`, `questions_immutable`, `question_bank_grants_immutable`, `question_bank_grants_no_delete`, `ck_question_bank_grants_period`, `ck_question_bank_grants_revoker`, `ck_question_versions_reviewer`, `ck_question_versions_approved`, `uq_question_options_one_correct`, `uq_question_options_position`, `ck_question_options_position`, `uq_question_accepted_answers` (the last four are prevented by `validateAnswerKey`).

Errors raised by the application:

| Status | Code | When |
|---|---|---|
| 403 | `not_allowed` | role or bank permission check failed; unknown bank, question or version for a non-Admin |
| 404 | `not_found` | unknown bank or grant id, for the Admin |
| 400 | `validation_failed` | DTO rule; answer key invalid for the type; unknown course id |
| 409 | `course_archived` | new bank for an archived course |
| 409 | `lecturer_role_required` | grantee does not hold the Lecturer role |
| 409 | `grant_conflict_of_interest` | grantee is an active student in a class of the bank's course |

## Test approach

| Level | What | Where |
|---|---|---|
| Unit | `validateAnswerKey` and `toKeyRows` per type (valid, each invalid class, boundaries 2/10 options, 1/20 answers, 500/501 characters); `BankPolicy` per permission level, revoked grant, missing role (real database) ; `QuestionsService` and `QuestionBanksService` | `backend/src/assessments/*.spec.ts`, `backend/src/policy/bank-policy.service.spec.ts` |
| API | every endpoint: allowed case and refused case per role and permission level (Admin, lecturer with manage / author / use / no grant, student, no session); same answer for a foreign and an unknown bank; audit rows; two saves at once; direct database attempts to change an approved version are refused | `backend/test/assessments/*.api-spec.ts` |
| System | Admin creates a bank and grants access; lecturer writes the three types; second lecturer approves; author cannot approve; retire | `e2e/tests/question-*.spec.ts` |
| Manual | SC-001 and SC-002 with a stopwatch | quickstart.md |

Tests never change the seed bank: each test builds its own course, bank, lecturers and versions with the factories. The Playwright journeys run on a freshly loaded seed.

## Complexity Tracking

No violation of the constitution; nothing to justify.

## Open questions

1. **Who grants** (FR-011). Implemented: Admin only. If the answer is "also a lecturer with manage", the two grant endpoints accept `BankPolicy.require(user, bankId, 'manage')` as an alternative to the Admin role, and the grant dialog is added to `QuestionBankPage`.
2. **Question type fixed at creation** (spec assumption). The schema allows a different type per version. If the Product Owner wants that, `addVersion` takes `questionType` from the request.
3. **Drafts are never deleted.** The database allows deleting a draft version (rule R4). If lists of stale drafts become a nuisance, a "Delete draft" action for the author is a small addition.
4. **Existing grant and later enrollment** (BR17). A grant is not withdrawn when its holder is later enrolled in a class of the course; feature 007 refuses the attempt instead. The Product Owner may prefer that the enrollment is refused or the grant revoked.
5. **Names for the diagrams.** `QuestionBanksController`, `QuestionBanksService`, `QuestionsController`, `QuestionsService` and `BankPolicy` are new; Sequence 4 uses `checkItem()` for the bank check, which becomes `BankPolicy.require` (feature 006).

## Decisions of 13 Nov 2026

Open question 1 is answered (`Questions_Human.md` A6): **a lecturer with manage also grants and revokes.** The three grant endpoints (list, grant, revoke) accept the Admin role or `BankPolicy.require(user, bankId, 'manage')`. A holder of manage cannot revoke the own grant (the bank must keep a way back through the Admin); the conflict-of-interest and lecturer-role checks are unchanged. `QuestionBankPage` shows the grant dialog to holders of manage. The audit row records who granted. Use Case Diagram 2 ("Grant bank permission") needs the lecturer with manage as a second actor when the Sprint 2 diagrams are revised.
