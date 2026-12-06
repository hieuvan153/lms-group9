# Feature Specification: Audit log and backup

**Feature Branch**: `012-audit-backup` (Spec Kit feature id; working branches follow `CONTRIBUTING.md`)

**Created**: 2026-11-12

**Status**: Draft

**Sprint**: 3

**Plan task**: 3.9

**Stories**: US-7.5 Read the audit log (Should, 3 points), US-7.6 Back up and restore the data (Should, 2 points). Split inside this feature: stories 1 and 2 below are US-7.5; stories 3 and 4 are US-7.6.

**Use cases / function codes**: Use Case Diagram 3: UC-23 View audit log (F7.5), UC-24 Back up data, UC-25 Restore data (F7.6). The numbers are those of SRS version 1, which gives the three use cases as outlines; their full specifications are in SRS version 3 ([`srs-v3.md`](../../docs/requirements/srs-v3.md), accepted on 5 Dec 2026, section 3).

**Business rules**: BR15 (significant permission, publication, enrollment, assessment and result changes are logged with actor and time; nothing is deleted automatically), BR12 (the Admin role alone gives no access to answer keys, student responses or grading). Non-functional: NFR7 (auditability), NFR10 (a backup can be restored to a working system). BR14 (integrity monitoring) was named with this feature but has status "Later" in the business rules: this feature contains nothing for it. Also checked by acceptance criteria of this feature: BR1 (role permissions). The rules are defined in [`docs/requirements/business-rules.md`](../../docs/requirements/business-rules.md); each acceptance criterion below names the rules it checks.

**Input**: Product backlog (Sprint 3, ranks 8 and 9), SRS version 1 section 3.3 (UC-23 to UC-25), System Architecture sections 6.1 (backup and restore) and 6.2 (audit trail), Database Design (table `audit_logs`, operations notes), the audit rows already written by features 002 to 007, and the answers of 14 Nov 2026 in `Questions_Human.md` (D20 to D23, E11; summary at the end of this file).

## User Scenarios & Testing *(mandatory)*

The order follows the rank of the stories in the Sprint 3 backlog: the audit log first, then backup and restore.

### User Story 1 - Read the audit log (Priority: P1)

An Admin opens the audit log and finds who changed what and when. (US-7.5; UC-23)

**Why this priority**: Rank 8 of the sprint. The entries already exist (the earlier features write them); without this page nobody can read them, and NFR7 is checked by inspecting the log.

**Independent Test**: As A1, make three changes in the administration pages (create an account, suspend it, change an enrollment status), open the audit log and find each change with the filters.

**Acceptance Scenarios**:

1. **AC-012-US1-01** **Given** entries exist, **When** A1 opens the audit log, **Then** the entries are listed newest first, and each shows the time, the actor (name and e-mail), the action, the kind and identifier of the changed record, the old and new values, and the reason when one was recorded. **Rules:** BR15.
2. **AC-012-US1-02** **Given** entries from several days, **When** A1 sets a start and an end date, **Then** only the entries of that period are listed. **Rules:** none.
3. **AC-012-US1-03** **Given** entries by several users, **When** A1 filters by an actor's name or e-mail, **Then** only that actor's entries are listed. **Rules:** none.
4. **AC-012-US1-04** **Given** entries of several kinds, **When** A1 filters by a kind of change, one of the seven areas of the list of story 2 (for example "Enrollment and teaching"), **Then** only the entries of the changes of that area are listed. (Decided 5 Dec 2026, G18) **Rules:** none.
5. **AC-012-US1-05** **Given** a filter that matches nothing, **When** A1 applies it, **Then** an empty list with the text "No entries match." is shown. (UC-23 3a) **Rules:** none.
6. **AC-012-US1-06** **Given** a lecturer or a student, **When** they open the audit log page or request its data directly, **Then** they get "Not allowed" and see no entry. (UC-23 1a) **Rules:** BR1.
7. **AC-012-US1-07** **Given** an entry written by the system without a signed-in user (for example a restore), **When** A1 reads it, **Then** the actor is shown as "System". **Rules:** none.
8. **AC-012-US1-08** **Given** any entry, **When** anyone tries to change or delete it, **Then** it is refused: the application offers no such function, and a direct change with the application's own database account is refused by the database. (US-7.5 "they cannot be edited") **Rules:** BR15.
9. **AC-012-US1-09** **Given** an entry about a result (publication, correction, regrading) or about a question bank, **When** A1 reads it, **Then** it identifies the record, the actor, the time and the reason, and it contains no mark, no answer key and no response content. (BR12) **Rules:** BR12.
10. **AC-012-US1-10** **Given** an entry "results published" and an entry "assessment published", both about the same assessment, **When** A1 filters by the kind of change "Results", **Then** the entry "results published" is listed and the entry "assessment published" is not; with "Assessments" it is the other way round: an entry is found under the area of its change in the list of story 2, not under the kind of record it names. (Decided 5 Dec 2026, G18) **Rules:** none.

