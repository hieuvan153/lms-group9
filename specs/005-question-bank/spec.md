# Feature Specification: Question bank

**Feature Branch**: `005-question-bank` (Spec Kit feature id; working branches follow `CONTRIBUTING.md`)

**Created**: 2026-11-12

**Status**: Approved by the Product Owner and the Tech Lead on 24 Nov 2026 (specification and plan)

**Sprint**: 2

**Plan task**: 2.7

**Stories**: US-3.1 Question bank and access (Must, 2 points), US-3.2 Questions and versions (Must, 4 points), US-3.3 Review and approve question versions (Must, 2 points)

**Use cases / function codes**: Use Case Diagram 2: UC-26 Create question bank, UC-27 Grant bank permission (F3.1); UC-28 Create question, UC-29 Edit question (F3.2); UC-30 Review question version (F3.3); built in Sprint 3: UC-44 Retire question version, UC-45 Archive question. The numbers are those of SRS version 2 ([`srs-v2.md`](../../docs/requirements/srs-v2.md), section 3).

**Business rules**: BR17 (a bank belongs to one course; access is an explicit grant; an edit creates a new version; only a reviewed version can be used; a version is approved by a lecturer other than its author; a user who takes an assessment has no authoring or answer-key access to it), BR1 (lecturers work only in the banks they have been granted), BR12 (the Admin role alone gives no access to answer keys), BR15 (permission changes, the archiving of a question and the retirement of a version are recorded); relationship ER5. Database rules R0 and R4 of `database/02_business_rules.sql`. Non-functional: NFR5, NFR6, NFR7. Also checked by acceptance criteria of this feature: BR4 (assessment configuration), BR8 (objective grading). The rules are defined in [`docs/requirements/business-rules.md`](../../docs/requirements/business-rules.md); each acceptance criterion below names the rules it checks.

**Input**: Product backlog (US-3.1 to US-3.3), requirements outline (BP3), Business Rules and decision 5 of 12 Nov 2026 ("Admin creates a bank and grants manage permission; the author of a question version cannot approve it"), Use Case Diagram 2, Class Diagram 2 (QuestionBank, BankGrant, Question, QuestionVersion, QuestionOption, AcceptedAnswer), the database scripts, and the answers of the Product Owner of 13 and 14 Nov 2026 (`Questions_Human.md` A6 and C1 to C6; listed at the end of this file).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Create a question bank and grant access (Priority: P1)

An Admin creates a question bank for one course and gives named lecturers a permission on it: use (select approved questions into assessments), author (also write questions) or manage (also review and approve). A lecturer sees only the banks on which they hold a permission. The Admin can revoke a permission; the lecturer loses access at once and the grant stays in the history. A lecturer with the manage permission on a bank may also grant and revoke permissions on that bank (decided 13 Nov 2026). The Admin never sees the questions or their answer keys.

**Why this priority**: nothing else in assessment preparation can start without a bank and at least one lecturer who may work in it (US-3.1, rank 1 of Sprint 2).

**Independent Test**: with the seed data, the Admin creates a bank for a course and grants one lecturer a permission; that lecturer sees the bank, another lecturer does not; after the revocation the first lecturer no longer sees it.

**Acceptance Scenarios**:

