# Feature Specification: Question bank

**Feature Branch**: `005-question-bank` (Spec Kit feature id; working branches follow `CONTRIBUTING.md`)

**Created**: 2026-11-12

**Status**: Draft

**Sprint**: 2

**Plan task**: 2.7

**Stories**: US-3.1 Question bank and access (Must, 2 points), US-3.2 Questions and versions (Must, 4 points), US-3.3 Review and approve question versions (Must, 2 points)

**Use cases / function codes**: Use Case Diagram 2: Create question bank, Grant bank permission (F3.1); Create question, Edit question (F3.2); Review question version (F3.3). The use cases of Sprint 2 have no UC numbers yet (SRS version 2 is not written).

**Business rules**: BR17 (a bank belongs to one course; access is an explicit grant; an edit creates a new version; only a reviewed version can be used; a version is approved by a lecturer other than its author; a user who takes an assessment has no authoring or answer-key access to it), BR1 (lecturers work only in the banks they have been granted), BR12 (the Admin role alone gives no access to answer keys), BR15 (permission changes are recorded); relationship ER5. Database rules R0 and R4 of `database/02_business_rules.sql`. Non-functional: NFR5, NFR6, NFR7.

**Input**: Product backlog (US-3.1 to US-3.3), requirements outline (BP3), Business Rules and decision 5 of 12 Nov 2026 ("Admin creates a bank and grants manage permission; the author of a question version cannot approve it"), Use Case Diagram 2, Class Diagram 2 (QuestionBank, BankGrant, Question, QuestionVersion, QuestionOption, AcceptedAnswer), the database scripts.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Create a question bank and grant access (Priority: P1)

An Admin creates a question bank for one course and gives named lecturers a permission on it: use (select approved questions into assessments), author (also write questions) or manage (also review and approve). A lecturer sees only the banks on which they hold a permission. The Admin can revoke a permission; the lecturer loses access at once and the grant stays in the history. The Admin never sees the questions or their answer keys.

**Why this priority**: nothing else in assessment preparation can start without a bank and at least one lecturer who may work in it (US-3.1, rank 1 of Sprint 2).

**Independent Test**: with the seed data, the Admin creates a bank for a course and grants one lecturer a permission; that lecturer sees the bank, another lecturer does not; after the revocation the first lecturer no longer sees it.

**Acceptance Scenarios**:

1. **Given** an Admin and the course SE101, **When** the Admin creates a bank named "SE101 exam questions" for that course, **Then** the bank exists, is listed for the Admin with its course, and no lecturer sees it yet.
2. **Given** a bank of SE101 named "SE101 exam questions", **When** the Admin creates another bank with the same name for the same course, **Then** the request is refused with the message that the name is already used in this course; the same name in another course is accepted.
3. **Given** a bank and a lecturer without a permission on it, **When** the Admin grants the lecturer the permission "author", **Then** the lecturer sees the bank in "Question banks" with the permission "author", and the grant shows who granted it and when.
4. **Given** a lecturer without a permission on a bank, **When** the lecturer opens the list of banks or opens the bank by its address, **Then** the bank is not listed and the address answers "Not allowed", exactly as for a bank that does not exist.
5. **Given** a lecturer with a permission on a bank, **When** the Admin revokes it, **Then** the lecturer's next request to that bank is refused, and the grant stays in the bank's grant list with who revoked it and when.
6. **Given** a lecturer who already holds a permission on a bank, **When** the Admin grants a second permission on the same bank, **Then** the request is refused until the current permission is revoked (one current permission per lecturer and bank).
7. **Given** a user who does not hold the Lecturer role, **When** the Admin tries to grant that user a permission, **Then** the request is refused.
8. **Given** a lecturer who is an active student in a class of the bank's course, **When** the Admin tries to grant that lecturer a permission on the bank, **Then** the request is refused, because a person who takes assessments of the course must not reach its answer keys (BR17).
9. **Given** an Admin who does not hold the Lecturer role, **When** the Admin opens the questions of a bank, **Then** the request is refused; the Admin sees only the bank's name, course and grants (BR12).
10. **Given** a lecturer or a student, **When** they try to create a bank or to grant or revoke a permission, **Then** the request is refused.

---

### User Story 2 - Write questions and versions (Priority: P2)

A lecturer with the author or manage permission writes questions of three types: single choice (several options, exactly one correct), true/false, and fill in the blank (a list of accepted answers, with a rule for upper and lower case and a rule for spaces). Every save of a question creates a new version; earlier versions stay as they were, so an assessment keeps the version it used.

**Why this priority**: questions are the content of every assessment (US-3.2). It needs only story 1.

