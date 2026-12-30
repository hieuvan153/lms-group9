# Implementation Plan: Sign-in and access control

**Branch**: `002-sign-in-access-control` | **Date**: 2026-11-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/002-sign-in-access-control/spec.md`

## Summary

Fill the modules `auth`, `policy` and `admin` with the design classes of Class Diagram 4a and the messages of Sequence Diagram 1: Microsoft sign-in (OpenID Connect, authorization code flow) and local login with a forced change of a temporary password, server-side sessions in the existing `session` table, the global `SessionGuard` and `RolesGuard`, the shared class checks of `ClassPolicy`, and account and role management for the Admin. The client gets the sign-in page (UI 1), the application frame with role menu (UI 2, frame only) and the account management page (UI 6).

## Technical Context

**Language/Version**: TypeScript on Node.js 24 LTS (as feature 001)

**Primary Dependencies**: from 001: NestJS, Prisma, class-validator, argon2. New: `express-session`, `connect-pg-simple` (session store on the existing table `session`), `openid-client` (OpenID Connect relying party). Client: nothing new.

**Storage**: PostgreSQL 18; tables `users`, `roles`, `user_roles`, `student_profiles`, `lecturer_profiles`, `departments`, `session`, `audit_logs`; read-only for the class checks: `classes`, `teaching_assignments`, `enrollments`, `material_publications`

**Testing**: Jest unit tests beside the code, Supertest API tests in `backend/test/auth`, `backend/test/admin`, `backend/test/policy`; Vitest with React Testing Library for the unit tests of the client, beside the code; Playwright journeys in `e2e/tests`

**Target Platform**: as feature 001

**Project Type**: Web application (API + client)

**Performance Goals**: the per-request check (session, account state, roles) is two indexed reads; it must stay well inside the 1-second save confirmation of NFR1

**Constraints**: server-side sessions, HttpOnly cookie, CSRF protection on state-changing requests, Argon2 for local passwords, Microsoft sign-in only for identity (Constitution, Technical Constraints; Architecture 4); module dependencies of Architecture 3.3

**Scale/Scope**: 16 endpoints, 3 screens, 74 tasks

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Result |
|---|---|
| I. Requirements come first | Pass. Implements US-7.1 to US-7.4, UC-1, UC-2, UC-20 to UC-22, BR1, BR12, BR22. The two `[NEEDS CLARIFICATION]` items of the draft (FR-022, FR-023) were decided on 13 Nov 2026; none remains. |
| II. The database guards data, the application guards access | Pass. Uniqueness and role history are left to `uq_users_email`, `uq_student_profiles_code`, `uq_lecturer_profiles_code`, `uq_user_roles_active`, `user_roles_revoked_once`; the service does not pre-check them. Access is checked on the server on every request; refusals are uniform. |
| III. Simplicity first | Pass. Three new dependencies, each justified in research.md. CSRF is checked inside `SessionGuard` with a token kept in the session: no extra library, no third guard. No refresh tokens, no e-mail; the limit on failed sign-ins (decided 19 Nov 2026) is kept in memory without a library. |
| IV. Think before coding | Pass. Assumptions and decisions are in the spec; deviations from the diagrams are listed in "Design decisions". |
| V. Surgical changes | Pass. Files of 001 that change are listed below with the reason. |
| VI. Goal-driven, test-first work | Pass. Each scenario maps to a test at the end of tasks.md; every endpoint has an allowed and a refused case per role. |

Re-check after design: no violation. The location of `UsersService` in module `auth` (D1) was confirmed on 14 Nov 2026 and `class-diagram.md` now says the same; Complexity Tracking stays empty.

## Project Structure

### Documentation (this feature)

```text
specs/002-sign-in-access-control/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md, tasks.md
├── contracts/api.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
.env.example                              CHANGED: session, Microsoft and test-account settings
docker-compose.yml                        CHANGED: pass the new settings to api
backend/
├── package.json                          CHANGED: express-session, connect-pg-simple, openid-client
├── src/
│   ├── config/env.ts                     CHANGED: new settings (data-model.md section 5)
│   ├── app.setup.ts                      CHANGED: trust proxy, session middleware
│   ├── app.module.ts                     CHANGED: SessionGuard and RolesGuard as global guards
│   ├── health/health.controller.ts       CHANGED: @Public()
│   ├── common/request-logger.middleware.ts  CHANGED: log the user id of the session
│   ├── prisma/
│   │   ├── session-pool.ts               NEW: the pg pool of the session store (only `prisma` opens connections)
│   │   └── rule-messages.ts              CHANGED: messages for the rule ids of this feature
│   ├── auth/
│   │   ├── auth.module.ts                CHANGED: exports AuthService, UsersService, guards, decorators
│   │   ├── auth.controller.ts            AuthController
│   │   ├── auth.service.ts               AuthService
│   │   ├── microsoft-oidc.client.ts      MicrosoftOidcClient
│   │   ├── stub-oidc.client.ts           StubOidcClient (subclass; only when OIDC_STUB=true)
│   │   ├── stub-oidc.controller.ts       GET /api/auth/stub (only when OIDC_STUB=true)
│   │   ├── session.ts                    Session (data class), session typing
│   │   ├── session.guard.ts              SessionGuard
│   │   ├── roles.guard.ts                RolesGuard
│   │   ├── decorators.ts                 @Public(), @Roles(...), @CurrentUser()
│   │   ├── current-user.ts               CurrentUser type, RoleType
│   │   ├── password.ts                   hashPassword(), verifyPassword() (Argon2id)
│   │   ├── users.service.ts              UsersService
│   │   ├── dto/login.dto.ts, dto/change-password.dto.ts
│   │   └── *.spec.ts
│   ├── policy/
│   │   ├── policy.module.ts              CHANGED: exports ClassPolicy
│   │   ├── class-policy.service.ts       ClassPolicy
│   │   └── class-policy.service.spec.ts
│   └── admin/
│       ├── admin.module.ts               CHANGED
│       ├── accounts.controller.ts        AccountsController (/api/users)
│       ├── departments.controller.ts     DepartmentsController (/api/departments)
│       └── dto/create-account.dto.ts, list-accounts.dto.ts, grant-role.dto.ts, reset-password.dto.ts
└── test/
    ├── helpers/auth.ts                   NEW: loginAs(app, email) → agent with cookie and CSRF token
    ├── auth/local-login.api-spec.ts, change-password.api-spec.ts, session.api-spec.ts, microsoft.api-spec.ts
    ├── policy/role-matrix.api-spec.ts
    └── admin/accounts.api-spec.ts, roles.api-spec.ts, departments.api-spec.ts
