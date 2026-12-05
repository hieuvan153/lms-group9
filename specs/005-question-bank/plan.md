# Implementation Plan: Question bank

**Branch**: `005-question-bank` | **Date**: 2026-11-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/005-question-bank/spec.md`

**Status**: Approved by the Product Owner and the Tech Lead on 24 Nov 2026, together with the specification. A later change of this plan is made by pull request and named in a dated section at its end.

## Summary

Fill the first half of the module `assessments`: question banks (Admin) and their grants (Admin, or a lecturer with manage on the bank), questions with versions of three types now and a fourth type, multiple answers, once schema change SCR-1 is merged (lecturers with the author permission), archiving of a question (author), approval by a lecturer other than the author and retirement (lecturers with the manage permission). The bank permission check is a new service `BankPolicy` in the module `policy`. All data rules are those of the database (R0 and R4 of `02_business_rules.sql`, the constraints of section 4 of `01_schema.sql`); the services decide who may act, validate the answer key when a version is saved, and map refusals. The client gets the Admin page for banks and grants, "Question banks" for lecturers, the question list, the question editor and the version page.

## Technical Context

**Language/Version**: TypeScript on Node.js 24 LTS (as feature 001)

**Primary Dependencies**: from 001 and 002 (NestJS, Prisma, class-validator; React, TanStack Query, the client components of `components/ui` and `shared/ui`). Nothing new.

**Storage**: PostgreSQL 18; tables written: `question_banks`, `question_bank_grants`, `questions`, `question_versions`, `question_options`, `question_accepted_answers`, `audit_logs`; read: `courses`, `users`, `user_roles`, `lecturer_profiles`, `enrollments`, `classes`

**Testing**: Jest unit tests beside the code (real database), Supertest API tests in `backend/test/assessments`, Vitest with React Testing Library for client logic (`*.test.tsx` beside the screens), Playwright journeys in `e2e/tests`

**Target Platform**: as feature 001

**Project Type**: Web application (API + client)

**Performance Goals**: none of its own; lists are paginated and load within the 3-second page load of NFR1

**Constraints**: module `assessments` may depend only on `classes`, `notifications`, `auth`, `policy`, `prisma` (Architecture 3.3); no schema change made by this feature (the question type multiple answers waits for SCR-1, see "Schema change request"); database rules are relied on, not re-implemented; the Admin role alone never reads question content (Constitution II, BR12)

**Scale/Scope**: 14 endpoints, 5 screens, 2 dialogs, 70 tasks (7 of them waited for SCR-1, merged on 28 Nov 2026)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Result |
|---|---|
| I. Requirements come first | Pass. Implements US-3.1 to US-3.3, F3.1 to F3.3, BR17, BR12, ER5 and the answers of 13 and 14 Nov 2026 (`Questions_Human.md` A6, C1 to C6). No `[NEEDS CLARIFICATION]` marker remains. |
| II. The database guards data, the application guards access | Pass. Immutability of approved versions, the state changes, "reviewer is not the author", unique names, one current grant and "revoke once" are left to the constraints and triggers listed below. The service adds what the database does not know: who holds which permission, the Lecturer role of a grantee, the conflict of interest of BR17, and the answer key check at save time (the database checks the key only at approval). The question type multiple answers cannot be stored by the current schema: the change is requested as SCR-1 and made in the SQL scripts by the database owner; nothing here assumes it silently. |
| III. Simplicity first | Pass. No new dependency. One write path for content (insert a new version); no update or delete of versions; changing a permission level is "revoke, then grant". |
| IV. Think before coding | Pass. Assumptions in the spec; decisions and rejected alternatives in research.md; open questions at the end. |
| V. Surgical changes | Pass. Outside `assessments` only: `policy` (one new file, one export), `rule-messages.ts`, the seed, `factories.ts`, `jest.config.ts` (one entry), two `NavLink`s in `AppLayout.tsx` and the route list of `router.tsx`. |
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
├── scripts/seed.ts                        CHANGED: insert the rows above; the interface SeedData gets the new sections
├── jest.config.ts                         CHANGED: collectCoverageFrom also lists src/assessments/answer-key.ts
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
    ├── helpers/factories.ts               CHANGED: createQuestionBank, createBankGrant, createQuestionVersion
    ├── prisma/seed.api-spec.ts            CHANGED: expects the new seed rows
    └── assessments/
        ├── question-banks.api-spec.ts, bank-grants.api-spec.ts
        ├── questions.api-spec.ts, question-review.api-spec.ts, question-archive.api-spec.ts
        └── question-bank-roles.api-spec.ts
frontend/src/
├── app/AppLayout.tsx                      CHANGED: a NavLink "Question banks" in the Admin block (→ /admin/question-banks) and one in the other block, shown in the Lecturer view only (→ /question-banks); breadcrumb texts
├── app/router.tsx                         CHANGED: adds the routes exported by features/assessments/routes.tsx (the router is written by hand)
└── features/assessments/
    ├── routes.tsx                         NEW (this feature creates the folder): the routes below
    ├── api.ts                             types of contracts/api.md and data hooks
    ├── QuestionBanksAdminPage.tsx         Admin: list, "New bank"
    ├── CreateBankDialog.tsx, BankGrantsDialog.tsx
    ├── MyQuestionBanksPage.tsx            Lecturer: banks with my permission
    ├── QuestionBankPage.tsx               question list of one bank
    ├── QuestionEditorPage.tsx             new question / new version
    ├── AnswerKeyFields.tsx                the key fields per question type
    ├── QuestionPage.tsx                   versions of one question; Approve, Retire, Archive
    └── BankGrantsDialog.test.tsx, MyQuestionBanksPage.test.tsx, AnswerKeyFields.test.tsx,
        QuestionBankPage.test.tsx, QuestionPage.test.tsx      client unit tests
e2e/
├── helpers/seed.ts                        CHANGED: names of the Sprint 2 seed rows (the file is created by 003 T006, open on 22 Nov 2026)
└── tests/question-bank-access.spec.ts, question-authoring.spec.ts, question-review.spec.ts, question-archive.spec.ts
```

