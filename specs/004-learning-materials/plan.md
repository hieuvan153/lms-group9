# Implementation Plan: Learning materials

**Branch**: `004-learning-materials` | **Date**: 2026-11-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/004-learning-materials/spec.md`

## Summary

Fill the module `materials` with the design classes of Class Diagram 4b (`MaterialsController`, `MaterialsService`, `FileStorage`, `LocalVolumeStorage`) and the messages of Sequence Diagram 3: materials and versions (file up to 50 MB of the allowed types, or a link), publication per class with release window and download flag, version switch with history, hide and show, and student access including direct links. Every read of a publication goes through `ClassPolicy.canViewMaterial` (feature 002); files are stored in the `material-files` volume and served only through the API. The client gets the students' materials page (UI 3), the lecturers' publish page (UI 5) and the Admin's syllabus page.

## Technical Context

**Language/Version**: TypeScript on Node.js 24 LTS (as feature 001)

**Primary Dependencies**: from 001 and 002; no new package. Uploads use the multer integration of `@nestjs/platform-express` with disk storage.

**Storage**: PostgreSQL 18: tables `materials`, `material_versions`, `material_publications`, `material_publication_versions`, `audit_logs`; read: `courses`, `classes`, `users`. Files in the named volume `material-files` (`FILES_DIR`), created by feature 001.

**Testing**: Jest unit tests beside the code, Supertest API tests in `backend/test/materials`, Vitest with React Testing Library for the unit tests of the client, beside the code; Playwright journeys in `e2e/tests`

**Target Platform**: as feature 001

**Project Type**: Web application (API + client)

**Performance Goals**: materials page of a class within 3 seconds (NFR1); a 50 MB upload is streamed to disk, never held in memory

**Constraints**: module `materials` may depend on `classes`, `notifications`, `auth`, `policy`, `prisma` (Architecture 3.3); it uses `auth`, `policy` and `prisma` only. No direct link to a file; server clock decides the release window; no schema change.

**Scale/Scope**: 15 endpoints, 3 pages with 6 dialogs, 69 tasks

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Result |
|---|---|
| I. Requirements come first | Pass. Implements US-2.1 to US-2.3, UC-3, UC-5 to UC-10, UC-19, BR2, BR3, BR16. The one `[NEEDS CLARIFICATION]` of the draft (Admin and class materials) was decided on 13 Nov 2026; none remains. |
| II. The database guards data, the application guards access | Pass. "Same course", "closed class does not publish", "end after release", "one publication per class and material", "version belongs to the material" and "history in sync" are left to the rules listed below. The service adds who may act, the file checks, and the closed-class refusals of SRS assumption 4 that the database does not have (place, move, switch, hide). |
| III. Simplicity first | Pass. No new dependency. Type check by file ending, no content sniffing library. One storage interface with one implementation, as the class diagram draws it; no cloud adapter, no thumbnail, no virus scan, no preview conversion. |
| IV. Think before coding | Pass. Assumptions in the spec; additions to the diagram in "Design decisions". |
| V. Surgical changes | Pass. Outside `materials` only: `env.ts` and `.env.example` (two settings), `rule-messages.ts`, one link in `features/classes/CoursesPage.tsx`. |
| VI. Goal-driven, test-first work | Pass. Every scenario maps to a test at the end of tasks.md; the decision table of the test plan is one API test file. |

Re-check after design: no violation.

## Project Structure

### Documentation (this feature)

```text
specs/004-learning-materials/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md, tasks.md
├── contracts/api.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
.env.example                               CHANGED: MATERIAL_MAX_BYTES, MATERIAL_ALLOWED_EXTENSIONS
backend/
├── src/
│   ├── config/env.ts                      CHANGED: the two settings
│   ├── prisma/rule-messages.ts            CHANGED: messages for the rule ids of this feature
│   └── materials/
│       ├── materials.module.ts            CHANGED: imports AuthModule, PolicyModule; provides FileStorage → LocalVolumeStorage
│       ├── materials.controller.ts        MaterialsController
│       ├── materials.service.ts           MaterialsService
│       ├── file-storage.ts                FileStorage (interface), StoredFile, FILE_STORAGE token
│       ├── local-volume-storage.ts        LocalVolumeStorage
│       ├── file-types.ts                  allowed endings, MIME map, inline set, storage key builder
│       ├── upload.interceptor.ts          multer options: disk temp folder, size limit, ending filter
│       ├── publication-view.ts            maps rows to the response objects; computes `visibility`
│       ├── dto/                           create-material, upload-version, place-material, publish-material,
│       │                                  update-publication, switch-version
│       └── *.spec.ts
└── test/materials/
    ├── upload-files.ts                    builds test files in a temp folder (1 MB PDF, .exe, exact and over the limit)
    ├── materials.api-spec.ts, versions.api-spec.ts, syllabus.api-spec.ts
    ├── publish.api-spec.ts, placement.api-spec.ts, switch-hide-show.api-spec.ts, closed-class.api-spec.ts
    ├── access-decision-table.api-spec.ts, file-download.api-spec.ts, audit.api-spec.ts
