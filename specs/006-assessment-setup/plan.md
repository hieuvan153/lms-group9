# Implementation Plan: Assessment setup and publishing

**Branch**: `006-assessment-setup` | **Date**: 2026-11-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/006-assessment-setup/spec.md`

**Status**: Approved by the Product Owner and the Tech Lead on 24 Nov 2026, together with the specification. A later change of this plan is made by pull request and named in a dated section at its end.

## Summary

Fill the second half of the module `assessments` with the messages of Sequence 4: drafts and their items with their order (lecturers of the class), publication (responsible lecturer), approval of midterm and final exams (lead lecturer of the subject group) with withdrawal by the lecturers of the class, the exam window (Admin), replacement and cancellation (responsible lecturer). The answers of 14 Nov 2026 (C7 to C14) are applied; the section "Decisions of 14 Nov 2026" at the end lists what they changed. The life cycle, the frozen item set and the approval rules are those of the database (R5 and R6 of `02_business_rules.sql`, the constraints of section 5 of `01_schema.sql`); the services decide who may act and run each state change as one conditional statement inside one transaction. A small `AssessmentPolicy` in `policy` answers "is this user the lead lecturer for this class". The module `notifications` gets its first operation, `NotificationsService.notify`, which writes the notification rows for the students of the class. The client gets the class tab "Assessments", the assessment editor, "Exam approvals" for lead lecturers and "Exam windows" for the Admin.

## Technical Context

**Language/Version**: TypeScript on Node.js 24 LTS (as feature 001)

**Primary Dependencies**: from 001, 002 and 005. Nothing new.

**Storage**: PostgreSQL 18; tables written: `assessments`, `assessment_items`, `assessment_approvals`, `audit_logs`, and through `NotificationsService`: `notification_events`, `notifications`; read: `classes`, `courses`, `departments`, `teaching_assignments`, `enrollments`, `question_versions`, `questions`, `question_banks`, `question_options`, `question_accepted_answers`, `users`; view `v_assessment_totals`

**Testing**: Jest unit tests beside the code (real database), Supertest API tests in `backend/test/assessments`, Vitest with React Testing Library for the client logic (`*.test.tsx` beside the code in `frontend/src/features/assessments/`), Playwright journeys in `e2e/tests`

**Target Platform**: as feature 001

**Project Type**: Web application (API + client)

**Performance Goals**: none of its own; pages load within the 3 seconds of NFR1

**Constraints**: `assessments` may depend only on `classes`, `notifications`, `auth`, `policy`, `prisma` (Architecture 3.3); no schema change; publication time and decision times come from the database clock; the Admin never reads items or answer keys

**Scale/Scope**: 18 endpoints, 5 screens, 73 tasks (6 of them, story 5, moved to Sprint 3)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Result |
|---|---|
| I. Requirements come first | Pass. Implements US-3.4 to US-3.8, F3.4 to F3.8, BR4, BR16, BR21, ER6, ER7. No `[NEEDS CLARIFICATION]` item is left: the three of the first draft were answered on 14 Nov 2026 (C7, C8, C9). The assumptions the spec listed were confirmed on 22 Nov 2026 (F5, F6, F7). |
| II. The database guards data, the application guards access | Pass. State changes, "at least one item", "approved before publication", "closed class", the frozen item set, "approved version of the same course", "question once", the window checks and "publisher recorded once" are left to the rules listed below. The service adds who may act, the bank permission for selecting, the attempt and score rules of BR6 and C7, and "nothing is edited after publication" for the columns the database leaves open. Cancelling attempts in progress is left to `attempts` (feature 007): `assessments` does not depend on it. |
| III. Simplicity first | Pass. No new dependency. No pre-validation engine: publication is one conditional update and the database names the rule that fails; the client shows a readiness list computed from the data it already has. Reordering (C14) is three statements in one transaction and two buttons per row, without a drag-and-drop library; withdrawal (C12) is one state change that uses the existing request row again, without a new table, state or column. |
| IV. Think before coding | Pass. Assumptions in the spec; deviations from Sequence 4 in D1; open questions at the end. |
| V. Surgical changes | Pass. Outside `assessments` only: `policy` (one new file, one export), `notifications` (one service with one operation), `rule-messages.ts`, the seed, `factories.ts`, two `NavLink`s in `AppLayout.tsx` and the route lists of `router.tsx`. |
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
│       ├── assessments.service.ts         AssessmentsService: drafts, items and their order, publish, cancel, replace, exam window
│       ├── assessment-approvals.controller.ts   AssessmentApprovalsController
│       ├── assessment-approvals.service.ts      AssessmentApprovalsService: submit, withdraw, decide, return to draft, list
│       ├── assessment-views.ts            rows → AssessmentSummary, AssessmentDetail, AssessmentItem, ApprovalRequest, ExamWindowRow
│       ├── dto/create-assessment.dto.ts, update-assessment.dto.ts, add-assessment-item.dto.ts, update-assessment-item.dto.ts,
│       │   reorder-assessment-items.dto.ts, decide-approval.dto.ts, record-exam-window.dto.ts, cancel-assessment.dto.ts, list-approvals.dto.ts
│       └── *.spec.ts
└── test/
    ├── helpers/factories.ts               CHANGED: createAssessment, addAssessmentItem, publishAssessment, setDepartmentLeader, createApprovedExam
    ├── prisma/seed.api-spec.ts            CHANGED: expects the new seed rows
    └── assessments/
        ├── assessment-drafts.api-spec.ts, assessment-items.api-spec.ts, assessment-publish.api-spec.ts
        ├── assessment-approvals.api-spec.ts, exam-windows.api-spec.ts
        ├── assessment-replacement.api-spec.ts, assessment-cancel.api-spec.ts
        └── assessment-roles.api-spec.ts, assessment-audit.api-spec.ts
frontend/src/
├── app/AppLayout.tsx                      CHANGED: NavLink "Exam approvals" (block of lecturers and students, Lecturer view only), NavLink "Exam windows" (Admin block); breadcrumb texts
├── app/router.tsx                         CHANGED: the `classRoutes` of features/assessments joins the list of class tabs; the routes of D10
└── features/assessments/
    ├── routes.tsx                         CHANGED: `classRoutes` entry "Assessments"; the routes of D10
    ├── api.ts                             CHANGED: types and hooks of this feature
    ├── item-order.ts                      moveItem(itemIds, itemId, direction): the id list after "Move up" / "Move down"
    ├── readiness.ts                       publishReadiness(assessment): the readiness list of D10
    ├── ClassAssessmentsPage.tsx           class tab: list, "New assessment"
    ├── AssessmentSettingsForm.tsx         the settings fields (dialog for a new draft, panel in the editor)
    ├── AssessmentEditorPage.tsx           AssessmentEditorPage of Sequence 4: settings, items, totals, actions
    ├── QuestionPickerDialog.tsx           choose a bank, pick approved versions, set marks
    ├── ApprovalHistoryPanel.tsx
    ├── ExamApprovalsPage.tsx              lead lecturer: requests
    ├── ExamReviewPage.tsx                 lead lecturer: read the exam, approve or reject
    ├── ExamWindowsPage.tsx                Admin: exams of a class and their windows
    ├── CancelAssessmentDialog.tsx, RecordWindowDialog.tsx
    └── *.test.tsx                         client unit tests (Vitest, React Testing Library) beside the component they test
e2e/
├── helpers/seed.ts                        CHANGED: names AS1, AS2 (the file is created by 003 T006, open on 22 Nov 2026)
└── tests/assessment-build.spec.ts, assessment-publish.spec.ts, exam-approval.spec.ts, assessment-replace-cancel.spec.ts
```

