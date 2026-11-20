# Learning materials implementation verification

Feature 004 backend implementation by task scope, revised on 20 November 2026 on `feat/bp2-learning-materials` against merged main `d3b7cbf`. This includes the classes/enrollment backend, centralized CI and specification traceability updates. The SQL and Prisma schemas are unchanged. PR #12 is not included; its authentication integration remains pending its merge.

The review revision retains main's workflow, Dockerfile, shared database utilities, pagination, exception handling, application setup and test factories. Compose adds only the two material settings. Session, CSRF and ClassPolicy implementations, session dependencies and the mandatory `SESSION_SECRET` setting are removed as requested by Hoang; those belong to feature 002.

Materials defines a `MaterialsAccess` integration interface. Without the feature-002 adapter, material endpoints return 503 `materials_access_unavailable`; health and the skeleton still work. API/service tests use a test-only adapter under `test/materials/`. They verify the materials boundary and behavior with fixture identities, not the future production feature-002 implementation. A composition test registers an adapter through `MaterialsModule.withAccess(...)` and verifies an authorized request succeeds.

| Scope | Automated evidence |
|---|---|
| Upload and versions | File/link creation, inclusive 50 MiB limit, forbidden extensions, missing/both/neither sources, empty files, long filenames, old versions, concurrent numbering and compensation after failed database writes |
| Access before storage | Unauthorized course/version uploads never invoke the upload interceptor; an allowed upload invokes it once. Admin category checks run after multipart parsing, so a file-first syllabus succeeds and a refused category leaves no row or temporary file. |
| Publication | Draft placement, supporting-lecturer placement changes, publish, switch/history, hide/show, audit, duplicate/state/cross-course/version refusals and closed classes |
| First-publication race | Concurrent requests produce one 201 and one 409 `already_published`, with one publication row. The unique-error service regression failed with the raw constraint error before the fix, then passed. |
| Placement/publish race | A real PostgreSQL publish is paused after its draft lookup. Concurrent placement waits on the same material-row lock; publish succeeds and only one published entry remains. |
| File errors and storage | Both authorized file endpoints return 404 for a missing stored file. Two concurrent storage writes to one key produce one winner and one `EEXIST`, preserving the winning bytes and the losing source. Creation/version compensation failures preserve the original database error. |
| Student access | Flat response, hidden/scheduled/expired/draft refusals, release/expiry equality, current version, private file headers, download controls, Office attachments, PNG and UTF-8 filenames |
| Feature-002 boundary with test adapter | All 15 endpoints refuse foreign users/missing sessions; mutations require CSRF. Fixture cases cover expired/tampered sessions, suspension, temporary passwords, revoked roles and changed enrollment. |
| Database integrity | Named constraints, rollback at COMMIT without history, application-role immutability, schema comparison and the original SQL smoke suite |

Final local verification on 20 November 2026:

Six new regression cases were run before the implementation changes and all failed for the reported causes: missing-file 500, file-first Admin 403, the placement/publish race, two cleanup failures and concurrent storage overwrites. The complete suite passes after the fixes. The SQL smoke figure below is from the earlier main baseline `ab2f8e7`; this revision changes no database schema or rules.

| Check | Result |
|---|---|
| Main's `npm test` command | **108 tests passed across 20 suites**; global statement coverage **89.48%**, with main's 80% threshold unchanged |
| API cases in the combined run | **39 tests passed across 7 suites** |
| Combined `npm run test:coverage` | **147 tests passed across 27 suites** |
| MaterialsService statement coverage, combined | **95.83%**, above the 80% threshold |
| LocalVolumeStorage statement coverage, combined | **85%**, above the 80% threshold |
| All materials statement coverage, including DTOs | **96.25%** |
| Earlier original SQL smoke suite | **183 checks passed** on a separate clean database; fixture transaction rolled back |
| Prisma schema comparison | Passed against the unchanged SQL schema |
| TypeScript, ESLint, formatting and Nest build | Passed |
| Specification traceability | Passed: 23 rules, 12 features, 532 acceptance criteria, zero errors |
| Application composition | Health responds 200 without session configuration; materials responds 503 without the adapter and 200 with the test adapter |
| Publication function length | `publish` is 14 lines; extracted helpers are below 50 lines |

The interrupted-upload test deliberately disconnects a client; its expected abort is logged by the exception filter. The cleanup-failure regressions also produce expected error logs. The suite checks that partial files disappear and no material row is written. At teardown all temporary upload files are gone and every stored material file has a version row.

Run the commands documented in `docs/api/learning-materials.md` from `backend/`. Test commands reset and seed `TEST_DATABASE_URL`, which must name a database ending in `_test`. The combined coverage command supplements main's existing unit/API commands. The original SQL smoke suite remains in the database workflow; it requires a clean schema and can be run with `psql -v ON_ERROR_STOP=1 -f database/tests/smoke_test.sql` from the repository root. There is no new `db:smoke` npm script.

Main's Dockerfile and workflow are retained exactly. Docker runtime behavior and remote GitHub CI were not verified on this machine. Browser journeys and UI timing measurements require the frontend and feature 002/003 integration. No Trello action, human acceptance, push or merge is claimed.

Backend tasks are checked by implementation scope; some planned API cases are consolidated in the materials API suite. Runtime activation still requires feature 002's adapter. T061 remains open for the Product Owner/backlog decision record. The external-link `allowDownload=false` contradiction also remains for the Product Owner; code retains the contract's 409 `download_required`, now documented for version switching too.
