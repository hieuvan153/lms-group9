---

description: "Task list for feature 002 Sign-in and access control"
---

# Tasks: Sign-in and access control

**Input**: Design documents from `/specs/002-sign-in-access-control/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.md, quickstart.md

**Depends on**: 001 (skeleton: `PrismaService.transaction`, `DbClock`, `ApiError`, envelope, `db-error.ts`, seed data, test harness and factories, client `http`). Features 003 and 004 depend on this one.

**Tests**: required (Constitution VI). In every story the tests are written first and must fail before the implementation.

**Organization**: one phase per user story of spec.md, in the order of the sprint backlog: US1 local login (US-7.2), US2 access control (US-7.3), US3 accounts and roles (US-7.4), US4 Microsoft sign-in (US-7.1).

## Format: `- [ ] T000 [P] [US0] Description with file path → verify: how`

- **[P]**: can run in parallel with its neighbours
- Every task is half a day or less for one person
- The title of every new test starts with the id of the criterion it proves (`specs/README.md`, "Traceability"), for example `it('AC-002-US1-01 …', …)`. The ids of a test file are the rows of the table "Acceptance scenarios and their tests" at the end of this file that name the file; a test that proves several criteria carries each id. A test file that is renamed or merged is corrected in that table in the same pull request
- API tests use `backend/test/helpers/app.ts` and, from T012 on, `backend/test/helpers/auth.ts`; they read seed rows and change only rows made with `backend/test/helpers/factories.ts`

## Suggested split

| Person | Tasks |
|---|---|
| Backend developer | T001–T012, T014–T015, T018–T021, T025–T027, T030–T033, T037–T039, T043–T049, T055–T056, T059–T062, T067 |
| Frontend developer | T022–T024, T034–T036, T050–T054, T063–T064, T068, T071–T074 |
| Tester | T013, T016–T017, T028–T029, T040–T042, T057–T058, T065–T066, T069–T070 |

The tester writes the Playwright journeys and the API test files from the contract while the developers build; the backend developer reviews them.

---

## Phase 1: Setup (Shared Infrastructure)

- [x] T001 Add `express-session`, `connect-pg-simple`, `openid-client` and their type packages to `backend/package.json` → verify: `npm ci && npm run build` in `backend/` exits 0
- [x] T002 Add the settings of data-model.md section 5 to `backend/src/config/env.ts` (required: `SESSION_SECRET` with at least 32 characters, `UNIVERSITY_EMAIL_DOMAIN`; `SESSION_TTL_HOURS` with the default 24; start refused when `OIDC_STUB=true` and `NODE_ENV=production`) and extend `backend/src/config/env.spec.ts` → verify: `npm test -- env` passes, including the two refusal cases and the default of 24 hours
- [x] T003 [P] Add the same settings with placeholders and one comment line each to `.env.example`, and pass them to the `api` service in `docker-compose.yml` → verify: `docker compose config` exits 0; no real secret in `git diff`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: session, current user, the global session guard; nothing role-specific yet

**CRITICAL**: no user story work can begin until this phase is complete

- [x] T004 Write `backend/src/prisma/session-pool.ts` (one `pg` pool on `DATABASE_URL`, closed on shutdown, exported from `PrismaModule`) → verify: unit test `backend/src/prisma/session-pool.spec.ts` runs `select 1` through the pool
- [x] T005 Configure the session in `backend/src/app.setup.ts` as in plan.md D2 (cookie `lms.sid`, HttpOnly, SameSite=Lax, Secure in production, rolling, `maxAge` of `SESSION_TTL_HOURS` hours (default 24: the session ends after 24 hours without a request), store on table `session`, `trust proxy` 1) and type the session content in `backend/src/auth/session.ts` (`Session` with `id`, `userId`, `csrfToken`, `createdAt`, `expiresAt`, `isExpired()`) → verify: unit test `backend/src/auth/session.spec.ts` (`isExpired` true one millisecond after `expiresAt`, false before)
- [x] T006 [P] Write `backend/src/auth/current-user.ts` (`RoleType` = `'STUDENT' | 'LECTURER' | 'ADMIN'`; `CurrentUser` = `{ id, email, fullName, roles, mustChangePassword, hasLocalPassword, ip }`) and `backend/src/auth/decorators.ts` (`@Public()`, `@Roles(...roles)`, `@CurrentUser()`) → verify: `npm run typecheck`
- [x] T007 [P] Write `backend/src/auth/password.ts` (`hashPassword`, `verifyPassword`, Argon2id) with `backend/src/auth/password.spec.ts` (a hash starts with `$argon2id$`; verify true for the right password, false for a wrong one and for a malformed hash) → verify: `npm test -- password` passes
- [x] T008 Write the failing unit test `backend/src/auth/users.service.spec.ts` for `findByEmail` (finds `admin@lms.test` when asked for ` Admin@LMS.test `; undefined for an unknown e-mail) and `getActiveRoles` (seed L1 → `['LECTURER']`; a factory user with a revoked STUDENT row → `[]`), then write `backend/src/auth/users.service.ts` with these two operations → verify: the test passes
- [x] T009 Write the failing API test `backend/test/auth/session.api-spec.ts`: `GET /api/auth/me` without a cookie → 401 `unauthenticated`; `GET /api/health` without a cookie → 200; a test-only route without `@Public()` → 401 → verify: fails (no guard yet)
- [x] T010 Write `backend/src/auth/auth.service.ts` with `createSession(user)`, `findSession(sessionId)`, `endSession(sessionId)` (plan.md D2) and `backend/src/auth/session.guard.ts` steps 1 to 3 and 6 of plan.md D3; register `SessionGuard` as a global guard in `backend/src/app.module.ts`; mark `backend/src/health/health.controller.ts` with `@Public()`; add `me()` to `backend/src/auth/auth.controller.ts`; export the guard, decorators, `AuthService` and `UsersService` from `backend/src/auth/auth.module.ts` → verify: T009 passes; the health tests of feature 001 still pass
- [x] T011 [P] Log the user id in `backend/src/common/request-logger.middleware.ts` when `request.user` is set → verify: the unit test of the middleware gets one more case and passes

**Checkpoint**: every route except health needs a session; nobody can sign in yet

---

## Phase 3: User Story 1 - Local password login with forced change (Priority: P1) MVP

**Goal**: US-7.2, UC-1 flows 3a to 3c, UC-20, UC-2

**Independent Test**: quickstart.md part A

### Tests for User Story 1

- [x] T012 [US1] Write `backend/test/helpers/auth.ts`: `loginAs(app, email, password?)` posts to `/api/auth/login`, keeps the cookie in a Supertest agent, reads `csrfToken` from the answer and returns `{ agent, csrfToken, user }` with helpers `post/put/patch/delete` that add `X-CSRF-Token` → verify: used by T013; fails until T018
- [x] T013 [P] [US1] Write `backend/test/auth/local-login.api-spec.ts`: A1 with the seed password → 200, SessionUser with `roles: ['ADMIN']`, cookie `lms.sid` with HttpOnly, SameSite=Lax and an expiry 24 hours ahead; wrong password, unknown e-mail, suspended factory user, factory user without `password_hash` → each 401 `invalid_credentials` with byte-identical bodies and no `Set-Cookie` of a signed-in session; e-mail with capitals and spaces → 200; body without `password` → 400 → verify: fails with 404
- [x] T014 [P] [US1] Write `backend/test/auth/change-password.api-spec.ts` with a factory user who has a temporary password: after login `mustChangePassword` is true; `GET /api/users` → 403 `password_change_required`; `GET /api/auth/me` → 200; new password of 9 characters → 400 `validation_failed`; new = current → 400 `new_password_same`; wrong current → 400 `current_password_incorrect`; valid → 204, then `me` shows `mustChangePassword` false, the old password is refused at login and the new one accepted; a factory user without local password signed in through `createSession` → 409 `no_local_password` → verify: fails with 404
- [x] T015 [P] [US1] Extend `backend/test/auth/session.api-spec.ts`: after `POST /api/auth/sign-out` the old cookie gets 401 on `GET /api/auth/me`; sign-out without a cookie → 204; a signed-in session whose row in table `session` gets a past `expire` directly in the database → 401 `unauthenticated` on the next request (the session ended); a request of a live session moves `expire` to about 24 hours ahead → verify: fails with 404
- [ ] T016 [P] [US1] Write `e2e/helpers/sign-in.ts` (`signInLocal(page, email, password)`) and `e2e/tests/auth-local.spec.ts` for T-7.2-1 to T-7.2-7 and T-7.1-4 as in quickstart.md part A → verify: fails (no sign-in page)
- [x] T017 [P] [US1] Write the unit test `backend/src/auth/auth.service.spec.ts` for `loginLocal` (four refusal causes throw the same `ApiError`) and `changeLocalPassword` (the three refusals; success clears `must_change_password`) → verify: fails

### Backend for User Story 1

- [x] T018 [US1] Add `loginLocal(email, password)` to `backend/src/auth/auth.service.ts` (plan.md D4) and `login()` with `backend/src/auth/dto/login.dto.ts` to `backend/src/auth/auth.controller.ts` (public; returns SessionUser) → verify: T013 passes
- [x] T019 [US1] Add `changeLocalPassword(user, current, next)` to `backend/src/auth/auth.service.ts` and `changePassword()` with `backend/src/auth/dto/change-password.dto.ts` (`newPassword` 10 to 128 characters) to the controller; add step 5 of plan.md D3 (forced-change gate) to `backend/src/auth/session.guard.ts` → verify: T014 and T017 pass
- [x] T020 [US1] Add `signOut()` to `backend/src/auth/auth.controller.ts` (public, 204, `endSession`, clear cookie) → verify: T015 passes
- [x] T021 [US1] Add step 4 of plan.md D3 (CSRF check) to `backend/src/auth/session.guard.ts` with a case in `backend/test/auth/session.api-spec.ts`: a signed-in `POST /api/auth/change-password` without `X-CSRF-Token` → 403 `csrf_token_invalid`; with a wrong token → 403; `POST /api/auth/login` without token → not 403 → verify: the cases pass and T014 still passes (the helper sends the token)

### Frontend for User Story 1

- [ ] T071 [P] [US1] Write the client unit tests of story 1 (Vitest and React Testing Library from feature 001, `renderWithProviders`, `shared/api/http` replaced by `vi.mock` in the page tests). `frontend/src/features/auth/SignInPage.test.tsx`: the form "Admin sign-in" marks the field and sends nothing while the e-mail or the password is empty; a filled form calls `POST /api/auth/login`; a 401 answer shows the server message through `showMessage`; a user who is already signed in is sent to `/`. `frontend/src/features/auth/ChangePasswordPage.test.tsx`: a new password of 9 characters, and a new password equal to the current one, each show a message next to the field and send nothing; a valid pair calls `POST /api/auth/change-password` and goes to `/`; the answer 400 `current_password_incorrect` shows the server message at the form; the page shows the form and "Sign out" and no menu. Extend `frontend/src/shared/api/http.test.ts` (feature 001): a POST carries the header `X-CSRF-Token`, a GET does not; a 401 answer leads to `/sign-in` and a 403 `password_change_required` to `/change-password` (navigation stubbed) → verify: `npm test` in `frontend/` fails because the pages do not exist
- [ ] T022 [P] [US1] Write `frontend/src/shared/api/session.ts` (`useSession()` on `GET /api/auth/me`, `signOut()`, type `CurrentUser`) and change `frontend/src/shared/api/http.ts`: add `X-CSRF-Token` on non-GET requests, on 401 clear the session query and go to `/sign-in`, on 403 `password_change_required` go to `/change-password` → verify: `npm run typecheck`; the `http` cases of T071 pass; manual: an expired cookie leads to the sign-in page
- [ ] T023 [US1] Write `frontend/src/features/auth/SignInPage.tsx` (UI 1 state A: button "Sign in with Microsoft" linking to `/api/auth/microsoft`, form "Admin sign-in" with e-mail and password; operations `signIn()`, `signInLocal(email, password)`, `showMessage(text)`; shows the server message on 401; a signed-in user is sent to `/`) and add `/sign-in` to `frontend/src/features/auth/routes.tsx` → verify: the `SignInPage` cases of T071 pass; quickstart.md part A steps 1 to 3
- [ ] T024 [US1] Write `frontend/src/features/auth/ChangePasswordPage.tsx` (UI 1 state B: current and new password, hint "at least 10 characters, different from the temporary password", both rules checked in the browser before sending, error next to the field, no menu, "Sign out"; also reachable as "Change password" for a user with `hasLocalPassword`), `frontend/src/app/RequireAuth.tsx` (no session → `/sign-in`; `mustChangePassword` → `/change-password`) and a first `frontend/src/app/AppLayout.tsx` (user name, "Change password" when `hasLocalPassword`, "Sign out"); wire them in `frontend/src/app/router.tsx` → verify: the `ChangePasswordPage` cases of T071 pass; quickstart.md part A steps 4 to 10; T016 passes

**Checkpoint**: an Admin can sign in, is forced to change a temporary password, and can sign out

---

## Phase 4: User Story 2 - Access control on every page and request (Priority: P2)

**Goal**: US-7.3: role guard, class checks, role pages of the client

**Independent Test**: quickstart.md part B

### Tests for User Story 2

- [x] T025 [P] [US2] Write `backend/src/policy/class-policy.service.spec.ts` with seed rows and factory rows. `isTeaching`: L1 in class A true, L3 false, a factory lecturer with an ended assignment false. `hasActiveEnrollment`: S1 true, S3 false, factory enrollments `suspended` and `withdrawn` false. `classRoleOf`: L1 `responsible`, L2 `supporting`, S1 `student`, S3 null, A1 null, L2 for class B null, a factory lecturer whose LECTURER role is revoked null. `isResponsibleLecturer`: L1 true, L2 false, A1 false. `canManageRoster`: A1 true, L1 false, a factory responsible lecturer with `can_manage_roster` true, a supporting lecturer false, S1 false. `isTeachingCourse`: L1 for `SE101` true, for `DB101` false. → verify: fails because `ClassPolicy` does not exist
- [x] T026 [P] [US2] Extend `backend/src/policy/class-policy.service.spec.ts` for `canViewMaterial` with `DbClock` overridden to 2026-11-19T10:00:00Z and factory publications in class A: published without window → S1 true, S3 false, A1 false, L2 true, L3 false; `hidden` → S1 false, L2 true; `draft` → S1 false; `release_at` = now → S1 true; `release_at` = now + 1 second → S1 false; `available_until` = now − 1 hour → S1 false; `available_until` = now → S1 false; `available_until` = now + 1 second → S1 true → verify: fails
- [x] T027 [P] [US2] Write `backend/test/policy/role-matrix.api-spec.ts`: a test-only controller with one `@Roles('ADMIN')` route and one route without roles; S1, L1 → 403 `not_allowed` on the first and 200 on the second; A1 → 200 on both; no session → 401 on both; a factory user whose only role is revoked → 403 on the first → verify: fails (no `RolesGuard`)
- [ ] T028 [P] [US2] Write `e2e/tests/access-control.spec.ts`: T-7.3-4 (request `GET /api/users` without a session → 401; opening `/admin/users` without a session shows the sign-in page) and T-7.3-1 (S1 opens `/admin/users` → "Not allowed") → verify: fails
- [x] T029 [P] [US2] Add to `backend/test/auth/session.api-spec.ts`: a signed-in factory user is suspended directly in the database → the next request answers 401 → verify: passes already if T010 is right; if not, fix T010

### Backend for User Story 2

- [x] T030 [US2] Write `backend/src/auth/roles.guard.ts` (plan.md D3) and register it as the second global guard in `backend/src/app.module.ts` → verify: T027 passes
- [x] T031 [US2] Write `backend/src/policy/class-policy.service.ts` with `isTeaching`, `hasActiveEnrollment`, `classRoleOf`, `isResponsibleLecturer`, `canManageRoster`, `isTeachingCourse` exactly as the table in plan.md D7, and export it from `backend/src/policy/policy.module.ts` → verify: T025 passes
- [x] T032 [US2] Add `canViewMaterial(user, publication)` to `backend/src/policy/class-policy.service.ts` using `DbClock` (visible when `release_at <= now` and `now < available_until`) → verify: T026 passes
- [x] T033 [US2] Add a short section "Access rules for feature authors" as a comment block at the top of `backend/src/policy/class-policy.service.ts`: call an operation that takes `user` for every access decision; answer `notAllowed()` whether or not the resource exists; 404 only for callers who may see the resource → verify: review by the Tech Lead

### Frontend for User Story 2

- [ ] T072 [P] [US2] Write the client unit tests of story 2. `frontend/src/app/role-view.test.ts`: the default view is ADMIN, then LECTURER, then STUDENT among the roles held; a choice stored in `localStorage` is used while the role is held and dropped when it is not; no role → no view. `frontend/src/app/RequireRole.test.tsx`: a user who holds the required role sees the child page; any other user sees "Not allowed" and the child is not rendered. `frontend/src/app/AppLayout.test.tsx` (with `useSession` mocked): the Admin view shows the menu entry "Accounts" and not "My classes"; the Lecturer and Student views show "My classes" and not "Accounts"; "View as" is rendered only for a user with two or more roles; a user without a role sees "Your account has no role. Contact your administrator." → verify: `npm test` in `frontend/` fails because `role-view.ts` and `RequireRole.tsx` do not exist
- [ ] T034 [P] [US2] Write `frontend/src/app/role-view.ts` (current role view; default ADMIN, then LECTURER, then STUDENT; stored in `localStorage`; falls back when the role is no longer held) and `frontend/src/app/RequireRole.tsx` with `frontend/src/app/NotAllowedPage.tsx` ("Not allowed") → verify: `npm run typecheck`; the `role-view` and `RequireRole` cases of T072 pass
- [ ] T035 [US2] Complete `frontend/src/app/AppLayout.tsx` as the frame of UI 2: left menu of the role view (Admin: "Accounts"; Lecturer and Student: "My classes"; entries of later sprints are not shown), "View as" only when the user holds two or more roles, the page "Your account has no role. Contact your administrator." when `roles` is empty → verify: the `AppLayout` cases of T072 pass; sign in as A1, L1, S1: each sees only its menu; a factory account with two roles sees "View as"
- [ ] T036 [US2] Change `frontend/src/app/HomePage.tsx` to redirect to `/admin/users` (Admin view) or `/classes` (Lecturer or Student view; placeholder page "My classes" until feature 003) and wrap the admin routes with `RequireRole` in `frontend/src/app/router.tsx` → verify: T028 passes; quickstart.md part B steps 2 and 3

**Checkpoint**: roles and class checks are enforced; features 003 and 004 can call `ClassPolicy`

---

## Phase 5: User Story 3 - Manage accounts and roles (Priority: P3)

**Goal**: US-7.4, UC-21, UC-22

**Independent Test**: quickstart.md part C

### Tests for User Story 3

- [x] T037 [P] [US3] Write `backend/test/admin/accounts.api-spec.ts`, part "create and list": A1 creates a lecturer (201, `signInMethod` `microsoft`, `department` filled); duplicate e-mail → 409 `uq_users_email`; duplicate student code → 409 `uq_student_profiles_code`; duplicate staff code → 409 `uq_lecturer_profiles_code`; STUDENT without `studentCode`, LECTURER without `staffCode` or with an unknown `departmentId`, ADMIN without `temporaryPassword`, empty `roles` → 400; ADMIN with a temporary password → 201, `signInMethod` `local`, `mustChangePassword` true, and login with it shows the forced change; a temporary password for a STUDENT with `ALLOW_TEST_ACCOUNTS` false → 409 `local_password_not_allowed`; list with `search`, `role`, `status`, `page`, `limit` returns the expected rows and `meta`; no response contains `password`; S1 and L1 → 403 on every route; no session → 401 → verify: fails with 404
- [x] T038 [P] [US3] Write `backend/test/admin/accounts.api-spec.ts`, part "state and password": suspend a signed-in factory user → its next request is 401 and both login methods are refused; rows of `session` for that user are gone; reactivate → login works, the old cookie still gets 401; suspend twice → 200; A1 suspends A1 → 409 `cannot_change_own_access`; reset password of a factory Admin → 204 and the next login requires the change; reset for a factory lecturer with test accounts off → 409 `local_password_not_allowed`; unknown id → 404 → verify: fails with 404
- [x] T039 [P] [US3] Write `backend/test/admin/roles.api-spec.ts`: grant STUDENT with a code to a factory lecturer → 201 and the user's next `GET /api/auth/me` lists both roles; grant the same role again → 409 `uq_user_roles_active`; grant LECTURER without `staffCode` to a user without profile → 400; revoke → 204, the user's next `me` no longer lists it, the row has `revoked_at` and `revoked_by` = A1; grant again without a code → 201 and a second row exists; revoke a role not held → 404; A1 revokes the own ADMIN role → 409 `cannot_change_own_access`; `GET /api/users/:id` shows `roleHistory` with both rows → verify: fails with 404
- [x] T040 [P] [US3] Write `backend/test/admin/departments.api-spec.ts`: A1 → 200 with the seed department `SE`; L1 → 403; no session → 401 → verify: fails with 404
- [x] T041 [P] [US3] Write `backend/test/admin/audit.api-spec.ts`: after create, suspend, reactivate, reset password, grant and revoke, `audit_logs` holds one row each with the `action` names of data-model.md, `actor_id` = A1, `entity_id` = the account, and no row contains the strings `password_hash` or the password used → verify: fails
- [ ] T042 [P] [US3] Write `e2e/tests/accounts.spec.ts` for T-7.4-1 to T-7.4-4 as in quickstart.md part C steps 1 to 8 (two browser contexts for the suspended and the revoked lecturer; each case restores the seed state at its end) → verify: fails (no page)
- [x] T043 [P] [US3] Extend `backend/src/auth/users.service.spec.ts` for `findOrCreateStudent` and `findByStudentCode`: existing code → that user, `created` false; unknown code and unknown e-mail → new user with STUDENT role and profile, no password, `created` true; unknown code but e-mail of a factory lecturer → the same user gets the STUDENT role and a profile, `created` false; called inside `prisma.transaction` that is rolled back → nothing stored → verify: fails

### Backend for User Story 3

- [x] T044 [US3] Add `createAccount(dto, actor)` to `backend/src/auth/users.service.ts` (plan.md D6: one transaction, rules of the service, audit row) and write `backend/src/admin/dto/create-account.dto.ts` with the rules of data-model.md section 4 (`email` trimmed and lower-cased, valid, at most 254; `fullName` 1 to 150; `roles` 1 to 3 distinct; `studentCode` and `staffCode` 1 to 20 letters and digits; `departmentId` UUID; `temporaryPassword` 10 to 128) → verify: the create cases of T037 pass once T046 exists
- [x] T045 [US3] Add `listAccounts(filter)` and `getAccount(id)` to `backend/src/auth/users.service.ts` and write `backend/src/admin/dto/list-accounts.dto.ts` (extends `PageQueryDto`; `search`, `role`, `status`) → verify: the list cases of T037 pass once T046 exists
- [x] T046 [US3] Write `backend/src/admin/accounts.controller.ts` (`@Roles('ADMIN')`; `GET /api/users`, `POST /api/users`, `GET /api/users/:id`) mapping rows to the Account object of contracts/api.md, and register it in `backend/src/admin/admin.module.ts` → verify: T037 passes
- [x] T047 [US3] Add `setStatus(userId, status, actor)` and `resetPassword(userId, temporaryPassword, actor)` to `backend/src/auth/users.service.ts` (delete the session rows on suspension in the same transaction) and the routes `POST /api/users/:id/suspend`, `/reactivate`, `/reset-password` with `backend/src/admin/dto/reset-password.dto.ts` → verify: T038 passes
- [x] T048 [US3] Add `grantRole(userId, dto, actor)` and `revokeRole(userId, roleCode, actor)` to `backend/src/auth/users.service.ts` (revocation time from `DbClock`) and the routes `POST /api/users/:id/roles`, `DELETE /api/users/:id/roles/:role` with `backend/src/admin/dto/grant-role.dto.ts` → verify: T039 and T041 pass
- [x] T049 [P] [US3] Write `backend/src/admin/departments.controller.ts` (`GET /api/departments`, `@Roles('ADMIN')`) and add the five messages of plan.md "Database rules and API errors" to `backend/src/prisma/rule-messages.ts`; add `findByStudentCode` and `findOrCreateStudent` to `backend/src/auth/users.service.ts` → verify: T040 and T043 pass; the 409 answers of T037 carry the English messages

### Frontend for User Story 3

- [ ] T073 [P] [US3] Write the client unit tests of story 3 (`shared/api/http` replaced by `vi.mock`). `frontend/src/features/admin/CreateAccountDialog.test.tsx`: the student code field is shown only while Student is ticked, staff code and department only with Lecturer, the temporary password only with Admin; "Create" marks the field and sends nothing while a shown field is empty, the e-mail is not valid, no role is ticked or the temporary password has fewer than 10 characters; a valid form calls `POST /api/users` with the fields of the ticked roles only; the message of a 409 answer (`uq_users_email`) is shown in the form and the dialog stays open. `frontend/src/features/admin/RolesDialog.test.tsx`: ticking a role whose code is missing on the account (`studentCode` or `staffCode` null) shows the code fields, ticking a role whose code exists does not; "Save" grants each newly ticked role and revokes each unticked one. `frontend/src/features/admin/AccountsPage.test.tsx`: an active account offers "Suspend", a suspended one "Reactivate"; `signInMethod` is shown as "Microsoft" or "Local" → verify: `npm test` in `frontend/` fails because the files do not exist
- [ ] T050 [P] [US3] Write `frontend/src/features/admin/api.ts`: hooks `useAccounts(filter)`, `useAccount(id)`, `useCreateAccount()`, `useSuspend()`, `useReactivate()`, `useResetPassword()`, `useGrantRole()`, `useRevokeRole()`, `useDepartments()`; each mutation invalidates the account list → verify: `npm run typecheck`
- [ ] T051 [US3] Write `frontend/src/features/admin/AccountsPage.tsx` (UI 6 notes 1 to 4: search field, filters role and state, table with name, e-mail, roles, code, sign-in method, state; row actions "Roles", "Reset password", "Suspend" or "Reactivate"; pagination) and add `/admin/users` to `frontend/src/features/admin/routes.tsx` → verify: the `AccountsPage` cases of T073 pass; as A1 the eight seed accounts are listed; search "GV002" shows Lecturer Two
- [ ] T052 [US3] Write `frontend/src/features/admin/CreateAccountDialog.tsx` (UI 6 note 5: e-mail, full name, role check boxes; student code shown with Student; staff code and department shown with Lecturer; temporary password, masked, shown with Admin; client-side required checks; the server message shown in the form; "Cancel" left of "Create") → verify: the `CreateAccountDialog` cases of T073 pass; quickstart.md part C steps 1 to 3
- [ ] T053 [US3] Write `frontend/src/features/admin/RolesDialog.tsx` (UI 6 note 6: tick to grant, untick to revoke, code fields only when the profile is missing, the text "takes effect on the user's next request") and `frontend/src/features/admin/ResetPasswordDialog.tsx` (UI 6 note 7: new temporary password, masked; hidden for accounts that may not have a local password) → verify: the `RolesDialog` cases of T073 pass; quickstart.md part C steps 7, 8 and 10
- [ ] T054 [US3] Write `frontend/src/features/admin/SuspendDialog.tsx` (UI 6 note 8: states "cannot sign in, open sessions end, can be reactivated later", "Cancel" and "Suspend") and show the server message for 409 `cannot_change_own_access` → verify: quickstart.md part C steps 4 to 6 and 11; T042 passes

**Checkpoint**: the Admin can admit, suspend and re-role people

---

## Phase 6: User Story 4 - Sign in with the university Microsoft account (Priority: P4)

**Goal**: US-7.1, UC-1 basic flow

**Independent Test**: quickstart.md part D (stub) and part E (real account, when registered)

### Tests for User Story 4

- [x] T055 [P] [US4] Write `backend/test/auth/microsoft.api-spec.ts` with `MicrosoftOidcClient` overridden by `StubOidcClient`: `GET /api/auth/microsoft` → 302 with a `state` parameter and a session cookie; callback with that state and code `s1@lms.test` → 302 `/` and `GET /api/auth/me` returns S1; code `nobody@lms.test`, a suspended factory user, `guest@other.test`, a wrong `state`, a callback without a prior start, `error=server_error` → each 302 `/sign-in?error=refused` and `me` → 401; `error=access_denied` → 302 `/sign-in`; code `S1@LMS.TEST` → signed in as S1; the state cannot be used twice → verify: fails with 404
- [x] T056 [P] [US4] Write `backend/src/auth/microsoft-oidc.client.spec.ts`: `buildAuthorizationUrl(state, nonce)` contains `client_id`, `redirect_uri`, `state`, `nonce`, `scope=openid profile email` and `response_type=code` (discovery answered by a local fixture); the claim mapping takes `email`, falls back to `preferred_username`, lower-cases, and refuses an e-mail outside `allowedDomain`; with empty Microsoft settings `AuthService.startSignIn()` reports "unavailable" → verify: fails
- [ ] T057 [P] [US4] Write `e2e/tests/auth-microsoft.spec.ts` with `signInStub(page, email)` in `e2e/helpers/sign-in.ts`: T-7.1-1, T-7.1-2, T-7.1-3 (suspend and reactivate S1 as A1 in a second context), T-7.1-5, and the comparison that the three refusal messages and the local-login refusal message are the same text → verify: fails
- [ ] T058 [P] [US4] Add to `e2e/tests/auth-microsoft.spec.ts` the "View as" case: A1 grants L1 the Student role, L1 signs in, the lecturer view opens, "View as" switches to the student menu; then the role is revoked again → verify: fails

### Backend for User Story 4

- [x] T059 [US4] Write `backend/src/auth/microsoft-oidc.client.ts` (plan.md D5: attributes from the settings, lazy discovery of `https://login.microsoftonline.com/<tenantId>/v2.0`, `buildAuthorizationUrl`, `exchangeCode`, private `verifyIdToken` with the claim mapping and the domain check) → verify: T056 passes
- [x] T060 [US4] Add `startSignIn()`, `completeSignIn(code, state)` and private `verifyState(state)` to `backend/src/auth/auth.service.ts` and `signIn()`, `handleCallback(code, state)` to `backend/src/auth/auth.controller.ts` (public; redirects of plan.md D5; the stored state is removed after one use) → verify: the unit cases for `completeSignIn` in `backend/src/auth/auth.service.spec.ts` pass with a stub client
- [x] T061 [US4] Write `backend/src/auth/stub-oidc.client.ts` and `backend/src/auth/stub-oidc.controller.ts` and provide them in `backend/src/auth/auth.module.ts` only when `OIDC_STUB=true` → verify: T055 passes; with `OIDC_STUB=false` `GET /api/auth/stub` answers 404
- [x] T062 [US4] Add a case to `backend/test/auth/local-login.api-spec.ts`: with all `MICROSOFT_*` settings empty and no stub, the application starts, `GET /api/auth/microsoft` → 302 `/sign-in?error=unavailable`, and local login works (NFR12) → verify: passes

