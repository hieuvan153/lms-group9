# Test Report, Sprint 1 (task 1.13)

Final run of section 6 of [test-plan-sprint-1.md](test-plan-sprint-1.md) on `main` at `70b12e3` (after #11, #12, #14, #15, #16, #18, #19, #20 and #21), 22 Nov 2026. Tester: Dovydas Gelmanas.

Earlier runs: 21 Nov 2026 on `29bfc42` and `a80a477` (39 pass, 25 blocked: classes API and frontend container missing). Both blockers were closed by #18 (classes API) and #19 (frontend container, T025).

## Summary

| | Cases |
|---|---|
| Planned | 64 |
| Run | 64 |
| Passed | 64 (61 run on the system, 3 taken from the CI integration tests as the plan says) |
| Failed | 0 |
| Not run | 0 |
| Open bugs | 0 critical, 0 high, 0 medium, 3 low |

| Group | Pass | Fail | Not run |
|---|---|---|---|
| Accounts and access (US-7.1 to US-7.4) | 21 | 0 | 0 |
| Class setup and enrollment (US-1.1 to US-1.5) | 24 | 0 | 0 |
| Learning content (US-2.1 to US-2.3) | 19 | 0 | 0 |

Browser checks of the page-level steps: 13 of 13 pass, no client errors in the browser console.

Automated checks on the same commit: backend lint, typecheck and format pass; 180 unit tests and 213 API integration tests pass; frontend lint, typecheck and build pass, 136 tests pass, no mock code in the production build; `spec_trace.py --check` 0 errors.

Coverage goal (section 2.4: at least 80 % of the statements of services and permission policies): met. Statements: `class-policy.service.ts` 100 %, `auth.service.ts` 96.7 %, `users.service.ts` 97.5 %, `classes.service.ts` 96 %, `courses.service.ts` 95.2 %, `terms.service.ts` 100 %, `enrollments.service.ts` 91.5 %, `roster-import.service.ts` 83.9 %, `materials.service.ts` 83.8 %; all files 92.0 %.

**Exit criteria (section 2.5): met.** Every case has run, no critical or high bug is open, the automated suite is green on `main`, and the coverage goal is met.

## Bugs

All three are low (cosmetic) and already existed on `main` before #18 to #21. Reported on Trello.

| # | Story | Steps | Expected | Actual | Severity |
|---|---|---|---|---|---|
| B1 | US-7.3 | Sign in as S1 (only the Student role); look at the header | No "View as" menu: AC-002-US4-07 "A user with one role sees no such menu" | A "View as" menu offers Admin, Lecturer and Student. Choosing another role snaps back to Student, so no access is gained (`frontend/src/app/AppLayout.tsx`, the options are fixed instead of the roles held) | Low |
| B2 | US-1.2 | Sign in as S1; open My classes | Text for a student | Subtitle says "Classes you teach or support" (`MyClassesPage.tsx`) | Low |
| B3 | US-7.3 | Sign in as S3; open the class A page by URL | A neutral "Not allowed" page | Refused correctly (Access Denied 403, nothing of class A shown), but the text and breadcrumb talk about class rosters (`NotAllowedPage.tsx`) | Low |

## Findings on the test plan

- **T-2.2-5 cannot run in ID order.** T-2.2-3 publishes M2, so publishing M2 again in T-2.2-5 answers 409 `already_published`. In this run M2 was hidden first (the contract allows publishing over a hidden entry). Fix: give T-2.2-5 the precondition "M2 is not published or hidden", or run it on a separate material.
- **T-1.3-2 changes the seed more than its last step restores.** Replacing L1 by L2 also ends L2's supporting assignment (as the contract says), and replacing L2 by L1 again does not bring it back. In this run L2 was assigned as supporting again. Fix: add that step to the case.
- **T-2.3-5 in CI checks the file at the release second but not that M2 is listed.** Add the list assertion to the API test.

## Environment

- Docker Compose (`db`, `db-setup`, `api`, `proxy`) built from `main` (`70b12e3`); PostgreSQL 18; Caddy serving the client and `/api` at `https://localhost` with its local certificate authority. Database recreated and seeded before each group (`seed loaded: 8 accounts, 2 classes, 3 materials`).
- `api` ran with `NODE_ENV=development` and `OIDC_STUB=true`, because the stub identity provider is refused in production and there is no Microsoft tenant on the test machine. Everything else as in `.env.example`; `ALLOW_TEST_ACCOUNTS=true` so the seed accounts have local passwords.
- API steps were sent from inside the `api` container by a script that keeps a cookie jar and the CSRF token per user, like the browser does. Upload files were generated at the exact sizes of section 4; roster files are `e2e/fixtures/rosters/*.xlsx`.
- Page-level steps were run in Chromium (Playwright 1.49.1, headless) through Caddy over HTTPS, with a screenshot of each step.

## Results

"Actual" lists the HTTP answers. Notes in italics say what was checked in addition to, or differently from, the plan.

### Accounts and access

| ID | Actual | Pass/Fail |
|---|---|---|
| T-7.1-1 | callback 302 → /; /me 200 roles STUDENT — *Browser: lands on My classes with SE101-A* | Pass |
| T-7.1-2 | callback 302 → /sign-in?error=refused; /me 401 | Pass |
| T-7.1-3 | suspend 200; callback 302 → /sign-in?error=refused; /me 401; reactivate 200 | Pass |
| T-7.1-4 | before sign-out 200; sign-out 204; same URL after 401 unauthenticated — *Browser: after Sign out the copied class URL goes to /sign-in* | Pass |
| T-7.1-5 | callback 302 → /sign-in?error=refused; /me 401 | Pass |
| T-7.2-1 | login 200 mustChangePassword=true; accounts page 403 password_change_required | Pass |
| T-7.2-2 | 400 validation_failed; mustChangePassword still true | Pass |
| T-7.2-3 | 401 invalid_credentials "Sign-in failed. Check your details or contact your administrator."; /me 401 | Pass |
| T-7.2-4 | suspend 200; login 401 invalid_credentials "Sign-in failed. Check your details or contact your administrator."; /me 401; reactivate 200 | Pass |
| T-7.2-5 | 400 new_password_same; mustChangePassword still true | Pass |
| T-7.2-6 | change 204; accounts page 200; old password 401 invalid_credentials; new password 200 | Pass |
| T-7.2-7 | login 200 roles ADMIN mustChangePassword=false | Pass |
| T-7.3-1 | S1 → accounts: 403 not_allowed | Pass |
| T-7.3-2 | S3 → class A materials: 403 not_allowed | Pass |
| T-7.3-3 | L2 → class B materials: 403 not_allowed | Pass |
| T-7.3-4 | no cookie → class A materials: 401 unauthenticated | Pass |
| T-7.3-5 | S1 → GET /api/classes/:A 200 classCode=SE101-A myRole=student — *Browser: the class A page opens with its materials* | Pass |
| T-7.4-1 | 409 uq_users_email | Pass |
| T-7.4-2 | before 200; suspend 200; L2 request 401 unauthenticated; reactivate 200; old session after reactivation 401 | Pass |
| T-7.4-3 | before 200; revoke 204; class A 403 not_allowed; course materials 403 not_allowed; history revokedBy=Admin One revokedAt=2026-11-22T05:40:09.188Z; grant again 201; class A after grant 200 | Pass |
| T-7.4-4 | create 201; in list: true status=active staffCode=GV004 | Pass |

### Class setup and enrollment

| ID | Actual | Pass/Fail |
|---|---|---|
| T-1.1-1 | 409 uq_courses_code | Pass |
| T-1.1-2 | 409 ck_academic_terms_dates; term 2026-2 exists: false | Pass |
| T-1.1-3 | 201; listed: true | Pass |
| T-1.2-1 | 409 uq_classes_term_code | Pass |
| T-1.2-2 | 409 classes_active_has_responsible "An active class needs exactly one responsible lecturer." | Pass |
| T-1.2-3 | 200 ["SE101-A"] | Pass |
| T-1.2-4 | close 200 readOnly=true; S1 M1 200; S1 class readOnly=true; L1 tries to hide M1: 409 class_closed — *Run last in the group, as the plan says* | Pass |
| T-1.2-5 | 201 status=draft | Pass |
| T-1.2-6 | setup: create 201, enroll S1 200 (enrolled=1), assign L2 201; S1 list ["SE101-A"]; L2 list ["SE101-A"]; Admin sees status=draft | Pass |
| T-1.3-1 | 409 uq_teaching_assignments_current | Pass |
| T-1.3-2 | replace 200; L1 responsible validFrom=2026-11-22T05:40:55.229Z validTo=2026-11-22T05:41:00.477Z; L2 responsible validFrom=2026-11-22T05:41:00.477Z validTo=null; put back L1 200; re-add L2 supporting 201 — *Replacing also ended L2's supporting assignment (contract: "the lecturer's own earlier assignment in this class are ended"), so L2 was re-added as supporting to restore the seed* | Pass |
| T-1.3-3 | grant S1 Lecturer 201; assign 409 membership_exclusive; revoke again 204 | Pass |
| T-1.4-1 | total=2 enrolled=2 created=1 skipped=0 rejected=0 details=[]; S3 active; 20260004 active | Pass |
| T-1.4-2 | total=2 enrolled=1 created=1 skipped=0 rejected=1 details=[{"row":2,"outcome":"rejected","reason":"missing_email"}] | Pass |
| T-1.4-3 | total=1 enrolled=0 created=0 skipped=1 rejected=0 details=[{"row":2,"outcome":"skipped","reason":"already_enrolled"}]; enrollments 5→5 | Pass |
| T-1.4-4 | total=1 enrolled=0 created=0 skipped=0 rejected=1 details=[{"row":2,"outcome":"rejected","reason":"teaches_class"}] | Pass |
| T-1.4-5 | 403 not_allowed; enrollments 5→5 | Pass |
| T-1.4-6 | delegate 200; total=1 enrolled=1 created=1 skipped=0 rejected=0 details=[]; delegation off again 200 | Pass |
| T-1.4-7 | total=1 enrolled=0 created=0 skipped=0 rejected=1 details=[{"row":2,"outcome":"rejected","reason":"invalid_email"}]; accounts matching 20260007: 0 | Pass |
| T-1.4-8 | total=1 enrolled=0 created=0 skipped=0 rejected=1 details=[{"row":2,"outcome":"rejected","reason":"email_belongs_to_other_student"}] | Pass |
| T-1.4-9 | total=1 enrolled=0 created=0 skipped=0 rejected=1 details=[{"row":2,"outcome":"rejected","reason":"email_mismatch"}]; S1 email s1@lms.test; class B enrollments 0 | Pass |
| T-1.5-1 | M1 before 200; suspend 200; history[0] suspended by Admin One at 2026-11-22T05:41:01.480Z "Long absence"; M1 after 403 not_allowed; S2 my classes [] | Pass |
| T-1.5-2 | 400 validation_failed; S1 status still active | Pass |
| T-1.5-3 | reactivate 200; history rows 3; M1 200 | Pass |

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
| T-2.3-5 | `materials.api-spec.ts` "enforces release/expiry boundaries": at the release second the file opens (200). *The listing at that second is not asserted (see findings)* | Pass (CI) |
| T-2.3-6 | Same test: 1 s before release the file is refused (403) and the class list is empty | Pass (CI) |
| T-2.3-7 | Same test: with `availableUntil` = now the file is refused (403) | Pass (CI) |
| T-2.3-8 | hide 200; L2 entry 200 status=hidden; L2 file 200; show again 200 | Pass |
| T-2.3-9 | L3 file 403 not_allowed | Pass |

### Browser checks

Page-level steps of the cases above, plus a smoke check of the Admin screens added in #20.

| Case | Check | Seen | Pass/Fail |
|---|---|---|---|
| T-7.1-1 | Microsoft sign-in as S1 opens the student home page | /classes | Pass |
| T-7.1-2 | Unknown account is refused with the neutral message | /sign-in?error=refused | Pass |
| T-7.1-4 | After sign-out, the copied class A URL goes to sign-in | before sign-out /classes/<class A>/materials; after: /sign-in | Pass |
| T-7.2-1 | Temporary password: forced to change-password; other pages do not open | after login /change-password; /admin/users by URL → /change-password | Pass |
| T-7.2-6 | Valid new password opens the Admin home page | /accounts | Pass |
| T-7.2-7 | Admin login opens the Admin home page | /accounts | Pass |
| T-7.3-1 | Student opening the Admin accounts page by URL is not allowed | /admin/users | Pass |
| T-7.3-2 | S3 opening class A by URL is not allowed | /classes/<class A> | Pass |
| T-7.3-5 | S1 opens the class A page | /classes/<class A>/materials | Pass |
| T-2.1-3 | A link material opens in a new tab for S1 | link target=_blank rel=noopener noreferrer; new tab opened: https://example.org/reading | Pass |
| #20 /admin/courses | Admin screen /admin/courses shows SE101 | /admin/courses | Pass |
| #20 /admin/terms | Admin screen /admin/terms shows 2026-1 | /admin/terms | Pass |
| #20 /admin/classes | Admin screen /admin/classes shows SE101-A | /admin/classes | Pass |
