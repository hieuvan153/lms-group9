# Research: Learning materials

Decisions with a real alternative.

## R1. How an allowed file type is recognized

- **Decision**: by the ending of the file name, against the configured list; the type sent back to the browser comes from a fixed table per ending, together with `X-Content-Type-Options: nosniff`.
- **Rationale**: the requirement is a list of document kinds a lecturer may upload (US-2.1), and uploaders are staff, not anonymous users. The ending is known when the part's header arrives, so a wrong type is refused before the content is read ("refused before the upload completes"). A file with a false ending is harmless on the server (never executed) and is handed out only as the declared type, which the browser must not reinterpret.
- **Alternatives considered**: inspecting the first bytes with a detection library (a new dependency, can only run after bytes have arrived, and Office files are zip containers that such libraries tell apart only partly); trusting the MIME type sent by the browser (set by the client, differs between browsers).

## R2. Where the upload goes while it arrives

- **Decision**: multer disk storage into `<FILES_DIR>/tmp`, then a rename to the final key by `LocalVolumeStorage.save`.
- **Rationale**: files are up to 50 MB and 30 users may be active; holding uploads in memory would cost up to 50 MB each. The temp folder is on the same volume as the final place, so the move is a rename and never a second copy. multer is already part of NestJS's Express platform, so nothing new is installed.
- **Alternatives considered**: memory storage (simple, but memory use grows with file size and parallel uploads); streaming the request straight to the final key with a hand-written multipart parser (more code and its own error cases).

## R3. Storage interface

- **Decision**: the interface `FileStorage` with the single implementation `LocalVolumeStorage`, exactly as Class Diagram 4b draws them.
- **Rationale**: the architecture names the storage adapter as the one thing that changes when files move off the server machine (section 1), and the design already has the two classes. The interface has three methods and costs nothing; tests use `LocalVolumeStorage` on a temporary folder, so no test double is needed.
- **Alternatives considered**: calling `fs` from `MaterialsService` directly (contradicts the class diagram and mixes path handling into the service); adding a cloud implementation now (nothing needs it; Constitution III).

## R4. Version numbers under concurrent uploads

- **Decision**: inside the transaction, lock the material row with `SELECT … FOR UPDATE`, read the highest `version_no`, insert the next.
- **Rationale**: two lecturers may upload at the same moment. Without the lock both would compute the same number and one would fail on `uq_material_versions_no` after its file was already stored. One raw statement removes the case.
- **Alternatives considered**: catch the unique violation and retry (more code and a second error path); let the second upload fail with 409 (the lecturer would have to upload 50 MB again).

## R5. One address for viewing and downloading

- **Decision**: `GET /api/publications/:id/file` shows the file in the browser when its type allows it; the same address with `?download=1` forces a download. The download flag of the publication is checked in the service.
- **Rationale**: the test plan speaks of "the file URL" and "the download URL" of a publication (T-2.3-1, T-2.3-4). One endpoint with a parameter keeps the permission check in one place (`openFile`) and matches the design operation `download(publicationId)`.
- **Alternatives considered**: two endpoints `/view` and `/download` (two handlers that must repeat the same checks); a signed temporary link to the file (the architecture forbids direct links: every download goes through the API and the same permission check).

## R6. Draft entries need a version

- **Decision**: placing a material as a draft entry stores the material's newest version in `material_version_id` and writes the first history row.
- **Rationale**: `material_publications.material_version_id` is NOT NULL and the deferred rule `material_publications_history_in_sync` requires a history row for every new publication, also a draft one. The newest version is the natural default; the responsible lecturer chooses the real one when publishing, which adds a history row if it differs.
- **Alternatives considered**: keeping draft placement only in the browser until publication (UC-7 says the placement is saved, and a supporting lecturer prepares it for the responsible lecturer); a separate placement table (a schema change).

## R7. Release window compared with the database clock

- **Decision**: `DbClock.now()` (feature 001) gives the time; the list filter and `ClassPolicy.canViewMaterial` use the same instant rule: visible when `release_at <= now` and `now < available_until`.
- **Rationale**: the constitution requires the server clock; the test plan needs the two boundary cases at the release time to the second (T-2.3-5, T-2.3-6), which an API test can only hit when it can fix the clock. `DbClock` is the one place that can be overridden.
- **Alternatives considered**: `now()` inside the SQL filter (cannot be fixed by a test; boundary cases would have to sleep and still could not hit equality); `new Date()` in the service (application clock, and no single point to override).
