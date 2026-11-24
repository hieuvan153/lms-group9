---

description: "Task list for feature 004 Learning materials"
---

# Tasks: Learning materials

**Input**: Design documents from `/specs/004-learning-materials/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.md, quickstart.md

**Depends on**: 001 (skeleton, `PrismaService.transaction`, `DbClock`, envelope, `FILES_DIR` and the `material-files` volume, seed with M1 to M3, factories `createMaterial` and `createPublication`) and 002 (guards, `@CurrentUser`, `ClassPolicy.classRoleOf` / `isResponsibleLecturer` / `isTeachingCourse` / `canViewMaterial`, `loginAs`). The client tasks T046 to T048 and the journeys also need the class page frame of 003 (its tasks T029, T030); the backend of this feature does not need 003.

**Tests**: required (Constitution VI). In every story the tests are written first and must fail before the implementation.

**Organization**: one phase per user story of spec.md: US1 materials and versions (US-2.1), US2 publish to a class (US-2.2), US3 student access (US-2.3).

## Format: `- [ ] T000 [P] [US0] Description with file path → verify: how`

- **[P]**: can run in parallel with its neighbours
- Every task is half a day or less for one person
- The title of every new test starts with the id of the criterion it proves (`specs/README.md`, "Traceability"), for example `it('AC-004-US1-01 …', …)`. The ids of a test file are the rows of the table "Acceptance scenarios and their tests" at the end of this file that name the file; a test that proves several criteria carries each id. A test file that is renamed or merged is corrected in that table in the same pull request
- API tests build their own course, class, lecturers (responsible, supporting, one of another class), students (enrolled, not enrolled), materials and publications with `backend/test/helpers/factories.ts`; `FILES_DIR` is a temporary folder of the test run

## Suggested split

| Person | Tasks |
|---|---|
| Backend developer | T001–T008, T010–T014, T016–T020, T026–T030, T032–T037, T044–T045, T049–T052, T057, T061, T064–T065 |
| Frontend developer | T009, T021–T025, T038–T043, T053–T055, T059, T066–T069 |
| Tester | T015, T031, T046–T048, T056, T058, T060, T062–T063 |

The tester writes the Playwright journeys and the decision-table test from test plan section 5.3; the backend developer reviews them.

Implementation note (review revision, 21 Nov 2026): backend API cases are consolidated in `backend/test/materials/materials.api-spec.ts`, with transactional service cases beside the service. DTOs are grouped in `dto/materials.dto.ts`. The cases and class names still trace to the task ids. Main's shared infrastructure/factories are retained; material scenario helpers are under `test/materials/`. Feature 002 is now merged and wired through its global session/CSRF guards, CurrentUser and ClassPolicy (T080). Duplicate fixture authentication/policy and cookie-signing code is removed. Completed implementation entries do not claim browser acceptance or T061's team decisions. See `docs/api/learning-materials.md` and the verification record.

---

## Phase 1: Setup (Shared Infrastructure)

- [x] T001 Add `MATERIAL_MAX_BYTES` (default 52428800) and `MATERIAL_ALLOWED_EXTENSIONS` (default `pdf,doc,docx,ppt,pptx,xls,xlsx,png,jpg,jpeg,gif,webp,zip`) to `backend/src/config/env.ts`, `.env.example` and the `api` service of `docker-compose.yml` → verify: `npm test -- env` passes with the defaults and with a changed list
- [x] T002 Wire `backend/src/materials/materials.module.ts`: import `AuthModule` and `PolicyModule`, declare `MaterialsController` and `MaterialsService` as empty classes, provide the token `FILE_STORAGE` with `LocalVolumeStorage` → verify: the application starts; the tests of features 001 and 002 still pass
- [x] T003 [P] Add the six messages of plan.md "Database rules and API errors" to `backend/src/prisma/rule-messages.ts` → verify: the unit test of `rule-messages.ts` lists the six ids

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: file handling and shared view code used by all three stories

- [x] T004 [P] Write the failing unit test `backend/src/materials/file-types.spec.ts` (ending of `Report.Final.PDF` is `pdf`; `setup.exe`, a name without a dot and `archive.tar.gz` are not allowed; MIME type per ending as in data-model.md section 3; inline set is exactly pdf, png, jpg, jpeg, gif, webp; `storageKey(materialId, 'pdf')` matches `materials/<materialId>/<uuid>.pdf`; a changed `MATERIAL_ALLOWED_EXTENSIONS` is respected) and then `backend/src/materials/file-types.ts` → verify: the test passes
- [x] T005 [P] Write the failing unit test `backend/src/materials/local-volume-storage.spec.ts` on a temporary folder (`save` moves the temp file to the key and returns its size; `read` streams the same bytes; `delete` removes it and ignores a missing key; a key containing `..` is refused) and then `backend/src/materials/file-storage.ts` (interface `FileStorage`, `StoredFile`, token) and `backend/src/materials/local-volume-storage.ts` (`rootDir` = `FILES_DIR`) → verify: the test passes
- [x] T006 Write `backend/src/materials/upload.interceptor.ts`: multer disk storage into `<FILES_DIR>/tmp` (created at start), part name `file`, one file, `limits.fileSize` = `MATERIAL_MAX_BYTES`, file filter that refuses a not allowed ending with `unprocessable('file_type_not_allowed', 'This file type is not allowed.')` → verify: used by T011; `npm run typecheck`
- [x] T007 [P] Write `backend/test/materials/upload-files.ts`: builders that create in the temp folder a 1 MB PDF, a 1 MB `setup.exe` of dummy bytes, a small `.docx`, a PNG, a PDF of exactly `MATERIAL_MAX_BYTES` and one of `MATERIAL_MAX_BYTES + 1` bytes, and remove them after the run → verify: a scratch test checks the two sizes with `fs.stat`
- [x] T008 [P] Write the failing unit test `backend/src/materials/publication-view.spec.ts` for `visibility` with a fixed now: `draft` → `draft`; `hidden` → `hidden`; published with `release_at` = now + 1 s → `scheduled`; `release_at` = now → `shown`; no window → `shown`; `available_until` = now → `expired`; `available_until` = now + 1 s → `shown`; and then `backend/src/materials/publication-view.ts` (the mappers to MaterialVersion, Material, Publication, ReleasedMaterial, HistoryEntry of contracts/api.md and `visibility`) → verify: the test passes
- [ ] T009 [P] Create `frontend/src/features/materials/api.ts` with the types of contracts/api.md and no hooks yet; add to `frontend/src/features/materials/routes.tsx` the `classRoutes` entry `{ path: 'materials', label: 'Materials', visible: myRole !== null }` with a placeholder element `ClassMaterialsTab.tsx` → verify: as S1 and as L1 the class page shows the tab "Materials"; as Admin it does not
- [x] T010 [P] Write `e2e/fixtures/build-files.mjs` (writes `week1-v3.pdf` of 1 MB, `setup.exe` of 1 MB dummy bytes, `notes.docx` into `e2e/fixtures/files/`, which is ignored by git) → verify: `node fixtures/build-files.mjs` in `e2e/` creates the three files

**Checkpoint**: files can be stored and read; stories can start

---

## Phase 3: User Story 1 - Create materials and upload versions (Priority: P1) MVP

**Goal**: US-2.1, UC-5, UC-6, UC-19

**Independent Test**: quickstart.md part A

### Tests for User Story 1

- [x] T011 [P] [US1] Write `backend/test/materials/materials.api-spec.ts`: a course lecturer creates a material with a 1 MB PDF → 201, `versions[0].versionNo` 1, `kind` `file`, `mimeType` `application/pdf`, the file exists under `FILES_DIR` at its `storage_key`; with `externalUrl` `https://example.org/reading` → 201, `kind` `link`, no file stored; `setup.exe` → 422 `file_type_not_allowed`; missing title, both file and link, neither, `ftp://…`, plain text as link → 400; after each refusal no `materials` row, no file under `materials/` and an empty `tmp` folder; list and detail show the material; a lecturer of another course, a lecturer without assignment, an enrolled student → 403 on create, list and detail; no session → 401; a random course id as lecturer → 403 → verify: fails with 404
- [x] T012 [P] [US1] Write `backend/test/materials/versions.api-spec.ts`: a second course lecturer (supporting) uploads a version with `changeNote` "Fix typo" → 201 `versionNo` 2 (then 3), earlier versions byte-identical in the database; a link version → 201; a file of exactly `MATERIAL_MAX_BYTES` → 201 (T-2.1-4); a file of `MATERIAL_MAX_BYTES + 1` → 413 `file_too_large`, no version row, no stored file, empty `tmp` (T-2.1-5); `setup.exe` → 422, no version; two uploads sent at the same time → both 201 with consecutive numbers; `GET /api/material-versions/:id/file` as course lecturer → 200 with the bytes of that version, for an old version too; for a link version → 404; as student or as lecturer of another course → 403 → verify: fails with 404
- [x] T013 [P] [US1] Write `backend/test/materials/syllabus.api-spec.ts`: A1 creates a material with `category` `syllabus` in a course → 201; adds a version with a change note → 201 `versionNo` 2; lists the course's materials → only syllabus materials; opens a syllabus version file → 200; A1 with `category` `lecture` → 403; A1 adds a version to a lecture material → 403; A1 opens a lecture version file → 403; A1 with a random course id → 404 → verify: fails with 404
- [x] T014 [P] [US1] Write `backend/src/materials/materials.service.spec.ts`, part "versions": `addVersion` numbers 1, 2, 3 per material and independently per material; when the insert fails after `save` (forced by a too long `file_name`) the stored file is deleted → verify: fails because the service is empty
- [ ] T015 [P] [US1] Write `e2e/tests/materials-upload.spec.ts`: T-2.1-1 (L2 uploads `week1-v3.pdf` with "Fix typo": version 3 listed, versions 1 and 2 still listed), T-2.1-2 (`setup.exe` refused in the dialog), T-2.1-3 first half (L1 creates "Reading list" with a link) → verify: fails (no page)