**Structure Decision**: inside the module `assessments` and the client folder `features/assessments`, next to the files of feature 005. Two services so that neither file grows past about 400 lines: the assessment itself, and the approval requests.

## Design decisions

### D1. Design classes and the messages of Sequence 4

Names of Sequence 4 are kept where they exist.

| Class | Operations of Sequence 4 | Added |
|---|---|---|
| `AssessmentEditorPage` | `createDraft(settings)`, `addItem(questionVersionId, maxMark)`, `publish()` | `saveSettings()`, `changeMarks(itemId, maxMark)`, `removeItem(itemId)`, `moveItem(itemId, direction)`, `submitForApproval()`, `withdraw()`, `returnToDraft()`, `replace()`, `cancel(reason)` |
| `AssessmentsController` | `create(classId, dto)`, `addItem(assessmentId, dto)`, `publish(assessmentId)` | `listForClass`, `get`, `update`, `updateItem`, `removeItem`, `reorderItems`, `cancel`, `replace`, `listExamWindows`, `recordExamWindow` |
| `AssessmentsService` | `createDraft(classId, dto, actor)`, `addItem(assessmentId, questionVersionId, maxMark)`, `publish(assessmentId, actor)` | `listForClass`, `get`, `updateDraft`, `updateItem`, `removeItem`, `reorderItems`, `cancel`, `replace`, `listExamWindows`, `recordExamWindow` |
| `AssessmentApprovalsController` | not drawn | `submit(assessmentId)`, `withdraw(assessmentId)`, `returnToDraft(assessmentId)`, `list(query)`, `decide(approvalId, dto)` |
| `AssessmentApprovalsService` | not drawn | `submitForApproval(assessmentId, actor)`, `withdraw(assessmentId, actor)`, `returnToDraft(assessmentId, actor)`, `listForLead(user, query)`, `decide(approvalId, decision, note, actor)` |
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
| Lecturer of the class | `classRoleOf(user, classId)` is `'responsible'` or `'supporting'` | list and read assessments of the class with items and answer keys; create, change a draft and its items and their order; submit for approval; withdraw a pending exam from approval; return an approved exam to draft (C10, C12, C14) |
| Responsible lecturer | `isResponsibleLecturer(user, classId)` | also publish, replace, cancel |
| Lead lecturer | `AssessmentPolicy.isLeadLecturerOfClass(user, classId)`: the user holds LECTURER and `departments.leader_id = user.id` for the department of the class's course | list approval requests of the led subject groups; read a midterm or final exam that has at least one approval request, with items and answer keys; decide a pending request |
| Admin | role ADMIN | list the midterm and final exams of a class with times and window; record the window. No items |

Refusals follow feature 002: 403 `not_allowed` whether or not the assessment exists; 404 only to a caller who may see the resource (a lecturer of the class for an unknown item id of an assessment they may read; the Admin for an unknown assessment on the window endpoints).

### D3. Drafts (`AssessmentsService`)

- `createDraft(classId, dto, actor)`: lecturer of the class; class `closed` → 409 `assessments_class_closed` (the id of the database rule that refuses publication in a closed class; same fact, earlier moment); insert `assessments` with `created_by`. Defaults `max_attempts = 1`, `score_policy = 'highest'` (database defaults).
- DTO rules (400 `validation_failed`): `title` 1–200 trimmed; `instructions` 0–10,000; `kind`, `purpose`, `scorePolicy` enum values; `openAt`, `closeAt` ISO 8601 with offset, `closeAt > openAt` when both are given; `durationMinutes` integer 1–600; `maxAttempts` integer 1–100; `purpose` midterm or final requires `kind = 'assessed'`. The same rules exist as constraints (`ck_assessments_open_close`, `ck_assessments_duration`, `ck_assessments_max_attempts`, `ck_assessments_exam_is_assessed`); the DTO only gives the earlier, per-field message.
- Attempt and score rules (FR-004; decided 14 Nov 2026, C7). The database checks only `max_attempts BETWEEN 1 AND 100`; these two rules are application checks, written once as the function `attemptRuleErrors(kind, maxAttempts, scorePolicy)` in `dto/create-assessment.dto.ts` and used by the create DTO and by the merged-row check of `updateDraft` (400 `validation_failed`):
  - `kind = 'assessed'` requires `maxAttempts = 1`, message "A midterm or final exam and every other assessed activity allow one attempt. A further attempt needs an approved exception." Because a midterm or final exam is always of kind assessed (`ck_assessments_exam_is_assessed`), this one rule gives "exactly 1 attempt, not editable" for exams. It also keeps one attempt for assessed weekly quizzes and assessed activities of purpose `other` (confirmed 22 Nov 2026, F5; a practice run of an assessed quiz is a separate practice assessment).
  - `kind = 'practice'` requires `scorePolicy = 'highest'`, message "The highest score of a practice assessment counts." `maxAttempts` of a practice assessment is free within 1 to 100.
  - Changing the kind of a draft from practice to assessed with more than one attempt stored is refused by the first rule unless the same request sets `maxAttempts` to 1; the form does that by itself (D10).
- `updateDraft(assessmentId, dto, actor)`: the cross-field rules above are checked on the merged row; then `updateMany({ where: { id, status: 'draft' }, data: { …, updated_at: now } })` with `now` from `DbClock`. Count 0 → 409 `assessment_not_draft`. The condition in the WHERE clause matters: the database locks only some columns after the draft state (`assessments_config_locked`, `assessments_under_approval_locked`) and leaves title, instructions and times of a published assessment open; the conditional update closes that gap without a race against a publication that runs at the same time.
- `get(assessmentId, user)`: allowed per D2; returns AssessmentDetail with items (each with the QuestionVersion object of feature 005, including the key), totals, approval requests and the window. `listForClass(classId, user)`: lecturer of the class; all states; totals from `v_assessment_totals` (read with `$queryRaw`, because views are not introspected).

### D4. Items (`AssessmentsService`)

