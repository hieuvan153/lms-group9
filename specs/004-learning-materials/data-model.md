# Data Model: Learning materials

No schema change. Names are those of `database/01_schema.sql`; rule ids are those of `database/02_business_rules.sql` (R0, R3).

## 1. Tables written by this feature (owner module: `materials`)

### `materials`

| Column | Type | Use |
|---|---|---|
| `id` | uuid, PK | |
| `course_id` | uuid → `courses` | immutable (`materials_immutable`) |
| `title` | varchar(200), NOT NULL | |
| `category` | `material_category` (`syllabus`, `lecture`, `reading`, `exercise`, `other`), default `lecture` | an Admin may only use `syllabus` |
| `description` | text, NULL | |
| `created_by` | uuid → `users` | the lecturer or Admin |
| `created_at` | timestamptz | |
| `archived_at` | timestamptz, NULL | not used in Sprint 1 |

### `material_versions`

| Column | Type | Use |
|---|---|---|
| `id` | uuid, PK | |
| `material_id` | uuid → `materials` | |
| `version_no` | integer, > 0 | next number per material; `uq_material_versions_no` |
| `storage_key` | varchar(500), NULL | `materials/<material id>/<random uuid>.<ending>`; `uq_material_versions_storage` |
| `file_name` | varchar(255), NULL | original name, shown and used for the download |
| `mime_type` | varchar(100), NULL | from the table of `file-types.ts`, by ending |
| `size_bytes` | integer, NULL, > 0 | size on disk |
| `external_url` | varchar(2048), NULL | `ck_material_versions_url`: starts with `http://` or `https://` |
| `change_note` | text, NULL | |
| `created_by` | uuid → `users` | the uploader |
| `created_at` | timestamptz | |

Guards: `ck_material_versions_source` (exactly one of `storage_key` and `external_url`); `ck_material_versions_file` (the three file columns are set exactly when `storage_key` is set); `uq_material_versions_id_material` (target of the composite foreign key); trigger `material_versions_immutable` (`material_id`, `version_no`, `storage_key`, `file_name`, `mime_type`, `size_bytes`, `external_url`, `created_by`, `created_at`): a version is never changed.

### `material_publications`

| Column | Type | Use |
|---|---|---|
| `id` | uuid, PK | the id in every publication address |
| `class_id` | uuid → `classes` | immutable (`material_publications_immutable`) |
| `material_id` | uuid | immutable; with `material_version_id` the composite key `fk_material_publications_version` → `material_versions (id, material_id)` |
| `material_version_id` | uuid, NOT NULL | the version students get; changed only together with a history row |
| `unit_type` | `unit_type` (`chapter`, `week`) | |
| `unit_no` | smallint, > 0 | `ck_material_publications_unit_no` |
| `sort_order` | smallint, default 0 | order inside the unit |
| `status` | `publication_status` (`draft`, `published`, `hidden`), default `draft` | |
| `release_at` | timestamptz, NULL | NULL = visible as soon as published |
| `available_until` | timestamptz, NULL | `ck_material_publications_window`: after `release_at` when both are set |
| `allow_download` | boolean, default true | false = view in the browser only |
| `published_by`, `published_at` | uuid → `users`, timestamptz, NULL | `ck_material_publications_published`: both set or both NULL; required when the status is not `draft` |
| `created_at`, `updated_at` | timestamptz | `updated_at` set by the service on every update |

Guards: `uq_material_publications_class_material`; trigger `material_publications_guard` raising `material_publications_same_course` (on insert) and `material_publications_class_closed` (insert or update to `published` while the class is `closed`); `material_publications_no_delete`; deferred `material_publications_history_in_sync`.

### `material_publication_versions`

| Column | Type | Use |
|---|---|---|
| `id` | uuid, PK | |
| `publication_id` | uuid → `material_publications` | |
| `material_version_id` | uuid → `material_versions` | must belong to the publication's material (`material_publication_versions_same_material`) |
| `changed_by` | uuid → `users` | |
| `changed_at` | timestamptz | always set by the database |
| `note` | text, NULL | "Placed", "Published", or the lecturer's note on a switch |

Guards: `material_publication_versions_append_only`; deferred `material_publication_versions_in_sync` (raises `material_publications_history_in_sync`): at COMMIT the newest history row must name the version stored in the publication. Every insert of a publication and every change of `material_version_id` therefore writes a history row in the same transaction.

### `audit_logs` (insert only)

Actions of plan.md D8.

## 2. Tables read

| Table | For |
|---|---|
| `courses` | the course of a material; existence of the course |
| `classes` | `course_id` and `status` of the class (closed-class refusals of the service) |
| `users` | names of uploaders and of the people in the history |
| `teaching_assignments`, `enrollments`, `user_roles` | only through `ClassPolicy` (feature 002) |