**Structure Decision**: inside the existing module `assessments` and the client folder `features/assessments` (shared with feature 006, which adds its own files). The permission check lives in `policy`, because features 006 and 007 need it too and `policy` is the module every feature may depend on.

## Design decisions

### D1. Design classes and operations

Class Diagram 2 gives the domain operations `QuestionBank.grantAccess(lecturer, permission)`, `BankGrant.revoke()`, `Question.addVersion()`, `QuestionVersion.approve(reviewer)`, `QuestionVersion.retire()`. The solution classes of this feature (not yet drawn; to be added to the Sprint 2 design class diagram):

| Class | File | Operations |
|---|---|---|
| `QuestionBanksController` | `question-banks.controller.ts` | `list(query)`, `create(dto)`, `get(bankId)`, `listGrants(bankId)`, `grant(bankId, dto)`, `revokeGrant(bankId, grantId)` |
| `QuestionBanksService` | `question-banks.service.ts` | `list(user, query)`, `create(dto, actor)`, `get(bankId, user)`, `listGrants(bankId)`, `grantAccess(bankId, lecturerId, permission, actor)`, `revokeGrant(bankId, grantId, actor)` |
| `QuestionsController` | `questions.controller.ts` | `list(bankId, query)`, `create(bankId, dto)`, `get(questionId)`, `addVersion(questionId, dto)`, `archive(questionId)`, `approve(versionId)`, `retire(versionId)` |
| `QuestionsService` | `questions.service.ts` | `listForBank(bankId, user, query)`, `create(bankId, dto, actor)`, `get(questionId, user)`, `addVersion(questionId, dto, actor)`, `archive(questionId, actor)`, `approve(versionId, reviewer)`, `retire(versionId, actor)` |
| `BankPolicy` | `backend/src/policy/bank-policy.service.ts` | `permissionOf(user, bankId)`, `require(user, bankId, minimum)`, `hasGrantInCourse(userId, courseId)` |
| `MyQuestionBanksPage`, `QuestionBankPage`, `QuestionEditorPage`, `QuestionPage`, `QuestionBanksAdminPage` | `frontend/src/features/assessments/` | screens |

`archive` implements story 5 (decided 14 Nov 2026); Class Diagram 2 shows `Question.archive()` and `archivedAt` since the Sprint 2 revision of the diagrams (24 Nov 2026).

### D2. Bank permission check (`BankPolicy`)

- `permissionOf(user, bankId): 'use' | 'author' | 'manage' | null`: null when the user does not hold LECTURER; otherwise the `permission` of the row of `question_bank_grants` with that `bank_id`, `lecturer_id = user.id` and `revoked_at IS NULL`, or null.
- `require(user, bankId, minimum)`: throws `notAllowed()` when `permissionOf` is null or lower than `minimum` in the order use < author < manage; returns the permission otherwise. A bank that does not exist gives the same 403.
- `hasGrantInCourse(userId, courseId): boolean`: the user has a current grant on any bank of that course. Not used here; feature 007 calls it before an attempt starts (BR17).
- One indexed read per request (`uq_question_bank_grants_active`). Nothing is cached, so a revocation works on the next request (SC-006).

### D3. Who may call what

- Create bank, list all banks: `@Roles('ADMIN')`. List grants, grant, revoke: the Admin role or `BankPolicy.require(user, bankId, 'manage')` (FR-011, decided 13 Nov 2026; details in "Decisions of 13 Nov 2026" below).
- `GET /api/question-banks?mine=true`: `@Roles('LECTURER')`: banks with a current grant of the caller.
- `GET /api/question-banks/:bankId`: Admin (bank data only) or `permissionOf` not null.
- Questions: `BankPolicy.require(user, bankId, 'use')` to read, `'author'` to create a question or a version and to archive a question, `'manage'` to approve or retire. For `questionId` and `versionId` the service loads the bank id first; unknown id → 403, like a foreign bank.
- An Admin without the Lecturer role gets 403 on every question endpoint (BR12). 404 is answered only to the Admin, for an unknown bank id on the bank and grant endpoints.

### D4. Banks and grants (`QuestionBanksService`)