### Frontend for User Story 4

- [ ] T074 [P] [US4] Extend the client unit tests for story 4. `frontend/src/features/auth/SignInPage.test.tsx`: opened with `?error=refused` the page shows the neutral message, the same constant as after a refused local sign-in; with `?error=unavailable` it shows "Microsoft sign-in is not available."; without the parameter, or with another value, it shows no message; "Sign in with Microsoft" links to `/api/auth/microsoft`. `frontend/src/app/AppLayout.test.tsx`: a user who holds LECTURER and STUDENT starts in the Lecturer view; choosing Student in "View as" changes the menu and stores the choice → verify: the `error` cases fail until T063; the "View as" case passes or shows what T064 has to fix
- [ ] T063 [US4] Show the messages of the query parameter `error` on `frontend/src/features/auth/SignInPage.tsx`: `refused` → the neutral message (the same constant as for a refused local login), `unavailable` → "Microsoft sign-in is not available." → verify: the `error` cases of T074 pass; quickstart.md part D steps 1 to 5 and 9
- [ ] T064 [US4] Check the role view after sign-in in `frontend/src/app/role-view.ts` and `frontend/src/app/AppLayout.tsx` for a user with several roles (one view opens, "View as" switches menu and home) → verify: the "View as" case of T074 passes; T057 and T058 pass; quickstart.md part D step 7

