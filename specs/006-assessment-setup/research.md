# Research: Assessment setup and publishing

Only decisions that had a real alternative. No new library is needed.

## R1. Publication is one conditional update; the database names the failing rule

- **Decision**: `publish` runs `UPDATE … SET status = 'published' WHERE id = … AND status IN ('draft', 'approved')` in a transaction and lets the trigger `assessments_guard` and the CHECK constraints refuse. No `validateForPublication()` in the service.
- **Rationale**: Constitution II (the application relies on the database rules and does not re-implement them). The rules already exist, are tested by the smoke test and hold under concurrency (the trigger locks the class row; `assessment_items_guard` locks the assessment row). A second implementation in TypeScript could only disagree with them.
- **Alternatives considered**: a service method that collects every failed rule and answers with a list (Sequence 4): friendlier in one case (several things missing at once) but duplicates five rules. The friendliness is kept another way: the editor computes a readiness list from data it already has and disables "Publish".

## R2. "Nothing changes after the draft state" is a condition of the update statement

- **Decision**: settings are changed with `UPDATE … WHERE id = … AND status = 'draft'`; no row → 409 `assessment_not_draft`.
- **Rationale**: the database locks `kind`, `purpose`, `max_attempts`, `score_policy` after the draft state and the remaining settings only during approval; title, instructions and times of a published assessment stay changeable in the database. The spec freezes them too (US-3.6 "published content is frozen"). A check "read the state, then update" would let a change slip in while a publication commits in between; the condition in the WHERE clause cannot.
- **Alternatives considered**: `SELECT … FOR UPDATE` before the update: same safety, one more statement.

## R3. A withdrawal keeps the pending request row and the next submission uses it again

Changed on 14 Nov 2026 (C12: a lecturer may withdraw an exam that is pending approval). The first draft offered no withdrawal.

- **Decision**: `withdraw` changes only the assessment (`pending_approval` → `draft`). The request row stays `pending`, is shown as withdrawn (derived: request pending, assessment not pending approval), cannot be decided, and is used again by the next submission instead of a new row.
- **Rationale**: the database allows `pending_approval` → `draft` without a rejection, but gives no way to close the request: `approval_status` has no value for it, a decision must name the lead lecturer (`assessment_approvals_leader`) and needs the exam to be pending (`assessment_approvals_state`), and the row cannot be deleted (`assessment_approvals_no_delete`). A second pending row is refused by `uq_assessment_approvals_pending`, and the transition back to `pending_approval` needs exactly one pending row (`assessments_need_request`), which the kept row is. No schema change is needed.
- **Cost**: the approval history shows one request for "submit, withdraw, submit again", with the time and the lecturer of the first submission (`requested_by` and `requested_at` are immutable). The audit trail has one row per step.
- **Alternatives considered**: (a) a value `withdrawn` in `approval_status`, one row per submission: the clean model, but a schema change with a new guard rule; proposed to the database owner as an optional improvement (plan, open question 10). (b) Recording the withdrawal as a rejection in the name of the lead lecturer: a false record. (c) No withdrawal: contradicts the answer.

## R4. Rejection returns the exam to draft in the same transaction

- **Decision**: `decide('rejected')` sets the request to `rejected` and the exam to `draft`.
- **Rationale**: after a rejection the lecturer must edit; the database allows `pending_approval` → `draft` and requires the decision to be recorded while the exam is still pending, which fixes the order of the two statements.
- **Alternatives considered**: leave the exam pending after a rejection and add a separate "reopen" action: one more step with no use.

## R5. Reordering sends the whole order and rewrites the positions in two passes

Changed on 14 Nov 2026 (C14: reordering is needed). The first draft had no reorder.

- **Decision**: a new item still gets `position` = highest position + 1. One endpoint takes the complete list of item ids in the new order; in one transaction the service locks the items, adds the highest position to every position, then writes 1..n.
- **Rationale**: `uq_assessment_items_position` is not deferrable and is checked row by row, and positions must be greater than 0 (`ck_assessment_items_position`), so a direct swap or a shift meets a duplicate. Moving every row first to the range above all positions in use makes both passes free of duplicates whatever the row order. Sending the whole list makes the request idempotent and lets the server detect that the items changed in the meantime.
- **Alternatives considered**: (a) "move item to position k" with a shift of the rows between: fewer rows written, but each shift needs its own two passes and the client and the server can disagree about the starting order. (b) Making the constraint deferrable: a schema change for one operation. (c) Fractional or spaced positions (10, 20, 30): the column is a `smallint` meant to be shown as the question number; spacing only postpones the renumbering. (d) Drag and drop in the client: a new dependency; two buttons per row do the job.

## R6. The lead-lecturer check lives in `policy`

- **Decision**: `AssessmentPolicy.isLeadLecturerOfClass(user, classId)` and `ledDepartmentIds(user)` in `backend/src/policy/`.
- **Rationale**: it is a permission question answered from `departments`, `courses` and `classes` through `prisma`, exactly what Architecture 3.3 assigns to `policy`. The database repeats the check for the decision itself (`assessment_approvals_leader`), but reading an exam and listing requests need it too.
- **Alternatives considered**: adding the operation to `ClassPolicy` (feature 002's file): a second file avoids editing a class that Class Diagram 4a fixes.

## R7. Replacement copies settings and items

- **Decision**: `replace` inserts the new draft and copies the items in one transaction.
- **Rationale**: US-3.8 is "replace with a corrected one"; a correction changes little, so the draft must start as a copy. `INSERT … SELECT` over `assessment_items` is one statement. Items whose version was retired cannot be copied (`assessment_items_version`) and are reported instead of failing the whole action.
- **Alternatives considered**: an empty linked draft: the lecturer would rebuild the assessment by hand.

## R8. Minimal notification write path now, inside `notifications`

- **Decision**: `NotificationsService.notify(tx, event, recipientIds)` is added to the module `notifications` by this feature.
- **Rationale**: the "Done when" of US-3.6 says "students are notified"; Architecture 3.3 makes `notifications` the only writer of its tables and lets `assessments` depend on it. Feature 004 postponed its notification to feature 011 because SRS version 1 had no acceptance bullet for it; for US-3.6 the backlog has one.
- **Alternatives considered**: (a) postpone to feature 011 as feature 004 did: the story would not meet its "Done when". (b) Insert into `notification_events` directly from `assessments`: breaks "each table is written by one module".
