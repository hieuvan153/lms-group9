# API Contract: Classes and enrollment

Conventions (prefix `/api`, envelope, status codes, pagination) are in `specs/README.md`. Sessions, roles, CSRF and the common answers 401 `unauthenticated`, 403 `csrf_token_invalid`, 403 `password_change_required` and 400 `validation_failed` come from features 001 and 002 and are not repeated per endpoint.

Who may call:

- **Admin**: the user holds the role ADMIN. Everyone else: 403 `not_allowed`.
- **Roster manager**: `ClassPolicy.canManageRoster(user, classId)`: an Admin, or the responsible lecturer of the class while roster management is delegated. Everyone else: 403 `not_allowed`, also when the class or enrollment does not exist.
- **Class member**: `ClassPolicy.classRoleOf(user, classId)` is not null (lecturer with a current assignment, or student with an active enrollment).

404 `not_found` is answered only to a caller who may see the resource (in practice the Admin).

## Shared objects

**Course**: `{ id, code, title, credits, department: { id, code, name }, archivedAt: string | null, createdAt }`

**Term**: `{ id, code, name, startDate, endDate }` (dates as `YYYY-MM-DD`)

**ClassSummary**: `{ id, classCode, status: 'draft' | 'active' | 'closed', course: { id, code, title }, term: { id, code, name }, myRole: 'responsible' | 'supporting' | 'student' | null, readOnly: boolean }`

**ClassDetail**: ClassSummary plus `canManageRoster: boolean`, `responsibleLecturer: { id, fullName } | null`, `rosterDelegated: boolean`

**TeachingAssignment**: `{ id, lecturer: { id, fullName, staffCode, email }, teachingRole: 'responsible' | 'supporting', canManageRoster: boolean, assignedBy: { id, fullName }, validFrom, validTo: string | null, endReason: string | null }`

**Enrollment**: `{ id, classId, student: { id, studentCode, fullName, email }, status: 'active' | 'suspended' | 'withdrawn' | 'completed', statusSince, enrolledAt, endedAt: string | null }`

**EnrollmentDetail**: Enrollment plus `history: [{ status, changedBy: { id, fullName }, changedAt, reason }]`, newest first

**ImportSummary**:

| Field | Type | Meaning |
|---|---|---|
| `totalRows` | integer | data rows read (empty rows not counted) |
| `enrolled` | integer | rows that produced a new active enrollment |
| `created` | integer | accounts created |
| `skipped` | integer | rows whose student already has an enrollment in the class |
| `rejected` | integer | rows that were not valid |
| `details` | array | one entry per skipped or rejected row: `{ row, studentCode, outcome: 'skipped' | 'rejected', reason, message }` |

`row` is the row number in the file (the header is row 1). `reason` is one of: `missing_student_code`, `invalid_student_code`, `missing_email`, `invalid_email`, `missing_full_name`, `email_belongs_to_other_student`, `email_mismatch` (the student code has an account with another e-mail; decided 13 Nov 2026), `teaches_class`, `class_closed` (the class closed during import), `student_role_revoked` (an Admin revoked the Student role of that account; decided 20 Nov 2026), `admin_account` (the account holds the Admin role and not the Student role; decided 29 Dec 2026), `could_not_import` (rejected); `already_enrolled`, `enrollment_not_active` (skipped). `message` is the English sentence shown to the user, for example "Row 2: the e-mail is missing." or "Row 2: already enrolled (status withdrawn); not reactivated."

## Courses (`CoursesController`)

| Method and path | Who | Request | Success | Errors |
|---|---|---|---|---|
| GET `/api/courses` | Admin | Query: `search` (code or title, contains), `archived` (`true` \| `false`, optional), `page`, `limit` | 200 Course[], ordered by `code`; `meta` | – |
| POST `/api/courses` | Admin | Body: `code` (1–20; letters, digits, `-`, `_`), `title` (1–200), `credits` (integer 1–20), `departmentId` (UUID) | 201 Course | 409 `uq_courses_code` |
| PATCH `/api/courses/:id` | Admin | Body: any of `code`, `title`, `credits`, `departmentId` (same rules) | 200 Course | 404; 409 `uq_courses_code` |
| POST `/api/courses/:id/archive` | Admin | none | 200 Course with `archivedAt` set (unchanged when already archived) | 404 |
| DELETE `/api/courses/:id` | Admin | none | 204 | 404; 409 `classes_course_id_fkey` (has classes); 409 `materials_course_id_fkey`, `question_banks_course_id_fkey` (has materials or question banks) |