## 3. Files

| Item | Value |
|---|---|
| Root | `FILES_DIR` (the volume `material-files`, mounted at `/data/files` in the api container) |
| Temp folder for uploads | `<FILES_DIR>/tmp/` |
| Final place | `<FILES_DIR>/<storage_key>` |
| Key | `materials/<material id>/<random uuid>.<ending>`; generated, never from user input |
| Lifetime | a stored file is never changed or deleted once its version row exists; a file whose row was not committed is deleted at once |

Allowed endings and their types (`file-types.ts`):

| Ending | `mime_type` | Shown in the browser |
|---|---|---|
| `pdf` | `application/pdf` | yes |
| `png` | `image/png` | yes |
| `jpg`, `jpeg` | `image/jpeg` | yes |
| `gif` | `image/gif` | yes |
| `webp` | `image/webp` | yes |
| `doc` | `application/msword` | no |
| `docx` | `application/vnd.openxmlformats-officedocument.wordprocessingml.document` | no |
| `ppt` | `application/vnd.ms-powerpoint` | no |
| `pptx` | `application/vnd.openxmlformats-officedocument.presentationml.presentation` | no |
| `xls` | `application/vnd.ms-excel` | no |
| `xlsx` | `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` | no |
| `zip` | `application/zip` | no |

## 4. State transitions

**Publication (`material_publications.status`)**

| From | To | By | Guard |
|---|---|---|---|
| (none) | `draft` | any lecturer of the class: place | service: class not closed; `material_publications_same_course`; `uq_material_publications_class_material`; history row required |
| (none) | `published` | responsible lecturer: publish | `material_publications_same_course`; `material_publications_class_closed`; `ck_material_publications_window`; `fk_material_publications_version`; history row required |
| `draft` | `published` | responsible lecturer: publish | `material_publications_class_closed`; window; version key; history row when the version changes |
| `published` | `hidden` | responsible lecturer: hide | service: class not closed |
| `hidden` | `published` | responsible lecturer: show (or publish with new values) | `material_publications_class_closed` |
| `published` | `published`, other version | responsible lecturer: switch version | service: class not closed, version differs; `fk_material_publications_version`; history row required |

There is no way back to `draft` and no deletion (`material_publications_no_delete`).

**What a student sees (derived, not stored)**

| `status` | Time | `visibility` for lecturers | Student |
|---|---|---|---|
| `draft` | – | `draft` | not listed, not allowed |
| `hidden` | – | `hidden` | not listed, not allowed |
| `published` | `now < release_at` | `scheduled` | not listed, not allowed |
| `published` | `release_at <= now` (or no release time) and `now < available_until` (or no end time) | `shown` | listed, allowed |
| `published` | `available_until <= now` | `expired` | not listed, not allowed |

`now` is `DbClock.now()`.

**Material version**: created once, never changed. Versions are numbered 1, 2, 3, … per material.

## 5. Validation rules (DTO level)

| Field | Rule |
|---|---|
| `title` | required; 1 to 200 characters after trimming |
| `category` | optional; one of `syllabus`, `lecture`, `reading`, `exercise`, `other`; default `lecture` |
| `description` | optional; at most 2000 characters |
| `file` | one file part; name at most 255 characters; ending in `MATERIAL_ALLOWED_EXTENSIONS`; size 1 to `MATERIAL_MAX_BYTES` bytes |
| `externalUrl` | starts with `http://` or `https://`; valid URL; at most 2048 characters |
| file and `externalUrl` | exactly one of the two |
| `changeNote` | optional; at most 1000 characters |
| `materialId`, `materialVersionId` | UUID |
| `unitType` | `chapter` or `week` |
| `unitNo` | integer 1 to 99 |
| `sortOrder` | integer 0 to 999; default 0 |
| `releaseAt`, `availableUntil` | optional; ISO date-time with offset; `null` clears the value on update |
| `allowDownload` | boolean; default true |
| `note` (switch) | optional; at most 500 characters |

The upper bounds for `description`, `changeNote`, `note`, `unitNo` and `sortOrder` are chosen here; the schema allows more.

## 6. Settings added to `.env.example`

| Name | Meaning |
|---|---|
| `MATERIAL_MAX_BYTES` | largest file accepted; default 52428800 (50 × 1024 × 1024) |
| `MATERIAL_ALLOWED_EXTENSIONS` | comma-separated endings; default `pdf,doc,docx,ppt,pptx,xls,xlsx,png,jpg,jpeg,gif,webp,zip` |
