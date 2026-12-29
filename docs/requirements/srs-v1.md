# Software Requirements Specification, version 1

Online Learning & Assessment System (LMS), Group 9. Course Milestone 2. Version 1 details the Sprint 1 scope: accounts and access (BP7), class setup and enrollment (BP1), learning content (BP2). Later sprints extend this document: version 2 ([srs-v2.md](srs-v2.md)) adds the Sprint 2 scope and lists what changed in this version.

## 1. Introduction

**Purpose.** State what the system must do so the team can design, build and test it, and so the result can be accepted against it.

**Product scope.** A web application for university classes: class setup, materials, question banks, online assessments with automatic grading, results and reviews, notifications and audit. There is no mobile app.

**Definitions.** Course: a subject in the catalog. Term: an academic period. Class: one offering of a course in a term, with its own roster and lecturers. Enrollment: a student's membership of a class. Responsible lecturer: the lecturer of a class who publishes and decides. Material version: one uploaded file or link of a material. Publication: a material version made available to one class.

**References.** Business Description (processes BP1–BP7, relationships ER1–ER13), Business Rules BR1–BR23 ([business-rules.md](business-rules.md)), App Functionalities (F codes), Use Case, Class, Sequence, Activity and State Diagrams, ERD and Database Design, Product Backlog, System-wide Requirements Outline, [System Architecture](../architecture/architecture.md), [User interface sketches](../design/ui-sketch.md).

## 2. Overall description

**Users.** Student, Lecturer, Admin. One person may hold several roles. The responsible lecturer of a class and the lead lecturer of a subject group are designations, not roles.

**Environment.** Current Chrome, Edge or Firefox on a laptop. The whole system runs on one server machine. This document does not fix the technology: the components, the technology of each and the deployment are described in the [System Architecture](../architecture/architecture.md) document.

**Sign-in.** Students and lecturers sign in with their university Microsoft account. The LMS only accepts a Microsoft account whose e-mail belongs to the university's domain and already has an active LMS account, created by an Admin or by a roster import. Admin and test accounts sign in with a local password, which is temporary when the account is created and must be changed at the first sign-in.

**Constraints.** No self-registration, no e-mail sending, no integration with other university systems. This version sets no rule that locks an account after failed sign-ins. A session ends after 24 hours without use or at sign-out.

## 3. Use cases in this version

### 3.1 Use case diagram and list

Use Case Diagram 1 shows the use cases of this version. Each use case name is one verb and one noun phrase. Conditions and steps that the system performs inside a use case (access check, file check) are notes on the diagram and steps of the specifications in 3.3; they are not use cases.

![Use Case 1: administration, classes and learning content](../design/images/use-case-1-quan-tri-lop-hoc-va-hoc-lieu.svg)

Note of 29 Dec 2026: UC-1, UC-2 and UC-20 are no longer drawn on the diagram, because signing in is a precondition of the other use cases. Their codes, specifications and requirements stay as they are.

Actors. User is the general actor that Student, Lecturer and Admin specialize; it carries the use cases open to all three. Responsible Lecturer specializes Lecturer: it is the lecturer who is responsible for one class. The Microsoft identity platform is a secondary actor of UC-1. "Responsible Lecturer when roster management is delegated" means that the use case is open to that actor only after UC-13.

| Code | Use case | Actors | Function | Stories |
|---|---|---|---|---|
| UC-1 | Sign in | User (Student, Lecturer, Admin); Microsoft identity platform | F7.1 | US-7.1, US-7.2 |
| UC-2 | Sign out | User (Student, Lecturer, Admin) | F7.1 | US-7.1 |
| UC-3 | View released materials | Student | F2.4 | US-2.3 |
| UC-4 | View my classes | Student, Lecturer | F1.7 | US-1.2 |
| UC-5 | Create material | Lecturer | F2.1 | US-2.1 |
| UC-6 | Upload material version | Lecturer | F2.1 | US-2.1 |
| UC-7 | Organize content by chapter or week | Lecturer | F2.2 | US-2.2 |
| UC-8 | Publish material | Responsible Lecturer | F2.3 | US-2.2 |
| UC-9 | Switch published version | Responsible Lecturer | F2.3 | US-2.2 |
| UC-10 | Hide published material | Responsible Lecturer | F2.3 | US-2.2 |
| UC-11 | Import class roster | Admin; Responsible Lecturer when roster management is delegated | F1.4 | US-1.4 |
| UC-12 | Change enrollment status | Admin; Responsible Lecturer when roster management is delegated | F1.5 | US-1.5 |
| UC-13 | Delegate roster management | Admin | F1.6 | US-1.5 |
| UC-14 | Assign lecturers | Admin | F1.3 | US-1.3 |
| UC-15 | Create class | Admin | F1.2 | US-1.2 |
| UC-16 | Change class status | Admin | F1.2 | US-1.2 |
| UC-17 | Manage courses | Admin | F1.1 | US-1.1 |
| UC-18 | Manage terms | Admin | F1.1 | US-1.1 |
| UC-19 | Upload course syllabus | Admin | F2.1 | US-2.1 |
| UC-20 | Change local password | Admin (also a test account) | F7.2 | US-7.2 |
| UC-21 | Manage user accounts | Admin | F7.3 | US-7.4 |
| UC-22 | Change user roles | Admin | F7.4 | US-7.4 |
| UC-23 | View audit log | Admin | F7.5 | none in this version |
| UC-24 | Back up data | Admin | F7.6 | none in this version |
| UC-25 | Restore data | Admin | F7.6 | none in this version |