## Terms (`TermsController`)

| Method and path | Who | Request | Success | Errors |
|---|---|---|---|---|
| GET `/api/terms` | Admin | Query: `page`, `limit` | 200 Term[], newest `startDate` first; `meta` | – |
| POST `/api/terms` | Admin | Body: `code` (1–10; letters, digits, `-`), `name` (1–100), `startDate`, `endDate` (`YYYY-MM-DD`) | 201 Term | 409 `uq_academic_terms_code`; 409 `ck_academic_terms_dates` |
| PATCH `/api/terms/:id` | Admin | Body: any of the four fields | 200 Term | 404; 409 `uq_academic_terms_code`; 409 `ck_academic_terms_dates` |
| DELETE `/api/terms/:id` | Admin | none | 204 | 404; 409 `classes_term_id_fkey` |

## Classes (`ClassesController`)

### GET /api/me/classes — `listMyClasses()`

| | |
|---|---|
| Who | Any signed-in user |
| Success | 200 ClassSummary[] (not paginated): classes with a current teaching assignment (when the user holds LECTURER) and classes with an active enrollment (when the user holds STUDENT), class status `active` or `closed` only (a draft class is not listed; decided 13 Nov 2026), `myRole` filled; newest term first, then `classCode`. An empty array when there is none |

### GET /api/classes — `list`

| | |
|---|---|
| Who | Admin |
| Query | `termId` (UUID, optional), `status` (optional), `search` (class code or course code, contains), `page`, `limit` |
| Success | 200 array of ClassSummary (with `myRole` null) plus `responsibleLecturer: { id, fullName } \| null`; `meta` |

### POST /api/classes — `createClass(dto)`

| | |
|---|---|
| Who | Admin |
| Body | `courseId` (UUID), `termId` (UUID), `classCode` (1–20; letters, digits, `-`, `_`) |
| Success | 201 ClassDetail with `status` `draft` |
| Errors | 400 `validation_failed` (unknown course or term); 409 `course_archived`; 409 `uq_classes_term_code` |

### GET /api/classes/:id — `get`

| | |
|---|---|
| Who | Admin or class member |
| Success | 200 ClassDetail |
| Errors | 403 `not_allowed` (not a member, a draft class for a student or lecturer, or unknown class for a non-Admin); 404 `not_found` (unknown class, Admin) |

### POST /api/classes/:id/activate — `activate(classId)`

| | |
|---|---|
| Who | Admin |
| Success | 200 ClassDetail with `status` `active` |
| Errors | 404; 409 `class_status_transition` (not a draft); 409 `classes_active_has_responsible` (no responsible lecturer) |

### POST /api/classes/:id/close — `close(classId)`

| | |
|---|---|
| Who | Admin |
| Success | 200 ClassDetail with `status` `closed`, `readOnly` true |
| Errors | 404; 409 `class_status_transition` (not active) |

## Teaching assignments (`ClassesController`)

### GET /api/classes/:id/teaching-assignments — `listAssignments`

| | |
|---|---|
| Who | Admin |
| Success | 200 TeachingAssignment[] (not paginated): current first, then past by `validTo` descending |
| Errors | 404 |

### POST /api/classes/:id/teaching-assignments — `assignLecturer(classId, dto)`

| | |
|---|---|
| Who | Admin |
| Body | `lecturerId` (UUID of a user), `teachingRole` (`responsible` \| `supporting`) |
| Success | 201 TeachingAssignment |
| Errors | 404 (class); 400 `validation_failed` (unknown user); 409 `lecturer_role_required`; 409 `uq_teaching_assignments_current`; 409 `uq_teaching_assignments_responsible`; 409 `membership_exclusive` |

### PUT /api/classes/:id/responsible-lecturer — `replaceResponsible`

