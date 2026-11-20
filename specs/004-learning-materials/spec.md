# Feature Specification: Learning materials

**Feature Branch**: `004-learning-materials` (Spec Kit feature id; working branches follow `CONTRIBUTING.md`)

**Created**: 2026-11-12

**Status**: Draft

**Sprint**: 1

**Plan task**: 1.12

**Stories**: US-2.1 Materials and versions, US-2.2 Publish to a class, US-2.3 Student access (8 story points, all Must)

**Use cases / function codes**: UC-5 Create material, UC-6 Upload material version, UC-19 Upload course syllabus, UC-7 Organize content by chapter or week, UC-8 Publish material, UC-9 Switch published version, UC-10 Hide published material, UC-3 View released materials; F2.1, F2.2, F2.3, F2.4

**Business rules**: BR3 (material release: published per class by the responsible lecturer as a specific version; no access to unpublished, hidden or not-yet-released material, also through a direct link; a version switch is explicit and keeps history), BR2 (only an active enrollment gives access), BR16 (publishing belongs to the responsible lecturer), BR1, BR15; relationship ER4. Non-functional: NFR5, NFR6, NFR7, NFR8. The rules are defined in [`docs/requirements/business-rules.md`](../../docs/requirements/business-rules.md); each acceptance criterion below names the rules it checks.

**Input**: SRS version 1, sections 3.3 (the eight use cases above), 4.3, 5 (Activity 2, State 3) and 9 (assumptions 2, 3, 4); UI sketches 3 and 5; test plan Sprint 1, section 5.3 (decision table for access to a material).

## User Scenarios & Testing *(mandatory)*

The order follows the rank of the stories in the Sprint 1 backlog.

### User Story 1 - Create materials and upload versions (Priority: P1)

A lecturer who teaches a class of a course creates a learning material for that course and uploads its versions: a file of an allowed type up to 50 MB, or an external link. Each upload is a new version; earlier versions are kept and stay available to lecturers. An Admin can provide the syllabus of a course in the same way. (US-2.1; UC-5, UC-6, UC-19)

**Why this priority**: Rank 9 of the sprint. Nothing can be published or opened before a material and a version exist.

**Independent Test**: As L2 (lecturer of class A, course `SE101`) upload a third version to M1, try a forbidden type and the two files at the size limit; as L1 create a material with a link; as L3 and as a student try the same and get "not allowed".

**Acceptance Scenarios**:

1. **AC-004-US1-01** **Given** L1 teaches a class of course `SE101`, **When** L1 chooses "New material", enters a title, a category and a description and adds a PDF file, **Then** the material exists with version 1 and is shown in the materials of the course; no student sees it until it is published to a class. **Rules:** BR1, BR3.
2. **AC-004-US1-02** **Given** M1 has versions 1 and 2, **When** L2 uploads `week1-v3.pdf` (1 MB) to M1 with the change note "Fix typo", **Then** version 3 exists with that note, and versions 1 and 2 are unchanged. (T-2.1-1) **Rules:** BR3.
3. **AC-004-US1-03** **Given** the upload form, **When** L2 uploads `setup.exe` to M1, **Then** it is refused with a message at the form and no version is created. (T-2.1-2) **Rules:** none.
4. **AC-004-US1-04** **Given** the "New material" form, **When** L1 enters the title "Reading list" and the external link `https://example.org/reading` instead of a file, **Then** the material is created with the link as version 1. (T-2.1-3, first half) **Rules:** none.
5. **AC-004-US1-05** **Given** a PDF file of exactly 52,428,800 bytes, **When** L2 uploads it to M1, **Then** it is accepted and a new version is created. (T-2.1-4) **Rules:** none.
6. **AC-004-US1-06** **Given** a PDF file of 52,428,801 bytes, **When** L2 uploads it to M1, **Then** it is refused before the upload completes and no version is created. (T-2.1-5) **Rules:** none.
7. **AC-004-US1-07** **Given** the upload form, **When** the lecturer enters a link that is not a web link (for example `ftp://files.example.org/a.pdf` or plain text), **Then** it is refused and nothing is saved. **Rules:** none.
8. **AC-004-US1-08** **Given** the "New material" form, **When** the title is missing, or neither a file nor a link is given, or both are given, **Then** the field is marked and nothing is saved. **Rules:** none.
9. **AC-004-US1-09** **Given** L3 has no teaching assignment, and L1 teaches no class of course `DB101`, **When** L3 asks for the materials of `SE101` or L1 creates a material in `DB101`, **Then** the answer is "not allowed" and nothing changes. **Rules:** BR1.
10. **AC-004-US1-10** **Given** a material with several versions, **When** a lecturer who teaches a class of its course opens it, **Then** all versions are listed with number, file name or link, size, change note, uploader and time, and each can be opened; no version can be edited or removed. **Rules:** BR15.
11. **AC-004-US1-11** **Given** A1 is an Admin and course `DB101` exists, **When** A1 chooses "Upload syllabus", enters a title and adds a file or a link, **Then** the course has a material of category syllabus with that version; **When** the course already has a syllabus and A1 uploads again with a change note, **Then** the syllabus has a new version and the earlier ones are kept. Publishing it to a class stays with the responsible lecturer. **Rules:** BR1, BR16.
12. **AC-004-US1-12** **Given** A1 holds only the Admin role, **When** A1 creates a material of another category or adds a version to a material that is not a syllabus, **Then** the answer is "not allowed". **Rules:** BR1.
13. **AC-004-US1-13** **Given** a student, **When** the student asks for the materials of a course or for the file of a version by its address, **Then** the answer is "not allowed". **Rules:** BR1, BR3.

