# Implementation Plan: Assessment setup and publishing

**Branch**: `006-assessment-setup` | **Date**: 2026-11-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/006-assessment-setup/spec.md`

## Summary

Fill the second half of the module `assessments` with the messages of Sequence 4: drafts and their items (lecturers of the class), publication (responsible lecturer), approval of midterm and final exams (lead lecturer of the subject group), the exam window (Admin), replacement and cancellation (responsible lecturer). The life cycle, the frozen item set and the approval rules are those of the database (R5 and R6 of `02_business_rules.sql`, the constraints of section 5 of `01_schema.sql`); the services decide who may act and run each state change as one conditional statement inside one transaction. A small `AssessmentPolicy` in `policy` answers "is this user the lead lecturer for this class". The module `notifications` gets its first operation, `NotificationsService.notify`, which writes the notification rows for the students of the class. The client gets the class tab "Assessments", the assessment editor, "Exam approvals" for lead lecturers and "Exam windows" for the Admin.

## Technical Context

**Language/Version**: TypeScript on Node.js 24 LTS (as feature 001)

**Primary Dependencies**: from 001, 002 and 005. Nothing new.

**Storage**: PostgreSQL 18; tables written: `assessments`, `assessment_items`, `assessment_approvals`, `audit_logs`, and through `NotificationsService`: `notification_events`, `notifications`; read: `classes`, `courses`, `departments`, `teaching_assignments`, `enrollments`, `question_versions`, `questions`, `question_banks`, `question_options`, `question_accepted_answers`, `users`; view `v_assessment_totals`

**Testing**: Jest unit tests beside the code (real database), Supertest API tests in `backend/test/assessments`, Playwright journeys in `e2e/tests`

**Target Platform**: as feature 001

**Project Type**: Web application (API + client)

**Performance Goals**: none of its own; pages load within the 3 seconds of NFR1

**Constraints**: `assessments` may depend only on `classes`, `notifications`, `auth`, `policy`, `prisma` (Architecture 3.3); no schema change; publication time and decision times come from the database clock; the Admin never reads items or answer keys

**Scale/Scope**: 16 endpoints, 5 screens, 60 tasks

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Result |
|---|---|
| I. Requirements come first | Pass. Implements US-3.4 to US-3.8, F3.4 to F3.8, BR4, BR16, BR21, ER6, ER7. Three `[NEEDS CLARIFICATION]` items, each with a default in one place of the code (D3 attempt rule, D5 step 3, D9). |
| II. The database guards data, the application guards access | Pass. State changes, "at least one item", "approved before publication", "closed class", the frozen item set, "approved version of the same course", "question once", the window checks and "publisher recorded once" are left to the rules listed below. The service adds who may act, the bank permission for selecting, the one-attempt rule of BR6, and "nothing is edited after publication" for the columns the database leaves open. |
| III. Simplicity first | Pass. No new dependency. No pre-validation engine: publication is one conditional update and the database names the rule that fails; the client shows a readiness list computed from the data it already has. No reorder, no withdrawal of a pending request. |
| IV. Think before coding | Pass. Assumptions in the spec; deviations from Sequence 4 in D1; open questions at the end. |
| V. Surgical changes | Pass. Outside `assessments` only: `policy` (one new file, one export), `notifications` (one service with one operation), `rule-messages.ts`, the seed, `factories.ts`, two menu entries in `AppLayout.tsx`. |
| VI. Goal-driven, test-first work | Pass. Every scenario maps to a test at the end of tasks.md; each endpoint has an allowed and a refused case per role. |

Re-check after design: no violation.

## Project Structure

### Documentation (this feature)

```text
specs/006-assessment-setup/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md, tasks.md
├── contracts/api.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
database/seed/seed-data.json               CHANGED: lead lecturer of department SE, assessments AS1 and AS2 (data-model.md section 6)
backend/
├── scripts/seed.ts                        CHANGED: insert the rows above
├── src/
│   ├── prisma/rule-messages.ts            CHANGED: messages for the rule ids of this feature
│   ├── policy/
│   │   ├── policy.module.ts               CHANGED: provides and exports AssessmentPolicy
│   │   ├── assessment-policy.service.ts   AssessmentPolicy
│   │   └── assessment-policy.service.spec.ts
│   ├── notifications/
│   │   ├── notifications.module.ts        CHANGED: provides and exports NotificationsService
│   │   ├── notifications.service.ts       NotificationsService.notify (write path only; feature 011 adds reading)
│   │   └── notifications.service.spec.ts
│   └── assessments/
│       ├── assessments.module.ts          CHANGED: imports NotificationsModule; controllers and services below
│       ├── assessments.controller.ts      AssessmentsController
│       ├── assessments.service.ts         AssessmentsService: drafts, items, publish, cancel, replace, exam window
│       ├── assessment-approvals.controller.ts   AssessmentApprovalsController
│       ├── assessment-approvals.service.ts      AssessmentApprovalsService: submit, decide, return to draft, list
│       ├── assessment-views.ts            rows → AssessmentSummary, AssessmentDetail, AssessmentItem, ApprovalRequest, ExamWindowRow
│       ├── dto/create-assessment.dto.ts, update-assessment.dto.ts, add-assessment-item.dto.ts, update-assessment-item.dto.ts,
│       │   decide-approval.dto.ts, record-exam-window.dto.ts, cancel-assessment.dto.ts, list-approvals.dto.ts
│       └── *.spec.ts
└── test/
    ├── helpers/factories.ts               CHANGED: makeAssessment, addAssessmentItem, publishAssessment, setDepartmentLeader, makeApprovedExam
    ├── prisma/seed.api-spec.ts            CHANGED: expects the new seed rows
    └── assessments/
        ├── assessment-drafts.api-spec.ts, assessment-items.api-spec.ts, assessment-publish.api-spec.ts
        ├── assessment-approvals.api-spec.ts, exam-windows.api-spec.ts
        ├── assessment-replacement.api-spec.ts, assessment-cancel.api-spec.ts
        └── assessment-roles.api-spec.ts, assessment-audit.api-spec.ts