UC-23 to UC-25 are on the diagram because they belong to BP7. They have no user story in this version and are built in a later sprint; their specifications are an outline that the next version of this document completes.

### 3.2 Stories and function codes

Story numbers come from the Product Backlog and function codes (F) from the App Functionalities list. The two numberings are independent, so US-7.2 is not F7.2. The stories are not renumbered; this table states the mapping.

| Story | Function codes | Use cases |
|---|---|---|
| US-7.1 Sign in with Microsoft | F7.1 | UC-1, UC-2 |
| US-7.2 Local password login | F7.1 (local sign-in), F7.2 | UC-1 (flows 3a to 3c), UC-20 |
| US-7.3 Access control | no function code of its own; BR1, BR12 | Not a use case: it is the check behind the preconditions and the "not allowed" exceptions of every use case |
| US-7.4 Manage accounts and roles | F7.3, F7.4 | UC-21, UC-22 |
| US-1.1 Courses and terms | F1.1 | UC-17, UC-18 |
| US-1.2 Classes | F1.2, F1.7 | UC-15, UC-16, UC-4 |
| US-1.3 Teaching assignments | F1.3 | UC-14 |
| US-1.4 Import roster | F1.4 | UC-11 |
| US-1.5 Enrollment status | F1.5, F1.6 | UC-12, UC-13 |
| US-2.1 Materials and versions | F2.1 | UC-5, UC-6, UC-19 |
| US-2.2 Publish to a class | F2.2, F2.3 | UC-7, UC-8, UC-9, UC-10 |
| US-2.3 Student access | F2.4 | UC-3 |

### 3.3 Use case specifications

One table per use case: goal, actors, trigger, preconditions, postconditions, the basic flow as numbered steps of the actor and the system, the alternative flows and the exceptions. An alternative flow still reaches the goal; an exception ends the use case without reaching it. The label of an alternative flow or exception starts with the number of the basic-flow step at which it leaves the basic flow. "Not allowed" means that the request is refused without showing whether the resource exists (US-7.3). The acceptance criteria of each use case are the bullets of its stories in section 4.

| UC-1 | Sign in (F7.1) |
|---|---|
| Goal | Start a session for a person who has an LMS account and open the pages of their role. |
| Actors | User (Student, Lecturer, Admin); Microsoft identity platform |
| Trigger | A person without a session opens the LMS. |
| Preconditions | The person has an LMS account, created by an Admin or by a roster import. A student or lecturer has a Microsoft account of the university's domain. An Admin or test account has a local password. |
| Postconditions | Success: a session exists and the home page of the user's role is open. Failure: no session exists. |
| Basic flow | 1. User: opens the sign-in page.<br>2. System: shows "Sign in with Microsoft" and the form for e-mail and local password.<br>3. User (student or lecturer): chooses "Sign in with Microsoft".<br>4. System: sends the user to the Microsoft identity platform.<br>5. User: authenticates on Microsoft's page.<br>6. Microsoft identity platform: returns the user's e-mail to the system.<br>7. System: checks that the e-mail belongs to the university's domain and matches an active LMS account (case-insensitive).<br>8. System: starts a session and opens the home page of the user's role. |
| Alternative flows | 3a. Admin or test account: the user enters e-mail and local password; the system checks them and continues at step 8.<br>3b. In 3a the password is temporary: the system opens the change-password page (UC-20) and opens no other page until a new password is set; then step 8.<br>8a. The user holds several roles: the system opens one role view and offers a menu to pick another. |
| Exceptions | 3c. In 3a the password is wrong or the account is suspended: the system refuses with the same message in both cases; no session.<br>5a. Microsoft does not confirm the identity, or the user cancels: the system shows the sign-in page again; no session.<br>7a. The e-mail is outside the university's domain, no LMS account has it, or the account is suspended: the system refuses with one neutral message; no session. |

| UC-2 | Sign out (F7.1) |
|---|---|
| Goal | End the user's LMS session. |
| Actors | User (Student, Lecturer, Admin) |
| Trigger | The user chooses "Sign out". |
| Preconditions | The actor is signed in. |
| Postconditions | The LMS session is ended; every page asks for sign-in again. |
| Basic flow | 1. User: chooses "Sign out".<br>2. System: ends the LMS session.<br>3. System: shows the sign-in page. |
| Alternative flows | None. |
| Exceptions | 2a. The session was already ended (for example the account was suspended): the system shows the sign-in page. |