1. **AC-005-US1-01** **Given** an Admin and the course SE101, **When** the Admin creates a bank named "SE101 exam questions" for that course, **Then** the bank exists, is listed for the Admin with its course, and no lecturer sees it yet. **Rules:** BR17.
2. **AC-005-US1-02** **Given** a bank of SE101 named "SE101 exam questions", **When** the Admin creates another bank with the same name for the same course, **Then** the request is refused with the message that the name is already used in this course; the same name in another course is accepted. **Rules:** none.
3. **AC-005-US1-03** **Given** a bank and a lecturer without a permission on it, **When** the Admin grants the lecturer the permission "author", **Then** the lecturer sees the bank in "Question banks" with the permission "author", and the grant shows who granted it and when. **Rules:** BR17.
4. **AC-005-US1-04** **Given** a lecturer without a permission on a bank, **When** the lecturer opens the list of banks or opens the bank by its address, **Then** the bank is not listed and the address answers "Not allowed", exactly as for a bank that does not exist. **Rules:** BR1, BR17.
5. **AC-005-US1-05** **Given** a lecturer with a permission on a bank, **When** the Admin revokes it, **Then** the lecturer's next request to that bank is refused, and the grant stays in the bank's grant list with who revoked it and when. **Rules:** BR17.
6. **AC-005-US1-06** **Given** a lecturer who already holds a permission on a bank, **When** the Admin grants a second permission on the same bank, **Then** the request is refused until the current permission is revoked (one current permission per lecturer and bank). **Rules:** none.
7. **AC-005-US1-07** **Given** a user who does not hold the Lecturer role, **When** the Admin tries to grant that user a permission, **Then** the request is refused. **Rules:** BR17.
8. **AC-005-US1-08** **Given** a lecturer who is an active student in a class of the bank's course, **When** the Admin tries to grant that lecturer a permission on the bank, **Then** the request is refused, because a person who takes assessments of the course must not reach its answer keys (BR17). (Decided 14 Nov 2026, C6) **Rules:** BR17.
9. **AC-005-US1-09** **Given** an Admin who does not hold the Lecturer role, **When** the Admin opens the questions of a bank, **Then** the request is refused; the Admin sees only the bank's name, course and grants (BR12). **Rules:** BR12.
10. **AC-005-US1-10** **Given** a student, or a lecturer who does not hold the manage permission on the bank, **When** they try to grant or revoke a permission on it, **Then** the request is refused; the same holds for anyone who is not an Admin and tries to create a bank. **Rules:** BR17.
11. **AC-005-US1-11** **Given** a lecturer with the manage permission on a bank, **When** that lecturer grants a permission on that bank to another lecturer or revokes one, **Then** the change is made under the same checks as for the Admin (scenarios 6 to 8) and shows that lecturer as the one who granted or revoked; the lecturer cannot revoke their own grant and has no such right on any other bank. (Decided 13 Nov 2026, A6) **Rules:** BR17.

---

### User Story 2 - Write questions and versions (Priority: P2)

A lecturer with the author or manage permission writes questions of four types: single choice (several options, exactly one correct), multiple answers (several options, one or more correct; the student may tick any number of them), true/false, and fill in the blank (a list of accepted answers, with a rule for upper and lower case and a rule for spaces). Every save of a question creates a new version; earlier versions stay as they were, so an assessment keeps the version it used. The type of a question is chosen when it is created and never changes.

The type "multiple answers" was added by the Product Owner on 14 Nov 2026 (C3). The current database cannot store it; it is built after the schema change SCR-1 (plan.md, "Schema change request") is merged. The other three types do not wait for it.

**Why this priority**: questions are the content of every assessment (US-3.2). It needs only story 1.

**Independent Test**: a lecturer with the author permission creates one question of each type, edits one of them, and sees two versions with the first unchanged; an invalid answer key is refused for each type. Before SCR-1 the test covers single choice, true/false and fill in the blank.

**Acceptance Scenarios**:

1. **AC-005-US2-01** **Given** a lecturer with the author permission on a bank, **When** the lecturer saves a single-choice question with a prompt, four options and one option marked correct, **Then** the question exists in the bank with version 1 in the state "draft", written by that lecturer. **Rules:** none.
2. **AC-005-US2-02** **Given** the same lecturer, **When** the lecturer saves a single-choice question with fewer than two options, with no correct option, or with two correct options, **Then** the save is refused with the reason and nothing is stored. **Rules:** none.
3. **AC-005-US2-03** **Given** the same lecturer, **When** the lecturer saves a true/false question and marks "True" as correct, **Then** version 1 is stored with the two options "True" and "False" and "True" as the correct one. **Rules:** none.
4. **AC-005-US2-04** **Given** the same lecturer, **When** the lecturer saves a fill-in-the-blank question with the accepted answers "Scrum" and "SCRUM framework", "match case" off and "ignore extra spaces" on, **Then** version 1 is stored with both accepted answers and both rules. **Rules:** BR8.
5. **AC-005-US2-05** **Given** the same lecturer, **When** the lecturer saves a fill-in-the-blank question without an accepted answer, with the same accepted answer twice, or with an accepted answer that consists only of white space, **Then** the save is refused with the reason. **Rules:** none.
6. **AC-005-US2-06** **Given** a question with version 1 in the state "draft", **When** a lecturer with the author permission changes the prompt and saves, **Then** version 2 is created as a draft with the new content and version 1 is unchanged. **Rules:** BR17.
7. **AC-005-US2-07** **Given** a question whose version 1 is approved, **When** a lecturer with the author permission edits the question and saves, **Then** a new draft version is created and the approved version keeps its content, its answer key and its state; there is no way to change an approved version. **Rules:** BR17.
8. **AC-005-US2-08** **Given** a lecturer with only the use permission, **When** the lecturer tries to create or edit a question, **Then** the request is refused. **Rules:** BR17.
9. **AC-005-US2-09** **Given** a lecturer with only the use permission, **When** the lecturer opens the bank, **Then** only questions that have an approved version are listed and only the approved versions are shown. **Rules:** BR17.
10. **AC-005-US2-10** **Given** two lecturers who save a new version of the same question at the same moment, **When** both requests arrive, **Then** one version is stored and the other lecturer is told that another version was just saved and to reload. **Rules:** none.
11. **AC-005-US2-11** **Given** a question of one type, **When** a new version is saved, **Then** it has the same type; the type of a question is chosen when the question is created. (Decided 14 Nov 2026, C3) **Rules:** BR8.
12. **AC-005-US2-12** **Given** a lecturer with the author permission, **When** the lecturer saves a multiple-answers question with a prompt, four options and two of them marked correct, **Then** version 1 is stored as a draft of the type "multiple answers" with the four options and both correct marks. (Needs SCR-1) **Rules:** BR8.
13. **AC-005-US2-13** **Given** the same lecturer, **When** the lecturer saves a multiple-answers question with fewer than two options, with more than five options or with no option marked correct, **Then** the save is refused with the reason and nothing is stored; with exactly one correct option, or with every option marked correct, the save is accepted. (Needs SCR-1) **Rules:** none.
14. **AC-005-US2-14** **Given** a question that was created with the wrong type (for example single choice instead of multiple answers), **When** the lecturer opens "Edit", **Then** the type is shown as fixed text and cannot be changed; the lecturer creates a new question of the right type and archives the old one (story 5). (Decided 14 Nov 2026, C3) **Rules:** BR8.

---

### User Story 3 - Review and approve a question version (Priority: P3)

A lecturer with the manage permission reads a draft version written by another lecturer and approves it. Only approved versions can be selected into assessments. The author of a version can never approve it, also when the author holds the manage permission.

**Why this priority**: it makes questions usable and guarantees that every question in an assessment was checked by a second person (US-3.3, BR17). It needs stories 1 and 2.

**Independent Test**: lecturer A (author) writes a version; lecturer B (manage) approves it and the version shows B as reviewer; A, given the manage permission, cannot approve A's own version.

**Acceptance Scenarios**:

1. **AC-005-US3-01** **Given** a draft version written by lecturer L2 and a lecturer L1 with the manage permission on the bank, **When** L1 approves the version, **Then** its state is "approved", L1 and the time of approval are recorded, and the version is offered when questions are selected for an assessment. **Rules:** BR17.
2. **AC-005-US3-02** **Given** a draft version written by a lecturer who holds the manage permission, **When** that lecturer tries to approve their own version, **Then** the request is refused with the message that the author cannot approve their own version, and the version stays a draft. **Rules:** BR17.
3. **AC-005-US3-03** **Given** a lecturer with the author or use permission, **When** the lecturer tries to approve a version, **Then** the request is refused. **Rules:** BR17.
4. **AC-005-US3-04** **Given** a version that is already approved or retired, **When** a lecturer with the manage permission approves it again, **Then** the request is refused and nothing changes. **Rules:** none.
5. **AC-005-US3-05** **Given** a draft version, **When** a lecturer lists the questions that can be selected for an assessment, **Then** the draft is not offered. **Rules:** BR17.
6. **AC-005-US3-06** **Given** a question with an approved version 1 and a newer draft version 2, **When** a lecturer with the manage permission approves version 2, **Then** both versions are approved and both can be selected; version 1 is unchanged. **Rules:** BR17.
7. **AC-005-US3-07** **Given** a draft version of a multiple-answers question, **When** a lecturer with the manage permission opens it for review, **Then** the lecturer sees the type "Multiple answers", every option in its order with each correct option marked, and the note that a student gets the mark only by ticking exactly the marked options; "Approve" works as for the other types. (Needs SCR-1) **Rules:** none.

