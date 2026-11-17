# Data Model: Classes and enrollment

No schema change. Names are those of `database/01_schema.sql`; rule ids are those of `database/02_business_rules.sql` (R0, R1, R2).

## 1. Tables written by this feature (owner module: `classes`)

### `courses`

| Column | Type | Use |
|---|---|---|
| `id` | uuid, PK | |
| `code` | varchar(20), NOT NULL | `uq_courses_code` |
| `title` | varchar(200), NOT NULL | |
| `credits` | smallint | `ck_courses_credits`: 1 to 20; required by this feature's DTO |
| `department_id` | uuid, NOT NULL → `departments` | chosen in the form |
| `created_at` | timestamptz | |
| `archived_at` | timestamptz, NULL | set by "archive"; never cleared |

Deleting is refused by the foreign keys `classes_course_id_fkey`, `materials_course_id_fkey`, `question_banks_course_id_fkey`.

### `academic_terms`

| Column | Type | Use |
|---|---|---|
| `id` | uuid, PK | |
| `code` | varchar(10), NOT NULL | `uq_academic_terms_code` |
| `name` | varchar(100), NOT NULL | |
| `start_date`, `end_date` | date, NOT NULL | `ck_academic_terms_dates`: `end_date > start_date` |

Deleting is refused by `classes_term_id_fkey`.

### `classes`

| Column | Type | Use |
|---|---|---|
| `id` | uuid, PK | |
| `course_id` | uuid → `courses` | immutable (`classes_immutable`) |
| `term_id` | uuid → `academic_terms` | immutable (`classes_immutable`) |
| `class_code` | varchar(20), NOT NULL | `uq_classes_term_code` (`term_id`, `class_code`) |
| `status` | `class_status` (`draft`, `active`, `closed`), default `draft` | changed by activate and close |
| `created_by` | uuid → `users` | the Admin |
| `created_at`, `updated_at` | timestamptz | `updated_at` set by the service on a status change |

### `teaching_assignments`

| Column | Type | Use |
|---|---|---|
| `id` | uuid, PK | |
| `class_id` | uuid → `classes` | immutable |
| `lecturer_id` | uuid → `lecturer_profiles(user_id)` | immutable; the user must have a lecturer profile |
| `teaching_role` | `teaching_role` (`responsible`, `supporting`) | immutable |
| `can_manage_roster` | boolean, default false | immutable; `ck_teaching_assignments_delegation`: true only for `responsible` |
| `assigned_by` | uuid → `users` | immutable |
| `valid_from` | timestamptz, default `now()` | immutable |
| `valid_to` | timestamptz, NULL | NULL = current; set once, not in the future (`teaching_assignments_period`) |
| `end_reason` | text, NULL | set when the row is ended |

Guards: `uq_teaching_assignments_current` (one current row per class and lecturer), `uq_teaching_assignments_responsible` (one current responsible row per class), `ck_teaching_assignments_period`, triggers `teaching_assignments_guard` (`teaching_assignments_period`, `membership_exclusive`), `teaching_assignments_immutable`, `teaching_assignments_no_delete`, deferred `teaching_assignments_keep_responsible` (raises `classes_active_has_responsible`).

### `enrollments`

| Column | Type | Use |
|---|---|---|
| `id` | uuid, PK | |
| `class_id` | uuid → `classes` | immutable |
| `student_id` | uuid → `student_profiles(user_id)` | immutable; the user must have a student profile |
| `status` | `enrollment_status` (`active`, `suspended`, `withdrawn`, `completed`), default `active` | |
| `approved_by` | uuid → `users` | immutable; the importing Admin or delegated lecturer |
| `enrolled_at` | timestamptz, default `now()` | immutable |
| `ended_at` | timestamptz, NULL | `ck_enrollments_ended`: NULL exactly when the status is `active` or `suspended` |

Guards: `uq_enrollments_class_student`, `ck_enrollments_period`, triggers `enrollments_exclusive` (`membership_exclusive`), `enrollments_immutable`, `enrollments_no_delete`, deferred `enrollments_history_in_sync`.

### `enrollment_status_history`

| Column | Type | Use |
|---|---|---|
| `id` | uuid, PK | |
| `enrollment_id` | uuid → `enrollments` | |
| `status` | `enrollment_status` | the new status |
| `changed_by` | uuid → `users` | |
| `changed_at` | timestamptz | always set by the database (`enrollment_status_history_server_time`) |
| `reason` | text | "Roster import" for the first row; the actor's reason afterwards |