| UC-3 | View released materials (F2.4) |
|---|---|
| Goal | Let a student read the materials that are released to one of their classes. |
| Actors | Student |
| Trigger | The student opens the materials page of a class, or follows a link to a material. |
| Preconditions | The actor is signed in as a student with an active enrollment in the class. |
| Postconditions | The material is shown or downloaded. No data of the class changes. |
| Basic flow | 1. Student: opens the materials page of a class.<br>2. System: checks the enrollment and lists the published materials whose release time has passed and whose end time has not, grouped by chapter or week.<br>3. Student: chooses a material.<br>4. System: checks again that the publication is published, released and not expired.<br>5. System: opens a PDF file or an image in the browser. |
| Alternative flows | 3a. The student follows a direct link to a material: the flow continues at step 4.<br>5a. Another file type: the system downloads the file.<br>5b. The version is an external link: the system opens the link in a new tab.<br>5c. Download is not allowed for the publication: the system offers only the view in the browser. |
| Exceptions | 2a. The student has no active enrollment in the class: the system answers "not allowed" and changes nothing, without showing whether the class exists.<br>4a. The material is hidden, not yet released, expired or of another class: the system answers "not allowed" and changes nothing. |

| UC-4 | View my classes (F1.7) |
|---|---|
| Goal | Show a student or lecturer the classes they belong to. |
| Actors | Student, Lecturer |
| Trigger | The user signs in, or chooses "My classes". |
| Preconditions | The actor is signed in with the Student or Lecturer role. |
| Postconditions | The list of the user's own classes is shown. |
| Basic flow | 1. User: opens "My classes".<br>2. System: finds the classes of the user: for a student the classes with an active enrollment, for a lecturer the classes with a current teaching assignment.<br>3. System: lists each class with its course, term and status.<br>4. User: chooses a class; the system opens its page. |
| Alternative flows | 2a. The user has no class: the system shows an empty list with a short message.<br>3a. A class is closed: it is listed as closed and opens read-only. |
| Exceptions | 4a. The user opens a class that is not in their list (by URL): the system answers "not allowed" and changes nothing. |

| UC-5 | Create material (F2.1) |
|---|---|
| Goal | Add a new learning material, with its first version, to a course. |
| Actors | Lecturer |
| Trigger | The lecturer chooses "New material" in the materials of a course. |
| Preconditions | The actor is signed in as a lecturer assigned to a class of the course. |
| Postconditions | The material and its version 1 exist. Students do not see it until it is published to a class (UC-8). |
| Basic flow | 1. Lecturer: chooses "New material".<br>2. System: shows the form.<br>3. Lecturer: enters title, category and description and adds the first version as a file.<br>4. System: checks the fields, the file type (PDF, Word, PowerPoint, Excel, common image formats, zip) and the size (at most 50 MB).<br>5. System: saves the material with version 1 and shows it in the course's materials. |
| Alternative flows | 3a. The lecturer enters an external link instead of a file: the system checks that it is a web link and continues at step 5. |
| Exceptions | 1a. The lecturer is not assigned to a class of the course: the system answers "not allowed" and changes nothing.<br>4a. A required field is missing: the system marks the field and saves nothing.<br>4b. The file type is not allowed or the file is larger than 50 MB: the system refuses it before the upload completes. |

| UC-6 | Upload material version (F2.1) |
|---|---|
| Goal | Add a new version of an existing material and keep the earlier versions. |
| Actors | Lecturer |
| Trigger | The lecturer chooses "New version" on a material. |
| Preconditions | The actor is signed in as a lecturer assigned to a class of the material's course. The material exists. |
| Postconditions | A new version with the next version number exists. Earlier versions are unchanged. A class keeps showing the version that was published to it until the responsible lecturer switches it (UC-9). |
| Basic flow | 1. Lecturer: opens a material and chooses "New version".<br>2. Lecturer: selects a file and enters a change note.<br>3. System: checks the file type and the size (same rules as UC-5, step 4).<br>4. System: stores the file as a new version with the change note.<br>5. System: shows the list of versions. |
| Alternative flows | 2a. The lecturer enters an external link instead of a file: the system checks that it is a web link and continues at step 4. |
| Exceptions | 3a. The file type is not allowed or the file is larger than 50 MB: the system refuses it before the upload completes; no version is created. |

| UC-7 | Organize content by chapter or week (F2.2) |
|---|---|
| Goal | Arrange the materials of a class by chapter or week so that students find them in order. |
| Actors | Lecturer |
| Trigger | The lecturer opens the content page of a class to arrange it. |
| Preconditions | The actor is signed in as a lecturer with a current teaching assignment in the class. The class is not closed. |
| Postconditions | The placement (chapter or week, order) is saved. A material that was not yet published stays invisible to students. |
| Basic flow | 1. Lecturer: opens the content page of the class.<br>2. System: shows the chapters or weeks with the materials placed in them.<br>3. Lecturer: places a material of the course in a chapter or week and sets its order.<br>4. System: saves the placement as a draft entry of the class.<br>5. System: shows the updated structure. |
| Alternative flows | 3a. The material is already placed: the lecturer changes its chapter, week or order; the system saves the change. |
| Exceptions | 3b. The material belongs to another course: the system refuses the placement.<br>1a. The class is closed: the content page opens read-only. |

