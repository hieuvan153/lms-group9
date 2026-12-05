# API Contract: Assessment setup and publishing

Conventions (prefix `/api`, envelope, status codes, pagination) are in `specs/README.md`. Sessions, roles, CSRF and the common answers 401 `unauthenticated`, 403 `csrf_token_invalid`, 403 `password_change_required` and 400 `validation_failed` come from features 001 and 002 and are not repeated per endpoint. A business rule answers 409 with the rule id as `error.code` (plan.md lists them with their messages).

Who may call:

- **Class lecturer**: `ClassPolicy.classRoleOf(user, classId)` is `'responsible'` or `'supporting'` for the class of the assessment.
- **Responsible lecturer**: `ClassPolicy.isResponsibleLecturer(user, classId)`.
- **Lead lecturer**: `AssessmentPolicy.isLeadLecturerOfClass(user, classId)`: the user holds LECTURER and leads the department of the class's course.
- **Admin**: role ADMIN.

Everyone else gets 403 `not_allowed`, also when the assessment, item or request does not exist. Students never call an endpoint of this feature (their endpoints are feature 007).

## Shared objects

**AssessmentSummary**: `{ id, classId, title, kind: 'practice' | 'assessed', purpose: 'weekly_quiz' | 'midterm' | 'final' | 'other', status: 'draft' | 'pending_approval' | 'approved' | 'published' | 'cancelled', openAt: string | null, closeAt: string | null, durationMinutes: number | null, maxAttempts, scorePolicy: 'highest' | 'latest', itemCount, maxTotal, replacesAssessmentId: string | null, replacedByAssessmentId: string | null, publishedAt: string | null }`

`replacesAssessmentId` and `replacedByAssessmentId` are ids only. The client shows the title of the linked assessment by reading it with `GET /api/assessments/:assessmentId` (decided 5 Dec 2026, G22).

**AssessmentDetail**: AssessmentSummary plus

| Field | Type |
|---|---|
| `instructions` | string \| null |
| `examWindow` | `{ startsAt, endsAt, recordedBy: { id, fullName } } \| null` |
| `createdBy`, `publishedBy` | `{ id, fullName }` (`publishedBy` null until published) |
| `createdAt`, `updatedAt` | string |
| `items` | AssessmentItem[] ordered by `position`: the order set by the lecturer, used in every lecturer view, in reviews and in exports. Students get a shuffled order from feature 007 |
| `approvals` | ApprovalRequest[] newest first (empty unless midterm or final) |
| `myClassRole` | `'responsible' \| 'supporting' \| null` (null for the lead lecturer without an assignment) |
| `canDecideApproval` | boolean: the caller is the lead lecturer and the assessment is `pending_approval` (false for a withdrawn exam) |

**AssessmentItem**: `{ id, position, maxMark, question: { id, topic, questionType }, version: QuestionVersion }`. `QuestionVersion` is the object of feature 005 (with options, correct option, accepted answers and matching rules). `questionType` is a question type of feature 005: `single_choice`, `true_false`, `fill_blank`, and `multiple_choice` once SCR-1 (`specs/005-question-bank/plan.md`) is merged; nothing in this feature depends on the type.

**ApprovalRequest**: `{ id, assessment: { id, title, purpose, class: { id, classCode }, course: { id, code, title } }, requestedBy: { id, fullName }, requestedAt, status: 'pending' | 'approved' | 'rejected', withdrawn: boolean, decidedBy: { id, fullName } | null, decidedAt: string | null, decisionNote: string | null }`. `withdrawn` is true when `status` is `pending` and the assessment is not `pending_approval`: the exam was withdrawn from approval and the request waits to be used by the next submission (plan D6). `requestedBy` and `requestedAt` are those of the first submission of that request.

**ExamWindowRow**: `{ assessmentId, title, purpose: 'midterm' | 'final', status, openAt, closeAt, windowStartsAt: string | null, windowEndsAt: string | null, recordedBy: { id, fullName } | null }` (no items, no questions)

Times are ISO 8601 strings with offset (stored in UTC). `maxMark` and `maxTotal` are JSON numbers with at most two decimals.

**Settings in a request**:

| Field | Rule |
|---|---|
| `title` | 1–200 characters after trimming |
| `instructions` | 0–10,000 characters, optional |
| `kind` | `practice` \| `assessed` |
| `purpose` | `weekly_quiz` \| `midterm` \| `final` \| `other`; `midterm` and `final` require `kind = 'assessed'` |
| `openAt`, `closeAt` | optional; when both are present `closeAt` is after `openAt` |
| `durationMinutes` | optional; integer 1–600 |
| `maxAttempts` | optional, default 1; integer 1–100; must be 1 when `kind = 'assessed'` (every midterm and final exam is assessed, so an exam always has exactly 1 attempt); free within 1–100 when `kind = 'practice'` |
| `scorePolicy` | optional, default `highest`; `highest` \| `latest`; must be `highest` when `kind = 'practice'` |