- `addItem(assessmentId, questionVersionId, maxMark, actor)`: lecturer of the class; load the version with its question and bank: unknown version, or `BankPolicy.require(actor, bankId, 'use')` fails → `notAllowed()`; the question has `archived_at` set → 409 `question_archived` (the code of feature 005; the database does not know archived questions, so this check is the only guard); insert `assessment_items` (`question_id` of the version, `question_version_id`, `position` = highest position + 1, `max_mark`). The database refuses: not a draft (`assessment_items_locked`), version not approved or of another course (`assessment_items_version`), question already present (`uq_assessment_items_question`), position taken by a parallel insert (`uq_assessment_items_position`).
- `updateItem(assessmentId, itemId, maxMark, actor)` and `removeItem(assessmentId, itemId, actor)`: lecturer of the class; update `max_mark` / delete the row; `assessment_items_locked` refuses outside the draft state. Removing leaves a gap in the positions; the order is unchanged. The trigger also checks the version on every update of an item row, so changing the marks of an item whose version was retired after it was added is refused with `assessment_items_version`; removing that item is not.
- `reorderItems(assessmentId, itemIds, actor)` (FR-037; decided 14 Nov 2026, C14): lecturer of the class. `itemIds` is the complete list of item ids in the new order (DTO: UUIDs, at least one, no duplicate). `uq_assessment_items_position` is not deferrable and is checked row by row, and `ck_assessment_items_position` forbids zero and negative values, so the positions are rewritten in two passes inside one `prisma.transaction`:
  1. `SELECT id, position FROM assessment_items WHERE assessment_id = $1 ORDER BY id FOR UPDATE`. This reads the current items and locks them in a fixed order, so two reorders at the same moment wait for each other instead of ending in a deadlock. The ids must be exactly the ids of `itemIds`; otherwise → 409 `assessment_items_changed` (an item was added or removed since the page was loaded).
  2. `UPDATE assessment_items SET position = position + $max WHERE assessment_id = $1`, with `$max` = the highest position read in step 1. Every row moves to the free range above all positions in use, so no row meets a position that is taken, whatever the order in which the rows are written.
  3. `UPDATE assessment_items i SET position = v.ord FROM unnest($2::uuid[]) WITH ORDINALITY AS v(id, ord) WHERE i.id = v.id AND i.assessment_id = $1`: the positions 1 to n in the order of the request. The targets lie below the range of step 2, so again no duplicate can occur.

  The item trigger runs for every row of steps 2 and 3 and refuses outside the draft state (`assessment_items_locked`) and when the draft holds an item whose version is no longer approved (`assessment_items_version`; the lecturer removes that question first). An item inserted by another request between step 1 and step 2 either makes step 2 fail on `uq_assessment_items_position` (409, "reload") or ends up after the reordered items; both are acceptable. `position` is a `smallint`: step 2 needs the highest position to be at most 16,383, far above what `addItem` produces. Returns the items in the new order. Reordering writes no audit row, like the other item changes of a draft.
- `maxMark`: number > 0, at most 9999.99, at most two decimals (`numeric(6,2)`, `ck_assessment_items_max_mark`). Marks are stored and summed as decimals and sent as JSON numbers.
- The trigger `assessment_items_guard` locks the assessment row `FOR SHARE`; a publication or submission running at the same time waits, so an item is either part of the frozen set or refused.

### D5. Publication (`AssessmentsService.publish(assessmentId, actor)`)

One `prisma.transaction`:

1. Load the assessment; `ClassPolicy.isResponsibleLecturer(actor, class_id)` else `notAllowed()`.
2. `updateMany({ where: { id, status: { in: ['draft', 'approved'] } }, data: { status: 'published', published_by: actor.id, updated_at: now } })`. The trigger sets `published_at` from the database clock and refuses: no item (`assessments_have_items`), midterm or final not approved (`assessments_need_approval`), closed class (`assessments_class_closed`); the constraints refuse missing times or duration (`ck_assessments_publish_ready`) and a missing window of an exam (`ck_assessments_exam_window`). Count 0: the state is `pending_approval` → 409 `assessments_need_approval`; otherwise → 409 `assessments_status_transition`.
3. When `replaces_assessment_id` is set: `updateMany({ where: { id: replaces_assessment_id, status: 'published' }, data: { status: 'cancelled', updated_at: now } })` and the audit row `assessment.cancel` with the reason "Replaced by a corrected assessment" (FR-031; decided 14 Nov 2026, C8). The audit row is written only when the update changed the original; an original that was already cancelled is left as it is and gets no second row. This step sends no notification of its own: the notification of step 4 carries `replacesAssessmentId`, and feature 011 words it as a replacement; the cancelled original gets no notification of its own (decided 5 Dec 2026, G25). Attempts in progress on the original are then cancelled by feature 007, exactly as after a direct cancellation (D9).
4. Recipients = `student_id` of the `enrollments` rows of the class with `status = 'active'`; `NotificationsService.notify(tx, { eventType: 'assessment_change', entityType: 'assessment', entityId, payload: { change: 'published', title, classId, openAt, closeAt, replacesAssessmentId }, actorId: actor.id }, recipients)`.
5. Audit row `assessment.publish`.

### D6. Approval (`AssessmentApprovalsService`)

- `submitForApproval(assessmentId, actor)`: lecturer of the class; `open_at`, `close_at` or `duration_minutes` missing → 409 `ck_assessments_publish_ready` (the lead lecturer approves the schedule too, and it cannot be changed after submission); then one transaction: (0) lock the assessment row and read it (`SELECT status, purpose FROM assessments WHERE id = $1 FOR UPDATE`); the state is `approved`, `published` or `cancelled` → 409 `assessments_status_transition` (added 22 Nov 2026: without this answer the insert trigger of step 1 refuses such an exam with `assessment_approvals_state`, a code the contract does not list for this endpoint); (1) look for the row of `assessment_approvals` of this assessment with `status = 'pending'`: none → insert `assessment_approvals` (`assessment_id`, `requested_by`; `requested_at` is set by the trigger); one exists and the assessment is `pending_approval` → 409 `uq_assessment_approvals_pending`; one exists and the assessment is not `pending_approval` → it is the request of an earlier withdrawal and is used again, nothing is inserted (see `withdraw` below), after the service has checked that the purpose is still midterm or final (else 409 `assessment_approvals_exam_only`, which the insert trigger would have raised); (2) `updateMany` `draft` → `pending_approval`, count 0 → 409 `assessments_status_transition`; (3) audit `assessment.submit_for_approval`. The order matters: the trigger of `assessments` requires the pending request to exist (`assessments_need_request`). Step 0 is needed because the insert trigger takes a share lock on the assessment row and the insert then waits on the unique index: without the row lock, two submissions at the same moment would wait for each other and the database would abort one as a deadlock (an error 500 instead of the 409 `uq_assessment_approvals_pending`). This lock and the item lock of `reorderItems` (D4) are the only explicit locks of this feature. The database refuses a purpose other than midterm or final (`assessment_approvals_exam_only`), an exam without items (`assessments_have_items`), a second pending request (`uq_assessment_approvals_pending`).
- `withdraw(assessmentId, actor)` (FR-038; decided 14 Nov 2026, C12): lecturer of the class, responsible or supporting. One transaction: `updateMany` `pending_approval` → `draft` (`updated_at` from `DbClock`), count 0 → 409 `assessments_status_transition`; audit `assessment.withdraw_from_approval` (D12). Verified against `trg_assessments_guard`: the transition `pending_approval>draft` is in the allowed list and no rule asks for a rejection first. The request row is not written, because the database leaves no way to close it: `approval_status` has only `pending`, `approved` and `rejected`; a decision must name the lead lecturer (`assessment_approvals_leader`, `ck_assessment_approvals_decision`) and is accepted only while the exam is pending (`assessment_approvals_state`); the row cannot be deleted (`assessment_approvals_no_delete`). So the row stays `pending` and:
  - it is reported as withdrawn: `ApprovalRequest.withdrawn` = the request is `pending` and its assessment is not `pending_approval` (computed in `assessment-views.ts`, no column);
  - it cannot be decided: the update of `decide` is refused by the database with `assessment_approvals_state`;
  - it is used again by the next `submitForApproval` (step 1 above). A second pending row is impossible (`uq_assessment_approvals_pending`), and `assessments_need_request` is satisfied by the existing row. `requested_by` and `requested_at` are immutable (`assessment_approvals_immutable`), so the history shows the first submission; the audit rows show each submission and withdrawal with its actor and time;
  - it stays the newest request of the exam, so "the newest request is approved" (`assessments_need_approval`) keeps its meaning after the new submission is decided.

  A withdrawal that meets a decision at the same moment: the trigger of the decision locks the assessment row `FOR SHARE` and both changes are conditional on the state of that row, so exactly one succeeds; the other answers 409 (`assessments_status_transition` for the withdrawal, `assessment_approvals_state` for the decision).