| UC-8 | Publish material (F2.3) |
|---|---|
| Goal | Make one version of a material available to the students of a class. |
| Actors | Responsible Lecturer |
| Trigger | The responsible lecturer chooses "Publish" on a material of the class. |
| Preconditions | The actor is signed in as the responsible lecturer of the class. The class is not closed. The material belongs to the class's course. |
| Postconditions | The class has one publication of the material in the state published, and the published version is recorded in its history. Students with an active enrollment see it inside its release window. |
| Basic flow | 1. Responsible Lecturer: chooses a material and "Publish".<br>2. System: shows the versions of the material and the publication form.<br>3. Responsible Lecturer: chooses one version and the chapter or week with an order; optionally sets a release time, an end time and whether download is allowed.<br>4. System: checks that the material is of the class's course, that the class is not closed and that the end time is after the release time.<br>5. System: sets the publication to published and records the version in its history.<br>6. System: shows the material as published. |
| Alternative flows | 1a. The publication is hidden: the responsible lecturer chooses "Show again"; the system sets it to published and continues at step 6.<br>3a. No release time is set: the material is visible at once. |
| Exceptions | 1b. The actor is a supporting lecturer or an Admin: the system answers "not allowed" and changes nothing.<br>4a. The material belongs to another course, or the class is closed: the system refuses the publication.<br>4b. The end time is not after the release time: the system keeps the form open and saves nothing. |

| UC-9 | Switch published version (F2.3) |
|---|---|
| Goal | Replace the version that a class sees by another version of the same material. |
| Actors | Responsible Lecturer |
| Trigger | The responsible lecturer chooses "Change version" on a published material. |
| Preconditions | The actor is signed in as the responsible lecturer of the class. The material is published to the class. The class is not closed. |
| Postconditions | The publication points to the chosen version and its history has one more row. Earlier rows are kept. |
| Basic flow | 1. Responsible Lecturer: opens a published material and chooses "Change version".<br>2. System: lists the versions of the material and marks the published one.<br>3. Responsible Lecturer: chooses another version.<br>4. System: points the publication to that version and adds a row to its history.<br>5. System: shows the new version as published; students now open this version. |
| Alternative flows | 3a. The responsible lecturer adds a note about the change: the system stores the note in the history row. |
| Exceptions | 1a. The actor is not the responsible lecturer of the class: the system answers "not allowed" and changes nothing.<br>1b. The class is closed: the system refuses the change. |

| UC-10 | Hide published material (F2.3) |
|---|---|
| Goal | Withdraw a published material from the students of a class without deleting it. |
| Actors | Responsible Lecturer |
| Trigger | The responsible lecturer chooses "Hide" on a published material. |
| Preconditions | The actor is signed in as the responsible lecturer of the class. The material is published to the class. The class is not closed. |
| Postconditions | The publication is hidden. Students no longer see or open the material, also with a direct link. It can be shown again (UC-8, 1a). |
| Basic flow | 1. Responsible Lecturer: chooses "Hide" on a published material.<br>2. System: sets the publication to hidden.<br>3. System: shows the material as hidden in the content page. |
| Alternative flows | None. |
| Exceptions | 1a. The actor is not the responsible lecturer of the class: the system answers "not allowed" and changes nothing.<br>1b. The class is closed: the system refuses the change. |

| UC-11 | Import class roster (F1.4) |
|---|---|
| Goal | Enroll the students of an approved roster in a class from one Excel file. |
| Actors | Admin; Responsible Lecturer when roster management is delegated |
| Trigger | The actor has the roster of the class as an .xlsx file. |
| Preconditions | The actor is signed in as an Admin, or as the responsible lecturer of the class with roster delegation. The class is not closed. The file has a header row and the columns student code, full name, e-mail. |
| Postconditions | Every valid row has an active enrollment in the class; an account with the Student role exists for every valid row. Rejected and skipped rows changed nothing. |
| Basic flow | 1. Actor: opens the roster page of the class and uploads the file.<br>2. System: reads the file and checks the header row.<br>3. System: checks each row: student code and e-mail are present and well formed, the e-mail does not belong to a different student code, and the user does not currently teach the class.<br>4. System: creates an account with the Student role and the given e-mail for each valid row whose student code has no account.<br>5. System: creates an active enrollment, with its history row, for each valid row.<br>6. System: shows how many rows were enrolled, created, skipped and rejected, with the row numbers and reasons. |
| Alternative flows | 3a. A row is not valid: the system rejects that row with the reason and goes on with the other rows.<br>5a. The student of a row is already enrolled in the class: the system skips the row and reports it. |
| Exceptions | 1a. The actor is a responsible lecturer without delegation, or any other user: the system answers "not allowed" and changes nothing.<br>2a. The file cannot be read or a column is missing: the system reports it and imports nothing. |

| UC-12 | Change enrollment status (F1.5) |
|---|---|
| Goal | Record that a student's membership of a class is suspended, withdrawn, active again or completed. |
| Actors | Admin; Responsible Lecturer when roster management is delegated |
| Trigger | The status of a student in a class has to change. |
| Preconditions | The actor is signed in as an Admin, or as the responsible lecturer of the class with roster delegation. The enrollment exists. |
| Postconditions | The enrollment has the new status and one more history row with who, when and the reason. A suspended or withdrawn student loses access to the restricted content of the class at once and keeps access to their own published results. |
| Basic flow | 1. Actor: opens the roster of the class and chooses a student.<br>2. System: shows the enrollment with its status and history.<br>3. Actor: chooses the new status (suspended, withdrawn, active or completed) and enters a reason.<br>4. System: saves the status and adds a history row with the actor, the time and the reason.<br>5. System: shows the updated roster. |
| Alternative flows | None. |
| Exceptions | 1a. The actor is a responsible lecturer without delegation, or any other user: the system answers "not allowed" and changes nothing.<br>3a. No reason is entered: the system refuses the change.<br>4a. The new status is active and the user currently teaches the class: the system refuses the change. |