frontend/src/
├── app/AppLayout.tsx                      CHANGED: menu entries "Exam approvals" (Lecturer view), "Exam windows" (Admin view)
└── features/assessments/
    ├── routes.tsx                         CHANGED: `classRoutes` entry "Assessments"; the routes of D10
    ├── api.ts                             CHANGED: types and hooks of this feature
    ├── ClassAssessmentsPage.tsx           class tab: list, "New assessment"
    ├── AssessmentSettingsForm.tsx         the settings fields (dialog for a new draft, panel in the editor)
    ├── AssessmentEditorPage.tsx           AssessmentEditorPage of Sequence 4: settings, items, totals, actions
    ├── QuestionPickerDialog.tsx           choose a bank, pick approved versions, set marks
    ├── ApprovalHistoryPanel.tsx
    ├── ExamApprovalsPage.tsx              lead lecturer: requests
    ├── ExamReviewPage.tsx                 lead lecturer: read the exam, approve or reject
    ├── ExamWindowsPage.tsx                Admin: exams of a class and their windows
    └── CancelAssessmentDialog.tsx, RecordWindowDialog.tsx
e2e/
├── helpers/seed.ts                        CHANGED: names AS1, AS2
└── tests/assessment-build.spec.ts, assessment-publish.spec.ts, exam-approval.spec.ts, assessment-replace-cancel.spec.ts
```

**Structure Decision**: inside the module `assessments` and the client folder `features/assessments`, next to the files of feature 005. Two services so that neither file grows past about 400 lines: the assessment itself, and the approval requests.

## Design decisions

### D1. Design classes and the messages of Sequence 4

Names of Sequence 4 are kept where they exist.

| Class | Operations of Sequence 4 | Added |
|---|---|---|
| `AssessmentEditorPage` | `createDraft(settings)`, `addItem(questionVersionId, maxMark)`, `publish()` | `saveSettings()`, `changeMarks(itemId, maxMark)`, `removeItem(itemId)`, `submitForApproval()`, `returnToDraft()`, `replace()`, `cancel(reason)` |
| `AssessmentsController` | `create(classId, dto)`, `addItem(assessmentId, dto)`, `publish(assessmentId)` | `listForClass`, `get`, `update`, `updateItem`, `removeItem`, `cancel`, `replace`, `listExamWindows`, `recordExamWindow` |
| `AssessmentsService` | `createDraft(classId, dto, actor)`, `addItem(assessmentId, questionVersionId, maxMark)`, `publish(assessmentId, actor)` | `listForClass`, `get`, `updateDraft`, `updateItem`, `removeItem`, `cancel`, `replace`, `listExamWindows`, `recordExamWindow` |
| `AssessmentApprovalsController` | not drawn | `submit(assessmentId)`, `returnToDraft(assessmentId)`, `list(query)`, `decide(approvalId, dto)` |
| `AssessmentApprovalsService` | not drawn | `submitForApproval(assessmentId, actor)`, `returnToDraft(assessmentId, actor)`, `listForLead(user, query)`, `decide(approvalId, decision, note, actor)` |
| `ClassPolicy` | `isTeaching(actor, classId)`, `isResponsibleLecturer(actor, classId)` | uses `classRoleOf(user, classId)` of feature 002 for "lecturer of the class" |
| `AssessmentPolicy` | not drawn | `isLeadLecturerOfClass(user, classId)`, `ledDepartmentIds(user)` |
| `BankPolicy` (feature 005) | – | `require(user, bankId, 'use')` |
| `NotificationsService` | "NotificationEvent for enrolled students" inside the publish transaction | `notify(tx, event, recipientIds)` |

Deviations from Sequence 4, each for a stated reason:

1. **`addItem` also takes the actor**, because the bank permission of the lecturer is checked (the diagram's `checkItem()`).
2. **`checkItem()` is not a method.** "Version reviewed", "same course" and "question not repeated" are decided by the database when the row is inserted (`assessment_items_version`, `uq_assessment_items_question`); only the bank permission is checked in the service, through `BankPolicy.require`.
3. **`validateForPublication()` is not a method and the approval is not read first.** Publication is one conditional update; the database refuses with the rule that fails (`assessments_have_items`, `ck_assessments_publish_ready`, `ck_assessments_exam_window`, `assessments_need_approval`, `assessments_class_closed`). This is Constitution II: the application does not re-implement the rules. The editor shows a readiness list from the data it already holds (D10).
4. **A refused publication answers 409 with the rule id**, not 422 (the endpoint table under Sequence 4 is an illustration; `specs/README.md` fixes 409 for a business rule).
5. **"Lecturer of the class" is checked with `ClassPolicy.classRoleOf(user, classId)`** (`'responsible'` or `'supporting'`) instead of `isTeaching(actor, classId)`: feature 002 states that access decisions go through an operation that takes the user and so respects a revoked Lecturer role.

### D2. Who may call what

| Caller | Check | May |
|---|---|---|
| Lecturer of the class | `classRoleOf(user, classId)` is `'responsible'` or `'supporting'` | list and read assessments of the class with items and answer keys; create, change a draft and its items; submit for approval; return an approved exam to draft |
| Responsible lecturer | `isResponsibleLecturer(user, classId)` | also publish, replace, cancel |
| Lead lecturer | `AssessmentPolicy.isLeadLecturerOfClass(user, classId)`: the user holds LECTURER and `departments.leader_id = user.id` for the department of the class's course | list approval requests of the led subject groups; read a midterm or final exam that has at least one approval request, with items and answer keys; decide a pending request |
| Admin | role ADMIN | list the midterm and final exams of a class with times and window; record the window. No items |

Refusals follow feature 002: 403 `not_allowed` whether or not the assessment exists; 404 only to a caller who may see the resource (a lecturer of the class for an unknown item id of an assessment they may read; the Admin for an unknown assessment on the window endpoints).

### D3. Drafts (`AssessmentsService`)

- `createDraft(classId, dto, actor)`: lecturer of the class; class `closed` → 409 `assessments_class_closed` (the id of the database rule that refuses publication in a closed class; same fact, earlier moment); insert `assessments` with `created_by`. Defaults `max_attempts = 1`, `score_policy = 'highest'` (database defaults).
- DTO rules (400 `validation_failed`): `title` 1–200 trimmed; `instructions` 0–10,000; `kind`, `purpose`, `scorePolicy` enum values; `openAt`, `closeAt` ISO 8601 with offset, `closeAt > openAt` when both are given; `durationMinutes` integer 1–600; `maxAttempts` integer 1–100; `purpose` midterm or final requires `kind = 'assessed'`; `kind = 'assessed'` requires `maxAttempts = 1` (FR-004; **the one place to change when clarification 1 is answered**). The same rules exist as constraints (`ck_assessments_open_close`, `ck_assessments_duration`, `ck_assessments_max_attempts`, `ck_assessments_exam_is_assessed`); the DTO only gives the earlier, per-field message.
- `updateDraft(assessmentId, dto, actor)`: the cross-field rules above are checked on the merged row; then `updateMany({ where: { id, status: 'draft' }, data: { …, updated_at: now } })` with `now` from `DbClock`. Count 0 → 409 `assessment_not_draft`. The condition in the WHERE clause matters: the database locks only some columns after the draft state (`assessments_config_locked`, `assessments_under_approval_locked`) and leaves title, instructions and times of a published assessment open; the conditional update closes that gap without a race against a publication that runs at the same time.
- `get(assessmentId, user)`: allowed per D2; returns AssessmentDetail with items (each with the QuestionVersion object of feature 005, including the key), totals, approval requests and the window. `listForClass(classId, user)`: lecturer of the class; all states; totals from `v_assessment_totals` (read with `$queryRaw`, because views are not introspected).

### D4. Items (`AssessmentsService`)

- `addItem(assessmentId, questionVersionId, maxMark, actor)`: lecturer of the class; load the version with its question and bank: unknown version, or `BankPolicy.require(actor, bankId, 'use')` fails → `notAllowed()`; insert `assessment_items` (`question_id` of the version, `question_version_id`, `position` = highest position + 1, `max_mark`). The database refuses: not a draft (`assessment_items_locked`), version not approved or of another course (`assessment_items_version`), question already present (`uq_assessment_items_question`), position taken by a parallel insert (`uq_assessment_items_position`).
- `updateItem(assessmentId, itemId, maxMark, actor)` and `removeItem(assessmentId, itemId, actor)`: lecturer of the class; update `max_mark` / delete the row; `assessment_items_locked` refuses outside the draft state. Removing leaves a gap in the positions; the order is unchanged.
- `maxMark`: number > 0, at most 9999.99, at most two decimals (`numeric(6,2)`, `ck_assessment_items_max_mark`). Marks are stored and summed as decimals and sent as JSON numbers.
- The trigger `assessment_items_guard` locks the assessment row `FOR SHARE`; a publication or submission running at the same time waits, so an item is either part of the frozen set or refused.

### D5. Publication (`AssessmentsService.publish(assessmentId, actor)`)

One `prisma.transaction`:

1. Load the assessment; `ClassPolicy.isResponsibleLecturer(actor, class_id)` else `notAllowed()`.
2. `updateMany({ where: { id, status: { in: ['draft', 'approved'] } }, data: { status: 'published', published_by: actor.id, updated_at: now } })`. The trigger sets `published_at` from the database clock and refuses: no item (`assessments_have_items`), midterm or final not approved (`assessments_need_approval`), closed class (`assessments_class_closed`); the constraints refuse missing times or duration (`ck_assessments_publish_ready`) and a missing window of an exam (`ck_assessments_exam_window`). Count 0: the state is `pending_approval` → 409 `assessments_need_approval`; otherwise → 409 `assessments_status_transition`.
3. When `replaces_assessment_id` is set: `updateMany({ where: { id: replaces_assessment_id, status: 'published' }, data: { status: 'cancelled', updated_at: now } })` and the audit row `assessment.cancel` with the reason "Replaced by a corrected assessment" (FR-031; **the one place to remove when clarification 2 is answered "stays open"**).
4. Recipients = `student_id` of the `enrollments` rows of the class with `status = 'active'`; `NotificationsService.notify(tx, { eventType: 'assessment_change', entityType: 'assessment', entityId, payload: { change: 'published', title, classId, openAt, closeAt, replacesAssessmentId }, actorId: actor.id }, recipients)`.
5. Audit row `assessment.publish`.

### D6. Approval (`AssessmentApprovalsService`)

- `submitForApproval(assessmentId, actor)`: lecturer of the class; `open_at`, `close_at` or `duration_minutes` missing → 409 `ck_assessments_publish_ready` (the lead lecturer approves the schedule too, and it cannot be changed after submission); then one transaction: (0) lock the assessment row (`SELECT id FROM assessments WHERE id = $1 FOR UPDATE`); (1) insert `assessment_approvals` (`assessment_id`, `requested_by`; `requested_at` is set by the trigger); (2) `updateMany` `draft` → `pending_approval`, count 0 → 409 `assessments_status_transition`; (3) audit `assessment.submit_for_approval`. The order matters: the trigger of `assessments` requires the pending request to exist (`assessments_need_request`). Step 0 is needed because the insert trigger takes a share lock on the assessment row and the insert then waits on the unique index: without the row lock, two submissions at the same moment would wait for each other and the database would abort one as a deadlock (an error 500 instead of the 409 `uq_assessment_approvals_pending`). It is the only explicit lock of this feature. The database refuses a purpose other than midterm or final (`assessment_approvals_exam_only`), an exam without items (`assessments_have_items`), a second pending request (`uq_assessment_approvals_pending`).
- `decide(approvalId, decision, note, actor)`: load the request, its assessment and class; `AssessmentPolicy.isLeadLecturerOfClass(actor, class_id)` else `notAllowed()` (also for an unknown id); `decision = 'rejected'` requires `note` (DTO). One transaction: (1) `UPDATE assessment_approvals SET status = $decision, decided_by = $actor, decided_at = statement_timestamp(), decision_note = $note WHERE id = $1 AND status = 'pending'`, no row → 409 `assessment_approvals_final`; (2) `updateMany` on the assessment `pending_approval` → `approved` (approval) or `draft` (rejection), count 0 → 409 `assessment_approvals_state`; (3) audit `assessment.approve` or `assessment.reject` (`reason` = the note). The request is decided first because the database accepts a decision only while the exam is pending (`assessment_approvals_state`) and accepts the state `approved` only when the newest request is approved (`assessments_need_approval`). The database also checks the lead lecturer itself (`assessment_approvals_leader`).
- `returnToDraft(assessmentId, actor)`: lecturer of the class; `updateMany` `approved` → `draft`; count 0 → 409 `assessments_status_transition`; audit `assessment.return_to_draft`. The approved request stays in the history; after a new submission the newest request is pending, so the old approval no longer counts.
- A pending request is not withdrawn (spec assumption): the state `pending_approval` leaves only through `decide`.
- `listForLead(user, query)`: requests whose assessment belongs to a class of a course of a department in `AssessmentPolicy.ledDepartmentIds(user)`; filter `status` (default `pending`); newest first. A lecturer who leads no department gets an empty list.

### D7. Exam window (`AssessmentsService.recordExamWindow(assessmentId, dto, actor)`)

- `@Roles('ADMIN')`. DTO: `startsAt`, `endsAt` ISO 8601 with offset, `endsAt > startsAt` (400).
- Load the row (unknown → 404). Purpose not midterm or final → 409 `exam_window_exam_only`. State `published` or `cancelled` → 409 `exam_window_locked`.
- `updateMany({ where: { id, status: { in: ['draft', 'pending_approval', 'approved'] } }, data: { window_starts_at, window_ends_at, window_recorded_by: actor.id, updated_at: now } })` with the audit row `assessment.exam_window` (old and new window) in one transaction. Count 0 → 409 `exam_window_locked`. The constraint `ck_assessments_in_window` refuses a window that does not contain the scheduled times; the same constraint refuses lecturer times outside a recorded window (in `updateDraft`).
- `listExamWindows(classId)`: the midterm and final exams of the class that are not cancelled, as ExamWindowRow (no items). The class id comes from the Admin's class list of feature 003.

### D8. Replacement (`AssessmentsService.replace(assessmentId, actor)`)

Responsible lecturer; state must be `published` (else 409 `assessment_not_published`). One transaction:

1. Insert a new `assessments` row: `class_id`, `title`, `instructions`, `kind`, `purpose`, `open_at`, `close_at`, `duration_minutes`, `max_attempts`, `score_policy`, `window_starts_at`, `window_ends_at`, `window_recorded_by` copied; `replaces_assessment_id` = the original; `created_by` = actor; state `draft` by default. `uq_assessments_replaces` refuses a second replacement; `assessments_replaces_same_class` and `assessments_replaces_cycle` are guarded by the database and cannot occur here.
2. Copy the items whose version has `status = 'approved'` with one `INSERT … SELECT` (same `question_id`, `question_version_id`, `position`, `max_mark`).
3. Audit `assessment.replace`.

Returns the new AssessmentDetail and `skippedItems` (position, topic and version number of the items whose version is no longer approved). The original is untouched until the replacement is published (D5 step 3).

### D9. Cancellation (`AssessmentsService.cancel(assessmentId, reason, actor)`)

Responsible lecturer; DTO `reason` 1–500 characters after trimming. One transaction: read the state; `updateMany({ where: { id, status: <state read> }, data: { status: 'cancelled' } })` when the state is `draft`, `approved` or `published`; state `pending_approval` or `cancelled`, or count 0 → 409 `assessments_status_transition`; audit `assessment.cancel` with the reason; when the state was `published`, notify the active students (`payload.change = 'cancelled'`). Attempts are not touched (**clarification 3: if the answer is "refuse while an attempt runs", add one existence check on `attempts` with `status = 'in_progress'` here**).

### D10. Client

- Routes: `classRoutes` entry `{ path: 'assessments', label: 'Assessments', visible: myRole is 'responsible' or 'supporting' }` → `ClassAssessmentsPage`; `/assessments/:assessmentId/edit` → `AssessmentEditorPage` (breadcrumb back to the class tab); `/exam-approvals` → `ExamApprovalsPage`; `/exam-approvals/:approvalId` → `ExamReviewPage`; `/admin/exam-windows` → `ExamWindowsPage` (inside `RequireRole` ADMIN).
- `ClassAssessmentsPage`: table (title, kind, purpose, state label, opens, closes, questions, total marks), "New assessment" (hidden in a closed class) with `AssessmentSettingsForm`.
- `AssessmentEditorPage`: settings panel (editable in a draft), exam window (read-only), item table with marks and totals, "Add questions" (`QuestionPickerDialog`: my banks through `GET /api/question-banks?mine=true`, questions through `GET /api/question-banks/:bankId/questions?hasApproved=true`, a marks field per pick), `ApprovalHistoryPanel`, and the actions for the state and the viewer's class role: "Publish", "Submit for approval", "Return to draft", "Replace", "Cancel". A readiness list ("Opening and closing time", "Duration", "At least one question", for exams "Exam window" and "Approved by the lead lecturer") is computed in the browser from the assessment data and disables "Publish" with the missing parts named; the server still decides. Outside the draft state the page is read-only with the notice "This assessment is published. Its questions and settings are frozen." (or the matching text for the other states). Times are entered and shown in the browser's time zone and sent with their offset.
- `ExamApprovalsPage`: pending requests (exam, class, course, submitted by, submitted at) and a filter for decided ones. `ExamReviewPage`: the exam read-only with questions and answer keys, "Approve", "Reject" (reason required).
- `ExamWindowsPage`: class select (Admin class list of feature 003), table of exams with times and window, "Record window" (`RecordWindowDialog`).
- Confirmation dialogs state the consequence: publish ("Students of the class will see this assessment. Its questions, marks and settings can no longer be changed."), cancel (reason field), replace.
- Messages of 409 answers are shown where the action was started.

### D11. Notifications (`NotificationsService.notify`)

`notify(tx, event: { eventType, entityType, entityId, payload, actorId }, recipientIds: string[]): Promise<void>` inserts one `notification_events` row and one `notifications` row per distinct recipient (`event_id`, `recipient_id`), inside the caller's transaction. With an empty recipient list nothing is written. Feature 004 left notifications to feature 011; the "Done when" of US-3.6 requires them now, so the write path is created here with the smallest possible surface. Feature 011 (Sprint 3) adds reading, read state and the screen, and may extend this service; features 007 and 009 to 011 call the same operation.

### D12. Audit rows

Written with `tx.audit_logs.create` in the same transaction as the change; `entity_type = 'assessment'`, `entity_id` = the assessment id:

| `action` | Data |
|---|---|
| `assessment.publish` | old `{ status }`, new `{ status: 'published' }` |
| `assessment.submit_for_approval` | new `{ approval_id }` |
| `assessment.approve`, `assessment.reject` | new `{ approval_id, status }`; `reason` = the decision note |
| `assessment.return_to_draft` | old `{ status: 'approved' }`, new `{ status: 'draft' }` |
| `assessment.exam_window` | old and new `{ window_starts_at, window_ends_at }` |
| `assessment.replace` | new `{ replacement_id }` (on the original) |
| `assessment.cancel` | old `{ status }`, new `{ status: 'cancelled' }`; `reason` |

No question content is written to the audit trail.

## Database rules and API errors

Raised by the database, mapped by feature 001 to 409 with `error.code` = rule id; this feature adds the messages to `rule-messages.ts`:

| Rule id | Raised by | Message |
|---|---|---|
| `assessment_items_locked` | add, change, remove item outside the draft state | "The questions of this assessment are fixed. Create a replacement to change them." |
| `assessment_items_version` | add item | "Only an approved question version from a bank of this course can be added." |
| `uq_assessment_items_question` | add item | "This question is already in the assessment." |
| `uq_assessment_items_position` | add item, two at once | "Another question was added at the same moment. Reload and try again." |
| `assessments_have_items` | publish, submit | "The assessment needs at least one question." |
| `ck_assessments_publish_ready` | publish; submit (also raised by the service) | "The assessment needs an opening time, a closing time and a duration." |
| `ck_assessments_exam_window` | publish | "The exam window has not been recorded by an administrator." |
| `ck_assessments_in_window` | change times; record window | "The opening and closing times must lie inside the exam window." |
| `assessments_need_approval` | publish (also raised by the service for a pending exam) | "A midterm or final exam must be approved by the lead lecturer before it is published." |
| `assessments_class_closed` | publish; create (raised by the service) | "The class is closed. Nothing new can be published in it." |
| `assessments_status_transition` | publish, submit, return to draft, cancel in the wrong state (also raised by the service) | "The assessment is not in the right state for this action." |
| `assessment_approvals_exam_only` | submit | "Only midterm and final exams are submitted for approval. This assessment can be published directly." |
| `uq_assessment_approvals_pending` | submit, two at once | "This exam is already waiting for approval." |
| `assessment_approvals_final` | decide (also raised by the service) | "This request has already been decided." |
| `assessment_approvals_state` | decide (also raised by the service) | "The exam is not waiting for approval." |
| `uq_assessments_replaces` | replace | "This assessment already has a replacement." |
| `ck_assessments_exam_is_assessed`, `ck_assessments_open_close`, `ck_assessments_duration`, `ck_assessments_max_attempts`, `ck_assessments_window_order`, `ck_assessment_items_max_mark` | reached only when a value passes the DTO but not the merged row | one message each, same wording as the DTO message |

Must never surface (a defect if they do): `assessments_initial_status`, `assessments_published_once`, `assessments_class_immutable`, `assessments_config_locked`, `assessments_under_approval_locked` (the conditional update on `status = 'draft'` comes first), `assessments_need_request`, `assessments_replaces_same_class`, `assessments_replaces_cycle`, `ck_assessments_not_self_replace`, `ck_assessments_window_pair`, `ck_assessments_published_by`, `ck_assessments_approval_scope`, `assessment_approvals_initial_status`, `assessment_approvals_order`, `assessment_approvals_leader` (the policy check comes first), `assessment_approvals_immutable`, `assessment_approvals_no_delete`, `ck_assessment_approvals_decision`, `ck_assessment_approvals_reject_note`, `assessments_no_delete`.

Errors raised by the application:

| Status | Code | When |
|---|---|---|
| 403 | `not_allowed` | role, class, lead-lecturer or bank check failed; unknown assessment, version or request for a caller who may not see it |
| 404 | `not_found` | unknown item of a readable assessment; unknown assessment on the Admin's window endpoints |
| 400 | `validation_failed` | DTO rule, including "assessed means one attempt" and "rejection needs a reason" |
| 409 | `assessment_not_draft` | change of settings outside the draft state |
| 409 | `assessment_not_published` | replacement of an assessment that is not published |
| 409 | `exam_window_exam_only` | window for an assessment that is not a midterm or final exam |
| 409 | `exam_window_locked` | window change on a published or cancelled exam |

## Test approach

| Level | What | Where |
|---|---|---|
| Unit (real database) | `AssessmentPolicy`; `NotificationsService.notify`; each operation of `AssessmentsService` and `AssessmentApprovalsService`: allowed, refused, the state after | `backend/src/**/*.spec.ts` |
| API | every endpoint: allowed case and refused case per role (responsible, supporting, lecturer of another class, lead lecturer, lecturer who leads another group, student, Admin, no session); every rule id of the table above; frozen content after publication (every change attempted); notification and audit rows; two parallel requests: add item against publish, two submissions, two decisions | `backend/test/assessments/*.api-spec.ts` |
| System | build and publish a quiz; midterm: window, submit, reject with reason, resubmit, approve, publish; replace and cancel | `e2e/tests/*.spec.ts` |
| Manual | SC-001 with a stopwatch | quickstart.md |

Tests never change the seed assessments: each test builds its own department with a lead lecturer, course, class, lecturers, students, bank and approved versions with the factories. The Playwright journeys run on a freshly loaded seed.

## Complexity Tracking

No violation of the constitution; nothing to justify.

## Open questions

1. **One attempt for assessed activities** (clarification 1): implemented as a DTO rule (D3).
2. **Publishing a replacement cancels the original** (clarification 2): implemented (D5 step 3).
3. **Running attempts when an assessment is cancelled** (clarification 3): not touched (D9).
4. **US-3.5 is "Could" but required by the schema** to publish a midterm or final exam (`ck_assessments_exam_window`). If the story is dropped, US-3.7 ends at the state "approved" in the sprint review. The Product Owner should raise US-3.5 to the priority of US-3.7 or accept this.
5. **A cancelled replacement blocks a second replacement** of the same original (`uq_assessments_replaces`). Not solved in the MVP; the client warns in the cancel dialog of a replacement draft.
6. **No lead lecturer set for a subject group**: requests stay pending. The seed sets L3 as lead lecturer of department SE; there is no screen for it.
7. **`NotificationsService`** is created here although the module belongs to feature 011. The owner of 011 should confirm the signature of `notify`.
8. **Edits after publication** (title, times) are refused by the service although the database would allow them. If rescheduling a published assessment is wanted, it needs its own story (record the decision, notify students, keep existing attempt deadlines).
9. **Names for the diagrams**: see D1. Sequence 4 should replace `checkItem()` and `validateForPublication()` by the database rules, show `BankPolicy` and `NotificationsService` as lifelines, and change 422 to 409.