- `decide(approvalId, decision, note, actor)`: load the request, its assessment and class; `AssessmentPolicy.isLeadLecturerOfClass(actor, class_id)` else `notAllowed()` (also for an unknown id); `decision = 'rejected'` requires `note` (DTO). One transaction: (1) `UPDATE assessment_approvals SET status = $decision, decided_by = $actor, decided_at = statement_timestamp(), decision_note = $note WHERE id = $1 AND status = 'pending'`, no row → 409 `assessment_approvals_final`; a request whose exam was withdrawn is refused by the trigger in this statement → 409 `assessment_approvals_state`; (2) `updateMany` on the assessment `pending_approval` → `approved` (approval) or `draft` (rejection), count 0 → 409 `assessment_approvals_state`; (3) audit `assessment.approve` or `assessment.reject` (`reason` = the note). The request is decided first because the database accepts a decision only while the exam is pending (`assessment_approvals_state`) and accepts the state `approved` only when the newest request is approved (`assessments_need_approval`). The database also checks the lead lecturer itself (`assessment_approvals_leader`).
- `returnToDraft(assessmentId, actor)`: lecturer of the class; `updateMany` `approved` → `draft`; count 0 → 409 `assessments_status_transition`; audit `assessment.return_to_draft`. The approved request stays in the history; after a new submission the newest request is pending, so the old approval no longer counts.
- The state `pending_approval` is left through `decide` or through `withdraw`.
- `listForLead(user, query)`: requests whose assessment belongs to a class of a course of a department in `AssessmentPolicy.ledDepartmentIds(user)`; filter `status` (default `pending`); newest first. A request with `status = 'pending'` is listed only while its assessment is `pending_approval`: a withdrawn request appears under no filter until the exam is submitted again. A lecturer who leads no department gets an empty list.

### D7. Exam window (`AssessmentsService.recordExamWindow(assessmentId, dto, actor)`)

- `@Roles('ADMIN')`. DTO: `startsAt`, `endsAt` ISO 8601 with offset, `endsAt > startsAt` (400).
- Load the row (unknown → 404). Purpose not midterm or final → 409 `exam_window_exam_only`. State `published` or `cancelled` → 409 `exam_window_locked`.
- `updateMany({ where: { id, status: { in: ['draft', 'pending_approval', 'approved'] } }, data: { window_starts_at, window_ends_at, window_recorded_by: actor.id, updated_at: now } })` with the audit row `assessment.exam_window` (old and new window) in one transaction. Count 0 → 409 `exam_window_locked`. The constraint `ck_assessments_in_window` refuses a window that does not contain the scheduled times; the same constraint refuses lecturer times outside a recorded window (in `updateDraft`).
- `listExamWindows(classId)`: the midterm and final exams of the class that are not cancelled, as ExamWindowRow (no items). The class id comes from the Admin's class list of feature 003.

### D8. Replacement (`AssessmentsService.replace(assessmentId, actor)`)

Responsible lecturer; the class must not be closed (else 409 `assessments_class_closed`, as in `createDraft`: FR-009, a closed class is read-only; decided 5 Dec 2026, G21); state must be `published` (else 409 `assessment_not_published`, message "Only a published assessment can be replaced."; decided 5 Dec 2026, G24). One transaction:

1. Insert a new `assessments` row: `class_id`, `title`, `instructions`, `kind`, `purpose`, `open_at`, `close_at`, `duration_minutes`, `max_attempts`, `score_policy`, `window_starts_at`, `window_ends_at`, `window_recorded_by` copied; `replaces_assessment_id` = the original; `created_by` = actor; state `draft` by default. `uq_assessments_replaces` refuses a second replacement; `assessments_replaces_same_class` and `assessments_replaces_cycle` are guarded by the database and cannot occur here.
2. Copy the items whose version has `status = 'approved'` with one `INSERT … SELECT` (same `question_id`, `question_version_id`, `position`, `max_mark`). An item whose question was archived since (feature 005) is still copied: archiving stops a new selection through `addItem`, not the copy of an assessment that already uses the question (confirmed 22 Nov 2026, F7).
3. Audit `assessment.replace`.

Returns the new AssessmentDetail and `skippedItems` (position, topic and version number of the items whose version is no longer approved). The original is untouched until the replacement is published (D5 step 3).

### D9. Cancellation (`AssessmentsService.cancel(assessmentId, reason, actor)`)

Responsible lecturer; DTO `reason` 1–500 characters after trimming. One transaction: read the state; `updateMany({ where: { id, status: <state read> }, data: { status: 'cancelled' } })` when the state is `draft`, `approved` or `published`; state `pending_approval` or `cancelled`, or count 0 → 409 `assessments_status_transition`; audit `assessment.cancel` with the reason; when the state was `published`, notify the active students (`payload.change = 'cancelled'`). A cancellation writes exactly one audit row, the `assessment.cancel` row of the assessment, whatever happens to its attempts.

