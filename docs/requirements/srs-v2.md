# Software Requirements Specification, version 2

Online Learning & Assessment System (LMS), Group 9. Version 2 adds the Sprint 2 scope: assessment preparation (BP3: question banks, questions, assessments, exam windows, approval, publication), assessment participation (BP4: view assessments, start or resume an attempt, answer with saving, submit, automatic submission) and automatic grading (BP5, F5.1). It does not repeat version 1: [version 1](srs-v1.md) stays valid for the Sprint 1 scope, with the changes listed in section 9. Sprint 3 extends this document.

**Status.** Accepted by the Product Owner on 24 Nov 2026 as the requirements of Sprint 2. From that day a change to this document follows the change control of `CONTRIBUTING.md`. The baseline tag `srs-v2` is set on `main` by the Tech Lead once this version is merged there.

## 1. Introduction

**Purpose.** The same as in version 1: state what the system must do so the team can design, build and test it, and so the result can be accepted against it.

**Product scope of this version.** A lecturer prepares questions in a question bank and builds an assessment from approved questions. The responsible lecturer publishes it; a midterm or final exam is approved by the lead lecturer first. Students take the assessment without losing answers. The system submits overdue attempts and grades every finalized attempt. Exceptions for single students (F4.5) and everything about results after grading (F5.2 to F5.9) are not in this version.

**Definitions, question bank.** Question bank: a collection of questions of one course. Bank permission: the right of one lecturer on one bank; the levels are use (read approved versions and select them into assessments), author (also read all versions and write questions) and manage (also approve versions and grant permissions); each level includes the lower ones. Question: one question of a bank, with one or more versions. Question version: numbered content of a question (prompt, optional feedback, answer key); its state is draft, approved or retired. Question type: single choice (several options, exactly one correct), multiple answers (several options, one or more correct), true/false, or fill in the blank (a list of accepted answers with a rule for upper and lower case and a rule for extra spaces).

**Definitions, assessment.** Assessment: a timed activity of one class, built from approved question versions; its state is draft, pending approval, approved, published or cancelled. Kind: practice or assessed. Purpose: weekly quiz, midterm, final or other. Exam: an assessment of purpose midterm or final. Item: one question of an assessment, with the selected version, its position and its marks. Exam window: the official start and end, recorded by an Admin, inside which an exam must open and close. Approval request: one submission of an exam to the lead lecturer, with its decision. Lead lecturer: the lecturer who leads the subject group that owns a course and decides its approval requests. Lecturer of the class: a lecturer with a current teaching assignment in the class, responsible or supporting.

**Definitions, attempt and result.** Attempt: one sitting of one student on one assessment; its state is in progress, submitted, submitted automatically or cancelled. Finalized: submitted or submitted automatically. Response: the current answer of an attempt to one question. Deadline: the moment an attempt ends, fixed at its start as the earlier of start time plus duration and the closing time of the assessment. Score rule: which score counts when a student has several attempts (highest or latest). Result: one grading of an attempt, with a mark per question and a total; this version creates only the automatic result.

**References.** [SRS version 1](srs-v1.md), Business Rules BR1–BR23 ([business-rules.md](business-rules.md)), [Product Backlog](product-backlog.md) (US-3.1 to US-5.1), [System-wide Requirements Outline](requirements-outline.md) (BP3 to BP5, F3.1 to F5.1, NFR1–NFR12), the feature specifications [question bank](../../specs/005-question-bank/spec.md), [assessment setup](../../specs/006-assessment-setup/spec.md), [exam taking](../../specs/007-exam-taking/spec.md) and [automatic grading](../../specs/008-auto-grading/spec.md), [Use Case Diagram 2](../design/use-case.md), [Sequence Diagrams 4 and 5](../design/sequence-diagram.md), Class Diagrams 2 and 3, ERD and Database Design, [System Architecture](../architecture/architecture.md). The acceptance criteria and the trace from each rule to its tests are kept in the feature specifications, not here.

## 2. Overall description

**Users.** Student, Lecturer and Admin, as in version 1. Two designations decide rights in this version. The responsible lecturer of a class publishes and cancels its assessments; supporting lecturers prepare them. The lead lecturer of a subject group approves the midterm and final exams of its courses; subject groups and their lead lecturer are set in the data, no screen maintains them. A lecturer works in a question bank only with a bank permission (use, author or manage). An Admin creates banks, grants permissions and records exam windows; the Admin role alone never shows questions, answer keys, responses or grading. A person who takes the assessments of a course holds no bank permission in that course.

**Environment.** As in version 1. In addition: 30 students take the same assessment at the same time; this is the acceptance target. The server clock decides every time (opening, closing, deadline, time of a save, time of a submission); the clock of the student's device has no effect. Nothing about an exam is stored on the student's device. Automatic submission and automatic grading run without a user, also after a restart of the server.

**Constraints.** Four question types, all graded automatically; no essay questions and no AI assistance. No partial and no negative marks. A fill-in-the-blank question has one blank. Nothing is deleted: a question, a version or an assessment is kept for ever. Nothing of a published assessment is edited. There is no grace period after a deadline. The order of questions and options is shuffled for every assessment; a lecturer cannot switch this off. The question type multiple answers is part of these requirements; it is built in Sprint 2 only if the database change SCR-1 is merged by 27 Nov 2026, otherwise it moves to Sprint 3. Built in Sprint 3, not in this version: exceptions for single students (time extension, extra attempt, cancellation of one attempt), review and publication of results, release of answers, review requests, regrading, the list of notifications (notifications are written in this version and shown in Sprint 3), replacing a published assessment, retiring a question version and archiving a question. Lecturers and Admins have no screen for attempts or results in this version.

## 3. Use cases in this version

### 3.1 Use case diagram and list

Use Case Diagram 2 shows the use cases of assessment preparation and participation. The naming rules are those of version 1: each name is one verb and one noun phrase, and the checks that the system performs inside a use case are notes on the diagram and steps of the specifications in 3.3. The codes continue version 1, which ends at UC-25.

![Use Case 2: assessment preparation and participation](../design/images/use-case-2-soan-de-va-lam-bai.svg)

Note of 29 Dec 2026: the diagram shows UC-37 to UC-40 as one use case, "Take assessment", and draws UC-42 with the actor Scheduler, because grading runs as a timer job and not as part of the submission. The codes and the specifications below stay as they are.

Actors. Responsible Lecturer and Lead Lecturer specialize Lecturer; they are designations, not roles. "Lecturer of the class" is a lecturer with a current teaching assignment in the class, responsible or supporting. "Lecturer with the author permission" also covers a lecturer with the manage permission, because the levels are cumulative. Scheduler is a secondary actor: the system timer that starts UC-41. UC-42 has no actor of its own: it is included by UC-40 and UC-41.

| Code | Use case | Actors | Function | Stories |
|---|---|---|---|---|
| UC-26 | Create question bank | Admin | F3.1 | US-3.1 |
| UC-27 | Grant bank permission | Admin; Lecturer with the manage permission on the bank | F3.1 | US-3.1 |
| UC-28 | Create question | Lecturer with the author permission | F3.2 | US-3.2 |
| UC-29 | Edit question | Lecturer with the author permission | F3.2 | US-3.2 |
| UC-30 | Review question version | Lecturer with the manage permission, not the author | F3.3 | US-3.3 |
| UC-31 | Create assessment | Lecturer of the class | F3.4 | US-3.4 |
| UC-32 | Record exam window | Admin | F3.5 | US-3.5 |
| UC-33 | Publish assessment | Responsible Lecturer | F3.6 | US-3.6 |
| UC-34 | Replace published assessment | Responsible Lecturer | F3.7 | US-3.8 |
| UC-35 | Approve midterm or final exam | Lead Lecturer; Lecturer of the class (submits, withdraws) | F3.8 | US-3.7 |
| UC-36 | View upcoming assessments | Student | F4.1 | US-4.1 |
| UC-37 | Start attempt | Student | F4.2 | US-4.2 |
| UC-38 | Resume attempt | Student | F4.2 | US-4.2 |
| UC-39 | Answer questions | Student | F4.3 | US-4.3 |
| UC-40 | Submit attempt | Student | F4.4 | US-4.4 |
| UC-41 | Submit overdue attempt | Scheduler (time) | F4.4 | US-4.4 |
| UC-42 | Grade attempt automatically | none (included by UC-40 and UC-41) | F5.1 | US-5.1 |
| UC-43 | Cancel assessment | Responsible Lecturer | none of its own | none (feature 006, story 6) |
| UC-44 | Retire question version | Lecturer with the manage permission | F3.3 | none; Sprint 3 |
| UC-45 | Archive question | Lecturer with the author permission | F3.2 | none; Sprint 3 |

UC-26 to UC-45 are on Use Case Diagram 2. UC-43 to UC-45 were added to the diagram on 23 Nov 2026: cancel and retire come from the feature specifications, archive from the decision of 14 Nov 2026. The diagram also shows "Record assessment exception" (F4.5); it belongs to Sprint 3 and has no code in this version.

UC-34, UC-44 and UC-45 are built in Sprint 3 (decided on 22 Nov 2026). Their specifications are an outline that the next version of this document completes.

### 3.2 Stories and function codes