---

### User Story 2 - Every significant change leaves an entry (Priority: P2)

Each change that NFR7 and BR15 name is recorded in the audit log at the moment it is saved, so that the log read in story 1 is complete. (US-7.5; NFR7; Architecture 6.2)

**Why this priority**: The page of story 1 is only useful if no listed change is missing. Features 002 to 007, 009 and 010 write the entries of their own changes; this story checks the whole list in one place and closes the gaps.

**Independent Test**: Run the audit coverage test: it performs each change of the list below once and checks the entry.

The list (NFR7: roles, enrollment, publication, assessments, results; Architecture 6.2: and backups):

| Area | Changes |
|---|---|
| Accounts and roles | account created, suspended, reactivated, local password reset; role granted, role revoked |
| Enrollment and teaching | enrollment created, enrollment status changed; teaching assignment started, ended, responsible lecturer replaced; roster delegation granted, removed |
| Publication of materials | material published, hidden, shown again, published version switched, release conditions changed |
| Question banks | bank permission granted, revoked; question version retired |
| Assessments | assessment published, cancelled, replaced; exam submitted for approval, withdrawn from approval, approved, rejected, returned to draft; exam window recorded; exception recorded (time extension, extra attempt, cancellation of an attempt); an attempt finished after the student's enrollment stopped being active (BR23); responses released; correct answers released |
| Results | results published; score corrected; review request decided; regrading decided |
| Operations | backup created; restore performed |

The Product Owner confirmed this list as sufficient: no area is added (Decided 14 Nov 2026). It was checked against the other decisions of that day:

- **Withdrawal from approval** (a lecturer takes an exam back while it waits for approval) is added to the Assessments line: it is one more step of the approval of an exam, and every other step of it is already in the list.
- **Cancelling an assessment** stays one entry, with who, when and why. The attempts in progress that are cancelled as its consequence get no entry of their own: the system cancels them, and they are found through the assessment that the entry names.
- **Not added**: archiving a question (like an edit of a question, it changes no permission), deadline reminders (notifications that the system creates, not a change of roles, enrollment, publication, assessments or results), announcements and changes of a class's status.
- **The list says what must have an entry; it does not forbid a further entry.** Feature 005 records who archived a question as an entry of its own (its FR-030), because the question stores the time of archiving but not the person. The Admin reads that entry on the page of story 1 like any other, under the area "Question banks"; it holds no question content (AC-012-US1-09, AC-012-US2-04).
- **Retirement of a question version** is added to the Question banks line (Decided 5 Dec 2026, G19). A version stores who approved it and when, but not who retired it or when; the entry names the bank, the question and the version and holds no question content. Feature 005 writes it (its story 4, Sprint 3).
- **The seven areas are also the values of the filter "Kind of change" of story 1** (Decided 5 Dec 2026, G18). An area is a set of changes, so an entry is found under the area of its change: "results published" is an entry about an assessment and is found under "Results"; "responses released" and "correct answers released" are found under "Assessments", where the table puts them. The archiving of a question, written outside the list, is found under "Question banks".

**Acceptance Scenarios**:

1. **AC-012-US2-01** **Given** each change of the list, **When** it is performed successfully, **Then** the audit log has exactly one new entry for it with the actor, the time, the changed record and its old and new values (and the reason where the change has one). **Rules:** BR15.
2. **AC-012-US2-02** **Given** a change that is refused (by a permission check or a business rule), **When** the request ends, **Then** the audit log has no entry for it. **Rules:** none.
3. **AC-012-US2-03** **Given** a change whose entry cannot be written, **When** the change is attempted, **Then** the change itself is not saved either. (Architecture 6.2: "a change cannot be committed without its audit row") **Rules:** BR15.
4. **AC-012-US2-04** **Given** any entry, **When** it is inspected, **Then** it contains no password in any form, no answer key, no response content and no mark. **Rules:** BR12.