Attempts in progress (FR-039; decided 14 Nov 2026, C9): the cancellation is never refused because of them, and this service neither reads nor writes `attempts` (`assessments` may not depend on `attempts`, Architecture 3.3). The consequence belongs to feature 007 and is specified there: from the moment the assessment is `cancelled`, the attempts API refuses to save or submit for an attempt of it and the exam screen shows "This assessment was cancelled"; the 30-second job of the module `attempts` sets every `in_progress` attempt of a cancelled assessment to `cancelled` (`in_progress>cancelled` is allowed by `attempts_status_transition`). Saved responses are kept, no result is produced, and the attempt still counts as used (decision of 12 Nov 2026). What this feature guarantees to feature 007 is only the committed state `assessments.status = 'cancelled'`, here and in D5 step 3.

### D10. Client

- Routes: `classRoutes` entry `{ path: 'assessments', label: 'Assessments', visible: myRole is 'responsible' or 'supporting' }` → `ClassAssessmentsPage`; `/assessments/:assessmentId/edit` → `AssessmentEditorPage` (breadcrumb back to the class tab); `/exam-approvals` → `ExamApprovalsPage`; `/exam-approvals/:assessmentId` → `ExamReviewPage` (keyed by the exam, not by the request: see "Changes of 22 Nov 2026"); `/admin/exam-windows` → `ExamWindowsPage` (inside `RequireRole` ADMIN).
- `ClassAssessmentsPage`: table (title, kind, purpose, state label, opens, closes, questions, total marks), "New assessment" (hidden in a closed class) with `AssessmentSettingsForm`.
- `AssessmentSettingsForm` (C7): when the kind is Assessed, the attempts field shows 1 and is disabled; when the kind is Practice, the attempts field accepts 1 to 100 and the score rule shows "Highest" and is disabled. Switching the kind sets the dependent field (attempts to 1, or the score rule to Highest) before the form is sent.
- `AssessmentEditorPage`: settings panel (editable in a draft), exam window (read-only), item table with marks and totals, "Add questions" (`QuestionPickerDialog`: my banks through `GET /api/question-banks?mine=true`, questions through `GET /api/question-banks/:bankId/questions?hasApproved=true`, which leaves archived questions out (feature 005), a marks field per pick), `ApprovalHistoryPanel`, and the actions for the state and the viewer's class role: "Publish", "Submit for approval", "Withdraw from approval", "Return to draft", "Replace", "Cancel". A readiness list ("Opening and closing time", "Duration", "At least one question", for exams "Exam window" and "Approved by the lead lecturer") is computed in the browser from the assessment data (`publishReadiness` in `readiness.ts`) and disables "Publish" with the missing parts named; the server still decides. Outside the draft state the page is read-only with the notice "This assessment is published. Its questions and settings are frozen." (or the matching text for the other states). Times are entered and shown in the browser's time zone and sent with their offset.
- Order of the items (C14, C18): the item table is in `position` order. In a draft each row has the buttons "Move up" and "Move down" (disabled on the first and last row); a click computes the new list of item ids in the browser (`moveItem` in `item-order.ts`) and sends it with `PUT /api/assessments/:assessmentId/items/order`; a 409 shows its message and reloads the items. No drag-and-drop library is added. Under the table: "This is the order for lecturers, reviews and exports. Students see the questions in a shuffled order." (the shuffling itself is feature 007).
- "Withdraw from approval" (C12): shown to the lecturers of the class on an exam that is pending approval, behind the confirmation "The exam returns to draft and leaves the lead lecturer's list. Submit it again when it is ready." `ApprovalHistoryPanel` shows a request with `withdrawn = true` with the label "Withdrawn" instead of "Pending".
- `ExamApprovalsPage`: pending requests (exam, class, course, submitted by, submitted at) and a filter for decided ones. `ExamReviewPage`: loads `GET /api/assessments/:assessmentId`; the exam read-only with questions and answer keys, "Approve", "Reject" (reason required), sent to the decision endpoint with the id of the request in `approvals` that is `pending` and not withdrawn. When `canDecideApproval` is false because the exam was withdrawn, the page shows "The lecturer withdrew this exam from approval." and no action.
- `ExamWindowsPage`: class select (Admin class list of feature 003), table of exams with times and window, "Record window" (`RecordWindowDialog`).
- Confirmation dialogs state the consequence: publish ("Students of the class will see this assessment. Its questions, marks and settings can no longer be changed."), cancel (reason field; for a published assessment: "Students can no longer start this assessment. Attempts in progress are cancelled: students who are taking it now are stopped and get no result. Submitted attempts are kept."), replace ("A new draft is created with the same settings and questions. The current assessment stays open until the replacement is published; it is then cancelled, together with the attempts that are in progress on it.").
- "Replace" (story 5, Sprint 3): an action of the editor (`AssessmentActions.tsx`) for the responsible lecturer on a published assessment that has no replacement yet; when `replacedByAssessmentId` is set the action is not offered and the line "Replaced by: …" opens the existing replacement; the server still answers a second replacement with 409 `uq_assessments_replaces` (decided 5 Dec 2026, G23). The lines "Replaces: …" and "Replaced by: …" show the title of the linked assessment, which the client reads with the existing `GET /api/assessments/:assessmentId`, one request per line; the contract is not changed (decided 5 Dec 2026, G22).
- Messages of 409 answers are shown where the action was started.

### D11. Notifications (`NotificationsService.notify`)

`notify(tx, event: { eventType, entityType, entityId, payload, actorId }, recipientIds: string[]): Promise<void>` inserts one `notification_events` row and one `notifications` row per distinct recipient (`event_id`, `recipient_id`), inside the caller's transaction. With an empty recipient list nothing is written. Feature 004 left notifications to feature 011; the "Done when" of US-3.6 requires them now, so the write path is created here with the smallest possible surface. Feature 011 (Sprint 3) adds reading, read state and the screen, and may extend this service; features 007 and 009 to 011 call the same operation.

### D12. Audit rows

Written with `tx.audit_logs.create` in the same transaction as the change; `entity_type = 'assessment'`, `entity_id` = the assessment id:

| `action` | Data |
|---|---|
| `assessment.publish` | old `{ status }`, new `{ status: 'published' }` |
| `assessment.submit_for_approval` | new `{ approval_id }`; with `resubmitted: true` when the request of an earlier withdrawal is used again |
| `assessment.withdraw_from_approval` | old `{ status: 'pending_approval' }`, new `{ status: 'draft', approval_id }` (the request that stays undecided); no `reason` |
| `assessment.approve`, `assessment.reject` | new `{ approval_id, status }`; `reason` = the decision note |
| `assessment.return_to_draft` | old `{ status: 'approved' }`, new `{ status: 'draft' }` |
| `assessment.exam_window` | old and new `{ window_starts_at, window_ends_at }` |
| `assessment.replace` | new `{ replacement_id }` (on the original) |
| `assessment.cancel` | old `{ status }`, new `{ status: 'cancelled' }`; `reason` |