---

### User Story 4 - Retire an approved version (Priority: P4)

A lecturer with the manage permission retires an approved version that should no longer be used, for example after a corrected version was approved. A retired version is not offered for new assessments; assessments that already contain it keep it.

**Why this priority**: it keeps the bank usable over time, but an assessment can be built and taken without it. The state "retired" and the operation are in Class Diagram 2 and in database rule R4.

**Independent Test**: retire an approved version and check that it is no longer offered for selection while its content can still be read.

**Acceptance Scenarios**:

1. **AC-005-US4-01** **Given** an approved version, **When** a lecturer with the manage permission retires it, **Then** its state is "retired", it is no longer offered when questions are selected for an assessment, and an assessment that already contains it is unchanged. **Rules:** BR17.
2. **AC-005-US4-02** **Given** a draft version, **When** a lecturer with the manage permission tries to retire it, **Then** the request is refused. **Rules:** none.
3. **AC-005-US4-03** **Given** a retired version, **When** anyone tries to approve it again or to change it, **Then** the request is refused. **Rules:** none.
4. **AC-005-US4-04** **Given** a lecturer with the author or use permission, **When** the lecturer tries to retire a version, **Then** the request is refused. **Rules:** BR17.
5. **AC-005-US4-05** **Given** an approved version, **When** a lecturer with the manage permission retires it, **Then** the audit trail has one new entry "question version retired" with the lecturer, the time, the bank, the question and the version, and without any text, option or answer key of the question; a refused retirement leaves no entry. (Decided 5 Dec 2026, G19) **Rules:** BR15.

---

### User Story 5 - Archive a question (Priority: P4)

A lecturer with the author or manage permission archives a question that should no longer be used, for example because it was created with the wrong type and a new question replaces it. This is what "delete the old question" means in this system: the question and all its versions stay stored and readable, because an assessment that used the question must keep it for marking history, but the question is no longer listed and no longer offered for new assessments. Nothing is ever deleted.

**Why this priority**: the Product Owner asked for it on 14 Nov 2026 (C3: "to change the type, create a new question and delete the old one"). It is small and independent of story 4; if the sprint falls behind, story 4 is dropped before this one.

**Independent Test**: archive a question that has an approved version and check that it has left the question list and the list of questions that can be selected, that it is still found with the filter "Archived" with its versions unchanged, and that it accepts no new version.

**Acceptance Scenarios**:

1. **AC-005-US5-01** **Given** a question in a bank, **When** a lecturer with the author or manage permission archives it and confirms, **Then** the question is marked archived with the time, it is no longer shown in the question list of the bank and no longer offered when questions are selected for an assessment; its versions keep their content and state. **Rules:** BR15.
2. **AC-005-US5-02** **Given** an archived question whose approved version is already an item of an assessment, **When** the assessment is opened, taken or marked, **Then** nothing has changed for that assessment. **Rules:** BR4.
3. **AC-005-US5-03** **Given** an archived question, **When** a lecturer saves a new version of it or approves one of its drafts, **Then** the request is refused with the message that the question is archived. **Rules:** none.
4. **AC-005-US5-04** **Given** an archived question, **When** a lecturer with a permission on the bank turns on the filter "Archived", **Then** the question is listed with the label "Archived" and can be opened and read under the usual rule (use: approved versions only). **Rules:** none.
5. **AC-005-US5-05** **Given** a lecturer with only the use permission, **When** the lecturer tries to archive a question, **Then** the request is refused. **Rules:** BR17.
6. **AC-005-US5-06** **Given** an archived question, **When** a lecturer archives it again, **Then** the request is refused and nothing changes. **Rules:** none.
7. **AC-005-US5-07** **Given** any user, **When** they look for a way to delete a question or a version, **Then** there is none: no screen and no request removes a question (BR15, no deletion). **Rules:** BR15.