The two rules on `maxAttempts` and `scorePolicy` are checked on the stored row merged with the request, so a PATCH that changes only `kind` can be refused by them (400 `validation_failed`).

## Drafts and items (`AssessmentsController`)

| Method and path | Who | Request | Success | Errors |
|---|---|---|---|---|
| POST `/api/classes/:classId/assessments` | Class lecturer | Body: the settings; `title`, `kind`, `purpose` required | 201 AssessmentDetail (`status` `draft`, no items) | 403; 409 `assessments_class_closed` (closed class) |
| GET `/api/classes/:classId/assessments` | Class lecturer | Query: `status` (optional), `page`, `limit` | 200 AssessmentSummary[], newest first; `meta` | 403 |
| GET `/api/assessments/:assessmentId` | Class lecturer; Lead lecturer when the assessment is a midterm or final exam with at least one approval request | – | 200 AssessmentDetail | 403 |
| PATCH `/api/assessments/:assessmentId` | Class lecturer | Body: any of the settings | 200 AssessmentDetail | 403; 409 `assessment_not_draft`; 409 `ck_assessments_in_window` (times outside the exam window) |
| POST `/api/assessments/:assessmentId/items` | Class lecturer with a bank permission (use or higher) on the bank of the version | Body: `questionVersionId` (UUID), `maxMark` (number > 0, ≤ 9999.99, at most two decimals) | 201 AssessmentItem, placed after the existing items | 403 (no class role, unknown version, or no permission on its bank); 409 `question_archived` (the question was archived, feature 005); 409 `assessment_items_locked`; 409 `assessment_items_version`; 409 `uq_assessment_items_question`; 409 `uq_assessment_items_position` |
| PATCH `/api/assessments/:assessmentId/items/:itemId` | Class lecturer | Body: `maxMark` | 200 AssessmentItem | 403; 404 unknown item; 409 `assessment_items_locked`; 409 `assessment_items_version` (the version of this item was retired since) |
| PUT `/api/assessments/:assessmentId/items/order` | Class lecturer | Body: `itemIds` (UUID[], every item of the assessment exactly once, in the new order) | 200 AssessmentItem[] in the new order, with the positions 1 to n | 400 (empty list, an id twice); 403; 409 `assessment_items_changed` (the list is not exactly the items of the assessment); 409 `assessment_items_locked` (not a draft); 409 `assessment_items_version` (the draft holds an item whose version was retired since; remove it first); 409 `uq_assessment_items_position` (an item was added at the same moment) |
| DELETE `/api/assessments/:assessmentId/items/:itemId` | Class lecturer | none | 204 | 403; 404 unknown item; 409 `assessment_items_locked` |

## Publication, replacement, cancellation (`AssessmentsController`)

| Method and path | Who | Request | Success | Errors |
|---|---|---|---|---|
| POST `/api/assessments/:assessmentId/publish` | Responsible lecturer | none | 200 AssessmentDetail (`status` `published`, `publishedBy`, `publishedAt`). When the assessment is a replacement, its original is cancelled in the same step, with the same consequence for attempts in progress as a cancellation | 403; 409 `assessments_have_items`; 409 `ck_assessments_publish_ready`; 409 `ck_assessments_exam_window`; 409 `assessments_need_approval`; 409 `assessments_class_closed`; 409 `assessments_status_transition` (already published or cancelled) |
| POST `/api/assessments/:assessmentId/replacement` | Responsible lecturer | none | 201 `{ assessment: AssessmentDetail, skippedItems: [{ position, topic, versionNo }] }`: a new draft with `replacesAssessmentId` set. Built in Sprint 3 (plan task 3.6); until then the route answers 404 | 403; 409 `assessments_class_closed` (the class is closed; decided 5 Dec 2026, G21); 409 `assessment_not_published` "Only a published assessment can be replaced." (decided 5 Dec 2026, G24); 409 `uq_assessments_replaces` |
| POST `/api/assessments/:assessmentId/cancel` | Responsible lecturer | Body: `reason` (1–500 characters after trimming) | 200 AssessmentDetail (`status` `cancelled`). Never refused because attempts are in progress; feature 007 cancels them | 403; 409 `assessments_status_transition` (pending approval: withdraw it first; or already cancelled) |

## Approval of midterm and final exams (`AssessmentApprovalsController`)