| UC-13 | Delegate roster management (F1.6) |
|---|---|
| Goal | Let the responsible lecturer of a class handle its roster, or take that right back. |
| Actors | Admin |
| Trigger | An Admin decides who handles the roster of a class. |
| Preconditions | The actor is signed in as an Admin. The class has a current responsible lecturer. |
| Postconditions | The delegation is recorded. With delegation the responsible lecturer may run UC-11 and UC-12 for this class. |
| Basic flow | 1. Admin: opens the teaching assignments of the class.<br>2. System: shows the responsible lecturer and whether roster management is delegated.<br>3. Admin: grants roster delegation.<br>4. System: records the delegation with the actor and the time. |
| Alternative flows | 3a. Delegation is on: the Admin removes it; the system records the change and the responsible lecturer loses the right from the next request. |
| Exceptions | 2a. The class has no responsible lecturer: there is nobody to delegate to; nothing changes. |

| UC-14 | Assign lecturers (F1.3) |
|---|---|
| Goal | Record which lecturers teach a class and which one is responsible. |
| Actors | Admin |
| Trigger | An Admin sets up or changes the teaching staff of a class. |
| Preconditions | The actor is signed in as an Admin. The class exists; the person has the Lecturer role. |
| Postconditions | The assignment is current and appears in the history with its dates. The class has at most one current responsible lecturer. |
| Basic flow | 1. Admin: opens the teaching assignments of a class.<br>2. System: lists the current and past assignments.<br>3. Admin: chooses a lecturer and the role, responsible or supporting.<br>4. System: checks that the person is not actively enrolled in the class and that the class gets at most one responsible lecturer.<br>5. System: saves the assignment with its start date. |
| Alternative flows | 3a. The Admin replaces the responsible lecturer: the system ends the old assignment and starts the new one in one step; both stay in the history with their dates. |
| Exceptions | 4a. The person is actively enrolled in the class: the system refuses the assignment.<br>4b. The class already has a responsible lecturer and the Admin adds a second one: the system refuses. |

| UC-15 | Create class (F1.2) |
|---|---|
| Goal | Open one offering of a course in a term. |
| Actors | Admin |
| Trigger | A class has to be set up for a term. |
| Preconditions | The actor is signed in as an Admin. The course and the term exist. |
| Postconditions | The class exists as a draft with a class code that is unique in the term. |
| Basic flow | 1. Admin: chooses "New class".<br>2. System: shows the form with the courses and terms.<br>3. Admin: chooses the course and the term and enters the class code.<br>4. System: checks that the class code is not used in the term.<br>5. System: saves the class as a draft. |
| Alternative flows | None. |
| Exceptions | 4a. The class code is already used in the term: the system refuses and keeps the form open. |

| UC-16 | Change class status (F1.2) |
|---|---|
| Goal | Activate a draft class, or close an active class at the end of the term. |
| Actors | Admin |
| Trigger | A draft class is ready to start, or the term of an active class has ended. |
| Preconditions | The actor is signed in as an Admin. The class exists. |
| Postconditions | The class is active, or closed. A closed class is read-only: students still open published materials and their own results, nobody starts a new attempt and nothing new is published. |
| Basic flow | 1. Admin: opens a draft class and chooses "Activate".<br>2. System: checks that the class has exactly one responsible lecturer.<br>3. System: sets the class to active.<br>4. System: shows the class as active. |
| Alternative flows | 1a. The class is active and the Admin chooses "Close": the system sets the class to closed and shows it as closed. |
| Exceptions | 2a. The class has no responsible lecturer: the system refuses the activation and gives the reason. |

| UC-17 | Manage courses (F1.1) |
|---|---|
| Goal | Keep the catalog of courses. |
| Actors | Admin |
| Trigger | A course has to be added, corrected or retired. |
| Preconditions | The actor is signed in as an Admin. |
| Postconditions | The catalog holds the course with a unique code, or the course is archived. |
| Basic flow | 1. Admin: opens the course catalog.<br>2. System: lists the courses.<br>3. Admin: creates a course with code, title and credits.<br>4. System: checks that the code is not used.<br>5. System: saves the course. |
| Alternative flows | 3a. The Admin edits the title or credits of a course: the system saves the change.<br>3b. The Admin archives a course: the system marks it archived and keeps its classes. |
| Exceptions | 4a. The code is already used: the system refuses.<br>3c. The Admin deletes a course that has classes: the system refuses. |

