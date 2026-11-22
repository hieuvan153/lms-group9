# Test Report, Sprint 1 (task 1.13)

Run of section 6 of [test-plan-sprint-1.md](test-plan-sprint-1.md) on `main` at `a80a477` (after #11, #12, #14, #15 and #16), 21 Nov 2026. First run on `29bfc42` (before #16) gave the same results. Tester: Dovydas Gelmanas.

## Summary

| | Cases |
|---|---|
| Planned | 64 |
| Run | 39 |
| Passed | 39 (36 run on the system, 3 taken from the CI integration tests as the plan says) |
| Failed | 0 |
| Not run (blocked) | 25 |
| Open bugs | 0 critical, 0 major, 0 minor |

| Group | Pass | Fail | Blocked |
|---|---|---|---|
| Accounts and access (US-7.1 to US-7.4) | 20 | 0 | 1 |
| Class setup and enrollment (US-1.1 to US-1.5) | 0 | 0 | 24 |
| Learning content (US-2.1 to US-2.3) | 19 | 0 | 0 |

Automated checks on the same commit: backend lint, typecheck and format pass; 180 unit tests pass (statement coverage 92.02 %, lines 94.54 %); 110 API integration tests pass; frontend lint, typecheck and build pass, 72 tests pass, no mock code in the production build; `spec_trace.py --check` 0 errors.

### Blockers

1. **The classes API is not on `main`.** There are no endpoints for courses, terms, classes, teaching assignments, roster import or enrollment status (`GET /api/me/classes` and `GET /api/classes/:id` answer 404). Spec 003 tasks T002, T010, T022, T037, T050 and T061 are still open. This blocks all 24 cases of US-1.1 to US-1.5 and T-7.3-5.
2. **No frontend container.** `frontend/Dockerfile` and `Caddyfile` (spec 001 T025) are missing, so the full stack cannot run on the test machine. The run was done at the API level (see Environment); page-level behaviour (pages opening, redirects, new tabs) is noted per case and must be re-checked in the browser once T025 is done.

### Findings on the test plan

- **T-2.2-5 cannot run in ID order.** T-2.2-3 publishes M2, so publishing M2 again in T-2.2-5 answers 409 `already_published`. In this run M2 was hidden first (the contract allows publishing over a hidden entry). Fix: give T-2.2-5 the precondition "M2 is not published or hidden", or run it on a separate material.
- **T-2.3-5 in CI checks the file at the release second but not that M2 is listed.** Add the list assertion to the API test.

## Environment

- Docker Compose (`db`, `db-setup`, `api`) built from `main` (`a80a477`); PostgreSQL 18; database recreated and seeded before each group (`seed loaded: 8 accounts, 2 classes, 3 materials`).
- `api` ran with `NODE_ENV=development` and `OIDC_STUB=true`, because the stub identity provider is refused in production and there is no Microsoft tenant on the test machine. Everything else as in `.env.example`; `ALLOW_TEST_ACCOUNTS=true` so the seed accounts have local passwords.
- Requests were sent from inside the `api` container with a script that keeps a cookie jar and the CSRF token per user, like the browser does. Upload files were generated at the exact sizes of section 4.

## Results

"Actual" lists the HTTP answers. Notes in italics say what was checked differently from the plan.

### Accounts and access

| ID | Actual | Pass/Fail |
|---|---|---|
| T-7.1-1 | callback 302 → /; /me 200 roles STUDENT — *API level: signed-in student session; home page itself needs the frontend* | Pass |
| T-7.1-2 | callback 302 → /sign-in?error=refused; /me 401 | Pass |
| T-7.1-3 | suspend 200; callback 302 → /sign-in?error=refused; /me 401; reactivate 200 | Pass |
| T-7.1-4 | before sign-out 200; sign-out 204; same URL after 401 unauthenticated — *API level: 401 is what makes the frontend send the user to sign-in* | Pass |
| T-7.1-5 | callback 302 → /sign-in?error=refused; /me 401 | Pass |
| T-7.2-1 | login 200 mustChangePassword=true; accounts page 403 password_change_required | Pass |
| T-7.2-2 | 400 validation_failed; mustChangePassword still true | Pass |
| T-7.2-3 | 401 invalid_credentials "Sign-in failed. Check your details or contact your administrator."; /me 401 | Pass |
| T-7.2-4 | suspend 200; login 401 invalid_credentials "Sign-in failed. Check your details or contact your administrator."; /me 401; reactivate 200 | Pass |
| T-7.2-5 | 400 new_password_same; mustChangePassword still true | Pass |
| T-7.2-6 | change 204; accounts page 200; old password 401 invalid_credentials; new password 200 | Pass |
| T-7.2-7 | login 200 roles ADMIN mustChangePassword=false | Pass |
| T-7.3-1 | S1 → accounts: 403 not_allowed | Pass |
| T-7.3-2 | S3 → class A materials: 403 not_allowed — *Class A page endpoint not built yet; checked with the class A materials endpoint* | Pass |
| T-7.3-3 | L2 → class B materials: 403 not_allowed — *Checked with the class B materials endpoint* | Pass |
| T-7.3-4 | no cookie → class A materials: 401 unauthenticated — *Checked with the class A materials endpoint* | Pass |
| T-7.3-5 | S1 → class A materials 200 (1 items); GET /api/classes/:id 404 — *Class A materials open for S1 (200). The class page endpoint GET /api/classes/:id is not on main yet (spec 003)* | Blocked |
| T-7.4-1 | 409 uq_users_email | Pass |
| T-7.4-2 | before 200; suspend 200; L2 request 401 unauthenticated; reactivate 200; old session after reactivation 401 | Pass |
| T-7.4-3 | before 200; revoke 204; class A 403 not_allowed; course materials 403 not_allowed; history revokedBy=Admin One revokedAt=2026-11-21T17:08:32.916Z; grant again 201; class A after grant 200 | Pass |
| T-7.4-4 | create 201; in list: true status=active staffCode=GV004 | Pass |

### Class setup and enrollment

All blocked: the endpoints do not exist on `main` (blocker 1).

| ID | Actual | Pass/Fail |
|---|---|---|
| T-1.1-1 | Not run: classes API missing | Blocked |
| T-1.1-2 | Not run: classes API missing | Blocked |
| T-1.1-3 | Not run: classes API missing | Blocked |
| T-1.2-1 | Not run: classes API missing | Blocked |
| T-1.2-2 | Not run: classes API missing | Blocked |
| T-1.2-3 | Not run: classes API missing | Blocked |
| T-1.2-4 | Not run: classes API missing | Blocked |
| T-1.2-5 | Not run: classes API missing | Blocked |
| T-1.2-6 | Not run: classes API missing | Blocked |
| T-1.3-1 | Not run: classes API missing | Blocked |
| T-1.3-2 | Not run: classes API missing | Blocked |
| T-1.3-3 | Not run: classes API missing | Blocked |
| T-1.4-1 | Not run: classes API missing | Blocked |
| T-1.4-2 | Not run: classes API missing | Blocked |
| T-1.4-3 | Not run: classes API missing | Blocked |
| T-1.4-4 | Not run: classes API missing | Blocked |
| T-1.4-5 | Not run: classes API missing | Blocked |
| T-1.4-6 | Not run: classes API missing | Blocked |
| T-1.4-7 | Not run: classes API missing | Blocked |
| T-1.4-8 | Not run: classes API missing | Blocked |
| T-1.4-9 | Not run: classes API missing | Blocked |
| T-1.5-1 | Not run: classes API missing | Blocked |
| T-1.5-2 | Not run: classes API missing | Blocked |
| T-1.5-3 | Not run: classes API missing | Blocked |

### Learning content

| ID | Actual | Pass/Fail |
|---|---|---|
| T-2.1-1 | 201 versionNo=3 note="Fix typo"; versions 2→3; old versions unchanged=true | Pass |
| T-2.1-2 | 422 file_type_not_allowed; versions still 3 | Pass |
| T-2.1-3 | create 201; publish 201; S1 sees kind=link externalUrl=https://example.org/reading — *Opening in a new tab is frontend behaviour, not checked here* | Pass |
| T-2.1-4 | 201 versionNo=4 size=52428800 | Pass |
| T-2.1-5 | 413 file_too_large; versions 4→4 — *"Before the upload completes" is timing; not measured here* | Pass |
| T-2.2-1 | 403 not_allowed | Pass |
| T-2.2-2 | switch 200; S1 file = version 2 file: true; history rows 2 | Pass |
| T-2.2-3 | publish 201 visibility=scheduled; M2 in S1 list: false | Pass |
| T-2.2-4 | 409 material_publications_same_course | Pass |
| T-2.2-5 | upload docx 201; (hide M2 first: 200); docx no-download 409 download_required; PDF no-download 200 allowDownload=false — *Plan order issue: T-2.2-3 already publishes M2, so M2 was hidden first (publishing over a hidden entry is allowed by the contract)* | Pass |
| T-2.3-1 | 200 application/pdf; inline; filename="week1-v2.pdf"; filename*=UTF-8''week1-v2.pdf | Pass |
| T-2.3-2 | hide 200; S1 file 403 not_allowed; show again 200 | Pass |
| T-2.3-3 | S3 file 403 not_allowed | Pass |
| T-2.3-4 | set no-download 200; download 403 not_allowed; view 200 inline; filename="week1-v2.pdf"; filename*=UTF-8''week1-v2.pdf; restore 200 | Pass |
| T-2.3-5 | materials.api-spec.ts "enforces release/expiry boundaries": at the release second the file opens (200). The listing at that second is not asserted | Pass (CI) |
| T-2.3-6 | same test: 1 s before release the file is refused (403) and the class list is empty | Pass (CI) |
| T-2.3-7 | same test: with availableUntil = now the file is refused (403) | Pass (CI) |
| T-2.3-8 | hide 200; L2 entry 200 status=hidden; L2 file 200; show again 200 | Pass |
| T-2.3-9 | L3 file 403 not_allowed | Pass |