**Independent Test**: a lecturer with the author permission creates one question of each type, edits one of them, and sees two versions with the first unchanged; an invalid answer key is refused for each type.

**Acceptance Scenarios**:

1. **Given** a lecturer with the author permission on a bank, **When** the lecturer saves a single-choice question with a prompt, four options and one option marked correct, **Then** the question exists in the bank with version 1 in the state "draft", written by that lecturer.
2. **Given** the same lecturer, **When** the lecturer saves a single-choice question with fewer than two options, with no correct option, or with two correct options, **Then** the save is refused with the reason and nothing is stored.
3. **Given** the same lecturer, **When** the lecturer saves a true/false question and marks "True" as correct, **Then** version 1 is stored with the two options "True" and "False" and "True" as the correct one.
4. **Given** the same lecturer, **When** the lecturer saves a fill-in-the-blank question with the accepted answers "Scrum" and "SCRUM framework", "match case" off and "ignore extra spaces" on, **Then** version 1 is stored with both accepted answers and both rules.
5. **Given** the same lecturer, **When** the lecturer saves a fill-in-the-blank question without an accepted answer, or with the same accepted answer twice, **Then** the save is refused with the reason.
6. **Given** a question with version 1 in the state "draft", **When** a lecturer with the author permission changes the prompt and saves, **Then** version 2 is created as a draft with the new content and version 1 is unchanged.
7. **Given** a question whose version 1 is approved, **When** a lecturer with the author permission edits the question and saves, **Then** a new draft version is created and the approved version keeps its content, its answer key and its state; there is no way to change an approved version.
8. **Given** a lecturer with only the use permission, **When** the lecturer tries to create or edit a question, **Then** the request is refused.
9. **Given** a lecturer with only the use permission, **When** the lecturer opens the bank, **Then** only questions that have an approved version are listed and only the approved versions are shown.
10. **Given** two lecturers who save a new version of the same question at the same moment, **When** both requests arrive, **Then** one version is stored and the other lecturer is told that another version was just saved and to reload.
11. **Given** a question of one type, **When** a new version is saved, **Then** it has the same type; the type of a question is chosen when the question is created.

---

### User Story 3 - Review and approve a question version (Priority: P3)

A lecturer with the manage permission reads a draft version written by another lecturer and approves it. Only approved versions can be selected into assessments. The author of a version can never approve it, also when the author holds the manage permission.

**Why this priority**: it makes questions usable and guarantees that every question in an assessment was checked by a second person (US-3.3, BR17). It needs stories 1 and 2.

**Independent Test**: lecturer A (author) writes a version; lecturer B (manage) approves it and the version shows B as reviewer; A, given the manage permission, cannot approve A's own version.

**Acceptance Scenarios**:

1. **Given** a draft version written by lecturer L2 and a lecturer L1 with the manage permission on the bank, **When** L1 approves the version, **Then** its state is "approved", L1 and the time of approval are recorded, and the version is offered when questions are selected for an assessment.
2. **Given** a draft version written by a lecturer who holds the manage permission, **When** that lecturer tries to approve their own version, **Then** the request is refused with the message that the author cannot approve their own version, and the version stays a draft.
3. **Given** a lecturer with the author or use permission, **When** the lecturer tries to approve a version, **Then** the request is refused.
4. **Given** a version that is already approved or retired, **When** a lecturer with the manage permission approves it again, **Then** the request is refused and nothing changes.
5. **Given** a draft version, **When** a lecturer lists the questions that can be selected for an assessment, **Then** the draft is not offered.
6. **Given** a question with an approved version 1 and a newer draft version 2, **When** a lecturer with the manage permission approves version 2, **Then** both versions are approved and both can be selected; version 1 is unchanged.

---

### User Story 4 - Retire an approved version (Priority: P4)

A lecturer with the manage permission retires an approved version that should no longer be used, for example after a corrected version was approved. A retired version is not offered for new assessments; assessments that already contain it keep it.

**Why this priority**: it keeps the bank usable over time, but an assessment can be built and taken without it. The state "retired" and the operation are in Class Diagram 2 and in database rule R4.

**Independent Test**: retire an approved version and check that it is no longer offered for selection while its content can still be read.

**Acceptance Scenarios**:

1. **Given** an approved version, **When** a lecturer with the manage permission retires it, **Then** its state is "retired", it is no longer offered when questions are selected for an assessment, and an assessment that already contains it is unchanged.
2. **Given** a draft version, **When** a lecturer with the manage permission tries to retire it, **Then** the request is refused.
3. **Given** a retired version, **When** anyone tries to approve it again or to change it, **Then** the request is refused.
4. **Given** a lecturer with the author or use permission, **When** the lecturer tries to retire a version, **Then** the request is refused.