---

### User Story 3 - Back up the data (Priority: P3)

An Admin starts a backup from the administration pages and sees it in the list of backups. (US-7.6; UC-24)

**Why this priority**: Rank 9 of the sprint. A backup must exist before a restore can be tried; Architecture 6.1 asks for one before every demo and before every schema change.

**Independent Test**: As A1, open "Backups", start a backup, and see a new line with its time and size; check that the backup folder on the server holds the database copy and the material files.

**Acceptance Scenarios**:

1. **AC-012-US3-01** **Given** a running system, **When** A1 starts a backup, **Then** a new backup is created that holds the whole database and all uploaded material files, taken in this order, under one name made of its date and time, and it appears first in the list with its time and its size. (UC-24; Architecture 6.1) **Rules:** none.
2. **AC-012-US3-02** **Given** a finished backup, **When** A1 opens the audit log, **Then** an entry "backup created" by A1 exists. (Architecture 6.1 step 4) **Rules:** BR15.
3. **AC-012-US3-03** **Given** the backup cannot be completed (for example the backup folder cannot be written), **When** A1 starts it, **Then** the error is reported, earlier backups are unchanged, and no incomplete backup appears in the list. (UC-24 2a) **Rules:** none.
4. **AC-012-US3-04** **Given** a backup is running, **When** a second one is started, **Then** the second is refused with the reason. **Rules:** none.
5. **AC-012-US3-05** **Given** a lecturer or a student, **When** they open "Backups" or call its functions directly, **Then** they get "Not allowed". **Rules:** BR1.
6. **AC-012-US3-06** **Given** backups made earlier, including backups made before a restore, **When** A1 opens "Backups", **Then** all of them are listed, newest first. **Rules:** none.

---

### User Story 4 - Restore from a backup (Priority: P4)

After data was lost or damaged, the system is brought back to the state of a chosen backup. (US-7.6; UC-25; NFR10)

**Why this priority**: "A restore from backup gives a working system" is the acceptance sentence of US-7.6 and the check of NFR10; it needs the backup of story 3.

**Independent Test**: Take a backup, then create an account and publish a material; restore the backup; the account and the publication are gone, sign-in works, a material that existed at backup time opens, and a published result of that time is shown.

**Acceptance Scenarios**:

1. **AC-012-US4-01** **Given** a backup B and changes made after it, **When** the operator restores B and confirms, **Then** the data and the material files are those of B: a user of that time signs in, opens a material and sees a published result, and the later changes are gone. (UC-25; Architecture 6.1 restore step 4) **Rules:** none.
2. **AC-012-US4-02** **Given** the restore asks for confirmation, **When** the operator does not confirm, **Then** nothing changes. (UC-25 1a) **Rules:** none.
3. **AC-012-US4-03** **Given** a backup that cannot be read, **When** a restore of it is started, **Then** it stops before anything is replaced and the current data stays. (UC-25 2a) **Rules:** none.
4. **AC-012-US4-04** **Given** a restore that fails after the replacement of the data has begun, **When** the operator looks at the backup folder, **Then** a safety copy of the data as it was just before the restore is there and can itself be restored. (UC-25 2a) **Rules:** none.
5. **AC-012-US4-05** **Given** a second machine with a fresh installation, **When** a backup from the first machine is restored there, **Then** the system works on the second machine. (NFR10: restore test once before the demo) **Rules:** none.
6. **AC-012-US4-06** **Given** a finished restore, **When** A1 opens the audit log, **Then** an entry "restore performed" with the name of the backup exists, with "System" as actor. **Rules:** BR15.

A restore is a written procedure that the person who operates the server machine runs there with a script; the "Backups" page lists the backups and shows the procedure. It is not a button inside the application: Architecture 6.1 stops the application before the data is replaced, which the application cannot do to itself. UC-25's "choose a backup and confirm" happens in the script. (Decided 14 Nov 2026)

---

### Edge Cases

