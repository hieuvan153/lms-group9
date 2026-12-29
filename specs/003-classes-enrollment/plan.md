# Implementation Plan: Classes and enrollment

**Branch**: `003-classes-enrollment` | **Date**: 2026-11-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/003-classes-enrollment/spec.md`

## Summary

Fill the module `classes` with the design classes of Class Diagram 4b (`ClassesController`, `ClassesService`, `EnrollmentsService`, `RosterImportService`) and the messages of Sequence Diagram 2: course and term catalog, classes and their status, teaching assignments with one responsible lecturer, roster import from .xlsx with account creation, enrollment status changes with history, roster delegation, and "My classes". The client gets "My classes" (UI 2), the class page frame, the roster page (UI 4) and the administration pages for courses, terms, classes and teaching assignments. All data rules are those of the database (R1, R2 of `02_business_rules.sql`); the services check who may act and map refusals.

## Technical Context

**Language/Version**: TypeScript on Node.js 24 LTS (as feature 001)

**Primary Dependencies**: from 001 and 002. New: `exceljs` (reads the .xlsx roster; also builds the test fixtures). File upload uses the multer integration that ships with `@nestjs/platform-express`.

**Storage**: PostgreSQL 18; tables `courses`, `academic_terms`, `classes`, `teaching_assignments`, `enrollments`, `enrollment_status_history`, `audit_logs`; read: `departments`, `users`, `user_roles`, `student_profiles`, `lecturer_profiles`. Accounts are written only through `UsersService` (feature 002). The roster file is held in memory during the import and not stored.

**Testing**: Jest unit tests beside the code, Supertest API tests in `backend/test/classes`, Vitest with React Testing Library for the unit tests of the client, beside the code; Playwright journeys in `e2e/tests`

**Target Platform**: as feature 001

**Project Type**: Web application (API + client)

**Performance Goals**: a 200-row roster imported within 30 seconds (SC-002); "My classes" within the 3-second page load of NFR1

**Constraints**: module `classes` may depend only on `auth`, `policy`, `prisma` (Architecture 3.3); no schema change; rules of the database are relied on, not re-implemented

**Scale/Scope**: 24 endpoints, 7 screens or panels, 80 tasks

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Result |
|---|---|
| I. Requirements come first | Pass. Implements US-1.1 to US-1.5, UC-4, UC-11 to UC-18, BR1, BR2, BR16. The two `[NEEDS CLARIFICATION]` items of the draft were decided on 13 Nov 2026 (one query filter; no transition table); none remains. |
| II. The database guards data, the application guards access | Pass. Uniqueness, "one responsible lecturer", "teaching excludes enrollment", history in sync and "no delete" are left to the constraints and triggers listed below. The service adds only what the database does not know: who may act, the two allowed class status changes, the closed-class rule for the import (SRS assumption 4), the Lecturer role of an assignee. |
| III. Simplicity first | Pass. One new dependency (`exceljs`). Each roster row is one small transaction; no queue, no background job, no stored import record. Changing delegation reuses "end row, insert row". |
| IV. Think before coding | Pass. Assumptions in the spec; deviations from the diagrams in "Design decisions". |
| V. Surgical changes | Pass. Outside `classes` only: the menu list and router of the client `app`, `rule-messages.ts`, `.env.example`, `env.ts` (one setting). |
| VI. Goal-driven, test-first work | Pass. Every scenario maps to a test at the end of tasks.md; each endpoint has an allowed and a refused case per role. |

Re-check after design: no violation.

## Project Structure

### Documentation (this feature)

```text
specs/003-classes-enrollment/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md, tasks.md
├── contracts/api.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
.env.example                               CHANGED: ROSTER_MAX_BYTES
backend/
├── package.json                           CHANGED: exceljs
├── src/
│   ├── config/env.ts                      CHANGED: ROSTER_MAX_BYTES (default 5242880)
│   ├── prisma/rule-messages.ts            CHANGED: messages for the rule ids of this feature
│   └── classes/
│       ├── classes.module.ts              CHANGED: imports AuthModule, PolicyModule; exports ClassesService, EnrollmentsService
│       ├── courses.controller.ts          CoursesController
│       ├── courses.service.ts             CoursesService
│       ├── terms.controller.ts            TermsController
│       ├── terms.service.ts               TermsService
│       ├── classes.controller.ts          ClassesController
│       ├── classes.service.ts             ClassesService
│       ├── enrollments.service.ts         EnrollmentsService
│       ├── roster-import.service.ts       RosterImportService
│       ├── roster-row.ts                  RosterRow, ImportSummary, EnrollResult, reason codes
│       ├── dto/                           create-course, update-course, create-term, update-term, create-class,
│       │                                  list-classes, assign-lecturer, replace-responsible, end-assignment,
│       │                                  roster-delegation, list-enrollments, change-enrollment-status
│       └── *.spec.ts
└── test/
    ├── classes/
    │   ├── roster-fixtures.ts             builds the seven roster workbooks of the test plan in memory
    │   ├── catalog.api-spec.ts, catalog.api-spec.ts, classes.api-spec.ts, classes.api-spec.ts
    │   ├── teaching-assignments.api-spec.ts, roster-import.api-spec.ts
    │   ├── enrollments.api-spec.ts, teaching-assignments.api-spec.ts, audit.api-spec.ts
    └── helpers/factories.ts               unchanged (builders exist from 001)