Guards: `enrollment_status_history_append_only` (no update, no delete); deferred `enrollment_status_history_in_sync`: at COMMIT the newest history row must have the status of the enrollment. Every insert of an enrollment and every change of its status therefore writes the history row in the same transaction.

"Status since" on the roster page = `changed_at` of the newest history row.

### `audit_logs` (insert only)

Actions of plan.md D9.

## 2. Tables written through feature 002 (`UsersService.findOrCreateStudent`)

`users` (e-mail lower case, `full_name`, no password), `user_roles` (`STUDENT`, `granted_by` = importing user), `student_profiles` (`student_code`). The module `classes` never writes these tables itself.

## 3. Tables read

`departments` (course form, validation), `users`, `student_profiles`, `lecturer_profiles`, `user_roles` (names, codes and the Lecturer role of an assignee).

## 4. State transitions

**Class (`classes.status`)**

| From | To | By | Condition | Guard |
|---|---|---|---|---|
| (new) | `draft` | Admin: create | class code free in the term | `uq_classes_term_code` |
| `draft` | `active` | Admin: activate | exactly one current responsible lecturer | service (from `draft` only); `classes_active_has_responsible` at COMMIT; `uq_teaching_assignments_responsible` |
| `active` | `closed` | Admin: close | – | service (from `active` only) |

No other change is offered. A closed class is read-only for publishing: enforced by `material_publications_class_closed`, `assessments_class_closed` and `attempts_class_active` in the features that publish; in this feature only the roster import is refused (`class_closed`, raised by the service).

**Teaching assignment (one row)**

| From | To | By | Guard |
|---|---|---|---|
| (new) | current (`valid_to` NULL) | assign; replace responsible; change delegation | `uq_teaching_assignments_current`, `uq_teaching_assignments_responsible`, `membership_exclusive`, `ck_teaching_assignments_delegation` |
| current | ended (`valid_to` set) | end; replace responsible; change delegation | `teaching_assignments_period`; `classes_active_has_responsible` at COMMIT |

An ended row never becomes current again. A change of role or delegation is an ended row plus a new row.

**Enrollment (`enrollments.status`)**

| From | To | `ended_at` | By | Guard |
|---|---|---|---|---|
| (new) | `active` | NULL | roster import | `uq_enrollments_class_student`, `membership_exclusive`, `enrollments_history_in_sync` |
| `active` | `suspended` | NULL | change status with reason | `enrollments_history_in_sync` |
| `active`, `suspended` | `withdrawn`, `completed` | now | change status with reason | `ck_enrollments_ended`, `enrollments_history_in_sync` |
| `suspended`, `withdrawn`, `completed` | `active` | NULL | change status with reason | `membership_exclusive` (refused when the person teaches the class), `ck_enrollments_ended` |
| `withdrawn` ↔ `completed`, `withdrawn` / `completed` → `suspended` | | now, or NULL for `suspended` | change status with reason | as above |

The last row and the changes out of `completed` are not drawn in State diagram 2; they are allowed by UC-12 and by the database (open question 2 of plan.md). A change to the same status is refused by the service.

## 5. Validation rules (DTO level)

| Field | Rule |
|---|---|
| course `code` | required; 1 to 20 characters; letters, digits, `-`, `_`; trimmed |
| course `title` | required; 1 to 200 characters |
| course `credits` | required; integer 1 to 20 |
| course `departmentId` | required; UUID of an existing department |
| term `code` | required; 1 to 10 characters; letters, digits, `-`; trimmed |
| term `name` | required; 1 to 100 characters |
| term `startDate`, `endDate` | required; ISO dates (`YYYY-MM-DD`); the order is checked by the database |
| class `courseId`, `termId` | required; UUIDs of an existing, not archived course and an existing term |
| class `classCode` | required; 1 to 20 characters; letters, digits, `-`, `_`; trimmed |
| assign `lecturerId` | required; UUID |
| assign `teachingRole` | required; `responsible` or `supporting` |
| end `reason` | optional; at most 500 characters |
| delegation `allowed` | required; boolean |
| status `status` | required; `active`, `suspended`, `withdrawn` or `completed` |
| status `reason` | required; 1 to 500 characters after trimming |
| roster row `studentCode` | 1 to 20 letters and digits |
| roster row `email` | valid e-mail, at most 254 characters, compared in lower case |
| roster row `fullName` | at most 150 characters; required only when an account is created |

The character sets for the codes are assumptions; the SRS gives no format.

## 6. Setting added to `.env.example`

| Name | Meaning |
|---|---|
| `ROSTER_MAX_BYTES` | largest roster file accepted; default 5242880 (5 MB) |