**Checkpoint**: all four stories work

---

## Phase 7: Polish & Cross-Cutting Concerns

- [x] T065 [P] Run the role matrix once over all endpoints of contracts/api.md and add missing refused cases to `backend/test/admin/*.api-spec.ts` and `backend/test/auth/*.api-spec.ts` (for each endpoint: no session, wrong role, missing CSRF token on state-changing ones) → verify: a table in the pull request lists every endpoint with its three refused cases and the test name
- [ ] T066 [P] Compare the refusal message of the five causes (unknown e-mail, wrong password, no local password, suspended, outside the domain) in one test in `backend/test/auth/microsoft.api-spec.ts` and `e2e/tests/auth-microsoft.spec.ts` (SC-005) → verify: both pass
- [x] T067 [P] Check coverage of `src/auth/*.service.ts` and `src/policy/**` → verify: `npm test` reports 80% or more statements for these files; add unit cases where it does not
- [ ] T068 [P] Check the three screens in Chrome, Edge and Firefox at laptop width (NFR8) → verify: no overlapping or cut-off control; record in the Trello card
- [x] T069 Check `docs/design/class-diagram.md` against plan.md D1: the row of `UsersService` names module `auth` (corrected on 14 Nov 2026, decision E10); add the operations this feature added (`findByStudentCode`, `listAccounts`, `getAccount`, `resetPassword`, `grantRole`, `revokeRole`) to that row through a pull request reviewed by the Tech Lead → verify: the row matches plan.md D1 and the pull request is approved
- [ ] T070 Run quickstart.md parts A to D and F on the test machine and record the results; run part E when the university registration exists → verify: every expected result is met, or a bug card exists

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 → US1 → US2 → US3 → US4 → Polish.
- US1 needs Phase 2. T018–T021 need T012–T017 written. T023, T024 need T022. T071 is written before T022–T024.
- US2 needs US1 only for signing in during tests (`loginAs`). T031, T032 need T025, T026. T072 is written before T034–T036.
- US3 needs US2 (`RolesGuard`). T046 needs T044, T045; T047, T048 need T046. T073 is written before T051–T054.
- US4 needs Phase 2 and `UsersService.findByEmail`; it does not need US3. T074 is written before T063, T064. If the stub is wanted early for demos, US4 can be done before US3.
- Features 003 and 004 can start when US2 and T049 (`findOrCreateStudent`) are merged.