frontend/src/
├── app/AppLayout.tsx                      CHANGED: menu entries Courses, Terms, Classes (Admin); My classes
├── app/router.tsx                         CHANGED: class layout route with child routes from features
└── features/classes/
    ├── routes.tsx                         CHANGED: `routes` and `classRoutes`
    ├── api.ts                             data hooks
    ├── MyClassesPage.tsx                  MyClassesPage (UI 2)
    ├── ClassLayout.tsx                    class page frame: breadcrumb, status label, tabs, read-only notice
    ├── RosterPage.tsx                     RosterPage (UI 4)
    ├── ChangeStatusDialog.tsx, ImportSummaryPanel.tsx, EnrollmentHistoryDialog.tsx
    ├── CoursesPage.tsx, TermsPage.tsx     Admin
    ├── ClassesAdminPage.tsx               Admin: list, create, activate, close
    ├── TeachingAssignmentsPage.tsx        Admin: assignments of one class
    └── *.test.tsx                         client unit tests next to the screen they test (tasks T076 to T080)
e2e/
├── fixtures/rosters/*.xlsx                the seven roster files, written by `npm run fixtures:rosters` in backend/
└── tests/class-setup.spec.ts, my-classes.spec.ts, roster.spec.ts, enrollment-status.spec.ts
```

**Structure Decision**: everything inside the existing module `classes` and the client folder `features/classes`. Courses and terms get their own small controller and service each; the class diagram notes that these "follow the same pattern controller → service".

## Design decisions

### D1. Design classes

Names and operations as in the table of `docs/design/class-diagram.md`.

| Class | Operations of the diagram | Added (not drawn; same pattern) |
|---|---|---|
| `MyClassesPage` | `load()`, `openClass(classId)` | – |
| `RosterPage` | `importRoster(file)`, `changeStatus(enrollmentId, status, reason)`, `showSummary(summary)` | `setDelegation(allowed)` (UI 4 note 3) |
| `ClassesController` | `listMyClasses()`, `createClass(dto)`, `activate(classId)`, `close(classId)`, `assignLecturer(classId, dto)`, `importRoster(classId, file)`, `changeEnrollmentStatus(enrollmentId, dto)` | `list`, `get`, `listAssignments`, `replaceResponsible`, `endAssignment`, `setRosterDelegation`, `listEnrollments`, `getEnrollment` |
| `ClassesService` | `listForUser(userId)`, `create(dto)`, `activate(classId)`, `close(classId)`, `assignLecturer(classId, lecturerId, role)` | `list(filter)`, `get(classId, user)`, `listAssignments(classId)`, `replaceResponsible(classId, lecturerId)`, `endAssignment(assignmentId, reason)`, `setRosterDelegation(classId, allowed)` |
| `EnrollmentsService` | `enroll(classId, studentId)`, `changeStatus(enrollmentId, status, reason, actor)`, `findActive(classId, userId)` | `listForClass(classId, filter)`, `get(enrollmentId)` |
| `RosterImportService` | `importRoster(classId, file, actor)`, private `parseWorkbook(file)`, private `validateRows(rows)` | – |
| `CoursesController` / `CoursesService`, `TermsController` / `TermsService` | not drawn | `list`, `create`, `update`, `archive` (courses), `remove` |

Deviations: `listForUser` takes the `CurrentUser` instead of the id, because roles decide which lists apply; every writing operation also takes the acting user (for `created_by`, `assigned_by`, `approved_by`, `changed_by` and the audit row); `enroll` also takes an optional transaction client, because the import calls it inside the row's transaction.

### D2. Who may call what

- Courses, terms, class administration, teaching assignments, delegation: `@Roles('ADMIN')`.
- `GET /api/me/classes`: any signed-in user.
- `GET /api/classes/:id`: Admin, or `ClassPolicy.classRoleOf(user, classId)` not null.
- Roster list, enrollment detail, import, status change: `ClassPolicy.canManageRoster(user, classId)`.
- Refusal rule of feature 002: a caller who is not allowed gets 403 `not_allowed` whether or not the class or enrollment exists. Only the Admin gets 404 for an unknown id. For an enrollment id the service loads the row first: unknown → 404 for an Admin, 403 for everyone else.

### D3. Courses and terms

- Create and update go straight to the database; `uq_courses_code`, `uq_academic_terms_code` and `ck_academic_terms_dates` decide. The DTO checks formats only (data-model.md section 5). `departmentId` must refer to an existing department, otherwise 400 `validation_failed`.
- Archive: set `archived_at` to the database time; archiving twice is a no-op. There is no "unarchive" (not in the SRS).
- Delete: a plain delete; the foreign keys decide (`classes_course_id_fkey`, `classes_term_id_fkey`, and for a course also `materials_course_id_fkey` and `question_banks_course_id_fkey`).

### D4. Classes

- `create(dto, actor)`: the course must exist and not be archived (else 400 `validation_failed` / 409 `course_archived`), the term must exist (else 400); insert with `status = 'draft'`, `created_by`. `uq_classes_term_code` decides the uniqueness.
- `activate(classId)`: current status must be `draft` (else 409 `class_status_transition`); update to `active` inside `prisma.transaction`. The deferred rule `classes_active_has_responsible` refuses at COMMIT when no responsible lecturer exists.
- `close(classId)`: current status must be `active` (else 409 `class_status_transition`); update to `closed`.
- `listForUser(user)`: union of (a) classes where the user has a current assignment, when the user holds LECTURER, with `myRole` = the `teaching_role`; (b) classes where the user has an `active` enrollment, when the user holds STUDENT, with `myRole` = `student`. Only classes with status `active` or `closed` are included; a draft class is not listed (decided 13 Nov 2026; spec, AC-003-US2-13). Ordered by term start date descending, then class code. The client shows the rows of the role view in use.
- `get(classId, user)`: the class with course, term, `myRole`, `canManageRoster`, `readOnly` (`status = 'closed'`) and the current responsible lecturer.

### D5. Teaching assignments

All in `ClassesService`, each inside `prisma.transaction`, times from `DbClock`.

- `assignLecturer(classId, lecturerId, role, actor)`: the user must hold an active LECTURER role and have a lecturer profile (else 409 `lecturer_role_required`); insert the row with `assigned_by`. The database refuses a second current assignment of the same lecturer (`uq_teaching_assignments_current`), a second responsible lecturer (`uq_teaching_assignments_responsible`) and an actively enrolled person (`membership_exclusive`).
- `replaceResponsible(classId, lecturerId, actor)`: in one transaction: (1) the lecturer is already the responsible one → 409 `already_responsible`; (2) end the current responsible row, if any (`valid_to` = now, `end_reason` "Replaced as responsible lecturer"); (3) end the lecturer's own current row in this class, if any (`end_reason` "Became responsible lecturer"); (4) insert the new row with `teaching_role = 'responsible'`, `can_manage_roster = false`. The deferred rule sees one responsible lecturer at COMMIT.
- `endAssignment(assignmentId, reason, actor)`: set `valid_to` = now and `end_reason`. The database refuses an assignment that is already ended (`teaching_assignments_period`) and, at COMMIT, an active class left without responsible lecturer (`classes_active_has_responsible`).
- `setRosterDelegation(classId, allowed, actor)`: find the current responsible row; none → 409 `no_responsible_lecturer`; same value → no change; otherwise end the row (`end_reason` "Roster delegation granted" or "Roster delegation removed") and insert a new responsible row for the same lecturer with `can_manage_roster = allowed`, in one transaction. `teaching_role` and `can_manage_roster` are immutable columns (`teaching_assignments_immutable`), so a change is always "end and insert"; this is also what records the grant and its period.

### D6. Roster import (`RosterImportService.importRoster(classId, file, actor)`)

1. `ClassPolicy.canManageRoster(actor, classId)` else `notAllowed()`. Class `closed` → 409 `class_closed`.
2. Before ExcelJS builds the workbook model, `checkRosterArchive` sequentially checks actual expanded ZIP bytes and parses XML without retaining its model. Limits: 128 ZIP entries, 16 MiB expanded, 100,000 XML elements, 5,000 data rows per worksheet (including sparse positions), and 1,000 characters per cell/shared string. A violation answers 422 `roster_file_invalid` before any row is imported.
3. `parseWorkbook(file)`: the name must end in `.xlsx` and the content must load with `exceljs`; first worksheet; row 1 = headers of columns A to C, compared after trimming and lower-casing with `student code`, `full name`, `email` (or `e-mail`). Any failure → 422 `roster_file_invalid` with a message that names the problem (for example "Column 3 must be 'email'."). Returns one `RosterRow { row, studentCode, fullName, email }` per data row; rows with three empty cells are dropped; `row` is the row number in the file (header = 1).
4. `validateRows(rows)`: per row, set a rejection reason when: `studentCode` empty (`missing_student_code`) or not 1 to 20 letters and digits (`invalid_student_code`); `email` empty (`missing_email`) or not a valid e-mail after lower-casing (`invalid_email`); the e-mail belongs to an account whose student code differs (`email_belongs_to_other_student`, through `UsersService.findByEmail`); the student code belongs to an account whose e-mail differs from the e-mail of the row (`email_mismatch`, through `UsersService.findByStudentCode`; decided 13 Nov 2026); no account has the code or the e-mail and `fullName` is empty (`missing_full_name`).
5. For each row without a rejection, in file order, one `prisma.transaction`: lock the class with `SELECT status ... FOR NO KEY UPDATE` and recheck that it is not closed, then `UsersService.findOrCreateStudent(studentCode, fullName, email, actor, tx)` → `{ user, created }`; `EnrollmentsService.enroll(classId, user.id, actor, tx)` → `EnrollResult`. When the result is not `enrolled`, the transaction is rolled back, so a refused row creates no account and grants no role. Closing the class waits for the current row's transaction. If closure wins before a later row, keep committed rows and reject that row and all remaining rows with `class_closed` in the summary.
6. `EnrollmentsService.enroll`: `ClassPolicy.isTeaching(studentId, classId)` → `{ outcome: 'rejected', reason: 'teaches_class' }`; an enrollment of this student in this class exists → `{ outcome: 'skipped', reason: 'already_enrolled' }` when `active`, else `'enrollment_not_active'` with the status; otherwise insert `enrollments` (`approved_by` = actor) and `enrollment_status_history` (`status` `active`, `changed_by` = actor, `reason` "Roster import") and the audit row → `{ outcome: 'enrolled' }`.
7. Database fences inside the row transaction: `membership_exclusive` → rejected `teaches_class`; `uq_enrollments_class_student` → skipped `already_enrolled` (two imports at once); read with `ruleIdOf` of feature 001. `findOrCreateStudent` refusing with `student_role_revoked` → rejected `student_role_revoked` (decided 20 Nov 2026), and with `admin_account` → rejected `admin_account` (decided 29 Dec 2026). Any other error → the row is rejected with `could_not_import` and the error is logged with the request id; the import goes on.
8. Answer 200 with `ImportSummary` (contracts/api.md).

### D7. Enrollment status (`EnrollmentsService.changeStatus(enrollmentId, status, reason, actor)`)

- `canManageRoster(actor, enrollment.class_id)` else `notAllowed()`.
- Same status → 409 `enrollment_status_unchanged`. Any other of the four statuses is accepted (spec, AC-003-US5-12).
- One transaction: update `status` and `ended_at` (NULL for `active` and `suspended`, now for `withdrawn` and `completed`, as `ck_enrollments_ended` requires); insert the history row (`changed_at` is set by the database); insert the audit row.
- The database refuses `active` for a person who currently teaches the class (`membership_exclusive`).
- The reason is required by the DTO: 1 to 500 characters after trimming.
- Access is not touched here: `ClassPolicy.hasActiveEnrollment` reads the new status on the student's next request.

### D8. Client

- `MyClassesPage` (UI 2): table with class code, course, term, status label (Draft, Active, Closed), my role, action "Open" or "Open (read-only)"; filters by term and status and a search field work on the loaded list; empty state "You have no classes yet."; rows are those of the role view in use.
- `ClassLayout`: breadcrumb "My classes / <class code>", title with status label, the notice "This class is closed. It is read-only." for a closed class, tabs: "Materials" (route supplied by feature 004; hidden for a user who is only Admin) and "Roster" (shown when `canManageRoster`). `app/router.tsx` composes `/classes/:classId` from `ClassLayout` and the `classRoutes` exported by the feature folders, so `features/materials` adds its tab route without importing from `features/classes`.
- `RosterPage` (UI 4): "Import from Excel" (file chooser for `.xlsx`), delegation check box (Admin only; disabled with a hint when the class has no responsible lecturer), enrollment table with "Change status" per row and a link to the history, the summary panel with the four numbers and the table of skipped and rejected rows. "Import from Excel" is hidden in a closed class.
- `ChangeStatusDialog` (UI 4 note 6): new status, required reason, "Cancel" left of "Save"; "Save" stays disabled until a reason is typed.
- Admin pages: `CoursesPage`, `TermsPage`, `ClassesAdminPage` (list with filters, "New class", "Activate", "Close", links "Lecturers" and "Roster"), `TeachingAssignmentsPage` (current and past assignments, "Assign lecturer" with the lecturer search of `GET /api/users?role=LECTURER&search=`, "Replace responsible lecturer", "End").
- Server messages of 409 answers are shown in the form or dialog that caused them.

### D9. Audit rows

Written with `tx.audit_logs.create` in the same transaction:

| `action` | `entity_type` | Data |
|---|---|---|
| `enrollment.create` | `enrollment` | new: `{ class_id, student_id, status: 'active' }`, reason "Roster import" |
| `enrollment.status_change` | `enrollment` | old `{ status }`, new `{ status }`, `reason` |
| `teaching_assignment.assign`, `.end`, `.replace_responsible` | `teaching_assignment` | old/new `{ class_id, lecturer_id, teaching_role }` |
| `roster_delegation.grant`, `.remove` | `teaching_assignment` | old/new `{ can_manage_roster }` |

## Database rules and API errors

Raised by the database, mapped by feature 001 to 409 with `error.code` = rule id; this feature adds the messages:

| Rule id | Raised by | Message |
|---|---|---|
| `uq_courses_code` | create or update course | "This course code is already used." |
| `uq_academic_terms_code` | create or update term | "This term code is already used." |
| `ck_academic_terms_dates` | create or update term | "The end date must be after the start date." |
| `classes_course_id_fkey`, `materials_course_id_fkey`, `question_banks_course_id_fkey` | delete course | "The course is in use and cannot be deleted. Archive it instead." |
| `classes_term_id_fkey` | delete term | "The term has classes and cannot be deleted." |
| `uq_classes_term_code` | create class | "This class code is already used in the term." |
| `classes_active_has_responsible` | activate class; end assignment | "An active class needs exactly one responsible lecturer." |
| `uq_teaching_assignments_responsible` | assign lecturer | "The class already has a responsible lecturer. Use 'Replace responsible lecturer'." |
| `uq_teaching_assignments_current` | assign lecturer | "This lecturer is already assigned to the class." |
| `membership_exclusive` | assign lecturer; reactivate enrollment | "A person cannot teach a class and be an active student of it." |
| `teaching_assignments_period` | end assignment | "This assignment has already ended." |

Handled inside the import and never returned as an HTTP error: `membership_exclusive`, `uq_enrollments_class_student`.

Must never surface (a defect if they do): `classes_immutable`, `teaching_assignments_immutable`, `ck_teaching_assignments_delegation`, `enrollments_immutable`, `enrollments_history_in_sync`, `ck_enrollments_ended`, `ck_enrollments_period`, `enrollment_status_history_append_only`, `enrollments_no_delete`, `teaching_assignments_no_delete`, `ck_courses_credits` (the DTO checks the range first).

Errors raised by the application:

| Status | Code | When |
|---|---|---|
| 403 | `not_allowed` | role or class check failed |
| 404 | `not_found` | unknown id, for a caller who may see the resource |
| 400 | `validation_failed` | DTO rule; unknown course, term or department id in a body |
| 409 | `course_archived` | new class for an archived course |
| 409 | `class_status_transition` | activate a class that is not a draft; close a class that is not active |
| 409 | `lecturer_role_required` | assignee does not hold the Lecturer role |
| 409 | `already_responsible` | replace by the lecturer who already is responsible |
| 409 | `no_responsible_lecturer` | delegation for a class without responsible lecturer |
| 409 | `class_closed` | roster import into a closed class |
| 409 | `enrollment_status_unchanged` | new status equals the current one |
| 413 | `file_too_large` | roster file over `ROSTER_MAX_BYTES` |
| 422 | `roster_file_invalid` | not an .xlsx workbook, or a header column missing |

## Test approach

| Level | What | Where |
|---|---|---|
| Unit (real database) | `RosterImportService`: `parseWorkbook` and `validateRows` per reason code; `EnrollmentsService.enroll` and `changeStatus`; `ClassesService` status changes, `replaceResponsible`, `setRosterDelegation`, `listForUser` | `backend/src/classes/*.spec.ts` |
| API | every endpoint: allowed case, refused case per role (Admin, responsible lecturer with and without delegation, supporting lecturer, student, no session); the seven roster files; history and audit rows; same answer for a foreign and an unknown class | `backend/test/classes/*.api-spec.ts` |
| Client unit | course and term forms (checks in the browser, server message); `MyClassesPage` (rows of the role view, read-only action, filters, empty state); `ClassLayout` (read-only notice, "Not allowed", tabs by `visible`); `TeachingAssignmentsPage` (current and past, confirmation); `ImportSummaryPanel` and `RosterPage` (four numbers, detail rows, file message, closed class); `ChangeStatusDialog` (reason required) and the delegation check box | `frontend/src/features/classes/*.test.tsx` |
| System | T-1.1-1 to T-1.1-3, T-1.2-1 to T-1.2-3 and T-1.2-5, T-1.3-1 to T-1.3-3, T-1.4-1 to T-1.4-8, T-1.5-1 to T-1.5-3 (class page part), T-7.3-2, T-7.3-3, T-7.3-5 | `e2e/tests/*.spec.ts` |
| Manual | SC-001 with a stopwatch; a 200-row roster (SC-002) | quickstart.md |

Tests never change the seed classes: each test builds its own class, lecturers and students with the factories and imports the roster fixtures into it. The roster fixtures use the e-mails and codes of the test plan only in the Playwright journeys, which run on a freshly loaded seed.

Client unit tests (Vitest and React Testing Library, set up by feature 001; decided 14 Nov 2026) are written before the client code of each story (tasks T076 to T080), replace `shared/api/http` with `vi.mock`, and cover client logic only; the journeys of a whole screen stay with Playwright.

## Complexity Tracking

No violation of the constitution; nothing to justify.

## Open questions

1. **Draft classes in "My classes"** (spec, AC-003-US2-13). Implemented: listed. If the answer is "no", `listForUser` adds a status filter.
2. **Allowed status changes** (spec, AC-003-US5-12). Implemented: any change to a different status. If the answer is "only State diagram 2", `changeStatus` gets a small table of allowed pairs.
3. **Department of a course**: required by the schema, absent from UC-17. The SRS should say so in its next version.
4. **Existing student code with a different e-mail in the file**: enrolled by code (assumption). The Product Owner may prefer a rejection or a warning in the summary.
5. **Manual single enrollment**: State diagram 2 mentions "ghi danh tay" (enrolling by hand) and the class diagram has `Class.enroll(student)`, but the SRS has no use case for it. Not built.
6. **Where the delegation switch is**: UC-13 says "opens the teaching assignments of the class"; UI sketch 4 draws the check box on the roster page. The plan follows the sketch and also shows the state in the assignment list.

## Decisions of 13 Nov 2026

From `Questions_Human.md` (B5 to B10). Two answers change the design:

1. **Draft classes (open question 1): not listed.** `ClassesService.listForUser` returns only classes with status `active` or `closed`. `GET /api/classes/:id` answers `not_allowed` to a student or lecturer of a draft class. The Admin list `GET /api/classes` is unchanged.
2. **Existing student code with a different e-mail (open question 4): the row is rejected.** In `RosterImportService.validateRows`, after the format checks: when an account with the student code exists and its e-mail (lower-cased) differs from the e-mail of the row, the row gets `{ outcome: 'rejected', reason: 'email_mismatch' }` and `findOrCreateStudent` is not called for it. The summary shows "E-mail differs from the account of this student code". Add one fixture file `roster-email-mismatch.xlsx` and one case in `roster-import.api-spec.ts`.

Answered as assumed, no change: open question 2 (any status change), 3 (department of a course), 5 (no manual single enrollment). Open question 6 (place of the delegation switch) follows the sketch.

## Decisions of 14 Nov 2026

From `Questions_Human.md`, section E:

- **Client unit tests (E8).** The client code of every story gets unit tests with Vitest and React Testing Library (set up by feature 001; run with `npm test` in `frontend/`). New tasks, each placed before the client tasks of its story: T076 (story 1), T077 (story 2), T078 (story 3), T079 (story 4), T080 (story 5). No change to the API, the data model or the screens.
- **Error status of a business rule (E3): 409 with the rule id.** Confirmed; the tables above already follow it. The one 422 of this feature, `roster_file_invalid`, is the case "a file's content is invalid" of `specs/README.md`, not a business rule, and stays.