frontend/src/
├── shared/api/http.ts                    CHANGED: CSRF header, 401 handling (cases added to http.test.ts of 001)
├── shared/api/session.ts                 NEW: useSession(), CurrentUser type, signOut()
├── app/
│   ├── router.tsx                        CHANGED: public routes, RequireAuth, layouts
│   ├── HomePage.tsx                      CHANGED: redirect to the home of the role view
│   ├── AppLayout.tsx                     NEW: left menu per role, "View as", user name, Sign out
│   ├── RequireAuth.tsx, RequireRole.tsx, NotAllowedPage.tsx, role-view.ts   NEW
│   ├── role-view.test.ts, RequireRole.test.tsx, AppLayout.test.tsx          NEW: client unit tests
├── features/auth/
│   ├── routes.tsx                        CHANGED
│   ├── SignInPage.tsx                    SignInPage (UI 1, state A)
│   ├── ChangePasswordPage.tsx            UI 1 state B and the voluntary change
│   └── SignInPage.test.tsx, ChangePasswordPage.test.tsx   client unit tests
└── features/admin/
    ├── routes.tsx                        CHANGED
    ├── api.ts                            data hooks
    ├── AccountsPage.tsx, CreateAccountDialog.tsx, RolesDialog.tsx, ResetPasswordDialog.tsx, SuspendDialog.tsx
    └── AccountsPage.test.tsx, CreateAccountDialog.test.tsx, RolesDialog.test.tsx   client unit tests