- `create(dto, actor)`: the course must exist (else 400 `validation_failed`) and not be archived (409 `course_archived`, the code of feature 003); insert with `created_by`. `uq_question_banks_course_name` decides the name.
- `grantAccess(bankId, lecturerId, permission, actor)`, one transaction:
  1. the target user has an active account, an active LECTURER role and a row in `lecturer_profiles`, else 409 `lecturer_role_required` (the code of feature 003 for the same situation; the check of feature 003 is private to `ClassesService`, so this service makes its own with `UsersService.getActiveRoles` of `auth` and one read of `lecturer_profiles`);
  2. the target has no `enrollments` row with `status = 'active'` in a class of the bank's course, else 409 `grant_conflict_of_interest` (FR-007);
  3. insert `question_bank_grants` (`granted_by = actor.id`; `granted_at` by the database default);
  4. insert the audit row `question_bank.grant`.
  A second current grant for the same lecturer and bank is refused by `uq_question_bank_grants_active`.
- `revokeGrant(bankId, grantId, actor)`: `UPDATE question_bank_grants SET revoked_at = statement_timestamp(), revoked_by = $actor WHERE id = $grantId AND bank_id = $bankId AND revoked_at IS NULL RETURNING …` in one transaction with the audit row `question_bank.revoke`. No row updated: the grant does not exist (404) or is already revoked (409 `question_bank_grants_revoked_once`, the id of the database rule that guards the same fact).
- `listGrants(bankId)`: current grants first, then revoked ones, newest first.
- `searchGrantCandidates(bankId, search)` (added 22 Nov 2026, see "Changes of 22 Nov 2026"): the lecturers who can be offered in the grant dialog: active account, active LECTURER role, a row in `lecturer_profiles`; `search` (2 to 100 characters) matches the full name, the e-mail or the staff code, case-insensitive; at most 20 rows ordered by full name, with `id`, `fullName`, `staffCode`, `email` only. A lecturer who already holds a current grant on the bank is still listed (the dialog shows the grant; a second grant is refused by `uq_question_bank_grants_active`). Same authorization as the other grant endpoints (D3).
- `list(user, query)`: `mine=true` → banks with a current grant of the caller, with `myPermission`; otherwise (Admin) all banks, filter `courseId`, ordered by course code then name.

### D5. Questions and versions (`QuestionsService`)

- `answer-key.ts`:
  - `validateAnswerKey(type, dto)` returns a list of messages (empty = valid). `single_choice`: 2 to 10 `options`, each `content` 1 to 5,000 characters after trimming, exactly one `isCorrect`. `multiple_choice` (only after SCR-1): 2 to 5 `options` with the same `content` rule, at least one `isCorrect`; all of them may be correct. `true_false`: `correctAnswer` is a boolean. `fill_blank`: 1 to 20 `acceptedAnswers`, each 1 to 500 characters and not only white space, no two equal; `caseSensitive` and `normalizeWhitespace` are booleans (defaults false and true). Fields of another type must be absent. A non-empty list → 400 `validation_failed`.
  - `toKeyRows(type, dto)` returns the rows to insert: options with `position` 1..n in the order given; for `true_false` the two options `{1, 'True'}` and `{2, 'False'}` with `is_correct` from `correctAnswer`; accepted answers as given (not trimmed, not lower-cased: the matching rules are applied by grading, feature 008).
- `create(bankId, dto, actor)`, one transaction: insert `questions` (`topic`, `created_by`); insert `question_versions` (`version_no = 1`, `question_type`, `prompt`, `feedback`, `case_sensitive`, `normalize_whitespace`, `created_by`; `status` stays the default `draft`); insert the key rows.
- `addVersion(questionId, dto, actor)`, one transaction: the question has `archived_at` set → 409 `question_archived`; read the type of version 1; `validateAnswerKey` with that type; insert the version with `version_no = (SELECT max(version_no) + 1 …)`; insert the key rows. Two saves at once: the second fails on `uq_question_versions_no` → 409 with the message "Another version of this question was just saved. Reload and try again." No existing row is updated or deleted by this feature, except the two state changes and the archiving below.
- `approve(versionId, reviewer)`: `BankPolicy.require(reviewer, bankId, 'manage')`; the question is archived → 409 `question_archived` (story 5, not built in Sprint 2); the version is not a draft → 409 `question_versions_status_transition` (as built: the state is reported first, also to the author of the version, AC-005-US3-04); `created_by = reviewer.id` → 409 `ck_question_versions_reviewer_not_author` (the id of the constraint that guards the same fact, so the client sees one code whichever layer refuses); then `UPDATE question_versions SET status = 'approved', reviewed_by = $1, reviewed_at = statement_timestamp() WHERE id = $2 AND status = 'draft' RETURNING …`. No row updated → 409 `question_versions_status_transition`. The trigger re-checks the answer key (`question_versions_answer_key`).
- `retire(versionId, actor)`: `require(..., 'manage')`; one transaction: `UPDATE … SET status = 'retired' WHERE id = $1 AND status = 'approved' RETURNING question_id, version_no`; no row updated → 409 `question_versions_status_transition` and no audit row; else the audit row `question_version.retire` (D6) with the bank id loaded for the permission check. (Audit row decided 5 Dec 2026, G19.)
- `archive(questionId, actor)` (story 5): `require(..., 'author')`; `UPDATE questions SET archived_at = statement_timestamp() WHERE id = $1 AND archived_at IS NULL RETURNING …` in one transaction with the audit row `question.archive`; no row updated → 409 `question_archived`. The update is allowed by the database: `questions_immutable` freezes only `bank_id`. Nothing else is written: the versions keep their state and no `assessment_items` row is touched, so assessments that use the question are unchanged. There is no restore and no delete. The check in `addVersion` and the archiving take no lock on each other; a version saved in the same instant can end up as a draft of the archived question, which is harmless because such a draft can be neither approved nor selected.
- `listForBank(bankId, user, query)` and `get(questionId, user)`: with the permission `use`, only versions with `status = 'approved'` are returned and a question without one is not listed (403 for `get`). With `author` or `manage`, all versions. Filters: `search` (case-insensitive contains on `topic` and on the prompt of the newest visible version), `type`, `hasApproved`, `archived`. Questions with `archived_at` set are left out of the list unless `archived=true`, which lists only them; so the list that feature 006 reads (`hasApproved=true`) never offers an archived question. `get` answers for an archived question as for any other and returns `archivedAt`. Ordered by question creation time, newest first.
- The state changes use the database clock inside the statement (`statement_timestamp()`), so no time comes from the API process.