Story numbers come from the Product Backlog and function codes (F) from the App Functionalities list. The two numberings are independent: US-3.7 is F3.8 and US-3.8 is F3.7. The stories are not renumbered; this table states the mapping.

| Story | Function codes | Use cases |
|---|---|---|
| US-3.1 Question bank and access | F3.1 | UC-26, UC-27 |
| US-3.2 Questions and versions | F3.2 | UC-28, UC-29 |
| US-3.3 Review and approve question versions | F3.3 | UC-30 |
| US-3.4 Build an assessment | F3.4 | UC-31 |
| US-3.5 Record the exam window | F3.5 | UC-32 |
| US-3.6 Publish an assessment | F3.6 | UC-33 |
| US-3.7 Approve midterm and final exams | F3.8 | UC-35 |
| US-3.8 Replace a published assessment | F3.7 | UC-34 (Sprint 3) |
| US-4.1 Rules and dates of my assessments | F4.1 | UC-36 |
| US-4.2 Start or resume an attempt | F4.2 | UC-37, UC-38 |
| US-4.3 Answers saved with confirmation | F4.3 | UC-39 |
| US-4.4 Submit and automatic submission | F4.4 | UC-40, UC-41 |
| US-5.1 Objective answers graded automatically | F5.1 | UC-42 |

US-3.8 was moved to Sprint 3 on 22 Nov 2026. US-4.5 (exceptions, F4.5) is a Sprint 3 story. UC-43, UC-44 and UC-45 have no story in the Product Backlog. US-7.3 (access control) of version 1 stays the check behind the preconditions and the "Not allowed" exceptions of every use case.

### 3.3 Use case specifications

One table per use case, in the format of version 1: goal, actors, trigger, preconditions, postconditions, the basic flow as numbered steps of the actor and the system, the alternative flows and the exceptions. An alternative flow still reaches the goal; an exception ends the use case without reaching it. The label of an alternative flow or exception starts with the number of the basic-flow step at which it leaves the basic flow. "Not allowed" means that the request is refused without showing whether the resource exists. "Refuses" means that the system gives the reason and changes nothing. The acceptance criteria of each use case are the bullets of its stories in section 4.

| UC-26 | Create question bank (F3.1) |
|---|---|
| Goal | Open a question bank for one course, so that lecturers can be given access to it. |
| Actors | Admin |
| Trigger | A course needs a bank of questions. |
| Preconditions | The actor is signed in as an Admin. The course exists. |
| Postconditions | The bank exists for the course with a name that is unique in the course. No lecturer sees it until a permission is granted (UC-27). The course of a bank never changes. The Admin sees only the name, the course and the grants of a bank: a request of an Admin for its questions is answered "Not allowed". |
| Basic flow | 1. Admin: opens the question banks and chooses to create a bank.<br>2. System: shows the form with the courses.<br>3. Admin: chooses the course and enters a name and, optionally, a description.<br>4. System: checks that the name is not used in the course.<br>5. System: saves the bank and lists it with its course. |
| Alternative flows | None. |
| Exceptions | 1a. The actor is not an Admin: the system answers "Not allowed" and changes nothing.<br>4a. The name is already used in the course: the system refuses with that message. The same name in another course is accepted. |

| UC-27 | Grant bank permission (F3.1) |
|---|---|
| Goal | Give a lecturer a permission on a question bank, or take it back. |
| Actors | Admin; Lecturer with the manage permission on the bank |
| Trigger | A lecturer needs access to a bank, or must lose it. |
| Preconditions | The actor is signed in as an Admin, or as a lecturer with a current manage permission on the bank. The bank exists. |
| Postconditions | The lecturer holds one current permission on the bank (use, author or manage), recorded with who granted it and when. Or the grant is revoked and stays in the history with who revoked it and when. The change is in the audit trail. |
| Basic flow | 1. Actor: opens the grants of the bank.<br>2. System: lists the current and past grants.<br>3. Actor: chooses a lecturer and one permission: use, author or manage.<br>4. System: checks that the user holds the Lecturer role, holds no current permission on the bank and has no active enrollment in a class of the bank's course.<br>5. System: saves the grant with the actor and the time.<br>6. System: shows the bank to the lecturer in "Question banks" with the permission. |
| Alternative flows | 3a. The actor revokes a grant: the system records who revoked it and when; the lecturer's next request to the bank is refused; the grant stays in the history and is not re-activated.<br>3b. The level of a lecturer must change: the actor revokes the current grant and gives a new one; both stay in the history. |
| Exceptions | 1a. The actor is a student, or a lecturer without the manage permission on this bank: the system answers "Not allowed" and changes nothing.<br>3c. A lecturer with the manage permission revokes the own grant: the system refuses.<br>4a. The user does not hold the Lecturer role: the system refuses.<br>4b. The lecturer already holds a current permission on the bank: the system refuses until that permission is revoked.<br>4c. The lecturer is an active student in a class of the bank's course: the system refuses. |

| UC-28 | Create question (F3.2) |
|---|---|
| Goal | Add a question, with its first version and its answer key, to a question bank. |
| Actors | Lecturer with the author permission |
| Trigger | The lecturer chooses "New question" in a bank. |
| Preconditions | The actor is signed in as a lecturer with a current author or manage permission on the bank. |
| Postconditions | The question exists in the bank with version 1 in the state draft, written by the lecturer. It cannot be used in an assessment until a version is approved (UC-30). |
| Basic flow | 1. Lecturer: opens the bank and chooses "New question".<br>2. System: shows the form.<br>3. Lecturer: chooses the type (single choice, multiple answers, true/false or fill in the blank) and enters the prompt, the answer key of the type and, optionally, a topic and feedback.<br>4. System: checks the answer key of the type.<br>5. System: saves the question with version 1 as a draft and the lecturer as its author.<br>6. System: shows the question in the bank. |
| Alternative flows | 3a. True/false: the lecturer only marks "True" or "False" as correct; the system stores the two fixed options.<br>3b. Fill in the blank: the lecturer enters the accepted answers and sets whether upper and lower case matter and whether extra spaces are ignored. |
| Exceptions | 1a. The lecturer holds no permission on the bank: the system answers "Not allowed" and changes nothing.<br>1b. The lecturer holds only the use permission: the system refuses.<br>4a. Single choice with fewer than two options, more than ten options, no correct option or more than one correct option: the system refuses and stores nothing.<br>4b. Multiple answers with fewer than two options, more than five options or no correct option: the system refuses and stores nothing.<br>4c. Fill in the blank without an accepted answer, with the same accepted answer twice, or with an accepted answer of white space only: the system refuses and stores nothing. |

| UC-29 | Edit question (F3.2) |
|---|---|
| Goal | Change a question by saving a new version, and keep the earlier versions. |
| Actors | Lecturer with the author permission |
| Trigger | The lecturer chooses "Edit" on a question. |
| Preconditions | The actor is signed in as a lecturer with a current author or manage permission on the bank. The question exists. |
| Postconditions | A new version with the next version number exists as a draft, with the saving lecturer as its author. Earlier versions are unchanged; an approved version keeps its content, its answer key and its state. An assessment keeps the version it contains. |
| Basic flow | 1. Lecturer: opens a question and chooses "Edit".<br>2. System: shows the form; the type is shown as fixed text.<br>3. Lecturer: changes the prompt, the answer key or the feedback and saves.<br>4. System: checks the answer key (same rules as UC-28, step 4).<br>5. System: stores the content as a new draft version with the next version number.<br>6. System: shows the versions of the question with number, state, author, reviewer and dates. |
| Alternative flows | None. |
| Exceptions | 1a. The lecturer holds only the use permission: the system refuses and changes nothing.<br>3a. The lecturer needs another type: the type cannot be changed; the lecturer creates a new question of the right type (UC-28).<br>5a. Another lecturer saved a version of the same question at the same moment: one version is stored; the other lecturer is told that a version was just saved and to reload.<br>5b. The permission was revoked while the form was open: the system answers "Not allowed" and stores nothing. |

| UC-30 | Review question version (F3.3) |
|---|---|
| Goal | Have a draft version checked by a second lecturer and approve it for use in assessments. |
| Actors | Lecturer with the manage permission, not the author |
| Trigger | A draft version waits for review. |
| Preconditions | The actor is signed in as a lecturer with a current manage permission on the bank. The version is a draft and was written by another lecturer. |
| Postconditions | The version is approved; the reviewer and the time are recorded. It is offered when questions are selected for an assessment. Its content can never be changed. |
| Basic flow | 1. Lecturer: opens a question of the bank.<br>2. System: shows its versions with content, answer key, author and state.<br>3. Lecturer: reads a draft version and chooses "Approve".<br>4. System: checks that the lecturer holds the manage permission, is not the author of the version, and that the version is a draft.<br>5. System: sets the version to approved and records the reviewer and the time.<br>6. System: shows the version as approved. |
| Alternative flows | 2a. The version is of the type multiple answers: the system shows every option in its order with each correct option marked, and the note that a student gets the mark only by ticking exactly the marked options.<br>5a. The question already has an approved version: both versions are approved and both can be selected. |
| Exceptions | 3a. The reviewer does not accept the version: there is no reject and no review note; the version stays a draft and the author saves a corrected version (UC-29).<br>4a. The reviewer is the author of the version: the system refuses with the message that the author cannot approve their own version; the version stays a draft.<br>4b. The lecturer holds only the author or use permission, or lost the manage permission before approving: the system refuses.<br>4c. The version is already approved or retired: the system refuses and changes nothing. |