e2e/
├── helpers/sign-in.ts                    NEW: signInLocal(page, email), signInStub(page, email)
└── tests/auth-local.spec.ts, access-control.spec.ts, accounts.spec.ts, auth-microsoft.spec.ts
```

**Structure Decision**: the modules and client folders created empty by feature 001. No new module.

## Design decisions

### D1. Design classes and where they live

All names and operations are those of the table "Lớp thiết kế Sprint 1 và thao tác" in `docs/design/class-diagram.md`.

| Class | File | Notes |
|---|---|---|
| `SignInPage` | `frontend/src/features/auth/SignInPage.tsx` | `signIn()`, `signInLocal(email, password)`, `showMessage(text)` |
| `AuthController` | `backend/src/auth/auth.controller.ts` | `signIn()`, `handleCallback(code, state)`, `login(email, password)`, `changePassword(current, next)`, `signOut()`; added: `me()` |
| `AuthService` | `backend/src/auth/auth.service.ts` | `startSignIn()`, `completeSignIn(code, state)`, `loginLocal(email, password)`, `createSession(user)`, `findSession(sessionId)`, `endSession(sessionId)`, `changeLocalPassword(user, current, next)`, private `verifyState(state)` |
| `MicrosoftOidcClient` | `backend/src/auth/microsoft-oidc.client.ts` | `buildAuthorizationUrl(state, nonce)`, `exchangeCode(code, nonce)`, private `verifyIdToken(idToken, nonce)`; attributes `tenantId`, `clientId`, `clientSecret`, `redirectUri`, `allowedDomain` |
| `Session` | `backend/src/auth/session.ts` | attributes `id`, `csrfToken`, `createdAt`, `expiresAt`, plus `userId`; `isExpired()` |
| `SessionGuard`, `RolesGuard` | `backend/src/auth/` | `canActivate(context)` |
| `ClassPolicy` | `backend/src/policy/class-policy.service.ts` | `canManageRoster(user, classId)`, `isResponsibleLecturer(user, classId)`, `isTeaching(userId, classId)`, `hasActiveEnrollment(userId, classId)`, `canViewMaterial(user, publication)`; added: `classRoleOf(user, classId)`, `isTeachingCourse(user, courseId)` |
| `UsersService` | `backend/src/auth/users.service.ts` | `findByEmail(email)`, `findOrCreateStudent(studentCode, fullName, email)`, `getActiveRoles(userId)`, `createAccount(dto)`, `setStatus(userId, status)`; added: `findByStudentCode`, `listAccounts`, `getAccount`, `resetPassword`, `grantRole`, `revokeRole` |
| `PrismaService` | feature 001 | unchanged |

Deviations from the diagrams, each for a stated reason (point 1 is no longer a deviation):

1. **`UsersService` is in module `auth`.** Decided on 14 Nov 2026 (`Questions_Human.md` E10); the class table of `class-diagram.md`, which had it in `admin`, is corrected to `auth`. The reason: `AuthService` (module `auth`) and `RosterImportService` (module `classes`) hold a reference to it, and Architecture 3.3 allows neither `auth` → `admin` nor `classes` → `admin`. The constitution fixes the dependencies of the architecture. In `auth`, the service is reachable from `admin` and `classes` (both may depend on `auth`), and `auth` becomes the single owner that writes `users`, `user_roles`, `student_profiles` and `lecturer_profiles` (Architecture 3.3 rule 6). The controller for accounts stays in `admin`.
2. **`AccountsController` and `DepartmentsController`** are not drawn in 4a; the diagram notes that the account screens "follow the same pattern controller → service".
3. **`AuthController.login` returns data, not a redirect.** The client calls it with a background request and navigates itself. `signIn()` and `handleCallback()` are real browser redirects.
4. **A refused Microsoft sign-in redirects to `/sign-in?error=refused`** instead of answering 401 (the endpoint table of Sequence 1 is illustrative): the request is a browser navigation, and UC-1 5a and 7a ask for the sign-in page with the neutral message.
5. **Extra parameters.** `findOrCreateStudent`, `createAccount`, `setStatus`, `grantRole`, `revokeRole` and `resetPassword` also take the acting user (for `granted_by`, the audit row) and an optional transaction client, so that the roster import of feature 003 can call `findOrCreateStudent` inside its own transaction. `findOrCreateStudent` returns `{ user, created }` because the import summary counts created accounts.
6. **Added operations** `me()`, `classRoleOf`, `isTeachingCourse`, `findByStudentCode` and the account operations are needed by UC-21, UC-22, UC-5 (precondition "assigned to a class of the course") and UI 2; they follow the existing pattern.

### D2. Session

- `express-session` with the store `connect-pg-simple` on the existing table `session` (`createTableIfMissing: false`), using the pool of `backend/src/prisma/session-pool.ts`.
- Cookie `lms.sid`: `HttpOnly`, `SameSite=Lax`, `Secure` when `NODE_ENV=production`, path `/`. `Lax` and not `Strict`, because the return from Microsoft is a navigation from another site and must carry the cookie that holds the sign-in state. The API runs behind Caddy, so `trust proxy` is set to 1.
- `saveUninitialized: false`, `resave: false`, `rolling: true`, `maxAge` = `SESSION_TTL_HOURS` (default 24). A session therefore ends after 24 hours without a request, and every request renews the 24 hours (decided; figure corrected on 14 Nov 2026).
- Stored in the session: `userId`, `csrfToken` (32 random bytes, hex), `createdAt`, and during a Microsoft sign-in `oidc: { state, nonce }`. Roles, account state and the temporary-password mark are not stored: they are read on every request.
- `AuthService.createSession(user)`: regenerate the session id, then store the fields above. `findSession(sessionId)`: the session the middleware loaded for the cookie, or nothing when there is none, it has no `userId`, or `isExpired()`. `endSession(sessionId)`: destroy the session and clear the cookie.

### D3. Guards (global, in this order)

`SessionGuard.canActivate`:

1. Route marked `@Public()` → allow, except a state-changing request whose body is not JSON (a `Content-Type` other than `application/json`) → 403 `csrf_token_invalid`, so that a form on another site cannot sign a browser in (decided 20 Nov 2026). `POST /api/auth/sign-out` itself checks the CSRF token when the request carries a live session.
2. No session with a `userId` → 401 `unauthenticated`.
3. Load the user and `UsersService.getActiveRoles(userId)`. User missing or `status` ≠ `active` → end the session, 401 `unauthenticated`.
4. Method is not GET, HEAD or OPTIONS and header `X-CSRF-Token` ≠ `session.csrfToken` (constant-time compare) → 403 `csrf_token_invalid`.
5. `must_change_password` is true and the route is not `POST /api/auth/change-password`, `POST /api/auth/sign-out` or `GET /api/auth/me` → 403 `password_change_required`.
6. Attach `request.user: CurrentUser = { id, email, fullName, roles, mustChangePassword, hasLocalPassword, ip }`.

`RolesGuard.canActivate`: reads `@Roles(...)` of the handler or controller; no metadata → allow; otherwise allow when `request.user.roles` contains one of them, else 403 `not_allowed`.

Public routes: `GET /api/health`, `GET /api/auth/microsoft`, `GET /api/auth/callback`, `POST /api/auth/login`, `POST /api/auth/sign-out`, `GET /api/auth/stub`.

### D4. Local login and passwords

- `loginLocal(email, password)`: trim and lower-case the e-mail; `UsersService.findByEmail`; refuse with 401 `invalid_credentials` and the one neutral message when the user is missing, not active, has no `password_hash`, or `verifyPassword` fails; otherwise `createSession(user)`.
- The neutral message, used for every refused sign-in by either method: "Sign-in failed. Check your details or contact your administrator."
- `changeLocalPassword(user, current, next)`: no `password_hash` → 409 `no_local_password`; `verifyPassword(current)` fails → 400 `current_password_incorrect`; `next === current` → 400 `new_password_same`; DTO: `next` has at least 10 characters. Then store the new hash and set `must_change_password` to false in one update.
- `password.ts`: Argon2id with the library defaults. A hash or a password is never logged, returned or written to `audit_logs`.

### D5. Microsoft sign-in

- `startSignIn()`: create `state` and `nonce` (random), store them in the session, return `MicrosoftOidcClient.buildAuthorizationUrl(state, nonce)`. Scopes `openid profile email`.
- `completeSignIn(code, state)`: `verifyState(state)` against the session and remove the stored pair; `exchangeCode(code, nonce)`; `UsersService.findByEmail(claims.email)`; refuse when no user or `status` ≠ `active`; `createSession(user)`.
- `MicrosoftOidcClient` uses `openid-client` with the issuer `https://login.microsoftonline.com/<tenantId>/v2.0`, discovered at the first sign-in, not at start (so local login works without Microsoft). `verifyIdToken` checks signature, issuer, audience, expiry and nonce (done by the library), takes the e-mail from the claim `preferred_username` only, lower-cases it, and, when `UNIVERSITY_EMAIL_DOMAIN` is set, refuses an address that does not end in `@<allowedDomain>`. With a `MICROSOFT_TENANT_ID` the issuer must be that directory; without one the `common` authority accepts any directory (PR #71). (Changed on 19 Nov 2026 after the security review: Entra ID does not verify `email`, so it no longer came first. Changed again on 30 Dec 2026: `email` is not used at all, because any directory can now sign in.)
- `handleCallback`: any failure (state mismatch, error parameter from Microsoft, token rejected, domain, no account, suspended) → 302 `/sign-in?error=refused`; user cancelled (`error=access_denied`) → 302 `/sign-in`; success → 302 `/`.
- Microsoft settings empty → `signIn()` redirects to `/sign-in?error=unavailable`.
- **Stub identity provider** (test plan 2.2): with `OIDC_STUB=true`, `AuthModule` provides `StubOidcClient` in place of `MicrosoftOidcClient`. It overrides `buildAuthorizationUrl` (returns `/api/auth/stub?state=<state>`) and the network step of `exchangeCode` (the code is the e-mail); the domain check of the parent class still runs. `StubOidcController` serves a one-field HTML form "Stub identity provider: sign in as" that navigates to `/api/auth/callback?code=<email>&state=<state>`. The API refuses to start with `OIDC_STUB=true` and `NODE_ENV=production`. API tests use `overrideProvider(MicrosoftOidcClient)` with the same stub class.