### D6. Audit rows

Written with `tx.audit_logs.create` in the same transaction as the change (as features 002 and 003 do):

| `action` | `entity_type` | `entity_id` | Data |
|---|---|---|---|
| `question_bank.grant` | `question_bank_grant` | grant id | new: `{ bank_id, lecturer_id, permission }` |
| `question_bank.revoke` | `question_bank_grant` | grant id | old: `{ bank_id, lecturer_id, permission }` |
| `question.archive` | `question` | question id | new: `{ bank_id }` |
| `question_version.retire` | `question_version` | version id | old: `{ status: 'approved' }`; new: `{ status: 'retired', bank_id, question_id, version_no }` |

Approval is not written to `audit_logs`: reviewer and time are columns of the version. Archiving and retirement are written, because `questions` has a column for the time of archiving (`archived_at`) but none for the actor, and `question_versions` has no column for who retired a version or when (retirement decided 5 Dec 2026, G19; no schema change). Question content must never be copied into the audit trail (Architecture 6.3 names answer keys among the things never logged): the rows hold ids, the version number and the states only, and no prompt, option, accepted answer or feedback.

### D7. Client

- Routes (`features/assessments/routes.tsx`): `/admin/question-banks` (inside `RequireRole` ADMIN), `/question-banks`, `/question-banks/:bankId`, `/question-banks/:bankId/questions/new`, `/questions/:questionId`, `/questions/:questionId/edit`.
- `QuestionBanksAdminPage`: table (name, course, created), filter by course, "New bank" (`CreateBankDialog`: course from `GET /api/courses`, name, description), row action "Access" (`BankGrantsDialog`: current and past grants; "Grant access" with the lecturer search `GET /api/question-banks/:bankId/grant-candidates?search=` of this feature and a permission select with one line of explanation per level; "Revoke" behind a confirmation that states the consequence).
- `MyQuestionBanksPage`: banks with my permission; empty state "You have no question bank yet. Ask an administrator for access."
- `QuestionBankPage`: table (topic, type, newest version and its state label Draft / Approved / Retired, number of versions), filters (search, type, "Available for assessments", "Archived"), "New question" only with author or manage. With the filter "Archived" the rows carry the label "Archived". Type labels everywhere: `single_choice` "Single choice", `true_false` "True/false", `fill_blank` "Fill in the blank", and after SCR-1 `multiple_choice` "Multiple answers".
- `QuestionEditorPage`: topic, type (select, only for a new question; fixed text for a new version), prompt, feedback, `AnswerKeyFields` for the type; a new version starts from the content of the newest version. Client-side checks mirror `validateAnswerKey`; the server decides. For multiple answers (after SCR-1) `AnswerKeyFields` shows the option rows of single choice with a check box "Correct" on each row instead of the radio button, and the hint "Tick every correct option. A student gets the mark only by ticking exactly these."
- `QuestionPage`: every visible version with its content, key, author, reviewer and dates; "Edit (saves a new version)" with author or manage; "Approve" on a draft with manage, hidden for the author with the hint "Written by you: another lecturer with the manage permission must approve it."; "Retire" on an approved version with manage, behind a confirmation. Every correct option carries the mark "Correct"; a multiple-answers version also shows the note "Full mark only when exactly the marked options are ticked." "Archive" with author or manage, behind the confirmation "This question will no longer be listed or offered for new assessments. Assessments that already use it are not changed. This cannot be undone."; an archived question shows the label "Archived" with the time and none of "Edit", "Approve", "Archive".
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

Must never surface (a defect if they do): `question_versions_initial_status`, `question_versions_author_immutable`, `question_banks_immutable`, `questions_immutable`, `question_bank_grants_immutable`, `question_bank_grants_no_delete`, `ck_question_bank_grants_period`, `ck_question_bank_grants_revoker`, `ck_question_versions_reviewer`, `ck_question_versions_approved`, `uq_question_options_one_correct`, `uq_question_options_position`, `ck_question_options_position`, `uq_question_accepted_answers` (the last four are prevented by `validateAnswerKey`). SCR-1 drops `uq_question_options_one_correct`; from then on a second correct option of a single-choice draft is refused by `validateAnswerKey` at save and by `question_versions_answer_key` at approval.

Errors raised by the application:

| Status | Code | When |
|---|---|---|
| 403 | `not_allowed` | role or bank permission check failed; unknown bank, question or version for a non-Admin |
| 404 | `not_found` | unknown bank or grant id, for the Admin |
| 400 | `validation_failed` | DTO rule; answer key invalid for the type; unknown course id |
| 409 | `course_archived` | new bank for an archived course |
| 409 | `lecturer_role_required` | grantee does not hold the Lecturer role |
| 409 | `grant_conflict_of_interest` | grantee is an active student in a class of the bank's course |
| 409 | `own_grant` | a lecturer with manage revokes their own grant (decided 13 Nov 2026) |
| 409 | `question_archived` | new version, approval or second archiving of an archived question. Message: "This question is archived. It takes no new version and no approval." (Decided 5 Dec 2026, G24) |

## Test approach

| Level | What | Where |
|---|---|---|
| Unit | `validateAnswerKey` and `toKeyRows` per type (valid, each invalid class, boundaries 2/10 options for single choice and 2/5 for multiple answers, an accepted answer of spaces only, 1/20 answers, 500/501 characters); `BankPolicy` per permission level, revoked grant, missing role (real database) ; `QuestionsService` and `QuestionBanksService` | `backend/src/assessments/*.spec.ts`, `backend/src/policy/bank-policy.service.spec.ts` |
| API | every endpoint: allowed case and refused case per role and permission level (Admin, lecturer with manage / author / use / no grant, student, no session); same answer for a foreign and an unknown bank; audit rows; two saves at once; direct database attempts to change an approved version are refused; archiving and what an archived question refuses | `backend/test/assessments/*.api-spec.ts` |
| Client unit | the checks of `AnswerKeyFields` per type; what `BankGrantsDialog`, `MyQuestionBanksPage`, `QuestionBankPage` and `QuestionPage` show per permission and state (rendered with `renderWithProviders`, `shared/api/http` replaced with `vi.mock`, as set up by feature 001) | `frontend/src/features/assessments/*.test.tsx` |
| System | Admin creates a bank and grants access; lecturer writes the three types; second lecturer approves; author cannot approve; retire; archive | `e2e/tests/question-*.spec.ts` |
| Manual | SC-001 and SC-002 with a stopwatch | quickstart.md |

Tests never change the seed bank: each test builds its own course, bank, lecturers and versions with the factories. The Playwright journeys change seed rows; each journey file reloads the seed first (`specs/README.md`, "Data of the journeys").

Client logic (form validation, data hooks, rendering by role or state) is unit-tested with Vitest and React Testing Library in `*.test.tsx` files next to the screens; what a Playwright journey already checks is not repeated there (decided 14 Nov 2026, `Questions_Human.md` E8). The tests of the fourth question type are written with the tasks that are blocked by SCR-1, not before.

## Complexity Tracking

Accepted for the MVP on 22 Nov 2026 (`Questions_Human.md` F13): the data rules below are kept by the application only, although principle II puts data rules in the database. Everything else: no violation.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| An archived question is kept out of new assessments by the application only: the lists of this feature leave it out and feature 006 refuses to add it; `trg_assessment_items_guard` does not read `questions.archived_at` | The decision to archive (C3) came after the schema was fixed | A check in the trigger: one more schema change next to SCR-1, for a rule that only two services write through |

## Schema change request

**SCR-1: question type "multiple answers".** Requested on 14 Nov 2026 because of answer C3; needed by features 005, 007 and 008 (authoring, answering, marking) and read by features 009 and 010 (showing and regrading a multiple-answer response), which all refer to this section instead of repeating it. The change is made by the database owner in the SQL scripts of `database/` and reviewed like every change there; no feature makes it. All names below are a proposal until the change is merged. SCR-1 was made on 24 Nov 2026 with the names proposed here (the SQL scripts of `database/`, the Prisma schema read again from the database, the documents and diagrams of the schema), in a pull request of its own; the names are final when it is merged.

Why it is needed. Checked against `database/01_schema.sql` and `database/02_business_rules.sql` on 14 Nov 2026: the schema can hold neither a version with more than one correct option nor a response with more than one selected option.

| Where | Today |
|---|---|
| `01_schema.sql`, enum `question_type` | `single_choice`, `true_false`, `fill_blank` |
| `01_schema.sql`, index `uq_question_options_one_correct` | UNIQUE (`question_version_id`) WHERE `is_correct`: at most one correct option per version, for every type, already on a draft |
| `02_business_rules.sql` R4, `trg_question_versions_guard`, rule `question_versions_answer_key` | checked at approval, one branch per existing type; a version of a new type would be approved without any check of its key |
| `01_schema.sql`, `responses.selected_option_id` | one option per response; `ck_responses_single_form` allows at most one of `selected_option_id` and `text_answer` |
| `02_business_rules.sql` R8, `trg_responses_guard` | `responses_option_in_version` refuses a selected option only for `fill_blank`; `responses_text_for_fill_blank` refuses a text for every type other than `fill_blank`; `responses_no_delete` forbids deleting a response |

Requested change:

1. **Enum.** Add the value `multiple_choice` to `question_type` (label in the interface: "Multiple answers").
2. **Answer key.** Drop the index `uq_question_options_one_correct`. In rule `question_versions_answer_key` add the branch for `multiple_choice`: at least 2 options, at least 1 correct option, no accepted answer. The branches for `single_choice` and `true_false` already demand exactly one correct option and stay as they are, so no check has to be moved. Consequence to accept: the database no longer stops a draft of those two types from holding two correct options; it stops the approval, and `validateAnswerKey` stops the save.
3. **Selected options of a response.** New table `response_options (attempt_id, assessment_item_id, option_id)`: primary key on the three columns; foreign key (`attempt_id`, `assessment_item_id`) to `responses`; foreign key `option_id` to `question_options (id)`. A guard like `trg_responses_guard`: the attempt is `in_progress` and before its deadline (as `responses_attempt_open`, with the attempt row locked `FOR SHARE`), the option belongs to the question version of the item, and that version is `multiple_choice`. Rows of this table must be deletable while the attempt is open, because a student can untick an option; so `trg_no_delete` is not put on it (unlike `responses`, rule `responses_no_delete`), and insert and delete are both refused once the attempt is finalized. Rule ids of the guard (proposed 23 Nov 2026, named like those of `trg_responses_guard`): `response_options_attempt_open` (a row is inserted or deleted when the attempt is not `in_progress` or its deadline has passed), `response_options_multiple_choice_only` (the question version of the item is not `multiple_choice`), `response_options_option_in_version` (the option is not an option of that version), `response_options_no_update` (a row is inserted or deleted, never changed). The guard checks them in this order. It has no rule "the item belongs to the assessment of the attempt": the foreign key to `responses` gives that, because `responses_item_in_assessment` was checked when the `responses` row was written.
4. **`trg_responses_guard`.** Refuse `responses.selected_option_id` for an item whose version is `multiple_choice` (today the condition of `responses_option_in_version` names only `fill_blank`). The rule id stays `responses_option_in_version`: its condition is widened and no id is added (proposed 23 Nov 2026). `selected_option_id` stays in use for `single_choice` and `true_false`. `text_answer` and `ck_responses_single_form` need no change: a multiple-answers response is a `responses` row with both columns NULL, and it must exist before its option rows.
5. **With the scripts.** `database/tests/smoke_test.sql`: the case that expects `uq_question_options_one_correct` becomes "the approval of a single-choice version with two correct options is refused by `question_versions_answer_key`"; new cases for the key of `multiple_choice` and for `response_options`. `database/LMS_database_design.md`, `database/erd.mmd`, `docs/design/relational-schema.md` with its diagrams, and Class Diagram 2 (the question type, the selected options of a response). After the merge `npm run db:pull` brings the new value and table into `backend/prisma/schema.prisma` (feature 001); `database/setup/app_role.sql` grants on all tables and needs no change.

The check added three things to the first proposal: in point 2, that the "exactly one correct option" check of the two existing types is already in the rule and only its protection of drafts is lost; point 4; and in point 3, that the new table needs deletes.

One point was left for the database owner and feature 007 to settle together: `trg_responses_guard` silently skips an update of `responses` whose `revision` does not increase (a late or repeated autosave). `response_options` has no revision, so the option rows of a response may be replaced only when the `responses` row of the same request was really written, in the same transaction.

Proposal of 23 Nov 2026, built as written on 24 Nov 2026 and to be confirmed by the database owner in the review of the SCR-1 pull request: this rule is kept by feature 007 and the database is not asked to check it. Feature 007 runs the statement that replaces the option rows only when its statement on `responses` returned a row, both in one transaction (its plan, D12), and records the rule in its "Complexity Tracking". Two ways to put the rule into the database were looked at and are not requested: a `revision` column on `response_options` (a second copy of the revision, which the guard would compare with `responses.revision` for every row), and a check that the `responses` row was written by the current transaction (it would read `xmin`, an internal of PostgreSQL, and gives a wrong answer inside a savepoint). What the database guarantees without it: the `responses` row exists before its option rows (the foreign key); the attempt is open for every inserted and deleted row; the `FOR SHARE` lock on the attempt keeps a finalization out until the transaction of the save ends.