frontend/src/
├── features/classes/CoursesPage.tsx       CHANGED: link "Syllabus" per course (plain link, no import)
└── features/materials/
    ├── routes.tsx                         CHANGED: `classRoutes` entry "Materials"; direct-link route; syllabus route
    ├── api.ts                             data hooks and types
    ├── ClassMaterialsTab.tsx              picks the student or the lecturer page by `myRole`
    ├── ClassMaterialsPage.tsx             ClassMaterialsPage (UI 3)
    ├── MaterialLinkPage.tsx               one publication opened by its address
    ├── PublishMaterialPage.tsx            PublishMaterialPage (UI 5)
    ├── UploadDialog.tsx                   new material or new version: file or link, change note
    ├── PublishDialog.tsx, PlaceDialog.tsx, ChangeVersionDialog.tsx, ConditionsDialog.tsx, HistoryDialog.tsx
    ├── SyllabusPage.tsx                   Admin: syllabus materials of a course
    └── *.test.tsx                         client unit tests next to the screen they test (tasks T067 to T069)
e2e/
├── fixtures/files/                        week1-v3.pdf, setup.exe, notes.docx (written by e2e/fixtures/build-files.mjs, not committed)
└── tests/materials-upload.spec.ts, materials-publish.spec.ts, materials-student.spec.ts
```

**Structure Decision**: everything inside the existing module `materials` and the client folder `features/materials`. The module reads `classes` and `courses` rows through `PrismaService` (allowed: one owner writes, others read), so its backend needs features 001 and 002 only; the client tab needs the class page frame of feature 003.

Implementation organization (review revision, 19 Nov 2026): DTOs are grouped in `dto/materials.dto.ts`; API cases, scenario/session helpers and the test-only feature-002 adapter live in `test/materials/`, on top of main's unchanged shared factories. The branch is rebased on the merged skeleton and retains its workflow, Docker/Compose safeguards, database clock, transaction/error helpers, pagination and response handling. Only material rule messages and upload settings extend those shared files. Session/CSRF/ClassPolicy implementations remain with feature 002. Materials declares an adapter interface and fails closed with 503 until the feature-002 owner wires it. Upload access is checked by a guard before any upload is stored. See `docs/api/learning-materials.md` for the integration contract.

[NEEDS CLARIFICATION: Product Owner to reconcile the external-link edge case in spec.md (accept download off) with the API contract and 13 Nov decision (refuse with download_required). The implementation keeps the existing API contract pending that decision.]

## Design decisions

### D1. Design classes

Names and operations as in the table of `docs/design/class-diagram.md`.

| Class | Operations of the diagram | Added (not drawn; same pattern) |
|---|---|---|
| `ClassMaterialsPage` | `load()`, `openMaterial(publicationId)` | – |
| `PublishMaterialPage` | `publish(versionId, unit, releaseAt)`, `switchVersion(versionId)`, `hide()` | `show()`, `place(materialId, unit)`, `uploadVersion(file, note)` |
| `MaterialsController` | `createMaterial(courseId, dto)`, `uploadVersion(materialId, file, note)`, `publish(classId, dto)`, `switchVersion(publicationId, versionId)`, `hide(publicationId)`, `listForClass(classId)`, `download(publicationId)` | `listForCourse`, `getMaterial`, `downloadVersion`, `place`, `getPublication`, `updatePublication`, `show`, `history` |
| `MaterialsService` | `createMaterial(courseId, dto, actor)`, `addVersion(materialId, file, note)`, `publish(classId, dto, actor)`, `switchVersion(publicationId, versionId, actor)`, `hide(publicationId, actor)`, `listReleased(classId, user)`, `openFile(publicationId, user)` | `listForCourse(courseId, user)`, `getMaterial(materialId, user)`, `openVersionFile(versionId, user)`, `place(classId, dto, actor)`, `updatePublication(publicationId, dto, actor)`, `show(publicationId, actor)`, `listForClass(classId, user)`, `getPublication(publicationId, user)`, `history(publicationId, user)` |
| `FileStorage` | `save(key, content): StoredFile`, `read(key): FileStream`, `delete(key)` | – |
| `LocalVolumeStorage` | the same three; attribute `rootDir` | – |

Deviations: `addVersion` also takes the acting user (for `created_by`) and accepts a link instead of a file; `openFile` takes a third argument `download: boolean`. The additions cover UC-7 (place), UC-8 alternative 1a (show), F2.3 "update" (release conditions), UC-19 (syllabus) and the lists the screens need.

### D2. Who may call what

| Action | Allowed |
|---|---|
| List course materials, open a material, open any version file | `ClassPolicy.isTeachingCourse(user, courseId)` (holds LECTURER and teaches a class of the course). Admin: only materials with `category = 'syllabus'` |
| Create material, add version | The same lecturers. Admin: only create with `category = 'syllabus'` and add versions to a syllabus |
| Place, move (chapter, week, order) | `ClassPolicy.classRoleOf(user, classId)` is `responsible` or `supporting` |
| Publish, show, hide, switch version, change release conditions | `ClassPolicy.isResponsibleLecturer(user, classId)` |
| List class publications | `classRoleOf` not null: lecturers get every entry, students the released ones |
| Open a publication, its file, its history | `ClassPolicy.canViewMaterial(user, publication)`; history only for lecturers of the class |

Every refusal is `notAllowed()` (403), also when the id does not exist. 404 is answered only where the caller is allowed to know the resource (for example an Admin asking for an unknown course's syllabus, or an allowed user asking for the file of a link version).

### D3. Files

- **Settings**: `MATERIAL_MAX_BYTES` (default 52428800) and `MATERIAL_ALLOWED_EXTENSIONS` (default `pdf,doc,docx,ppt,pptx,xls,xlsx,png,jpg,jpeg,gif,webp,zip`).
- **`file-types.ts`**: the ending of a file name (after the last dot, lower case); `isAllowed(ending)`; the MIME type of each ending from a fixed table (unknown ending in the configured list → `application/octet-stream`); the inline set `pdf, png, jpg, jpeg, gif, webp`; `storageKey(materialId, ending)` = `materials/<materialId>/<random uuid>.<ending>`.
- **Upload** (`upload.interceptor.ts`): multer disk storage into `<FILES_DIR>/tmp`; `limits.fileSize = MATERIAL_MAX_BYTES`, one file, part name `file`. The file filter rejects a name whose ending is not allowed as soon as the part's header arrives, before the content is read → 422 `file_type_not_allowed`. Exceeding the size aborts the stream → 413 `file_too_large`; multer removes the partial temp file. This is "refused before the upload completes".
- **`FileStorage.save(key, content)`**: `content` is the path of the uploaded temp file; `LocalVolumeStorage` creates the folder under `rootDir` (= `FILES_DIR`) and renames the temp file to the key (same volume, so it is a move, not a copy). Returns `StoredFile { key, sizeBytes }`. `read(key)` returns a read stream; `delete(key)` removes the file and ignores a missing one. Keys are generated, never taken from user input, and `LocalVolumeStorage` refuses a key that resolves outside `rootDir`.
- **Order of writes** (Architecture 6.1: a file without a row is harmless, a row without a file is a broken download): save the file, then insert the row in a transaction; when the transaction fails, `delete(key)`. A temp file is always removed in a `finally` block.
- **Serving** (`openFile`, `openVersionFile`): a `StreamableFile` with `Content-Type` from the table, `Content-Length`, `Content-Disposition` `inline` or `attachment` with the original file name (encoded for non-ASCII names), `X-Content-Type-Options: nosniff` and `Cache-Control: private, no-store`.

### D4. Materials and versions (`MaterialsService`)

- `createMaterial(courseId, dto, actor)`: permission (D2); exactly one of file and `externalUrl` (else 400); for a file: `save`; then one transaction: insert `materials` (`created_by`), insert `material_versions` with `version_no = 1` (file columns, or `external_url`).
- `addVersion(materialId, file | externalUrl, note, actor)`: permission by the material's course; for a file: `save`; one transaction: lock the material row (`SELECT … FOR UPDATE` through `tx.$queryRaw`), read the highest `version_no`, insert the next one with `change_note`. The lock makes two simultaneous uploads take consecutive numbers instead of colliding on `uq_material_versions_no`.
- A version row is never updated (`material_versions_immutable`).
- `listForCourse(courseId, user)`: materials of the course with the newest version and the number of versions; for an Admin only syllabus materials. `getMaterial`: the material with all versions, newest first.

### D5. Publication (`MaterialsService`)

All writes inside `prisma.transaction`; times from `DbClock`; each writes its audit row.

- `place(classId, dto, actor)`: class `closed` → 409 `class_closed`; insert `material_publications` with `status = 'draft'`, `material_version_id` = the newest version of the material, the unit and order; insert the first `material_publication_versions` row (`note` "Placed"), which the deferred rule `material_publications_history_in_sync` requires for every new publication. The database refuses a material of another course (`material_publications_same_course`) and a second entry for the same material (`uq_material_publications_class_material`).
- `publish(classId, dto, actor)`: look up the publication of `(classId, dto.materialId)`.
  - None: insert with `status = 'published'`, the chosen version, unit, order, `release_at`, `available_until`, `allow_download`, `published_by = actor.id`, `published_at = now`; insert the history row (`note` "Published").
  - `draft` or `hidden`: update the same fields and set `status = 'published'`, `published_by`, `published_at`; when the version differs from the stored one, insert a history row.
  - `published`: 409 `already_published`.
  - The database refuses: another course (`material_publications_same_course`), a closed class (`material_publications_class_closed`), end not after release (`ck_material_publications_window`), a version of another material (`fk_material_publications_version`).
- `updatePublication(publicationId, dto, actor)`: class `closed` → 409 `class_closed`. `unitType`, `unitNo`, `sortOrder`: any lecturer of the class. `releaseAt`, `availableUntil`, `allowDownload`: responsible lecturer only, otherwise `notAllowed()`. `ck_material_publications_window` decides the window.
- `switchVersion(publicationId, versionId, actor)`: class `closed` → 409 `class_closed`; `status` ≠ `published` → 409 `publication_not_published`; same version → 409 `version_unchanged`; update `material_version_id` and `updated_at`, insert the history row with the optional note. The composite foreign key refuses a version of another material.
- `hide(publicationId, actor)`: class `closed` → 409 `class_closed`; `status` ≠ `published` → 409 `publication_not_published`; set `hidden`.
- `show(publicationId, actor)`: `status` ≠ `hidden` → 409 `publication_not_hidden`; set `published`. The database refuses in a closed class (`material_publications_class_closed`).
- `visibility` (computed in `publication-view.ts` with `DbClock`, for lecturers): `draft`; `hidden`; for `published`: `scheduled` when `release_at > now`, `expired` when `available_until <= now`, else `shown`.

### D6. Student access (`MaterialsService`)

- `listReleased(classId, user)`: `status = 'published'` and (`release_at` is null or `release_at <= now`) and (`available_until` is null or `available_until > now`), ordered by `unit_type`, `unit_no`, `sort_order`, title. The same condition as `ClassPolicy.canViewMaterial`, written as a query filter.
- `getPublication(publicationId, user)` and `openFile(publicationId, user, download)`: load the publication with its version; when it does not exist or `canViewMaterial` is false → `notAllowed()`. Then for `openFile`:

| Caller | Version | `download` | Result |
|---|---|---|---|
| any allowed | external link | – | 404 `not_found` (the client opens `externalUrl` from the publication object instead) |
| lecturer of the class | file | false | inline when the ending is in the inline set, else attachment |
| lecturer of the class | file | true | attachment |
| student | file, `allow_download` true | false | inline when the ending is in the inline set, else attachment |
| student | file, `allow_download` true | true | attachment |
| student | file, `allow_download` false | false | inline when the ending is in the inline set, else `notAllowed()` |
| student | file, `allow_download` false | true | `notAllowed()` |

- Students never get a version id; the file of a publication is always the one of `material_version_id` at the time of the request.

### D7. Client

- `ClassMaterialsTab` is the element of the `classRoutes` entry `{ path: 'materials', label: 'Materials', visible: myRole !== null }`: students get `ClassMaterialsPage`, lecturers `PublishMaterialPage`.
- `ClassMaterialsPage` (UI 3): groups "Chapter n" / "Week n" in order; per entry title, category, file type and size; "Open" (PDF, image; new tab on `/api/publications/:id/file`), "Download" (`?download=1`; not shown with "View only"), "Open link" (new tab, `rel="noopener noreferrer"`); label "View only"; empty state "No materials have been released yet."; read-only notice from the class frame.
- `MaterialLinkPage` at `/classes/:classId/materials/:publicationId`: loads the publication; shows the same entry with its actions, or "Not allowed".
- `PublishMaterialPage` (UI 5): table of the course's materials joined in the browser with the class's publications: title, newest version, version in this class with chapter or week, order and release time, state label (Shown, Scheduled, Expired, Hidden, Draft, Not placed). Actions: "New material", "Upload version", "Place" (all lecturers); "Publish" / "Hide" / "Show", "Change version", "Release settings" (responsible lecturer only; not rendered for others); "History". All write actions are hidden in a closed class.
- `PublishDialog` (UI 5 notes 6, 7): version, chapter or week with number, order, release time and end time (optional, local time, sent as ISO with offset), "Allow download" (ticked by default). The box can be unticked only when the chosen version is a PDF file or an image; for every other file and for a link it is disabled and stays ticked (decided 13 Nov 2026). The same rule holds for "Allow download" in `ConditionsDialog`.
- `UploadDialog` (UI 5 note 5): file or link, change note; checks the ending and the size in the browser before sending, and shows the server message of a 413 or 422 in place.
- `SyllabusPage` at `/admin/courses/:courseId/syllabus`: syllabus materials with their versions; "Upload syllabus" (title, file or link) and "New version".

### D8. Audit rows

`entity_type = 'material_publication'`, written in the same transaction:

| `action` | Data |
|---|---|
| `publication.publish` | old `{ status }` or null → new `{ status: 'published', material_version_id, release_at, available_until, allow_download }` |
| `publication.switch_version` | old `{ material_version_id }` → new `{ material_version_id }`, `reason` = the note |
| `publication.hide`, `publication.show` | old `{ status }` → new `{ status }` |
| `publication.update` | old and new of the changed release conditions |

Placing and moving a draft entry and uploading versions are not audited (NFR7 lists publication changes; versions carry their own `created_by` and `created_at`).

## Database rules and API errors

Raised by the database, mapped by feature 001 to 409 with `error.code` = rule id; this feature adds the messages:

| Rule id | Raised by | Message |
|---|---|---|
| `material_publications_same_course` | place, publish | "Only materials of this class's course can be used in the class." |
| `material_publications_class_closed` | publish, show | "The class is closed. Nothing new can be published." |
| `ck_material_publications_window` | publish, update | "The end time must be after the release time." |
| `uq_material_publications_class_material` | place | "This material already has an entry in the class." |
| `fk_material_publications_version` | publish, switch version | "The version does not belong to this material." |
| `material_publication_versions_same_material` | publish, switch version (second fence) | "The version does not belong to this material." |

Must never surface (a defect if they do): `material_publications_history_in_sync`, `material_publication_versions_append_only`, `material_publications_immutable`, `material_publications_no_delete`, `materials_immutable`, `material_versions_immutable`, `uq_material_versions_no`, `uq_material_versions_storage`, `ck_material_versions_source`, `ck_material_versions_file`, `ck_material_versions_url`, `ck_material_versions_size`, `ck_material_publications_published`, `ck_material_publications_unit_no` (the DTOs and the service order prevent them).

Errors raised by the application:

| Status | Code | When |
|---|---|---|
| 403 | `not_allowed` | any permission or visibility refusal, also for unknown ids |
| 404 | `not_found` | unknown id for a caller who may see the resource; file of a link version |
| 400 | `validation_failed` | DTO rule; both or neither of file and link |
| 409 | `class_closed` | place, move, switch, hide or change conditions in a closed class |
| 409 | `already_published` | publish a material that is already published in the class |
| 409 | `publication_not_published` | switch or hide an entry that is not published |
| 409 | `publication_not_hidden` | show an entry that is not hidden |
| 409 | `version_unchanged` | switch to the version that is already published |
| 409 | `download_required` | `allowDownload` false for a version that is not a PDF file or an image (decided 13 Nov 2026) |
| 413 | `file_too_large` | file over `MATERIAL_MAX_BYTES` |
| 422 | `file_type_not_allowed` | file ending not in `MATERIAL_ALLOWED_EXTENSIONS` |

## Test approach

| Level | What | Where |
|---|---|---|
| Unit | `file-types.ts` (endings, MIME table, inline set, key builder); `LocalVolumeStorage` (save, read, delete, key outside the root refused) in a temp folder; `publication-view.ts` (`visibility` at the boundaries with a fixed clock); `MaterialsService` version numbering and the publish branches (real database) | `backend/src/materials/*.spec.ts` |
| API | every endpoint: allowed case and refused case per role (responsible lecturer, supporting lecturer, lecturer of another class, student enrolled, student not enrolled, Admin, no session); file type and size boundaries (T-2.1-4, T-2.1-5); the decision table R1 to R7 with `DbClock` overridden (T-2.3-5 to T-2.3-7); closed class; history and audit rows; response headers of the file | `backend/test/materials/*.api-spec.ts` |
| Client unit | `UploadDialog` (file ending, size limit, link, exactly one of file and link, server message); `PublishDialog` ("Allow download" only for PDF and images, end time after release time, times as ISO with offset); `PublishMaterialPage` (state label, actions by state, role and closed class); `ClassMaterialsPage` and `MaterialLinkPage` (grouping, actions by file kind and download flag, "View only", "Not allowed") | `frontend/src/features/materials/*.test.tsx` |
| System | T-2.1-1 to T-2.1-3, T-2.2-1 to T-2.2-4, T-2.3-1 to T-2.3-4, T-2.3-8, T-2.3-9, the material halves of T-1.5-1, T-1.5-3 and T-1.2-4 | `e2e/tests/materials-*.spec.ts` |
| Manual | PDF and image open in Chrome, Edge and Firefox; SC-001 and SC-002 with a stopwatch | quickstart.md |

Tests build their own course, class, lecturers, students, materials and publications with the factories of feature 001; `FILES_DIR` is a temporary folder per test run. The two 50 MB files are created in that folder by `backend/test/materials/upload-files.ts` and deleted afterwards.

Client unit tests (Vitest and React Testing Library, set up by feature 001; decided 14 Nov 2026) are written before the client code of each story (tasks T067 to T069), replace `shared/api/http` with `vi.mock`, and cover client logic only; the journeys of a whole screen stay with Playwright.

## Complexity Tracking

No violation of the constitution; nothing to justify.

## Open questions

1. **Admin and class materials** (spec, story 3 scenario 16). Implemented: refused, in `ClassPolicy.canViewMaterial`. If the answer is "allowed", that function and the class list get an Admin branch.
2. **Lecturers and hidden or unreleased publications** (test plan 5.3, R6): implemented as allowed; to be confirmed.
3. **"View only" for a file the browser cannot show**: accepted with a warning; students cannot open it. The Product Owner may prefer to refuse such a publication.
4. **Notifications on publication** (BR20, Architecture `materials → notifications`): not built here. Feature 011 adds the call in `publish` and `switchVersion`.
5. **Switching the version in a closed class**: the Database Design notes that the database allows it and "the service must refuse if the team wants to forbid it". SRS assumption 4 forbids it; the service refuses. If assumption 4 is not confirmed, three checks are removed.
6. **Content check of uploads**: only the file ending is checked. If the team wants the content inspected, a library must be chosen and justified.

## Decisions of 13 Nov 2026

From `Questions_Human.md` (B11 to B15). One answer changes the design:

- **"View only" (open question 3).** `allowDownload = false` is accepted only when the published version is a file whose ending is in the inline set (PDF and images). In `MaterialsService.publish`, `updatePublication` and `switchVersion`: any other file, or an external link, with `allowDownload` false → 409 `download_required`; switching a view-only publication to such a version is refused until the lecturer allows download. `PublishMaterialPage` hides or disables the option for these versions. The two rows of the download table with `allow_download` false now apply to inline files only.

Answered as assumed, no change: open questions 1 (Admin refused), 2 (lecturers see hidden and unreleased publications), 5 (no version switch in a closed class), 6 (file ending only).

## Decisions of 14 Nov 2026

From `Questions_Human.md`, section E:

- **Client unit tests (E8).** The client code of every story gets unit tests with Vitest and React Testing Library (set up by feature 001; run with `npm test` in `frontend/`). New tasks, each placed before the client tasks of its story: T067 (story 1), T068 (story 2), T069 (story 3). T068 tests the rule of 13 Nov 2026 in the publish form: download can be switched off only for PDF files and images. No change to the API or the data model.
- **Error status of a business rule (E3): 409 with the rule id.** Confirmed; the tables above already follow it. The one 422 of this feature, `file_type_not_allowed`, is the case "a file's content is invalid" of `specs/README.md` (a file of a type that is not allowed), not a business rule, and stays.
