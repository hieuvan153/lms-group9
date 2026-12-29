# Feature Specification: Classes and enrollment

**Feature Branch**: `003-classes-enrollment` (Spec Kit feature id; working branches follow `CONTRIBUTING.md`)

**Created**: 2026-11-12

**Status**: Draft

**Sprint**: 1

**Plan task**: 1.11

**Stories**: US-1.1 Courses and terms, US-1.2 Classes, US-1.3 Teaching assignments, US-1.4 Import roster (Must, 7 points), US-1.5 Enrollment status (Should, 1 point)

**Use cases / function codes**: UC-17 Manage courses, UC-18 Manage terms, UC-15 Create class, UC-16 Change class status, UC-4 View my classes, UC-14 Assign lecturers, UC-11 Import class roster, UC-12 Change enrollment status, UC-13 Delegate roster management; F1.1 to F1.7

**Business rules**: BR1 (an active enrollment and an active teaching assignment in the same class exclude each other), BR2 (enrollment, its statuses and history), BR16 (exactly one responsible lecturer in an active class), BR15 (enrollment and permission changes are recorded); relationships ER2, ER3. Non-functional: NFR5, NFR7. The rules are defined in [`docs/requirements/business-rules.md`](../../docs/requirements/business-rules.md); each acceptance criterion below names the rules it checks.

**Input**: SRS version 1, sections 3.3 (the nine use cases above), 4.2, 5 (Activity 1, State 1, State 2) and 9 (assumptions 1, 4, 5); UI sketches 2 and 4.

## User Scenarios & Testing *(mandatory)*

The order follows the rank of the stories in the Sprint 1 backlog.

### User Story 1 - Maintain courses and terms (Priority: P1)

An Admin keeps the course catalog and the list of academic terms, so that classes can be created for them. (US-1.1; UC-17, UC-18)

**Why this priority**: Rank 5 of the sprint and the first step of class setup: a class needs a course and a term.

**Independent Test**: As A1, create a course and a term, try the duplicate and invalid cases, edit, archive and delete.

**Acceptance Scenarios**:

1. **AC-003-US1-01** **Given** no course has the code `SE102`, **When** A1 creates a course with code `SE102`, title "Software Testing", 3 credits and a department, **Then** the course is saved and listed. (T-1.1-3) **Rules:** none.
2. **AC-003-US1-02** **Given** course `SE101` exists, **When** A1 creates a course with code `SE101`, **Then** it is refused and the form stays open with the reason. (T-1.1-1) **Rules:** none.
3. **AC-003-US1-03** **Given** a course, **When** A1 changes its title or credits, **Then** the change is saved; the code cannot be changed to one that is in use. **Rules:** none.
4. **AC-003-US1-04** **Given** a course with classes, **When** A1 archives it, **Then** it is marked archived, its classes stay, and it is no longer offered when a class is created. **Rules:** BR15.
5. **AC-003-US1-05** **Given** a course that has classes, **When** A1 deletes it, **Then** it is refused; **Given** a course with no class and nothing else attached, **When** A1 deletes it, **Then** it is removed. **Rules:** BR15.
6. **AC-003-US1-06** **Given** no term has the code `2026-2`, **When** A1 creates a term with code, name, start date 01 Feb 2027 and end date 30 Jun 2027, **Then** the term is saved and listed. **Rules:** none.
7. **AC-003-US1-07** **Given** the term form, **When** A1 enters start date 01 Feb 2027 and end date 31 Jan 2027, **Then** it is refused; the same holds for a term code that is in use. (T-1.1-2) **Rules:** none.
8. **AC-003-US1-08** **Given** a term, **When** A1 edits it, **Then** the same checks run and the change is saved. **Rules:** none.
9. **AC-003-US1-09** **Given** a term that has classes, **When** A1 deletes it, **Then** it is refused; a term without classes is removed. **Rules:** BR15.
10. **AC-003-US1-10** **Given** a signed-in user without the Admin role, **When** the user asks for the course or term administration, **Then** the answer is "not allowed". **Rules:** BR1.

---

### User Story 2 - Create classes, change their status, and see "My classes" (Priority: P2)

An Admin creates a class for one course and one term, activates it when it has its responsible lecturer, and closes it at the end of the term. Students and lecturers see the list of their own classes and open a class from it. (US-1.2; UC-15, UC-16, UC-4)