---

### User Story 2 - Publish a version to a class (Priority: P2)

The responsible lecturer of a class publishes one version of a material to the class, in a chapter or week with an order, optionally with a release time, an end time and whether download is allowed. A material is published at most once per class; the responsible lecturer can switch it to another version, hide it and show it again, and every switch of version is kept in a history. Any lecturer of the class may place a material in a chapter or week as a draft entry. (US-2.2; UC-7, UC-8, UC-9, UC-10; State 3)

**Why this priority**: Rank 10. It is the step that puts the right material in front of the students at the right time, and it is reserved to one person per class.

**Independent Test**: As L1 in class A publish M2 with a release time, switch M1 to version 2, hide and show it; as L2 and as A1 try to publish; as L1 try to publish M3 of another course.

**Acceptance Scenarios**:

1. **AC-004-US2-01** **Given** M2 is not published in class A, **When** L1 chooses "Publish", picks version 1, week 2 with order 1 and sets no release time, **Then** class A has one publication of M2 in the state published, its history has a first row with that version, L1 and the time, and students of class A see it at once. **Rules:** BR3, BR16.
2. **AC-004-US2-02** **Given** M2 is not published, **When** L1 publishes version 1 of M2 to class A in week 2 with the release time tomorrow 08:00, **Then** the entry is shown to lecturers as scheduled and S1 does not see M2 today. (T-2.2-3) **Rules:** BR3.
3. **AC-004-US2-03** **Given** L2 is a supporting lecturer of class A, **When** L2 publishes version 1 of M2 to class A, **Then** the answer is "not allowed" and nothing changes; an Admin gets the same answer. (T-2.2-1) **Rules:** BR16.
4. **AC-004-US2-04** **Given** M3 belongs to course `DB101`, **When** L1 publishes M3 to class A (course `SE101`), **Then** it is refused. (T-2.2-4) **Rules:** none.
5. **AC-004-US2-05** **Given** the publication form, **When** L1 sets an end time that is not after the release time, **Then** it is refused, the form stays open and nothing is saved. **Rules:** none.
6. **AC-004-US2-06** **Given** version 1 of M1 is published to class A, **When** L1 chooses "Change version", picks version 2 and adds a note, **Then** the publication points to version 2, its history has two rows (the second with the note), and students now open version 2. (T-2.2-2) **Rules:** BR3.
7. **AC-004-US2-07** **Given** M1 is published to class A, **When** L1 chooses "Hide", **Then** the publication is hidden: lecturers see it as hidden, students no longer see it in the list and cannot open it, also with a direct link. **Rules:** BR3.
8. **AC-004-US2-08** **Given** the publication of M1 is hidden, **When** L1 chooses "Show", **Then** it is published again with the same version, place and release conditions. **Rules:** BR3.
9. **AC-004-US2-09** **Given** M1 is published to class A, **When** L1 unticks "Allow download" on the publication, **Then** students are offered only the view in the browser. (precondition of T-2.3-4) **Rules:** BR3.
10. **AC-004-US2-10** **Given** M1 is already published to class A, **When** a second publication of M1 to class A is asked for, **Then** it is refused: the class keeps one publication per material. **Rules:** none.
11. **AC-004-US2-11** **Given** L2 is a supporting lecturer of class A, **When** L2 places M2 in week 3 with order 2, **Then** a draft entry is saved that students do not see; **When** L2 later changes its chapter, week or order, **Then** the change is saved; **When** L2 places M3 of another course, **Then** it is refused. **Rules:** BR3, BR16.
12. **AC-004-US2-12** **Given** class A is closed, **When** the responsible lecturer publishes, shows again, places, moves, switches the version of or hides a material in it, **Then** each is refused; what was published stays readable. (SRS assumption 4) **Rules:** none.
13. **AC-004-US2-13** **Given** a published material, **When** L1 picks as new version a version of another material, or the version that is already published, **Then** it is refused. **Rules:** none.
14. **AC-004-US2-14** **Given** class A has entries in several states, **When** a lecturer of class A opens the content page, **Then** every material of the course is listed with its newest version, the version placed or published in this class (chapter or week, order, release time) and its state: Shown, Scheduled, Hidden, Draft or not placed; supporting lecturers see no "Publish", "Hide" or "Show" buttons; "History" shows all versions the publication has pointed to. **Rules:** none.