| | |
|---|---|
| Who | Admin |
| Body | `lecturerId` (UUID of a user) |
| Success | 200 TeachingAssignment (the new responsible assignment). The previous responsible assignment and the lecturer's own earlier assignment in this class are ended in the same step. Works also when the class has no responsible lecturer yet |
| Errors | 404; 400; 409 `lecturer_role_required`; 409 `already_responsible`; 409 `membership_exclusive` |

### POST /api/teaching-assignments/:id/end — `endAssignment`

| | |
|---|---|
| Who | Admin |
| Body | `reason` (optional, at most 500 characters) |
| Success | 200 TeachingAssignment with `validTo` set |
| Errors | 404; 409 `teaching_assignments_period` (already ended); 409 `classes_active_has_responsible` (responsible lecturer of an active class) |

### PUT /api/classes/:id/roster-delegation — `setRosterDelegation`

| | |
|---|---|
| Who | Admin |
| Body | `allowed` (boolean) |
| Success | 200 ClassDetail with `rosterDelegated` = `allowed` |
| Errors | 404; 409 `no_responsible_lecturer` |

## Roster and enrollments (`ClassesController`)

### POST /api/classes/:id/roster — `importRoster(classId, file)`

| | |
|---|---|
| Who | Roster manager |
| Request | `multipart/form-data` with one part `file`: an `.xlsx` workbook, at most `ROSTER_MAX_BYTES` (5 MB). First worksheet, row 1 = headers `student code`, `full name`, `email` in columns A to C |
| Success | 200 ImportSummary (also when every row was skipped or rejected) |
| Errors | 403 `not_allowed`; 400 `validation_failed` (no file part); 409 `class_closed`; 413 `file_too_large`; 422 `roster_file_invalid` (not a readable .xlsx workbook, a header column missing, or a workbook resource limit exceeded); in both 4xx file cases nothing is imported |

Before ExcelJS loads the workbook, ZIP entries are checked sequentially with a limit of 128 entries, 16 MiB of actual expanded data, and 100,000 XML elements across the archive. Each worksheet is limited to 5,000 data rows after the header, including sparse row positions; cell content is limited to 1,000 characters. These bounds apply to all sheets, shared strings and other workbook parts, including content outside the three imported columns. A limit violation refuses the whole file before account or enrollment writes.

Each imported row locks and checks the class in its transaction before account changes. If the class closes between rows, committed rows remain imported; the current and remaining rows are rejected with `class_closed` in the 200 summary. A class already closed before parsing still returns 409.

### GET /api/classes/:id/enrollments — `listEnrollments`

| | |
|---|---|
| Who | Roster manager |
| Query | `status` (optional), `search` (student code, name or e-mail, contains), `page`, `limit` |
| Success | 200 Enrollment[], ordered by student code; `meta` |
| Errors | 403 `not_allowed` |

### GET /api/enrollments/:id — `getEnrollment`

| | |
|---|---|
| Who | Roster manager of the enrollment's class |
| Success | 200 EnrollmentDetail |
| Errors | 403 `not_allowed`; 404 (unknown id, Admin) |

### POST /api/enrollments/:id/status — `changeEnrollmentStatus(enrollmentId, dto)`

| | |
|---|---|
| Who | Roster manager of the enrollment's class |
| Body | `status` (`active` \| `suspended` \| `withdrawn` \| `completed`), `reason` (1–500 characters after trimming) |
| Success | 200 EnrollmentDetail with the new status and one more history row |
| Errors | 403 `not_allowed`; 404 (unknown id, Admin); 400 `validation_failed` (reason empty); 409 `enrollment_status_unchanged`; 409 `membership_exclusive` (to `active` while the person teaches the class) |

## Used from feature 002

`GET /api/departments` (department list of the course form) and `GET /api/users?role=LECTURER&search=` (lecturer search of the assignment form). Their contract is in `specs/002-sign-in-access-control/contracts/api.md`.

## Provided to other features (no HTTP)

| Provided | For |
|---|---|
| `ClassLayout` route `/classes/:classId` composed in `frontend/src/app/router.tsx` from the `classRoutes` of the feature folders | the Materials tab of feature 004 and tabs of later features |
| `EnrollmentsService.findActive(classId, userId)` | features that need the enrollment row of a student (attempts, results) |
