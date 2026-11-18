# Quickstart: check sign-in and access control by hand

For a developer or the tester. Contract: [contracts/api.md](contracts/api.md). Accounts and passwords: the seed of feature 001 (`SEED_PASSWORD` for all accounts, `SEED_TEMP_PASSWORD` for A2).

## Prerequisites

1. `.env` contains, besides the settings of feature 001: `SESSION_SECRET` (32 or more random characters), `UNIVERSITY_EMAIL_DOMAIN=lms.test`, `OIDC_STUB=true`, `ALLOW_TEST_ACCOUNTS=true`.
2. `docker compose up -d --build`
3. Reset and reload the seed (quickstart of feature 001, part B step 7).
4. Open `https://localhost`. Use a second browser (or a private window) where a step says "second browser".

Reload the seed again before part D.

## A. Local login and forced password change (US-7.2)

| # | Step | Expected result |
|---|---|---|
| 1 | Open `https://localhost` | The sign-in page: "Sign in with Microsoft" as the main button, below it the form "Admin sign-in" with e-mail and password; no link to register |
| 2 | Sign in as `admin@lms.test` with `SEED_PASSWORD` | The Admin home (account list) opens; name "Admin One" and "Sign out" at the top right (T-7.2-7) |
| 3 | Sign out; sign in as `admin@lms.test` with `wrong-password-1` | Message "Sign-in failed. Check your details or contact your administrator."; still on the sign-in page (T-7.2-3) |
| 4 | Sign in as `admin2@lms.test` with `SEED_TEMP_PASSWORD` | The change-password page opens: no menu, only the form and "Sign out"; the hint "at least 10 characters, different from the temporary password" is under the field |
| 5 | Type `https://localhost/admin/users` in the address bar | The change-password page is shown again (T-7.2-1) |
| 6 | New password `Exam#2026` (9 characters) | Refused next to the field; still on the page (T-7.2-2) |
| 7 | New password = `SEED_TEMP_PASSWORD` | Refused; still on the page (T-7.2-5) |
| 8 | Current = `SEED_TEMP_PASSWORD`, new = `Exam#2026a` | Confirmed; the Admin home opens (T-7.2-6) |
| 9 | Sign out; sign in as `admin2@lms.test` with `SEED_TEMP_PASSWORD` | Refused with the neutral message |
| 10 | Sign in as `admin2@lms.test` with `Exam#2026a`; copy the address of the account list; sign out; open the copied address | The sign-in page (T-7.1-4) |

## B. Access control (US-7.3)

| # | Step | Expected result |
|---|---|---|
| 1 | Without signing in: `curl -k -i https://localhost/api/users` | 401, `"code":"unauthenticated"` (T-7.3-4) |
| 2 | Sign in as `s1@lms.test` with `SEED_PASSWORD` | The student home opens; the menu has no administration entry |
| 3 | As S1, type `https://localhost/admin/users` | "Not allowed" (T-7.3-1). In the browser's network tab the request `GET /api/users` has status 403 |
| 4 | In the browser tools, look at the cookie `lms.sid` | HttpOnly is set; Secure is set; SameSite is Lax; the expiry is about 24 hours after the last request and moves forward with each request. `document.cookie` in the console does not show it |
| 5 | In the console: `fetch('/api/auth/change-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).then(r => r.status)` | 403 (no CSRF header) |
| 6 | In `backend/`: `npm test -- class-policy` | All cases pass: per operation one granted and one refused case for student, lecturer and Admin (covers T-7.3-2, T-7.3-3, T-7.3-5 until the class page of feature 003 exists) |

## C. Accounts and roles (US-7.4)

Sign in as `admin@lms.test`.