| UC-31 | Create assessment (F3.4) |
|---|---|
| Goal | Prepare a draft assessment for a class from approved questions. |
| Actors | Lecturer of the class |
| Trigger | A lecturer of the class has to prepare a quiz, a practice assessment or an exam. |
| Preconditions | The actor is signed in as a lecturer with a current teaching assignment in the class, responsible or supporting. The class is not closed. To add a question the lecturer holds a permission on a bank of the class's course. |
| Postconditions | The assessment exists as a draft with its settings and its questions in the order set by the lecturer. Only the lecturers of the class see it. |
| Basic flow | 1. Lecturer: opens the assessments of the class and creates an assessment.<br>2. Lecturer: enters title, instructions, kind, purpose, opening and closing time, duration, number of attempts and score rule.<br>3. System: checks the settings and saves the assessment as a draft.<br>4. Lecturer: adds approved question versions from a bank, each with its marks.<br>5. System: checks each question, places it after the existing ones and shows the number of questions and the total marks.<br>6. Lecturer: changes the marks of a question, removes a question or moves a question to another place.<br>7. System: saves the change and shows the new order and totals to every lecturer of the class. |
| Alternative flows | 2a. The times and the duration are left empty: the draft is saved; they are needed before publication.<br>6a. Another lecturer of the class changes the settings or the questions of the draft: the system saves the change. |
| Exceptions | 1a. The actor is a lecturer without a teaching assignment in the class, a student or an Admin: the system answers "Not allowed" and changes nothing.<br>1b. The class is closed: the system refuses.<br>3a. The closing time is not after the opening time, the duration is outside 1 to 600 minutes, the number of attempts is outside 1 to 100, a midterm or final is of kind practice, an assessed activity has more than one attempt, or a practice assessment has the score rule "latest": the system refuses with the reason.<br>3b. The exam has a recorded window and the opening or closing time lies outside it: the system refuses.<br>5a. The question is already in the assessment in any version, the version is a draft or retired, the bank belongs to another course, the question is archived, or the marks are not greater than 0: the system refuses.<br>5b. The lecturer holds no permission on the bank of the version: the system answers "Not allowed".<br>6b. The assessment is no longer a draft: the system refuses every change.<br>6c. The new order does not name every question of the draft exactly once: the system refuses with the message to reload. |

| UC-32 | Record exam window (F3.5) |
|---|---|
| Goal | Record the official window in which a midterm or final exam must run. |
| Actors | Admin |
| Trigger | The official window of a midterm or final exam of a class is known. |
| Preconditions | The actor is signed in as an Admin. A lecturer has created the exam as an assessment of purpose midterm or final. The exam is not published and not cancelled. |
| Postconditions | The exam has a window with a start and a later end, recorded with the Admin. The opening and closing times of the exam lie inside it. The change is in the audit trail. |
| Basic flow | 1. Admin: opens the exams of a class.<br>2. System: lists the exams with title, purpose, state, opening and closing time and window, never with their questions.<br>3. Admin: chooses an exam and enters the start and the end of the window.<br>4. System: checks that the end is after the start and that the scheduled times of the exam, if set, lie inside the window.<br>5. System: stores the window with the Admin who recorded it.<br>6. System: shows the window on the exam to the Admin and to the lecturers of the class. |
| Alternative flows | 3a. The exam already has a window: the Admin changes it; the system runs the same checks.<br>3b. The exam is pending approval or approved: the window is recorded as long as the scheduled times lie inside it. |
| Exceptions | 1a. The actor is a lecturer or a student: the system answers "Not allowed" and changes nothing.<br>2a. The Admin asks for the questions or answer keys of an exam: the system answers "Not allowed".<br>3c. The assessment is a weekly quiz or a practice assessment: the system refuses.<br>3d. The exam is published or cancelled: the system refuses.<br>4a. The scheduled times lie outside the window: the system refuses with that message.<br>4b. The end of the window is not after its start: the system refuses. |

| UC-33 | Publish assessment (F3.6) |
|---|---|
| Goal | Make an assessment available to the students of the class and fix its content. |
| Actors | Responsible Lecturer |
| Trigger | The responsible lecturer chooses to publish a draft, or an approved exam. |
| Preconditions | The actor is signed in as the current responsible lecturer of the class. The class is not closed. The assessment is a draft that is not an exam, or an exam in the state approved. |
| Postconditions | The assessment is published; the publisher and the server time are recorded once. Its questions, versions, marks and settings are fixed for all attempts. Every student with an active enrollment in the class is notified and sees it (UC-36). The publication is in the audit trail. The only further state is cancelled. |
| Basic flow | 1. Responsible Lecturer: opens the assessment and chooses to publish it.<br>2. System: checks that the actor is the responsible lecturer and that the class is not closed.<br>3. System: checks the configuration: opening time, closing time, duration, attempt limit, score rule and at least one question.<br>4. System: sets the assessment to published and records the publisher and the server time.<br>5. System: fixes the questions, their versions and their marks for all attempts.<br>6. System: notifies every student with an active enrollment in the class.<br>7. System: shows the assessment as published. |
| Alternative flows | 3a. The assessment is a midterm or final exam: the system also checks that the lead lecturer approved it (UC-35) and that its window is recorded (UC-32); then step 4.<br>3b. The opening time has already passed: the assessment is open at once. |
| Exceptions | 2a. The actor is a supporting lecturer, a lecturer of another class, a student or an Admin: the system answers "Not allowed" and changes nothing.<br>2b. The class is closed: the system refuses.<br>3c. A part of the configuration is missing: the system refuses and names the missing part; the assessment stays a draft.<br>3d. The exam is not approved: the system refuses with the message that the exam must be approved first.<br>3e. The exam has no window: the system refuses with the message that the exam window is missing.<br>4a. The assessment is already published: the system refuses; the first publisher and time are unchanged. |

| UC-34 | Replace published assessment (F3.7) |
|---|---|
| Goal | Correct a mistake in a published assessment without touching the attempts already made. Outline; built in Sprint 3. |
| Actors | Responsible Lecturer |
| Trigger | A published assessment contains a mistake. |
| Preconditions | The actor is signed in as the responsible lecturer of the class. The assessment is published and has no replacement yet. |
| Postconditions | A new draft, linked to the original, exists in the same class. When it is published, the original is cancelled in the same step; submitted attempts and results stay with the original. |
| Basic flow | 1. Responsible Lecturer: opens a published assessment and chooses to replace it.<br>2. System: creates a draft linked to the original, with its settings and the questions whose version is still approved, and reports the questions that were left out.<br>3. Responsible Lecturer: corrects the draft.<br>4. Responsible Lecturer: publishes the replacement (UC-33); an exam needs its own approval first (UC-35).<br>5. System: cancels the original in the same step and notifies the students. |
| Alternative flows | None. |
| Exceptions | 1a. The actor is a supporting lecturer: the system answers "Not allowed" and changes nothing.<br>1b. The assessment is not published: the system refuses; a draft is simply edited.<br>1c. The assessment already has a replacement: the system refuses and opens the existing replacement. |

| UC-35 | Approve midterm or final exam (F3.8) |
|---|---|
| Goal | Have a midterm or final exam checked by the lead lecturer of the subject group before it is published. |
| Actors | Lead Lecturer; Lecturer of the class (submits, withdraws) |
| Trigger | A lecturer of the class submits a midterm or final exam for approval. |
| Preconditions | The exam is a draft of purpose midterm or final with at least one question, an opening time, a closing time and a duration. The submitting actor is a lecturer of the class. The deciding actor is the lead lecturer of the subject group that owns the course. |
| Postconditions | Approved: the exam is in the state approved and the responsible lecturer can publish it (UC-33). Rejected: the exam is a draft again and the lecturers of the class see the reason. Every request is kept with its decision; a decision is never changed. Each step is in the audit trail. |
| Basic flow | 1. Lecturer of the class: submits the draft exam for approval.<br>2. System: checks the exam, sets it to pending approval and records who submitted it and when.<br>3. Lead Lecturer: opens "Exam approvals" and chooses the exam.<br>4. System: shows its settings, questions and answer keys, also when the lead lecturer has no teaching assignment in the class and no permission on the question bank.<br>5. Lead Lecturer: approves the exam.<br>6. System: sets the exam to approved and records who decided and when. |
| Alternative flows | 3a. A lecturer of the class withdraws the pending exam: the exam is a draft again, its request is shown as withdrawn and the lead lecturer no longer sees it; the lecturer changes the exam and submits it again.<br>5a. The lead lecturer rejects the exam with a reason: the request is rejected, the exam is a draft again and the lecturers of the class see the reason; a new submission creates a new request.<br>6a. An approved exam needs a change before publication: a lecturer of the class returns it to draft; the earlier approval no longer counts and a new request must be approved. |
| Exceptions | 1a. The assessment is a weekly quiz or a practice assessment: the system refuses with the message that only midterm and final exams are approved.<br>2a. The exam has no question, or its times or duration are missing: the system refuses and names the missing part.<br>2b. A lecturer changes an exam that is pending approval or approved: the system refuses.<br>3b. The actor is not the lead lecturer of that subject group: no request is shown and the decision is refused.<br>3c. The lead lecturer opens an exam of the subject group that was never submitted: the system answers "Not allowed".<br>3d. A lecturer tries to withdraw an exam that is a draft, approved, published or cancelled, or the actor is a lecturer of another class or a lead lecturer who does not teach the class: the system refuses.<br>5b. The lead lecturer rejects without a reason: the system refuses.<br>5c. The request is already decided, or the exam was withdrawn: the system refuses; the first decision is unchanged. |

