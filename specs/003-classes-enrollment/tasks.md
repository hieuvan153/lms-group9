---

description: "Task list for feature 003 Classes and enrollment"
---

# Tasks: Classes and enrollment

**Input**: Design documents from `/specs/003-classes-enrollment/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.md, quickstart.md

**Depends on**: 001 (skeleton, `PrismaService.transaction`, `DbClock`, `ruleIdOf`, envelope, seed, factories) and 002 (`SessionGuard`, `RolesGuard`, `@Roles`, `@CurrentUser`, `ClassPolicy`, `UsersService.findByEmail` / `findByStudentCode` / `findOrCreateStudent`, `loginAs`, `AppLayout`, `useSession`). Feature 004 depends on the class page frame of this feature (T029, T030) for its client tab only.

**Tests**: required (Constitution VI). In every story the tests are written first and must fail before the implementation.

**Organization**: one phase per user story of spec.md: US1 courses and terms (US-1.1), US2 classes and "My classes" (US-1.2), US3 teaching assignments (US-1.3), US4 roster import (US-1.4), US5 enrollment status and delegation (US-1.5).

## Format: `- [ ] T000 [P] [US0] Description with file path → verify: how`

- **[P]**: can run in parallel with its neighbours
- Every task is half a day or less for one person
- The title of every new test starts with the id of the criterion it proves (`specs/README.md`, "Traceability"), for example `it('AC-003-US1-01 …', …)`. The ids of a test file are the rows of the table "Acceptance scenarios and their tests" at the end of this file that name the file; a test that proves several criteria carries each id. A test file that is renamed or merged is corrected in that table in the same pull request
- API tests sign in with `loginAs` (feature 002), read seed rows, and change only classes, users and enrollments they create with `backend/test/helpers/factories.ts`

## Suggested split

| Person | Tasks |
|---|---|
| Backend developer | T001–T004, T007–T011, T016–T022, T032, T034–T037, T040–T044, T046–T051, T055–T058, T060–T062, T068, T071 |
| Frontend developer | T005, T012–T014, T026–T031, T038–T039, T052–T054, T063–T066, T069, T076–T080 |
| Tester | T006, T015, T023–T025, T033, T045, T059, T067, T070, T072 |

The backend share is the largest: if two people work on the backend, one takes stories 1 to 3 and the other stories 4 and 5 (see "Parallel opportunities"). The tester writes the Playwright journeys from the quickstart and, in T067, adds the missing refused cases per role to the API tests.

---

## Phase 1: Setup (Shared Infrastructure)

- [x] T001 Add `exceljs` to `backend/package.json`; add `ROSTER_MAX_BYTES` (default 5242880) to `backend/src/config/env.ts` and `.env.example` → verify: `npm ci && npm run build` exits 0; `npm test -- env` passes
- [x] T002 Wire `backend/src/classes/classes.module.ts`: import `AuthModule` and `PolicyModule`, declare the controllers and services of plan.md as empty classes, export `ClassesService` and `EnrollmentsService` → verify: the application starts; the tests of features 001 and 002 still pass
- [x] T003 [P] Add the messages of plan.md "Database rules and API errors" to `backend/src/prisma/rule-messages.ts` (eleven rule ids, the three course foreign keys sharing one message) → verify: unit test `backend/src/prisma/rule-messages.spec.ts` checks that each listed rule id has a message

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: what every story of this feature uses

- [x] T004 Write `backend/src/classes/roster-row.ts`: types `RosterRow { row, studentCode, fullName, email, rejection? }`, `EnrollResult { outcome: 'enrolled' | 'skipped' | 'rejected', reason?, status?, enrollmentId? }`, `ImportSummary` and the reason codes with their English messages of contracts/api.md → verify: `npm run typecheck`
- [ ] T005 [P] Create `frontend/src/features/classes/api.ts` with the types of contracts/api.md (Course, Term, ClassSummary, ClassDetail, TeachingAssignment, Enrollment, EnrollmentDetail, ImportSummary) and no hooks yet; add the menu entries "Courses", "Terms", "Classes" (Admin view) and "My classes" (Lecturer and Student views) to `frontend/src/app/AppLayout.tsx` → verify: `npm run typecheck`; the menus show the entries per role view
- [x] T006 [P] Add `e2e/helpers/seed.ts` with the names used by the journeys (class codes, e-mails of the seed, path of `e2e/fixtures/rosters/`) → verify: `npx playwright test --list` in `e2e/` exits 0

**Checkpoint**: the module compiles; stories can start

---

## Phase 3: User Story 1 - Maintain courses and terms (Priority: P1) MVP

**Goal**: US-1.1, UC-17, UC-18

**Independent Test**: quickstart.md part A

### Tests for User Story 1

- [x] T007 [P] [US1] Write `backend/test/classes/catalog.api-spec.ts`: A1 creates a course (201, department filled); duplicate code → 409 `uq_courses_code`; `credits` 0 or 21, missing `title`, unknown `departmentId` → 400; PATCH title and credits → 200; PATCH to a used code → 409; archive → `archivedAt` set, archive again → unchanged; delete a course with a factory class → 409 `classes_course_id_fkey`; delete a course with a factory material → 409 `materials_course_id_fkey`; delete an unused course → 204; list with `search`, `archived`, pagination; S1 and L1 → 403 on every route; no session → 401; unknown id → 404 → verify: fails with 404 on the routes
- [x] T008 [P] [US1] Write `backend/test/classes/catalog.api-spec.ts`: create → 201; duplicate code → 409 `uq_academic_terms_code`; end date equal to or before the start date → 409 `ck_academic_terms_dates` on create and on PATCH; bad date format → 400; delete a term with a factory class → 409 `classes_term_id_fkey`; delete an unused term → 204; S1, L1 → 403; no session → 401 → verify: fails with 404

### Backend for User Story 1

- [ ] T009 [US1] Write `backend/src/classes/dto/create-course.dto.ts` and `update-course.dto.ts` (`code` 1–20 letters, digits, `-`, `_`, trimmed; `title` 1–200; `credits` integer 1–20; `departmentId` UUID) and `backend/src/classes/courses.service.ts` (`list`, `create`, `update`, `archive` with `DbClock`, `remove`; unknown department → 400; uniqueness and "in use" left to the database) → verify: unit test `backend/src/classes/courses.service.spec.ts` for archive (sets the time once) and the unknown department
- [x] T010 [US1] Write `backend/src/classes/courses.controller.ts` (`@Roles('ADMIN')`; the five routes of contracts/api.md) → verify: T007 passes
- [x] T011 [US1] Write `backend/src/classes/dto/create-term.dto.ts`, `update-term.dto.ts` (`code` 1–10 letters, digits, `-`; `name` 1–100; `startDate`, `endDate` ISO dates), `backend/src/classes/terms.service.ts` and `backend/src/classes/terms.controller.ts` (`@Roles('ADMIN')`; four routes) → verify: T008 passes

### Frontend for User Story 1

- [x] T076 [P] [US1] Write the client unit tests of story 1 (Vitest and React Testing Library from feature 001, `renderWithProviders`, `shared/api/http` replaced by `vi.mock`). `frontend/src/features/classes/CoursesPage.test.tsx`: the course dialog marks the field and sends nothing while the code or the title is empty, the credits are not a whole number from 1 to 20, or no department is chosen; a valid form calls `POST /api/courses`; the message of a 409 answer (`uq_courses_code`) is shown in the dialog, which stays open; an archived course carries the label "Archived"; "Archive" and "Delete" send their request only after the confirmation. `frontend/src/features/classes/TermsPage.test.tsx`: an end date that is not after the start date shows "The end date must be after the start date." and sends nothing; a valid form calls `POST /api/terms`; the message of a 409 answer is shown in the dialog → verify: `npm test` in `frontend/` fails because the pages do not exist
- [ ] T012 [P] [US1] Add to `frontend/src/features/classes/api.ts` the hooks `useCourses`, `useCreateCourse`, `useUpdateCourse`, `useArchiveCourse`, `useDeleteCourse`, `useTerms`, `useCreateTerm`, `useUpdateTerm`, `useDeleteTerm`, `useDepartments` → verify: `npm run typecheck`
- [x] T013 [US1] Write `frontend/src/features/classes/CoursesPage.tsx` (table with code, title, credits, department, "Archived" label; search; "New course" and edit dialog with a department select; "Archive" and "Delete" with confirmation; server message of a 409 shown in the dialog) and route `/admin/courses` in `frontend/src/features/classes/routes.tsx` behind `RequireRole` → verify: the `CoursesPage` cases of T076 pass; quickstart.md part A steps 1 to 6 and 10
- [x] T014 [US1] Write `frontend/src/features/classes/TermsPage.tsx` (table with code, name, start, end; "New term" and edit dialog with two date fields; "Delete" with confirmation) and route `/admin/terms` → verify: the `TermsPage` cases of T076 pass; quickstart.md part A steps 7 to 9
- [ ] T015 [P] [US1] Write the first part of `e2e/tests/class-setup.spec.ts`: T-1.1-1, T-1.1-2, T-1.1-3 as in quickstart.md part A (created rows are deleted at the end) → verify: passes after T013 and T014

**Checkpoint**: the Admin maintains the catalog

---

## Phase 4: User Story 2 - Classes, class status and "My classes" (Priority: P2)

**Goal**: US-1.2, UC-15, UC-16, UC-4

**Independent Test**: quickstart.md part B

### Tests for User Story 2

- [x] T016 [P] [US2] Write `backend/test/classes/classes.api-spec.ts`: create → 201 with `status` `draft`; same code in the same term → 409 `uq_classes_term_code`; same code in another term → 201; unknown `courseId` or `termId` → 400; archived course → 409 `course_archived`; activate a factory draft class with one responsible lecturer → 200 `active`; activate a draft class without one → 409 `classes_active_has_responsible` and the class is still `draft`; activate an active or closed class → 409 `class_status_transition`; close an active class → 200 `closed`, `readOnly` true; close a draft → 409 `class_status_transition`; Admin list with `termId`, `status`, `search` and `responsibleLecturer`; S1, L1 → 403 on create, activate, close and list; no session → 401 → verify: fails with 404
- [x] T017 [P] [US2] Write `backend/test/classes/classes.api-spec.ts`: S1 → exactly seed class A with `myRole` `student`; L1 → class A `responsible`; L2 → class A `supporting`; S3 and L3 → empty array; A1 → empty array; a factory student with enrollments `suspended`, `withdrawn`, `completed` → none of those classes; a factory lecturer with an ended assignment → not listed; a factory user holding both roles → both classes with the right `myRole`; a draft factory class with an active enrollment or a current assignment → not listed for the student and the lecturer (decided 13 Nov 2026); a closed factory class → listed with `readOnly` true → verify: fails with 404
- [x] T018 [P] [US2] Add to `backend/test/classes/classes.api-spec.ts` the class page cases: `GET /api/classes/:id` as S1 for class A → 200 with `myRole` `student`, `canManageRoster` false; as S3 for class A → 403 `not_allowed`; as S3 for a random UUID → 403 with the same body; as L2 for class B → 403; as L1 for class A → 200 `responsible`; as A1 → 200 for class A and 404 for a random UUID; a factory lecturer whose LECTURER role is revoked → 403 → verify: fails with 404

### Backend for User Story 2

- [ ] T019 [US2] Write `backend/src/classes/dto/create-class.dto.ts` (`courseId`, `termId` UUIDs; `classCode` 1–20 letters, digits, `-`, `_`, trimmed) and `list-classes.dto.ts`, and in `backend/src/classes/classes.service.ts` the operations `create(dto, actor)` and `list(filter)` (plan.md D4) → verify: the create and list cases of T016 pass once T022 exists
- [ ] T020 [US2] Add `activate(classId)` and `close(classId)` to `backend/src/classes/classes.service.ts` (from `draft` only, from `active` only; update inside `prisma.transaction`; `updated_at` from `DbClock`) with unit cases in `backend/src/classes/classes.service.spec.ts` → verify: the unit cases pass
- [ ] T021 [US2] Add `listForUser(user)` and `get(classId, user)` to `backend/src/classes/classes.service.ts` (plan.md D4; `get` answers `notAllowed()` for a non-Admin without class role, also for an unknown id) with unit cases → verify: the unit cases pass
- [x] T022 [US2] Write in `backend/src/classes/classes.controller.ts` the routes `GET /api/me/classes` (`listMyClasses`), `GET /api/classes` and `POST /api/classes` (`createClass`), `GET /api/classes/:id`, `POST /api/classes/:id/activate` (`activate`), `POST /api/classes/:id/close` (`close`) with `@Roles('ADMIN')` on the four administration routes → verify: T016, T017 and T018 pass

### Frontend for User Story 2

- [ ] T077 [P] [US2] Write the client unit tests of story 2 (Vitest and React Testing Library from feature 001, `renderWithProviders`, `shared/api/http` replaced by `vi.mock`). `frontend/src/features/classes/MyClassesPage.test.tsx`: for a user who holds both roles, the Lecturer view lists only the classes with `myRole` `responsible` or `supporting` and the Student view only those with `student`; a class with `readOnly` true has the action "Open (read-only)", the others "Open"; the term filter, the status filter and the search field narrow the loaded list without a new request; an empty list shows "You have no classes yet." `frontend/src/features/classes/ClassLayout.test.tsx`: `readOnly` true shows "This class is closed. It is read-only."; a 403 answer of `GET /api/classes/:id` shows the "Not allowed" page and no tab; a `classRoutes` entry whose `visible(classDetail, user)` is false gets no tab. `frontend/src/features/classes/ClassesAdminPage.test.tsx`: "Activate" is offered on draft classes only and "Close" on active classes only; the message of a 409 answer (`classes_active_has_responsible`) is shown → verify: `npm test` in `frontend/` fails because the pages do not exist
- [ ] T023 [P] [US2] Add to `e2e/tests/class-setup.spec.ts`: T-1.2-1, T-1.2-2, T-1.2-5 as in quickstart.md part B steps 2 to 4 → verify: fails (no page)
- [ ] T024 [P] [US2] Write `e2e/tests/my-classes.spec.ts`: T-1.2-3 (S1 sees only class A), the empty list of S3, T-7.3-5 (S1 opens class A), T-7.3-2 (S3 on the address of class A and on a made-up id: the same "Not allowed" page), T-7.3-3 (L2 on class B) → verify: fails (no page)
- [ ] T025 [P] [US2] Add to `e2e/tests/my-classes.spec.ts` the closed-class case on a class created for the test: after "Close" the student's list shows Closed and "Open (read-only)" and the class page shows the read-only notice → verify: fails
- [ ] T026 [P] [US2] Add the hooks `useMyClasses`, `useClass(classId)`, `useClasses(filter)`, `useCreateClass`, `useActivateClass`, `useCloseClass` to `frontend/src/features/classes/api.ts` → verify: `npm run typecheck`
- [x] T027 [P] [US2] Write `frontend/src/features/classes/ClassesAdminPage.tsx` (table: class code, course, term, status label, responsible lecturer; filters term and status; search; "New class" dialog with course select without archived courses and term select; "Activate" on drafts, "Close" on active classes with confirmation; links "Lecturers" and "Roster"; the server message of a 409 shown) and route `/admin/classes` → verify: the `ClassesAdminPage` cases of T077 pass; quickstart.md part B steps 1 to 4; T023 passes
- [ ] T028 [US2] Write `frontend/src/features/classes/MyClassesPage.tsx` (UI 2: `load()`, `openClass(classId)`; table with class code, course, term, status label, my role, "Open" or "Open (read-only)"; filters term and status and a search field on the loaded list; rows of the role view in use; empty state "You have no classes yet.") and route `/classes`, replacing the placeholder of feature 002 → verify: the `MyClassesPage` cases of T077 pass; quickstart.md part B steps 5, 7, 9, 10
- [ ] T029 [US2] Write `frontend/src/features/classes/ClassLayout.tsx` (breadcrumb "My classes / <class code>", title with status label, notice "This class is closed. It is read-only.", tab bar built from the child routes, "Not allowed" page when `GET /api/classes/:id` answers 403) → verify: the `ClassLayout` cases of T077 pass (the tab case after T030); as S1 the class page of class A opens; as S3 "Not allowed"
- [ ] T030 [US2] Compose the route `/classes/:classId` in `frontend/src/app/router.tsx` from `ClassLayout` and the `classRoutes` arrays exported by `frontend/src/features/*/routes.tsx` (each entry: `path`, `label`, `element`, optional `visible(classDetail, user)`), and export an empty `classRoutes` from `frontend/src/features/classes/routes.tsx` → verify: T024 and T025 pass; a temporary `classRoutes` entry in `features/materials/routes.tsx` shows up as a tab without a change in `features/classes`
- [ ] T031 [P] [US2] Add a short comment block at the top of `frontend/src/app/router.tsx` that explains `classRoutes` for the authors of features 004 and later → verify: review by the frontend developer of feature 004

**Checkpoint**: classes exist and members reach their class page

---

## Phase 5: User Story 3 - Teaching assignments (Priority: P3)

**Goal**: US-1.3, UC-14

**Independent Test**: quickstart.md part C

### Tests for User Story 3

- [x] T032 [P] [US3] Write `backend/test/classes/teaching-assignments.api-spec.ts`, part "assign": on a factory draft class assign a factory lecturer as supporting → 201 with `validFrom`; assign a responsible lecturer → 201; a second responsible → 409 `uq_teaching_assignments_responsible`; the same lecturer again → 409 `uq_teaching_assignments_current`; a user without LECTURER role → 409 `lecturer_role_required`; an actively enrolled student who also holds LECTURER → 409 `membership_exclusive`; a student whose enrollment is withdrawn and who holds LECTURER → 201; unknown user → 400; list shows current first, then past; S1, L1 → 403; no session → 401 → verify: fails with 404
- [ ] T033 [P] [US3] Write the second part of `e2e/tests/class-setup.spec.ts`: T-1.3-1, T-1.3-2, T-1.3-3 as in quickstart.md part C steps 2 to 5 (each case restores the seed assignments) → verify: fails (no page)
- [x] T034 [P] [US3] Add to `backend/test/classes/teaching-assignments.api-spec.ts`, part "replace and end": replace the responsible lecturer of an active factory class by its supporting lecturer → 200; afterwards exactly one current responsible row; three rows in the history (old responsible ended, old supporting ended, new responsible current); the class is still `active`; replace by the current responsible → 409 `already_responsible`; replace on a class without responsible → 200; end a supporting assignment → 200 with `validTo`, and that lecturer's `GET /api/classes/:id` now answers 403; end it again → 409 `teaching_assignments_period`; end the responsible of an active class → 409 `classes_active_has_responsible` and the row is still current; end the responsible of a draft class → 200 → verify: fails with 404

### Backend for User Story 3

- [ ] T035 [US3] Write `backend/src/classes/dto/assign-lecturer.dto.ts`, `replace-responsible.dto.ts`, `end-assignment.dto.ts` and in `backend/src/classes/classes.service.ts` the operations `assignLecturer(classId, lecturerId, role, actor)` and `listAssignments(classId)` (plan.md D5; the Lecturer role is checked through `UsersService.getActiveRoles`; the audit row `teaching_assignment.assign` in the same transaction) → verify: the "assign" cases of T032 pass once T037 exists
- [ ] T036 [US3] Add `replaceResponsible(classId, lecturerId, actor)` and `endAssignment(assignmentId, reason, actor)` to `backend/src/classes/classes.service.ts` (one transaction each, times from `DbClock`, end reasons of plan.md D5, audit rows) with unit cases in `backend/src/classes/classes.service.spec.ts` (history rows and dates after a replacement) → verify: the unit cases pass
- [x] T037 [US3] Add the routes `GET` and `POST /api/classes/:id/teaching-assignments` (`assignLecturer`), `PUT /api/classes/:id/responsible-lecturer`, `POST /api/teaching-assignments/:id/end` to `backend/src/classes/classes.controller.ts` with `@Roles('ADMIN')` → verify: T032 and T034 pass

### Frontend for User Story 3

- [x] T078 [P] [US3] Write the client unit tests of story 3 (Vitest and React Testing Library from feature 001, `renderWithProviders`, `shared/api/http` replaced by `vi.mock`). `frontend/src/features/classes/TeachingAssignmentsPage.test.tsx`: assignments with `validTo` null are listed under "Current", the others under "Past" with end date and end reason; the responsible row shows whether roster delegation is on (`canManageRoster`); "End" is offered on current rows only and sends its request only after the confirmation; "Assign lecturer" sends nothing until a lecturer and a role are chosen; the message of a 409 answer (`uq_teaching_assignments_responsible`) is shown in the dialog, which stays open → verify: `npm test` in `frontend/` fails because the page does not exist
- [ ] T038 [P] [US3] Add the hooks `useTeachingAssignments(classId)`, `useAssignLecturer`, `useReplaceResponsible`, `useEndAssignment`, `useLecturerSearch(text)` (on `GET /api/users?role=LECTURER&search=`) to `frontend/src/features/classes/api.ts` → verify: `npm run typecheck`
- [x] T039 [US3] Write `frontend/src/features/classes/TeachingAssignmentsPage.tsx` (two tables "Current" and "Past" with lecturer, role, roster delegation, start, end, end reason; "Assign lecturer" dialog with lecturer search and role; "Replace responsible lecturer" dialog; "End" with confirmation and optional reason; the server message of a 409 shown) and route `/admin/classes/:classId/lecturers` → verify: T078 passes; quickstart.md part C; T033 passes

**Checkpoint**: a class can get its responsible lecturer and be activated through the screens

---

## Phase 6: User Story 4 - Import the class roster from Excel (Priority: P4)

**Goal**: US-1.4, UC-11, Activity 1, Sequence 2

**Independent Test**: quickstart.md part D

### Tests for User Story 4

- [ ] T040 [US4] Write `backend/test/classes/roster-fixtures.ts`: `buildRoster(rows, headers?)` returns an .xlsx buffer made with `exceljs`; named builders for the seven files of test plan section 4 that take the codes and e-mails as parameters; add the script `fixtures:rosters` to `backend/package.json` that writes the seven files with the test plan's exact content to `e2e/fixtures/rosters/` → verify: `npm run fixtures:rosters` writes seven files that open in Excel with the header row "student code, full name, email"
- [ ] T041 [P] [US4] Write `backend/src/classes/roster-import.service.spec.ts`, part "parse and validate": a valid workbook → rows with `row` starting at 2; headers in capitals with spaces, and "e-mail" → accepted; third header "phone", only two columns, a text file named `.xlsx`, a file named `.xls` → `roster_file_invalid`; empty rows dropped; a header-only file → no rows; per reason code one row: empty code, code with a space or 21 characters, empty e-mail, `n7-at-lms.test`, e-mail of a factory student with another code, unknown code and e-mail with empty name; a row whose code exists with a different e-mail → no rejection in this first version (rejected with `email_mismatch` after T074 and T075, decided 13 Nov 2026) → verify: fails because the service is empty
- [ ] T042 [P] [US4] Write `backend/src/classes/enrollments.service.spec.ts`, part "enroll": a factory student in a factory class → `enrolled`, one `enrollments` row with `approved_by` = actor and one history row `active` with reason "Roster import"; the same again → `skipped` `already_enrolled`; a student with a withdrawn enrollment → `skipped` `enrollment_not_active` with the status and no change; a user who teaches the class → `rejected` `teaches_class`; called inside a transaction that is rolled back → nothing stored → verify: fails
- [x] T043 [P] [US4] Write `backend/test/classes/roster-import.api-spec.ts` on a factory class with factory users shaped like the seed (existing student not enrolled, enrolled student, responsible lecturer, a second student with a known e-mail): the seven fixtures give the summaries of T-1.4-1 to T-1.4-4, T-1.4-7, T-1.4-8 (`enrolled`, `created`, `skipped`, `rejected`, and `details` with `row`, `reason`); after the "new" file the created account has the STUDENT role, no password and the given e-mail; after the "lecturer" file the lecturer has no STUDENT role and no student profile; after the "missing e-mail" and "bad e-mail" files no account exists for the rejected codes; a student listed twice in one file → the second row `already_enrolled`; a withdrawn student → `enrollment_not_active`, status unchanged; an e-mail of a factory lecturer who does not teach the class with a new code → enrolled, the account gains the STUDENT role → verify: fails with 404
- [x] T044 [P] [US4] Add to `backend/test/classes/roster-import.api-spec.ts` the permission and file cases: responsible lecturer without delegation → 403 and no enrollment added (T-1.4-5); factory responsible lecturer with `can_manage_roster` true → 200 (T-1.4-6); supporting lecturer, student → 403; a random class id as lecturer → 403; no session → 401; no file part → 400; closed factory class → 409 `class_closed`; file over the limit (limit lowered for the test) → 413 `file_too_large`; a text file → 422 `roster_file_invalid` and nothing imported; draft class → 200 → verify: fails with 404
- [ ] T045 [P] [US4] Write `e2e/tests/roster.spec.ts`: T-1.4-1 to T-1.4-8 with the files of `e2e/fixtures/rosters/` as in quickstart.md part D (delegation for T-1.4-6 is set through the API in the test set-up until story 5 delivers the check box; the journey runs on a freshly loaded seed) → verify: fails (no page)
- [x] T046 [P] [US4] Write `backend/test/classes/enrollments.api-spec.ts`: `GET /api/classes/:id/enrollments` as A1 → the students with `studentCode`, `fullName`, `email`, `status`, `statusSince` (= `changed_at` of the newest history row); filter `status`, `search`, pagination; responsible lecturer without delegation, supporting lecturer, student → 403; with delegation → 200 → verify: fails with 404

### Backend for User Story 4

- [ ] T047 [US4] Write private `parseWorkbook(file)` and `validateRows(rows)` in `backend/src/classes/roster-import.service.ts` (plan.md D6 steps 2 and 3; `UsersService.findByEmail` and `findByStudentCode` for the ownership and name checks) → verify: T041 passes
- [ ] T048 [US4] Write `enroll(classId, studentId, actor, tx?)` and `findActive(classId, userId)` in `backend/src/classes/enrollments.service.ts` (plan.md D6 step 5; enrollment, history row and audit row `enrollment.create` in the caller's transaction) → verify: T042 passes
- [ ] T049 [US4] Write `importRoster(classId, file, actor)` in `backend/src/classes/roster-import.service.ts` (plan.md D6 steps 1, 4, 6, 7: permission, closed class, one `prisma.transaction` per row with `UsersService.findOrCreateStudent` and `enroll`, rollback when the row is not enrolled, `ruleIdOf` for `membership_exclusive` and `uq_enrollments_class_student`, `could_not_import` with a log line for anything else, counting) → verify: unit case in `backend/src/classes/roster-import.service.spec.ts` for the counts of a mixed file passes
- [x] T050 [US4] Add `POST /api/classes/:id/roster` (`importRoster`) to `backend/src/classes/classes.controller.ts` with the file interceptor (memory storage, part name `file`, size limit `ROSTER_MAX_BYTES`) → verify: T043 and T044 pass
- [ ] T051 [US4] Write `listForClass(classId, filter)` in `backend/src/classes/enrollments.service.ts`, `backend/src/classes/dto/list-enrollments.dto.ts`, and the route `GET /api/classes/:id/enrollments` (`listEnrollments`) guarded by `ClassPolicy.canManageRoster` → verify: T046 passes

### Frontend for User Story 4

- [ ] T079 [P] [US4] Write the client unit tests of story 4 (Vitest and React Testing Library from feature 001, `renderWithProviders`, `shared/api/http` replaced by `vi.mock`). `frontend/src/features/classes/ImportSummaryPanel.test.tsx`: for an `ImportSummary` the panel shows the four numbers `enrolled`, `created`, `skipped` and `rejected` and one table row per entry of `details` with `row`, `studentCode` and `message` (the test data has one skipped row and two rejected rows, one of them with the reason `email_mismatch`); a summary with empty `details` shows the numbers and no table; the message of a 422 answer (`roster_file_invalid`) is shown in place of the summary. `frontend/src/features/classes/RosterPage.test.tsx`: "Import from Excel" is not rendered when the class is `readOnly`; a chosen file whose name does not end in `.xlsx` shows a message and sends nothing; an `.xlsx` file is sent as one multipart part `file` and the answer is handed to `showSummary`; each row shows the status label and `statusSince` → verify: `npm test` in `frontend/` fails because the files do not exist
- [ ] T052 [P] [US4] Add the hooks `useEnrollments(classId, filter)` and `useImportRoster(classId)` (multipart request through `http`) to `frontend/src/features/classes/api.ts`; extend `frontend/src/shared/api/http.ts` with `http.upload(path, formData)` if it has no multipart support yet → verify: `npm run typecheck`
- [ ] T053 [US4] Write `frontend/src/features/classes/RosterPage.tsx` (UI 4 notes 1, 2, 4: table with student code, full name, e-mail, status label, status since; search and status filter; "Import from Excel" as the main action with a file chooser for `.xlsx`, hidden in a closed class; operation `importRoster(file)`) and add it to `classRoutes` in `frontend/src/features/classes/routes.tsx` with `visible` = `canManageRoster` → verify: the `RosterPage` cases of T079 pass; quickstart.md part D steps 1 and 8
- [ ] T054 [US4] Write `frontend/src/features/classes/ImportSummaryPanel.tsx` (UI 4 notes 7, 8: the four numbers enrolled, accounts created, skipped, rejected; table of the `details` with row number, student code and message; shown by `showSummary(summary)` after an import; the 422 message shown in place of the summary) → verify: the `ImportSummaryPanel` cases of T079 pass; quickstart.md part D steps 2 to 7 and 12; T045 passes

**Checkpoint**: students get into classes through a roster file

---

## Phase 7: User Story 5 - Enrollment status and roster delegation (Priority: P5)

**Goal**: US-1.5, UC-12, UC-13, State 2

**Independent Test**: quickstart.md part E and part D steps 9 to 11

### Tests for User Story 5

- [x] T055 [P] [US5] Write `backend/test/classes/enrollments.api-spec.ts` on factory enrollments: active → suspended with a reason → 200, `status` `suspended`, `endedAt` null, history has two rows, the newest with A1, a time and the reason; the student's `GET /api/me/classes` no longer lists the class and `GET /api/classes/:id` answers 403; suspended → active → listed again; active → withdrawn and active → completed → `endedAt` set and the class not listed; withdrawn → active → `endedAt` null; completed → suspended → 200; empty reason, reason of spaces, unknown status → 400 and nothing changes; same status → 409 `enrollment_status_unchanged`; to active for a person who now teaches the class → 409 `membership_exclusive`; `GET /api/enrollments/:id` shows the history newest first → verify: fails with 404
- [x] T056 [P] [US5] Add to `backend/test/classes/enrollments.api-spec.ts` the permission cases for `POST /api/enrollments/:id/status` and `GET /api/enrollments/:id`: responsible lecturer without delegation → 403; with delegation → 200; supporting lecturer and student → 403; A1 with a random id → 404; L1 with a random id → 403; no session → 401; a status change in a closed factory class as A1 → 200 → verify: fails with 404
- [x] T057 [P] [US5] Write `backend/test/classes/teaching-assignments.api-spec.ts`: on a factory class with a responsible lecturer, `PUT /api/classes/:id/roster-delegation { allowed: true }` → 200 `rosterDelegated` true; the lecturer's next roster request is allowed; the assignment history has an ended row (`can_manage_roster` false, reason "Roster delegation granted") and a current row (true) with the same lecturer; the class stays `active`; `allowed: false` → the lecturer's next roster request is 403; setting the same value twice → 200 with no new row; class without responsible lecturer → 409 `no_responsible_lecturer`; replacing the responsible lecturer while delegation is on → the new one has `canManageRoster` false; S1, L1 → 403 → verify: fails with 404
- [ ] T058 [P] [US5] Write `backend/test/classes/audit.api-spec.ts`: after an import, a status change, an assignment, a replacement, an end and a delegation change, `audit_logs` has the rows of plan.md D9 with `actor_id`, `entity_id`, old and new data and, for the status change, the `reason` → verify: fails until the stories are complete
- [ ] T059 [P] [US5] Write `e2e/tests/enrollment-status.spec.ts`: T-1.5-1 (suspend S2 with "Long absence"; the history row; S2's "My classes" is empty and the class address shows "Not allowed"), T-1.5-2 (empty reason: "Save" disabled), T-1.5-3 (reactivate with "Returned"; S2 sees class A again); and the delegation journey of quickstart.md part D steps 8 to 11 → verify: fails (no dialog)

### Backend for User Story 5

- [ ] T060 [US5] Write `changeStatus(enrollmentId, status, reason, actor)` and `get(enrollmentId, actor)` in `backend/src/classes/enrollments.service.ts` (plan.md D7: permission by the enrollment's class, 404 only for an Admin, same status refused, `ended_at` rule, history row and audit row in one transaction) with `backend/src/classes/dto/change-enrollment-status.dto.ts` (`status` one of four; `reason` 1–500 characters after trimming) and unit cases in `backend/src/classes/enrollments.service.spec.ts` → verify: the unit cases pass
- [x] T061 [US5] Add the routes `GET /api/enrollments/:id` (`getEnrollment`) and `POST /api/enrollments/:id/status` (`changeEnrollmentStatus`) to `backend/src/classes/classes.controller.ts` → verify: T055 and T056 pass
- [ ] T062 [US5] Write `setRosterDelegation(classId, allowed, actor)` in `backend/src/classes/classes.service.ts` (plan.md D5: end the responsible row and insert a new one in one transaction; audit row) with `backend/src/classes/dto/roster-delegation.dto.ts` and the route `PUT /api/classes/:id/roster-delegation` (`@Roles('ADMIN')`) → verify: T057 and T058 pass

### Frontend for User Story 5

- [ ] T080 [P] [US5] Write the client unit tests of story 5 (Vitest and React Testing Library from feature 001, `renderWithProviders`, `shared/api/http` replaced by `vi.mock`). `frontend/src/features/classes/ChangeStatusDialog.test.tsx`: the status select offers the three statuses other than the current one; "Save" is disabled while the reason is empty or holds only spaces and enabled once a reason is typed; "Save" calls `POST /api/enrollments/:id/status` with the status and the trimmed reason; the message of a 409 answer (`enrollment_status_unchanged`, `membership_exclusive`) is shown in the dialog, which stays open. Extend `frontend/src/features/classes/RosterPage.test.tsx`: the delegation check box "Responsible lecturer may manage this roster" is rendered for an Admin only; it is disabled with the hint "No responsible lecturer" when `responsibleLecturer` is null; ticking it calls `PUT /api/classes/:id/roster-delegation` with `allowed` true → verify: `npm test` in `frontend/` fails because the dialog does not exist
- [ ] T063 [P] [US5] Add the hooks `useEnrollment(id)`, `useChangeEnrollmentStatus`, `useSetRosterDelegation` to `frontend/src/features/classes/api.ts` → verify: `npm run typecheck`
- [ ] T064 [US5] Write `frontend/src/features/classes/ChangeStatusDialog.tsx` (UI 4 notes 5, 6: select of the three other statuses, required reason, "Cancel" left of "Save", "Save" disabled without a reason, server message of a 409 shown; operation `changeStatus(enrollmentId, status, reason)`) and the row action "Change status" in `frontend/src/features/classes/RosterPage.tsx` → verify: the `ChangeStatusDialog` cases of T080 pass; quickstart.md part E steps 1, 3, 4, 5
- [ ] T065 [P] [US5] Write `frontend/src/features/classes/EnrollmentHistoryDialog.tsx` (status, who, when, reason; newest first) opened from the roster row → verify: quickstart.md part E step 1
- [ ] T066 [US5] Add the delegation check box to `frontend/src/features/classes/RosterPage.tsx` (UI 4 note 3: shown to the Admin only; label "Responsible lecturer may manage this roster"; disabled with the hint "No responsible lecturer" when the class has none; operation `setDelegation(allowed)`) and show the delegation state in `frontend/src/features/classes/TeachingAssignmentsPage.tsx` → verify: the delegation cases of T080 pass; quickstart.md part D steps 9 to 11; T059 passes

**Checkpoint**: all five stories work

---

## Phase 8: Polish & Cross-Cutting Concerns

- [x] T067 [P] Go through every endpoint of contracts/api.md and add missing refused cases per role to the files of `backend/test/classes/` (Admin, responsible lecturer with and without delegation, supporting lecturer, student, no session, missing CSRF token on one state-changing route per controller) → verify: a table in the pull request lists each of the 24 endpoints with its refused cases and test names
- [x] T068 [P] Check coverage of `backend/src/classes/*.service.ts` → verify: `npm test` reports 80% or more statements for these files; add unit cases where it does not
- [ ] T069 [P] Check the screens of this feature in Chrome, Edge and Firefox at laptop width against UI sketches 2 and 4 (NFR8) → verify: record differences in the Trello card; no control is cut off
- [ ] T070 [P] Measure SC-002: generate a roster of 200 new students with `buildRoster` and import it on the test machine → verify: the summary appears within 30 seconds; record the time
- [ ] T071 Bring the two open decisions of the spec (draft classes in "My classes"; allowed status changes) and the three assumptions named in checklists/requirements.md to the backlog refinement → verify: each has an answer on its Trello card; if an answer differs from the default, a follow-up task exists
- [ ] T072 Run quickstart.md parts A to H on the test machine and record the results → verify: every expected result is met, or a bug card exists

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 → US1 → US2 → US3 → US4 → US5 → Polish.
- US2 needs US1 only for the course and term selects of the "New class" dialog; its backend can start after Phase 2 (tests use factories).
- US3 needs US2 (`ClassesService`, class routes).
- US4 needs US2 (class page frame for the Roster tab) and feature 002 T049 (`findOrCreateStudent`); it does not need US3 (tests use factories for assignments).
- US5 needs US4 (`EnrollmentsService`, roster page).
- Within a story: tests, then backend, then frontend. T022 needs T019–T021; T037 needs T035, T036; T050 needs T047–T049; T061 needs T060. The client unit-test task of a story (T076 to T080) is written before the client tasks of that story.

### Parallel opportunities

- T007, T008 together; T076 and T012 while the backend developer does T009–T011.
- T016–T018 and T023–T025 together; T077, then T026, T027, while the backend developer does T019–T022.
- T040 first in US4, then T041–T046 together; T079 and T052 while the backend developer does T047–T051.
- T055–T059 together; T080, T063, T065 while the backend developer does T060–T062. T078 while the backend developer does T035–T037.
- After Phase 2, one backend developer can take US1 → US2 → US3 while a second takes US4 → US5.

## Implementation Strategy

1. US1 and US2: an Admin creates classes and members see "My classes". Merge and demo.
2. US3: classes can be activated through the screens. Merge.
3. US4: roster import; the sprint goal "an Admin sets up a class with its roster" is met. Merge.
4. US5 (Should): status changes and delegation. If the sprint falls behind, this story is the one the Product Owner removes; T-1.4-6 then keeps its set-up through test data.

## Acceptance scenarios and their tests

| Acceptance criterion | Scenario | Test (test plan case) |
|---|---|---|
| AC-003-US1-01 | create course | `catalog.api-spec.ts` "create"; `class-setup.spec.ts` (T-1.1-3) |
| AC-003-US1-02 | duplicate course code | `catalog.api-spec.ts` "duplicate"; `CoursesPage.test.tsx` "409 in the dialog"; `class-setup.spec.ts` (T-1.1-1) |
| AC-003-US1-03 | edit course | `catalog.api-spec.ts` "patch" |
| AC-003-US1-04 | archive | `catalog.api-spec.ts` "archive"; `classes.api-spec.ts` "course_archived" |
| AC-003-US1-05 | delete course | `catalog.api-spec.ts` "delete in use", "delete unused" |
| AC-003-US1-06 | create term | `catalog.api-spec.ts` "create" |
| AC-003-US1-07 | term dates, duplicate code | `catalog.api-spec.ts` "dates", "duplicate"; `TermsPage.test.tsx` "end date"; `class-setup.spec.ts` (T-1.1-2) |
| AC-003-US1-08 | edit term | `catalog.api-spec.ts` "patch" |
| AC-003-US1-09 | delete term | `catalog.api-spec.ts` "delete" |
| AC-003-US1-10 | not an Admin | `catalog.api-spec.ts`, `catalog.api-spec.ts` "403" |
| AC-003-US2-01 | create class | `classes.api-spec.ts` "create"; `class-setup.spec.ts` (T-1.2-5) |
| AC-003-US2-02 | duplicate class code | `classes.api-spec.ts` "duplicate", "other term"; `class-setup.spec.ts` (T-1.2-1) |
| AC-003-US2-03 | activate | `classes.api-spec.ts` "activate" |
| AC-003-US2-04 | activate without responsible | `classes.api-spec.ts` "no responsible"; `class-setup.spec.ts` (T-1.2-2) |
| AC-003-US2-05 | close | `classes.api-spec.ts` "close"; `my-classes.spec.ts` "closed class" |
| AC-003-US2-06 | other status changes | `classes.api-spec.ts` "class_status_transition" |
| AC-003-US2-07 | student's list | `classes.api-spec.ts` "S1"; `my-classes.spec.ts` (T-1.2-3) |
| AC-003-US2-08 | lecturer's list with role | `classes.api-spec.ts` "L1", "L2" |
| AC-003-US2-09 | empty list | `classes.api-spec.ts` "S3"; `MyClassesPage.test.tsx` "empty"; `my-classes.spec.ts` "empty" |
| AC-003-US2-10 | closed class read-only | `classes.api-spec.ts` "readOnly"; `MyClassesPage.test.tsx` "read-only action"; `ClassLayout.test.tsx` "notice"; `my-classes.spec.ts` "closed class" (first half of T-1.2-4; second half in feature 004) |
| AC-003-US2-11 | class by address | `classes.api-spec.ts` "class page cases"; `my-classes.spec.ts` (T-7.3-2, T-7.3-3, T-7.3-5) |
| AC-003-US2-12 | Admin list | `classes.api-spec.ts` "list" |
| AC-003-US2-13 | draft class not listed | `classes.api-spec.ts` "draft" |
| AC-003-US3-01 | supporting | `teaching-assignments.api-spec.ts` "supporting" |
| AC-003-US3-02 | responsible | `teaching-assignments.api-spec.ts` "responsible" |
| AC-003-US3-03 | second responsible | `teaching-assignments.api-spec.ts` "second responsible"; `class-setup.spec.ts` (T-1.3-1) |
| AC-003-US3-04 | replace in one step | `teaching-assignments.api-spec.ts` "replace"; `classes.service.spec.ts`; `class-setup.spec.ts` (T-1.3-2) |
| AC-003-US3-05 | enrolled person | `teaching-assignments.api-spec.ts` "membership_exclusive"; `class-setup.spec.ts` (T-1.3-3) |
| AC-003-US3-06 | no Lecturer role | `teaching-assignments.api-spec.ts` "lecturer_role_required" |
| AC-003-US3-07 | end supporting | `teaching-assignments.api-spec.ts` "end" |
| AC-003-US3-08 | end responsible of active class | `teaching-assignments.api-spec.ts` "end responsible" |
| AC-003-US3-09 | assigned twice | `teaching-assignments.api-spec.ts` "same lecturer" |
| AC-003-US3-10 | history list | `teaching-assignments.api-spec.ts` "list"; `TeachingAssignmentsPage.test.tsx` "current and past" |
| AC-003-US4-01 | new students | `roster-import.api-spec.ts` "new"; `roster.spec.ts` (T-1.4-1) |
| AC-003-US4-02 | missing e-mail | `roster-import.api-spec.ts` "missing e-mail"; `roster.spec.ts` (T-1.4-2) |
| AC-003-US4-03 | already enrolled | `roster-import.api-spec.ts` "enrolled"; `roster.spec.ts` (T-1.4-3) |
| AC-003-US4-04 | teaches the class | `roster-import.api-spec.ts` "lecturer"; `roster.spec.ts` (T-1.4-4) |
| AC-003-US4-05 | no delegation | `roster-import.api-spec.ts` "403"; `roster.spec.ts` (T-1.4-5) |
| AC-003-US4-06 | with delegation | `roster-import.api-spec.ts` "delegated"; `roster.spec.ts` (T-1.4-6) |
| AC-003-US4-07 | bad e-mail | `roster-import.api-spec.ts` "bad e-mail"; `roster.spec.ts` (T-1.4-7) |
| AC-003-US4-08 | other student code | `roster-import.api-spec.ts` "other code"; `roster.spec.ts` (T-1.4-8) |
| AC-003-US4-09 | withdrawn not reactivated | `roster-import.api-spec.ts` "withdrawn"; `enrollments.service.spec.ts` |
| AC-003-US4-10 | unreadable file, missing column | `roster-import.service.spec.ts` "parse"; `roster-import.api-spec.ts` "422"; `ImportSummaryPanel.test.tsx` "422 message" |
| AC-003-US4-11 | closed class | `roster-import.api-spec.ts` "class_closed" |
| AC-003-US4-12 | created account and history | `roster-import.api-spec.ts` "new" (account and history assertions) |
| AC-003-US4-13 | roster page | `enrollments.api-spec.ts`; `ImportSummaryPanel.test.tsx` "numbers and rows"; `RosterPage.test.tsx`; `roster.spec.ts` |
| AC-003-US5-01 | suspend | `enrollments.api-spec.ts` "suspend"; `enrollment-status.spec.ts` (T-1.5-1) |
| AC-003-US5-02 | empty reason | `enrollments.api-spec.ts` "400"; `ChangeStatusDialog.test.tsx` "Save disabled"; `enrollment-status.spec.ts` (T-1.5-2) |
| AC-003-US5-03 | reactivate | `enrollments.api-spec.ts` "reactivate"; `enrollment-status.spec.ts` (T-1.5-3) |
| AC-003-US5-04 | withdraw, complete | `enrollments.api-spec.ts` "withdrawn", "completed" |
| AC-003-US5-05 | teaches the class | `enrollments.api-spec.ts` "membership_exclusive" |
| AC-003-US5-06 | same status | `enrollments.api-spec.ts` "unchanged" |
| AC-003-US5-07 | not allowed | `enrollments.api-spec.ts` permission cases |
| AC-003-US5-08 | grant delegation | `teaching-assignments.api-spec.ts` "grant"; `enrollment-status.spec.ts` "delegation" |
| AC-003-US5-09 | remove delegation | `teaching-assignments.api-spec.ts` "remove" |
| AC-003-US5-10 | no responsible lecturer | `teaching-assignments.api-spec.ts` "no_responsible_lecturer"; `RosterPage.test.tsx` "check box disabled" |
| AC-003-US5-11 | history | `enrollments.api-spec.ts` "history newest first" |
| AC-003-US5-12 | any status to any other | `enrollments.api-spec.ts` "completed → suspended", "withdrawn → active" |
| – | FR-030 audit | `audit.api-spec.ts` |

## Changes after the decisions of 13 Nov 2026

- T017 and AC-003-US2-13: a draft class is **not** listed in "My classes" (already corrected above).
- [ ] T073 [US2] In `backend/src/classes/classes.service.ts` filter `listForUser` to status `active` and `closed`, and refuse `GET /api/classes/:id` for a student or lecturer of a draft class → verify: `classes.api-spec.ts` "draft" passes
- [ ] T074 [P] [US4] Add `roster-email-mismatch.xlsx` to the fixtures and a case to `backend/test/classes/roster-import.api-spec.ts`: a row with an existing student code and another e-mail → rejected with `email_mismatch`, no enrollment, the account keeps its e-mail → verify: fails before T075
- [ ] T075 [US4] In `backend/src/classes/roster-import.service.ts` (`validateRows`) reject such a row with reason `email_mismatch`; show the reason text in `RosterPage` → verify: T074 passes
- T071 is done for the two open decisions; its answers are in `Questions_Human.md`.

## Changes after the decisions of 14 Nov 2026

The web client gets unit tests with Vitest and React Testing Library (`Questions_Human.md` E8). Five new tasks, numbered on from T075 and placed first under "Frontend for User Story" of their story; they run with `npm test` in `frontend/` (feature 001, T061):

- T076 (story 1): course form and term form.
- T077 (story 2): "My classes", the class page frame, the Admin class list.
- T078 (story 3): teaching assignments page.
- T079 (story 4): result panel of the roster import and the roster page.
- T080 (story 5): status change form that requires a reason, delegation check box.

The client tasks T013, T014, T027–T029, T039, T053, T054, T064 and T066 name these tests in their verification. No backend task changes. E3 (a refusal by a business rule answers 409 with the rule id) is confirmed; the 422 of T044 (`roster_file_invalid`) is an invalid file, not a business rule, and stays.
