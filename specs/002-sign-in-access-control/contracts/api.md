# API Contract: Sign-in and access control

Conventions (prefix `/api`, envelope, status codes, pagination) are in `specs/README.md` and implemented by feature 001. Unless a row says otherwise, every endpoint can also answer 401 `unauthenticated` (no session, a session that ended after 24 hours without use, or account not active), 403 `csrf_token_invalid` (state-changing request without the header `X-CSRF-Token`), 403 `password_change_required` (temporary password not yet changed) and 400 `validation_failed`.

"Admin" means: a session whose user holds the role ADMIN (`@Roles('ADMIN')`); any other signed-in user gets 403 `not_allowed`.

## Shared objects

**SessionUser**

| Field | Type | Notes |
|---|---|---|
| `id` | uuid | |
| `email` | string | |
| `fullName` | string | |
| `roles` | string[] | active roles: `STUDENT`, `LECTURER`, `ADMIN` |
| `mustChangePassword` | boolean | |
| `hasLocalPassword` | boolean | |
| `csrfToken` | string | to be sent as `X-CSRF-Token` |

**Account**

| Field | Type | Notes |
|---|---|---|
| `id` | uuid | |
| `email`, `fullName` | string | |
| `status` | `active` \| `suspended` | |
| `roles` | string[] | active roles |
| `studentCode` | string \| null | |
| `staffCode` | string \| null | |
| `department` | `{ id, code, name }` \| null | of the lecturer profile |
| `signInMethod` | `microsoft` \| `local` | `local` when the account has a local password |
| `mustChangePassword` | boolean | |
| `createdAt` | ISO date-time | |

No response ever contains a password or `password_hash`.

## Module `auth`

### GET /api/auth/microsoft — `AuthController.signIn()`

| | |
|---|---|
| Who | Public |
| Request | none |
| Response | 302 to the authorization address of the identity provider (state and nonce are kept in the session). 302 to `/sign-in?error=unavailable` when Microsoft sign-in is not configured |

### GET /api/auth/callback — `AuthController.handleCallback(code, state)`

| | |
|---|---|
| Who | Public (reached by the browser coming back from the identity provider) |
| Query | `code` string, `state` string; or `error` string from the provider |
| Success | 302 to `/`; the session cookie now belongs to a signed-in session |
| Refused | 302 to `/sign-in?error=refused`, no signed-in session: state does not match, token rejected, e-mail outside `UNIVERSITY_EMAIL_DOMAIN`, no account with that e-mail, account not active |
| Cancelled | `error=access_denied` → 302 to `/sign-in` |

### POST /api/auth/login — `AuthController.login(email, password)`

| | |
|---|---|
| Who | Public; no CSRF token needed. The body must be JSON (`Content-Type: application/json`), so that a form on another site cannot sign a browser in: any other body answers 403 `csrf_token_invalid` (decided 20 Nov 2026) |
| Body | `email` string, required, valid e-mail; `password` string, required, at most 128 characters |
| Success | 200, data: SessionUser. Sets the session cookie `lms.sid` (HttpOnly, SameSite=Lax, Secure in production). The session ends after 24 hours without a request (`SESSION_TTL_HOURS`); every request renews it |
| Errors | 401 `invalid_credentials` with the message "Sign-in failed. Check your details or contact your administrator." for: unknown e-mail, wrong password, account without local password, account not active; 429 `too_many_attempts` ("Too many failed sign-ins. Try again in N minutes.") after `LOGIN_MAX_FAILURES` (5) refused attempts for the same e-mail within `LOGIN_LOCK_MINUTES` (15), for that many minutes, also with the right password and also for an e-mail without an account (decided 19 Nov 2026) |

### GET /api/auth/me — `AuthController.me()`

| | |
|---|---|
| Who | Any signed-in user, also while a password change is required |
| Success | 200, data: SessionUser |
| Errors | 401 `unauthenticated` |

### POST /api/auth/change-password — `AuthController.changePassword(current, next)`

| | |
|---|---|
| Who | Any signed-in user who has a local password, also while a password change is required |
| Body | `currentPassword` string, required; `newPassword` string, 10 to 128 characters |
| Success | 204; `must_change_password` is now false |
| Errors | 400 `validation_failed` (new password shorter than 10 characters); 400 `current_password_incorrect`; 400 `new_password_same`; 409 `no_local_password`; 429 `too_many_attempts`: a wrong current password counts toward the limit of local sign-in for the account's e-mail, and reaching it locks both (decided 20 Nov 2026) |

### POST /api/auth/sign-out — `AuthController.signOut()`

| | |
|---|---|
| Who | Public (so that it also works when the session is already gone). A request that carries a live session needs its `X-CSRF-Token`, else 403 `csrf_token_invalid` and the session stays (decided 20 Nov 2026) |
| Success | 204; the session is destroyed and the cookie cleared; also 204 without a session |

### GET /api/auth/stub — `StubOidcController` (only when `OIDC_STUB=true`)