---

### Edge Cases

- A permission is revoked while the lecturer has the editor open: the save is refused with "Not allowed"; nothing is stored.
- The Lecturer role of a user is revoked or the account is suspended: the grants stay in the history but give no access (role and account are checked on every request by feature 002).
- A lecturer's permission level must change (for example author to manage): the Admin (or a lecturer with manage on the bank) revokes the current grant and gives a new one; both stay in the history.
- A bank has no questions yet: the lecturer sees an empty list and, with the author permission, the action "New question".
- A question has only draft versions: it is listed for author and manage, not for use.
- The reviewer loses the manage permission before pressing "Approve": the approval is refused.
- A version used in a published assessment is retired or superseded by a newer version: the assessment and its grading keep the version they contain (features 006 and 008).
- A lecturer holds a permission on a bank and is later enrolled as a student in a class of the same course: the grant is not removed automatically; feature 007 refuses the start of an attempt for that person (BR17). (Decided 14 Nov 2026, C6)
- Prompt, option or accepted-answer text at the maximum length is accepted; one character more is refused with the limit in the message.
- A multiple-answers question with exactly one correct option is allowed: the student is not told how many options are correct.
- A question is archived while another lecturer has its editor open: that lecturer's save is refused with the message that the question is archived.
- An archived question was already added to an assessment that is still a draft: it stays in that assessment; only adding it to an assessment from then on is refused (feature 006).
- A request for a multiple-answers question arrives before SCR-1 is in the database: the type is not offered in the form and the server refuses it as an unknown type.

## Requirements *(mandatory)*

### Functional Requirements

Bank and access

- **FR-001**: System MUST let an Admin create a question bank for exactly one course, with a name and an optional description. The course of a bank never changes. (US-3.1, BR17, ER5)
- **FR-002**: System MUST refuse a second bank with the same name in the same course. (ER5; database constraint)
- **FR-003**: System MUST let an Admin grant a lecturer one of three permissions on a bank: use, author or manage. Each level includes the lower ones: use = read approved versions and select them into assessments; author = use, plus read all versions and write questions and versions; manage = author, plus approve and retire versions. (US-3.1, F3.1 to F3.3, BR17; cumulative levels decided 14 Nov 2026, C1)
- **FR-004**: System MUST allow at most one current permission per lecturer and bank, and MUST record for every grant who granted it and when. (BR15, BR17)
- **FR-005**: System MUST let an Admin revoke a grant. A revoked grant gives no access from the next request on, cannot be revoked again or re-activated, and stays in the history with who revoked it and when. (US-3.1 "grants can be revoked", BR15)
- **FR-006**: System MUST refuse a grant to a user who does not hold the Lecturer role. (BR1, BR17)
- **FR-007**: System MUST refuse a grant to a lecturer who has an active enrollment in a class of the bank's course. An existing grant is not revoked when its holder is enrolled later; feature 007 refuses the attempt instead. (BR17 "a user who takes an assessment must not have authoring or answer-key access to it"; decided 14 Nov 2026, C6)
- **FR-008**: System MUST show a bank and its content only to lecturers who hold a current permission on it; every other request for the bank or its questions MUST be refused without revealing whether the bank exists. (US-3.1 "only granted lecturers see the bank", BR1)
- **FR-009**: System MUST show an Admin the banks, their courses and their grants, and MUST NOT show an Admin any question, option, accepted answer or feedback unless the same person also holds the Lecturer role and a permission on the bank. (BR12)
- **FR-010**: System MUST record every grant and every revocation in the audit trail with actor, time, bank, lecturer and permission. (BR15, NFR7)
- **FR-011**: Granting and revoking permissions on a bank MUST be done by an Admin or by a lecturer who holds the manage permission on that bank. (US-3.1; F3.1; decided 13 Nov 2026, `Questions_Human.md` A6)

Questions and versions