---

### User Story 3 - Students open the released materials of their class (Priority: P3)

A student with an active enrollment sees the published materials of the class whose release time has passed and whose end time has not, grouped by chapter or week, and opens them. Every request for a material is checked again, also when it comes from a direct link. (US-2.3; UC-3; Activity 2)

**Why this priority**: Rank 11. It is the first thing a student does in the LMS and the end of the Sprint 1 goal ("an enrolled student opens a material published by the responsible lecturer").

**Independent Test**: As S1 open the materials of class A and M1; repeat the direct address of the file as S3, as L3, after L1 hid M1, and with download switched off.

**Acceptance Scenarios**:

1. **AC-004-US3-01** **Given** M1 is published and visible in class A and S1 is enrolled, **When** S1 opens the materials page of class A, **Then** M1 is listed under "Week 1" in the order the lecturer set; **When** S1 chooses "Open", **Then** the PDF opens in the browser. (T-2.3-1) **Rules:** BR2, BR3.
2. **AC-004-US3-02** **Given** L1 has hidden the publication of M1, **When** S1 requests the address of the file copied before, **Then** the answer is "not allowed". (T-2.3-2) **Rules:** BR3.
3. **AC-004-US3-03** **Given** S3 is not enrolled in class A, **When** S3 requests the address of the file of M1, **Then** the answer is "not allowed". (T-2.3-3) **Rules:** BR2, BR3.
4. **AC-004-US3-04** **Given** L1 has set "download not allowed" on the publication of M1, **When** S1 requests the download address, **Then** the answer is "not allowed"; **When** S1 opens M1 in the browser, **Then** it is shown; the list marks the material "View only". (T-2.3-4) **Rules:** BR3.
5. **AC-004-US3-05** **Given** M2 is published to class A with a release time, **When** the current time equals the release time, **Then** S1 sees M2 in the list and opens it. (T-2.3-5) **Rules:** BR3.
6. **AC-004-US3-06** **Given** the same publication, **When** the current time is one second before the release time, **Then** M2 is not in S1's list and a request for its file is "not allowed". (T-2.3-6) **Rules:** BR3.
7. **AC-004-US3-07** **Given** M2 is published to class A with an end time that has passed, **When** S1 requests its file, **Then** the answer is "not allowed" and M2 is not in the list. (T-2.3-7) **Rules:** BR3.
8. **AC-004-US3-08** **Given** L1 has hidden the publication of M1 and L2 is a supporting lecturer of class A, **When** L2 opens M1 from the materials of class A, **Then** it opens. (T-2.3-8) **Rules:** BR1.
9. **AC-004-US3-09** **Given** L3 has no assignment in class A, **When** L3 requests the file of M1, **Then** the answer is "not allowed". (T-2.3-9) **Rules:** BR1.
10. **AC-004-US3-10** **Given** a published material whose version is a Word file, **When** S1 chooses it, **Then** the file is downloaded; **Given** a published material whose version is an external link, **When** S1 chooses it, **Then** the link opens in a new tab. (T-2.1-3, second half) **Rules:** none.
11. **AC-004-US3-11** **Given** S2's enrollment in class A is suspended, **When** S2 requests M1, **Then** the answer is "not allowed" from the next request on; **When** the enrollment is active again, **Then** S2 opens M1 again. (T-1.5-1, T-1.5-3) **Rules:** BR2.
12. **AC-004-US3-12** **Given** class A is closed and S1 is still actively enrolled, **When** S1 opens M1, **Then** it still opens; the page shows the read-only notice. (T-1.2-4) **Rules:** none.
13. **AC-004-US3-13** **Given** a material is only placed as a draft entry, **When** a student lists the materials or requests it by its address, **Then** it is not listed and the request is "not allowed". **Rules:** BR3.
14. **AC-004-US3-14** **Given** a publication of a class in which the student is not enrolled, or an address with a made-up id, **When** the student requests it, **Then** both give the same "not allowed" answer. **Rules:** BR2, BR3.
15. **AC-004-US3-15** **Given** the published version of M1 was switched from version 1 to version 2, **When** S1 opens M1, **Then** S1 gets version 2; version 1 is no longer handed to students. **Rules:** BR3.
16. **AC-004-US3-16** **Given** A1 holds only the Admin role, **When** A1 requests the materials of class A or the file of a publication, **Then** the answer is "not allowed". (Decided 13 Nov 2026: an Admin does not open the materials of a class.) **Rules:** BR1.

