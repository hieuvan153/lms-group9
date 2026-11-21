# Learning materials implementation verification

Feature 004 backend implementation by task scope, revised on 21 November 2026 on `feat/bp2-learning-materials` against merged main `e1042d5`. This includes PR #12's shared authentication/ClassPolicy and PR #11's materials/auth frontend. The SQL and Prisma schemas are unchanged.

The review revision retains main's workflow, Dockerfile, shared database utilities, pagination, exception handling, session setup and test factories. Compose adds only the two material settings. Authentication packages/settings and all session, CSRF and ClassPolicy implementations come from main; materials supplies no duplicate implementation.

AppModule registers `MaterialsModule.withAccess({ provide: MATERIALS_ACCESS, useExisting: ClassPolicy })`. Controllers receive the shared CurrentUser after the global SessionGuard runs. Course checks pass that user, including current roles, to the shared ClassPolicy. The materials authentication guard, actor decorator, unavailable 503 adapter, fixture authentication/policy implementation and manual session-cookie signing are removed.

API fixtures sign in through the real login endpoint using feature 002's shared test helper and stored sessions. The normal AppModule workflow tests sign-in, upload, publish, student listing/file access, CSRF refusal and sign-out invalidation. It was observed failing with the previous 503 adapter before the runtime wiring was changed, then passed after integration.

| Scope | Automated evidence |
|---|---|
| Upload and versions | File/link creation, inclusive 50 MiB limit, forbidden extensions, missing/both/neither sources, empty files, long filenames, old versions, concurrent numbering and compensation after failed database writes |
| Access before storage | Unauthorized course/version uploads never invoke the upload interceptor; an allowed upload invokes it once. Admin category checks run after multipart parsing, so a file-first syllabus succeeds and a refused category leaves no row or temporary file. |
| Publication | Draft placement, supporting-lecturer placement changes, publish, switch/history, hide/show, audit, duplicate/state/cross-course/version refusals and closed classes |
| First-publication race | Concurrent requests produce one 201 and one 409 `already_published`, with one publication row. The unique-error service regression failed with the raw constraint error before the fix, then passed. |
| Placement/publish race | A real PostgreSQL publish is paused after its draft lookup. Concurrent placement waits on the same material-row lock; publish succeeds and only one published entry remains. |
| File errors and storage | Both authorized file endpoints return 404 for a missing stored file. Two concurrent storage writes to one key produce one winner and one `EEXIST`, preserving the winning bytes and the losing source. Creation/version compensation failures preserve the original database error. |
| Student access | Flat response, hidden/scheduled/expired/draft refusals, release/expiry equality, current version, private file headers, download controls, Office attachments, PNG and UTF-8 filenames |
| Shared authentication and policy | All 15 endpoints refuse foreign users/missing sessions through the real global guard; mutations require CSRF. Cases cover expired/tampered sessions, suspension, temporary passwords, revoked roles and changed enrollment using the shared ClassPolicy. |
| Database integrity | Named constraints, rollback at COMMIT without history, application-role immutability, schema comparison and the original SQL smoke suite |

Final local verification on 21 November 2026:

The 20 Nov regressions for missing-file 500, file-first Admin 403, the placement/publish race, two cleanup failures and concurrent storage overwrites are retained. The SQL smoke figure below is from the earlier main baseline `ab2f8e7`; this revision changes no database schema or rules.

| Check | Result |
|---|---|
| Main's `npm test` command | **180 tests passed across 29 suites**; global statement coverage **92.02%**, with main's 80% threshold unchanged |
| API cases in the combined run | **110 tests passed across 16 suites**, including the existing authentication/account/policy tests |
| Materials API cases with shared authentication | **20 tests passed across 2 suites**, with no authentication/policy overrides |
| Combined `npm run test:coverage` | **290 tests passed across 45 suites** |
| MaterialsService statement coverage, combined | **95.83%**, above the 80% threshold |
| LocalVolumeStorage statement coverage, combined | **85%**, above the 80% threshold |
| All materials statement coverage, including DTOs | **95.91%** |
| Earlier original SQL smoke suite | **183 checks passed** on a separate clean database; fixture transaction rolled back |
| Prisma schema comparison | Passed against the unchanged SQL schema |
| TypeScript, ESLint, formatting and Nest build | Passed |
| Specification traceability | Passed: 23 rules, 12 features, 532 acceptance criteria, zero errors |
| Application composition | Health responds 200, missing sessions return 401, and the signed-in lecturer/student workflow succeeds with shared session middleware and ClassPolicy; sign-out ends access |
| Publication function length | `publish` is 14 lines; extracted helpers are below 50 lines |

The interrupted-upload test deliberately disconnects a client; its expected abort is logged by the exception filter. The cleanup-failure regressions also produce expected error logs. The suite checks that partial files disappear and no material row is written. At teardown all temporary upload files are gone and every stored material file has a version row.

Run the commands documented in `docs/api/learning-materials.md` from `backend/`. Test commands reset and seed `TEST_DATABASE_URL`, which must name a database ending in `_test`. The combined coverage command supplements main's existing unit/API commands. The original SQL smoke suite remains in the database workflow; it requires a clean schema and can be run with `psql -v ON_ERROR_STOP=1 -f database/tests/smoke_test.sql` from the repository root. There is no new `db:smoke` npm script.

Main's Dockerfile and workflow are retained exactly. Docker runtime behavior and remote GitHub CI were not verified on this machine. Browser journeys and UI timing measurements remain team acceptance work; this run verifies backend integration. No Trello action, human acceptance, push or merge of this backend PR is claimed.

Backend tasks are checked by implementation scope; some planned API cases are consolidated in the materials API suite. T080's shared-authentication integration is complete. T061 remains open for the Product Owner/backlog decision record. Main's 19 Nov external-link decision now reconciles the spec and contract: download off for a link returns 409 `download_required` when publishing, changing settings or switching versions.