### D6. Accounts and roles (`UsersService`, called by `AccountsController`)

- `createAccount(dto, actor)`: one transaction: insert `users` (e-mail trimmed and lower-cased; `password_hash` and `must_change_password = true` when a temporary password is given); one `user_roles` row per role with `granted_by = actor.id`; `student_profiles` and/or `lecturer_profiles`; one `audit_logs` row (`account.create`). Rules checked in the service: at least one role; STUDENT needs `studentCode`; LECTURER needs `staffCode` and an existing `departmentId`; ADMIN needs `temporaryPassword`; a temporary password without the ADMIN role is allowed only when `ALLOW_TEST_ACCOUNTS=true` (else 409 `local_password_not_allowed`). Uniqueness is left to the database.
- `setStatus(userId, status, actor)`: `active` ↔ `suspended`; own account → 409 `cannot_change_own_access`; same state → no change, 200. On suspension, in the same transaction: `DELETE FROM "session" WHERE sess->>'userId' = <id>`. Audit `account.suspend` / `account.reactivate`.
- `resetPassword(userId, temporaryPassword, actor)`: allowed when the account holds ADMIN or `ALLOW_TEST_ACCOUNTS=true`, else 409 `local_password_not_allowed`; sets the hash and `must_change_password = true` and deletes the account's rows of `session` in the same transaction; audit `account.reset_password` without any password data. A user's own password change also ends the user's other sessions and keeps the current one (both added on 19 Nov 2026 after the security review).
- `grantRole(userId, dto, actor)`: insert `user_roles`; create the profile when it does not exist yet (code and, for LECTURER, department required then); when the profile exists the stored code is kept. Duplicate active role → database `uq_user_roles_active`. Audit `role.grant`.
- `revokeRole(userId, roleCode, actor)`: set `revoked_at` (database time) and `revoked_by` on the active row; no active row → 404; own ADMIN role → 409 `cannot_change_own_access`. Profiles are kept. Audit `role.revoke`.
- `getActiveRoles(userId)`: `role_code` of the rows with `revoked_at IS NULL`.
- `findOrCreateStudent(studentCode, fullName, email, actor, tx?)`: by student code; else by e-mail (existing account without a student profile: add the STUDENT role and the profile); else create account, role and profile. Sign-in method Microsoft (no password). An account found whose STUDENT role was revoked and not granted again → 409 `student_role_revoked`: the import does not undo an Admin's revocation (decided 20 Nov 2026). An account found that holds ADMIN and not STUDENT → 409 `admin_account` (decided 29 Dec 2026). Used by feature 003.
- `listAccounts(filter)`: search over `full_name`, `email`, `student_code`, `staff_code` (case-insensitive contains), filters `role` and `status`, paginated, ordered by `full_name`.