- **FR-012**: System MUST let a lecturer with the author or manage permission create a question in the bank with an optional topic and a first version. (US-3.2, F3.2)
- **FR-013**: System MUST support four question types: single choice, multiple answers, true/false, fill in the blank. The type is chosen when the question is created and is the same for all its versions; the system offers no change of type. To get another type the lecturer creates a new question and archives the old one (FR-030). The type "multiple answers" depends on the schema change SCR-1 (plan.md); the other three types MUST work without it. (US-3.2, BR8; decided 14 Nov 2026, C3)
- **FR-014**: A version MUST hold the prompt, optional feedback (an explanation shown to students only when answers are released), and the answer key of its type. (ER5)
- **FR-015**: System MUST refuse to save a single-choice version unless it has at least two options with text and exactly one option marked correct. (US-3.2 "each type validates its answer key"; rule R4)
- **FR-016**: System MUST store a true/false version as the two options "True" and "False" with exactly one marked correct. (US-3.2; rule R4)
- **FR-017**: System MUST refuse to save a fill-in-the-blank version unless it has at least one accepted answer and no accepted answer twice; the version MUST also hold whether upper and lower case matter and whether extra spaces are ignored. (US-3.2, BR8)
- **FR-018**: Every save of a question MUST create a new version with the next version number, in the state "draft", with the saving lecturer as author. No save changes an existing version; a draft is not edited in place and not deleted. (US-3.2 "every edit saved as a new version", BR17; decided 14 Nov 2026, C2)
- **FR-019**: The author of a version MUST never change after the version is created. (BR17; rule R4)
- **FR-020**: System MUST show lecturers with the author or manage permission all versions of a question with number, state, author, reviewer and dates; lecturers with the use permission see only approved versions, with their full content including the answer key. (US-3.2, FR-003; decided 14 Nov 2026, C5)

Review, approval and retirement

- **FR-021**: System MUST let a lecturer with the manage permission approve a draft version, and MUST record the reviewer and the time. There is no "reject" action and no review note: a version the reviewer does not accept stays a draft. (US-3.3, F3.3; decided 14 Nov 2026, C4)
- **FR-022**: System MUST refuse the approval of a version by its author, whatever permission the author holds. (US-3.3, BR17, decision 5)
- **FR-023**: An approved version MUST be immutable: prompt, feedback, matching rules, options, accepted answers, author and reviewer can never change. (US-3.2 "an approved version cannot be changed", BR17, rule R4)
- **FR-024**: Only approved versions MUST be offered for selection into an assessment; draft and retired versions MUST NOT be offered. (US-3.3 "only approved versions can be used", BR17)
- **FR-025**: System MUST let a lecturer with the manage permission retire an approved version, and MUST record the actor and the time in the audit trail with the bank, the question and the version, without question content. The only state changes of a version are draft to approved and approved to retired. (Class Diagram 2 `retire()`, rule R4; BR15; Decided 5 Dec 2026, G19)
- **FR-026**: Retiring a version MUST NOT change any assessment that already contains it. (ER6, ER7)

Access

- **FR-027**: Every request MUST be checked on the server for the role and the bank permission of the caller; hiding a button is not enough. (US-7.3, NFR5)

Multiple answers (decided 14 Nov 2026, C3; every requirement of this group depends on SCR-1)

- **FR-028**: System MUST refuse to save a multiple-answers version unless it has at least two and at most five options with text and at least one option marked correct; it has no accepted text answers. Any number of options from one to all may be marked correct. (AC-005-US2-12 and AC-005-US2-13)
- **FR-029**: Wherever a lecturer reads a multiple-answers version (question page, review before approval), the system MUST show every option in its order with each correct option marked, and the note that the mark is given only when exactly the marked options are ticked (the marking itself is feature 008). The question list of the bank MUST name the type "Multiple answers" and its type filter MUST offer it. (AC-005-US2-12; AC-005-US3-07)

Archiving a question (decided 14 Nov 2026, C3)

- **FR-030**: System MUST let a lecturer with the author or manage permission archive a question, and MUST record the time on the question and the actor and time in the audit trail. A question or a version is never deleted. (Story 5; BR15)
- **FR-031**: An archived question MUST NOT be shown in the question list of its bank unless the filter "Archived" is on, and MUST NOT be offered for selection into an assessment. Archiving MUST NOT change any assessment that already contains a version of the question, and the versions of the question stay readable. (AC-005-US5-01, AC-005-US5-02 and AC-005-US5-04)
- **FR-032**: System MUST refuse a new version of an archived question, the approval of one of its drafts, and a second archiving of it. (AC-005-US5-03 and AC-005-US5-06)