### Parallel opportunities

- T006, T007 during Phase 2.
- T013–T017 together; T071, then T022, while the backend developer does T018–T021.
- T025–T029 together; T072, then T034, while the backend developer does T030–T033.
- T037–T043 together; T073 and T050 while the backend developer does T044–T049.
- T055–T058 together; T074 while the backend developer does T059–T062.

## Implementation Strategy

1. Phases 1 and 2 and US1: a signed-in Admin (rank 1 of the sprint). Merge and demo.
2. US2: guards and class checks; unblocks features 003 and 004. Merge.
3. US3: account management. Merge.
4. US4: Microsoft sign-in against the stub; the real tenant when it is registered.

## Acceptance scenarios and their tests

Since 22 Nov 2026 the backend tests of this feature carry the id of their criterion at the start of the title, for example `it('AC-002-US1-12 locks local sign-in for an e-mail after 5 failures, …')`; a test that proves several criteria carries each id. The quoted text below is the title after the ids; the words in round brackets say which part of the test proves the criterion. The client and Playwright tests named here get their ids when they are written or next changed.

| Acceptance criterion | Scenario | Test (test plan case) |
|---|---|---|
| AC-002-US1-01 | correct password | `local-login.api-spec.ts` "signs in A1 with the seed password"; `auth-local.spec.ts` (T-7.2-7) |
| AC-002-US1-02 | wrong password | `local-login.api-spec.ts` "refuses the four causes with byte-identical bodies" (wrong password); `SignInPage.test.tsx` "401 message"; `auth-local.spec.ts` (T-7.2-3) |
| AC-002-US1-03 | suspended, same message | `local-login.api-spec.ts` "refuses the four causes with byte-identical bodies" (suspended account); `e2e/tests/accounts.spec.ts` (T-7.2-4) |
| AC-002-US1-04 | no local password | `local-login.api-spec.ts` "refuses the four causes with byte-identical bodies" (no local password) |
| AC-002-US1-05 | forced change, other pages closed | `change-password.api-spec.ts` "keeps every other page closed until the temporary password is changed" (`password_change_required`); `auth-local.spec.ts` (T-7.2-1) |
| AC-002-US1-06 | nine characters | `change-password.api-spec.ts` "keeps every other page closed until the temporary password is changed" (9 characters); `ChangePasswordPage.test.tsx` "9 characters"; `auth-local.spec.ts` (T-7.2-2) |
| AC-002-US1-07 | same as temporary | `change-password.api-spec.ts` "keeps every other page closed until the temporary password is changed" (`new_password_same`); `ChangePasswordPage.test.tsx` "same as current"; `auth-local.spec.ts` (T-7.2-5) |
| AC-002-US1-08 | valid change | `change-password.api-spec.ts` "keeps every other page closed until the temporary password is changed" (valid change, old password refused); `auth-local.spec.ts` (T-7.2-6) |
| AC-002-US1-09 | voluntary change, wrong current | `auth.service.spec.ts` "changeLocalPassword" (wrong current refused; new hash stored); `change-password.api-spec.ts` "keeps every other page closed until the temporary password is changed" (`current_password_incorrect`) |
| AC-002-US1-10 | sign-out | `session.api-spec.ts` "ends the session on sign-out; sign-out without a session also answers 204"; `auth-local.spec.ts` (T-7.1-4) |
| AC-002-US1-11 | sign-out without session | `session.api-spec.ts` "ends the session on sign-out; sign-out without a session also answers 204" |
| AC-002-US1-12 | 5 failed sign-ins lock the e-mail | `local-login.api-spec.ts` "locks local sign-in for an e-mail after 5 failures", "starts the count again after a successful sign-in"; `login-throttle.spec.ts` "locks an e-mail for 15 minutes after 5 failures", "forgets failures older than the lock time and after a success" |
| AC-002-US1-13 | password change ends the other sessions | `change-password.api-spec.ts` "keeps every other page closed until the temporary password is changed" (the session of the other device ends) |
| AC-002-US2-01 | no session | `session.api-spec.ts` "answers 401 without a session, except on public routes"; `role-matrix.api-spec.ts` "401 without a session"; `access-control.spec.ts` (T-7.3-4) |
| AC-002-US2-02 | student on Admin page | `role-matrix.api-spec.ts` "lets only Admins through @Roles("ADMIN")", "403 for a student and a lecturer"; `RequireRole.test.tsx`; `access-control.spec.ts` (T-7.3-1) |
| AC-002-US2-03 | enrolled student | `class-policy.service.spec.ts` "classRoleOf" (S1 is `student`) (T-7.3-5; through the class page in feature 003) |
| AC-002-US2-04 | not enrolled, same as missing class | `class-policy.service.spec.ts` "classRoleOf" (S3 is null); endpoint level in feature 003 (T-7.3-2) |
| AC-002-US2-05 | lecturer without assignment | `class-policy.service.spec.ts` "classRoleOf" (L2 in class B is null); endpoint level in feature 003 (T-7.3-3) |
| AC-002-US2-06 | suspended or withdrawn enrollment | `class-policy.service.spec.ts` "hasActiveEnrollment: only an active enrollment" (suspended, withdrawn) |
| AC-002-US2-07 | ended assignment | `class-policy.service.spec.ts` "isTeaching: a current assignment only" (ended assignment) |
| AC-002-US2-08 | responsible, delegation | `class-policy.service.spec.ts` "isResponsibleLecturer and canManageRoster" |
| AC-002-US2-09 | Admin and class content | `class-policy.service.spec.ts` "classRoleOf" (A1 is null); `canViewMaterial` "published without a window" (A1 false) |
| AC-002-US2-10 | material visibility | `class-policy.service.spec.ts` `canViewMaterial` "published without a window", "hidden and draft entries: lecturers only", "release time inclusive, end time exclusive" (T026) |
| AC-002-US2-11 | forged request | `session.api-spec.ts` "refuses a state-changing request without the token or with a wrong one", "keeps the session when a sign-out carries its cookie without the right CSRF token" (T021); `role-matrix.api-spec.ts` "403 csrf_token_invalid without the token"; `http.test.ts` "CSRF header" (the client sends the proof) |
| AC-002-US3-01 | create lecturer | `accounts.api-spec.ts` "creates a lecturer who signs in with Microsoft"; `accounts.spec.ts` (T-7.4-4) |
| AC-002-US3-02 | duplicate e-mail or code | `accounts.api-spec.ts` "leaves duplicates to the database rules"; `accounts.spec.ts` (T-7.4-1) |
| AC-002-US3-03 | role without code | `accounts.api-spec.ts` "answers 400 for a missing code, an unknown department, a missing Admin password or no role"; `CreateAccountDialog.test.tsx` "fields per role" |
| AC-002-US3-04 | Admin with temporary password | `accounts.api-spec.ts` "creates an Admin with a temporary password that must be changed at first sign-in" |
| AC-002-US3-05 | suspend, reactivate | `accounts.api-spec.ts` "suspension ends the sessions and refuses sign-in; reactivation allows it again"; `accounts.spec.ts` (T-7.4-2) |
| AC-002-US3-06 | reset password | `accounts.api-spec.ts` "resets the password of an Admin"; `users.service.spec.ts` "resets the password of an Admin only" |
| AC-002-US3-07 | revoke and re-grant | `roles.api-spec.ts` "grants, refuses a second active grant, revokes and grants again with a new row"; `accounts.spec.ts` (T-7.4-3) |
| AC-002-US3-08 | grant with code | `roles.api-spec.ts` "grants, refuses a second active grant, revokes and grants again with a new row" (Student role with a code, effective on the next request) |
| AC-002-US3-09 | search and filter | `accounts.api-spec.ts` "lists with search, role, status and pagination, ordered by name" |
| AC-002-US3-10 | own account | `accounts.api-spec.ts` "refuses to suspend the own account"; `roles.api-spec.ts` "answers 404 for a role not held and 409 for the own Admin role" |
| AC-002-US3-11 | not an Admin | `role-matrix.api-spec.ts` "403 for a student and a lecturer"; `departments.api-spec.ts` "is refused to a lecturer and without a session" |
| AC-002-US3-12 | last active Admin | `users.service.spec.ts` "the last active Admin" (three cases, two of them simultaneous) |
| AC-002-US3-13 | reset ends the sessions | `accounts.api-spec.ts` "resets the password of an Admin"; `users.service.spec.ts` "resets the password of an Admin only" |
| US3 | FR-029 audit entries | `audit.api-spec.ts` |
| AC-002-US4-01 | active account | `microsoft.api-spec.ts` "signs in an active account and the session belongs to it"; `auth-microsoft.spec.ts` (T-7.1-1) |
| AC-002-US4-02 | no account | `microsoft.api-spec.ts` "refuses no account, a suspended account, another domain and provider errors" (no account); `auth-microsoft.spec.ts` (T-7.1-2) |
| AC-002-US4-03 | suspended | `microsoft.api-spec.ts` "refuses no account, a suspended account, another domain and provider errors" (suspended); `auth-microsoft.spec.ts` (T-7.1-3) |
| AC-002-US4-04 | other domain | `microsoft.api-spec.ts` "refuses no account, a suspended account, another domain and provider errors" (other domain); `microsoft-oidc.client.spec.ts` "refuses an address outside the domain or a token without an address"; `auth-microsoft.spec.ts` (T-7.1-5) |
| AC-002-US4-05 | cancelled | `microsoft.api-spec.ts` "goes back to the sign-in page without a message when the user cancels" |
| AC-002-US4-06 | case-insensitive | `microsoft.api-spec.ts` "matches the e-mail whatever its case" |
| AC-002-US4-07 | several roles | `role-view.test.ts`; `AppLayout.test.tsx` "View as"; `auth-microsoft.spec.ts` "View as" (T058) |
| AC-002-US4-08 | sign-out | `session.api-spec.ts` "ends the session on sign-out; sign-out without a session also answers 204"; `auth-local.spec.ts` (T-7.1-4) |
| AC-002-US4-09 | Microsoft unavailable | `local-login.api-spec.ts` "starts without Microsoft settings: Microsoft is unavailable and local login works" (T062); `auth.service.spec.ts` "reports Microsoft sign-in as unavailable"; `SignInPage.test.tsx` "error=unavailable" |
| AC-002-US4-10 | foreign answer | `microsoft.api-spec.ts` "refuses a foreign answer: wrong state, no prior start, a state used twice" |
| – | Edge case: session unused for 24 hours | `session.api-spec.ts` "expired session", "expiry renewed" (T015); `env.spec.ts` "default 24" (T002) |

## Changes after the decisions of 14 Nov 2026

- **Session length (A4): 24 hours without use**, not 12. T002 (default of `SESSION_TTL_HOURS`), T005 (`maxAge`), T013 (expiry of the cookie) and T015 (an expired session is refused; a request renews the expiry) name and test the figure.
- **Client unit tests (E8).** Four new tasks, numbered on from T070 and placed first under "Frontend for User Story" of their story: T071 (story 1: sign-in form, change-password form, request helper), T072 (story 2: role view, `RequireRole`, menu per role), T073 (story 3: account dialogs), T074 (story 4: `error` messages of the sign-in page, "View as"). They run with `npm test` in `frontend/` (feature 001, T061). The client tasks T022–T024, T034, T035, T051–T053, T063 and T064 name them in their verification.
- **`UsersService` in module `auth` (E10): confirmed.** `class-diagram.md` is already corrected, so T069 is now a check plus the added operations. Its second half (bringing FR-022 and FR-023 to the backlog refinement) is dropped: both were decided on 13 Nov 2026.
- **409 for a refusal by a business rule (E3): confirmed**, no task changes.