| UC-36 | View upcoming assessments (F4.1) |
|---|---|
| Goal | Show a student the published assessments of their classes with their rules and dates. |
| Actors | Student |
| Trigger | The student opens "Assessments". |
| Preconditions | The actor is signed in as a student. |
| Postconditions | The list is shown. Nothing changes. |
| Basic flow | 1. Student: opens "Assessments".<br>2. System: finds the published assessments of the classes in which the student has an active enrollment.<br>3. System: lists each one with title, class, kind, opening and closing time, duration, attempts allowed, used and left, score rule and instructions.<br>4. System: marks each one "Upcoming", "Open" or "Closed" by the server's time.<br>5. System: offers "Start" for an open assessment with attempts left, and "Resume" when the student has an attempt in progress. |
| Alternative flows | 2a. No assessment is published for the student: the system shows an empty list with the message that no assessment is available yet.<br>2b. The enrollment is no longer active and the student has an attempt in progress: that assessment is still listed with "Resume"; the other assessments of the class are not listed. |
| Exceptions | 1a. The student opens by its address an assessment that is not published, or one of a class without an enrollment of the student: the system answers "Not allowed". |

| UC-37 | Start attempt (F4.2) |
|---|---|
| Goal | Open a new attempt of a student on a published assessment, with its own deadline. |
| Actors | Student |
| Trigger | The student chooses "Start" on an open assessment. |
| Preconditions | The actor is signed in as a student with an active enrollment in the class. The class is active. The assessment is published and open now. The student has attempts left, has no attempt in progress on it and holds no permission on a question bank of the class's course. |
| Postconditions | An attempt in progress exists with the next attempt number, the server's start time and its deadline. The order of its questions and options is fixed. The attempt counts as used, whatever its final state. |
| Basic flow | 1. Student: chooses "Start".<br>2. System: checks the enrollment, the class, the state of the assessment, the opening and closing time by the server's clock, the attempts left and that the student holds no bank permission in the course.<br>3. System: creates the attempt with the server's start time and the deadline: the earlier of start time plus duration and the closing time.<br>4. System: fixes a shuffled order of the questions and of the options for this attempt.<br>5. System: shows the questions with their options, without any answer key, and the time left. |
| Alternative flows | 1a. The student already has an attempt in progress on the assessment: the system opens that attempt (UC-38); no second attempt is created.<br>1b. Two start requests arrive at the same moment: exactly one attempt exists and both requests show it.<br>4a. A true/false question: its two options keep their order. |
| Exceptions | 2a. The assessment has not opened yet or has closed: the system refuses with the message that the assessment is not open now.<br>2b. All allowed attempts are used: the system refuses with the message that no attempts are left.<br>2c. The enrollment is suspended, withdrawn or completed: the system refuses with the message that the enrollment is not active.<br>2d. The assessment is cancelled or the class is closed: the system refuses with the reason.<br>2e. The person holds a permission on a question bank of the class's course: the system refuses.<br>2f. The actor is a lecturer or an Admin, or the assessment is not published or belongs to a class without an enrollment of the student: the system answers "Not allowed". |

| UC-38 | Resume attempt (F4.2) |
|---|---|
| Goal | Continue an attempt in progress after a reload, a lost connection or a change of device. |
| Actors | Student |
| Trigger | The student reloads the page, opens the browser again, opens the attempt on another device, or chooses "Resume". |
| Preconditions | The actor is signed in as the student of the attempt. The attempt is in progress. |
| Postconditions | The same attempt is open with its saved answers. Its deadline, its order and the number of used attempts are unchanged. |
| Basic flow | 1. Student: chooses "Resume" or opens the attempt again.<br>2. System: checks that the actor is the student of the attempt.<br>3. System: shows the same questions and options in the order of this attempt, with every saved answer.<br>4. System: shows the time left by the server's clock. |
| Alternative flows | 1a. The student's enrollment was suspended or withdrawn after the start: the attempt continues until its deadline; no new attempt starts afterwards.<br>1b. The session ended during the attempt: after signing in again the saved answers are there and the deadline is unchanged. |
| Exceptions | 2a. The actor is another student, a lecturer or an Admin: the system answers "Not allowed".<br>3a. The assessment was cancelled: the attempt is cancelled and the screen shows "This assessment was cancelled" instead of the questions; the saved answers are kept and not shown.<br>3b. The attempt is already finalized: the system shows the confirmation, not the questions. |

| UC-39 | Answer questions (F4.3) |
|---|---|
| Goal | Record the student's answers so that no answer confirmed by the server is lost. |
| Actors | Student |
| Trigger | The student selects an option or types an answer. |
| Preconditions | The actor is signed in as the student of the attempt. The attempt is in progress and the server time is not after its deadline. |
| Postconditions | The stored answer of the question is the student's latest change. "Saved" is shown only for an answer that the server confirmed. Saved answers survive a reload, another device and a restart of the server. |
| Basic flow | 1. Student: selects an option or types an answer.<br>2. System: shows "Saving" and sends the change to the server.<br>3. System: checks that the attempt is in progress, that its deadline has not passed and that the answer fits the question.<br>4. System: stores the answer and confirms it with the time of the save.<br>5. System: shows "Saved" with the time of the last confirmed save. |
| Alternative flows | 1a. A multiple-answers question: the student ticks or unticks options; the whole set of ticked options is saved as one answer.<br>1b. The student removes an answer: the question is saved as unanswered.<br>2a. The connection is lost: the answer stays on the screen with "Not saved"; the system retries until the answer is stored or the attempt closes, then shows "Saved" without any action by the student.<br>4a. Two changes of the same answer arrive in the wrong order, or the same save arrives twice: the newer change is the stored answer; the older request is ignored without an error.<br>5a. The student leaves the page while an answer is "Saving" or "Not saved": the browser asks for confirmation; an answer that was not saved is lost on a reload. |
| Exceptions | 3a. The deadline has passed or the attempt is already submitted: the system refuses, stores nothing, shows "Not saved" and tells the student that the attempt is closed.<br>3b. The save names an option of another question, a question outside the assessment, or a text for a choice question: the system refuses and stores nothing.<br>3c. The assessment was cancelled: the system refuses and the screen shows "This assessment was cancelled".<br>3d. The actor is another student, a lecturer or an Admin: the system answers "Not allowed".<br>3e. A text answer is longer than 1,000 characters: the system refuses with the limit in the message. |

| UC-40 | Submit attempt (F4.4) |
|---|---|
| Goal | Finalize the attempt so that it can be graded, and confirm it to the student. |
| Actors | Student |
| Trigger | The student chooses "Submit". |
| Preconditions | The actor is signed in as the student of the attempt. The attempt is in progress. |
| Postconditions | The attempt is submitted with the server's time and is finalized exactly once. No answer can change. The student has a confirmation and one notification. The attempt is available for grading; UC-42 gives the result within 60 seconds. |
| Basic flow | 1. Student: chooses "Submit".<br>2. System: shows a dialog with the number of unanswered questions.<br>3. Student: confirms.<br>4. System: finalizes the attempt as submitted with the server's time.<br>5. System: shows the confirmation with the state, the time and the number of answered questions, and creates a notification for the student.<br>6. System: leaves the finalized attempt to grading (UC-42), which runs separately from the submission. |
| Alternative flows | 2a. Some answers are "Not saved": the dialog says which ones, and that they do not count unless saving succeeds first.<br>4a. The submission is sent again (double click, retry): the system returns the same confirmation; the time does not change and no second notification is created.<br>4b. The deadline passed before the submission arrived: the attempt is recorded as submitted automatically; the confirmation is the same.<br>4d. A save arrives while the submission is processed: the answer is part of the submitted attempt, or it is refused and shown as "Not saved"; it is never stored after the finalization.<br>4e. The student's enrollment stopped being active while the attempt ran: the attempt is finalized like any other; an audit entry and a notification tell the responsible lecturer that the enrollment was no longer active.<br>5a. The student opens the finalized attempt later: the system shows the confirmation only. |
| Exceptions | 1a. The actor is another student, a lecturer or an Admin: the system answers "Not allowed".<br>4c. The assessment was cancelled: nothing is submitted; the attempt is cancelled and the screen shows "This assessment was cancelled". |