---

### Edge Cases

- A permission is revoked while the lecturer has the editor open: the save is refused with "Not allowed"; nothing is stored.
- The Lecturer role of a user is revoked or the account is suspended: the grants stay in the history but give no access (role and account are checked on every request by feature 002).
- A lecturer's permission level must change (for example author to manage): the Admin revokes the current grant and gives a new one; both stay in the history.
- A bank has no questions yet: the lecturer sees an empty list and, with the author permission, the action "New question".
- A question has only draft versions: it is listed for author and manage, not for use.
- The reviewer loses the manage permission before pressing "Approve": the approval is refused.
- A version used in a published assessment is retired or superseded by a newer version: the assessment and its grading keep the version they contain (features 006 and 008).
- A lecturer holds a permission on a bank and is later enrolled as a student in a class of the same course: the grant is not removed automatically; feature 007 refuses the start of an attempt for that person (BR17).
- Prompt, option or accepted-answer text at the maximum length is accepted; one character more is refused with the limit in the message.

## Requirements *(mandatory)*

### Functional Requirements

Bank and access

- **FR-001**: System MUST let an Admin create a question bank for exactly one course, with a name and an optional description. The course of a bank never changes. (US-3.1, BR17, ER5)
- **FR-002**: System MUST refuse a second bank with the same name in the same course. (ER5; database constraint)
- **FR-003**: System MUST let an Admin grant a lecturer one of three permissions on a bank: use, author or manage. Each level includes the lower ones: use = read approved versions and select them into assessments; author = use, plus read all versions and write questions and versions; manage = author, plus approve and retire versions. (US-3.1, F3.1 to F3.3, BR17)
- **FR-004**: System MUST allow at most one current permission per lecturer and bank, and MUST record for every grant who granted it and when. (BR15, BR17)
- **FR-005**: System MUST let an Admin revoke a grant. A revoked grant gives no access from the next request on, cannot be revoked again or re-activated, and stays in the history with who revoked it and when. (US-3.1 "grants can be revoked", BR15)
- **FR-006**: System MUST refuse a grant to a user who does not hold the Lecturer role. (BR1, BR17)
- **FR-007**: System MUST refuse a grant to a lecturer who has an active enrollment in a class of the bank's course. (BR17 "a user who takes an assessment must not have authoring or answer-key access to it")
- **FR-008**: System MUST show a bank and its content only to lecturers who hold a current permission on it; every other request for the bank or its questions MUST be refused without revealing whether the bank exists. (US-3.1 "only granted lecturers see the bank", BR1)
- **FR-009**: System MUST show an Admin the banks, their courses and their grants, and MUST NOT show an Admin any question, option, accepted answer or feedback unless the same person also holds the Lecturer role and a permission on the bank. (BR12)
- **FR-010**: System MUST record every grant and every revocation in the audit trail with actor, time, bank, lecturer and permission. (BR15, NFR7)
- **FR-011**: Granting and revoking permissions on a bank MUST be done by an Admin or by a lecturer who holds the manage permission on that bank. (US-3.1; F3.1; decided 13 Nov 2026, `Questions_Human.md` A6)

Questions and versions

- **FR-012**: System MUST let a lecturer with the author or manage permission create a question in the bank with an optional topic and a first version. (US-3.2, F3.2)
- **FR-013**: System MUST support exactly three question types: single choice, true/false, fill in the blank. The type is chosen when the question is created and is the same for all its versions. (US-3.2, BR8; see Assumptions)
- **FR-014**: A version MUST hold the prompt, optional feedback (an explanation shown to students only when answers are released), and the answer key of its type. (ER5)
- **FR-015**: System MUST refuse to save a single-choice version unless it has at least two options with text and exactly one option marked correct. (US-3.2 "each type validates its answer key"; rule R4)
- **FR-016**: System MUST store a true/false version as the two options "True" and "False" with exactly one marked correct. (US-3.2; rule R4)
- **FR-017**: System MUST refuse to save a fill-in-the-blank version unless it has at least one accepted answer and no accepted answer twice; the version MUST also hold whether upper and lower case matter and whether extra spaces are ignored. (US-3.2, BR8)
- **FR-018**: Every save of a question MUST create a new version with the next version number, in the state "draft", with the saving lecturer as author. No save changes an existing version. (US-3.2 "every edit saved as a new version", BR17)
- **FR-019**: The author of a version MUST never change after the version is created. (BR17; rule R4)
- **FR-020**: System MUST show lecturers with the author or manage permission all versions of a question with number, state, author, reviewer and dates; lecturers with the use permission see only approved versions. (US-3.2, FR-003)

