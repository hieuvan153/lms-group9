# API Contract: Question bank

Conventions (prefix `/api`, envelope, status codes, pagination) are in `specs/README.md`. Sessions, roles, CSRF and the common answers 401 `unauthenticated`, 403 `csrf_token_invalid`, 403 `password_change_required` and 400 `validation_failed` come from features 001 and 002 and are not repeated per endpoint.

Who may call:

- **Admin**: the user holds the role ADMIN. Everyone else: 403 `not_allowed`.
- **Use / Author / Manage**: the user holds the role LECTURER and `BankPolicy.permissionOf(user, bankId)` is at least that level (use < author < manage). Everyone else, including an Admin without the Lecturer role: 403 `not_allowed`, also when the bank, question or version does not exist.

404 `not_found` is answered only to the Admin, on the bank and grant endpoints.

## Shared objects

**QuestionBank**: `{ id, name, description: string | null, course: { id, code, title }, createdAt, myPermission: 'use' | 'author' | 'manage' | null }`

**BankGrant**: `{ id, lecturer: { id, fullName, staffCode, email }, permission: 'use' | 'author' | 'manage', grantedBy: { id, fullName }, grantedAt, revokedBy: { id, fullName } | null, revokedAt: string | null }`

**GrantCandidate**: `{ id, fullName, staffCode, email }`

**QuestionVersion**:

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | |
| `versionNo` | integer | |
| `status` | `'draft' \| 'approved' \| 'retired'` | |
| `questionType` | `'single_choice' \| 'true_false' \| 'fill_blank'` | after SCR-1 (plan.md) also `'multiple_choice'` |
| `prompt` | string | |
| `feedback` | string \| null | |
| `options` | `[{ id, position, content, isCorrect }]` | single choice, true/false and (after SCR-1) multiple answers, ordered by `position`; `isCorrect` is true on exactly one option, for multiple answers on one or more; empty array for fill in the blank |
| `acceptedAnswers` | string[] | fill in the blank; empty array otherwise |
| `caseSensitive`, `normalizeWhitespace` | boolean | meaningful for fill in the blank |
| `author` | `{ id, fullName }` | |
| `createdAt` | string | |
| `reviewer` | `{ id, fullName } \| null` | |
| `reviewedAt` | string \| null | |

**Question**: `{ id, bankId, topic: string | null, questionType, createdAt, archivedAt: string | null, versions: QuestionVersion[] }`, versions newest first. With the permission use, only approved versions are included. `archivedAt` is set when the question was archived (story 5); such a question must not be added to an assessment.

**QuestionSummary**: `{ id, topic, questionType, archivedAt: string | null, versionCount, latestVersion: { id, versionNo, status, promptPreview }, latestApprovedVersion: { id, versionNo, promptPreview } | null }`. `promptPreview` is the first 200 characters of the prompt. With the permission use, `latestVersion` is the newest approved version and `versionCount` counts approved versions.

**Answer key in a request** (exactly the fields of the question type; any other key field → 400):

| Type | Fields | Rules |
|---|---|---|
| `single_choice` | `options: [{ content, isCorrect }]` | 2 to 10 items; `content` 1 to 5,000 characters after trimming; exactly one `isCorrect: true` |
| `multiple_choice` (only after SCR-1; before it the value is refused with 400 as an unknown type) | `options: [{ content, isCorrect }]` | 2 to 5 items; `content` 1 to 5,000 characters after trimming; at least one `isCorrect: true` (all may be true) |
| `true_false` | `correctAnswer: boolean` | required |
| `fill_blank` | `acceptedAnswers: string[]`, `caseSensitive?: boolean` (default false), `normalizeWhitespace?: boolean` (default true) | 1 to 20 answers, each 1 to 500 characters with at least one character that is not white space, no two equal |

## Banks and grants (`QuestionBanksController`)

| Method and path | Who | Request | Success | Errors |
|---|---|---|---|---|
| GET `/api/question-banks` | Admin; with `mine=true`: any user with the role LECTURER | Query: `mine` (`true`, optional), `courseId` (UUID, optional), `page`, `limit` | 200 QuestionBank[]; `meta`. Without `mine`: all banks, ordered by course code then name. With `mine=true`: banks on which the caller holds a current grant, with `myPermission` | 403 without `mine` for a non-Admin |
| POST `/api/question-banks` | Admin | Body: `courseId` (UUID), `name` (1–150 after trimming), `description` (0–2,000, optional) | 201 QuestionBank | 400 unknown course; 409 `course_archived`; 409 `uq_question_banks_course_name` |
| GET `/api/question-banks/:bankId` | Admin; Use | – | 200 QuestionBank (`myPermission` null for an Admin without a grant) | 404 for the Admin; 403 for others |
| GET `/api/question-banks/:bankId/grants` | Admin; Manage | – | 200 BankGrant[] (not paginated): current grants first, then revoked, newest first | 404 |
| GET `/api/question-banks/:bankId/grant-candidates` | Admin; Manage | Query: `search` (2 to 100 characters, required) | 200 GrantCandidate[] (not paginated, at most 20, ordered by full name): lecturers with an active account, an active Lecturer role and a lecturer profile whose full name, e-mail or staff code contains `search` | 404; 400 `validation_failed` |
| POST `/api/question-banks/:bankId/grants` | Admin; Manage | Body: `lecturerId` (UUID), `permission` (`use` \| `author` \| `manage`) | 201 BankGrant | 404; 409 `lecturer_role_required`; 409 `grant_conflict_of_interest`; 409 `uq_question_bank_grants_active` |
| POST `/api/question-banks/:bankId/grants/:grantId/revoke` | Admin; Manage | none | 200 BankGrant with `revokedAt` and `revokedBy` | 404 unknown bank or grant; 409 `question_bank_grants_revoked_once`; 409 `own_grant` (a lecturer with manage revokes their own grant) |