| UC-41 | Submit overdue attempt (F4.4) |
|---|---|
| Goal | Finalize every attempt whose deadline has passed, with its saved answers and without any action by the student. |
| Actors | Scheduler (time) |
| Trigger | The deadline of an attempt in progress passes. |
| Preconditions | The attempt is in progress. The server time is after its deadline. |
| Postconditions | The attempt is submitted automatically, with the answers saved until the deadline, within 60 seconds of the deadline. It is finalized exactly once. The student has a confirmation and one notification. The attempt is available for grading; UC-42 gives the result within 60 seconds. |
| Basic flow | 1. Scheduler: starts the check for overdue attempts.<br>2. System: finds the attempts in progress whose deadline has passed.<br>3. System: finalizes each one as submitted automatically, with the answers saved until its deadline.<br>4. System: creates the confirmation and a notification for the student.<br>5. System: leaves the finalized attempt to grading (UC-42), which runs separately. |
| Alternative flows | 1a. The exam screen is open when the time left reaches zero: the attempt is finalized at once as submitted automatically and the student sees the confirmation.<br>2a. The server was stopped while deadlines passed: every overdue attempt is finalized within 60 seconds of the restart; no save was accepted after a deadline in the meantime.<br>3a. The student's enrollment stopped being active while the attempt ran: the attempt is finalized like any other; an audit entry and a notification tell the responsible lecturer that the enrollment was no longer active.<br>3b. The student submits at the same moment: the attempt is finalized once, with one time and one confirmation. |
| Exceptions | 3c. The assessment was cancelled: the attempt is set to cancelled within 60 seconds and is not submitted; no confirmation and no result are created. |

| UC-42 | Grade attempt automatically (F5.1) |
|---|---|
| Goal | Give every finalized attempt a result without any action by a lecturer. |
| Actors | None; the use case is included by UC-40 and UC-41. |
| Trigger | An attempt is finalized as submitted or submitted automatically. |
| Preconditions | The attempt is finalized, is not cancelled and has no result. |
| Postconditions | One result exists for the attempt within 60 seconds of its finalization: version 1, state graded, produced by the system, with one mark per question and a total equal to their sum. It is not published and the student does not see it. It can never be changed or deleted. |
| Basic flow | 1. System: takes a finalized attempt that has no result.<br>2. System: reads, for each question of the assessment, the answer key and the matching rules of the version that the assessment contains.<br>3. System: compares the student's answer with the key and awards the full marks of the question or 0.<br>4. System: records one mark per question, with the version used, and the total.<br>5. System: stores the result as version 1, graded and not published. |
| Alternative flows | 1a. Grading is triggered twice for the same attempt: exactly one result exists; the second run changes nothing.<br>3a. Fill in the blank: the full marks are given when the text equals one of the accepted answers after the version's rules for case and extra spaces are applied.<br>3b. Multiple answers: the full marks are given only when the ticked options are exactly the correct options.<br>3c. The question has no answer: 0 marks. |
| Exceptions | 1b. The attempt is in progress or cancelled: it is not graded and has no result.<br>3d. A fault prevents the grading of one attempt: the other attempts are graded, the fault is logged, and the attempt is graded at a later run; the submission is not affected. |

| UC-43 | Cancel assessment (no function code of its own) |
|---|---|
| Goal | Withdraw an assessment that must not be used, without deleting anything. |
| Actors | Responsible Lecturer |
| Trigger | A draft was created by mistake, or a published assessment must be withdrawn. |
| Preconditions | The actor is signed in as the responsible lecturer of the class. The assessment is a draft, an approved exam or published. |
| Postconditions | The assessment is cancelled; this is final. No new attempt starts. Attempts in progress are cancelled, with their saved answers kept and without a result. Submitted attempts keep their responses and results. The students of the class are notified. The audit trail shows who cancelled it, when and why. |
| Basic flow | 1. Responsible Lecturer: chooses to cancel a published assessment and enters a reason.<br>2. System: checks that the actor is the responsible lecturer, that a reason is given and that the state allows it.<br>3. System: sets the assessment to cancelled and records the actor, the time and the reason.<br>4. System: notifies the students of the class and no longer lists the assessment for them.<br>5. System: cancels each attempt in progress: at the student's next request, and within 60 seconds in every other case. |
| Alternative flows | 1a. The assessment is a draft or an approved exam: the system cancels it; students never saw it, so steps 4 and 5 do not apply.<br>5a. An attempt was submitted before the cancellation: it stays as it is. |
| Exceptions | 2a. The actor is a supporting lecturer, a student or an Admin: the system answers "Not allowed" and changes nothing.<br>2b. No reason is given: the system refuses.<br>2c. The exam is pending approval: the system refuses; the exam is first withdrawn or decided (UC-35).<br>2d. The assessment is already cancelled: the system refuses. |

| UC-44 | Retire question version (F3.3) |
|---|---|
| Goal | Take an approved version out of use for new assessments. Outline; built in Sprint 3. |
| Actors | Lecturer with the manage permission |
| Trigger | An approved version should no longer be used, for example after a corrected version was approved. |
| Preconditions | The actor is signed in as a lecturer with a current manage permission on the bank. The version is approved. |
| Postconditions | The version is retired. It is no longer offered when questions are selected for an assessment. An assessment that already contains it is unchanged. The version stays readable and is never approved again or changed. |
| Basic flow | 1. Lecturer: opens a question and chooses to retire an approved version.<br>2. System: checks that the lecturer holds the manage permission and that the version is approved.<br>3. System: sets the version to retired.<br>4. System: no longer offers the version for selection. |
| Alternative flows | None. |
| Exceptions | 2a. The lecturer holds only the author or use permission: the system refuses.<br>2b. The version is a draft or already retired: the system refuses. |

| UC-45 | Archive question (F3.2) |
|---|---|
| Goal | Take a question out of use without deleting it, for example a question created with the wrong type. Outline; built in Sprint 3. |
| Actors | Lecturer with the author permission |
| Trigger | A question should no longer be used. |
| Preconditions | The actor is signed in as a lecturer with a current author or manage permission on the bank. The question is not archived. |
| Postconditions | The question is marked archived with the time; the actor and the time are in the audit trail. It is no longer listed in the bank and no longer offered for new assessments. Its versions keep their content and state. An assessment that already contains it is unchanged. An archived question is not restored. From then on a new version of it, or the approval of one of its drafts, is refused with the message that the question is archived. |
| Basic flow | 1. Lecturer: opens a question and chooses to archive it.<br>2. System: asks for a confirmation.<br>3. Lecturer: confirms.<br>4. System: marks the question archived and records the time.<br>5. System: removes the question from the question list and from the questions that can be selected. |
| Alternative flows | 5a. The filter "Archived" is on: the question is listed with the label "Archived" and can be read. |
| Exceptions | 1a. The lecturer holds only the use permission: the system refuses.<br>4a. The question is already archived: the system refuses and changes nothing. |

## 4. Functional requirements

The business rules named after a title are those that the acceptance criteria of the story cite in its feature specification.

### 4.1 Assessment preparation (BP3)

**US-3.1 Question bank and access.** BR1, BR12, BR17.
- An Admin creates a question bank for exactly one course, with a name and an optional description. The name is unique in the course. The course of a bank never changes.
- An Admin, or a lecturer with the manage permission on the bank, grants a lecturer one permission on it: use, author or manage.
- Each level includes the lower ones. Use: read approved versions and select them into assessments. Author: also read all versions and write questions. Manage: also approve versions and grant permissions.
- A lecturer holds at most one current permission per bank. To change the level, the current grant is revoked and a new one is given.
- A grant is refused for a user without the Lecturer role, and for a lecturer with an active enrollment in a class of the bank's course. A grant is not removed when its holder is enrolled later; the start of an attempt is refused instead (US-4.2).
- A grant can be revoked. The lecturer's next request to the bank is then refused. A revoked grant is not re-activated and stays in the history.
- A lecturer with the manage permission cannot revoke their own grant and has no such right on another bank.
- Every grant and every revocation is recorded with actor, time, bank, lecturer and permission.
- Only lecturers with a current permission see a bank and its questions. Every other request answers "Not allowed", as for a bank that does not exist.
- An Admin sees the banks, their courses and their grants. An Admin sees no question, option, accepted answer or feedback, unless the same person also holds the Lecturer role and a permission on the bank.

**US-3.2 Questions and versions.** BR8, BR17.
- A lecturer with the author permission creates a question with an optional topic and a first version. A version holds the prompt, optional feedback and the answer key of its type.
- The types are single choice, multiple answers, true/false and fill in the blank. The type is chosen when the question is created and is the same for all its versions.
- Single choice has 2 to 10 options and exactly one correct option. True/false has the fixed options "True" and "False" with one marked correct.
- Multiple answers has 2 to 5 options and at least one correct option; all options may be correct.
- Fill in the blank has one blank and 1 to 20 accepted answers, none twice and none of white space only. The version also holds whether upper and lower case matter and whether extra spaces are ignored.
- An invalid answer key is refused with the reason and nothing is stored.
- Every save of a question creates a new version with the next number, as a draft, with the saving lecturer as its author. No save changes an existing version. A draft is not edited in place and not deleted.
- When two lecturers save a new version of the same question at the same moment, one version is stored and the other lecturer is told to reload.
- Lecturers with the author or manage permission see all versions with number, state, author, reviewer and dates.
- Lecturers with the use permission see only questions that have an approved version, and only the approved versions, with their full content including the answer key.
- A prompt, feedback or option has at most 5,000 characters, an accepted answer 500, a bank name or topic 150. One character more is refused with the limit in the message.