| Method and path | Who | Request | Success | Errors |
|---|---|---|---|---|
| POST `/api/assessments/:assessmentId/approval-requests` | Class lecturer | none | 201 ApprovalRequest (`status` `pending`, `withdrawn` false); the assessment is `pending_approval`. After a withdrawal the request returned is the earlier one, used again (same `id`, `requestedBy`, `requestedAt`) | 403; 409 `assessment_approvals_exam_only`; 409 `assessments_have_items`; 409 `ck_assessments_publish_ready` (times or duration missing); 409 `assessments_status_transition` (not a draft); 409 `uq_assessment_approvals_pending` (already pending) |
| POST `/api/assessments/:assessmentId/withdraw-from-approval` | Class lecturer | none | 200 AssessmentDetail (`status` `draft`; the request in `approvals` has `withdrawn` true) | 403; 409 `assessments_status_transition` (not pending approval, also when the lead lecturer decided first) |
| POST `/api/assessments/:assessmentId/return-to-draft` | Class lecturer | none | 200 AssessmentDetail (`status` `draft`) | 403; 409 `assessments_status_transition` (not approved) |
| GET `/api/assessment-approvals` | any user with the role LECTURER | Query: `status` (`pending` default, `approved`, `rejected`, `all`), `page`, `limit` | 200 ApprovalRequest[] of the subject groups the caller leads, newest first; `meta`. A `pending` request is listed only while its assessment is `pending_approval`; a withdrawn request is listed under no filter. Empty for a lecturer who leads no subject group | – |
| POST `/api/assessment-approvals/:approvalId/decision` | Lead lecturer | Body: `decision` (`approved` \| `rejected`), `note` (0–2,000 characters; required for `rejected`) | 200 ApprovalRequest; the assessment is `approved`, or `draft` after a rejection | 403; 409 `assessment_approvals_final`; 409 `assessment_approvals_state` (the exam is not pending approval, for example withdrawn) |

## Exam window (`AssessmentsController`)

| Method and path | Who | Request | Success | Errors |
|---|---|---|---|---|
| GET `/api/classes/:classId/exam-windows` | Admin | – | 200 ExamWindowRow[] (not paginated): the midterm and final exams of the class that are not cancelled | 404 unknown class |
| PUT `/api/assessments/:assessmentId/exam-window` | Admin | Body: `startsAt`, `endsAt` (ISO 8601 with offset; `endsAt` after `startsAt`) | 200 ExamWindowRow | 404; 409 `exam_window_exam_only`; 409 `exam_window_locked` (published or cancelled); 409 `ck_assessments_in_window` (the scheduled times lie outside) |

## Examples

Create a draft:

```json
POST /api/classes/0193…/assessments
{ "title": "Week 4 quiz", "kind": "practice", "purpose": "weekly_quiz",
  "openAt": "2026-12-01T08:00:00+07:00", "closeAt": "2026-12-03T22:00:00+07:00",
  "durationMinutes": 20, "maxAttempts": 3, "scorePolicy": "highest" }
```

A refused publication:

```json
{ "success": false, "data": null,
  "error": { "code": "assessments_need_approval",
             "message": "A midterm or final exam must be approved by the lead lecturer before it is published." } }
```

## Side effects other features rely on

- Publication and cancellation of a published assessment write one notification per student with an active enrollment (`event_type` `assessment_change`, `entity_type` `assessment`; `payload.change` = `published` or `cancelled`). Feature 011 shows them. The publication of a replacement writes one notification only, `published` with `payload.replacesAssessmentId` set; feature 011 words it as a replacement, and the original that it cancels gets no `cancelled` notification (decided 5 Dec 2026, G25).
- A published assessment is what feature 007 lists to students and what attempts are started on; its items and their versions are what feature 008 grades against.
- `assessments.status = 'cancelled'` on an assessment that was published, set by the cancel endpoint or by the publication of its replacement, is the signal feature 007 acts on: it refuses to save for the attempts of that assessment (409 `attempt_assessment_cancelled`), answers a submit with the confirmation of the cancelled attempt without submitting anything, and sets its attempts in progress to `cancelled` (C9; details in the plan of feature 007, D11). This feature offers no endpoint for attempts and writes none.
- `assessment_items.position` is the lecturer's order (reorder endpoint above). Features 007 to 010 use it for lecturer views, reviews and exports; the shuffled order of an attempt is derived by feature 007.
- Attempt limits that feature 007 enforces through the database rule `attempts_limit`: 1 for every midterm, final and other assessed assessment, the lecturer's number (1 to 100) for a practice assessment. The score rule of a practice assessment is always `highest` (used by feature 009).
