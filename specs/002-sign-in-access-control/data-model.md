# Data Model: Sign-in and access control

No schema change. Names are those of `database/01_schema.sql`; rule ids are those raised by `database/02_business_rules.sql`.

## 1. Tables written by this feature (owner module: `auth`)

### `users`

| Column | Type | Use |
|---|---|---|
| `id` | uuid, PK, default `uuidv7()` | Account id; stored in the session |
| `email` | varchar(254), NOT NULL | Sign-in name. Constraints: `uq_users_email`; `ck_users_email` (`email = lower(email)` and the pattern `^[^@\s]+@[^@\s]+\.[^@\s]+$`). The service trims and lower-cases before every read and write |
| `password_hash` | text, NULL | Argon2id string; NULL = the account signs in with Microsoft only |
| `must_change_password` | boolean, NOT NULL, default false | true = temporary password. `ck_users_must_change_password`: true only with a hash |
| `full_name` | varchar(150), NOT NULL | Shown in the frame and the account list |
| `status` | `user_status`, default `active` | `active`, `suspended`; `deactivated` exists in the enum and is not set by this version |
| `created_at`, `updated_at` | timestamptz | `updated_at` is set by the service on every update (no trigger maintains it) |

### `user_roles`

| Column | Type | Use |
|---|---|---|
| `id` | uuid, PK | |
| `user_id` | uuid → `users` | |
| `role_code` | varchar(20) → `roles(code)` | `STUDENT`, `LECTURER`, `ADMIN` |
| `granted_by` | uuid → `users`, NULL | The Admin who granted; NULL only for the seed Admins |
| `granted_at` | timestamptz, default `now()` | |
| `revoked_by` | uuid → `users`, NULL | |
| `revoked_at` | timestamptz, NULL | NULL = the role is held |

Guards: `uq_user_roles_active` (one active row per user and role); `ck_user_roles_period`; `ck_user_roles_revoker`; triggers `user_roles_immutable` (`user_id`, `role_code`, `granted_by`, `granted_at`), `user_roles_revoked_once` (revoked once, not in the future), `user_roles_no_delete`.

### `student_profiles`

`user_id` (PK → `users`), `student_code` varchar(20) NOT NULL (`uq_student_profiles_code`), `intake_year` smallint NULL (not set by this feature).

### `lecturer_profiles`

`user_id` (PK → `users`), `staff_code` varchar(20) NOT NULL (`uq_lecturer_profiles_code`), `department_id` uuid NOT NULL → `departments`, `academic_title` varchar(50) NULL (not set by this feature).

### `session`

`sid` varchar PK, `sess` json, `expire` timestamp(6). Written only by the session store. This feature deletes rows `WHERE sess->>'userId' = <user id>` when an account is suspended. Content of `sess`: the cookie settings of the store, `userId`, `csrfToken`, `createdAt`, and `oidc: { state, nonce }` during a Microsoft sign-in.

### `audit_logs` (insert only)

`actor_id`, `action`, `entity_type`, `entity_id`, `old_data`, `new_data`, `reason`, `ip_address`, `occurred_at`. Triggers `audit_logs_append_only` and the rights of `lms_app` forbid update and delete.

| `action` | `entity_type` | `old_data` → `new_data` |
|---|---|---|
| `account.create` | `user` | null → `{ email, full_name, roles, sign_in: "microsoft" or "local" }` |
| `account.suspend`, `account.reactivate` | `user` | `{ status }` → `{ status }` |
| `account.reset_password` | `user` | null → `{ must_change_password: true }` |
| `role.grant` | `user` | null → `{ role_code }` |
| `role.revoke` | `user` | `{ role_code }` → null |

## 2. Tables read by this feature

| Table | Read by | Columns used |
|---|---|---|
| `roles` | DTO validation | `code` |
| `departments` | `GET /api/departments`, validation of `departmentId` | `id`, `code`, `name` |
| `teaching_assignments` | `ClassPolicy` | `class_id`, `lecturer_id`, `teaching_role`, `can_manage_roster`, `valid_to` |
| `enrollments` | `ClassPolicy` | `class_id`, `student_id`, `status` |
| `classes` | `ClassPolicy.isTeachingCourse` | `id`, `course_id` |
| `material_publications` | `ClassPolicy.canViewMaterial` (the row is passed in) | `class_id`, `status`, `release_at`, `available_until` |

## 3. State transitions

**Account state (`users.status`)**

| From | To | By | Effect |
|---|---|---|---|
| `active` | `suspended` | Admin (`POST /api/users/:id/suspend`), not on the own account | Session rows deleted; sign-in refused by both methods |
| `suspended` | `active` | Admin (`POST /api/users/:id/reactivate`) | Sign-in possible again; no session is restored |

**Local password (`password_hash`, `must_change_password`)**

| From | To | By |
|---|---|---|
| no password (NULL, false) | temporary (hash, true) | Admin: create with `temporaryPassword`, or reset |
| temporary (hash, true) | set (hash, false) | The user: change password |
| set (hash, false) | set (new hash, false) | The user: change password |
| set (hash, false) | temporary (hash, true) | Admin: reset |

There is no transition back to "no password".

**Role assignment (`user_roles`)**

| From | To | By | Guard |
|---|---|---|---|
| (none) | held (`revoked_at` NULL) | Admin: create account, grant role | `uq_user_roles_active` |
| held | revoked (`revoked_at`, `revoked_by` set) | Admin: revoke role, not the own ADMIN role | `user_roles_revoked_once` |
| revoked | held | not possible on the same row; a grant inserts a new row | `user_roles_revoked_once` |

Profiles (`student_profiles`, `lecturer_profiles`) are created with the first grant of the role and never deleted or changed by this feature.

## 4. Validation rules (DTO level, before the database)

| Field | Rule |
|---|---|
| `email` | required; trimmed; lower-cased; valid e-mail; at most 254 characters |
| `fullName` | required; 1 to 150 characters after trimming |
| `roles` | array of 1 to 3 distinct values of `STUDENT`, `LECTURER`, `ADMIN` |
| `studentCode` | required with STUDENT; 1 to 20 characters, letters and digits only |
| `staffCode` | required with LECTURER; 1 to 20 characters, letters and digits only |
| `departmentId` | required with LECTURER; UUID of an existing department |
| `temporaryPassword` | required with ADMIN; 10 to 128 characters |
| `password` (login) | required; at most 128 characters |
| `newPassword` | 10 to 128 characters; different from `currentPassword` |

The letters-and-digits rule for the codes is an assumption (the SRS gives no format; the seed uses `20260001` and `GV001`).

## 5. Settings added to `.env.example`

| Name | Meaning |
|---|---|
| `SESSION_SECRET` | Signs the session cookie; at least 32 random characters; required |
| `SESSION_TTL_HOURS` | Idle lifetime of a session in hours: a session ends after this time without a request; default 24 (decided; corrected from 12 on 14 Nov 2026) |
| `MICROSOFT_TENANT_ID`, `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, `MICROSOFT_REDIRECT_URI` | Attributes of `MicrosoftOidcClient`; may be empty (Microsoft sign-in then answers "unavailable") |
| `UNIVERSITY_EMAIL_DOMAIN` | `allowedDomain`; required; `lms.test` on development and test machines |
| `OIDC_STUB` | `true` replaces Microsoft by the stub provider; refused with `NODE_ENV=production`; default false |
| `ALLOW_TEST_ACCOUNTS` | `true` allows a local password for non-Admin accounts; default false |