## Questions and versions (`QuestionsController`)

| Method and path | Who | Request | Success | Errors |
|---|---|---|---|---|
| GET `/api/question-banks/:bankId/questions` | Use | Query: `search` (contains, on topic and prompt), `type` (question type), `hasApproved` (`true` \| `false`), `archived` (`true`: only archived questions; left out: only questions that are not archived), `page`, `limit` | 200 QuestionSummary[], newest question first; `meta` | 403 |
| POST `/api/question-banks/:bankId/questions` | Author | Body: `topic` (0–150, optional), `questionType`, `prompt` (1–5,000), `feedback` (0–5,000, optional), and the answer key of the type | 201 Question (one version, `versionNo` 1, `status` `draft`) | 403; 400 invalid key |
| GET `/api/questions/:questionId` | Use on the question's bank | – | 200 Question | 403 (also when the caller has the permission use and the question has no approved version) |
| POST `/api/questions/:questionId/versions` | Author on the question's bank | Body: `prompt`, `feedback` (optional) and the answer key of the question's type. No `questionType` | 201 QuestionVersion (`status` `draft`, next `versionNo`) | 403; 400 invalid key; 409 `question_archived`; 409 `uq_question_versions_no` (another version was saved at the same moment) |
| POST `/api/questions/:questionId/archive` | Author on the question's bank | none | 200 Question with `archivedAt` set; versions unchanged | 403; 409 `question_archived` (already archived) |
| POST `/api/question-versions/:versionId/approve` | Manage on the version's bank, and not the author of the version | none | 200 QuestionVersion (`status` `approved`, `reviewer`, `reviewedAt`) | 403; 409 `question_archived` (the question is archived); 409 `ck_question_versions_reviewer_not_author`; 409 `question_versions_status_transition` (not a draft); 409 `question_versions_answer_key` |
| POST `/api/question-versions/:versionId/retire` | Manage on the version's bank | none | 200 QuestionVersion (`status` `retired`); writes the audit entry `question_version.retire` (decided 5 Dec 2026, G19) | 403; 409 `question_versions_status_transition` (not approved) |

State on 1 Dec 2026 (after Sprint 2): the rows `archive` and `retire`, the query field `archived` and the answer 409 `question_archived` of the rows `versions` and `approve` are built in Sprint 3 (plan task 3.8; tasks T040 to T042 and T054 to T060). Until then the two routes answer 404 and a request with `archived` is answered 400 `validation_failed`. `archivedAt` is already returned and is `null` for every question. When several refusals of `approve` apply, the order is: 403, `question_archived`, `question_versions_status_transition`, `ck_question_versions_reviewer_not_author`, `question_versions_answer_key`.

## Examples

Create a single-choice question:

```json
POST /api/question-banks/0193…/questions
{
  "topic": "Process models",
  "questionType": "single_choice",
  "prompt": "Which process model delivers the system in a series of increments?",
  "options": [
    { "content": "Waterfall", "isCorrect": false },
    { "content": "Incremental development", "isCorrect": true }
  ]
}
```

Create a multiple-answers question (only after SCR-1):

```json
POST /api/question-banks/0193…/questions
{
  "topic": "Scrum",
  "questionType": "multiple_choice",
  "prompt": "Which of these are Scrum events?",
  "options": [
    { "content": "Sprint planning", "isCorrect": true },
    { "content": "Daily Scrum", "isCorrect": true },
    { "content": "Code freeze", "isCorrect": false },
    { "content": "Sprint review", "isCorrect": true }
  ]
}
```

A refused approval:

```json
{ "success": false, "data": null,
  "error": { "code": "ck_question_versions_reviewer_not_author",
             "message": "The author of a version cannot approve it. Another lecturer with the manage permission must review it." } }
```

## Used by other features

- Feature 006 lists selectable versions with `GET /api/question-banks/:bankId/questions?hasApproved=true` and reads other approved versions with `GET /api/questions/:questionId`. The list leaves archived questions out. The database does not: when an item is added, feature 006 must itself refuse a version whose question has `archived_at` set (rule `assessment_items_version` checks only "approved" and "same course").
- After SCR-1, features 006, 007 and 008 meet versions of the type `multiple_choice`, whose `options` can have several correct ones. What the student sends and how it is marked is in features 007 and 008.
- Features 006 and 007 call `BankPolicy` (module `policy`) in the API; it has no endpoint.