### Key Entities

- **Question bank**: a collection of questions of one course; name unique in the course; created by an Admin.
- **Bank grant**: the permission (use, author, manage) of one lecturer on one bank, with who granted it and when, and who revoked it and when. At most one current grant per lecturer and bank.
- **Question**: one question of a bank, with an optional topic and one or more versions; it can be archived (time of archiving), after which it is kept but no longer used.
- **Question version**: numbered content of a question: type, prompt, feedback, matching rules, state (draft, approved, retired), author, reviewer and review time.
- **Question option**: one answer option of a single-choice, multiple-answers or true/false version, with its position and whether it is correct (exactly one correct option for single choice and true/false; one or more for multiple answers).
- **Accepted answer**: one accepted text of a fill-in-the-blank version.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An Admin creates a bank and grants a permission to a lecturer in under 1 minute.
- **SC-002**: A lecturer writes and saves a question of any of the four types in under 2 minutes.
- **SC-003**: In the tests, 100% of the requests for a bank or its questions by a user without a current permission (other lecturer, student, Admin without the Lecturer role, no session) are refused, with the same answer for an existing and a non-existing bank.
- **SC-004**: After approval, 0 changes to the content or answer key of a version are possible; every attempt in the tests is refused.
- **SC-005**: 100% of approved versions have a reviewer who is not the author.
- **SC-006**: After a revocation, the lecturer's next request to the bank is refused (no delay, no new sign-in needed).
- **SC-007**: In the tests, an archived question is never returned by the question list without the filter "Archived" and never by the list of questions that can be selected, and no request of this feature deletes a question, a version, an option or an accepted answer.

## Assumptions

- **Permission levels are cumulative** (use < author < manage). The schema allows one current grant per lecturer and bank with one permission value, so a lecturer who writes questions must also be able to read and select them. (Decided 14 Nov 2026, C1)
- **A lecturer with the use permission sees the full content of approved versions, including the answer key.** A lecturer who builds an assessment must be able to judge the question. (Decided 14 Nov 2026, C5)
- **Every save is a new version; a draft is not edited in place and not deleted.** This follows US-3.2 literally and needs one write path. Superseded drafts simply stay unapproved. (Decided 14 Nov 2026, C2) Deleting drafts and archiving banks are not built; archiving a question is story 5.
- **The type of a question is fixed at creation.** The schema stores the type per version, but a change of type between versions would make "the same question" meaningless for regrading (feature 010). (Decided 14 Nov 2026, C3) The database does not enforce it; the application never writes a version with another type than version 1.
- **A fill-in-the-blank question has one blank.** The schema stores one text answer per question.
- **True/false options are the fixed texts "True" and "False"** (interface language English).
- **There is no "reject" for a question version.** The schema has the states draft, approved and retired and no review note; a reviewer who disagrees leaves the version as a draft and the author saves a corrected version. (Decided 14 Nov 2026, C4)
- **Any draft version can be approved**, not only the newest one, and several versions of one question can be approved at the same time.
- **A lecturer with the manage permission may retire any approved version, also one they wrote.** Retirement removes a version from use; the separation of author and reviewer concerns approval only.
- **The conflict of interest of BR17 is checked at two moments**: when a permission is granted (FR-007, this feature) and when an attempt starts (feature 007). An existing grant is not withdrawn automatically when its holder is enrolled later. (Decided 14 Nov 2026, C6)
- **Limits**: bank name 150 characters, topic 150, accepted answer 500 (schema); prompt, feedback and option text 5,000 characters, 2 to 10 options for single choice and 2 to 5 for multiple answers, 1 to 20 accepted answers (chosen for this spec).
- Sessions, roles and the "Not allowed" answer come from feature 002; courses and enrollments from feature 003. Selecting versions into an assessment is feature 006.