| UC-18 | Manage terms (F1.1) |
|---|---|
| Goal | Keep the list of academic terms. |
| Actors | Admin |
| Trigger | A term has to be added or corrected. |
| Preconditions | The actor is signed in as an Admin. |
| Postconditions | The list holds the term with a unique code and an end date after its start date. |
| Basic flow | 1. Admin: opens the list of terms.<br>2. System: lists the terms.<br>3. Admin: creates a term with code, name, start date and end date.<br>4. System: checks that the code is not used and that the term ends after it starts.<br>5. System: saves the term. |
| Alternative flows | 3a. The Admin edits a term: the system runs the same checks and saves the change. |
| Exceptions | 4a. The code is already used, or the end date is not after the start date: the system refuses.<br>3b. The Admin deletes a term that has classes: the system refuses. |

| UC-19 | Upload course syllabus (F2.1) |
|---|---|
| Goal | Let an Admin provide the syllabus of a course. |
| Actors | Admin |
| Trigger | The syllabus of a course is available as a file or a link. |
| Preconditions | The actor is signed in as an Admin. The course exists. |
| Postconditions | The course has a material of category syllabus with the uploaded version. Publishing it to a class stays with the responsible lecturer (UC-8). |
| Basic flow | 1. Admin: opens a course and chooses "Upload syllabus".<br>2. Admin: enters a title and adds a file or an external link.<br>3. System: checks the file type and the size (same rules as UC-5, step 4).<br>4. System: saves a material of category syllabus with its first version. |
| Alternative flows | 2a. The course already has a syllabus: the Admin uploads a new version with a change note; earlier versions are kept. |
| Exceptions | 3a. The file type is not allowed or the file is larger than 50 MB: the system refuses it before the upload completes. |

| UC-20 | Change local password (F7.2) |
|---|---|
| Goal | Replace the local password of an account that signs in without Microsoft. |
| Actors | Admin (also a test account) |
| Trigger | The user chooses "Change password", or signs in with a temporary password. |
| Preconditions | The actor is signed in with a local password. |
| Postconditions | The account has the new password and is no longer marked temporary. Students and lecturers have no local password. |
| Basic flow | 1. User: opens the change-password page.<br>2. User: enters the current password and the new password.<br>3. System: checks the current password and that the new one has at least 10 characters and differs from the temporary one.<br>4. System: stores the new password.<br>5. System: confirms the change. |
| Alternative flows | 1a. The password is temporary: the system opens this page by itself after sign-in and opens no other page until step 5. |
| Exceptions | 3a. The current password is wrong: the system refuses; the password is not changed.<br>3b. The new password is shorter than 10 characters or equals the temporary one: the system refuses; the password is not changed. |

| UC-21 | Manage user accounts (F7.3) |
|---|---|
| Goal | Create the accounts of the LMS and control whether they may sign in. |
| Actors | Admin |
| Trigger | A person needs an account, or an account has to be suspended, reactivated or given a new temporary password. |
| Preconditions | The actor is signed in as an Admin. |
| Postconditions | The account exists with unique e-mail and codes, or its state changed. A suspended account cannot sign in by either method and its open sessions are ended. |
| Basic flow | 1. Admin: opens the accounts page and chooses "New account".<br>2. System: shows the form.<br>3. Admin: enters e-mail, full name and one or more roles, with a student code for the Student role and a staff code for the Lecturer role.<br>4. System: checks that e-mail, student code and staff code are not used.<br>5. System: creates the account; an Admin or test account gets a temporary local password that must be changed at first sign-in. |
| Alternative flows | 1a. The Admin suspends an account: the system blocks sign-in and ends the open sessions of the account.<br>1b. The Admin reactivates a suspended account: the account may sign in again.<br>1c. The Admin gives an account a new temporary local password: the next sign-in leads to UC-20. The Admin cannot see any password. |
| Exceptions | 4a. The e-mail, student code or staff code is already used: the system refuses.<br>3a. A Student role without student code, or a Lecturer role without staff code: the system refuses. |

| UC-22 | Change user roles (F7.4) |
|---|---|
| Goal | Grant a role to an account or revoke it. |
| Actors | Admin |
| Trigger | The roles of a person change. |
| Preconditions | The actor is signed in as an Admin. The account exists. |
| Postconditions | The account has the new set of roles from the user's next request; the change is recorded with who and when. |
| Basic flow | 1. Admin: opens an account.<br>2. System: shows its roles.<br>3. Admin: grants a role, with a student code for Student or a staff code for Lecturer.<br>4. System: records the grant with the actor and the time.<br>5. System: applies the role from the user's next request. |
| Alternative flows | 3a. The Admin revokes a role: the system records it; the user loses the pages of that role from the next request. |
| Exceptions | 3b. A Student role without student code, or a Lecturer role without staff code: the system refuses. |

| UC-23 | View audit log (F7.5) |
|---|---|
| Goal | Let an Admin see who changed what and when. |
| Actors | Admin |
| Trigger | An Admin has to check a change. |
| Preconditions | The actor is signed in as an Admin. |
| Postconditions | Nothing changes. The log cannot be edited or deleted. |
| Basic flow | 1. Admin: opens the audit log.<br>2. System: lists the entries, newest first, with actor, time, action and old and new values.<br>3. Admin: filters by date, actor or kind of change.<br>4. System: shows the matching entries. |
| Alternative flows | 3a. No entry matches: the system shows an empty list. |
| Exceptions | 1a. The actor is not an Admin: the system answers "not allowed" and changes nothing. |