---

### Edge Cases

- A file whose name ends in an allowed extension but whose content is something else: it is stored and later handed out only as the type of its extension, with the instruction to the browser not to guess another type; it is never run on the server.
- A file name with spaces or non-English letters: kept as the display name; the stored name is generated.
- Two lecturers upload a version of the same material at the same moment: both succeed and get consecutive version numbers.
- The upload is interrupted or refused: no version exists and no file remains.
- A material that cannot be shown in the browser (anything but a PDF file or an image, for example a Word or zip file): "download not allowed" cannot be chosen for it. The form hides or disables the option and the system refuses such a request; these files are always downloadable. (Decided 13 Nov 2026)
- An external link with download not allowed: "download not allowed" cannot be chosen for a link either. The form keeps the option ticked and disabled, and the system refuses a request that publishes a link, changes the settings of a link publication, or switches to a link version with download not allowed, as it does for the files above (409 `download_required` in contracts/api.md). (Decided 19 Nov 2026)
- The release time is set in the past: the material is visible at once.
- A release time without an end time, or an end time without a release time: both are accepted.
- At the exact end time the material is no longer visible.
- The responsible lecturer is replaced: existing publications stay; the new responsible lecturer can change them, the former one cannot.
- A lecturer's assignment in the class ends while a file is being downloaded: that download finishes; the next request is refused.
- A lecturer teaches a class of the course that is closed: the lecturer can still upload versions for the course (uploading is not publishing), but cannot publish in the closed class.
- A draft entry that was never published is no longer wanted: it stays as a draft (nothing is deleted); students never see it.
- The class is a draft with enrolled students: publishing is allowed (the class is not closed) and enrolled students see released materials.

## Requirements *(mandatory)*

### Functional Requirements

**Materials and versions**

- **FR-001**: A lecturer with a current teaching assignment in a class of a course MUST be able to create a material for that course with title, category (syllabus, lecture, reading, exercise, other) and description, together with its first version. (US-2.1; UC-5)
- **FR-002**: A version MUST be either one file or one external web link. Allowed files are PDF, Word, PowerPoint, Excel, common image formats and zip, up to 50 MB (52,428,800 bytes inclusive). The size limit and the list of types MUST be configuration values. (US-2.1; SRS assumption 2; test plan 5.2)
- **FR-003**: A file of another type or above the size limit MUST be refused before the upload completes; no version and no stored file remain. (US-2.1; UC-5 4b)
- **FR-004**: Uploading to an existing material MUST create a new version with the next version number and an optional change note. Earlier versions MUST be kept and MUST NOT be editable or removable. (US-2.1; UC-6; ER4)
- **FR-005**: Lecturers who teach a class of the course MUST be able to list the materials of the course and to open every version. (US-2.1; backlog "old versions stay available to lecturers")
- **FR-006**: An Admin MUST be able to create a material of category syllabus for a course and to add versions to a syllabus; an Admin MUST NOT create or change materials of other categories. (US-2.1; UC-19)
- **FR-007**: A material MUST NOT be visible to any student until it is published to a class. (US-2.1; UC-5 postcondition)

