# Quickstart: check learning materials by hand

For a developer or the tester. Contract: [contracts/api.md](contracts/api.md). Seed accounts sign in with `SEED_PASSWORD` on the "Admin sign-in" form. Seed materials: M1 "Week 1 slides" (versions 1 and 2, version 1 published to class `SE101-A` in week 1), M2 "Week 2 slides" (not published), M3 "DB syllabus" (course `DB101`).

## Prerequisites

1. Features 001, 002 and 003 are running (`docker compose up -d --build`), with `OIDC_STUB=true` and `ALLOW_TEST_ACCOUNTS=true`.
2. Reset and reload the seed (quickstart of feature 001, part B step 7).
3. In `e2e/`: `node fixtures/build-files.mjs` writes `fixtures/files/week1-v3.pdf` (1 MB), `setup.exe` (1 MB of dummy bytes) and `notes.docx`.
4. Three browsers or private windows: L1 (`l1@lms.test`, responsible lecturer of class A), L2 (`l2@lms.test`, supporting), S1 (`s1@lms.test`, student of class A).

Run the parts in order; reload the seed before part D.

## A. Materials and versions (US-2.1)

| # | Step | Expected result |
|---|---|---|
| 1 | As L2: "My classes" → `SE101-A` → tab "Materials" | The lecturer page: "Week 1 slides" (newest version 2; in this class: version 1, Week 1, Shown) and "Week 2 slides" (version 1; Not placed). L2 sees "Upload version" and "Place" but no "Publish" or "Hide" |
| 2 | "Upload version" on "Week 1 slides": `week1-v3.pdf`, note "Fix typo" | Version 3 is listed with the note, L2's name and the time; versions 1 and 2 are unchanged; the class still shows version 1 (T-2.1-1) |
| 3 | "Upload version": `setup.exe` | Refused in the dialog: "This file type is not allowed."; still three versions (T-2.1-2) |
| 4 | As L1: "New material": title "Reading list", category Reading, link `https://example.org/reading` | "Reading list" appears with version 1 of kind link (T-2.1-3, first half) |
| 5 | As L1: "New material" with a link `ftp://files.example.org/a.pdf`; then without a title | Each refused in the dialog; nothing new in the list |
| 6 | As L1 open "Week 1 slides" → version 1 → "Open" | The first PDF opens: old versions stay available to lecturers |
| 7 | Sign in as `l3@lms.test` and request `https://localhost/api/courses/<SE101 id>/materials` | 403 `not_allowed` |
| 8 | As `admin@lms.test`: "Courses" → `DB101` → "Syllabus" | "DB syllabus" with version 1. "New version": a PDF with note "2026 edition" → version 2, version 1 kept |
| 9 | As Admin request `POST /api/courses/<SE101 id>/materials` with category `lecture` (browser tools or curl with the session) | 403 `not_allowed` |
| 10 | In `backend/`: `npm run test:api -- versions` | Passes, including "exactly 52,428,800 bytes accepted" and "52,428,801 bytes refused, no version, no file left" (T-2.1-4, T-2.1-5) |

## B. Publish to a class (US-2.2)

| # | Step | Expected result |
|---|---|---|
| 1 | As L2 request to publish: in the lecturer page there is no "Publish" button; send `POST /api/classes/<A id>/publications` from the browser tools | 403 `not_allowed` (T-2.2-1) |
| 2 | As L2: "Place" on "Week 2 slides": Week 3, order 2 | State Draft, Week 3. As S1 reload the materials of class A: "Week 2 slides" is not there |
| 3 | As L1: "Publish" on "Week 2 slides": version 1, Week 2, order 1, release time tomorrow 08:00 | State Scheduled, Week 2. As S1: still not listed (T-2.2-3) |
| 4 | As L1: "Release settings" on "Week 2 slides": clear the release time | State Shown. As S1 reload: "Week 2 slides" under Week 2 |
| 5 | As L1: "Change version" on "Week 1 slides": version 2, note "Corrected slides" | The class shows version 2. "History": two rows, the newer with the note, L1 and the time (T-2.2-2) |
| 6 | As L1: "Publish" on "Reading list": Week 1, order 2 | Shown. As S1: "Reading list" under Week 1 after "Week 1 slides"; "Open link" opens `https://example.org/reading` in a new tab (T-2.1-3, second half) |
| 7 | As L1 send `POST /api/classes/<A id>/publications` with the id of "DB syllabus" and its version | 409 `material_publications_same_course` (T-2.2-4). The lecturer page of class A does not offer materials of `DB101` |
| 8 | As L1: "Release settings" on "Week 2 slides": release tomorrow 10:00, end tomorrow 09:00 | Refused in the dialog: "The end time must be after the release time."; nothing changes |
| 9 | As L1: "Hide" on "Week 2 slides"; then "Show" | Hidden, then Shown again with Week 2 and the same version |
| 10 | As `admin@lms.test` send the publish request of step 1 | 403 `not_allowed` |