Checked and not affected: `03_views.sql` (no view reads question types, options or responses); `trg_answer_key_lock` (freezes options and accepted answers of every non-draft version, whatever the type); rule `question_versions_immutable` (`question_type` is already one of the frozen columns); `trg_assessment_items_guard` (rule `assessment_items_version`: an approved version of a bank of the same course, no type); `trg_regrade_decisions_guard` and `trg_result_item_marks_guard` (versions of the item's question; a mark from 0 to `max_mark`, which all-or-nothing marking satisfies).

What this feature builds now and what waits:

- **Not blocked**: everything for the three existing types, and archiving a question. Archiving uses the existing column `questions.archived_at` and needs no schema change. Tasks T001 to T060.
- **After SCR-1** (merged on 28 Nov 2026, pull request #27; the rest of this point is kept as written before the merge): every task for the fourth type, T061 to T067. Until the change is merged, `questionType` is validated against the three values of the database enum, so a request with `multiple_choice` is answered 400 `validation_failed`, and the client offers the type neither in the type select nor in the type filter. No DTO value, branch or test for the fourth type is merged earlier, so the code never names an enum value that the database does not have.
- This feature never writes `response_options`; feature 007 writes it and features 008, 009 and 010 read it.

Not part of SCR-1: the database does not know archived questions (`trg_assessment_items_guard` does not read `questions.archived_at`). "Not offered for new assessments" is an application rule: this feature leaves archived questions out of its lists, and feature 006 refuses to add an item whose question is archived.

## Open questions

1. **Who grants** (FR-011). Answered on 13 Nov 2026 (A6): see "Decisions of 13 Nov 2026" below.
2. **Question type fixed at creation.** Answered on 14 Nov 2026 (C3): fixed; `addVersion` never takes a type from the request.
3. **Drafts are never deleted.** Answered on 14 Nov 2026 (C2): confirmed; no "Delete draft" action is built.
4. **Existing grant and later enrollment** (BR17). Answered on 14 Nov 2026 (C6): the grant stays and feature 007 refuses the attempt.
5. **Names for the diagrams.** `QuestionBanksController`, `QuestionBanksService`, `QuestionsController`, `QuestionsService` and `BankPolicy` are new; Sequence 4 uses `checkItem()` for the bank check, which becomes `BankPolicy.require` (feature 006). `Question.archive()` is new in Class Diagram 2.
6. **SCR-1 is made in Sprint 2** (decided 22 Nov 2026, F1): one card and one pull request of its own inside plan task 2.5 (Tech Lead and database owner), merged by 27 Nov 2026. Until it is merged the fourth question type cannot be built (T061 to T067), and the names `multiple_choice` and `response_options` can still change. If it is not merged by that date, T061 to T067 and the SCR-1 tasks of features 007 and 008 move to Sprint 3. The limit of 5 options (F4) is checked by the application, like the limit of 10 for single choice; SCR-1 keeps "at least 2 options, at least 1 correct" in the database. The two points SCR-1 had left open (the rule ids of the guard of `response_options`, and when its rows may be replaced) have a proposal since 23 Nov 2026, written in "Schema change request"; the database owner confirms or changes it in the pull request.
7. **Archiving, confirmed by the Product Owner on 22 Nov 2026 (F3)** (spec, Assumptions): "delete" is implemented as archiving; the author permission is enough, also for a question with approved versions; there is no restore.

## Decisions of 13 Nov 2026

Open question 1 is answered (`Questions_Human.md` A6): **a lecturer with manage also grants and revokes.** The three grant endpoints (list, grant, revoke) accept the Admin role or `BankPolicy.require(user, bankId, 'manage')`. A holder of manage cannot revoke the own grant (the bank must keep a way back through the Admin); the conflict-of-interest and lecturer-role checks are unchanged. `QuestionBankPage` shows the grant dialog to holders of manage. The audit row records who granted. Use Case Diagram 2 ("Grant bank permission") needs the lecturer with manage as a second actor when the Sprint 2 diagrams are revised.

## Decisions of 14 Nov 2026

`Questions_Human.md` C1 to C6. C1, C2, C4, C5 and C6 confirm what the draft assumed (open questions 2 to 4 are closed); they change nothing in the design. C3 confirms that the type of a question is fixed and adds two things:

- **A fourth question type, multiple answers** (`multiple_choice`): at least 2 options, at least 1 correct, no accepted answers; `validateAnswerKey` and `toKeyRows` get one more branch (D5), `AnswerKeyFields` shows check boxes instead of the radio button, the question page marks every correct option (D7). The schema cannot store it yet: see "Schema change request". Marking (all or nothing) is feature 008; ticking the options in an attempt is feature 007.
- **Archiving a question**, as the way to "delete" the old question when a new one of another type replaces it: `QuestionsService.archive`, `POST /api/questions/:questionId/archive` for holders of author, the filter `archived` of the question list, the error `question_archived`, the audit row `question.archive` (D3, D5, D6, D7). It uses the existing column `questions.archived_at`.

Also decided on 14 Nov 2026 (E8): the client gets unit tests with Vitest and React Testing Library ("Test approach").

## Changes of 22 Nov 2026 (Sprint 1 as built)

Sprint 1 is on `main` (features 001 to 004). This plan was written before that code existed; the points below bring it in line with the code. The shared list is in `specs/README.md`, "As built after Sprint 1". Nothing here changes a requirement of spec.md.

- **Lecturer search for the grant dialog (correction).** The plan used `GET /api/users?role=LECTURER&search=` of feature 002. As built, that endpoint belongs to `AccountsController`, which is `@Roles('ADMIN')` for the whole account administration, so a lecturer with manage would get 403 and could not grant (decision A6 of 13 Nov 2026). Opening the account list to every lecturer would show more than the dialog needs. This feature therefore gets its own narrow read, `GET /api/question-banks/:bankId/grant-candidates` (contracts/api.md; D4 `searchGrantCandidates`; tasks T068, T069), with the same authorization as the grant endpoints. The Admin dialog uses the same endpoint, so there is one code path. Confirmed by the Tech Lead on 22 Nov 2026 (`Questions_Human.md` F11).
- **Client structure.** `frontend/src/features/assessments/` does not exist yet and the router does not collect feature routes by itself: T018 creates `routes.tsx` and adds its routes to `frontend/src/app/router.tsx`. `AppLayout.tsx` has no menu list: T006 adds two `NavLink`s. The client has no shadcn/ui: the screens use `components/ui`, `shared/ui` and plain HTML form controls.
- **Hooks that exist.** `useCourses` (Admin, `GET /api/courses`) is already in `features/classes/api.ts`. A feature does not import from another feature (`app` → `features/<module>` → `shared`), so T017 writes the small hook of this feature in `features/assessments/api.ts`; it does not copy the lecturer search of `features/classes`, which calls the Admin endpoint.
- **Test factories.** Named `createX(db, options)` like the factories of Sprint 1 (`createQuestionBank`, `createBankGrant`, `createQuestionVersion`). The tests of US4 and US5 that need an `assessment_items` row insert a draft assessment and the item directly, because the factories for assessments come later with 006 T003.
- **Coverage.** `backend/jest.config.ts` collects coverage from `src/**/*.service.ts`, `src/policy/**` and `src/prisma/db-error.ts` with a global threshold of 80 %. `answer-key.ts` is not a service file, so T046 adds it to `collectCoverageFrom`.
- **Journeys.** The Playwright project is not built yet (001 T004 and T056, 002 T016, 003 T006 are open). The journey tasks T010, T023, T036, T056 and T064 start after them; the API and client unit tests do not wait.
- **Screens.** Before T018 the screens of D7 are designed with the skill `evon:ui-ux` and the choice is recorded in `DESIGN.md` (T070; `docs/process/working-with-specs.md`, section 3). The design decides layout and states; fields, labels, messages and who sees which control stay as written in D7.
- **Data model.** One sentence of data-model.md was wrong about who refuses `draft` → `retired`; corrected there. The behaviour of the API is unchanged (409 `question_versions_status_transition`, D5).

## Decisions of 22 Nov 2026 (sprint planning)

`Questions_Human.md`, section F.

- **F1**: SCR-1 in Sprint 2, by 27 Nov 2026 (open question 6).
- **F2**: US4 (retire, T040 to T042, T054) and US5 (archive, T055 to T060) move to Sprint 3; their tasks carry the mark `(Sprint 3)`. `QuestionsService.retire` and `archive`, their two routes and the buttons "Retire" and "Archive" are not built in Sprint 2. Nothing else of this feature depends on them. Tests of other features that need a retired version or an archived question set the row directly (`status = 'retired'`, `archived_at`), which the database allows.
- **F3**: archiving as assumed (open question 7).
- **F4**: multiple answers have 2 to 5 options (D5, contracts/api.md).
- **F10**: no code task before SRS version 2 has the UC numbers (tasks.md, "Format").
- **F11**: the endpoint `grant-candidates` is confirmed.
- **F13**: `validateAnswerKey` refuses an accepted answer that is only white space (D5); the application-only rule about archived questions is recorded in "Complexity Tracking".

## Changes of 1 Dec 2026 (Sprint 2 as built, for the stories carried to Sprint 3)

Stories 4 and 5 are built in Sprint 3 under plan task 3.8. The points below bring the parts of this plan that their tasks rely on in line with the code of Sprint 2 on `main`. Nothing here changes a requirement of spec.md.

- **Order of the checks in `approve` (correction, D5).** The plan had the author check before the state. As built (`questions.service.ts`, `approve`): permission, then the state (409 `question_versions_status_transition`, also to the author of the version), then the author (409 `ck_question_versions_reviewer_not_author`), then the conditional update. Story 5 adds its check directly after the permission check, so an archived question answers `question_archived` whatever the state of the version.
- **Message of `question_archived` (gap).** The plan gave the code without a text, and `ruleRefused(code, message)` needs one. The text is now in "Errors raised by the application". The service keeps it as a local constant, as `assessments.service.ts` does for its own codes. The constant `question_archived` there says "This question is archived and can no longer be added to an assessment." and is used only when an item is added (feature 006); it is not reused here.
- **Filter `archived` (as built).** `ListQuestionsDto` has no field `archived` and the global `ValidationPipe` refuses unknown query fields, so `?archived=true` is answered 400 until T058. `listForBank` does not read `archived_at` yet.
- **Already built.** `archivedAt` in the mappers `toQuestion` and `toQuestionSummary` and in the client types; the label and badge of the state `retired`; `ConfirmActionDialog` for the two confirmations of D7; the factories for assessments (`createAssessment`, `addAssessmentItem`), so the sentence about direct inserts in "Changes of 22 Nov 2026", "Test factories", no longer applies.
- **Role matrix.** `backend/test/assessments/question-bank-roles.api-spec.ts` lists the endpoints built in Sprint 2 in `ENDPOINTS`; T041 and T058 add the routes `retire` and `archive`.
- **Journeys.** Step D1 of the quickstart exists in `e2e/tests/question-review.spec.ts` as a `test.fixme` step; T042 removes the mark. `e2e/tests/question-archive.spec.ts` (T056) does not exist yet.

## Decisions of 5 Dec 2026

`Questions_Human.md`, section G (G19 and G24 concern this feature; both before plan task 3.8).

- **G19, retirement in the audit trail (changed)**: `retire` writes the audit row `question_version.retire` in the same transaction as the state change (D5, D6; data-model.md, `audit_logs`). `entity_type` `question_version`, `entity_id` the version; old `{ status: 'approved' }`, new `{ status: 'retired', bank_id, question_id, version_no }`; no question content. No schema change. A refused retirement writes no row. Spec: AC-005-US4-05 and FR-025. Tasks: T040 gets one case, T041 about one hour more. Feature 012 adds the action to its list of audited changes (area "Question banks") and to its coverage test.
- **G24, message of `question_archived` (kept)**: "This question is archived. It takes no new version and no approval." ("Errors raised by the application"; T057).