### Backend for User Story 1

- [x] T016 [US1] Write `backend/src/materials/dto/create-material.dto.ts` (`title` 1–200 after trimming; `category` optional, one of the five values, default `lecture`; `description` optional, at most 2000; `externalUrl` optional, `http`/`https` URL, at most 2048) and `upload-version.dto.ts` (`changeNote` optional, at most 1000; `externalUrl` as above) → verify: `npm run typecheck`
- [x] T017 [US1] Write `createMaterial(courseId, dto, file, actor)` in `backend/src/materials/materials.service.ts` (plan.md D2 and D4: permission by `isTeachingCourse` or Admin with `syllabus`; exactly one of file and link; `FileStorage.save` then one transaction inserting `materials` and version 1; `delete` on failure; temp file removed in `finally`) → verify: the create cases of T011 and T013 pass once T020 exists
- [x] T018 [US1] Write `addVersion(materialId, file, externalUrl, note, actor)` in `backend/src/materials/materials.service.ts` (permission by the material's course; row lock `SELECT … FOR UPDATE` on the material; next `version_no`; same file order as T017) → verify: T014 passes
- [x] T019 [US1] Write `listForCourse(courseId, user, filter)`, `getMaterial(materialId, user)` and `openVersionFile(versionId, user, download)` in `backend/src/materials/materials.service.ts` (Admin sees syllabus only; file answer with the headers of contracts/api.md; link version → 404) → verify: unit case in `materials.service.spec.ts` for the Admin filter passes
- [x] T020 [US1] Write in `backend/src/materials/materials.controller.ts` the routes `GET` and `POST /api/courses/:courseId/materials` (`createMaterial`, with the upload interceptor), `GET /api/materials/:materialId`, `POST /api/materials/:materialId/versions` (`uploadVersion`, with the upload interceptor), `GET /api/material-versions/:versionId/file` → verify: T011, T012 and T013 pass

### Frontend for User Story 1

- [ ] T067 [P] [US1] Write the client unit tests of story 1 (Vitest and React Testing Library from feature 001, `renderWithProviders`, `shared/api/http` replaced by `vi.mock`). `frontend/src/features/materials/UploadDialog.test.tsx`: for a new material a missing title marks the field and sends nothing; in the mode "File" a file named `setup.exe` shows "This file type is not allowed." and sends nothing; a `File` whose `size` is stubbed to 52,428,801 shows the size message and sends nothing, one of exactly 52,428,800 is sent; the request is multipart with the text fields before the part `file`; in the mode "Link" `ftp://files.example.org/a.pdf` and plain text mark the field and send nothing, `https://example.org/reading` is sent as `externalUrl` without a file; changing the mode clears the other input, so a request never carries both; for a new version the dialog shows the change note and no title; the message of a 413 or 422 answer is shown in the dialog, which stays open → verify: `npm test` in `frontend/` fails because the dialog does not exist
- [ ] T021 [P] [US1] Add to `frontend/src/features/materials/api.ts` the hooks `useCourseMaterials(courseId)`, `useMaterial(materialId)`, `useCreateMaterial(courseId)`, `useUploadVersion(materialId)` (multipart through `http.upload`) and the helper `versionFileUrl(versionId, download?)` → verify: `npm run typecheck`
- [ ] T022 [US1] Write `frontend/src/features/materials/UploadDialog.tsx` (UI 5 note 5: for a new material title, category and description; for both modes a choice "File" or "Link", the file chooser limited to the allowed endings with the text "PDF, Word, PowerPoint, Excel, image or zip, up to 50 MB", a link field, a change note for new versions; ending and size checked in the browser before sending; the server message of 400, 413 and 422 shown in the dialog; "Cancel" left of "Upload") → verify: T067 passes; quickstart.md part A steps 2 to 5
- [ ] T023 [US1] Write the first version of `frontend/src/features/materials/PublishMaterialPage.tsx` (table of the course's materials with title, category, newest version and number of versions; "New material"; per row "Upload version" and a "Versions" panel listing number, file name or link, size, change note, uploader, time and "Open"; operation `uploadVersion(file, note)`) and show it in `ClassMaterialsTab.tsx` when `myRole` is `responsible` or `supporting` → verify: quickstart.md part A steps 1, 2 and 6; T015 passes
- [x] T024 [P] [US1] Write `frontend/src/features/materials/SyllabusPage.tsx` (Admin: syllabus materials of the course with their versions; "Upload syllabus" with title and file or link; "New version" with a change note) at `/admin/courses/:courseId/syllabus` behind `RequireRole` → verify: quickstart.md part A step 8
- [x] T025 [P] [US1] Add the link "Syllabus" per course row to `frontend/src/features/classes/CoursesPage.tsx` (a plain link to `/admin/courses/<id>/syllabus`; no import from `features/materials`) → verify: `npm run lint` passes; the link opens the syllabus page

**Checkpoint**: lecturers and the Admin can build up the materials of a course

---

## Phase 4: User Story 2 - Publish a version to a class (Priority: P2)

**Goal**: US-2.2, UC-7, UC-8, UC-9, UC-10, State 3

**Independent Test**: quickstart.md part B

### Tests for User Story 2

- [x] T026 [P] [US2] Write `backend/test/materials/publish.api-spec.ts`: the responsible lecturer publishes version 1 in week 2, order 1, no window → 201, `status` `published`, `visibility` `shown`, `publishedBy` filled, one history row with note "Published"; with `releaseAt` tomorrow → `visibility` `scheduled`; supporting lecturer, Admin, enrolled student, lecturer of another class → 403 and no row; a random class id → 403; a material of another course → 409 `material_publications_same_course`; `availableUntil` equal to or before `releaseAt` → 409 `ck_material_publications_window` and no row; a version of another material → 409 `fk_material_publications_version`; publishing the same material again → 409 `already_published` and still one row; publishing a `draft` entry → 200, same id, a history row only when the version differs; publishing a `hidden` entry with new values → 200; `unitNo` 0, unknown `unitType` → 400 → verify: fails with 404
- [x] T027 [P] [US2] Write `backend/test/materials/placement.api-spec.ts`: a supporting lecturer places a material in week 3, order 2 → 201, `status` `draft`, the newest version, one history row "Placed"; an enrolled student does not get it in `GET /api/classes/:id/publications` and gets 403 on `GET /api/publications/:id`; placing the same material again → 409 `uq_material_publications_class_material`; a material of another course → 409 `material_publications_same_course`; PATCH `unitType`, `unitNo`, `sortOrder` by the supporting lecturer → 200, also on a published entry; PATCH `allowDownload` by the supporting lecturer → 403 and unchanged; PATCH `releaseAt`, `availableUntil`, `allowDownload` by the responsible lecturer → 200, `null` clears; a bad window → 409 `ck_material_publications_window`; student, Admin, lecturer of another class → 403 on place and PATCH → verify: fails with 404
- [x] T028 [P] [US2] Write `backend/test/materials/switch-hide-show.api-spec.ts`: switch a published entry from version 1 to version 2 with a note → 200, two history rows, the second with the note, the actor and a time; an enrolled student's file request now returns the bytes of version 2; switch to the same version → 409 `version_unchanged`; to a version of another material → 409 `fk_material_publications_version`; on a `draft` or `hidden` entry → 409 `publication_not_published`; hide → 200 `hidden`, the student gets 403 on the publication and its file and the list no longer has it; hide again → 409 `publication_not_published`; show → 200 `published` with the same version, unit and window; show a published entry → 409 `publication_not_hidden`; history as class lecturer → newest first, as student → 403; supporting lecturer, Admin, student → 403 on switch, hide, show → verify: fails with 404
- [x] T029 [P] [US2] Write `backend/test/materials/closed-class.api-spec.ts` on a factory class that is closed after one material was published and one hidden: publish another material → 409 `material_publications_class_closed`; show the hidden one → 409 `material_publications_class_closed`; place, PATCH, switch version, hide → 409 `class_closed`; the enrolled student still lists and opens the published material; a course lecturer can still upload a new version of the material → verify: fails with 404
- [x] T030 [P] [US2] Write `backend/test/materials/audit.api-spec.ts`: after publish, PATCH of a release condition, switch (with note), hide and show, `audit_logs` has the rows of plan.md D8 with `actor_id`, `entity_type` `material_publication`, `entity_id` and old and new data; placing and moving a draft entry adds no row → verify: fails
- [ ] T031 [P] [US2] Write `e2e/tests/materials-publish.spec.ts`: T-2.2-1 (L2 has no "Publish" button and the request is refused), T-2.2-2 (L1 switches M1 to version 2; history shows two rows; S1 gets version 2), T-2.2-3 (L1 publishes M2 with release time tomorrow 08:00; S1 does not see it), T-2.2-4 (the request to publish M3 in class A is refused; M3 is not offered), and T-2.1-3 second half (L1 publishes "Reading list"; S1's "Open link" targets `https://example.org/reading` in a new tab) → verify: fails (no dialog)

### Backend for User Story 2

- [x] T032 [US2] Write `backend/src/materials/dto/place-material.dto.ts`, `publish-material.dto.ts`, `update-publication.dto.ts`, `switch-version.dto.ts` with the rules of data-model.md section 5 (`unitType` `chapter` or `week`; `unitNo` integer 1–99; `sortOrder` integer 0–999 default 0; `releaseAt`, `availableUntil` ISO date-time or `null`; `allowDownload` boolean default true; `note` at most 500) → verify: `npm run typecheck`
- [x] T033 [US2] Write `place(classId, dto, actor)` and `updatePublication(publicationId, dto, actor)` in `backend/src/materials/materials.service.ts` (plan.md D5: class lecturer; closed class → 409 `class_closed`; newest version and first history row on place; release conditions only for the responsible lecturer; audit row `publication.update` when a condition changes) → verify: T027 passes once T037 exists
- [x] T034 [US2] Write `publish(classId, dto, actor)` in `backend/src/materials/materials.service.ts` (plan.md D5: responsible lecturer; the three branches none / `draft` or `hidden` / `published`; `published_by`, `published_at` from `DbClock`; history row; audit row) with unit cases for the three branches in `backend/src/materials/materials.service.spec.ts` → verify: the unit cases pass
- [x] T035 [US2] Write `switchVersion(publicationId, versionId, note, actor)`, `hide(publicationId, actor)` and `show(publicationId, actor)` in `backend/src/materials/materials.service.ts` (plan.md D5: state checks, closed class, history row on switch, audit rows) → verify: unit case "n switches give n + 1 history rows" passes
- [x] T036 [US2] Write `listForClass(classId, user)` for class lecturers (every entry with `visibility` from `publication-view.ts`) and `history(publicationId, user)` in `backend/src/materials/materials.service.ts` → verify: unit case for the order (unit type, unit number, sort order, title) passes
- [x] T037 [US2] Add to `backend/src/materials/materials.controller.ts` the routes `POST /api/classes/:classId/placements`, `POST /api/classes/:classId/publications` (`publish`; 201 or 200), `PATCH /api/publications/:publicationId`, `PUT /api/publications/:publicationId/version` (`switchVersion`), `POST /api/publications/:publicationId/hide` (`hide`), `POST /api/publications/:publicationId/show`, `GET /api/publications/:publicationId/history`, and `GET /api/classes/:classId/publications` (`listForClass`; lecturer branch) → verify: T026 to T030 pass (the student assertions inside them pass after T051)

### Frontend for User Story 2

- [ ] T068 [P] [US2] Write the client unit tests of story 2 (Vitest and React Testing Library from feature 001, `renderWithProviders`, `shared/api/http` replaced by `vi.mock`). `frontend/src/features/materials/PublishDialog.test.tsx`: "Allow download" is ticked by default; with a PDF or image version chosen (file ending pdf, png, jpg, jpeg, gif or webp) it can be unticked and `allowDownload` false is sent; with any other file, or a link, the box is disabled and ticked; changing the version from a PDF to a `.docx` while the box is unticked ticks it again (decided 13 Nov 2026: download can be switched off only for PDF files and images); an end time that is not after the release time shows "The end time must be after the release time." and sends nothing; a chapter or week number outside 1 to 99 marks the field; release time and end time are sent as ISO date-time with offset and left out when empty; the message of a 409 answer (`download_required`, `ck_material_publications_window`) is shown in the dialog, which stays open. `frontend/src/features/materials/PublishMaterialPage.test.tsx`: the state label follows `visibility` (Shown, Scheduled, Expired, Hidden, Draft) and is "Not placed" for a material without an entry in the class; the middle button is "Publish" for no entry and for `status` `draft`, "Hide" for `published`, "Show" for `hidden`; with `myRole` `supporting` the buttons "Publish", "Hide", "Show", "Change version" and "Release settings" are not rendered and "Place" is; in a class with `readOnly` true no write action is rendered → verify: `npm test` in `frontend/` fails because the dialog does not exist and the page has no publication columns yet
- [ ] T038 [P] [US2] Add to `frontend/src/features/materials/api.ts` the hooks `useClassPublications(classId)`, `usePlace(classId)`, `usePublish(classId)`, `useUpdatePublication()`, `useSwitchVersion()`, `useHide()`, `useShow()`, `usePublicationHistory(id)`; each mutation invalidates the class publications → verify: `npm run typecheck`
- [ ] T039 [US2] Extend `frontend/src/features/materials/PublishMaterialPage.tsx` to UI 5 notes 1 to 4: join the course's materials with the class's publications in the browser; columns newest version, version in this class with chapter or week, order and release time, and the state label Shown, Scheduled, Expired, Hidden, Draft or Not placed; the middle button "Publish" / "Hide" / "Show" by state, "Change version", "Release settings" for the responsible lecturer only (not rendered for others); "Place" for all class lecturers; "History"; no write action in a closed class; operations `publish(versionId, unit, releaseAt)`, `switchVersion(versionId)`, `hide()`, `show()` → verify: the `PublishMaterialPage` cases of T068 pass; quickstart.md part B steps 1, 9
- [ ] T040 [US2] Write `frontend/src/features/materials/PublishDialog.tsx` (UI 5 notes 6, 7: version select, chapter or week with number, order, optional release time and end time in local time sent as ISO with offset, "Allow download" ticked by default, to be unticked only for a PDF or image version and otherwise disabled and ticked (decided 13 Nov 2026; see T066); the server message of a 409 shown in the dialog; "Cancel" left of "Publish") and `frontend/src/features/materials/PlaceDialog.tsx` (chapter or week, number, order) → verify: the `PublishDialog` cases of T068 pass; quickstart.md part B steps 2, 3, 6
- [ ] T041 [US2] Write `frontend/src/features/materials/ChangeVersionDialog.tsx` (list of versions with the published one marked, optional note) and `frontend/src/features/materials/ConditionsDialog.tsx` ("Release settings": release time, end time, "Allow download" with the same PDF-or-image rule as in `PublishDialog`; the window message of the server shown in place) → verify: quickstart.md part B steps 4, 5, 8
- [ ] T042 [P] [US2] Write `frontend/src/features/materials/HistoryDialog.tsx` (UI 5 note 8: version number, file name or link, who, when, note; newest first) → verify: quickstart.md part B step 5
- [ ] T043 [US2] Run `e2e/tests/materials-publish.spec.ts` against the finished dialogs and fix what fails → verify: T031 passes except the student steps, which pass after T055

**Checkpoint**: the responsible lecturer controls what the class sees

---

## Phase 5: User Story 3 - Students open the released materials of their class (Priority: P3)

**Goal**: US-2.3, UC-3, decision table of test plan 5.3

**Independent Test**: quickstart.md part C

### Tests for User Story 3

- [x] T044 [P] [US3] Write `backend/test/materials/file-download.api-spec.ts`: an enrolled student gets the published PDF with `Content-Type: application/pdf`, `Content-Disposition` starting with `inline`, `X-Content-Type-Options: nosniff`, `Cache-Control: private, no-store` and the right bytes; with `download=1` → `attachment` with the file name; a `.docx` → `attachment` in both modes; a PNG → inline; with `allowDownload` false: PDF without `download` → 200 inline, with `download=1` → 403, `.docx` in both modes → 403; a class lecturer gets every case, also `download=1` with `allowDownload` false; a link version → 404 for an allowed caller and `externalUrl` is in the publication object; a file name with a space and a non-ASCII letter is returned correctly; `GET /api/publications/:id` returns ReleasedMaterial for the student (no `versionNo`, no `status`) and Publication for the lecturer → verify: fails with 404
- [x] T045 [P] [US3] Add to `backend/test/materials/file-download.api-spec.ts` the list cases: the student's `GET /api/classes/:classId/publications` returns only released entries as ReleasedMaterial, ordered by unit type, unit number, sort order, title, with `canOpenInBrowser` true for PDF and PNG and false for `.docx` and links; an empty class → empty array; a suspended, withdrawn or completed enrollment → 403; after reactivation → 200 → verify: fails
- [ ] T046 [P] [US3] Write `backend/test/materials/access-decision-table.api-spec.ts` with `DbClock` overridden to 2026-11-19T10:00:00Z, one test per rule of test plan 5.3 on the list, the publication and the file: R1 student enrolled, visible, inside the window → opens, and with `release_at` equal to now → listed and opens (T-2.3-5); R2 `release_at` one second after now → not listed, 403 (T-2.3-6); R3 `available_until` one hour before now → 403 (T-2.3-7), and equal to now → 403; R4 hidden → 403, and draft → 403; R5 student without active enrollment → 403; R6 class lecturer (supporting) → opens hidden, scheduled and expired entries (T-2.3-8); R7 lecturer without assignment in the class → 403 (T-2.3-9); plus: Admin without class role → 403; a random publication id → 403 with a body identical to R5 → verify: fails with 404
- [ ] T047 [P] [US3] Write `e2e/tests/materials-student.spec.ts`: T-2.3-1 (S1 sees "Week 1 slides" under Week 1 and opens the PDF; the address is kept), T-2.3-2 (L1 hides it; the kept address shows "Not allowed"; L1 shows it again), T-2.3-3 (S3 on the kept address), T-2.3-4 (L1 unticks "Allow download"; S1 sees "View only", the download address is refused, the view works; L1 ticks it again), T-2.3-8 (L2 opens the hidden material), T-2.3-9 (L3 on the kept address) → verify: fails (no page)
- [ ] T048 [P] [US3] Add to `e2e/tests/materials-student.spec.ts` the cases shared with feature 003: S2 opens M1; A1 suspends S2's enrollment → S2's kept address shows "Not allowed" (T-1.5-1); A1 reactivates → it opens (T-1.5-3); run last: A1 closes class A → S1 still opens M1 and sees the read-only notice (T-1.2-4) → verify: fails

### Backend for User Story 3

- [x] T049 [US3] Write `listReleased(classId, user)` in `backend/src/materials/materials.service.ts` (plan.md D6: the released filter with `DbClock`, the order) and call it from `listForClass` when `classRoleOf` is `student`; `notAllowed()` when the role is null → verify: T045 passes
- [x] T050 [US3] Write `getPublication(publicationId, user)` and `openFile(publicationId, user, download)` in `backend/src/materials/materials.service.ts` (plan.md D6: one load, `ClassPolicy.canViewMaterial`, the same `notAllowed()` for a missing and a refused publication, the result table for file kind, caller and `download`) with unit cases for the table in `backend/src/materials/materials.service.spec.ts` → verify: the unit cases pass
- [x] T051 [US3] Add the routes `GET /api/publications/:publicationId` and `GET /api/publications/:publicationId/file` (`download`) to `backend/src/materials/materials.controller.ts`, returning a `StreamableFile` with the headers of contracts/api.md → verify: T044 and T046 pass; the student assertions of T027 and T028 pass
- [x] T052 [US3] Check that no route serves `FILES_DIR` directly: search `backend/src` and `frontend/Caddyfile` for static file handlers on the files folder and add the case "an address outside `/api` returns the client page, not a file" to `backend/test/materials/file-download.api-spec.ts` as a note for the manual check of quickstart.md part E step 4 → verify: review; quickstart.md part E step 4

### Frontend for User Story 3

- [ ] T069 [P] [US3] Write the client unit tests of story 3 (Vitest and React Testing Library from feature 001, `renderWithProviders`, `shared/api/http` replaced by `vi.mock`). `frontend/src/features/materials/ClassMaterialsPage.test.tsx`: the entries are grouped under "Chapter n" and "Week n" in the order of the list; "Open" is rendered only when `canOpenInBrowser` is true; "Download" only for a file with `allowDownload` true; with `allowDownload` false the entry has the label "View only" and no "Download"; an entry of kind `link` has only "Open link", pointing to `externalUrl` with `target="_blank"` and `rel="noopener noreferrer"`; an empty list shows "No materials have been released yet." `frontend/src/features/materials/MaterialLinkPage.test.tsx`: a 403 answer of `GET /api/publications/:id` shows "Not allowed"; a 200 answer shows the one entry with the same actions as in the list → verify: `npm test` in `frontend/` fails because the pages do not exist
- [ ] T053 [P] [US3] Add to `frontend/src/features/materials/api.ts` the hook `usePublication(id)` and the helpers `publicationFileUrl(id)` and `publicationDownloadUrl(id)` → verify: `npm run typecheck`
- [ ] T054 [US3] Write `frontend/src/features/materials/ClassMaterialsPage.tsx` (UI 3: `load()`, `openMaterial(publicationId)`; groups "Chapter n" and "Week n" in order; per entry title, category, type and size; "Open" for PDF and images in a new tab; "Download" unless "View only"; "Open link" in a new tab with `rel="noopener noreferrer"`; label "View only"; empty state "No materials have been released yet.") and show it in `frontend/src/features/materials/ClassMaterialsTab.tsx` when `myRole` is `student` → verify: the `ClassMaterialsPage` cases of T069 pass; quickstart.md part C steps 1, 2, 6, 8
- [x] T055 [US3] Write `frontend/src/features/materials/MaterialLinkPage.tsx` at `/classes/:classId/materials/:publicationId` (the one entry with its actions, or "Not allowed" on 403) and add the route to `frontend/src/features/materials/routes.tsx` → verify: the `MaterialLinkPage` cases of T069 pass; quickstart.md part C step 9; T047, T048 and the student steps of T031 pass

**Checkpoint**: the Sprint 1 goal is met: an enrolled student opens a material published by the responsible lecturer

---

## Phase 6: Polish & Cross-Cutting Concerns

- [ ] T056 [P] Go through the 15 endpoints of contracts/api.md and add missing refused cases per role to the files of `backend/test/materials/` (responsible lecturer, supporting lecturer, lecturer of another class, enrolled student, not enrolled student, Admin, no session, missing CSRF token on one state-changing route) → verify: a table in the pull request lists each endpoint with its refused cases and test names
- [x] T057 [P] Check coverage of `backend/src/materials/materials.service.ts` and `local-volume-storage.ts` → verify: `npm test` reports 80% or more statements; add unit cases where it does not
- [ ] T058 [P] Check that refused and failed uploads leave nothing behind: after the API test run the temporary `FILES_DIR/tmp` is empty and every file under `materials/` has a `material_versions` row (a small check at the end of `backend/test/materials/versions.api-spec.ts`) → verify: the check passes
- [ ] T059 [P] Check the three pages in Chrome, Edge and Firefox at laptop width against UI sketches 3 and 5; open a PDF and a PNG in each (NFR8) → verify: record the result in the Trello card
- [ ] T060 [P] Measure SC-001 and SC-002 with a stopwatch on the test machine (quickstart.md part F) → verify: 2 minutes and 1 minute or less; record the times
- [ ] T061 Bring the open decision (Admin and class materials) and the assumptions named in checklists/requirements.md to the backlog refinement → verify: each has an answer on its Trello card; if an answer differs from the default, a follow-up task exists
- [ ] T062 Run quickstart.md parts A to E and G on the test machine and record the results → verify: every expected result is met, or a bug card exists
- [ ] T063 Fill in "Actual" and "Pass/Fail" for T-2.1-1 to T-2.3-9 in the Sprint 1 test report, copying T-2.1-4, T-2.1-5, T-2.3-5, T-2.3-6 and T-2.3-7 from the CI run as the test plan says → verify: the report has no empty row for US-2.1 to US-2.3

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 → US1 → US2 → US3 → Polish.
- US1 needs T004–T007. T020 needs T016–T019.
- US2 needs US1 (materials and versions exist through the API; tests use factories, so the backend of US2 can start after Phase 2). T037 needs T032–T036.
- US3 backend needs only Phase 2 and factory publications; it can be built in parallel with US2 by a second backend developer. T051 needs T049, T050.
- Client: T023 needs T021, T022 and the class frame of feature 003; T039 needs T038; T054, T055 need T053. The client unit-test task of a story (T067, T068, T069) is written before the client tasks of that story.
- The journeys T031, T047, T048 need the screens of all three stories and the roster page of feature 003 (for T048).

### Parallel opportunities

- T003–T005, T007–T010 in Phase 2.
- T011–T015 together; T067, T021, T024, T025 while the backend developer does T016–T020.
- T026–T031 together; T068, T038, T042 while the backend developer does T032–T037.
- T044–T048 together; T069 and T053 while the backend developer does T049–T052.
- US2 backend and US3 backend by two people after Phase 2.

## Implementation Strategy

1. Phases 1 and 2 and US1: lecturers upload materials and versions. Merge.
2. US2: the responsible lecturer publishes. Merge and demo with the lecturer page.
3. US3: students open released materials; this completes the Sprint 1 goal. Merge and demo end to end with features 002 and 003.

## Acceptance scenarios and their tests

| Acceptance criterion | Scenario | Test (test plan case) |
|---|---|---|
| AC-004-US1-01 | new material with a file | `materials.api-spec.ts` "create with file" |
| AC-004-US1-02 | new version with note | `versions.api-spec.ts` "next version"; `materials-upload.spec.ts` (T-2.1-1) |
| AC-004-US1-03 | forbidden type | `materials.api-spec.ts`, `versions.api-spec.ts` "setup.exe"; `UploadDialog.test.tsx` "file type"; `materials-upload.spec.ts` (T-2.1-2) |
| AC-004-US1-04 | link as version | `materials.api-spec.ts` "create with link"; `materials-upload.spec.ts` (T-2.1-3) |
| AC-004-US1-05 | exactly 50 MB | `versions.api-spec.ts` "exact limit" (T-2.1-4) |
| AC-004-US1-06 | one byte over | `versions.api-spec.ts` "over limit" (T-2.1-5); `UploadDialog.test.tsx` "size limit" (check in the browser) |
| AC-004-US1-07 | not a web link | `materials.api-spec.ts` "bad link"; `UploadDialog.test.tsx` "link" |
| AC-004-US1-08 | missing title, both, neither | `materials.api-spec.ts` "400 cases"; `UploadDialog.test.tsx` "title", "never both" |
| AC-004-US1-09 | lecturer not of the course | `materials.api-spec.ts` "403 cases" |
| AC-004-US1-10 | versions listed and openable | `versions.api-spec.ts` "old version file"; `materials.service.spec.ts` |
| AC-004-US1-11 | Admin syllabus | `syllabus.api-spec.ts` "create", "new version" |
| AC-004-US1-12 | Admin other category | `syllabus.api-spec.ts` "403" |
| AC-004-US1-13 | student | `materials.api-spec.ts`, `versions.api-spec.ts` "student 403" |
| AC-004-US2-01 | publish at once | `publish.api-spec.ts` "publish" |
| AC-004-US2-02 | release time tomorrow | `publish.api-spec.ts` "scheduled"; `materials-publish.spec.ts` (T-2.2-3) |
| AC-004-US2-03 | supporting lecturer, Admin | `publish.api-spec.ts` "403"; `materials-publish.spec.ts` (T-2.2-1) |
| AC-004-US2-04 | other course | `publish.api-spec.ts` "same_course"; `materials-publish.spec.ts` (T-2.2-4) |
| AC-004-US2-05 | end not after release | `publish.api-spec.ts` "window"; `placement.api-spec.ts` "bad window"; `PublishDialog.test.tsx` "end time" |
| AC-004-US2-06 | switch version | `switch-hide-show.api-spec.ts` "switch"; `materials-publish.spec.ts` (T-2.2-2) |
| AC-004-US2-07 | hide | `switch-hide-show.api-spec.ts` "hide"; `materials-student.spec.ts` (T-2.3-2) |
| AC-004-US2-08 | show | `switch-hide-show.api-spec.ts` "show" |
| AC-004-US2-09 | download flag | `placement.api-spec.ts` "release conditions"; `materials-student.spec.ts` (T-2.3-4) |
| AC-004-US2-10 | one publication per material | `publish.api-spec.ts` "already_published"; `placement.api-spec.ts` "placed twice" |
| AC-004-US2-11 | place and move as draft | `placement.api-spec.ts` |
| AC-004-US2-12 | closed class | `closed-class.api-spec.ts` |
| AC-004-US2-13 | wrong or same version | `switch-hide-show.api-spec.ts` "other material", "unchanged" |
| AC-004-US2-14 | lecturer view with states and history | `publication-view.spec.ts`; `switch-hide-show.api-spec.ts` "history"; `PublishMaterialPage.test.tsx` "state label", "supporting lecturer" |
| US2 | FR-018 audit | `audit.api-spec.ts` |
| US2 | Edge case and FR-021: download off only for PDF files and images | the cases of T064 (`download_required`); `PublishDialog.test.tsx` "Allow download"; `materials-publish.spec.ts` (T066) |
| AC-004-US3-01 | list and open | `file-download.api-spec.ts` "list", "inline"; `access-decision-table.api-spec.ts` R1; `materials-student.spec.ts` (T-2.3-1) |
| AC-004-US3-02 | hidden by direct link | `access-decision-table.api-spec.ts` R4; `materials-student.spec.ts` (T-2.3-2) |
| AC-004-US3-03 | not enrolled | `access-decision-table.api-spec.ts` R5; `materials-student.spec.ts` (T-2.3-3) |
| AC-004-US3-04 | download not allowed | `file-download.api-spec.ts` "allowDownload false"; `ClassMaterialsPage.test.tsx` "View only"; `materials-student.spec.ts` (T-2.3-4) |
| AC-004-US3-05 | at the release time | `access-decision-table.api-spec.ts` R1 boundary (T-2.3-5) |
| AC-004-US3-06 | one second before | `access-decision-table.api-spec.ts` R2 (T-2.3-6) |
| AC-004-US3-07 | after the end time | `access-decision-table.api-spec.ts` R3 (T-2.3-7) |
| AC-004-US3-08 | class lecturer and hidden | `access-decision-table.api-spec.ts` R6; `materials-student.spec.ts` (T-2.3-8) |
| AC-004-US3-09 | lecturer without assignment | `access-decision-table.api-spec.ts` R7; `materials-student.spec.ts` (T-2.3-9) |
| AC-004-US3-10 | other files download, link opens | `file-download.api-spec.ts` "docx", "link"; `ClassMaterialsPage.test.tsx` "actions by kind"; `materials-publish.spec.ts` (T-2.1-3) |
| AC-004-US3-11 | suspended enrollment | `file-download.api-spec.ts` "enrollment status"; `materials-student.spec.ts` (T-1.5-1, T-1.5-3) |
| AC-004-US3-12 | closed class | `closed-class.api-spec.ts` "student still opens"; `materials-student.spec.ts` (T-1.2-4) |
| AC-004-US3-13 | draft entry | `placement.api-spec.ts` "student"; `access-decision-table.api-spec.ts` R4 draft |
| AC-004-US3-14 | other class, made-up id | `access-decision-table.api-spec.ts` "random id identical"; `MaterialLinkPage.test.tsx` "Not allowed" |
| AC-004-US3-15 | current version only | `switch-hide-show.api-spec.ts` "student gets version 2" |
| AC-004-US3-16 | Admin | `access-decision-table.api-spec.ts` "Admin 403" |

## Changes after the decisions of 13 Nov 2026

- [x] T064 [P] [US2] Add to `backend/test/materials/publication.api-spec.ts`: publish a .docx version with `allowDownload` false → 409 `download_required`; the same for a PDF → 201; switch a view-only PDF publication to a .docx version → 409 `download_required` → verify: fails before T065
- [x] T065 [US2] In `backend/src/materials/materials.service.ts` (`publish`, `updatePublication`, `switchVersion`) refuse `allowDownload` false unless the version is a PDF or an image → verify: T064 passes
- [ ] T066 [US2] In `frontend/src/features/materials/PublishMaterialPage.tsx` hide or disable switching "Allow download" off for versions that are not PDF or image → verify: the "Allow download" cases of T068 pass; `e2e/tests/materials-publish.spec.ts` shows the option disabled for a Word file (`notes.docx` of `e2e/fixtures/files/`, uploaded in the journey; the seed has PDF files only)

## Changes after the decisions of 14 Nov 2026

The web client gets unit tests with Vitest and React Testing Library (`Questions_Human.md` E8). Three new tasks, numbered on from T066 and placed first under "Frontend for User Story" of their story; they run with `npm test` in `frontend/` (feature 001, T061):

- T067 (story 1): upload form (file ending, size limit, link, exactly one of file and link).
- T068 (story 2): publish form, including the rule of 13 Nov 2026 that download can be switched off only for PDF files and images, and the lecturer page (state labels, actions by state, role and closed class).
- T069 (story 3): students' materials page and the page of one material opened by its address.

The client tasks T022, T039, T040, T054, T055 and T066 name these tests in their verification. T040 and T041 now state the PDF-or-image rule instead of the earlier warning text, and T066 is checked with a Word file uploaded in the journey, because the seed has PDF files only. No backend task changes. E3 (a refusal by a business rule answers 409 with the rule id) is confirmed; the 422 of T006 and T011 (`file_type_not_allowed`) is a file of a type that is not allowed, not a business rule, and stays.

## Review revision of 19 Nov 2026

- [x] T070 Check course/material access in `materials.guard.ts` before the upload interceptor → verify: the API regression spies on the upload interceptor, sees zero calls for refused course/material access and one for an allowed upload. Admin category validation is performed after multipart parsing (T077).
- [x] T071 Map a publication unique conflict to `already_published` and split publication work into helpers under 50 lines → verify: the concurrent API case, unique-error regression and method-length check.
- [x] T072 Rebase on merged main and retain its workflow, Docker/Compose protections, database utilities and shared factories → verify: shared files match main; Compose changes are limited to the two material settings.
- [x] T073 Remove duplicate feature-002 runtime code/dependencies from the materials implementation; keep ownership with feature 002 → verify: after its merge (T080), runtime authentication/settings come from main and fixture authentication/session-signing code is removed.
- [x] T074 Document `download_required` for switching versions and follow the Product Owner's external-link decision → verify: API tests check the error code; main's 19 Nov spec update now agrees that download off is refused for a link.

These 19 Nov fixes preceded feature 002's merge; its runtime integration is tracked by T080 below. T061's Product Owner/backlog decision record remains open.

## Review revision of 20 Nov 2026

- [x] T075 Map `ENOENT` while opening a stored file to 404 `not_found` in `materials.service.ts` → verify: authorized version-file and student publication-file API requests return 404 after the stored file is removed.
- [x] T076 Take the same material-row lock in `place()` and `publishInTransaction()` → verify: pause a real PostgreSQL publish after its draft lookup, start placement concurrently, then resume; publish succeeds and only one published entry remains.
- [x] T077 Remove category-dependent validation from the upload file filter → verify: an Admin can send the file part before `category=syllabus`; other categories still return 403 with no row or temporary file.
- [x] T078 Preserve the original creation/version error if stored-file compensation fails → verify: both operations rethrow the original database error while cleanup failure is logged.
- [x] T079 Replace the storage existence-check/rename sequence with atomic `link`/`unlink` → verify: two concurrent saves to one key produce one winner and one `EEXIST`, with the winner's bytes unchanged and the losing temporary source preserved.
- [x] T080 After PR #12 is merged, rebase onto main and connect materials to its session guard and ClassPolicy, replacing the fixture-only authentication/policy adapter in API tests → verify: the BP2 suite passes with production session middleware and shared policy, including real sign-in and CSRF checks. Completed 21 Nov 2026; the normal AppModule workflow also verifies sign-out invalidates material access.