- **Empty log**: before any change, the audit log page shows "No entries yet."
- **Actor no longer active**: entries of a suspended account stay and still show its name and e-mail.
- **Record identifier without a page**: an entry shows the identifier of the changed record as text; the audit log does not link to pages the Admin may not open (results, question banks).
- **Period filter**: the start date is included from 00:00 and the end date until 24:00 of that day, in the time zone of the browser; a start date after the end date is refused in the form.
- **Many entries**: the list is shown in pages of 20, with at most 100 per page.
- **Backup while users work**: a backup does not stop the system; answers saved during the backup are either in it or not, never half.
- **File without a database row**: because the database is copied before the files, a material file uploaded during the backup may be in the backup without its row; it is harmless. The opposite (a row without its file) cannot result. (Architecture 6.1)
- **Backup folder full or missing**: reported as a failed backup (AC-012-US3-03).
- **Restore of an older backup**: backups made after it stay in the backup folder and in the list; the audit entries written after it are gone with the rest of the later data, except the "restore performed" entry.
- **Sessions after a restore**: users are signed out or keep the sessions of backup time; either is acceptable, a new sign-in always works.
- **Nothing is deleted automatically**: neither audit entries nor backups are removed by the system. (BR15, decision on retention)

## Requirements *(mandatory)*

### Functional Requirements

Audit log (US-7.5)

- **FR-001**: The system MUST show an Admin the audit entries, newest first, in pages, each with time, actor name and e-mail (or "System"), action, kind and identifier of the changed record, old values, new values and reason. (Story 1; UC-23)
- **FR-002**: An Admin MUST be able to filter the entries by period (start and end date), by actor (part of the name or e-mail) and by kind of change. A kind of change is one of the seven areas of the list of story 2 (Accounts and roles; Enrollment and teaching; Publication of materials; Question banks; Assessments; Results; Operations); an entry belongs to the area of its change, not to the kind of record it names. Filters combine. (Story 1; UC-23 step 3; Decided 5 Dec 2026, G18)
- **FR-003**: Only a user who holds the Admin role may read audit entries; everyone else MUST be refused with "Not allowed", on the page and on a direct request. (Story 1; UC-23 1a; BR1)
- **FR-004**: The system MUST offer no way to change or delete an audit entry, and the database MUST refuse such a change from the application's account. (Story 1; US-7.5; Architecture 6.2)
- **FR-005**: An audit entry MUST NOT contain a password in any form, an answer key, the content of a response or a mark. Entries about results identify the result, its version numbers, the actor and the reason. (Stories 1 and 2; BR12; Architecture 6.3) The old and new scores of a correction (BR11) are kept in the result history, which the lecturers of the class and the student read; the audit entry that the Admin reads holds identifiers and version numbers only. (Decided 14 Nov 2026)
- **FR-006**: Each change in the list of story 2 MUST write one audit entry with actor, time, action, changed record, old and new values and, where the change has one, the reason. (Story 2; NFR7; BR15)
- **FR-007**: The audit entry MUST be saved together with its change: either both are saved or neither. A refused change leaves no entry. (Story 2; Architecture 6.2)
- **FR-008**: An entry written by the system without a signed-in user MUST have no actor and be shown as "System". (Story 1; Architecture 6.2)
- **FR-009**: The audit log MUST record the network address the change came from, when the change was made by a signed-in user. (Architecture 6.2)

Backup (US-7.6)

- **FR-010**: An Admin MUST be able to start a backup from the administration pages. The backup MUST contain the whole database and all material files, the database copied first, both stored under one name made of the date and time, in a folder outside the storage that the system itself manages. (Story 3; UC-24; Architecture 6.1)
- **FR-011**: The system MUST list the existing backups, newest first, with name, time, who started it, and size of the database copy and of the files copy. (Story 3; UC-24 step 3)
- **FR-012**: A failed backup MUST be reported to the Admin, MUST leave earlier backups unchanged and MUST NOT appear in the list. (Story 3; UC-24 2a)
- **FR-013**: Only one backup MUST run at a time; a second request is refused with the reason. (Story 3)
- **FR-014**: A successful backup MUST write an audit entry with the Admin as actor and the name and sizes of the backup. (Story 3; Architecture 6.1 step 4)
- **FR-015**: Only a user who holds the Admin role may start a backup or list backups. The content of a backup MUST NOT be downloadable through the application. (Story 3; BR12)