| UC-24 | Back up data (F7.6) |
|---|---|
| Goal | Keep a copy of the data from which the system can be restored. |
| Actors | Admin |
| Trigger | An Admin starts a backup. |
| Preconditions | The actor is signed in as an Admin. |
| Postconditions | A new backup of the data and the uploaded files exists, with its time. |
| Basic flow | 1. Admin: opens the backup page and starts a backup.<br>2. System: creates the backup.<br>3. System: shows the backup in the list with its time and size. |
| Alternative flows | None. |
| Exceptions | 2a. The backup fails: the system reports the error; earlier backups are unchanged. |

| UC-25 | Restore data (F7.6) |
|---|---|
| Goal | Bring the system back to the state of a backup. |
| Actors | Admin |
| Trigger | Data was lost or damaged. |
| Preconditions | The actor is signed in as an Admin. A backup exists. |
| Postconditions | The data and files are those of the chosen backup. |
| Basic flow | 1. Admin: chooses a backup and confirms the restore.<br>2. System: restores the data and files of the backup.<br>3. System: reports that the restore is complete. |
| Alternative flows | None. |
| Exceptions | 1a. The Admin does not confirm: nothing changes.<br>2a. The backup cannot be read: the system stops and keeps the current data. |

## 4. Functional requirements

### 4.1 Accounts and access (BP7)

**US-7.1 Sign in with Microsoft.** BR1.
- A student or lecturer chooses "Sign in with Microsoft", authenticates with Microsoft, and returns to the LMS.
- Only Microsoft accounts of the university's domain are accepted; the domain is a configuration value.
- If the email returned by Microsoft matches an active LMS account (case-insensitive), a session starts and the home page of the user's role opens. A user with several roles picks the role view from a menu.
- If no LMS account has that email, or the account is suspended, sign-in is refused with one neutral message and no session is created.
- Sign-out ends the LMS session.

**US-7.2 Local password login.** For Admin and test accounts only.
- Login needs email and password. A wrong password and a suspended account give the same message.
- An account with a temporary password must set a new password before any other page opens. The new password has at least 10 characters and differs from the temporary one.
- A user with a local password can change it after entering the current one.

**US-7.3 Access control.** BR1, BR12.
- Every page and API call is checked on the server for role, class membership and, where relevant, publication state. Hiding a button is not enough.
- A student reaches only classes with an active enrollment (and, read-only, classes that are closed). A lecturer reaches only classes with a current teaching assignment. Admin reaches administration pages but not answer keys, student responses or grading.
- A refused request returns "not allowed" without revealing whether the resource exists.

**US-7.4 Manage accounts and roles.**
- Admin creates an account with email, full name and one or more roles. A Student role needs a student code, a Lecturer role a staff code. Email, student code and staff code are unique.
- Admin can suspend and reactivate an account. A suspended account cannot sign in by either method and its open sessions end.
- Admin can give an account a new temporary local password. Admin cannot see any password.
- Granting or revoking a role takes effect on the user's next request and is recorded with who and when.

### 4.2 Class setup and enrollment (BP1)

**US-1.1 Courses and terms.** ER2.
- Admin creates and edits courses (code, title, credits) and terms (code, name, start date, end date). Codes are unique; a term ends after it starts.
- A course or term that has classes cannot be deleted; a course can be archived.

**US-1.2 Classes.** ER2, BR16.
- Admin creates a class for one course and one term with a class code that is unique in the term. A new class is a draft.
- Admin activates a class. Activation is refused unless the class has exactly one responsible lecturer.
- Admin closes a class at the end of the term. In a closed class, students still open published materials and their own results, nobody starts a new attempt, and nothing new is published.
- Students and lecturers see a list of their own classes with course, term and status. Draft classes are not listed; only an Admin sees them.

**US-1.3 Teaching assignments.** ER3, BR16.
- Admin assigns lecturers to a class as responsible or supporting. A class has at most one current responsible lecturer.
- Replacing the responsible lecturer ends the old assignment and starts the new one in one step; both stay in the history with their dates.
- A user who is actively enrolled in a class cannot be assigned to teach it.

**US-1.4 Import roster.** BR2, F1.4.
- Admin, or the responsible lecturer when roster management has been delegated, uploads an .xlsx file with a header row and the columns student code, full name, email.
- For each row: if no account has that student code, the system creates one with the Student role and the given email; then it creates an active enrollment in the class.
- A row is rejected, with the reason shown, when the code or email is missing or badly formed, the email belongs to a different student code, the student code already has an account with a different email, or the user currently teaches the class. A student already enrolled is skipped and reported.
- Valid rows are imported even if other rows fail. The result shows how many were enrolled, created, skipped and rejected, with the row numbers.

**US-1.5 Enrollment status.** ER3, BR2.
- Admin, or the delegated responsible lecturer, changes an enrollment to suspended, withdrawn, active or completed, with a reason.
- Every change is added to the enrollment's history with who and when.
- A suspended or withdrawn student loses access to the class's restricted content at once, and keeps access to their own published results.
- Admin grants or removes roster delegation for the responsible lecturer of a class.

### 4.3 Learning content (BP2)