### D7. Class checks (`ClassPolicy`)

| Operation | True when |
|---|---|
| `isTeaching(userId, classId)` | a `teaching_assignments` row for that lecturer and class has `valid_to IS NULL` |
| `hasActiveEnrollment(userId, classId)` | an `enrollments` row for that student and class has `status = 'active'` |
| `classRoleOf(user, classId)` | returns `'responsible'` or `'supporting'` when the user holds LECTURER and has a current assignment with that `teaching_role`; else `'student'` when the user holds STUDENT and has an active enrollment; else `null` |
| `isResponsibleLecturer(user, classId)` | `classRoleOf` is `'responsible'` |
| `canManageRoster(user, classId)` | the user holds ADMIN, or holds LECTURER and the current responsible assignment of the class is theirs with `can_manage_roster = true` |
| `isTeachingCourse(user, courseId)` | the user holds LECTURER and has a current assignment in at least one class of that course |
| `canViewMaterial(user, publication)` | `classRoleOf(user, publication.class_id)` is a lecturer role; or it is `'student'` and `publication.status = 'published'` and (`release_at` is null or `release_at <= now`) and (`available_until` is null or `now < available_until`), with `now` from `DbClock` |

`isTeaching` and `hasActiveEnrollment` take a user id and ignore roles: they are also used for the exclusivity check of the roster import. Every access decision goes through an operation that takes the `user` and so respects revoked roles.