Each operation writes exactly one row, with one exception: publishing a replacement writes two, `assessment.publish` on the replacement and `assessment.cancel` on the original. A cancellation writes exactly one audit row, the `assessment.cancel` row of the cancelled assessment, and nothing else: no row per attempt in progress (those attempts are cancelled by feature 007, outside this transaction). Reordering items writes no row. No question content is written to the audit trail.

## Database rules and API errors

Raised by the database, mapped by feature 001 to 409 with `error.code` = rule id; this feature adds the messages to `rule-messages.ts`:

| Rule id | Raised by | Message |
|---|---|---|
| `assessment_items_locked` | add, change, remove or reorder items outside the draft state | "The questions of this assessment are fixed. Create a replacement to change them." |
| `assessment_items_version` | add item; change marks or reorder when the draft holds an item whose version was retired since | "Only an approved question version from a bank of this course can be used. Remove a question whose version is no longer approved." |
| `uq_assessment_items_question` | add item | "This question is already in the assessment." |
| `uq_assessment_items_position` | add item, two at once; reorder while an item is added | "Another question was added at the same moment. Reload and try again." |
| `assessments_have_items` | publish, submit | "The assessment needs at least one question." |
| `ck_assessments_publish_ready` | publish; submit (also raised by the service) | "The assessment needs an opening time, a closing time and a duration." |
| `ck_assessments_exam_window` | publish | "The exam window has not been recorded by an administrator." |
| `ck_assessments_in_window` | change times; record window | "The opening and closing times must lie inside the exam window." |
| `assessments_need_approval` | publish (also raised by the service for a pending exam) | "A midterm or final exam must be approved by the lead lecturer before it is published." |
| `assessments_class_closed` | publish; create and replace (raised by the service) | "The class is closed. Nothing new can be published in it." |
| `assessments_status_transition` | publish, submit, withdraw, return to draft, cancel in the wrong state (also raised by the service) | "The assessment is not in the right state for this action." |
| `assessment_approvals_exam_only` | submit (also raised by the service when the request of an earlier withdrawal is used again) | "Only midterm and final exams are submitted for approval. This assessment can be published directly." |
| `uq_assessment_approvals_pending` | submit while pending; two at once (also raised by the service) | "This exam is already waiting for approval." |
| `assessment_approvals_final` | decide (also raised by the service) | "This request has already been decided." |
| `assessment_approvals_state` | decide, also the request of a withdrawn exam (also raised by the service) | "The exam is not waiting for approval." |
| `uq_assessments_replaces` | replace | "This assessment already has a replacement." |
| `ck_assessments_exam_is_assessed`, `ck_assessments_open_close`, `ck_assessments_duration`, `ck_assessments_max_attempts`, `ck_assessments_window_order`, `ck_assessment_items_max_mark` | reached only when a value passes the DTO but not the merged row | one message each, same wording as the DTO message |

Must never surface (a defect if they do): `assessments_initial_status`, `assessments_published_once`, `assessments_class_immutable`, `assessments_config_locked`, `assessments_under_approval_locked` (the conditional update on `status = 'draft'` comes first), `assessments_need_request`, `assessments_replaces_same_class`, `assessments_replaces_cycle`, `ck_assessments_not_self_replace`, `ck_assessments_window_pair`, `ck_assessments_published_by`, `ck_assessments_approval_scope`, `assessment_approvals_initial_status`, `assessment_approvals_order`, `assessment_approvals_leader` (the policy check comes first), `assessment_approvals_immutable`, `assessment_approvals_no_delete`, `ck_assessment_approvals_decision`, `ck_assessment_approvals_reject_note`, `assessments_no_delete`.

Errors raised by the application:

| Status | Code | When |
|---|---|---|
| 403 | `not_allowed` | role, class, lead-lecturer or bank check failed; unknown assessment, version or request for a caller who may not see it |
| 404 | `not_found` | unknown item of a readable assessment; unknown assessment on the Admin's window endpoints |
| 400 | `validation_failed` | DTO rule, including "assessed means one attempt", "a practice assessment takes the highest score", "an item id twice in a new order" and "rejection needs a reason" |
| 409 | `assessment_not_draft` | change of settings outside the draft state |
| 409 | `assessment_items_changed` | reorder with a list that is not exactly the items of the assessment; message "The questions of this assessment have changed. Reload and try again." |
| 409 | `question_archived` | add an item whose question is archived (the code of feature 005); message "This question is archived and can no longer be added to an assessment." |
| 409 | `assessment_not_published` | replacement of an assessment that is not published; message "Only a published assessment can be replaced." (decided 5 Dec 2026, G24) |
| 409 | `exam_window_exam_only` | window for an assessment that is not a midterm or final exam |
| 409 | `exam_window_locked` | window change on a published or cancelled exam |

## Test approach

| Level | What | Where |
|---|---|---|
| Unit (real database) | `AssessmentPolicy`; `NotificationsService.notify`; each operation of `AssessmentsService` and `AssessmentApprovalsService`: allowed, refused, the state after | `backend/src/**/*.spec.ts` |
| API | every endpoint: allowed case and refused case per role (responsible, supporting, lecturer of another class, lead lecturer, lecturer who leads another group, student, Admin, no session); every rule id of the table above; frozen content after publication (every change attempted); notification and audit rows; two parallel requests: add item against publish, two submissions, two decisions, two reorders, a withdrawal against a decision | `backend/test/assessments/*.api-spec.ts` |
| Client unit | client logic only, with Vitest and React Testing Library: the rules of the settings form (attempts and score rule by kind, closing after opening), the new order computed by "Move up" and "Move down", the readiness list, which actions are rendered for which state and class role, the "Withdrawn" label, required reasons in the dialogs. One test task per story phase, before its frontend tasks; nothing that a Playwright journey already covers | `frontend/src/features/assessments/*.test.tsx` |
| System | build, reorder and publish a quiz; midterm: window, submit, reject with reason, resubmit, approve, publish; replace and cancel | `e2e/tests/*.spec.ts` |
| Manual | SC-001 with a stopwatch | quickstart.md |

Tests never change the seed assessments: each test builds its own department with a lead lecturer, course, class, lecturers, students, bank and approved versions with the factories. The Playwright journeys change seed rows; each journey file reloads the seed first (`specs/README.md`, "Data of the journeys").

The effect of a cancellation on attempts in progress is tested in feature 007 (its API refusals and its job). The tests of this feature assert only what this feature writes: the state of the assessment, the notification rows, one audit row, and that submitted attempts are untouched. They make no assertion about an `in_progress` attempt after a cancellation, because the job of feature 007 changes it once that feature is merged.

## Complexity Tracking

Accepted for the MVP on 22 Nov 2026 (`Questions_Human.md` F13): the data rules below are kept by the application only, although principle II puts data rules in the database. Everything else: no violation.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| Nothing of a published assessment is edited (C11): the service refuses a change of title and times, the database would allow it | The decision came after the schema was fixed; `trg_assessments_guard` freezes the items and the marking basis only | Extending the trigger: a schema change for a rule that one service writes through |
| A question that is archived is refused when an item is added (`question_archived`), by `AssessmentsService.addItem` only | `trg_assessment_items_guard` does not read `questions.archived_at` (see feature 005) | The same trigger change as in feature 005 |