**US-2.1 Materials and versions.** ER4, F2.1.
- A lecturer assigned to a class of the course creates a material (title, category, description) and uploads its first version. Admin may upload a material of category syllabus.
- A version is a file or an external link. Allowed files: PDF, Word, PowerPoint, Excel, common image formats and zip, up to 50 MB. Other types and larger files are refused before upload completes.
- Uploading again creates a new version with a change note. Earlier versions are kept and cannot be edited.

**US-2.2 Publish to a class.** ER4, BR3, BR16.
- The responsible lecturer publishes one version of a material to the class, in a chapter or week with an order, optionally with a release time, an end time and whether download is allowed.
- A material is published at most once per class. The responsible lecturer can switch the publication to another version, hide it, or show it again. Every switch of version is kept in a history.
- Only materials of the class's course can be published. Supporting lecturers and Admin cannot publish.

**US-2.3 Student access.** BR2, BR3.
- A student with an active enrollment sees the class's published materials whose release time has passed and end time has not, grouped by chapter or week.
- PDF files and images open in the browser; other files download. When download is not allowed, only the in-browser view is offered. Download can be switched off only for PDF files and images; other files are always downloadable.
- A request for a material that is hidden, not yet released, expired, or of another class is refused, including when the student uses a direct link.

## 5. Behaviour models

Two activity diagrams show the flow of the use cases with the most steps, and three state machine diagrams show the life of the objects whose state decides what users may do. State names are the status values of the database design.

**Activity 1, import a class roster (UC-11).** Swimlanes Admin and System. Each row of the file is validated on its own: a missing account is created, an enrolled student is skipped, an invalid row is rejected with its reason, and the import ends with a summary.

![Activity 1: import a class roster](../design/images/activity-1-nhap-danh-sach-lop.svg)

**Activity 2, publish and open a material (UC-5, UC-6, UC-8, UC-3).** A lecturer uploads a version, the responsible lecturer publishes it to the class, and a student opens it. The system checks the file, the conditions of publishing and, on every request, the student's access.

![Activity 2: publish and open a material](../design/images/activity-2-cong-bo-va-xem-hoc-lieu.svg)

**State 1, Class (UC-15, UC-16).** A class is created as a draft, becomes active only with exactly one responsible lecturer, and is closed at the end of the term. A closed class is read-only.

![State 1: class](../design/images/state-1-lop-hoc.svg)

**State 2, Enrollment (UC-11, UC-12).** An enrollment starts active and is changed to suspended, withdrawn, active or completed by an Admin or the delegated responsible lecturer, each time with a reason and a history row.

![State 2: enrollment](../design/images/state-2-ghi-danh.svg)

**State 3, Material publication (UC-7 to UC-10).** A publication is a draft until the responsible lecturer publishes it; it can be hidden and shown again, and the published version can be switched. The release window applies while it is published.

![State 3: material publication](../design/images/state-3-cong-bo-hoc-lieu.svg)

## 6. User interface

Interface requirements are given as sketches, not as text. The sketches are in [User interface sketches](../design/ui-sketch.md). The screens of Sprint 1 are:

| Screen | Role | Use cases |
|---|---|---|
| Sign-in | all | UC-1, UC-20 |
| My classes | Student, Lecturer | UC-4 |
| Class materials | Student | UC-3 |
| Roster and Excel import | Admin | UC-11, UC-12 |
| Publish material | Lecturer | UC-5 to UC-10 |
| Account management | Admin | UC-21, UC-22 |

The interface language is English. The screens must work in the browsers named in section 2 (NFR8).

## 7. Non-functional requirements

NFR1–NFR12 of the System-wide Requirements Outline apply. For this version the relevant ones are NFR5 (security), NFR6 (privacy), NFR7 (auditability), NFR8 (usability) and NFR9 (deployment).

## 8. Data

The entities of this version are User, Role, Student, Lecturer, Department, AcademicTerm, Course, Class, Enrollment and its status history, TeachingAssignment, Material, MaterialVersion, MaterialPublication and its version history. See ERD 1 and ERD 2 and Database Design schemas 1 and 2.

## 9. Decisions and remaining assumptions

Decided by the Product Owner and the Scrum Master on 13 Nov 2026:

1. A student who was withdrawn from a class and appears again in a roster file is reported, not reactivated automatically.
2. Any lecturer of a class may place a material in a chapter or week as a draft entry (UC-7); only the responsible lecturer publishes it (UC-8).
3. A closed class is read-only for everything new: roster import, placement of content, publication, switch of a published version and hiding are refused. Reading stays possible.
4. An enrollment becomes completed only when an Admin or a delegated responsible lecturer sets it by hand (UC-12). Any status may be changed to any other status, with a reason.
5. Draft classes are not listed in "My classes"; only an Admin sees them.
6. A roster row whose student code already has an account with a different email is rejected.
7. An Admin does not open the materials of a class. Lecturers of the class see hidden and not-yet-released publications.
8. Download can be switched off only for PDF files and images.
9. The Admin types the temporary password of an account. An Admin cannot suspend the own account or revoke the own Admin role.
10. A lecturer and a course must each belong to a department.
11. A session ends after 24 hours without use.

Still an assumption:

1. The file size limit of 50 MB and the list of allowed types are configuration values.