Restore (US-7.6)

- **FR-016**: A restore MUST replace the database and the material files by those of the chosen backup, after an explicit confirmation that names the backup. Without the confirmation nothing changes. (Story 4; UC-25)
- **FR-017**: Before anything is replaced, a restore MUST check that the chosen backup can be read, and MUST stop with a message when it cannot. (Story 4; UC-25 2a)
- **FR-018**: Before the data is replaced, a restore MUST store a safety copy of the current database beside the backups. (Story 4; UC-25 2a "keeps the current data")
- **FR-019**: During a restore the application MUST be stopped, and it MUST be started again afterwards. (Story 4; Architecture 6.1 restore steps 1 and 4)
- **FR-020**: A finished restore MUST write an audit entry without actor that names the restored backup. (Story 4; Architecture 6.2 "covers ... backups")
- **FR-021**: The restore procedure MUST be written down step by step where the team keeps its operating instructions, and MUST be carried out once on a second machine before the demo, with the result recorded in the test report. (Story 4; NFR10; Architecture 6.1 "Restore test")
- **FR-022**: The system MUST NOT delete audit entries or backups automatically. A backup stays until a person removes it by hand. (BR15; decision on retention; Decided 14 Nov 2026)

### Key Entities

- **Audit entry**: one recorded change: actor (none for the system), action, kind and identifier of the changed record, old values, new values, reason, network address, time. Entries are only added, never changed or removed.
- **Kind of change**: one of the seven areas of the list of story 2. Each action belongs to exactly one area; the filter of story 1 offers the areas. (Decided 5 Dec 2026, G18)
- **Backup**: a copy of the whole database and of all material files taken at one time, with a name made of that time, the person who started it and the sizes. It lives in a folder on the server machine, outside the storage the system manages; a copy off the machine is made by hand.
- **Safety copy**: the database as it was just before a restore, kept beside the backups.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An Admin who knows the day and the person finds a given change in the audit log in under 1 minute.
- **SC-002**: 100% of the changes in the list of story 2 produce an audit entry in the coverage test, and 0 refused changes produce one.
- **SC-003**: 0 audit entries contain a password, an answer key, response content or a mark, checked over every entry the coverage test produces.
- **SC-004**: Every attempt by a non-Admin to read the audit log or to use the backup functions is refused (lecturer, student, no session: 3 of 3).
- **SC-005**: A backup of the demo data finishes in under 2 minutes and is listed with its time and size.
- **SC-006**: The restore test on a second machine succeeds: after it, sign-in, opening a material and viewing a published result all work, and it takes under 15 minutes following the written procedure only.
- **SC-007**: After a restore, 0 changes made after the backup are present, and 0 material files that existed at backup time are missing.

## Assumptions