**US-3.3 Review and approve question versions.** BR17.
- A lecturer with the manage permission approves a draft version. The reviewer and the time are recorded.
- The author of a version never approves it, whatever permission the author holds.
- There is no reject and no review note. A version that the reviewer does not accept stays a draft.
- Any draft version can be approved, not only the newest. Several versions of one question can be approved at the same time.
- An approved version never changes: prompt, feedback, matching rules, options, accepted answers, author and reviewer stay as they are.
- Only approved versions are offered when questions are selected for an assessment.
- A version that is already approved or retired is not approved again.
- For a multiple-answers version the reviewer sees every option in its order with each correct option marked, and the note that the mark is given only when exactly the marked options are ticked.
- Until UC-44 and UC-45 are built, no version is retired and no question is archived through the application.

**US-3.4 Build an assessment.** BR1, BR4, BR6, BR16, BR17.
- A lecturer of the class creates an assessment with title, optional instructions, kind (practice or assessed), purpose (weekly quiz, midterm, final, other), opening time, closing time, duration, attempt limit and score rule (highest or latest).
- A new assessment is a draft. Only the lecturers of the class see it. Times and duration may be empty in a draft.
- An assessment belongs to one class for ever. No assessment is created in a closed class.
- The closing time is after the opening time. The duration is 1 to 600 minutes. A midterm or final exam is of kind assessed.
- Every assessed activity has exactly one attempt. A practice run is a separate practice assessment.
- For a practice assessment the lecturer sets 1 to 100 attempts and the highest score counts. The score rule of an assessed activity is highest or latest, highest by default.
- A lecturer of the class adds an approved version of a question to a draft, with marks greater than 0 and at most two decimals.
- The version comes from a bank of the class's course on which the lecturer holds a permission. Without a permission on the bank the answer is "Not allowed".
- A draft or retired version, an archived question and a question that is already in the assessment in any version are refused.
- In a draft a lecturer changes the marks of a question, removes a question and reorders the questions. A new question goes to the end. The screen shows the number of questions and the total marks.
- Settings and questions change only while the assessment is a draft. Every lecturer of the class may change a draft.
- The order set by the lecturer is the order of every lecturer view. Students see a shuffled order (US-4.2).
- Lecturers of the class see the full content of the questions of the class's assessments, including the answer keys, also without a bank permission.

**US-3.5 Record the exam window.** BR4, BR12.
- A lecturer creates the draft midterm or final exam first. An Admin then records its window: a start and a later end. The Admin who recorded it is stored.
- A window is recorded or changed only while the exam is not published and not cancelled. Lecturers and students cannot record or change a window.
- The opening and closing times of an exam lie inside its window, whichever of the two is set last. A time outside the window is refused; a window that does not contain the scheduled times is refused.
- A midterm or final exam without a recorded window is not published. A window is refused for a weekly quiz or a practice assessment.
- The Admin sees of an exam only title, purpose, state, opening and closing time and window, never its questions or answer keys.

**US-3.6 Publish an assessment.** BR4, BR15, BR16, BR17, BR20, BR21.
- Only the current responsible lecturer of the class publishes. Supporting lecturers, lecturers of other classes, students and Admins are refused.
- Publication is refused unless the assessment has an opening time, a closing time, a duration, an attempt limit, a score rule and at least one question. The missing part is named.
- A midterm or final exam is published only when the lead lecturer approved it and its window is recorded. Other assessments are published directly.
- Publication fixes the questions, their versions and their marks for all attempts, and records the publisher and the server time once. A later retirement or a new version of a question does not change a published assessment.
- After publication nothing is edited: questions, order, marks, title, instructions, times, duration, attempts and score rule.
- Publication notifies every student with an active enrollment in the class and is recorded in the audit trail.
- Nothing is published in a closed class. When a class is closed while an assessment is published, nothing is unpublished and no new attempt starts.
- An opening time in the past is accepted: the assessment is open at once.
- A published assessment never returns to an earlier state. Its only further state is cancelled.

**US-3.7 Approve midterm and final exams.** BR21.
- A lecturer of the class submits a draft midterm or final exam for approval when it has at least one question, an opening time, a closing time and a duration. An assessment of another purpose is never submitted for approval.
- The lead lecturer of the subject group that owns the course sees the pending exams under "Exam approvals" and approves or rejects each one. A rejection needs a reason.
- The lead lecturer reads the full content of an exam submitted to them, including the answer keys, also without a teaching assignment in the class and without a bank permission. An exam that was never submitted answers "Not allowed".
- An approval sets the exam to approved. A rejection returns it to draft and shows the reason to the lecturers of the class.
- A decision records who decided and when, and is never changed.
- While an exam is pending approval or approved, its questions, their order, marks, title, instructions, times and duration do not change.
- A lecturer of the class withdraws an exam that is pending approval. The exam is a draft again, its request is shown as withdrawn and can no longer be decided. The lead lecturer is not notified.
- A withdrawal is refused for an exam that is a draft, approved, published or cancelled, and for a lecturer of another class or a lead lecturer who does not teach the class.
- Every step of the approval (submission, withdrawal, decision, return to draft) is recorded in the audit trail with the actor and the time.
- A lecturer of the class returns an approved exam to draft. The earlier approval no longer counts; publication needs a new request and a new approval.
- Every request is kept with its decision and reason and is shown to the lecturers of the class and to the lead lecturer.
- The lead lecturer may decide an exam they wrote or an exam of a class they teach. Anyone else sees no request of the subject group and cannot decide it.

**Cancel an assessment (UC-43, no story).** BR4, BR16, BR20, BR21.
- The responsible lecturer cancels a draft, an approved exam or a published assessment, with a reason. An exam that is pending approval is first withdrawn or decided.
- Cancellation is final and deletes nothing. A cancelled assessment is not changed, published or submitted.
- For a published assessment: no new attempt starts, the students of the class are notified, and submitted attempts keep their responses and results.
- A cancellation is not refused because attempts are in progress; these attempts are cancelled (US-4.4).
- The audit trail shows who cancelled the assessment, when and why.
- Until UC-34 is built, a mistake in a published assessment is handled by cancelling it and publishing a new one.

**US-3.8 Replace a published assessment.** BR4, BR16, BR17, BR20, BR21. Moved to Sprint 3 on 22 Nov 2026.
- The outline is UC-34; the next version of this document gives the requirements.

### 4.2 Assessment participation (BP4)

**US-4.1 Rules and dates of my assessments.** BR1, BR2, BR5, BR6, BR23.
- A student sees the published assessments of the classes in which they have an active enrollment, with title, class, kind, opening and closing time, duration, attempts allowed, used and left, score rule and instructions.
- Attempts allowed is the attempt limit of the assessment in this version; Sprint 3 adds extra attempts granted to the student. Attempts used is every attempt the student ever started on it, also a cancelled one. Attempts left is the difference, never below 0.
- Each assessment is marked "Upcoming", "Open" or "Closed" by the server's time.
- "Start" is offered only for an open assessment with attempts left. "Resume" is offered whenever the student has an attempt in progress.
- Assessments that are drafts, pending approval, approved or cancelled are not listed. Assessments of other classes are not listed and their address answers "Not allowed".
- A student whose enrollment is no longer active still sees an assessment on which they have an attempt in progress, with "Resume".
- A student without any published assessment sees the message that no assessment is available yet.

**US-4.2 Start or resume an attempt.** BR1, BR2, BR4, BR5, BR6, BR7, BR12, BR17, BR20, BR23.
- A student starts an attempt on a published assessment of a class in which they have an active enrollment, while the class is active and the assessment is open.
- A start is refused, with the reason, before the opening time, at or after the closing time, when no attempts are left, when the enrollment is not active, when the assessment is cancelled and when the class is closed.
- A start is refused for a person who holds a permission on a question bank of the class's course. Lecturers and Admins cannot start an attempt.
- The start time is the server's time. The deadline is the earlier of start time plus duration and the closing time, and does not change afterwards.
- A student has at most one attempt in progress per assessment, also when several start requests arrive at the same moment. A start while an attempt is in progress opens that attempt; the number of used attempts does not change.
- Attempts are numbered 1, 2, 3 in the order they are started. Every attempt ever started counts as used, whatever its final state.
- The questions of an attempt, and the options of each single-choice and multiple-answers question, are shown in a shuffled order. The two options of a true/false question keep their order. The order is fixed for the whole attempt and each attempt has its own order.
- After a reload, a closed browser, a lost connection or a change of device, the student gets the same attempt: the same questions in the same order, every saved answer and the time left by the server's clock.
- The time left depends only on the deadline and the server's time, not on the clock of the device.
- The student never receives which option is correct, how many options are correct, the accepted answers, the matching rules or the feedback; during the attempt the student does not receive the lecturer's order either.
- When the enrollment stops being active during an attempt, the attempt continues until its deadline. No new attempt starts.
- A student opens only their own attempts. Any other attempt answers "Not allowed".