Review, approval and retirement

- **FR-021**: System MUST let a lecturer with the manage permission approve a draft version, and MUST record the reviewer and the time. (US-3.3, F3.3)
- **FR-022**: System MUST refuse the approval of a version by its author, whatever permission the author holds. (US-3.3, BR17, decision 5)
- **FR-023**: An approved version MUST be immutable: prompt, feedback, matching rules, options, accepted answers, author and reviewer can never change. (US-3.2 "an approved version cannot be changed", BR17, rule R4)
- **FR-024**: Only approved versions MUST be offered for selection into an assessment; draft and retired versions MUST NOT be offered. (US-3.3 "only approved versions can be used", BR17)
- **FR-025**: System MUST let a lecturer with the manage permission retire an approved version. The only state changes of a version are draft to approved and approved to retired. (Class Diagram 2 `retire()`, rule R4)
- **FR-026**: Retiring a version MUST NOT change any assessment that already contains it. (ER6, ER7)

Access

- **FR-027**: Every request MUST be checked on the server for the role and the bank permission of the caller; hiding a button is not enough. (US-7.3, NFR5)

### Key Entities

- **Question bank**: a collection of questions of one course; name unique in the course; created by an Admin.
- **Bank grant**: the permission (use, author, manage) of one lecturer on one bank, with who granted it and when, and who revoked it and when. At most one current grant per lecturer and bank.
- **Question**: one question of a bank, with an optional topic and one or more versions.
- **Question version**: numbered content of a question: type, prompt, feedback, matching rules, state (draft, approved, retired), author, reviewer and review time.
- **Question option**: one answer option of a single-choice or true/false version, with its position and whether it is the correct one.
- **Accepted answer**: one accepted text of a fill-in-the-blank version.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An Admin creates a bank and grants a permission to a lecturer in under 1 minute.
- **SC-002**: A lecturer writes and saves a question of any of the three types in under 2 minutes.
- **SC-003**: In the tests, 100% of the requests for a bank or its questions by a user without a current permission (other lecturer, student, Admin without the Lecturer role, no session) are refused, with the same answer for an existing and a non-existing bank.
- **SC-004**: After approval, 0 changes to the content or answer key of a version are possible; every attempt in the tests is refused.
- **SC-005**: 100% of approved versions have a reviewer who is not the author.
- **SC-006**: After a revocation, the lecturer's next request to the bank is refused (no delay, no new sign-in needed).

## Assumptions

- **Permission levels are cumulative** (use < author < manage). The schema allows one current grant per lecturer and bank with one permission value, so a lecturer who writes questions must also be able to read and select them.
- **A lecturer with the use permission sees the full content of approved versions, including the answer key.** A lecturer who builds an assessment must be able to judge the question.
- **Every save is a new version; a draft is not edited in place and not deleted.** This follows US-3.2 literally and needs one write path. Superseded drafts simply stay unapproved. Deleting drafts and archiving questions or banks are not in the stories and are not built.
- **The type of a question is fixed at creation.** The schema stores the type per version, but a change of type between versions would make "the same question" meaningless for regrading (feature 010). To be confirmed by the Product Owner.
- **A fill-in-the-blank question has one blank.** The schema stores one text answer per question.
- **True/false options are the fixed texts "True" and "False"** (interface language English).
- **There is no "reject" for a question version.** The schema has the states draft, approved and retired and no review note; a reviewer who disagrees leaves the version as a draft and the author saves a corrected version.
- **Any draft version can be approved**, not only the newest one, and several versions of one question can be approved at the same time.
- **A lecturer with the manage permission may retire any approved version, also one they wrote.** Retirement removes a version from use; the separation of author and reviewer concerns approval only.
- **The conflict of interest of BR17 is checked at two moments**: when a permission is granted (FR-007, this feature) and when an attempt starts (feature 007). An existing grant is not withdrawn automatically when its holder is enrolled later.
- **Limits**: bank name 150 characters, topic 150, accepted answer 500 (schema); prompt, feedback and option text 5,000 characters, 2 to 10 options, 1 to 20 accepted answers (chosen for this spec).
- Sessions, roles and the "Not allowed" answer come from feature 002; courses and enrollments from feature 003. Selecting versions into an assessment is feature 006.

## Decisions of 13 Nov 2026

- A lecturer with the manage permission on a bank may grant and revoke permissions on that bank, in addition to the Admin (`Questions_Human.md` A6; changed from the first draft, which allowed the Admin only).
- The other questions of this feature (C1 to C6) are not answered yet; the assumptions marked in this spec still stand.
