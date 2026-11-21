# Learning materials backend

Feature 004 implements US-2.1–US-2.3 (Sprint 1 task 1.12). The endpoint and response definitions are in `specs/004-learning-materials/contracts/api.md`.

All 15 endpoints use feature 002's global session/account/role checks. State-changing requests require `X-CSRF-Token`, and each operation checks class/course access through the shared ClassPolicy. Upload routes check course/material access in a guard **before the upload interceptor runs**. Uploads use multipart part `file`, with text fields in any order, or `externalUrl` for a link. The service checks an Admin's `syllabus` category after the complete multipart body is available; refused categories remove the temporary upload. The configured size limit is inclusive. Files stream to disk; validation failures, refused requests and database rollbacks remove temporary/uncommitted files. If rollback cleanup itself fails, it is logged and the original operation error is preserved.

Materials and versions are course resources. Class publication is a separate resource with its own version selection, chapter/week placement, release window, download setting and history. Uploading a newer version does not change the publication until the responsible lecturer explicitly switches it. Publication and audit/history writes commit together.

The list `GET /api/classes/:classId/publications` and detail `GET /api/publications/:publicationId` have different response shapes by class role:

| Caller | Response |
|---|---|
| Responsible/supporting lecturer | `Publication`, including nested material/version, status, visibility, release settings and publication actor |
| Actively enrolled student | Flat `ReleasedMaterial`, with title/file/link information and allowed actions; no version id/number, publication status or history |
| Admin without a class role; foreign or inactive member | 403 `not_allowed` |

Students must consume the flat student response and avoid the lecturer-only course material query. An unpublished, hidden, scheduled, expired or foreign publication is refused like an unknown id. A release time is inclusive and the end time is exclusive, using the database clock. Staff retain access to hidden/unreleased entries. Closed classes retain reads but reject publication changes. Admin can maintain course syllabi and cannot publish them to classes.

Files are available only from the guarded version/publication file endpoints. Authorized requests for a missing stored file return 404 `not_found`. PDF/images open inline by default; other files download. `?download=1` forces attachment. The headers include the original filename (with UTF-8 encoding), `nosniff` and `Cache-Control: private, no-store`. Disabling download is supported only for PDF/images and controls the API download action; a browser can still save displayed content. Saving a storage key uses an atomic hard link followed by unlinking the temporary file, so concurrent writers cannot overwrite an existing version.

**Shared authentication integration (21 Nov 2026).** PR #12 is merged. AppModule composes materials with `MaterialsModule.withAccess({ provide: MATERIALS_ACCESS, useExisting: ClassPolicy })`. The access token is an alias of the existing shared policy instance; its type selects `classRoleOf`, `isTeachingCourse` and `canViewMaterial`. The course check receives the verified user, including current roles, rather than only an id.

The shared global SessionGuard verifies the PostgreSQL session, account status, CSRF and temporary-password restriction before material handlers run. Controllers use feature 002's `@CurrentUser()`. The materials authentication guard, actor decorator, unavailable 503 adapter and test-only authentication/policy implementation are removed. MaterialUploadGuard remains solely for resource permission checks before file writes. API tests sign in through the real `/api/auth/login` endpoint using feature 002's shared test helper; no test session rows or HMAC cookies are fabricated.

**Local setup.** Use main's Node.js 24, database setup, seed and Compose instructions. From `backend/`, run `npm ci`, configure database credentials, a random `SESSION_SECRET` of at least 32 characters and `UNIVERSITY_EMAIL_DOMAIN` in the root `.env`, then run `npm run db:setup` and `npm run start:dev`. Shared authentication settings and session packages come from main. This feature adds only `MATERIAL_MAX_BYTES` and `MATERIAL_ALLOWED_EXTENSIONS` to configuration/Compose and retains main's non-root Docker image, health check and separate PostgreSQL credentials.

**Verification commands** (run from `backend/`):

```bash
npm run typecheck
npm run lint
npm run format:check
npm test
npm run test:api
npm run test:coverage
npm run db:check
npm run build
```

The test commands **reset and seed `TEST_DATABASE_URL`**, which must name a database ending in `_test`. Main's test setup supplies throwaway authentication settings when none are set. Main's unit coverage threshold remains unchanged. `test:coverage` additionally runs the unit and API suites together and checks at least 80% statements for MaterialsService and LocalVolumeStorage. API tests use real PostgreSQL, production session middleware/global guards, the shared ClassPolicy and temporary storage. The original SQL smoke suite remains in the database workflow; run it with `psql -v ON_ERROR_STOP=1 -f database/tests/smoke_test.sql` on a clean schema from the repository root.

Tests are consolidated into `backend/test/materials/materials.api-spec.ts` with transactional service cases in `backend/src/materials/materials.service.spec.ts`; this replaces the planned distribution across several smaller API test files. DTO classes are grouped in `backend/src/materials/dto/materials.dto.ts`. These organization choices preserve the contract and test scenarios.

**Team handoff.** PR #11's materials/auth/account frontend and its page/dialog tests are now in main. Browser journeys and usability timings remain team acceptance work. Material-update notifications belong to feature 011. Trello decisions, human review and merging this backend PR into main are not represented as completed automated checks.

**External-link download rule.** The 19 Nov decision now recorded in main reconciles the spec with the contract: links, like non-inline files, require `allowDownload=true`. Publishing a link, disabling download on a link publication or switching a view-only publication to a link returns 409 `download_required`.