| # | Step | Expected result |
|---|---|---|
| 1 | "Create account": e-mail `l4@lms.test`, name "Lecturer Four", role Lecturer, staff code `GV004`, department "Software Engineering Department" | The account is listed: Lecturer, GV004, sign-in "Microsoft", state Active (T-7.4-4) |
| 2 | "Create account": e-mail `s1@lms.test`, name "Student Copy", role Student, code `20260099` | Refused in the form: "This e-mail is already used by an account."; no new row (T-7.4-1) |
| 3 | "Create account": role Student without a student code | Refused: the code field is marked |
| 4 | Second browser: sign in as `l2@lms.test`. First browser: "Suspend" on Lecturer Two; the dialog states "cannot sign in; open sessions end; can be reactivated"; confirm | The row shows Suspended |
| 5 | Second browser: reload the page | The sign-in page; signing in as `l2@lms.test` is refused with the neutral message (T-7.4-2) |
| 6 | First browser: "Reactivate" on Lecturer Two. Second browser: reload | Still the sign-in page (the old session stays ended); signing in works again |
| 7 | Second browser signed in as L2. First browser: "Roles" on Lecturer Two, untick Lecturer, save | Second browser, next click: the lecturer menu is gone and the page says the account has no role (T-7.4-3) |
| 8 | First browser: "Roles", tick Lecturer again (no staff code asked), save | Second browser, next click: the lecturer menu is back |
| 9 | `docker compose exec db psql -U lms -d lms -c "select role_code, granted_at, revoked_at from user_roles ur join users u on u.id = ur.user_id where u.email = 'l2@lms.test' order by granted_at"` | Two rows: the first with `revoked_at` set, the second without |
| 10 | "Reset password" on Admin Two: type a new temporary password of 10 characters | Confirmed; A2's next sign-in with it leads to the change-password page. No existing password is shown anywhere |
| 11 | "Suspend" on Admin One (the own account) | Refused: "You cannot change your own access." |
| 12 | `... -c "select action, new_data from audit_logs order by occurred_at desc limit 8"` | Entries `account.create`, `account.suspend`, `account.reactivate`, `role.revoke`, `role.grant`, `account.reset_password`; no password or hash in `new_data` (SC-006) |
| 13 | `... -c "select email, left(password_hash, 10) from users"` | Hashes start with `$argon2id$`; `l4@lms.test` has NULL |

## D. Microsoft sign-in against the stub (US-7.1)

Reload the seed first.

| # | Step | Expected result |
|---|---|---|
| 1 | Sign-in page → "Sign in with Microsoft" | The page "Stub identity provider" asks for an e-mail |
| 2 | Enter `s1@lms.test` | "My classes" of Student One opens (placeholder until feature 003) (T-7.1-1) |
| 3 | Sign out; repeat with `nobody@lms.test` | Sign-in page with the neutral message (T-7.1-2) |
| 4 | As A1 (second browser) suspend S1; repeat step 1 with `s1@lms.test`; then reactivate S1 | The same message as in step 3 (T-7.1-3) |
| 5 | Repeat with `guest@other.test` | The same message (T-7.1-5) |
| 6 | Repeat with `S1@LMS.TEST` | Signed in as Student One |
| 7 | As A1 grant `l1@lms.test` the Student role (code `20260050`); sign in as L1 | The lecturer view opens; "View as" offers Student; choosing it changes the menu |
| 8 | Open `https://localhost/api/auth/callback?code=s1@lms.test&state=made-up` in a browser without a session | Sign-in page with the neutral message; not signed in |
| 9 | Set `OIDC_STUB=false` and leave the `MICROSOFT_*` settings empty; `docker compose up -d`; press "Sign in with Microsoft" | "Microsoft sign-in is not available." on the sign-in page; local sign-in as `admin@lms.test` still works (NFR12). Restore `OIDC_STUB=true` |

## E. Real Microsoft account (once the application is registered)

| # | Step | Expected result |
|---|---|---|
| 1 | Register the redirect address `https://<site address>/api/auth/callback`; fill `MICROSOFT_TENANT_ID`, `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, `MICROSOFT_REDIRECT_URI`; set `UNIVERSITY_EMAIL_DOMAIN` to the university's domain and `OIDC_STUB=false`; restart | – |
| 2 | As Admin create an account with a team member's own university e-mail and the role Student | Listed with sign-in "Microsoft" |
| 3 | That member presses "Sign in with Microsoft" and signs in on Microsoft's page | The student home opens; the LMS never showed a password field for this account |
| 4 | Record the run in the test report as "T-7.1-1 with real Microsoft" | – |

## F. Automated

| Command | Expected |
|---|---|
| `npm test` in `backend/` | Unit tests of `auth` and `policy` pass; coverage of services and policies ≥ 80% |
| `npm run test:api` in `backend/` | `test/auth`, `test/admin`, `test/policy` pass |
| `npm test` in `frontend/` | The client unit tests of `features/auth`, `features/admin`, `app` and `shared/api` pass |
| `npm test` in `e2e/` (seed reloaded, `OIDC_STUB=true`) | `auth-local`, `access-control`, `accounts`, `auth-microsoft` pass in Chromium and Firefox |