| | |
|---|---|
| Who | Public; the route does not exist otherwise (404) |
| Query | `state` string |
| Response | 200, an HTML page with one field "Sign in as (e-mail)" whose form navigates to `/api/auth/callback?code=<e-mail>&state=<state>` |

## Module `admin`

### GET /api/users — `AccountsController.list`

| | |
|---|---|
| Who | Admin |
| Query | `search` string optional (name, e-mail, student code or staff code, contains, case-insensitive); `role` optional, one of `STUDENT`, `LECTURER`, `ADMIN`; `status` optional, `active` or `suspended`; `page`, `limit` |
| Success | 200, data: Account[], ordered by `fullName`; `meta` |

### POST /api/users — `AccountsController.create` → `UsersService.createAccount`

| | |
|---|---|
| Who | Admin |
| Body | `email` (required), `fullName` (required, 1–150), `roles` (1–3 distinct roles), `studentCode` (required with STUDENT), `staffCode` and `departmentId` (required with LECTURER), `temporaryPassword` (required with ADMIN; 10–128 characters; otherwise optional and only accepted when test accounts are allowed) |
| Success | 201, data: Account |
| Errors | 400 `validation_failed` (missing code for a role, unknown department, bad e-mail); 409 `uq_users_email`; 409 `uq_student_profiles_code`; 409 `uq_lecturer_profiles_code`; 409 `local_password_not_allowed` |

### GET /api/users/:id — `AccountsController.get`

| | |
|---|---|
| Who | Admin |
| Success | 200, data: Account plus `roleHistory`: array of `{ role, grantedBy: { id, fullName } \| null, grantedAt, revokedBy: { id, fullName } \| null, revokedAt \| null }`, newest first |
| Errors | 404 `not_found` |

### POST /api/users/:id/suspend — `UsersService.setStatus(userId, 'suspended')`

| | |
|---|---|
| Who | Admin |
| Body | none |
| Success | 200, data: Account with `status` `suspended`; the account's sessions are deleted. Already suspended → 200, no change |
| Errors | 404 `not_found`; 409 `cannot_change_own_access`; 409 `last_active_admin` (the account is the last active Admin; decided 19 Nov 2026) |

### POST /api/users/:id/reactivate — `UsersService.setStatus(userId, 'active')`

| | |
|---|---|
| Who | Admin |
| Body | none |
| Success | 200, data: Account with `status` `active`. Already active → 200, no change |
| Errors | 404 `not_found` |

### POST /api/users/:id/reset-password — `UsersService.resetPassword`

| | |
|---|---|
| Who | Admin |
| Body | `temporaryPassword` string, 10 to 128 characters |
| Success | 204; the account now has that password with `must_change_password` true |
| Errors | 404 `not_found`; 409 `local_password_not_allowed` (the account does not hold ADMIN and test accounts are off) |

### POST /api/users/:id/roles — `UsersService.grantRole`

| | |
|---|---|
| Who | Admin |
| Body | `role` (required); `studentCode` (required for STUDENT when the account has no student profile); `staffCode` and `departmentId` (required for LECTURER when the account has no lecturer profile). Codes are ignored when the profile exists |
| Success | 201, data: Account |
| Errors | 404 `not_found`; 400 `validation_failed` (code missing); 409 `uq_user_roles_active`; 409 `uq_student_profiles_code`; 409 `uq_lecturer_profiles_code` |

Granting ADMIN does not set a password; the Admin then uses reset-password.

### DELETE /api/users/:id/roles/:role — `UsersService.revokeRole`

| | |
|---|---|
| Who | Admin |
| Path | `role`: `STUDENT`, `LECTURER` or `ADMIN` |
| Success | 204; the active assignment gets `revoked_at` and `revoked_by`; no row is deleted |
| Errors | 404 `not_found` (account unknown or role not held); 409 `cannot_change_own_access` (own ADMIN role); 409 `last_active_admin` (the ADMIN role of the last active Admin); 409 `user_roles_revoked_once` |

### GET /api/departments — `DepartmentsController.list`

| | |
|---|---|
| Who | Admin |
| Success | 200, data: array of `{ id, code, name }`, ordered by `code` (not paginated; a short reference list) |

Also used by the course form of feature 003.

## What other features get from this one (no HTTP)

| Provided | For |
|---|---|
| `SessionGuard`, `RolesGuard` (global), `@Public()`, `@Roles()`, `@CurrentUser()` and the type `CurrentUser` | every endpoint of every feature |
| `ClassPolicy` (plan.md D7) | 003, 004 and later features |
| `UsersService.findByEmail`, `findByStudentCode`, `findOrCreateStudent`, `getActiveRoles` | the roster import of 003 |
| `backend/test/helpers/auth.ts` `loginAs(app, email)` | API tests of every feature |
| `shared/api/session.ts` `useSession()`; `AppLayout`, `RequireAuth`, `RequireRole` | screens of every feature |