## Open questions

1. Resolved 14 Nov 2026 (C7): one attempt for midterm and final exams; attempts set by the lecturer and score rule `highest` for practice assessments (D3). Confirmed 22 Nov 2026 (F5): one attempt also for assessed weekly quizzes and assessed activities of purpose `other`; the score rule of assessed activities stays a choice.
2. Resolved 14 Nov 2026 (C8): publishing a replacement cancels the original (D5 step 3).
3. Resolved 14 Nov 2026 (C9): cancelling an assessment also cancels its attempts in progress; carried out by feature 007 (D9).
4. Resolved 13 Nov 2026 (A1): US-3.5 and US-3.7 are Must, so the exam window that the schema requires for publishing a midterm or final exam (`ck_assessments_exam_window`) is always built.
5. **A cancelled replacement blocks a second replacement** of the same original (`uq_assessments_replaces`). Not solved in the MVP; the client warns in the cancel dialog of a replacement draft.
6. **No lead lecturer set for a subject group**: requests stay pending. The seed sets L3 as lead lecturer of department SE; there is no screen for it.
7. **`NotificationsService`** is created here although the module belongs to feature 011. The owner of 011 should confirm the signature of `notify`.
8. Resolved 14 Nov 2026 (C11): nothing of a published assessment is edited; the service refuses title and times although the database would allow them.
9. **Names for the diagrams**: see D1. Sequence 4 should replace `checkItem()` and `validateForPublication()` by the database rules, show `BankPolicy` and `NotificationsService` as lifelines, and change 422 to 409. The state diagram of the assessment should show `pending_approval` → `draft` also for a withdrawal by a lecturer of the class, and the class diagram the operations `reorderItems` and `withdraw`. Done on 24 Nov 2026: Sequence 4, State 5 and Class Diagram 2 in `docs/design/` show all of this.
10. **For the database owner (optional improvement, not needed to build this feature): a value `withdrawn` in `approval_status`.** With it, a withdrawal could close the request (who withdrew and when, without naming the lead lecturer), and every submission would be its own row with its own time and requester. It needs the enum value, a change of `ck_assessment_approvals_decision` and of `trg_assessment_approvals_guard` (a withdrawal by a lecturer of the class instead of the leader, allowed while the exam is pending), and the smoke tests. Until then the design of D6 stands: one row for "submit, withdraw, submit again".
11. **For the database owner (observation): a draft can keep an item whose version was retired after it was added**, and `trg_assessments_guard` does not look at the versions when the draft is published, so such a draft can still be published with the retired version. Changing the marks of that item or reordering the draft is refused (`assessment_items_version` runs on every update of an item row), removing it is not. This plan does not add an application check. Decided 22 Nov 2026 (F7): publication does not refuse such a draft.

## Decisions of 14 Nov 2026

From `Questions_Human.md` (C7 to C14). Four answers change the design:

1. **C7, attempts**: `kind = 'assessed'` requires one attempt (this covers midterm and final exams); `kind = 'practice'` requires the score rule `highest` and leaves the attempts to the lecturer (D3, form in D10). Application checks; the database checks only the range 1 to 100.
2. **C9, cancellation**: unchanged code in this feature, changed consequence: attempts in progress are cancelled by feature 007 (D9). The cancel dialog and the replace dialog say so (D10). The tests of this feature no longer assert that an attempt in progress is unchanged.
3. **C12, withdrawal**: new operation `AssessmentApprovalsService.withdraw` and endpoint `POST /api/assessments/:assessmentId/withdraw-from-approval`; `submitForApproval` uses the undecided request again; `listForLead` hides withdrawn requests; `ApprovalRequest.withdrawn`; audit row `assessment.withdraw_from_approval` (D6, D10, D12). The design of the common decision survives the rules of `trg_assessments_guard` and `trg_assessment_approvals_guard` as checked in D6; the one thing the rules add is that the service must repeat the purpose check when it uses a request again, because no insert runs the trigger.
4. **C14, order of the items**: new operation `AssessmentsService.reorderItems` and endpoint `PUT /api/assessments/:assessmentId/items/order` with the two-pass update (D4), "Move up" and "Move down" in the editor (D10). `assessment_items_locked` allows the update of `position` in a draft; the version check of the same trigger also runs, which is why a draft with a retired version cannot be reordered until that question is removed.

Answered as assumed, no design change: C8 (D5 step 3), C10 (D2), C11 (D3 `updateDraft`), C13 (D2: the lead lecturer check does not look at who wrote the exam).

Also applied: `addItem` refuses a question that feature 005 has archived (409 `question_archived`, D4), and each user story phase with client work gets a unit test task with Vitest and React Testing Library (Test approach).

## Changes of 22 Nov 2026 (Sprint 1 as built)

Sprint 1 is on `main`. The points below bring this plan in line with that code and correct three things found when the plan was read against the database scripts and the contract. The shared list is in `specs/README.md`, "As built after Sprint 1". No acceptance criterion changes.

- **Review page keyed by the exam (correction).** The route was `/exam-approvals/:approvalId`, but no endpoint returns one request by its id, and a withdrawn request is in no list: after a reload the page could not show the notice of AC-006-US3-12. The route is now `/exam-approvals/:assessmentId`. The page reads the exam with `GET /api/assessments/:assessmentId`, which the lead lecturer may call for an exam with at least one request and which carries `approvals` and `canDecideApproval`. No endpoint is added. (D10, T040, T041)
- **Submitting an exam that is not a draft (correction).** For an approved, published or cancelled exam with no pending request the insert trigger answers `assessment_approvals_state` before the status update runs; the contract promises `assessments_status_transition`. Step 0 of `submitForApproval` now answers that code itself. (D6, T031, T033)
- **Priorities.** US-3.5 and US-3.7 are Must since 13 Nov 2026; the spec header and stories now say so instead of the note "read Must". FR-018 names the resubmission after a withdrawal as the exception to "one request per submission".
- **Client structure.** `features/assessments/` is created by feature 005 (T018); this feature adds its routes there and adds them to `frontend/src/app/router.tsx`: the `classRoutes` array joins the hand-written list of class tabs (today `[...classRoutesClasses, ...classRoutesMaterials]`), and the other routes of D10 join the route list. `ClassLayout` gets no special case: the entry carries its own `visible(classDetail, user)`. `RequireRole` takes one `role`; `/exam-approvals` is inside `<RequireRole role="LECTURER">` and the server decides who leads a subject group. `AppLayout.tsx` gets two `NavLink`s, not entries of a menu list.
- **Seed.** `departments.leader_id` is not set by the Sprint 1 seed; row 23 of data-model.md section 6 sets it (T010), and the interface `SeedData` of `backend/scripts/seed.ts` gets the new sections.
- **Notifications.** `backend/src/notifications/notifications.module.ts` exists as an empty module; T006 and T007 create `NotificationsService.notify` as planned.
- **List of a class.** The contract promises the filter `status` and pagination for `GET /api/classes/:classId/assessments`; T011 and T015 now name them.
- **Test factories.** Named and shaped like those of Sprint 1: `createAssessment(db, { … })`, `createApprovedExam(db, { … })`.
- **Journeys.** The Playwright project is not built yet (001 T004 and T056, 002 T016, 003 T006); the journey tasks of this feature start after them.
- **Screens.** Before the first frontend task the screens of D10 are designed with the skill `evon:ui-ux`, on the design recorded in `DESIGN.md` by feature 005 (T073; `docs/process/working-with-specs.md`, section 3).
- **Business rules cited.** AC-006-US1-13 (reorder the questions of a draft) and AC-006-US6-06 (cancelling a published assessment cancels its attempts in progress) check the decisions of 14 Nov 2026 recorded under BR4 but cited no rule; they now cite BR4, so a change of BR4 leads to them through `specs/traceability.md`.