- **Entries are written by each feature.** Features 002 to 007, 009 and 010 specify the audit entries of their own changes, written together with the change. After Sprint 2 the entries of features 002 to 007 are written; those of the retirement of a question version (feature 005, story 4), of the replacement of an assessment (feature 006, story 5), of features 009 and 010 and of this feature are written in Sprint 3. This feature adds the page, checks the whole list with one test, and adds the entry wherever a listed change turns out to have none. That every part of the system writes into the audit log is an accepted exception to the architecture and is recorded there. (Decided 14 Nov 2026)
- **List of audited changes.** NFR7 names roles, enrollment, publication, assessments and results; Architecture 6.2 adds backups; BR15 adds permission changes. The list in story 2 is this spec's reading of those words, and the Product Owner confirmed it as sufficient (Decided 14 Nov 2026); the retirement of a question version was added to it (Decided 5 Dec 2026, G19). Sign-in and sign-out, reading of data, saving of answers, automatic submission and grading, uploads of material versions, edits and archiving of questions, announcements, changes of a class's status and deadline reminders are not in it.
- **Attempts cancelled together with their assessment** get no audit entry of their own; the entry of the cancelled assessment is their record (story 2). Feature 007 is built this way (its plan, approved on 24 Nov 2026), so this is no longer an assumption.
- **Kind-of-change filter.** "Kind of change" (UC-23) is one of the seven areas of the list of story 2, not the kind of record. An entry is found under the area of its change: "results published" names an assessment and is found under "Results" (AC-012-US1-10). The list of the entries still shows the kind of record of each entry. (Decided 5 Dec 2026, G18)
- **Network address.** Recorded for every entry made by a signed-in user (FR-009); not shown as a filter. After Sprint 2 the entries about enrollment and teaching assignments do not have it yet; this feature adds it.
- **Reason of an entry.** The reason is the text the user typed, and the Admin reads it as typed. For a rejected exam, a corrected score, a decided review request and a regrading, that text may speak about a question or an answer; it is stored and shown as typed all the same. (Decided 5 Dec 2026, G17)
- **Backup location.** One folder on the server machine. The copy "off the server machine" of Architecture 6.1 is made by hand by the person who operates the machine; the system does not send backups anywhere. (Decided 14 Nov 2026) That the backup reads the folder of the material files directly is an accepted exception to the architecture and is recorded there. (Decided 14 Nov 2026)
- **Backups are not removed** by the system; the operator removes old ones by hand when space is needed. (Decided 14 Nov 2026)
- **Restore is rare and is done by the person who operates the server machine**, who also holds the Admin role in the team's setup. The restore is a written procedure with a script, not a button in the application (Decided 14 Nov 2026; story 4).
- **A restore brings back the audit log of backup time.** Entries written after the backup are lost with the other data; this is the meaning of "the state of the backup".
- **The second machine** of the restore test has the repository and the tools of the installation guide, and the same version of the system as the first.
- **Not in this feature**: retention periods, scheduled backups, encryption of backups, integrity monitoring (BR14, Later), export of the audit log.

## Decisions of 14 Nov 2026

Answered by the Product Owner and the Scrum Master (`Questions_Human.md`, D20 to D23 and E11). All five answers equal what the draft assumed; nothing in the design changes.

- **D20**: the Admin does not see old and new scores in the audit log; an audit entry about a result holds identifiers and version numbers only (FR-005).
- **D21**: the list of audited changes in story 2 is sufficient; announcements and changes of a class's status are not audited. The list was checked against the other decisions of the day: withdrawal from approval is added to the Assessments line, nothing else changes (see the notes under the list).
- **D22**: a restore is a written procedure run with a script on the server machine, not a button in the application (story 4).
- **D23**: a backup is kept until a person removes it by hand, and the copy to another machine is made by hand (FR-022, Assumptions).
- **E11**: the two exceptions to the architecture are accepted and are recorded as exceptions in `docs/architecture/architecture.md`: every module writes the table `audit_logs`, and the `admin` module reads the folder of the material files for the backup.

## Revision of 1 Dec 2026 (Sprints 1 and 2 as built)

The specification was read against the code of Sprints 1 and 2 and against the database scripts. No acceptance criterion and no requirement changes its text, and no criterion is added.

- The header names SRS version 3 for the use cases UC-23 to UC-25.
- The entries of features 002 to 007 exist; story 2 and the Assumptions say which entries are still to be written in Sprint 3.
- Story 2 says that the list does not forbid a further entry, because feature 005 records the archiving of a question.
- One assumption is settled (attempts cancelled with their assessment). Two are new and to confirm with the Product Owner: the reason of an entry is shown to the Admin as typed, and the "Kind of change" filter offers the kinds of record. Both were answered on 5 Dec 2026 (next section).

## Decisions of 5 Dec 2026

Answered by the Product Owner and the Tech Lead (`Questions_Human.md`, section G).

- **G17** (kept as written): the reason of an entry is stored and shown to the Admin as typed (Assumptions). AC-012-US1-09 is unchanged.
- **G18** (changed): the filter "Kind of change" offers the seven areas of the list of story 2, not the thirteen kinds of record. An entry is found under the area of its change, so "results published" is found under "Results". AC-012-US1-04 names the areas; AC-012-US1-10 is new; FR-002, Key Entities and Assumptions say the same.
- **G19** (changed): the retirement of a question version is added to the Question banks line of the list of story 2. Feature 005 writes the entry; this feature checks it with the other listed changes (AC-012-US2-01).
- **G1, G3, G36, G37** (kept as written) concern the plan and the tasks only: no code before SRS version 3 is accepted; a frontend developer and a tester take their parts of this feature; the PostgreSQL 18 client is installed in the api image; the coverage test performs every listed change itself.
