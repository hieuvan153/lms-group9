# API Contract: Learning materials

Conventions (prefix `/api`, envelope, status codes) are in `specs/README.md`. Sessions, roles, CSRF and the common answers 401 `unauthenticated`, 403 `csrf_token_invalid`, 403 `password_change_required` and 400 `validation_failed` come from features 001 and 002 and are not repeated per endpoint.

Integration (21 Nov 2026): materials uses feature 002's global session/CSRF guards and `@CurrentUser()`, and AppModule binds `MATERIALS_ACCESS` to the shared ClassPolicy through `MaterialsModule.withAccess(...)`. Resource access is checked before uploads are parsed or stored. See `docs/api/learning-materials.md` for composition details.

Who may call (checks of `ClassPolicy`, feature 002):

- **Course lecturer**: holds LECTURER and has a current teaching assignment in at least one class of the course (`isTeachingCourse`).
- **Admin (syllabus)**: holds ADMIN; only for materials with `category` `syllabus`.
- **Class lecturer**: `classRoleOf(user, classId)` is `responsible` or `supporting`.
- **Responsible lecturer**: `isResponsibleLecturer(user, classId)`.
- **Viewer**: `canViewMaterial(user, publication)`: a class lecturer for any state; a student with an active enrollment when the publication is published, released and not expired.

Every refusal is 403 `not_allowed`, also when the id in the address does not exist. 404 `not_found` is answered only to a caller who may see the resource.

## Shared objects

**MaterialVersion**: `{ id, versionNo, kind: 'file' | 'link', fileName: string | null, mimeType: string | null, sizeBytes: number | null, externalUrl: string | null, changeNote: string | null, createdBy: { id, fullName }, createdAt }`

**Material**: `{ id, courseId, title, category, description: string | null, createdBy: { id, fullName }, createdAt, latestVersion: MaterialVersion, versionCount: number }`

**MaterialDetail**: Material plus `versions: MaterialVersion[]`, newest first

**Publication** (for class lecturers):

| Field | Type |
|---|---|
| `id`, `classId` | uuid |
| `material` | `{ id, title, category }` |
| `version` | MaterialVersion (the one stored in the publication) |
| `unitType` | `chapter` \| `week` |
| `unitNo`, `sortOrder` | integer |
| `status` | `draft` \| `published` \| `hidden` |
| `visibility` | `draft` \| `hidden` \| `scheduled` \| `shown` \| `expired` |
| `releaseAt`, `availableUntil` | ISO date-time \| null |
| `allowDownload` | boolean |
| `publishedBy` | `{ id, fullName }` \| null |
| `publishedAt` | ISO date-time \| null |

**ReleasedMaterial** (for students): `{ id, classId, title, category, unitType, unitNo, sortOrder, kind: 'file' | 'link', fileName: string | null, mimeType: string | null, sizeBytes: number | null, externalUrl: string | null, canOpenInBrowser: boolean, allowDownload: boolean }`. `id` is the publication id. No version number, no state, no history.

**HistoryEntry**: `{ version: { id, versionNo, fileName, externalUrl }, changedBy: { id, fullName }, changedAt, note: string | null }`

## Materials and versions

### GET /api/courses/:courseId/materials — `listForCourse`

| | |
|---|---|
| Who | Course lecturer; Admin (syllabus): only syllabus materials are returned |
| Query | `category` (optional), `search` (title contains), `page`, `limit` |
| Success | 200 Material[], ordered by title; `meta` |
| Errors | 403 `not_allowed`; 404 `not_found` (unknown course, Admin) |

### POST /api/courses/:courseId/materials — `createMaterial(courseId, dto)`

| | |
|---|---|
| Who | Course lecturer (any category); Admin (syllabus) with `category` = `syllabus` |
| Request | `multipart/form-data`: `title` (1–200), `category` (optional, default `lecture`), `description` (optional, at most 2000), and exactly one of: part `file` (allowed ending, at most `MATERIAL_MAX_BYTES`) or field `externalUrl` (`http://` or `https://`, at most 2048). The text fields come before the file part |
| Success | 201 MaterialDetail with version 1 |
| Errors | 403 `not_allowed`; 400 `validation_failed` (missing title, both or neither of file and link, bad link); 413 `file_too_large`; 422 `file_type_not_allowed`. On every error nothing is stored |

### GET /api/materials/:materialId — `getMaterial`

| | |
|---|---|
| Who | Course lecturer of the material's course; Admin (syllabus) |
| Success | 200 MaterialDetail |
| Errors | 403 `not_allowed` |

### POST /api/materials/:materialId/versions — `uploadVersion(materialId, file, note)`

| | |
|---|---|
| Who | Course lecturer of the material's course; Admin (syllabus) |
| Request | `multipart/form-data`: `changeNote` (optional, at most 1000) and exactly one of part `file` or field `externalUrl` |
| Success | 201 MaterialVersion with the next `versionNo`; earlier versions unchanged |
| Errors | 403 `not_allowed`; 400 `validation_failed`; 413 `file_too_large`; 422 `file_type_not_allowed` |

### GET /api/material-versions/:versionId/file — `downloadVersion`

| | |
|---|---|
| Who | Course lecturer of the material's course; Admin (syllabus) |
| Query | `download` = `1` to force a download |
| Success | 200, the file (not in the envelope). Headers as for the publication file below |
| Errors | 403 `not_allowed`; 404 `not_found` (the version is a link) |

## Class content

### GET /api/classes/:classId/publications — `listForClass(classId)`