## C. Student access (US-2.3)

| # | Step | Expected result |
|---|---|---|
| 1 | As S1: "My classes" → `SE101-A` → "Materials" | Groups "Week 1", "Week 2" in order; each entry with title, type and size (T-2.3-1) |
| 2 | "Open" on "Week 1 slides"; copy the address of the tab | The PDF (now version 2) opens in the browser |
| 3 | As L1 "Hide" "Week 1 slides". As S1 reload the copied address, then the materials page | "Not allowed"; the entry is gone from the list (T-2.3-2) |
| 4 | As L2 (supporting): open "Week 1 slides" from the lecturer page of class A | It opens although it is hidden (T-2.3-8). Then as L1 "Show" it again |
| 5 | Sign in as `s3@lms.test` and paste the copied address; then sign in as `l3@lms.test` and paste it | "Not allowed" for S3 (T-2.3-3) and for L3 (T-2.3-9) |
| 6 | As L1: "Release settings" on "Week 1 slides": untick "Allow download" | As S1 reload: the entry is marked "View only" and has no "Download" |
| 7 | As S1 request the copied address with `?download=1`; then "Open" | 403 "Not allowed" for the download; the view in the browser works (T-2.3-4). Then L1 ticks "Allow download" again |
| 8 | As L1 upload `notes.docx` as a new material "Notes", publish it to Week 2. As S1 choose it | The file is downloaded (not shown in the browser) |
| 9 | As S1 open `https://localhost/classes/<A id>/materials/<publication id of Week 1 slides>` | The page of that one material with its "Open" action. With a made-up publication id: "Not allowed" |
| 10 | As `admin@lms.test` request `GET /api/classes/<A id>/publications` | 403 `not_allowed` |
| 11 | In `backend/`: `npm run test:api -- access-decision-table` | Passes: rules R1 to R7 of test plan 5.3, with "now equals the release time → visible", "one second before → not allowed", "after the end time → not allowed" (T-2.3-5, T-2.3-6, T-2.3-7) |

## D. With enrollment status and a closed class (cases shared with feature 003)

Reload the seed.

| # | Step | Expected result |
|---|---|---|
| 1 | As S2 open "Week 1 slides" in class A and copy the address | The PDF opens |
| 2 | As A1: roster of `SE101-A` → Student Two → Suspended, reason "Long absence". As S2 reload the copied address | "Not allowed" (T-1.5-1, second half) |
| 3 | As A1: Student Two → Active, reason "Returned". As S2 reload | The PDF opens again (T-1.5-3) |
| 4 | As A1: "Classes" → "Close" on `SE101-A`. As S1 open "Week 1 slides" | It still opens; the class page shows "This class is closed. It is read-only." (T-1.2-4) |
| 5 | As L1 open the lecturer page of the closed class | No "Publish", "Place", "Hide", "Change version" or "Release settings" buttons. Sending `POST /api/publications/<id>/hide` → 409 `class_closed`; sending the publish request for "Week 2 slides" → 409 `material_publications_class_closed` |
| 6 | Reload the seed | – |

## E. Data checks

| # | Step | Expected result |
|---|---|---|
| 1 | After part B: `docker compose exec db psql -U lms -d lms -c "select action, old_data, new_data, reason from audit_logs where action like 'publication.%' order by occurred_at"` | Rows for publish, update, switch_version (with the note as reason), hide, show |
| 2 | `docker compose exec api ls /data/files/tmp` | Empty: no temp file is left after accepted or refused uploads |
| 3 | `curl -k -i` on a file address with S1's session cookie | Headers `X-Content-Type-Options: nosniff`, `Cache-Control: private, no-store`, `Content-Disposition: inline; filename=…` |
| 4 | Try `https://localhost/data/files/…` or any address outside `/api` for a stored file | The client's "Not found" page: files are reachable only through the API |

## F. Timing and browsers (SC-001, SC-002, NFR8)

| # | Step | Expected result |
|---|---|---|
| 1 | With a stopwatch: L2 uploads a 10 MB PDF as a new version, L1 switches the class to it | 2 minutes or less in total |
| 2 | S1, already signed in, finds and opens "Week 1 slides" | 1 minute or less |
| 3 | Repeat part C steps 1 and 2 in Chrome, Edge and Firefox | The PDF and a PNG open in each browser |

## G. Automated

| Command | Expected |
|---|---|
| `npm test` in `backend/` | Unit tests of `materials` pass; coverage of services ≥ 80% |
| `npm run test:api -- materials` in `backend/` | All files of `backend/test/materials` pass |
| `npm test` in `frontend/` | The client unit tests of `features/materials` pass |
| `npm test` in `e2e/` (seed reloaded) | `materials-upload`, `materials-publish`, `materials-student` pass |