Rule for all features: when the caller is not allowed, answer `notAllowed()` (403) whether or not the resource exists; answer 404 only to a caller who would be allowed to see it.

### D8. Client

- `shared/api/session.ts`: `useSession()` = TanStack Query on `GET /api/auth/me`; keeps the CSRF token for `http`. `http` adds `X-CSRF-Token` to every request that is not GET; on 401 it clears the session query and navigates to `/sign-in`; on 403 `password_change_required` to `/change-password`.
- Routes: `/sign-in` (public), `/change-password` (signed in), everything else inside `RequireAuth` and `AppLayout`. `RequireRole` wraps the admin routes and shows `NotAllowedPage` otherwise.
- `role-view.ts`: the role view in use, default ADMIN → LECTURER → STUDENT, stored in `localStorage`, reset when the user no longer holds it. `/` redirects to `/admin/users` (Admin view) or `/classes` (Lecturer or Student view; the page comes with feature 003, until then a placeholder text).
- `AppLayout` (UI 2 frame): left menu of the role view, "View as" only with two or more roles, user name and "Sign out" at the top right. A user with no role sees "Your account has no role. Contact your administrator."
- `AccountsPage` (UI 6): table, search, filters, "Create account", row actions "Roles", "Reset password", "Suspend"/"Reactivate" with a confirmation dialog that states the consequence.

### D9. Audit rows

Written with `tx.audit_logs.create` in the same transaction as the change: `actor_id`, `action`, `entity_type = 'user'`, `entity_id`, `old_data`, `new_data` (state or role only), `ip_address`. Feature 012 adds the screen that reads them.

## Database rules and API errors

Raised by the database and mapped by `backend/src/prisma/db-error.ts` (feature 001) to 409 with `error.code` = rule id; this feature adds their messages to `rule-messages.ts`:

| Rule id | Endpoint | Message |
|---|---|---|
| `uq_users_email` | POST /api/users | "This e-mail is already used by an account." |
| `uq_student_profiles_code` | POST /api/users, POST /api/users/:id/roles | "This student code is already used." |
| `uq_lecturer_profiles_code` | POST /api/users, POST /api/users/:id/roles | "This staff code is already used." |
| `uq_user_roles_active` | POST /api/users/:id/roles | "The account already holds this role." |
| `user_roles_revoked_once` | DELETE /api/users/:id/roles/:role | "This role was already revoked." (reachable only by two simultaneous revocations) |

Must never surface (a defect if they do): `ck_users_email`, `ck_users_must_change_password`, `user_roles_immutable`, `user_roles_no_delete`, `ck_user_roles_period`, `ck_user_roles_revoker`.

Errors raised by the application:

| Status | Code | When |
|---|---|---|
| 401 | `unauthenticated` | no session, or the account is not active |
| 401 | `invalid_credentials` | refused local login (one message for all causes) |
| 403 | `not_allowed` | role or class check failed |
| 403 | `csrf_token_invalid` | state-changing request without the session's token |
| 403 | `password_change_required` | temporary password not yet changed |
| 400 | `validation_failed` | DTO rule (for example new password shorter than 10 characters) |
| 400 | `current_password_incorrect`, `new_password_same` | change password |
| 409 | `no_local_password` | change password on an account without one |
| 409 | `local_password_not_allowed` | temporary password for a non-Admin account while test accounts are off |
| 409 | `cannot_change_own_access` | suspend self, revoke own Admin role |
| 409 | `last_active_admin` | suspend the last active Admin, or revoke the Admin role of the last one (decided 19 Nov 2026) |
| 429 | `too_many_attempts` | local login after 5 refused attempts for the same e-mail within 15 minutes (decided 19 Nov 2026) |

## Test approach

| Level | What | Where |
|---|---|---|
| Unit (real database) | `ClassPolicy`: every operation, granted and refused, per role, with seed rows and factory rows; `UsersService`; `AuthService.loginLocal`, `changeLocalPassword`, `completeSignIn` with the stub client; `password.ts`; `Session.isExpired` | `backend/src/**/*.spec.ts` |
| API | every endpoint: allowed case, refused case per role, no session, missing CSRF token, forced-change gate; identical refusal message for the five causes; suspension ends sessions; role change on next request | `backend/test/auth`, `test/admin`, `test/policy` |
| Client unit | `SignInPage` and `ChangePasswordPage` (checks in the browser, server message, `error` parameter); `http` (CSRF header, redirects on 401 and on the forced change); `role-view`, `RequireRole`, `AppLayout` (menu per role view, "View as"); `CreateAccountDialog`, `RolesDialog`, `AccountsPage` (fields and actions per role and state) | `frontend/src/**/*.test.ts(x)`, next to the code |
| System | T-7.2-1 to T-7.2-7, T-7.1-1 to T-7.1-5 (stub), T-7.3-1, T-7.3-4, T-7.4-1 to T-7.4-4 | `e2e/tests/*.spec.ts` |
| Manual | one sign-in with a real university account when the application is registered (test plan 2.6); inspection of `users.password_hash` and `audit_logs` (SC-006); cookie flags in the browser tools | quickstart.md |

T-7.3-2, T-7.3-3 and T-7.3-5 need the class page: here they are covered at the level of `ClassPolicy`; feature 003 covers them through its endpoints and screens.

Client unit tests (Vitest and React Testing Library, set up by feature 001; decided 14 Nov 2026) are written before the client code of each story (tasks T071 to T074) and cover client logic only; what a screen does from sign-in to result stays with the Playwright journeys.

## Complexity Tracking

No violation of the constitution; nothing to justify.

## Open questions

1. **FR-022 (temporary password typed or generated).** Implemented as typed (`temporaryPassword` field). If the decision is "generated", the field is removed from the two DTOs and the response of create and reset returns the generated password once.
2. **FR-023 (test accounts).** Implemented as the setting `ALLOW_TEST_ACCOUNTS`.
3. **Location of `UsersService`** (D1, point 1). Resolved on 14 Nov 2026 (E10): module `auth`; `class-diagram.md` is corrected. No longer open.
4. **Department of a lecturer.** Required by the schema, absent from the SRS. The form asks for it; the SRS should say so in its next version.
5. **Registration with the university tenant.** Until it exists, US-7.1 is accepted against the stub (test plan 2.6). The redirect address to register is `https://<site address>/api/auth/callback`.
6. **Session lifetime.** Resolved (A4): 24 hours without use. The draft assumed 12 hours. No longer open.
7. **Self-protection of the Admin** (FR-028), to be confirmed.

