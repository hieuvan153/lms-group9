# Learning materials backend

Feature 004 implements US-2.1–US-2.3 (Sprint 1 task 1.12). The endpoint and response definitions are in `specs/004-learning-materials/contracts/api.md`.

All 15 endpoints require the feature-002 authentication/policy adapter described below. Once it is wired, state-changing requests require `X-CSRF-Token` and each operation checks class/course access. Upload routes check course/material access in a guard **before the upload interceptor runs**. Uploads use multipart part `file`, with text fields in any order, or `externalUrl` for a link. The service checks an Admin's `syllabus` category after the complete multipart body is available; refused categories remove the temporary upload. The configured size limit is inclusive. Files stream to disk; validation failures, refused requests and database rollbacks remove temporary/uncommitted files. If rollback cleanup itself fails, it is logged and the original operation error is preserved.

Materials and versions are course resources. Class publication is a separate resource with its own version selection, chapter/week placement, release window, download setting and history. Uploading a newer version does not change the publication until the responsible lecturer explicitly switches it. Publication and audit/history writes commit together.

The list `GET /api/classes/:classId/publications` and detail `GET /api/publications/:publicationId` have different response shapes by class role:

| Caller | Response |
|---|---|
| Responsible/supporting lecturer | `Publication`, including nested material/version, status, visibility, release settings and publication actor |
| Actively enrolled student | Flat `ReleasedMaterial`, with title/file/link information and allowed actions; no version id/number, publication status or history |
| Admin without a class role; foreign or inactive member | 403 `not_allowed` |

Students must consume the flat student response and avoid the lecturer-only course material query. An unpublished, hidden, scheduled, expired or foreign publication is refused like an unknown id. A release time is inclusive and the end time is exclusive, using the database clock. Staff retain access to hidden/unreleased entries. Closed classes retain reads but reject publication changes. Admin can maintain course syllabi and cannot publish them to classes.

Files are available only from the guarded version/publication file endpoints. Authorized requests for a missing stored file return 404 `not_found`. PDF/images open inline by default; other files download. `?download=1` forces attachment. The headers include the original filename (with UTF-8 encoding), `nosniff` and `Cache-Control: private, no-store`. Disabling download is supported only for PDF/images and controls the API download action; a browser can still save displayed content. Saving a storage key uses an atomic hard link followed by unlinking the temporary file, so concurrent writers cannot overwrite an existing version.

**Authentication integration after review.** Session, CSRF and ClassPolicy implementations belong to feature 002 and are removed from this PR, along with the session packages and mandatory `SESSION_SECRET` setting. Feature 004 declares the small `MaterialsAccess` interface in `src/materials/materials-access.ts`. Its `authenticate` method must supply a verified actor after the feature-002 session/account/role/CSRF/password checks; its other methods delegate to feature 002's ClassPolicy. At application composition time, register the adapter with `MaterialsModule.withAccess({ provide: MATERIALS_ACCESS, useClass: Feature002MaterialsAccess })`, or the corresponding factory provider. AuthModule and PolicyModule remain dependencies of MaterialsModule so their exported services can be injected by that provider.

Until the owner of 002 supplies that adapter, material routes fail closed with HTTP 503 `materials_access_unavailable`; `/api/health` and the skeleton remain usable without any session settings. There is no development identity-header shortcut. `test/materials/test-access.ts` and `helpers.ts` provide only test-fixture authentication/policy and scenario/session helpers on top of main's shared factories. They are not registered by AppModule or shipped as runtime authorization.

**Local setup.** Use main's Node.js 24, database setup, seed and Compose instructions. From `backend/`, run `npm ci`, configure database credentials in the root `.env`, then run `npm run db:setup` and `npm run start:dev`. This PR adds only `MATERIAL_MAX_BYTES` and `MATERIAL_ALLOWED_EXTENSIONS` to configuration/Compose. It retains main's non-root Docker image, health check and separate PostgreSQL credentials. Auth configuration will arrive with feature 002.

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

The test commands **reset and seed `TEST_DATABASE_URL`**, which must name a database ending in `_test`. Main's unit coverage threshold remains unchanged. `test:coverage` additionally runs the unit and API suites together and checks at least 80% statements for MaterialsService and LocalVolumeStorage. API tests use real PostgreSQL, a test-only feature-002 adapter and temporary storage. The original SQL smoke suite remains in the database workflow; run it with `psql -v ON_ERROR_STOP=1 -f database/tests/smoke_test.sql` on a clean schema from the repository root.

Tests are consolidated into `backend/test/materials/materials.api-spec.ts` with transactional service cases in `backend/src/materials/materials.service.spec.ts`; this replaces the planned distribution across several smaller API test files. DTO classes are grouped in `backend/src/materials/dto/materials.dto.ts`. These organization choices preserve the contract and test scenarios.

**Team handoff.** The materials frontend remains a separate teammate's branch. It needs the student response adaptation above plus its outstanding page/dialog tests. Material-update notifications belong to feature 011. Browser journeys, usability timings, Trello decisions, human review and merging into main remain team acceptance work and are not represented as completed automated checks.

**Pending Product Owner decision.** The spec's external-link edge case accepts `allowDownload=false`, while the API contract and the recorded decision of 13 Nov refuse it. The implementation retains the contract's 409 `download_required`; the Product Owner must reconcile the spec. That same code is now documented for switching a view-only publication to a non-inline version.