## Decisions of 22 Nov 2026 (sprint planning)

`Questions_Human.md`, section F.

- **F2**: US5 (replace, T047 to T051, T071) moves to Sprint 3; its tasks carry the mark `(Sprint 3)`. `AssessmentsService.replace`, its route and the action "Replace" are not built in Sprint 2. The cancellation of story 6 stays, and with it the cancelling of attempts in progress that feature 007 relies on. The archive action of feature 005 also moves, so the case `question_archived` of T012 sets `questions.archived_at` directly.
- **F5, F7**: the assumptions of the spec are confirmed; no design change. Open questions 1 and 11 are closed.
- **F6**: the lead lecturer reads the answer keys without a teaching assignment and without a bank permission (D2 already allows the read; AC-006-US3-14 and T031 name the case).
- **F10**: no code task before SRS version 2 has the UC numbers (tasks.md, "Format").
- **F12**: the review page keyed by the exam is confirmed.
- **F13**: two application-only rules are recorded in "Complexity Tracking".

## Changes of 1 Dec 2026 (Sprint 2 as built, for the story carried to Sprint 3)

Story 5 (US-3.8, UC-34) is built in Sprint 3 under plan task 3.6. The points below bring the parts of this plan that its tasks rely on in line with the code of Sprint 2 on `main`. Nothing here changes a requirement of spec.md.

- **Step 3 of the publication (D5, made exact).** The audit row `assessment.cancel` of the original is written only when the conditional update changed a row. The lecturer can cancel the original directly before the replacement is published; the publication then succeeds and the original keeps its one cancellation row. Step 3 sends no notification: the payload of the publication already has `replacesAssessmentId` (built in Sprint 2), and the students get one notification, as after a direct cancellation. Confirmed 5 Dec 2026 (G25).
- **Replacement in a closed class (D8, gap).** D8 did not say what happens in a closed class. `createDraft` refuses a new assessment there with `assessments_class_closed` (FR-009, AC-006-US1-10), and the database refuses every publication in a closed class, so a replacement draft could never be published. `replace` gives the same refusal as `createDraft`. Confirmed 5 Dec 2026 (G21).
- **Message of `assessment_not_published` (gap).** The plan gave the code without a text; it is now in "Errors raised by the application" and goes into `MESSAGES` of `assessments.service.ts`. Confirmed 5 Dec 2026 (G24).
- **Where the action is (D10, as built).** The actions of the editor are in `AssessmentActions.tsx`, not in `AssessmentEditorPage.tsx`; the confirmations other than "Cancel" use `ConfirmActionDialog`. `ClassAssessmentsPage` has no action per row besides "Open". "Replace" is therefore an action of the editor only.
- **Titles in "Replaces: …" and "Replaced by: …" (D10, gap).** `AssessmentSummary` gives `replacesAssessmentId` and `replacedByAssessmentId`, not the titles. The client reads the linked assessment with the existing `GET /api/assessments/:assessmentId` (`useAssessment`); a lecturer of the class may read it in every state. The contract is not changed. Confirmed 5 Dec 2026 (G22).
- **Skipped questions (D10, gap).** `skippedItems` is in the answer of the replacement request only and is not stored. The client shows the notice on the page of the new draft, once, and carries the list there in the navigation state.
- **Second replacement (AC-006-US5-03).** The client does not offer "Replace" when `replacedByAssessmentId` is set; the line "Replaced by: …" opens the existing replacement. The server still answers 409 `uq_assessments_replaces`. Confirmed 5 Dec 2026 (G23).
- **Already built.** `replacesAssessmentId` and `replacedByAssessmentId` in `toAssessmentSummary` and in the client types; the message of `uq_assessments_replaces`; the warning of the cancel dialog for a replacement draft (open question 5); the journey file with the cancellation half of quickstart part D; the factories for assessments and attempts.
- **Role matrix and audit test.** `backend/test/assessments/assessment-roles.api-spec.ts` lists the endpoints built in Sprint 2; T049 adds the route `replacement`. `assessment-audit.api-spec.ts` has no case for a replacement; T047 covers the rows `assessment.replace` and the two rows of the publication of a replacement.
- **Quickstart part C step 11 (correction).** The step expected the server message for a missing exam window. As built, "Publish" is disabled while the list "Before publishing" misses "Exam window" (D10), so the message is never shown on the screen. The step now describes the disabled button and sends the request with the developer tools to see the message (finding 3 of `docs/testing/test-report-sprint-2.md`).

## Decisions of 5 Dec 2026

`Questions_Human.md`, section G. The five answers that concern story 5 (G21 to G25) keep what the revision of 1 Dec 2026 wrote; nothing in the design changes. They are marked as decided in D5, D8, D10, "Errors raised by the application", contracts/api.md and tasks T047 to T051 and T071.

- **G21**: a replacement in a closed class is refused with 409 `assessments_class_closed`, as `createDraft` refuses a new assessment there (D8; T047, T048).
- **G22**: the titles in "Replaces: …" and "Replaced by: …" are read with the existing `GET /api/assessments/:assessmentId`; `AssessmentSummary` keeps only the ids (D10; T050, T051).
- **G23**: "Replace" is not offered when the assessment already has a replacement; "Replaced by: …" opens it; the server still answers 409 `uq_assessments_replaces` (D10; T051, T071).
- **G24**: the message of `assessment_not_published` is "Only a published assessment can be replaced." (D8, errors table; T048).
- **G25**: publishing a replacement writes one notification, `change` `published` with `replacesAssessmentId`; feature 011 words it as a replacement; the cancelled original gets no notification of its own (D5 step 3; T047, T049).

G4 belongs to features 009 and 010 but touches story 5: an original that is cancelled by the publication of its replacement is a cancelled assessment like any other, so the results of its submitted attempts stay with it and are never published; only the lecturers of the class read them. This feature writes no result, and no task of it changes.