## Decisions of 13 Nov 2026

Open questions 1, 2, 4, 6 and 7 are answered as the plan assumed (`Questions_Human.md` B1, B2, B4, A4, B3). No change to the design. Still open after 13 Nov: 3 (location of `UsersService`, question E10) and 5 (registration with the university tenant). Correction of 14 Nov 2026: the answer to A4 is 24 hours, not the 12 hours this plan had assumed; see the next section.

## Decisions of 14 Nov 2026

From `Questions_Human.md` (A4 and section E):

1. **Session lifetime (A4; open question 6): 24 hours without use.** The chosen option says 24 hours; the 12 hours of the draft and of the note of 13 Nov were a misreading. `SESSION_TTL_HOURS` has the default 24 (D2, data-model.md section 5). The mechanism (rolling expiry in the session store) does not change. Tasks T002, T005, T013 and T015 name the figure and test it.
2. **Location of `UsersService` (E10; open question 3): module `auth`**, as planned (D1). `class-diagram.md` is corrected outside this feature; T069 checks it and adds the operations this feature added to the row.
3. **Client unit tests (E8).** The client code of every story gets unit tests with Vitest and React Testing Library (set up by feature 001; run with `npm test` in `frontend/`). New tasks T071 (story 1), T072 (story 2), T073 (story 3), T074 (story 4), each placed before the client tasks of its story.
4. **Error status of a business rule (E3): 409 with the rule id.** Confirmed; the tables above already follow it. 422 is not used by this feature.

Still open: 5 (registration with the university tenant), which waits for the university, not for a decision of the team.

## Decisions of 19 Nov 2026

From the Tech Lead after the security review of the implementation:

1. **Failed local sign-ins are limited** (replaces "No lockout" in the Constitution Check). After `LOGIN_MAX_FAILURES` (default 5) refused attempts for the same e-mail within `LOGIN_LOCK_MINUTES` (default 15), local sign-in of that e-mail answers 429 `too_many_attempts` for `LOGIN_LOCK_MINUTES`, also with the right password. Unknown e-mails are counted the same way. A successful sign-in clears the count. The counters live in the API process (`LoginThrottle`), which runs as one instance; no new dependency and no schema change.
2. **The last active Admin is kept.** Suspending an active Admin or revoking the ADMIN role answers 409 `last_active_admin` when no other active Admin would remain. Such changes take one transaction-level advisory lock, so two Admins who suspend or demote each other at the same time are handled one after the other and the second is refused.
3. **Sessions end with a password reset or change** (D6), and **Microsoft sign-in reads `preferred_username`** (D5; since PR #71 never `email`, and the directory is checked only when a tenant id is set).

## Decisions of 20 Nov 2026

From the Tech Lead after the tester's review of #12:

1. **An attempt is counted when it begins.** `LoginThrottle.beginAttempt` checks the lock and counts the attempt as a failure before the password is verified; a right password clears the count. Attempts sent at the same moment therefore stop at `LOGIN_MAX_FAILURES`.
2. **A wrong current password counts too.** `POST /api/auth/change-password` uses the same limit as local sign-in of the account's e-mail: after the limit, 429 `too_many_attempts`, and local sign-in of that e-mail is locked as well.
3. **Public state-changing routes take JSON only.** A sign-in posted as a form or as plain text answers 403 `csrf_token_invalid` (D3). A sign-out that carries a live session needs its `X-CSRF-Token`; without a session it still answers 204.
4. **The roster import keeps a revoked Student role revoked** (D6 `findOrCreateStudent`): the row is rejected with `student_role_revoked`. An existing account that never had a student code still gets the role, as spec 003 says, except an Admin account (`admin_account`, decided 29 Dec 2026).
5. **`isTeachingCourse` takes the user** and is true only while the user holds LECTURER (D7), like the other access operations.