| | |
|---|---|
| Who | Class lecturer or student with an active enrollment in the class |
| Success | Class lecturer: 200 Publication[] with every entry of the class. Student: 200 ReleasedMaterial[] with the released entries only (`listReleased`). Both ordered by `unitType`, `unitNo`, `sortOrder`, title; not paginated |
| Errors | 403 `not_allowed` (no role in the class, Admin without class role, unknown class) |

### POST /api/classes/:classId/placements — `place`

| | |
|---|---|
| Who | Class lecturer |
| Body | `materialId` (UUID), `unitType` (`chapter` \| `week`), `unitNo` (1–99), `sortOrder` (0–999, default 0) |
| Success | 201 Publication with `status` `draft` and the material's newest version |
| Errors | 403 `not_allowed`; 400 `validation_failed` (unknown material); 409 `class_closed`; 409 `material_publications_same_course`; 409 `uq_material_publications_class_material` |

### POST /api/classes/:classId/publications — `publish(classId, dto)`

| | |
|---|---|
| Who | Responsible lecturer |
| Body | `materialId` (UUID), `materialVersionId` (UUID), `unitType`, `unitNo` (1–99), `sortOrder` (0–999, default 0), `releaseAt` (optional), `availableUntil` (optional), `allowDownload` (optional, default true; `false` only for a PDF or image version, otherwise 409 `download_required`) |
| Success | 201 Publication with `status` `published` when the class had no entry for the material; 200 Publication when a `draft` or `hidden` entry was published with these values |
| Errors | 403 `not_allowed` (supporting lecturer, Admin, anyone else); 400 `validation_failed` (unknown material or version); 409 `already_published`; 409 `material_publications_same_course`; 409 `material_publications_class_closed`; 409 `ck_material_publications_window`; 409 `fk_material_publications_version` |

### GET /api/publications/:publicationId — `getPublication`

| | |
|---|---|
| Who | Viewer |
| Success | Class lecturer: 200 Publication. Student: 200 ReleasedMaterial |
| Errors | 403 `not_allowed` (hidden, draft, not yet released, expired, other class, unknown id, no active enrollment) |

### PATCH /api/publications/:publicationId — `updatePublication`

| | |
|---|---|
| Who | Class lecturer for `unitType`, `unitNo`, `sortOrder`; responsible lecturer for `releaseAt`, `availableUntil`, `allowDownload` |
| Body | any of the six fields; `releaseAt` and `availableUntil` accept `null` to clear |
| Success | 200 Publication |
| Errors | 403 `not_allowed` (also a supporting lecturer who sends a release condition); 409 `class_closed`; 409 `ck_material_publications_window`; 409 `download_required` (`allowDownload` false while the version is not a PDF or image file, including a link) |

### PUT /api/publications/:publicationId/version — `switchVersion(publicationId, versionId)`

| | |
|---|---|
| Who | Responsible lecturer |
| Body | `materialVersionId` (UUID), `note` (optional, at most 500) |
| Success | 200 Publication pointing to the new version; one more history row |
| Errors | 403 `not_allowed`; 409 `class_closed`; 409 `publication_not_published`; 409 `version_unchanged`; 409 `fk_material_publications_version` (version of another material); 409 `download_required` (the publication has `allowDownload` false and the new version is not a PDF or image file, including a link) |

### POST /api/publications/:publicationId/hide — `hide(publicationId)`

| | |
|---|---|
| Who | Responsible lecturer |
| Success | 200 Publication with `status` `hidden` |
| Errors | 403 `not_allowed`; 409 `class_closed`; 409 `publication_not_published` |

### POST /api/publications/:publicationId/show — `show`

| | |
|---|---|
| Who | Responsible lecturer |
| Success | 200 Publication with `status` `published` |
| Errors | 403 `not_allowed`; 409 `publication_not_hidden`; 409 `material_publications_class_closed` |

### GET /api/publications/:publicationId/history — `history`

| | |
|---|---|
| Who | Class lecturer |
| Success | 200 HistoryEntry[], newest first |
| Errors | 403 `not_allowed` |

### GET /api/publications/:publicationId/file — `download(publicationId)`

| | |
|---|---|
| Who | Viewer |
| Query | `download` = `1` to ask for a download instead of the view in the browser |
| Success | 200, the file of the currently published version (not in the envelope) |
| Errors | 403 `not_allowed`: the viewer check fails; or a student asks for the download while `allowDownload` is false; or a student asks for the view of a file the browser cannot show while `allowDownload` is false. 404 `not_found`: the version is a link (allowed callers only) |

Response headers of both file endpoints:

| Header | Value |
|---|---|
| `Content-Type` | by file ending (data-model.md section 3) |
| `Content-Length` | `size_bytes` |
| `Content-Disposition` | `inline` when no download was asked and the ending is pdf, png, jpg, jpeg, gif or webp; otherwise `attachment`; always with the original file name |
| `X-Content-Type-Options` | `nosniff` |
| `Cache-Control` | `private, no-store` |

Behaviour by file kind for a student (UC-3 steps 5, 5a, 5b, 5c):

| Version | `allowDownload` | Without `download` | With `download=1` |
|---|---|---|---|
| PDF or image | true | shown in the browser | downloaded |
| PDF or image | false | shown in the browser | 403 |
| other file | true | downloaded | downloaded |
| other file | false | 403 | 403 |
| link | – | 404 (the client opens `externalUrl` in a new tab) | 404 |

## Used from other features

`GET /api/classes/:id` (feature 003) gives the class's `course.id`, `status`, `myRole` and `readOnly` to the materials pages.