Assumptions made when the answers of 14 Nov 2026 were applied; they were confirmed by the Product Owner on 22 Nov 2026 (`Questions_Human.md` F3, F4) with one change, the number of options of a multiple-answers question:

- **"Delete the old question" (C3) is done as archiving.** A question that was used in an assessment must stay for marking history and nothing in this system is deleted (BR15), so the old question is kept and hidden instead of removed. The same action is used for a question that was never used, so that there is one rule.
- **Archiving needs the author permission** (the level that creates questions), also for a question that has approved versions. The lecturer who creates the replacement question can therefore archive the old one without waiting for a holder of manage. Stricter reading, if the Product Owner prefers it: a question with an approved version can be archived only with manage, as for retiring a version.
- **An archived question is not restored in the MVP.** The answer speaks of deleting, so no "Restore" action is built; a question archived by mistake is created again as a new question.
- **An archived question is read-only**: no new version and no approval (FR-032). Retiring one of its approved versions is still possible and changes nothing in practice.
- **Multiple answers: 2 to 5 options, at least one correct, all options may be correct** (decided 22 Nov 2026, F4; the first draft allowed 10). The mark is all or nothing (answer C20, feature 008); an empty selection scores 0.
- **Name of the new type.** The interface says "Multiple answers"; the proposed database value is `multiple_choice`. The value is final only when SCR-1 is merged.

## Decisions of 13 Nov 2026

- A lecturer with the manage permission on a bank may grant and revoke permissions on that bank, in addition to the Admin (`Questions_Human.md` A6; changed from the first draft, which allowed the Admin only).
- The other questions of this feature (C1 to C6) were answered on 14 Nov 2026; see the next section.

## Decisions of 14 Nov 2026

Answered by the Product Owner (`Questions_Human.md`, C1 to C6):

- **C1**: the three bank permissions are cumulative: manage includes author, author includes use.
- **C2**: every save of a question creates a new version; a draft is not edited in place and not deleted.
- **C3**: the type of a question is fixed when the question is created. The answer adds two things to the draft: a fourth question type, "multiple answers" (changed from the draft; it waits for the schema change SCR-1 in plan.md), and the way to change a type: create a new question and archive the old one (changed from the draft, which had no archiving; story 5).
- **C4**: a reviewer cannot reject a version with a note; the reviewer approves it or leaves it a draft.
- **C5**: a lecturer with only the use permission sees the answer key of approved versions.
- **C6**: a grant is refused when the lecturer is an active student of the bank's course, and an attempt is refused (feature 007) when the student holds a grant in the course; an existing grant is not revoked automatically at enrollment.

## Decisions of 22 Nov 2026

Answers of the sprint planning (`Questions_Human.md`, section F).

- **F1**: the question type multiple answers is built in Sprint 2 if the schema change SCR-1 is merged by 27 Nov 2026; if not, it moves to Sprint 3 with its tasks.
- **F2**: stories 4 (retire an approved version) and 5 (archive a question) move to Sprint 3. Sprint 2 delivers stories 1 to 3. Until then no question is archived and no version is retired through the application.
- **F3**: the assumptions about archiving are confirmed: archiving instead of deleting, the author permission is enough, no restore.
- **F4**: a multiple-answers question has 2 to 5 options (AC-005-US2-13 reworded; recorded under BR8).
- **F11**: the lecturers offered in the grant dialog come from an endpoint of this feature (plan.md, "Changes of 22 Nov 2026").
- **F13**: an accepted answer of a fill-in-the-blank question that consists only of white space is refused when the version is saved (AC-005-US2-05 reworded), because it would match an empty answer when marked.

## Decisions of 5 Dec 2026

Answers to section G of `Questions_Human.md` that concern stories 4 and 5 (Sprint 3).

- **G19** (changed): the retirement of a version is recorded in the audit trail, with the actor, the time, the bank, the question and the version, and without question content, as the archiving of a question is (FR-030). The version stores who approved it and when, but not who retired it. New criterion AC-005-US4-05; FR-025 and the header line of the rules say so. No schema change.
- **G24** (kept as written): the message of a request that an archived question refuses (AC-005-US5-03, AC-005-US5-06) is "This question is archived. It takes no new version and no approval." (plan.md, "Errors raised by the application").