**Publication**

- **FR-008**: The responsible lecturer of a class MUST be able to publish one version of a material to the class with a chapter or week, an order, an optional release time, an optional end time and a download flag (default: allowed). Supporting lecturers and Admins MUST NOT publish. (US-2.2; UC-8; BR16)
- **FR-009**: Only materials of the class's course MUST be publishable or placeable in the class. (US-2.2; ER4)
- **FR-010**: A class MUST have at most one publication per material. (US-2.2)
- **FR-011**: An end time MUST be after the release time when both are set. Without a release time the material is visible at once. (US-2.2; UC-8 3a, 4b)
- **FR-012**: The responsible lecturer MUST be able to switch a published material to another version of the same material, with an optional note; every version a publication has pointed to MUST be kept in a history with who and when. (US-2.2; UC-9; BR3)
- **FR-013**: The responsible lecturer MUST be able to hide a published material and to show a hidden one again; hiding deletes nothing. (US-2.2; UC-10; UC-8 1a)
- **FR-014**: The responsible lecturer MUST be able to change the release time, the end time and the download flag of a publication. (US-2.2; F2.3 "update"; T-2.3-4)
- **FR-015**: Any lecturer with a current assignment in a class MUST be able to place a material of the course in a chapter or week with an order as a draft entry, and to change the chapter, week or order of an entry. A draft entry is invisible to students. (US-2.2; UC-7; SRS assumption 3)
- **FR-016**: In a closed class, publishing, showing again, placing, moving, switching the version, changing the release conditions and hiding MUST be refused. (US-1.2; SRS assumption 4)
- **FR-017**: Lecturers of a class MUST see every entry of the class with its state (shown, scheduled, expired, hidden, draft) and the history of its versions. (US-2.2; UI 5)
- **FR-018**: Publishing, switching the version, hiding, showing and changing the release conditions MUST each leave an audit entry with actor, time and old and new values. (NFR7; BR15)

**Student access**

- **FR-019**: A student with an active enrollment MUST see the published materials of the class whose release time has passed (or is not set) and whose end time has not been reached (or is not set), grouped by chapter or week and ordered as the lecturer set. (US-2.3; UC-3)
- **FR-020**: PDF files and images MUST open in the browser; other files MUST download; an external link MUST open in a new tab. (US-2.3; UC-3 5, 5a, 5b)
- **FR-021**: When download is not allowed for a publication, students MUST be offered only the view in the browser, and a request for the download MUST be refused. Download can be disallowed only for PDF files and images; for every other file and for an external link the system MUST refuse to switch download off. (US-2.3; UC-3 5c; decisions of 13 and 19 Nov 2026)
- **FR-022**: Every request for a published material or its file MUST be checked again for enrollment, publication state and release window, also when it comes from a direct link; a request for a material that is hidden, a draft, not yet released, expired, or of a class the student is not actively enrolled in MUST be refused as "not allowed", in the same way as for a material that does not exist. (US-2.3; BR3; UC-3 3a, 4a; NFR6)
- **FR-023**: A lecturer with a current assignment in the class MUST be able to open the class's publications in any state. (test plan 5.3, rule R6)
- **FR-024**: Students MUST always receive the version that is currently published, never another version of the material. (US-2.2; BR3)
- **FR-025**: Files MUST be reachable only through these checked requests; there is no address that hands out a stored file without a check. (Architecture 4, "Files")
- **FR-026**: The release window MUST be judged by the server's clock, never by a time sent from the browser. (Constitution, Time)
- **FR-027**: In a closed class, students with an active enrollment MUST still be able to open the published materials. (US-1.2; UC-16 postcondition)

### Key Entities