**Why this priority**: Rank 6. The class is the access boundary of everything that follows; "My classes" is the home page of students and lecturers.

**Independent Test**: As A1, create a class, try to activate it without a responsible lecturer, then with one; as S1, L1 and S3 open "My classes" and try the address of class A and class B.

**Acceptance Scenarios**:

1. **AC-003-US2-01** **Given** term `2026-1` has no class `SE101-C`, **When** A1 creates a class with that code for course `SE101` in term `2026-1`, **Then** the class exists as a draft. (T-1.2-5) **Rules:** none.
2. **AC-003-US2-02** **Given** class `SE101-A` exists in term `2026-1`, **When** A1 creates another class with code `SE101-A` in that term, **Then** it is refused and the form stays open; the same code in another term is accepted. (T-1.2-1) **Rules:** none.
3. **AC-003-US2-03** **Given** a draft class with exactly one responsible lecturer, **When** A1 chooses "Activate", **Then** the class is active. **Rules:** BR16.
4. **AC-003-US2-04** **Given** class B is a draft without a responsible lecturer, **When** A1 chooses "Activate", **Then** it is refused with the reason that a responsible lecturer is missing. (T-1.2-2) **Rules:** BR16.
5. **AC-003-US2-05** **Given** an active class, **When** A1 chooses "Close", **Then** the class is closed and shown as closed; it is read-only from then on: nothing new is published in it and no new attempt starts (enforced by the features that publish and by the database). **Rules:** BR16.
6. **AC-003-US2-06** **Given** a class, **When** A1 asks for any other change of status (activate a closed class, close a draft), **Then** it is refused. **Rules:** none.
7. **AC-003-US2-07** **Given** S1 is actively enrolled in class A only, **When** S1 opens "My classes", **Then** exactly class A is listed with its course, term and status. (T-1.2-3) **Rules:** BR1, BR2.
8. **AC-003-US2-08** **Given** L1 has a current teaching assignment in class A, **When** L1 opens "My classes", **Then** class A is listed with L1's role in it (responsible or supporting). **Rules:** BR1.
9. **AC-003-US2-09** **Given** a user with no class, **When** the user opens "My classes", **Then** an empty list with a short message is shown. **Rules:** none.
10. **AC-003-US2-10** **Given** a closed class in a user's list, **Then** it is listed as closed and its action reads "Open (read-only)"; the class page shows a read-only notice. **Rules:** BR16.
11. **AC-003-US2-11** **Given** S3 is not enrolled in class A and L2 has no assignment in class B, **When** S3 opens the address of class A or L2 the address of class B, **Then** the answer is "not allowed", the same answer as for a class that does not exist; **When** S1 opens class A, **Then** the class page opens. (T-7.3-2, T-7.3-3, T-7.3-5) **Rules:** BR1, BR2.
12. **AC-003-US2-12** **Given** many classes, **When** A1 opens the class administration, **Then** all classes are listed with course, term, status and responsible lecturer, and can be filtered by term and status and searched by class or course code. **Rules:** none.
13. **AC-003-US2-13** **Given** a draft class with enrolled students and assigned lecturers, **When** they open "My classes", **Then** the draft class is not listed; only an Admin sees draft classes, in the class administration. (Decided 13 Nov 2026) **Rules:** BR1.

---

### User Story 3 - Assign lecturers and name the responsible lecturer (Priority: P3)

An Admin records which lecturers teach a class and which one is responsible. Changes keep their history. (US-1.3; UC-14)

**Why this priority**: Rank 7. A class cannot become active without exactly one responsible lecturer, and publishing in features 004 and later belongs to that person.

**Independent Test**: As A1 in class A: try a second responsible lecturer, replace L1 by L2 and back, try to assign an enrolled student who also holds the Lecturer role.

**Acceptance Scenarios**:

1. **AC-003-US3-01** **Given** a class and a user with the Lecturer role, **When** A1 assigns the user as supporting lecturer, **Then** the assignment is current and shows its start date. **Rules:** none.
2. **AC-003-US3-02** **Given** a class without a responsible lecturer, **When** A1 assigns a lecturer as responsible, **Then** the class has that responsible lecturer. **Rules:** BR16.
3. **AC-003-US3-03** **Given** L1 is the responsible lecturer of class A, **When** A1 adds L2 as a second responsible lecturer, **Then** it is refused. (T-1.3-1) **Rules:** BR16.
4. **AC-003-US3-04** **Given** L1 is responsible and L2 supporting in class A, **When** A1 replaces the responsible lecturer by L2, **Then** in one step L1's assignment ends, L2's supporting assignment ends and L2's responsible assignment starts; all of them stay in the history with their dates, and the class is never without a responsible lecturer. (T-1.3-2) **Rules:** BR16.
5. **AC-003-US3-05** **Given** S1 is actively enrolled in class A and also holds the Lecturer role, **When** A1 assigns S1 to teach class A, **Then** it is refused. (T-1.3-3) **Rules:** BR1.
6. **AC-003-US3-06** **Given** a user without the Lecturer role, **When** A1 assigns the user to a class, **Then** it is refused. **Rules:** BR1.
7. **AC-003-US3-07** **Given** a supporting lecturer of a class, **When** A1 ends the assignment, **Then** it is no longer current and stays in the history with its end date; the lecturer loses the class from the next request. **Rules:** BR1, BR16.
8. **AC-003-US3-08** **Given** an active class, **When** A1 ends the assignment of its responsible lecturer without naming a new one, **Then** it is refused. **Rules:** BR16.
9. **AC-003-US3-09** **Given** a lecturer with a current assignment in a class, **When** A1 assigns the same lecturer again, **Then** it is refused. **Rules:** none.
10. **AC-003-US3-10** **Given** a class, **When** A1 opens its teaching assignments, **Then** current and past assignments are listed with lecturer, role, roster delegation, start and end. **Rules:** BR16.

---

### User Story 4 - Import the class roster from Excel (Priority: P4)

An Admin, or the responsible lecturer when roster management is delegated, uploads the approved roster of a class as one .xlsx file. Each valid row gives an active enrollment and, where missing, a student account. Invalid rows are listed with their reason and do not stop the others. (US-1.4; UC-11; Activity 1)

**Why this priority**: Rank 8. It is how students get into a class; without it nobody can open a material or, later, take an assessment.

**Independent Test**: Import the seven roster files of the test plan (section 4) into class A and compare the summary and the roster with the expected results of T-1.4-1 to T-1.4-8.

**Acceptance Scenarios**:

1. **AC-003-US4-01** **Given** S3 is not enrolled and no account has student code 20260004, **When** A1 imports `roster-new.xlsx` into class A, **Then** S3 is enrolled, an account with the Student role and e-mail `n4@lms.test` is created for 20260004 and enrolled, and the summary shows 2 enrolled, 1 account created, 0 skipped, 0 rejected. (T-1.4-1) **Rules:** BR2.
2. **AC-003-US4-02** **Given** `roster-missing-email.xlsx`, **When** A1 imports it, **Then** row 3 is imported and row 2 is listed with its row number and the reason "e-mail missing"; no account is created for row 2. (T-1.4-2) **Rules:** none.
3. **AC-003-US4-03** **Given** S1 is enrolled in class A, **When** A1 imports `roster-enrolled.xlsx`, **Then** S1 is skipped and reported as already enrolled; there is no second enrollment. (T-1.4-3) **Rules:** none.
4. **AC-003-US4-04** **Given** L1 teaches class A, **When** A1 imports `roster-lecturer.xlsx` (student code 20260009 with L1's e-mail), **Then** the row is rejected with the reason "teaches this class"; L1 gets no Student role and no enrollment. (T-1.4-4) **Rules:** BR1.
5. **AC-003-US4-05** **Given** L1 is the responsible lecturer of class A without roster delegation, **When** L1 imports `roster-delegated.xlsx`, **Then** the answer is "not allowed" and nothing is imported. (T-1.4-5) **Rules:** BR2.
6. **AC-003-US4-06** **Given** A1 has granted L1 roster delegation for class A, **When** L1 imports `roster-delegated.xlsx`, **Then** it is allowed and the summary shows 1 enrolled, 1 account created. (T-1.4-6) **Rules:** BR2.
7. **AC-003-US4-07** **Given** `roster-bad-email.xlsx`, **When** A1 imports it, **Then** row 2 is rejected with the reason "e-mail badly formed" and no account is created. (T-1.4-7) **Rules:** none.
8. **AC-003-US4-08** **Given** `s2@lms.test` belongs to student code 20260002, **When** A1 imports `roster-other-code.xlsx` (code 20260010 with that e-mail), **Then** row 2 is rejected with the reason "e-mail belongs to another student code". (T-1.4-8) **Rules:** none.
9. **AC-003-US4-09** **Given** a student whose enrollment in the class is withdrawn, suspended or completed, **When** the student appears in an imported file, **Then** the row is skipped and reported with the current status; the enrollment is not reactivated. (SRS assumption 1) **Rules:** BR2.
10. **AC-003-US4-10** **Given** a file that cannot be read as .xlsx, or whose header row lacks one of the columns student code, full name, e-mail, **When** it is uploaded, **Then** the problem is reported and nothing is imported. **Rules:** none.
11. **AC-003-US4-11** **Given** a closed class, **When** anyone uploads a roster, **Then** it is refused. (SRS assumption 4) **Rules:** BR16.
12. **AC-003-US4-12** **Given** an account created by the import, **Then** it has the Student role, the e-mail and name of the row, signs in with Microsoft (no local password), and its enrollment has a first history row with the importing user and the time. **Rules:** BR2.
13. **AC-003-US4-13** **Given** the roster page of a class, **Then** it lists each enrolled student with student code, full name, e-mail, status and the date since which the status holds, and after an import it shows the four numbers and the table of skipped and rejected rows. **Rules:** none.

---

### User Story 5 - Change an enrollment's status and delegate roster management (Priority: P5)

An Admin, or the delegated responsible lecturer, suspends, withdraws, reactivates or completes an enrollment with a reason. Every change is added to the history. An Admin grants or removes roster delegation for the responsible lecturer of a class. (US-1.5; UC-12, UC-13; State 2)

**Why this priority**: Rank 12, the only Should story of the sprint. Class access follows the real roster only with it, but the end-to-end flow works without it.

**Independent Test**: As A1, suspend S2 with a reason and check that S2 loses class A; try an empty reason; reactivate; grant and remove delegation and repeat a status change as L1.

**Acceptance Scenarios**:

1. **AC-003-US5-01** **Given** S2 is actively enrolled in class A, **When** A1 changes the enrollment to suspended with the reason "Long absence", **Then** the status is suspended, the history has one more row with A1, the time and the reason, and from S2's next request class A is gone from "My classes" and its content answers "not allowed". (T-1.5-1) **Rules:** BR2, BR15.
2. **AC-003-US5-02** **Given** S1 is enrolled in class A, **When** A1 changes the enrollment to withdrawn with an empty reason, **Then** it is refused and nothing changes. (T-1.5-2) **Rules:** BR2.
3. **AC-003-US5-03** **Given** S2's enrollment is suspended, **When** A1 changes it to active with the reason "Returned", **Then** a history row is added and S2 reaches class A again. (T-1.5-3) **Rules:** BR2.
4. **AC-003-US5-04** **Given** an active enrollment, **When** A1 changes it to withdrawn or to completed with a reason, **Then** the enrollment is ended with that status, the history has the row, and the student no longer reaches the content of the class. **Rules:** BR2.
5. **AC-003-US5-05** **Given** a user with a suspended enrollment who now teaches the class, **When** A1 changes the enrollment to active, **Then** it is refused. **Rules:** BR1.
6. **AC-003-US5-06** **Given** the status asked for is the one the enrollment already has, **When** the change is sent, **Then** it is refused. **Rules:** none.
7. **AC-003-US5-07** **Given** L1 is the responsible lecturer of class A without delegation, **When** L1 opens the roster or changes a status, **Then** the answer is "not allowed"; a supporting lecturer and a student get the same answer. **Rules:** BR1, BR2.
8. **AC-003-US5-08** **Given** class A has the responsible lecturer L1, **When** A1 grants roster delegation, **Then** the delegation is recorded with A1 and the time, and from L1's next request L1 may open the roster, import a roster and change statuses of class A. **Rules:** BR2, BR15.
9. **AC-003-US5-09** **Given** delegation is on, **When** A1 removes it, **Then** the change is recorded and L1 loses these rights from the next request. **Rules:** BR2, BR15.
10. **AC-003-US5-10** **Given** a class without a responsible lecturer, **When** A1 tries to grant delegation, **Then** nothing changes and the reason is shown. **Rules:** none.
11. **AC-003-US5-11** **Given** an enrollment, **When** A1 or the delegated lecturer opens it, **Then** its status and the full history (status, who, when, reason) are shown, newest first. **Rules:** BR2.
12. **AC-003-US5-12** **Given** any enrollment, **When** an allowed user chooses a new status, **Then** each of the four statuses can be chosen from any other status. (Decided 13 Nov 2026: any change to a different status is allowed, with a reason.) **Rules:** BR2.

---

### Edge Cases

- The same student appears twice in one roster file: the first row enrolls, the second is skipped as already enrolled.
- A row whose student code already has an account, with a different e-mail in the file: the row is rejected with the reason "e-mail differs from the account of this student code". (Decided 13 Nov 2026)
- A row whose e-mail belongs to an existing account without a student code (for example a lecturer who does not teach this class): that account gets the Student role and the student code of the row, and is enrolled.
- A row whose account had its Student role revoked by an Admin: rejected with the reason "the Student role of this account was revoked"; the import does not grant the role again. (Decided 20 Nov 2026)
- A row whose account holds the Admin role but not the Student role: rejected with the reason "this is an Admin account"; an Admin grants the Student role on the Accounts page first. This also stops a delegated lecturer from giving an Admin a role with a file. (Decided 29 Dec 2026; BR1)
- A row whose student code has no account and whose full name is empty: rejected, because an account cannot be created without a name.
- Completely empty rows in the file, and columns after the third: ignored.
- A roster with a header only: accepted; the summary shows zeros.
- A file larger than the upload limit: refused before it is read.
- Two Admins import the same roster at the same moment: every student is enrolled once; the other attempt reports "already enrolled".
- The responsible lecturer is replaced while delegation is on: delegation does not pass to the new responsible lecturer; the Admin grants it again.
- The Lecturer role of the responsible lecturer is revoked (feature 002): the assignment stays in the data, but the person loses access; the Admin replaces the responsible lecturer.
- A class is closed while it has suspended enrollments: the statuses can still be changed (for example to completed); only the roster import is refused.
- An archived course: its existing classes work as before; it cannot be chosen for a new class.
- Deleting a course that has no class but has materials or question banks: refused in the same way as for classes.
- A student is enrolled in a class and the enrollment is later withdrawn; an Admin then assigns the person as lecturer: allowed, because only an active enrollment excludes teaching.

## Requirements *(mandatory)*

### Functional Requirements

**Courses and terms**

- **FR-001**: An Admin MUST be able to create and edit courses with code, title, credits and department, and terms with code, name, start date and end date. (US-1.1; UC-17, UC-18; department: see Assumptions)
- **FR-002**: Course codes and term codes MUST each be unique; a term MUST end after it starts. (US-1.1; ER2)
- **FR-003**: A course or term that has classes MUST NOT be deletable; a course MUST be archivable, which keeps its classes and removes it from the choice for new classes. (US-1.1; UC-17 3b, 3c; UC-18 3b)

**Classes**

- **FR-004**: An Admin MUST be able to create a class for one course and one term with a class code that is unique within the term; a new class is a draft. The course and the term of a class cannot be changed afterwards. (US-1.2; UC-15; ER2)
- **FR-005**: An Admin MUST be able to activate a draft class; activation MUST be refused, with the reason, unless the class has exactly one responsible lecturer. (US-1.2; UC-16; BR16)
- **FR-006**: An Admin MUST be able to close an active class. No other change of class status is offered. (US-1.2; UC-16; State 1)
- **FR-007**: A student MUST see in "My classes" the classes with an active enrollment, a lecturer the classes with a current teaching assignment, each with course, term, status and the user's role in the class; a closed class is marked read-only. (US-1.2; UC-4; UI 2)
- **FR-008**: The page and data of a class MUST be reachable only by an Admin, by a lecturer with a current assignment in it and by a student with an active enrollment in it; everyone else gets "not allowed", the same as for a class that does not exist. (US-1.2; US-7.3; UC-4 4a)
- **FR-009**: An Admin MUST be able to list all classes with course, term, status and responsible lecturer, filtered by term and status and searched by class or course code. (US-1.2)

**Teaching assignments**

- **FR-010**: An Admin MUST be able to assign a user who holds the Lecturer role to a class as responsible or supporting lecturer; the assignment records who assigned it and from when. (US-1.3; UC-14)
- **FR-011**: A class MUST have at most one current responsible lecturer; an active class MUST always have exactly one. (US-1.3; BR16)
- **FR-012**: Replacing the responsible lecturer MUST end the old assignment and start the new one in one step; both stay in the history with their dates. (US-1.3; UC-14 3a)
- **FR-013**: A user with an active enrollment in a class MUST NOT be assigned to teach it, and a user who currently teaches a class MUST NOT get an active enrollment in it. (US-1.3, US-1.4; BR1)
- **FR-014**: An Admin MUST be able to end a teaching assignment; ended assignments stay in the history and are never deleted. (US-1.3; ER3)

**Roster import**

- **FR-015**: An Admin, and the responsible lecturer of the class while roster management is delegated, MUST be able to upload a roster as an .xlsx file with a header row and the columns student code, full name, e-mail; nobody else may. (US-1.4; UC-11; BR2)
- **FR-016**: For each valid row the system MUST create an account with the Student role and the given e-mail when no account has that student code, and then an active enrollment in the class with a first history row. (US-1.4; UC-11 steps 4, 5)
- **FR-017**: A row MUST be rejected, with its row number and reason, when the student code or e-mail is missing or badly formed, when the e-mail belongs to a different student code, when the student code already has an account with a different e-mail, when the account holds the Admin role without the Student role (decided 29 Dec 2026), or when the person currently teaches the class. A rejected row changes nothing. (US-1.4; UC-11 3a)
- **FR-018**: A row whose student already has an enrollment in the class MUST be skipped and reported: as "already enrolled" when it is active, otherwise with its current status and without reactivating it. (US-1.4; UC-11 5a; SRS assumption 1)
- **FR-019**: Valid rows MUST be imported even when other rows are rejected or skipped. (US-1.4)
- **FR-020**: The import MUST answer with the numbers of rows enrolled, accounts created, rows skipped and rows rejected, and with the list of skipped and rejected rows (row number of the file, student code, reason). (US-1.4; UI 4 notes 7, 8)
- **FR-021**: A file that cannot be read, or that lacks one of the three columns, MUST be refused as a whole with the reason; nothing is imported. (US-1.4; UC-11 2a)
- **FR-022**: A roster import into a closed class MUST be refused. (SRS assumption 4)

**Enrollment status and delegation**

- **FR-023**: An Admin, and the delegated responsible lecturer, MUST be able to see the roster of a class with student code, full name, e-mail, status and the date since which the status holds. (US-1.5; UI 4 note 4)
- **FR-024**: An Admin, and the delegated responsible lecturer, MUST be able to change an enrollment to suspended, withdrawn, active or completed; a reason MUST be given, otherwise the change is refused. (US-1.5; UC-12)
- **FR-025**: Every creation and every change of status of an enrollment MUST add a history row with the new status, who made the change, when, and the reason; history rows are never changed or deleted. (US-1.5; BR2; ER3)
- **FR-026**: A suspended, withdrawn or completed enrollment MUST stop giving access to the class and its restricted content from the student's next request. Access to the student's own published results is not affected (built in later features). (US-1.5; BR2)
- **FR-027**: An Admin MUST be able to grant and remove roster delegation for the current responsible lecturer of a class; the change is recorded with who and when and applies from the lecturer's next request; without a responsible lecturer nothing changes. (US-1.5; UC-13)
- **FR-028**: The enrollment of a student MUST show its full history. (US-1.5; UC-12 step 2)

**Across the feature**

- **FR-029**: Only an Admin MUST be able to manage courses, terms, classes, teaching assignments and delegation. (BR1)
- **FR-030**: Changes of enrollment (creation, status), of teaching assignments and of roster delegation MUST each leave an audit entry with actor, time and old and new values. (NFR7; BR15)
- **FR-031**: Enrollments and teaching assignments MUST never be deleted. (ER3; BR15)

### Key Entities

- **Course**: a subject of the catalog: code (unique), title, credits, department; can be archived.
- **Academic term**: a named period: code (unique), name, start date, end date.
- **Class**: one offering of one course in one term: class code (unique in the term), status (draft, active, closed).
- **Teaching assignment**: that a lecturer teaches a class as responsible or supporting, with roster delegation (responsible only), who assigned it, from when and until when. A change of role or delegation ends one assignment and starts another.
- **Enrollment**: a student's membership of a class: status (active, suspended, withdrawn, completed), who approved it, since when, and when it ended. One enrollment per student and class.
- **Enrollment status change**: one history row of an enrollment: new status, who, when, reason.
- **Roster file**: the uploaded .xlsx; not stored after the import.
- **Import summary**: the four numbers and the list of skipped and rejected rows; shown once, not stored.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An Admin sets up a class that students can use (course, term, class, responsible lecturer, activation, roster of 40 students) in 10 minutes or less.
- **SC-002**: The import of a roster with 200 rows shows its summary within 30 seconds.
- **SC-003**: 100% of the rows that are not imported appear in the summary with the row number of the file and a reason; in the tests of the seven roster files of the test plan, every valid row is imported.
- **SC-004**: A change of enrollment status, of a teaching assignment or of roster delegation takes effect on the affected user's very next request.
- **SC-005**: Every enrollment and every change of its status has its history row (checked by the database on every change), and no enrollment or assignment can be deleted.
- **SC-006**: In automated tests, each role sees in "My classes" only its own classes, and a class address outside that list is refused in the same way as an unknown one.
- **SC-007**: At no moment does an active class have zero or two responsible lecturers, also while the responsible lecturer is being replaced.

## Assumptions

- **Department of a course.** The database requires a department for every course; the SRS (UC-17) lists only code, title and credits. The course form therefore has a required department field filled from the existing departments (the seed has one). Managing departments is not part of Sprint 1.
- **Credits** are required and between 1 and 20, the range the database accepts.
- **Draft classes in "My classes"** are not listed; "My classes" shows active and closed classes only, and draft classes are visible to the Admin alone (Decided 13 Nov 2026).
- **Status changes** between any two different statuses are allowed (AC-003-US5-12; decided 13 Nov 2026). The SRS does not say when an enrollment becomes completed; the actor sets it by hand (SRS assumption 5).
- **Header row.** The first row of the first worksheet holds, in the first three columns and in this order, the headers "student code", "full name", "email" (capital letters and surrounding spaces do not matter; "e-mail" is also accepted).
- **Well-formed student code**: 1 to 20 letters and digits without spaces. The SRS gives no format; the test data uses eight digits.
- **Existing student code with another e-mail.** The student code identifies the student. When the code has an account and the e-mail of the file differs from the e-mail of that account, the row is rejected (decided 13 Nov 2026; FR-017), because a typing error in a code would otherwise enroll another student. The name of the file is not compared, and nothing of the file is written to an existing account.
- **Account found by e-mail.** When the code has no account but the e-mail belongs to an account without a student code, that account receives the Student role and the code (one person, several roles; BR1, ER1). An account that holds the Admin role is the exception: the row is rejected (decided 29 Dec 2026).
- **Full name** is needed only when an account is created.
- **Roster file size** is limited to 5 MB (a setting); the SRS gives no limit.
- **Delegation is personal.** It belongs to the responsible lecturer's assignment and does not pass to a successor.
- **Closed class.** Of the functions of this feature only the roster import is refused in a closed class (SRS assumption 4). Enrollment statuses, teaching assignments and delegation can still be changed.
- **Who sees the roster.** Only the Admin and the delegated responsible lecturer (UI 4). Other lecturers of the class do not see it in Sprint 1.
- **No single manual enrollment.** The SRS has no use case for enrolling one student by hand; the import of a one-row file covers it.
- **Dependencies**: feature 001 (skeleton, seed) and feature 002 (session and role guards, class checks, the account service that creates student accounts). Feature 004 adds the Materials tab to the class page.

## Decisions of 13 Nov 2026

Answered by the Product Owner and the Scrum Master (`Questions_Human.md`, B4 to B10 and A5):

- Draft classes are not listed in "My classes"; only the Admin sees them (changed from the first draft).
- A roster row whose student code exists with a different e-mail is rejected (changed from the first draft).
- Any enrollment status may be changed to any other status, with a reason.
- A withdrawn student who appears again in a roster is reported, not reactivated.
- No single manual enrollment in the MVP.
- An enrollment becomes completed only by a manual change.
- A course must belong to a department.
- A closed class refuses roster import; reading stays possible.

## Decisions of 14 Nov 2026

Answered by the Tech Lead (`Questions_Human.md`, section E):

- E8: the web client gets unit tests (changed from the draft, which tested the client through browser journeys only). In this feature they cover the course and term forms, "My classes" and the class page frame, the teaching assignment lists, the result panel of the roster import and the status change form that requires a reason. No requirement of this spec changes.