**US-4.3 Answers saved with confirmation.** BR4, BR7, BR12.
- Every change of an answer is sent to the server. The screen shows "Saving", "Saved" or "Not saved" at all times.
- "Saved" is shown only after the server confirmed that it stored the answer. The time of the last confirmed save is shown.
- A save is stored only while the attempt is in progress and the server time is not after its deadline. There is no grace period.
- An attempt holds at most one current answer per question: one option, one text of at most 1,000 characters, or the set of ticked options of a multiple-answers question.
- An unanswered question is valid. Removing an answer saves the question as unanswered.
- When changes of one answer arrive in the wrong order, the newest change is stored. A save that arrives twice is stored once.
- After a lost connection the answer stays on the screen with "Not saved" and is retried until it is confirmed or the attempt closes.
- A save that does not fit the question is refused and nothing is stored.
- The time left and the save status stay visible while the student scrolls or moves between questions.
- The browser asks for confirmation before the student leaves the page while an answer is "Saving" or "Not saved". An answer that was not saved is lost on a reload.
- With the attempt open in two tabs or on two devices, the last change of an answer is the stored one.
- Answers shown as "Saved" survive a reload, a change of device and a restart of the server.
- Only the student of an attempt saves into it or reads it.

**US-4.4 Submit and automatic submission.** BR4, BR7, BR10, BR12, BR20, BR23.
- The student submits the attempt after a dialog that shows the number of unanswered questions and the answers that are not saved.
- The attempt becomes submitted with the server's time. The student sees a confirmation with the state, the time and the number of answered questions, and gets one notification.
- An attempt is finalized exactly once. A repeated submission returns the same confirmation and creates no second notification.
- When the deadline passes, the system submits the answers saved until the deadline: at once when the exam screen is open, within 60 seconds in every other case. A submission by the student that arrives after the deadline is recorded as submitted automatically.
- When a submission, the automatic submission and saves happen at the same moment, every answer is either part of the finalized attempt or refused.
- After a stop of the server, every overdue attempt is finalized within 60 seconds of the restart.
- After the finalization the student sees the confirmation, not the questions, the answers or any mark.
- An attempt that ran while the enrollment was no longer active is finalized like any other. An audit entry and a notification to the responsible lecturer record it when the attempt is submitted.
- When the assessment is cancelled, every save into its attempts is refused, nothing is submitted, and the exam screen shows "This assessment was cancelled".
- The attempts in progress of a cancelled assessment are cancelled: at the student's next request, and within 60 seconds in every other case. An attempt whose time had just ended but that was not yet submitted automatically is cancelled with them.
- An attempt cancelled with its assessment keeps its saved answers, gets no confirmation and no result, and counts as used. The student gets the notification of the cancelled assessment and no separate one.

### 4.3 Automatic grading (BP5)

**US-5.1 Objective answers graded automatically.** BR8, BR11.
- Every attempt that is submitted or submitted automatically is graded without any action by a user. An attempt in progress or a cancelled attempt is not graded.
- The result exists within 60 seconds of the finalization, also when 30 attempts are finalized at the same moment, and within 60 seconds of the start after a stop of the server.
- For each question the system uses the answer key and the matching rules of the version that the assessment contains, whatever happened to the question in the bank afterwards.
- Each question receives its full marks or 0. There are no partial and no negative marks.
- Single choice and true/false: the full marks when the selected option is the correct option.
- Multiple answers: the full marks when the ticked options are exactly the correct options; 0 when a correct option is missing, a wrong option is ticked or nothing is ticked.
- Fill in the blank: the full marks when the text, after the rules of the version are applied, equals one of the accepted answers.
- "Ignore extra spaces" on: spaces at the beginning and the end are removed, and every run of spaces, tabs and line breaks counts as one space. Off: the texts are compared as typed.
- "Match case" off: upper and lower case are not distinguished. On: case matters.
- Two texts that show the same characters match, also when their accented letters were typed with different keyboards.
- An unanswered question receives 0. An attempt without any answer receives a result with the total 0.
- The result holds one mark for every question of the assessment, the version used for each, and a total that equals the sum of the marks without rounding error.
- The automatic result is version 1, in the state graded, produced by the system and not published. The student does not see it and gets no notification about it.
- Exactly one automatic result exists per attempt, also when grading is triggered several times or at the same moment.
- An automatic result and its marks are never changed or deleted. A correction is a new result version (Sprint 3).
- A total of 0 differs from "not graded" (no result exists) and from "cancelled" (the attempt is cancelled). The system never stores or shows 0 for an attempt that was not graded.
- The result of a cancelled attempt does not count. "Cancelled" is read from the attempt; the stored result stays as it was and no result is written in the state cancelled.
- Grading is independent of submission. A fault in grading does not make a submission fail; the attempt is graded at a later run, and the other attempts are graded meanwhile.
- Grading never writes the content of answers or answer keys to the logs.

## 5. Behaviour models

Five objects have a state that decides what users may do. The tables below state the allowed changes and who makes them; no other change of state exists. The state names are those of the feature specifications. Since 24 Nov 2026 four of the objects have a state machine diagram (State 4 to State 7, plan task 2.5), shown after each table; the diagrams and their notes are in [activity-state-diagram.md](../design/activity-state-diagram.md). A result has one state and no diagram.

**Question version (UC-28 to UC-30, UC-44).** An approved or retired version never changes its content. A question, not a version, is archived (UC-45, Sprint 3).

| From | To | Who | Condition |
|---|---|---|---|
| (new) | draft | Lecturer with the author permission | Every save of a question (UC-28, UC-29) |
| draft | approved | Lecturer with the manage permission | Not the author of the version (UC-30) |
| approved | retired | Lecturer with the manage permission | UC-44, Sprint 3 |

![State 4: question version](../design/images/state-4-phien-ban-cau-hoi.svg)

**Assessment (UC-31, UC-33, UC-35, UC-43).** Settings and questions change only in the state draft. Cancelled is final.

| From | To | Who | Condition |
|---|---|---|---|
| (new) | draft | Lecturer of the class | The class is not closed (UC-31) |
| draft | pending approval | Lecturer of the class | Midterm or final exam with a question, times and duration (UC-35) |
| pending approval | approved | Lead Lecturer | Approves the request |
| pending approval | draft | Lead Lecturer; Lecturer of the class | The lead lecturer rejects with a reason; a lecturer of the class withdraws |
| approved | draft | Lecturer of the class | Returns the exam to draft; a new approval is needed |
| draft | published | Responsible Lecturer | Not an exam; the configuration is complete (UC-33) |
| approved | published | Responsible Lecturer | Exam with a recorded window; the configuration is complete (UC-33) |
| draft, approved, published | cancelled | Responsible Lecturer | With a reason (UC-43); in Sprint 3 also when the replacement of a published assessment is published (UC-34) |

![State 5: assessment](../design/images/state-5-de-kiem-tra.svg)

**Approval request (UC-35).** Each submission creates one request in the state pending. The lead lecturer changes it to approved or rejected; a rejection has a reason; a decided request never changes. A pending request whose exam was withdrawn is shown as withdrawn and cannot be decided; it is used again when the exam is submitted again.

![State 6: approval request](../design/images/state-6-yeu-cau-duyet-de.svg)

**Attempt (UC-37 to UC-41, UC-43).** A finalized attempt does not change in this version; the cancellation of a single attempt by an exception is Sprint 3.

| From | To | Who | Condition |
|---|---|---|---|
| (new) | in progress | Student | Start inside the opening hours, with attempts left (UC-37) |
| in progress | submitted | Student | The submission arrives before the deadline (UC-40) |
| in progress | submitted automatically | Scheduler | The deadline has passed (UC-41); also a submission of the student that arrives after the deadline |
| in progress | cancelled | System | The assessment was cancelled (UC-43) |

![State 7: attempt](../design/images/state-7-luot-lam-bai.svg)

**Result (UC-42).** A finalized attempt has no result until it is graded and then exactly one automatic result in the state graded. "Not graded" means that no result exists; it is never shown as 0.

**Sequence 4, prepare and publish an assessment (UC-31, UC-33).** A lecturer of the class creates a draft and adds questions; the responsible lecturer publishes it. The system checks the teaching assignment, the configuration and, for a midterm or final exam, the approval of the lead lecturer; publication fixes the questions. Since 24 Nov 2026 the diagram follows the design of feature 006: the service checks who may act (class and bank permission), the database decides the rules and names the one that fails, and the students are notified through the notification service.

![Sequence 4: prepare and publish an assessment](../design/images/sequence-4-soan-va-cong-bo-de.svg)

**Sequence 5, take and submit an attempt (UC-37 to UC-42).** The server keeps the deadline, confirms every save, finalizes the attempt once and submits overdue attempts on a timer; a change of enrollment does not end an attempt in progress. Since 23 Nov 2026 the diagram draws grading as a job of its own, started by the scheduler every 10 seconds and separate from the submission (US-5.1).

![Sequence 5: take and submit an attempt](../design/images/sequence-5-lam-bai-va-nop-bai.svg)

## 6. User interface

Interface requirements are given as designs, not as text. The sketches of version 1 cover the Sprint 1 screens only; the designs of the screens below are made with plan task 2.4. The screens of Sprint 2 are:

| Screen | Role | Use cases |
|---|---|---|
| Question banks and their grants | Admin | UC-26, UC-27 |
| Question banks (my banks) and the questions of a bank | Lecturer | UC-27, UC-28 |
| Question editor | Lecturer | UC-28, UC-29 |
| Question with its versions | Lecturer | UC-29, UC-30 |
| Assessments of a class | Lecturer | UC-31 |
| Assessment editor (settings, questions, totals, approval history) | Lecturer | UC-31, UC-33, UC-35, UC-43 |
| Exam approvals and review of an exam | Lead Lecturer | UC-35 |
| Exams of a class and their windows | Admin | UC-32 |
| Assessments (my assessments) | Student | UC-36, UC-37, UC-38 |
| Exam screen and confirmation | Student | UC-37, UC-38, UC-39, UC-40 |

UC-41 and UC-42 have no screen of their own; the confirmation of UC-41 is shown on the exam screen. The interface language is English. The exam screen always shows the time left and the save status (NFR8).

## 7. Non-functional requirements

NFR1–NFR12 of the System-wide Requirements Outline apply. For this version the relevant ones, with the numbers the sources give, are:

| Requirement | In this version |
|---|---|
| NFR1 Performance | With 30 students taking the same assessment at the same time, 95 % of answer saves are confirmed within 1 second. Ordinary pages load within 3 seconds. |
| NFR2 Reliability | No answer shown as "Saved" is missing after a reload, a reconnection or a restart of the server. |
| NFR3 Timing | No save is accepted after a deadline. An overdue attempt is finalized within 60 seconds of its deadline, and within 60 seconds of the restart after a stop of the server. |
| NFR4 Correctness | An attempt is finalized exactly once, also when the student submits while the time ends. |
| NFR5 Security | Every request is checked on the server for role, teaching assignment or lead-lecturer designation, bank permission and the state of the object. Hiding a button is not enough. |
| NFR6 Privacy | No student receives an answer key or the attempt of another student. No Admin receives a question or an answer key. |
| NFR7 Auditability | Grants and revocations, publication, the steps of the approval, the exam window and cancellation are recorded with actor and time and, where a value changes, the old and new values. |
| NFR8 Usability | The time left and the save status are visible at every moment of an attempt in current Chrome, Edge and Firefox on a laptop screen; the smallest size that is checked is 1366 × 768 pixels. After a reload the student is back on the questions within 5 seconds. |
| NFR11 Maintainability | Every business rule of this version has an automated test. |

Automatic grading adds one bound: a finalized attempt has its result within 60 seconds, also when 30 attempts are finalized together (US-5.1).

## 8. Data

The entities of this version are the question bank, the bank grant, the question, the question version, the question option, the accepted answer, the assessment with its exam window, the assessment item, the assessment approval, the attempt, the response, the result and the result item mark. Notifications and audit entries are written by this version. See ERD 2 to ERD 6 and the matching schemas of the Database Design. The question type multiple answers needs a requested change of the database, SCR-1, which lets a version of that type and a response with several ticked options be stored.

## 9. Decisions and remaining assumptions

Decisions of the Product Owner, the Scrum Master and the Tech Lead that shaped this version, with their date. They are recorded in the Business Rules and in the sections "Decisions of ..." of the four feature specifications.

1. 12 Nov 2026: only midterm and final exams are approved, by the lead lecturer of the subject group.
2. 12 Nov 2026: an Admin creates a bank; a question version is approved by a lecturer other than its author.
3. 12 Nov 2026: a cancelled attempt counts as a used attempt.
4. 12 Nov 2026: when an enrollment stops being active, a running attempt continues to its deadline and no new attempt starts.
5. 12 Nov 2026: 30 students at once is the acceptance target; 150 to 200 is a stretch goal.
6. 13 Nov 2026: US-3.5, US-3.7 and US-4.1 are Must.
7. 13 Nov 2026: a lecturer with the manage permission on a bank may also grant and revoke permissions on it.
8. 13 Nov 2026: submitting only finalizes the attempt; grading runs separately.
9. 13 Nov 2026: a closed class is read-only for everything new; recorded under BR16 on 22 Nov 2026.
10. 14 Nov 2026: the bank permissions are cumulative: manage includes author, author includes use.
11. 14 Nov 2026: every save of a question creates a new version; a draft is not edited in place and not deleted.
12. 14 Nov 2026: the type of a question is fixed when it is created; multiple answers is a fourth type; to change a type, a new question is created and the old one archived.
13. 14 Nov 2026: a reviewer approves a version or leaves it a draft; there is no reject.
14. 14 Nov 2026: a lecturer with the use permission sees the answer key of approved versions.
15. 14 Nov 2026: a grant is refused for an active student of the course, and an attempt is refused for a holder of a bank permission in the course; an existing grant is not revoked at enrollment.
16. 14 Nov 2026: a midterm or final exam has exactly one attempt; for a practice assessment the lecturer sets the number of attempts and the highest score counts.
17. 14 Nov 2026: supporting lecturers prepare drafts, submit exams and return approved exams to draft; only the responsible lecturer publishes, replaces and cancels.
18. 14 Nov 2026: nothing of a published assessment is edited, not even the title or the times.
19. 14 Nov 2026: a lecturer of the class may withdraw an exam that waits for approval; the lead lecturer may approve an exam they wrote.
20. 14 Nov 2026: the questions of a draft can be reordered; students see questions and options in a shuffled order that is fixed per attempt.
21. 14 Nov 2026: cancelling a published assessment cancels its attempts in progress; publishing a replacement cancels the original in the same step. Cancellation is UC-43 and has no function code of its own.
22. 14 Nov 2026: an attempt that ran after the enrollment stopped being active is recorded for the responsible lecturer when it is finalized, as an audit entry and a notification.
23. 14 Nov 2026: there is no grace period after the deadline; answers that were not saved are lost on a reload and the page warns before the student leaves.
24. 14 Nov 2026: after submitting, the student sees only the confirmation until the result is published.
25. 14 Nov 2026: a question receives its full marks or 0; the rules for extra spaces and accented letters are those of US-5.1.
26. 14 Nov 2026: the result of a cancelled attempt does not count; recorded under BR8 on 22 Nov 2026.
27. 14 Nov 2026: grading has no screen in Sprint 2; the list of results stays in Sprint 3.
28. 22 Nov 2026: the condition under which the type multiple answers is built in Sprint 2 (section 2, Constraints).
29. 22 Nov 2026: UC-34, UC-44 and UC-45 move to Sprint 3.
30. 22 Nov 2026: "delete the old question" is done as archiving; the author permission is enough; an archived question is not restored.
31. 22 Nov 2026: a multiple-answers question has 2 to 5 options and an all-or-nothing mark.
32. 22 Nov 2026: every assessed activity has exactly one attempt; a practice run is a separate practice assessment; the score rule of an assessed activity stays the lecturer's choice.
33. 22 Nov 2026: the lead lecturer reads the answer keys of an exam submitted to them, also without a teaching assignment or a bank permission; the lead lecturer is not notified of a withdrawal.
34. 22 Nov 2026: questions and options are both shuffled, for every assessment and without a switch; an attempt whose time had just ended is cancelled with its assessment; the student gets no separate notification for the attempt.
35. 22 Nov 2026: an automatic result exists within 60 seconds, also when 30 attempts are finalized together.
36. 22 Nov 2026: an accepted answer of white space only is refused.
37. 22 Nov 2026: no feature of Sprint 2 is coded before this document gives the use cases their codes.

Changes to version 1. Later decisions changed or extended these statements of version 1:

1. Section 2 of version 1 says that no rule locks an account after failed sign-ins. Since 19 Nov 2026 the local sign-in of an e-mail is locked for 15 minutes after 5 failed attempts within 15 minutes, also for an e-mail without an account (BR22).
2. Section 9, decision 9 of version 1 (an Admin cannot suspend the own account or revoke the own Admin role) still holds. Added on 19 Nov 2026: at least one active Admin always remains, so the last active Admin cannot be suspended and cannot lose the Admin role, also when two Admins act on each other at the same moment (BR1).
3. UC-20 and UC-21 of version 1 do not say what a new password does to the sessions of an account. Since 19 Nov 2026 a password reset ends the sessions of the account, and a password change ends its other sessions (BR22).

Still open:

1. The database change for the type multiple answers (section 8, SCR-1) was made on 24 Nov 2026; features 005, 007 and 008 build the type after it.
2. The diagrams of this version (plan task 2.5) are drawn: Use Case Diagram 2 and Sequence 5 were brought in line on 23 Nov 2026; the state diagrams State 4 to State 7, Sequence 4 and Class Diagram 2 on 24 Nov 2026 (section 5). With the database change of item 1, ERD 2, ERD 4, the relational schemas 2 and 4 and Class Diagram 3 show the selected options of a multiple-answers response. Still open in the diagrams: a class diagram of the solution classes of Sprint 2.
3. The designs of the screens of section 6 belong to plan task 2.4.

Still an assumption:

1. The text limits, the 2 to 10 options of a single-choice question and the 1 to 20 accepted answers are chosen by the feature specification.
2. A fill-in-the-blank question has one blank.
3. Lecturers of the class read the answer keys of the class's assessments without a bank permission.
4. Any draft version can be approved, not only the newest, and several versions of one question can be approved at the same time.
5. A lecturer creates the draft midterm or final exam before the Admin records its window.