- **Material**: a learning material of one course: title, category, description, creator.
- **Material version**: one upload of a material: version number, either a stored file (name, type, size) or an external link, an optional change note, uploader and time. Never changed.
- **Material publication**: the place of one material in one class: the version shown, chapter or week with number and order, state (draft, published, hidden), optional release time and end time, download flag, who published it and when. One per class and material; never deleted.
- **Publication version history**: for one publication, every version it has pointed to, with who changed it, when, and an optional note.
- **Stored file**: the content of a file version, kept on the server's file storage under a generated name.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A lecturer uploads a 10 MB file as a new version and the responsible lecturer publishes it to a class in 2 minutes or less in total.
- **SC-002**: A student who is signed in finds and opens a published PDF of a class in 1 minute or less; together with sign-in this supports NFR8 (4 of 5 first-time users sign in and open a published material within 3 minutes).
- **SC-003**: All seven rules of the decision table "access to a material" (test plan 5.3) hold in automated tests, each with its cases, including the two boundary cases at the release time.
- **SC-004**: 100% of the requests for a material that is hidden, a draft, unreleased, expired or of another class are refused, also by direct address; the answer does not differ from the one for a made-up address.
- **SC-005**: A file of exactly 52,428,800 bytes is accepted and a file of 52,428,801 bytes is refused, in automated tests.
- **SC-006**: Every switch of a published version leaves one history row; after n switches a publication has n + 1 history rows.
- **SC-007**: After a material is hidden or a student's enrollment is suspended, the student's very next request for it is refused.
- **SC-008**: An ordinary materials page of a class (up to 50 entries) loads within 3 seconds (NFR1).

## Assumptions

- **Lecturers and hidden or unreleased material.** A lecturer who currently teaches the class opens its publications in any state (test plan 5.3, rule R6 and case T-2.3-8; confirmed by the Product Owner on 13 Nov 2026).
- **Admin and class materials.** Refused (decided 13 Nov 2026; story 3, scenario 16). The Admin does see and open the syllabus materials of a course, which the Admin uploads.
- **Who places and who publishes** follows SRS assumption 3: any lecturer of the class places and moves entries; only the responsible lecturer publishes, hides, shows, switches the version and changes release conditions.
- **Moving a published entry.** A supporting lecturer may also change the chapter, week or order of an entry that is already published (UC-7 3a sets no limit); this changes where students find it, not whether.
- **"Common image formats"** are PNG, JPEG, GIF and WebP. The default list of allowed file endings is pdf, doc, docx, ppt, pptx, xls, xlsx, png, jpg, jpeg, gif, webp, zip. SVG is left out because it can carry scripts.
- **Type check by file ending.** A file is accepted when its name ends in an allowed ending; the content is not inspected. It is always handed out as the type of its ending.
- **Change note** is optional (the database allows none and no use case refuses a missing note).
- **Category of a lecturer's material.** A lecturer may choose any category, including syllabus.
- **"View only" and files the browser cannot show.** Download not allowed means: the LMS offers no download and refuses the download address. It cannot stop a browser from saving a file it displays. For a file that the browser cannot show (not a PDF and not an image) the option does not exist: download is always allowed (Decided 13 Nov 2026). The same holds for an external link, which the LMS never downloads (Decided 19 Nov 2026).
- **End time** is exclusive: at the end time itself the material is no longer visible. The SRS says "end time has not [passed]"; the release time is inclusive (test plan 5.2).
- **Students in a draft class** see released materials like in an active class; the SRS only makes a closed class special.
- **No editing or archiving of a material's title, category or description, and no deletion of versions** in Sprint 1: no use case asks for them.
- **No notification** when a material is published or switched: BR20 names "material updates", but notifications are feature 011 (Sprint 3) and SRS version 1 has no acceptance bullet for them here.
- **Dependencies**: feature 001 (skeleton, files volume, database clock, seed with M1 to M3), feature 002 (guards and the shared class checks, among them the material check), feature 003 (the class page frame for the Materials tab; class and enrollment data).

## Decisions of 13 Nov 2026

Answered by the Product Owner and the Scrum Master (`Questions_Human.md`, B11 to B15 and A5):

- An Admin does not open the materials of a class.
- Lecturers of the class see hidden and not-yet-released publications.
- Every lecturer of the class may place drafts by chapter or week; only the responsible lecturer publishes.
- "Download not allowed" exists only for PDF files and images (changed from the first draft).
- Uploads are checked by file ending and size only.
- A closed class refuses new publications and version switches.

## Decisions of 14 Nov 2026

Answered by the Tech Lead (`Questions_Human.md`, section E):

- E8: the web client gets unit tests (changed from the draft, which tested the client through browser journeys only). In this feature they cover the upload form (file ending, size, link), the publish form, including the rule of 13 Nov 2026 that download can be switched off only for PDF files and images, the lecturer page with its state labels and actions per role, and the students' materials page. No requirement of this spec changes.
