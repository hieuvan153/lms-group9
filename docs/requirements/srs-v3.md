# Software Requirements Specification, version 3

Online Learning & Assessment System (LMS), Group 9. Version 3 adds the Sprint 3 scope and completes the requirements of the release: exceptions for single students (BP4, F4.5), results after grading (BP5, F5.2 to F5.9: review of class results, publication, release of responses and answers, export, own results, review requests, score corrections, regrading), progress and notifications (BP6, F6.1 to F6.4), the audit log and backup and restore (BP7, F7.5 and F7.6), and the three use cases that moved from Sprint 2 (replace a published assessment, retire a question version, archive a question). It does not repeat the earlier versions: [version 1](srs-v1.md) stays valid for the Sprint 1 scope and [version 2](srs-v2.md) for the Sprint 2 scope, with the changes listed in section 9. Section 10 shows where each function of the release is specified.

**Status.** Written as a draft on 1 Dec 2026, before Sprint 3 starts, from the feature specifications 009 to 012 and the three moved stories of 005 and 006 as they were checked against the Sprint 2 code on that day. Revised on 5 Dec 2026 with the answers of the Product Owner and the Tech Lead to the 38 questions of section G of `Questions_Human.md` (section 9, decisions 42 to 52). Accepted by the Product Owner on 5 Dec 2026, ahead of plan task 3.3 (decision 53). It becomes the baseline of Sprint 3 when it is merged to `main` and the Tech Lead sets the tag `srs-v3` there; from then on the code of features 009 to 012 may start (decision 42). What is still open or still an assumption is listed at the end of section 9.

## 1. Introduction

**Purpose.** The same as in version 1: state what the system must do so the team can design, build and test it, and so the result can be accepted against it.

**Product scope of this version.** After an attempt is graded, the lecturers of the class check the results, and the responsible lecturer publishes them; only then does a student see the own marks. The responsible lecturer can release the students' responses and the correct answers in two further steps, and export the published scores of the class. A student can ask for a review of a published result within 7 days; the responsible lecturer decides it and, when the request is accepted, corrects the score. When an answer key was wrong, the responsible lecturer regrades the question for all attempts. For a single student the responsible lecturer records a time extension, an extra attempt or the cancellation of an attempt. Users are told in the application what changed in their classes, students see their progress and are reminded before an assessment closes, and lecturers post announcements and see who has not submitted. An Admin reads the audit log, starts backups, and restores the data with a written procedure. A lecturer replaces a published assessment by a corrected one, takes a question version out of use, and archives a question.

**Definitions, question bank and assessment (additions to version 2).** Retired version: an approved question version that a lecturer with the manage permission took out of use; it is no longer offered when questions are selected, it stays readable, and an assessment that already contains it keeps it; retired is the last state of a version. Archived question: a question that a lecturer with the author or manage permission took out of use; it is kept with all its versions, is listed in its bank only with the filter "Archived", is not offered for new assessments, takes no new version and no approval, and is never restored or deleted. Replacement: a new assessment of the same class that is linked to a published assessment and starts as a draft with its settings and questions; it follows the rules of every assessment. Original: the published assessment that a replacement is linked to; an original has at most one replacement. Question left out: a question of the original that is not copied into the replacement, because its version was retired after the original was published.

**Definitions, exceptions.** Exception: a decision of the responsible lecturer for one student in one published assessment, with a reason; it is a time extension, an extra attempt or a cancellation, and it cannot be changed or deleted. Time extension: a number of minutes added to the deadline of the student's attempt in progress or, when there is none, of the student's next attempt of that assessment. Extra attempt: one more attempt for the student, with a score rule; it may replace an earlier submitted attempt and may have a time window of its own. Make-up window: the time window of an extra attempt, inside which the student may start although the assessment is closed. Replaced attempt: a submitted attempt that an extra attempt replaces; it no longer counts toward the score. Cancellation: the decision that one attempt does not count; the attempt becomes cancelled and still counts as a used attempt.

**Definitions, results after grading.** Current result: the newest version of the result of an attempt. Published result: a result version that the responsible lecturer has published; the publisher and the server time are recorded once and never change. Publication: the action of the responsible lecturer that publishes, for one assessment, every current result of a finalized attempt that is not yet published. Attempt that counts: the attempt whose score the score rule selects for one student and one assessment (the highest for a practice assessment); a cancelled attempt and an attempt replaced by an extra attempt never count. Class figures: the number of students with a score, the average, the highest and the lowest score of one assessment, counting for each student the score of the attempt that counts. Release of responses: the action of the responsible lecturer after which each student sees, in their own published result, the questions, the options and the answers they gave. Release of answers: the action after which each student also sees the correct answers, the mark of each question and the explanations. Visibility level: what a student sees of a published result: marks (the total only), responses, or answers. "Not graded": a finalized attempt without a result; it is never shown as 0. "Cancelled": read from the attempt; the result of a cancelled attempt does not count and is shown without marks. Class results file: a spreadsheet file (.xlsx) with one row per student of the class and one column per published assessment.

**Definitions, review and correction.** Review request: the request of a student to have one of their own published results checked, for the whole result or for one question, with a reason; its state is open, accepted or rejected. Target: the whole result of an attempt, or one question of it; at most one request is open per target. Review period: the time in which a student may send a review request for an attempt; exactly 7 × 24 hours from the first publication of a result of that attempt, by the server time. First publication: the earliest publication among the result versions of an attempt; it never changes. Decision: the answer of the responsible lecturer to a review request, accepted or rejected, with a note; a decision is final. Correction: a new version of a result with changed marks, a reason, its author and the time; earlier versions are kept. A result is corrected only through an accepted review request or a regrading.

**Definitions, regrading.** Regrading decision: the decision of the responsible lecturer to mark one question of a published assessment again with a corrected version of that question, with a reason; it cannot be changed or deleted. Corrected version: a newer, approved version of the same question, with the same type and, for a question with options, the same number of options. Version in use: the version with which a question of an assessment is marked now; the delivered version, or the corrected version of the latest regrading decision for that question. Delivered content: the text and the options of the question as the students saw them; a regrading never changes it.

**Definitions, notifications and progress.** Notification: one message in the application for one user, about a business event or a class announcement; it is unread until its recipient marks it as read, and read state is kept per recipient. Business event: something that happened to a class, a material, an assessment, an attempt or a result and that a user must learn of (BR20). Unread count: the number of unread notifications of the signed-in user, shown beside the notification symbol on every page. Announcement: a message with a title and a text that a lecturer of a class posts to the class; it is never changed or removed. Deadline reminder: one notification per assessment for the students who have not submitted, created when 24 hours or less remain before the assessment closes. Affected users: the recipients of a notification; for a class event, the students with an active enrollment in the class. Progress: for one student and one class, the published assessments with a state each: "Submitted" (at least one finalized attempt), "In progress" (an attempt is running and none is finalized), "Missing" (the closing time has passed without a finalized attempt), "Open" (open now, with no attempt finalized or running) or "Upcoming" (not open yet). "Open" and "Upcoming" mean the same as on the page "Assessments". Participation: for one published assessment of a class, the numbers of students with an active enrollment who have submitted, who have an attempt in progress and who have not submitted.

**Definitions, audit and backup.** An **audit entry** is the record of one change: who made it (the actor), when, which action, the kind and identifier of the changed record, its old and new values, the reason when the change has one, and the network address the change came from. An entry that the system writes without a signed-in user has no actor and is shown with the actor "System". The **audit log** is the list of all audit entries; entries are only added, never changed or removed. The **kind of change** of an entry is one of the seven areas of the list of audited changes (section 4.5): Accounts and roles; Enrollment and teaching; Publication of materials; Question banks; Assessments; Results; Operations. An entry belongs to the area of its change, not to the kind of record it names: "results published" belongs to Results, and the archiving of a question belongs to Question banks. A **backup** is a copy of the whole database and of all uploaded material files, taken at one time and stored under one name made of that date and time in the **backup folder** of the server machine, outside the storage that the system manages itself. A **restore** replaces the current data and files by those of one backup. The **restore procedure** is the written list of steps, with one script, that the person who operates the server machine follows there; in the team's setup that person holds the Admin role. The **safety copy** is the database as it was just before a restore, kept beside the backups.

**References.** [SRS version 1](srs-v1.md) and [SRS version 2](srs-v2.md), Business Rules BR1–BR23 ([business-rules.md](business-rules.md)), [Product Backlog](product-backlog.md) (US-3.8, US-4.5, US-5.2 to US-5.9, US-6.1 to US-6.4, US-7.5, US-7.6), [System-wide Requirements Outline](requirements-outline.md) (BP3 to BP7, F3.2, F3.3, F3.7, F4.5, F5.2 to F7.6, NFR1–NFR12), the feature specifications [result publishing and export](../../specs/009-result-publishing/spec.md), [review requests, regrading and exceptions](../../specs/010-review-regrade-exceptions/spec.md), [notifications and progress](../../specs/011-notifications-progress/spec.md), [audit log and backup](../../specs/012-audit-backup/spec.md), [question bank](../../specs/005-question-bank/spec.md) (stories 4 and 5) and [assessment setup](../../specs/006-assessment-setup/spec.md) (story 5), [Use Case Diagrams 1 to 3](../design/use-case.md), [Sequence Diagram 6](../design/sequence-diagram.md), Class Diagram 3, ERD 5 and ERD 6 and the Database Design, [System Architecture](../architecture/architecture.md), the [test report of Sprint 2](../testing/test-report-sprint-2.md). The acceptance criteria and the trace from each rule to its tests are kept in the feature specifications, not here.

## 2. Overall description

**Users.** Student, Lecturer and Admin, as in versions 1 and 2, with the same designations. The responsible lecturer of a class publishes results, releases responses and answers, exports results, decides review requests, regrades and records exceptions; supporting lecturers read the results and the requests of the class. Any lecturer of the class posts announcements and reads the participation of the class. A student sees only the own results, requests, progress and notifications. An Admin reads the audit log and makes backups; the Admin role alone still shows no question, answer key, response, mark or grading. The restore is done by the person who operates the server machine; in the team's setup that person holds the Admin role. Scheduler is the system timer: in this version it also creates the deadline reminders.

**Environment.** As in versions 1 and 2. The server clock decides every time of this version: the publication of a result, the review period, a time extension, a make-up window, the moment a reminder is due and the time shown on a backup. A class of about 30 students with a handful of assessments is the size the figures of section 7 are stated for. A backup is stored in a folder of the server machine, outside the storage that the system manages itself.

**Constraints.** A publication of results is never withdrawn and a release is never taken back. A result is never edited: a correction is a new version, and the earlier versions stay readable. A score is corrected only through an accepted review request or a regrading. A decision on a review request, a regrading decision and an exception are final: none is changed or deleted. A student cannot withdraw a review request. An announcement is not edited and not removed; a notification is not deleted and not set back to unread. The application sends no e-mail and no message outside the application. An audit entry is only added, never changed or removed, and holds no password, mark, answer key or response. A restore is not a function of the application: it is a written procedure with one script, run on the server machine, and the application is stopped while the data is replaced. The system deletes no backup. A retired version and an archived question are not restored. In a closed class nothing new is published, released or posted, and no time extension or extra attempt is recorded; what was published stays readable, and review requests inside the review period, score corrections, regrading and the cancellation of an attempt stay possible. Not in the release: essay questions, AI assistance, integrity monitoring (BR9 and BR14 have the status "Later"), e-mail, and a restore from inside the application.

## 3. Use cases in this version

### 3.1 Use case diagrams and list

The use cases of this version are on three diagrams. Use Case Diagram 3 shows results, progress and notifications. Use Case Diagram 2 (version 2) shows "Replace published assessment", "Retire question version", "Archive question" and "Record assessment exception". Use Case Diagram 1 (version 1) shows "View audit log", "Back up data" and "Restore data". The naming rules are those of version 1. The codes continue version 2, which ends at UC-45.

![Use Case 3: results, progress and notifications](../design/images/use-case-3-ket-qua-va-thong-bao.svg)

Actors. User is the general actor that Student, Lecturer and Admin specialize; it carries the use cases open to all three (UC-59, UC-60). Responsible Lecturer specializes Lecturer; it is a designation, not a role. "Lecturer of the class" is a lecturer with a current teaching assignment in the class, responsible or supporting. Scheduler is a secondary actor: the system timer that starts UC-62. UC-54 and UC-61 have no actor of their own: UC-54 extends UC-53 when a review is accepted and is included by UC-55; UC-61 is included by every use case that changes something a user must learn of (the list is in its specification).

| Code | Use case | Actors | Function | Stories |
|---|---|---|---|---|
| UC-23 | View audit log | Admin | F7.5 | US-7.5 |
| UC-24 | Back up data | Admin | F7.6 | US-7.6 |
| UC-25 | Restore data | Admin, as the person who operates the server machine | F7.6 | US-7.6 |
| UC-34 | Replace published assessment | Responsible Lecturer | F3.7 | US-3.8 |
| UC-44 | Retire question version | Lecturer with the manage permission | F3.3 | none |
| UC-45 | Archive question | Lecturer with the author permission | F3.2 | none |
| UC-46 | Record assessment exception | Responsible Lecturer | F4.5 | US-4.5 |
| UC-47 | Review class results | Lecturer of the class | F5.2 | US-5.2 |
| UC-48 | Publish results | Responsible Lecturer | F5.3 | US-5.3 |
| UC-49 | Release responses and answers | Responsible Lecturer | F5.4 | US-5.4 |
| UC-50 | Export class results | Responsible Lecturer | F5.5 | US-5.5 |
| UC-51 | View own published results | Student | F5.6 | US-5.6 |
| UC-52 | Request result review | Student | F5.7 | US-5.7 |
| UC-53 | Decide review request | Responsible Lecturer | F5.8 | US-5.8 |
| UC-54 | Correct score | none (extends UC-53; included by UC-55) | F5.8, F5.9 | US-5.8, US-5.9 |
| UC-55 | Regrade after answer-key correction | Responsible Lecturer | F5.9 | US-5.9 |
| UC-56 | View own progress | Student | F6.1 | US-6.1 |
| UC-57 | View class statistics | Lecturer of the class | F6.2 | US-6.2 |
| UC-58 | Post announcement | Lecturer of the class | F6.3 | US-6.3 |
| UC-59 | View notifications | User (Student, Lecturer, Admin) | F6.4 | US-6.4 |
| UC-60 | Mark notification as read | User (Student, Lecturer, Admin) | F6.4 | US-6.4 |
| UC-61 | Notify affected users | none (included) | none; BR20 | US-6.4 |
| UC-62 | Send deadline reminder | Scheduler (time) | F6.4 | US-6.4 |
| UC-63 | View class announcements | Student; Lecturer of the class | F6.3 | US-6.3 |

UC-23 to UC-25 keep the codes of version 1, and UC-34, UC-44 and UC-45 the codes of version 2; this version gives them their full specification. UC-46 to UC-61 are new codes for use cases that the diagrams already show. UC-62 and UC-63 are added by this version: UC-62 comes from the decision of 14 Nov 2026 that students are reminded before an assessment closes, and is started by time like UC-41; UC-63 is the reading side of UC-58, which has other actors and other refusals. Both were drawn on Use Case Diagram 3 on 1 Dec 2026, and the Product Owner took the two codes on 5 Dec 2026 (section 9, decision 51).

UC-49 is named "Release responses and answers" since 5 Dec 2026 (it was "Release correct answers" on the diagram until then; G8). It covers two separate actions of the responsible lecturer: the release of the students' responses and the release of the correct answers (BR10). UC-57 keeps the name "View class statistics"; it shows the participation of the class (who has submitted). The statistics of marks are part of UC-47.

### 3.2 Stories and function codes

Story numbers come from the Product Backlog and function codes (F) from the App Functionalities list; the two numberings are independent. This table states the mapping for this version.

| Story | Function codes | Use cases |
|---|---|---|
| US-3.8 Replace a published assessment | F3.7 | UC-34 |
| Retire a question version (no story) | F3.3 | UC-44 |
| Archive a question (no story) | F3.2 | UC-45 |
| US-4.5 Time extension, extra attempt, cancellation | F4.5 | UC-46 |
| US-5.2 Review the responses and results of a class | F5.2 | UC-47 |
| US-5.3 Publish results | F5.3 | UC-48 |
| US-5.4 Release responses and answers separately from marks | F5.4 | UC-49 |
| US-5.5 Export class results to Excel | F5.5 | UC-50 |
| US-5.6 See my own published results | F5.6 | UC-51 |
| US-5.7 Request a review of a result | F5.7 | UC-52 |
| US-5.8 Decide a review request and correct the score | F5.8 | UC-53, UC-54 |
| US-5.9 Regrade after an answer-key correction | F5.9 | UC-55, UC-54 |
| US-6.1 Own progress and deadlines | F6.1 | UC-56 |
| US-6.2 Participation statistics of a class | F6.2 | UC-57 |
| US-6.3 Class announcement | F6.3 | UC-58, UC-63 |
| US-6.4 In-app notifications with read state | F6.4 | UC-59, UC-60, UC-61, UC-62 |
| US-7.5 Read the audit log | F7.5 | UC-23 |
| US-7.6 Back up and restore the data | F7.6 | UC-24, UC-25 |

US-3.8 was moved from Sprint 2 on 22 Nov 2026, together with the two use cases without a story. UC-61 serves US-6.4 and, through the use cases that include it, the stories whose "Done when" says that users are notified (US-5.3, US-5.8, US-5.9, US-4.5, US-6.3). US-7.3 (access control) of version 1 stays the check behind the preconditions and the "Not allowed" exceptions of every use case.

### 3.3 Use case specifications

One table per use case, in the format of versions 1 and 2: goal, actors, trigger, preconditions, postconditions, the basic flow as numbered steps of the actor and the system, the alternative flows and the exceptions. An alternative flow still reaches the goal; an exception ends the use case without reaching it. The label of an alternative flow or exception starts with the number of the basic-flow step at which it leaves the basic flow. "Not allowed" means that the request is refused without showing whether the resource exists. "Refuses" means that the system gives the reason and changes nothing. The tables are in the order of their codes. The tables of UC-23, UC-24 and UC-25 replace the short tables of version 1, and those of UC-34, UC-44 and UC-45 replace the outlines of version 2. The acceptance criteria of each use case are the bullets of its stories in section 4.

| UC-23 | View audit log (F7.5) |
|---|---|
| Goal | Let an Admin see who changed what and when. |
| Actors | Admin |
| Trigger | An Admin has to check a change. |
| Preconditions | The actor is signed in as an Admin. |
| Postconditions | Nothing changes. Reading the log writes no entry. No entry can be edited or deleted, by anyone. |
| Basic flow | 1. Admin: opens the audit log.<br>2. System: lists the entries, newest first, in pages of 20. Each entry shows the time, the actor (name and e-mail, or "System"), the action, the kind and identifier of the changed record, the old and new values, and the reason when one was recorded.<br>3. Admin: filters by period (start and end date), by actor (part of the name or e-mail), by kind of change (one of the seven areas of section 4.5), or by several of them.<br>4. System: shows the entries that match all the filters. |
| Alternative flows | 2a. No entry exists yet: the system shows the text "No entries yet."<br>3a. No entry matches: the system shows an empty list with the text "No entries match." |
| Exceptions | 1a. The actor is not an Admin: the system answers "Not allowed" and shows no entry.<br>3b. The start date is after the end date: the system refuses the filter in the form. |

| UC-24 | Back up data (F7.6) |
|---|---|
| Goal | Keep a copy of the data from which the system can be restored. |
| Actors | Admin |
| Trigger | An Admin starts a backup: before a demo, before a change of the database structure, or on request. |
| Preconditions | The actor is signed in as an Admin. |
| Postconditions | A new backup exists under a name made of its date and time. It holds the whole database and all uploaded material files; the database was copied first. The backup is in the list and the change is in the audit trail, with the Admin as actor. Earlier backups are unchanged. The system kept running during the backup. The backup stays until a person removes it by hand; a copy to another machine is made by hand. |
| Basic flow | 1. Admin: opens the page "Backups" and starts a backup.<br>2. System: copies the database, then the material files, stores both under one name and records the backup in the audit log.<br>3. System: shows the backup first in the list, with its name, its time, who started it and the sizes of the two copies. |
| Alternative flows | 1b. The Admin only opens the page: the system lists the backups made so far, newest first, also those made before a restore, and shows the restore procedure (UC-25). |
| Exceptions | 1a. The actor is not an Admin: the system answers "Not allowed".<br>2a. The backup cannot be completed, for example because the backup folder cannot be written: the system reports the error; earlier backups are unchanged; no incomplete backup appears in the list and no entry is written.<br>2b. Another backup is running: the system refuses and gives the reason. |

| UC-25 | Restore data (F7.6) |
|---|---|
| Goal | Bring the system back to the state of a backup. |
| Actors | Admin, as the person who operates the server machine |
| Trigger | Data was lost or damaged, or the restore test before the demo is due. |
| Preconditions | The actor has access to the server machine and follows the written restore procedure. The chosen backup is in the backup folder. No sign-in to the application is needed. |
| Postconditions | The data and the material files are those of the chosen backup; changes made after it are gone, also the audit entries written after it. The application runs again. A safety copy of the data as it was just before the restore lies beside the backups. The audit log has one entry "restore performed" that names the backup, with the actor "System". Backups made after the chosen one are still in the backup folder and in the list. |
| Basic flow | 1. Admin: on the server machine, starts the restore with the name of a backup and confirms by typing that name again.<br>2. System: checks that the backup can be read, stops the application, stores the safety copy, replaces the database and the material files by those of the backup, records the restore in the audit log and starts the application.<br>3. System: reports that the restore is complete and names the three checks.<br>4. Admin: signs in, opens a material and opens a published result. |
| Alternative flows | 1b. The restore is made on a second machine with a fresh installation of the same version: the Admin first copies the backup into the backup folder of that machine by hand; the flow continues at step 1 and gives a working system there. |
| Exceptions | 1a. The Admin does not confirm, or types another name: nothing changes.<br>2a. The backup does not exist or cannot be read: the system stops before anything is replaced and keeps the current data.<br>2b. The safety copy cannot be stored: the system starts the application again with the current data and replaces nothing.<br>2c. The restore fails after the replacement has begun: the system stops, names the safety copy and says how to restore it. |

| UC-34 | Replace published assessment (F3.7) |
|---|---|
| Goal | Correct a mistake in a published assessment without touching the attempts already made. |
| Actors | Responsible Lecturer |
| Trigger | A published assessment contains a mistake. |
| Preconditions | The actor is signed in as the current responsible lecturer of the class. The class is not closed. The assessment is published and has no replacement yet. |
| Postconditions | A new draft exists in the same class, linked to the original, with the original's settings and those of its questions whose version is still approved. Its creation is in the audit trail. The original and its attempts are unchanged until the replacement is published. When the replacement is published, the original is cancelled in the same step, so students never see two live versions. Attempts in progress on the original are cancelled, with their saved answers kept and without a result. Submitted attempts and results stay with the original. The students of the class are notified. The audit trail shows the publication of the replacement and the cancellation of the original. |
| Basic flow | 1. Responsible Lecturer: opens a published assessment and chooses to replace it.<br>2. System: asks for a confirmation that states the consequence: a new draft is created, the current assessment stays open until the replacement is published, and it is then cancelled together with the attempts in progress on it.<br>3. Responsible Lecturer: confirms.<br>4. System: checks that the actor is the responsible lecturer, that the class is not closed, that the assessment is published and that it has no replacement.<br>5. System: creates a draft in the same class, linked to the original, with the original's title, instructions, kind, purpose, opening and closing time, duration, attempt limit, score rule and exam window, and with its questions, their order and their marks.<br>6. System: records the creation in the audit trail and opens the draft. The draft names the assessment it replaces; the original names its replacement.<br>7. Responsible Lecturer: corrects the draft (UC-31).<br>8. Responsible Lecturer: publishes the replacement (UC-33).<br>9. System: publishes the replacement and cancels the original in the same step, with a reason that says it was replaced.<br>10. System: notifies every student with an active enrollment in the class.<br>11. System: cancels each attempt in progress on the original, as in UC-43: at the student's next request, and within 60 seconds in every other case. |
| Alternative flows | 5a. A question of the original has a version that was retired since: the question is not copied, and the system tells the lecturer which questions were left out.<br>5b. A question of the original was archived since: it is still copied.<br>8a. The replacement is a midterm or final exam: it needs its own approval by the lead lecturer first (UC-35); the window of the original is copied.<br>9a. The original was cancelled directly (UC-43) before the replacement is published: the replacement is published; the original stays cancelled with its first reason.<br>11a. An attempt on the original was submitted before the publication: it stays as it is, with its result. |
| Exceptions | 4a. The actor is a supporting lecturer, a lecturer of another class, a student or an Admin: the system answers "Not allowed" and changes nothing.<br>4b. The class is closed: the system refuses (decided 5 Dec 2026, G21; section 9, decision 52).<br>4c. The assessment is a draft, pending approval, approved or cancelled: the system refuses; a draft is simply edited.<br>4d. The assessment already has a replacement: the system refuses, and the existing replacement is opened instead.<br>7a. The lecturer cancels the replacement draft (UC-43): the original stays published and cannot be replaced a second time.<br>8b. The replacement cannot be published (UC-33, exceptions): the original stays published. |

| UC-44 | Retire question version (F3.3) |
|---|---|
| Goal | Take an approved version out of use for new assessments. |
| Actors | Lecturer with the manage permission |
| Trigger | An approved version should no longer be used, for example after a corrected version was approved. |
| Preconditions | The actor is signed in as a lecturer with a current manage permission on the bank. The version is approved. |
| Postconditions | The version is retired; this is final. It is no longer offered when questions are selected for an assessment; a question whose only approved version was retired is no longer offered at all. An assessment that already contains the version is unchanged, also for its attempts and their grading. The version stays readable and is never approved again or changed. The retirement is recorded in the audit log with the lecturer, the time, the bank, the question and the version, without question content. |
| Basic flow | 1. Lecturer: opens a question and chooses to retire an approved version.<br>2. System: asks for a confirmation that states the consequence: the version can no longer be selected for new assessments, and assessments that already use it are not changed.<br>3. Lecturer: confirms.<br>4. System: checks that the lecturer holds the manage permission and that the version is approved.<br>5. System: sets the version to retired and records the retirement in the audit log.<br>6. System: shows the version as retired and no longer offers it for selection. |
| Alternative flows | 1a. The lecturer wrote the version: the lecturer may retire it all the same.<br>1b. The question is archived: its approved version can still be retired.<br>5a. The version is a question of an assessment that is still a draft: it stays in that draft, and the draft can still be submitted and published. |
| Exceptions | 4a. The lecturer holds only the author or use permission, or no permission on the bank: the system answers "Not allowed" and changes nothing.<br>4b. The version is a draft: the system refuses.<br>4c. The version is already retired: the system refuses. |

| UC-45 | Archive question (F3.2) |
|---|---|
| Goal | Take a question out of use without deleting it, for example a question created with the wrong type. |
| Actors | Lecturer with the author permission |
| Trigger | A question should no longer be used. |
| Preconditions | The actor is signed in as a lecturer with a current author or manage permission on the bank. The question is not archived. |
| Postconditions | The question is marked archived with the server time; the actor and the time are in the audit trail, without any question content. It is no longer listed in the bank and no longer offered for new assessments. Its versions keep their content and state. An assessment that already contains it is unchanged. An archived question is not restored. From then on a new version of it, or the approval of one of its drafts, is refused with the message that the question is archived. Nothing is deleted. |
| Basic flow | 1. Lecturer: opens a question and chooses to archive it.<br>2. System: asks for a confirmation that states the consequence and that it cannot be undone.<br>3. Lecturer: confirms.<br>4. System: checks that the lecturer holds the author or manage permission and that the question is not archived.<br>5. System: marks the question archived with the server time and records the actor and the time in the audit trail.<br>6. System: shows the question as archived, with the time and without the actions to edit, approve or archive it.<br>7. System: removes the question from the question list and from the questions that can be selected. |
| Alternative flows | 1a. The question has an approved version: the author permission is still enough.<br>1b. The question was created with the wrong type: the lecturer first creates a new question of the right type (UC-28) and then archives the old one.<br>7a. The filter "Archived" is on: the question is listed with the label "Archived" and can be read under the usual rule (use permission: approved versions only).<br>7b. The question is already in an assessment, draft or published: that assessment is unchanged; only adding the question to an assessment from then on is refused. |
| Exceptions | 4a. The lecturer holds only the use permission, or no permission on the bank: the system answers "Not allowed" and changes nothing.<br>4b. The question is already archived: the system refuses and changes nothing. |

| UC-46 | Record assessment exception (F4.5) |
|---|---|
| Goal | Handle the exceptional case of one student in one assessment, in a way that can be traced. |
| Actors | Responsible Lecturer; Lecturer of the class (reads the list) |
| Trigger | A student needs more time, one more attempt or the cancellation of an attempt. |
| Preconditions | The lecturer is signed in and is the responsible lecturer of the class. The assessment is published. The student is enrolled in the class of the assessment. For a time extension or an extra attempt, the class is not closed. |
| Postconditions | The exception is recorded with type, student, reason, effect, the lecturer and the time; it cannot be changed or deleted. Its effect is in force: a deadline is later, one more attempt may start, or an attempt is cancelled. The student has one notification. An audit entry records the exception. |
| Basic flow | 1. Responsible Lecturer: opens "Exceptions" of the assessment.<br>2. System: lists the recorded exceptions with type, student, reason, effect, lecturer and time.<br>3. Responsible Lecturer: chooses "Record exception", selects "Time extension", gives the student code, the minutes and a reason, and sends.<br>4. System: checks the lecturer, the assessment, the student and the fields of the type.<br>5. System: records the exception and adds the minutes to the deadline of the student's attempt in progress.<br>6. System: creates a notification for the student (UC-61) and an audit entry.<br>7. System: shows the exception in the list with the new deadline. |
| Alternative flows | 5a. The student has no attempt in progress: the time extension is kept and added to the deadline of the student's next attempt of this assessment when it starts.<br>3a. Extra attempt: the lecturer gives the student code, a score rule (highest or latest) and a reason; the student may start one more attempt while the assessment is open.<br>3b. Extra attempt as a make-up sitting: the lecturer also gives a time window; the student may start inside that window although the assessment is closed, and the deadline of that attempt is the earlier of start plus duration and the end of the window; other students cannot start.<br>3c. Extra attempt that replaces an earlier submitted attempt: the lecturer names that attempt; it no longer counts toward the score, and the score rule of the exception applies to the student in this assessment.<br>3d. Cancellation: the lecturer chooses one attempt and gives a reason; the attempt becomes cancelled, its marks no longer count, and it still counts as a used attempt. Its result versions stay stored as they were. |
| Exceptions | 1a. The lecturer is a supporting lecturer: the list is shown without "Record exception"; an attempt to record is not allowed.<br>4a. The reason is missing, the minutes are missing or zero, or the score rule is missing: the system refuses.<br>4b. No student with this code is enrolled in the class: the system refuses with the reason.<br>4c. Extra attempt for a closed assessment without a time window, or with a window that has already ended: the system refuses with the reason that a make-up sitting needs its own window.<br>4d. Extra attempt for an assessed assessment whose answers were released: the system refuses.<br>4e. The class is closed and the exception is a time extension or an extra attempt: the system refuses because a closed class is read-only, and records nothing; a cancellation is still recorded.<br>5b. The named attempt is already cancelled, or the attempt to replace is not submitted: the system refuses and records nothing. |

| UC-47 | Review class results (F5.2) |
|---|---|
| Goal | Check the attempts, responses and marks of a class before and after the results are published. |
| Actors | Lecturer of the class |
| Trigger | A lecturer of the class opens the results of the class. |
| Preconditions | The actor is signed in as a lecturer with a current teaching assignment in the class, responsible or supporting. The class has an assessment that is published, or that was cancelled after its publication. |
| Postconditions | Nothing changes. The actor has seen the results of the class; no student has seen anything new. |
| Basic flow | 1. Lecturer of the class: opens the results of the class.<br>2. System: checks that the actor is a lecturer of the class.<br>3. System: lists each published assessment with the number of submitted attempts, the numbers of published and unpublished results, the class figures and whether responses and answers are released.<br>4. Lecturer of the class: opens one assessment.<br>5. System: lists one line per attempt with the student (code and name), the attempt number, the state of the attempt, the marks of the current result out of the maximum, whether the result is published and which attempt counts.<br>6. Lecturer of the class: opens one attempt.<br>7. System: shows each question in the order of the assessment with its text, the answer of the student, the correct answer, the mark awarded and the maximum, and lists all versions of the result. |
| Alternative flows | 2a. The class is closed: the results can still be read.<br>5a. An attempt scored zero: the line shows 0.<br>5b. A finalized attempt has no result yet: the line shows "Not graded".<br>5c. An attempt is cancelled: the line shows "Cancelled" without marks, also when it was graded or published before; it does not count.<br>5d. A student has several attempts: all are listed and the one that counts is marked; an attempt replaced by an extra attempt is marked as replaced.<br>5e. The published version of a result is older than the current one: the line names the published version.<br>7a. A question was not answered: the system shows "No answer" and 0.<br>7b. A question of the type multiple answers: every ticked option is marked and every correct option is shown.<br>7c. The attempt is cancelled: the system says that the attempt was cancelled and that its result does not count; the responses and the versions stay readable. |
| Exceptions | 2b. The actor is a lecturer of another class, a lecturer whose assignment has ended, a student or an Admin: the system answers "Not allowed" and shows nothing.<br>4a, 6a. The assessment or the attempt belongs to another class or does not exist: the system answers "Not allowed". |

| UC-48 | Publish results (F5.3) |
|---|---|
| Goal | Let the students of a class see their marks of one assessment, after the responsible lecturer has checked them. |
| Actors | Responsible Lecturer |
| Trigger | The responsible lecturer chooses to publish the results of an assessment. |
| Preconditions | The actor is signed in as the current responsible lecturer of the class. The class is not closed. The assessment is published; it was not cancelled, by hand or by the publication of its replacement. The assessment has finalized attempts with a result. |
| Postconditions | Every current result of a finalized attempt of the assessment that was not yet published is published; the publisher and the server time are recorded once. Each student with a newly published result is notified once (UC-61) and sees the result (UC-51). The publication is in the audit trail with the number of results, without marks. A publication is never withdrawn. |
| Basic flow | 1. Responsible Lecturer: opens the assessment in the results of the class and chooses to publish the results.<br>2. System: asks for confirmation and names the number of results that will be published.<br>3. Responsible Lecturer: confirms.<br>4. System: checks that the actor is the responsible lecturer, that the class is not closed and that the assessment is published.<br>5. System: publishes the current, unpublished result of every finalized attempt and records the publisher and the server time.<br>6. System: notifies each student with a newly published result.<br>7. System: records the publication in the audit trail.<br>8. System: shows the results as published. |
| Alternative flows | 5a. Some attempts are still in progress or not graded: they are not published and their students are not notified; a later publication publishes them and notifies only their students.<br>5b. An attempt is cancelled: its result is not published, also when it was graded before the cancellation.<br>5c. Every current result is already published: nothing changes, nobody is notified, no audit entry is written, and the system says that there was nothing new to publish.<br>5d. Two publications arrive at the same moment: each result is published once. |
| Exceptions | 4a. The actor is a supporting lecturer, a lecturer of another class, a student or an Admin: the system answers "Not allowed" and publishes nothing.<br>4b. The class is closed: the system refuses.<br>4c. The assessment was cancelled, by hand or because its replacement was published: the system refuses with the reason that only the results of a published assessment can be published; nothing is published and nobody is notified. The lecturers of the class still read its results (UC-47). |

| UC-49 | Release responses and answers (F5.4) |
|---|---|
| Goal | Let the students see more than the marks of their published results: first their own responses, then the correct answers, each when the responsible lecturer decides. |
| Actors | Responsible Lecturer |
| Trigger | The responsible lecturer chooses to release the responses, or to release the answers, of an assessment. |
| Preconditions | The actor is signed in as the current responsible lecturer of the class. The class is not closed. The assessment is published. For the answers of an assessed assessment: the closing time has passed, no attempt is in progress and no make-up sitting is still open. |
| Postconditions | The release is recorded once with the person and the server time and is never taken back. After the release of responses, each student sees in their own published result the questions, the options and their own answers. After the release of answers, each student also sees the correct answers, the mark of each question and the explanations; for an assessed assessment no new attempt can be started. The release is in the audit trail. Nobody is notified. A student without a published result sees nothing. |
| Basic flow | 1. Responsible Lecturer: opens the assessment in the results of the class and chooses to release the answers.<br>2. System: asks for confirmation; for an assessed assessment it warns that no new attempt can be started afterwards.<br>3. Responsible Lecturer: confirms.<br>4. System: checks that the actor is the responsible lecturer, that the class is not closed and that the assessment is published.<br>5. System: for an assessed assessment, checks that the closing time has passed, that no attempt is in progress and that no make-up sitting is still open.<br>6. System: records the release with the person and the server time.<br>7. System: records the release in the audit trail.<br>8. System: shows the answers as released, with the time. |
| Alternative flows | 1a. The responsible lecturer chooses to release the responses: steps 2 to 4 and 6 to 8 apply to the responses; step 5 does not apply, because only the answers have a time rule.<br>5a. The assessment is a practice assessment: the answers can be released while it is still open.<br>6a. The same release was already made: nothing changes; the first person and time stay, and no audit entry is written.<br>6b. The answers are released before the responses: the students see the responses too. |
| Exceptions | 4a. The actor is a supporting lecturer, a lecturer of another class, a student or an Admin: the system answers "Not allowed" and changes nothing.<br>4b. The class is closed: the system refuses.<br>4c. The assessment is not published: the system refuses.<br>5b. The closing time of an assessed assessment has not passed: the system refuses with the message that the answers can be released only after the closing time.<br>5c. An attempt is in progress or a make-up sitting has not ended: the system refuses with that reason. |

| UC-50 | Export class results (F5.5) |
|---|---|
| Goal | Hand the published results of a class to the training office as one file. |
| Actors | Responsible Lecturer |
| Trigger | The responsible lecturer chooses to export the results of the class. |
| Preconditions | The actor is signed in as the current responsible lecturer of the class. |
| Postconditions | The actor has a spreadsheet file with the published scores of the class. Nothing changes in the system. |
| Basic flow | 1. Responsible Lecturer: opens the results of the class and chooses to export them.<br>2. System: checks that the actor is the responsible lecturer of the class.<br>3. System: builds a file with a header row, one row per student enrolled in the class (student code, full name, e-mail, enrollment status) and one column per published assessment with its maximum.<br>4. System: fills each cell with the published score of the student that counts for that assessment.<br>5. System: sends the file; its name holds the class code and the date. |
| Alternative flows | 3a. The class has no student: the file has the header row only.<br>3b. The class has no published assessment: the file has no assessment column.<br>3c. A student is no longer active in the class: the row stays and shows the enrollment status.<br>4a. The student has no published score for the assessment (no attempt, result not published, or attempt cancelled): the cell is empty, not 0.<br>4b. The student has several published attempts: the cell holds the score that counts (the highest for a practice assessment). |
| Exceptions | 2a. The actor is a supporting lecturer, a lecturer of another class, a student or an Admin: the system answers "Not allowed" and sends no file. |

| UC-51 | View own published results (F5.6) |
|---|---|
| Goal | Know one's own marks, and later one's own responses and the correct answers, once the lecturer has made them visible. |
| Actors | Student |
| Trigger | A student opens "My results", directly or from the notification of a publication. |
| Preconditions | The actor is signed in with the Student role. |
| Postconditions | Nothing changes. The student has seen only their own published results, at the level the releases allow. |
| Basic flow | 1. Student: opens "My results".<br>2. System: lists the attempts of the student that have a published result, with the class, the assessment, the attempt number, the marks out of the maximum, the date of publication and which attempt counts.<br>3. Student: opens one result.<br>4. System: checks that the attempt belongs to the student and that its result is published.<br>5. System: shows the total, the maximum and the question numbers with their maximum marks, and says that the responses and the correct answers have not been released. |
| Alternative flows | 2a. The student has no published result: the system says so.<br>2b. The student has several published attempts of a practice assessment: all are listed and the one with the highest published score is marked as the one that counts.<br>2c. The enrollment of the student was suspended or withdrawn, or the class is closed: the published results are still listed.<br>2d. An attempt was cancelled after its result was published: it is listed as "Cancelled" without marks and does not count; opened, it shows no total, no earlier totals and no question.<br>2e. The assessment of a published result was cancelled afterwards: the result stays listed and opens as before; a publication is never withdrawn.<br>5a. The responses are released (UC-49): the system also shows the text of each question, its options and the answer of the student, in the order of the assessment.<br>5b. The answers are released (UC-49): the system also shows the correct answer, the mark awarded and the explanation of each question.<br>5c. The result was corrected and the correction is published: the system shows the new marks, that the result was corrected, and the earlier published totals with the reason of each change. |
| Exceptions | 1a. The actor has no Student role: the system answers "Not allowed".<br>4a. The result belongs to another student, is not published or does not exist: the system answers "Not allowed", the same in the three cases. |

| UC-52 | Request result review (F5.7) |
|---|---|
| Goal | Ask the responsible lecturer to check a published result that the student thinks is wrong. |
| Actors | Student |
| Trigger | The student disagrees with a published result or with the mark of one question. |
| Preconditions | The student is signed in. The attempt is the student's own, is submitted or submitted automatically, and has a published result. Less than 7 × 24 hours have passed since the first publication of a result of the attempt. The assessment of the attempt was not cancelled. |
| Postconditions | An open review request exists for the target, with the reason and the server time. The student sees it under the result. The result is unchanged. Nobody is notified. |
| Basic flow | 1. Student: opens the own published result.<br>2. System: shows the result, until when a review can be requested, and the student's earlier requests with their state, decision note and times.<br>3. Student: chooses "Request a review", selects the whole result or one question, writes a reason and sends.<br>4. System: checks the owner, the published result, the review period and that no request is open for the same target.<br>5. System: stores the request as open and shows it under the result. |
| Alternative flows | 2a. A corrected version of the result was published inside the review period: the system shows the corrected total and the same end of the review period as before; the flow continues at step 3.<br>3a. An earlier request for the same target was decided: a new request for that target is accepted while the review period lasts.<br>4a. The student's enrollment was suspended or withdrawn after the publication: the request is accepted like any other. |
| Exceptions | 2b. The review period has ended: the system shows that it has ended and offers no "Request a review"; this also holds when a corrected version was published after the end of the period.<br>3b. The reason is empty: the system refuses and stores nothing.<br>4b. A request for the same target is open: the system refuses with the reason "already open".<br>4c. The review period ended before the request arrived: the system refuses with the reason that the review period has ended.<br>4d. The attempt was cancelled: the system refuses; the result of a cancelled attempt does not count.<br>4e. The attempt belongs to another student or its result is not published: not allowed.<br>4f. The assessment was cancelled after the result was published, by hand or because its replacement was published: the system refuses with the reason that the assessment was cancelled and stores nothing; the page offers no "Request a review" and still shows the earlier requests. |

| UC-53 | Decide review request (F5.8) |
|---|---|
| Goal | Answer each review request of the class, so that a grading mistake is corrected and the student knows the outcome. |
| Actors | Responsible Lecturer; Lecturer of the class (reads the list) |
| Trigger | A review request of the class is open. |
| Preconditions | The lecturer is signed in and has a current teaching assignment in the class. To decide, the lecturer is the responsible lecturer of the class and the request is open. |
| Postconditions | The request is closed as accepted or rejected, with the note, the lecturer and the time; the decision is final. The student has one notification. An audit entry records the decision without marks. After a rejection the result is unchanged. After an acceptance the result has a new version (UC-54). |
| Basic flow | 1. Lecturer: opens "Review requests" of the class.<br>2. System: lists the requests with student, assessment, target, reason, time and state; open requests first.<br>3. Responsible Lecturer: opens an open request.<br>4. System: shows the questions of the attempt with the student's answer, the answer key and the current mark.<br>5. Responsible Lecturer: chooses "Reject", writes a note and sends.<br>6. System: closes the request as rejected with the note and leaves the result unchanged.<br>7. System: creates a notification for the student (UC-61) and an audit entry. |
| Alternative flows | 5a. The responsible lecturer chooses "Accept", gives a new mark for one or more questions and writes a note: the system closes the request as accepted and corrects the score (UC-54) with the note as the reason; the flow continues at step 7.<br>5b. The review period has ended in the meantime: the decision is saved as usual; the period limits the student, not the lecturer.<br>5c. The responsible lecturer of the class was replaced after the request was sent: the new responsible lecturer decides it.<br>5g. The assessment was cancelled after the request was sent: the request is decided as usual, as in a closed class; an acceptance corrects the result and is not a new publication. |
| Exceptions | 3a. The lecturer is a supporting lecturer: the list is shown without the action "Decide"; an attempt to decide is not allowed.<br>5d. The note is missing, or an acceptance changes no mark: the system refuses with the reason.<br>5e. A new mark is below zero or above the maximum of its question: the system refuses.<br>5f. The attempt was cancelled after the request: the system refuses the acceptance, because the result of a cancelled attempt is not corrected; a rejection is possible.<br>6a. The request was decided in the meantime: the system refuses; nothing changes.<br>6b. Another correction of the same result was saved at the same moment: the system refuses and asks to reload; the request stays open. |

| UC-54 | Correct score (F5.8, F5.9) |
|---|---|
| Goal | Replace the marks of a result without losing what was recorded before. |
| Actors | None; the use case extends UC-53 when a review is accepted and is included by UC-55. |
| Trigger | A review request is accepted, or a regrading decision is recorded. |
| Preconditions | The attempt is submitted or submitted automatically, is not cancelled and has a result. The cause is an accepted review request or a regrading decision. |
| Postconditions | The result has a new version with the changed marks, all other marks copied, the total equal to the sum of the marks, the reason, the responsible lecturer, the time and a link to its cause. Every earlier version is unchanged and readable. The new version is published at once when the version it replaces was published; otherwise it stays unpublished until the results are published. |
| Basic flow | 1. System: reads the current version of the result with the mark of each question.<br>2. System: replaces the marks of the named questions and copies the others.<br>3. System: computes the total as the sum of the marks.<br>4. System: stores the new version with the reason, the responsible lecturer, the time and the link to the review request or the regrading decision.<br>5. System: publishes the new version in the same step when the replaced version was published. |
| Alternative flows | 5a. The replaced version was not published: the new version stays unpublished; the student sees nothing until the responsible lecturer publishes the results (UC-48).<br>5b. The class is closed: the correction of a published result is still shown to the student at once; it is a correction, not a new publication. |
| Exceptions | 1a. The attempt has no result yet: the system refuses.<br>4a. Another correction of the same result was stored at the same moment: one is stored, the other is refused; no version number is used twice. |

| UC-55 | Regrade after answer-key correction (F5.9) |
|---|---|
| Goal | Give every student the corrected score for a question whose answer key was wrong, with one decision. |
| Actors | Responsible Lecturer |
| Trigger | The answer key of a question in a published assessment was found to be wrong. |
| Preconditions | The lecturer is signed in and is the responsible lecturer of the class. The assessment is published. A corrected version of the question exists and is approved (UC-29, UC-30); it has the same type and, for a question with options, the same number of options as the delivered version. |
| Postconditions | A regrading decision links the question of the assessment, the version in use so far and the corrected version, with the lecturer, the time and the reason. Every graded attempt of the assessment that is not cancelled has a new result version (UC-54) in which that question is marked with the corrected version, also when its total did not change. Students whose published total changed have one notification. Attempts graded later are marked with the corrected version. The delivered content is unchanged. One audit entry records the decision without marks. |
| Basic flow | 1. Responsible Lecturer: opens "Regrade a question" of the assessment.<br>2. System: lists the questions of the assessment with the version in use and the decisions recorded so far.<br>3. Responsible Lecturer: chooses a question.<br>4. System: shows the answer key in use beside the key of each approved version that can be chosen.<br>5. Responsible Lecturer: chooses the corrected version, writes a reason and confirms.<br>6. System: records the regrading decision.<br>7. System: marks the question again for every graded attempt with the key of the corrected version and corrects each score (UC-54).<br>8. System: creates a notification for each student whose published total changed (UC-61) and one audit entry.<br>9. System: shows how many result versions were created and how many totals changed. |
| Alternative flows | 2a. The assessment has no attempt yet: the decision is recorded; later attempts are marked with the corrected version.<br>5a. The question was regraded before: the new decision starts from the corrected version of the previous decision, and every graded attempt gets a further version.<br>7a. An attempt is in progress or is started later: it is marked with the corrected version when it is graded.<br>7b. The result of an attempt was not published: its new version stays unpublished and its student is not notified.<br>7c. A review request of an attempt is open: it stays open; the lecturer decides it against the new version. |
| Exceptions | 1a. The lecturer is not the responsible lecturer of the class: not allowed.<br>4a. No other approved version of the question fits: nothing can be chosen.<br>6a. The chosen version is not approved, belongs to another question, has another type or another number of options, or is the version in use: the system refuses with the reason.<br>6b. Another regrading of the same question was recorded at the same moment: the system refuses and asks to reload.<br>7d. An attempt is cancelled: it is not regraded and gets no new version. |

| UC-56 | View own progress (F6.1) |
|---|---|
| Goal | See, class by class, which assessments are submitted, missing, open and upcoming, with their deadlines, so that no assessment is missed. |
| Actors | Student |
| Trigger | The student opens "My progress". |
| Preconditions | The user is signed in and holds the Student role. |
| Postconditions | Nothing is changed. The student has seen only their own data. |
| Basic flow | 1. Student: opens "My progress".<br>2. System: finds the classes in which the student has an active enrollment.<br>3. System: for each class, shows the number of published assessments and the number the student has submitted.<br>4. System: lists the published assessments of the class with opening time, closing time and state; open, in-progress and upcoming ones first, the nearest deadline first.<br>5. System: shows the published score beside an assessment whose result is published. |
| Alternative flows | 2a. The student has no active enrollment: the system shows "You are not enrolled in a class."<br>4a. The student has an attempt running and none submitted: the state is "In progress".<br>4b. The assessment has opened and the student has no attempt submitted or running: the state is "Open"; before its opening time it is "Upcoming".<br>5a. The result is not published: no score is shown.<br>5b. The student has several attempts with a published result: the score shown is the one that counts under the score rule; for a practice assessment the highest. |
| Exceptions | 1a. The user has no Student role: "Not allowed". |

| UC-57 | View class statistics (F6.2) |
|---|---|
| Goal | See, for each published assessment of a class, how many students have submitted and who has not, so that the lecturer can follow up. The statistics are counts of participation; marks are not part of this use case (UC-47). |
| Actors | Lecturer of the class (responsible or supporting) |
| Trigger | The lecturer opens "Participation" of a class. |
| Preconditions | The user is signed in and has a current teaching assignment in the class. |
| Postconditions | Nothing is changed. No mark and no answer was shown. |
| Basic flow | 1. Lecturer: opens "Participation" of the class.<br>2. System: lists each published assessment with its closing time and three numbers out of the students with an active enrollment: submitted, in progress, not submitted.<br>3. Lecturer: opens "Not submitted" of one assessment.<br>4. System: lists the students without a submitted attempt with student code and name, and says for each whether an attempt is in progress. |
| Alternative flows | 2a. The class has no published assessment: the system shows "No published assessment yet."<br>4a. Every student has submitted: the system shows "Everyone has submitted."<br>2b. The class is closed: the numbers are still shown. |
| Exceptions | 1a. The user does not teach the class, is a student of it, or is only an Admin: "Not allowed". |

| UC-58 | Post announcement (F6.3) |
|---|---|
| Goal | Give all enrolled students of a class the same information at once. |
| Actors | Lecturer of the class (responsible or supporting) |
| Trigger | The lecturer chooses "Post announcement" on the announcements of a class. |
| Preconditions | The user is signed in and has a current teaching assignment in the class. The class is not closed. |
| Postconditions | The announcement is saved with its author and the time of posting and stands first in the announcements of the class. Every student with an active enrollment in the class has one unread notification with its title (UC-61). The announcement cannot be changed or removed afterwards. The lecturers and the students with an active enrollment can read it. |
| Basic flow | 1. Lecturer: opens the announcements of the class and chooses "Post announcement".<br>2. Lecturer: enters a title and a text and chooses "Post".<br>3. System: checks the title (1 to 200 characters) and the text (1 to 5,000 characters).<br>4. System: saves the announcement with the lecturer as author and the server's time.<br>5. System: notifies the students with an active enrollment in the class (UC-61).<br>6. System: shows the announcement first in the list. |
| Alternative flows | 5a. A student is enrolled after the posting: the student reads the announcement in the list of the class; no notification is created for it afterwards.<br>5b. The class has no student with an active enrollment: the announcement is saved and nobody is notified. |
| Exceptions | 1a. The user is a student, an Admin or a lecturer who does not teach the class: "Not allowed".<br>1b. The class is closed: the system refuses because a closed class is read-only; the earlier announcements can still be read.<br>3a. The title or the text is empty, or too long: the system refuses with the reason; nothing is saved and nobody is notified. |

| UC-59 | View notifications (F6.4) |
|---|---|
| Goal | Notice what is new in one's classes without looking through every page. |
| Actors | User (Student, Lecturer, Admin) |
| Trigger | The user selects the notification symbol or the menu entry "Notifications". |
| Preconditions | The user is signed in. |
| Postconditions | Nothing is changed by viewing. The user has seen only their own notifications. |
| Basic flow | 1. System: shows the number of unread notifications beside the notification symbol on every page, and brings it up to date at least every 60 seconds while the page is open.<br>2. User: opens "Notifications".<br>3. System: lists the user's notifications, newest first, each with a sentence that says what happened, the class it concerns and the time; unread ones are marked.<br>4. User: selects a notification.<br>5. System: marks it as read (UC-60) and opens the page it concerns. |
| Alternative flows | 1a. The user has no unread notification: no number is shown.<br>3a. The user has no notification: the system shows "No notifications."<br>3b. The user chooses "Unread only": only unread notifications are listed.<br>5a. The notification has no page to open: it is marked as read and the list stays.<br>5b. A student selects a notification about an assessment (new, replaced, cancelled, a deadline reminder, or an exception recorded for the student): the page "Assessments" opens, where the attempt can be started. |
| Exceptions | 4a. The user asks for a notification of another user by its identifier: "Not allowed". |

| UC-60 | Mark notification as read (F6.4) |
|---|---|
| Goal | Set aside a notification that has been dealt with, so that the unread count shows only what is new. |
| Actors | User (Student, Lecturer, Admin) |
| Trigger | The user chooses "Mark as read" on a notification, or selects the notification (UC-59). |
| Preconditions | The user is signed in. The notification belongs to the user. |
| Postconditions | The notification is read for this user, with the server's time, and stays read after a reload and on another device. The unread count is one lower. The notification of another recipient of the same event or announcement is unchanged. |
| Basic flow | 1. User: chooses "Mark as read" on an unread notification.<br>2. System: records the notification as read for this user.<br>3. System: shows it as read and lowers the unread count by one. |
| Alternative flows | 1a. The notification is already read: nothing changes and no error is shown. |
| Exceptions | 1b. The notification belongs to another user, or does not exist: "Not allowed"; nothing changes. |

| UC-61 | Notify affected users |
|---|---|
| Goal | Tell the users affected by a change, in the application, that it happened (BR20). |
| Actors | None; the use case is included by UC-8, UC-9, UC-33, UC-40, UC-41, UC-43, UC-46, UC-48, UC-53, UC-55, UC-58 and UC-62. |
| Trigger | An including use case has made its change. |
| Preconditions | The change of the including use case is accepted. |
| Postconditions | Each affected user has exactly one unread notification of the change, with what it concerns (title and class) and no mark, answer or answer key. The notification exists if and only if the change was saved. |
| Basic flow | 1. System: determines the affected users of the change.<br>2. System: records what happened: the kind of change, what it concerns, who made it and when.<br>3. System: creates one unread notification for each affected user.<br>4. System: the notification appears in the list of each recipient and in their unread count within 60 seconds (UC-59). |
| Alternative flows | 1a. Nobody is affected (for example a class without a student with an active enrollment): nothing is created.<br>1b. A user is affected for more than one reason: the user still gets one notification of the change. |
| Exceptions | 2a. The change of the including use case is refused or fails: no notification is created. |

What each including use case notifies:

| Including use case | Notification | Affected users |
|---|---|---|
| UC-8 Publish material | "New material", when students can open the material at once | Students with an active enrollment in the class |
| UC-9 Switch published version | "Material updated" | The same |
| UC-33 Publish assessment (also when it replaces another one, UC-34) | "New assessment"; for a replacement, "Assessment replaced", and no notification of its own for the cancelled original | The same |
| UC-43 Cancel assessment | "Assessment cancelled", when the assessment was published | The same |
| UC-40 Submit attempt | "Submission received" | The student of the attempt |
| UC-41 Submit overdue attempt | "Submission received", submitted automatically; and, when the student's enrollment was no longer active, a record for the lecturer (BR23) | The student of the attempt; the responsible lecturer of the class |
| UC-58 Post announcement | "Announcement" with its title | Students with an active enrollment in the class |
| UC-62 Send deadline reminder | "Deadline reminder" with the closing time | Students with an active enrollment in the class who have not submitted |
| UC-48 Publish results | "Results published" | Students whose result was published by that action |
| UC-53 Decide review request | "Your review request was accepted" or "… was rejected" | The student who asked |
| UC-55 Regrade after answer-key correction | "Your result was corrected", when a published total changed | The student of the attempt |
| UC-46 Record assessment exception | The time extension, extra attempt or cancellation that was recorded | The student concerned |

No notification is created by UC-10 Hide published material, by a material that is published with a later release time, by UC-35 (the steps of an exam approval), by UC-49 Release responses and answers or by UC-52 Request result review.

| UC-62 | Send deadline reminder (F6.4) |
|---|---|
| Goal | Remind every student who has not submitted that an assessment closes soon, once, without any action by a lecturer. |
| Actors | Scheduler (time) |
| Trigger | 24 hours or less remain before a published assessment closes. |
| Preconditions | The assessment is published and has not closed. Its class is not closed. No reminder of this assessment exists. |
| Postconditions | Each student with an active enrollment in the class and no submitted attempt of the assessment has one unread notification "Deadline reminder" with the title of the assessment and its closing time (UC-61). The reminder of the assessment exists once; no later check creates a second one. |
| Basic flow | 1. Scheduler: starts the check for assessments that close soon; it runs at least every 5 minutes.<br>2. System: finds the published assessments of classes that are not closed, which close within the next 24 hours and have no reminder yet.<br>3. System: for each one, determines the students with an active enrollment in the class who have no submitted attempt of it; a student whose attempt is in progress is among them.<br>4. System: notifies these students (UC-61). |
| Alternative flows | 2a. An assessment is published less than 24 hours before it closes: the students get "New assessment" at once and the reminder at the next check.<br>3a. Every student has submitted, or the class has no student with an active enrollment: no reminder is created; the assessment is looked at again at the next check.<br>1a. The server was stopped: the first check runs at the start; an assessment that closed in the meantime gets no reminder. |
| Exceptions | 2b. The assessment is a draft, waiting for approval, approved but not published, or cancelled, or its class is closed: no reminder is created.<br>2c. The assessment closes in more than 24 hours or has already closed: no reminder is created. |

| UC-63 | View class announcements (F6.3) |
|---|---|
| Goal | Read what the lecturers of a class have announced. |
| Actors | Student, Lecturer of the class |
| Trigger | The user opens "Announcements" of a class, or selects the notification of an announcement. |
| Preconditions | The user is signed in and is a student with an active enrollment in the class or a lecturer with a current teaching assignment in it. |
| Postconditions | Nothing is changed. |
| Basic flow | 1. User: opens "Announcements" of the class.<br>2. System: lists the announcements, newest first, each with title, text, author and time. |
| Alternative flows | 2a. The class has no announcement: the system shows "No announcements yet."<br>2b. The class is closed: the announcements can still be read. |
| Exceptions | 1a. The user is not enrolled in the class with an active enrollment and does not teach it: "Not allowed". |

## 4. Functional requirements

The business rules named after a title are those that the acceptance criteria of the story cite in its feature specification. Each bullet is one acceptance criterion; its id and its tests are in the feature specification and in `specs/traceability.md`.

### 4.1 Assessment preparation (BP3)

**US-3.8 Replace a published assessment.** BR4, BR16, BR17, BR20, BR21.
- The responsible lecturer starts a replacement of a published assessment. A new draft then exists in the same class, linked to the original, with the original's settings and questions. The original and its attempts are unchanged.
- A question of the original that was archived since is still copied into the replacement.
- The creation of a replacement is recorded in the audit trail with actor and time.
- When the responsible lecturer publishes the replacement, the original is cancelled in the same step, so that students never see two live versions. Attempts in progress on the original are cancelled; submitted attempts and results stay with the original; the students are notified.
- An assessment has at most one replacement. A second replacement is refused, and the existing replacement is opened instead.
- Only a published assessment is replaced. For a draft, an exam that is pending approval or approved, or a cancelled assessment the request is refused; a draft is simply edited.
- A supporting lecturer cannot start a replacement.
- A question whose version was retired after the original was published is not copied, and the lecturer is told which questions were left out.
- A replacement of a midterm or final exam needs its own approval by the lead lecturer before it is published.
- No replacement is created in a closed class (decided 5 Dec 2026, G21).

**Retire a question version (UC-44, no story).** BR15, BR17.
- A lecturer with the manage permission retires an approved version. Its state is then retired, it is no longer offered when questions are selected for an assessment, and an assessment that already contains it is unchanged.
- A draft version cannot be retired.
- A retired version is never approved again and never changed.
- A lecturer with only the author or use permission cannot retire a version.
- The retirement of a version is recorded in the audit log with the actor and the time, without question content (BR15).

**Archive a question (UC-45, no story).** BR4, BR15, BR17.
- A lecturer with the author or manage permission archives a question after a confirmation. The question is marked archived with the time, is no longer shown in the question list of the bank and is no longer offered when questions are selected for an assessment. Its versions keep their content and state.
- An assessment that already contains a version of the archived question is unchanged when it is opened, taken or marked.
- A new version of an archived question, and the approval of one of its drafts, are refused with the message that the question is archived.
- With the filter "Archived" on, an archived question is listed with the label "Archived" and can be opened and read under the usual rule (use permission: approved versions only).
- A lecturer with only the use permission cannot archive a question.
- Archiving an archived question again is refused and changes nothing.
- No screen and no request deletes a question or a version.

### 4.2 Assessment participation (BP4)

**US-4.5 Record a time extension, an extra attempt or a cancellation.** BR5, BR6, BR8, BR10, BR15, BR16, BR18, BR20.
- A time extension for a student with an attempt in progress moves the deadline of that attempt by the given minutes; saving and automatic submission follow the new deadline; the student is notified.
- A time extension for a student without an attempt in progress is kept and added to the deadline of the student's next attempt of that assessment.
- A time extension never lets an attempt start outside the availability window of the assessment.
- An extra attempt, with a reason and a score rule, lets a student who has used all attempts start one more while the assessment is open. For a midterm or final exam it is the only way to a further attempt.
- An extra attempt with its own time window lets the student start inside that window although the assessment is closed; the deadline is the earlier of start plus duration and the end of the window; other students cannot start.
- An extra attempt for a closed assessment without a time window is refused with the reason that a make-up sitting needs its own window.
- An extra attempt may name an earlier submitted attempt that it replaces; the replaced attempt no longer counts toward the score, and the score rule of the exception applies to the student in this assessment.
- An extra attempt for an assessed assessment whose correct answers were released is refused.
- A cancellation of an attempt that is in progress or submitted makes the attempt cancelled; its marks no longer count, it is shown as "Cancelled", and the student is notified. Its result versions stay stored as they were.
- A cancelled attempt counts as used: a student whose only attempt was cancelled cannot start a new one without an extra attempt.
- An attempt that is already cancelled cannot be cancelled again.
- An exception without a reason, a time extension without minutes or with zero minutes, and an extra attempt without a score rule are refused.
- Only the responsible lecturer records an exception. A supporting lecturer, a lecturer of another class and an Admin are not allowed.
- The lecturers of the class see the exceptions of an assessment with type, student, reason, effect, lecturer and time.
- A recorded exception cannot be changed or deleted; a different decision is a new exception.
- Each exception is recorded in the audit log with the lecturer, the time, the student's enrollment, the type, the effect and the reason.
- An exception for a student code that is not enrolled in the class of the assessment is refused with the reason.
- In a closed class a time extension and an extra attempt are refused because a closed class is read-only; the cancellation of an attempt is still recorded.

### 4.3 Grading and results (BP5)

**US-5.2 Review the responses and results of a class.** BR4, BR6, BR8, BR11, BR12, BR16.
- A lecturer of the class sees, for each published assessment of the class, the number of submitted attempts, the numbers of published and of unpublished results, and whether responses and answers have been released.
- For one assessment the lecturer sees one line per attempt with the student (code and name), the attempt number, the state of the attempt, the marks of its current result out of the maximum, and whether that result is published.
- When a student has several attempts, all are listed and the attempt whose score counts is marked; for a practice assessment that is the attempt with the highest score.
- A score of zero is shown as "0", a finalized attempt without a result as "Not graded" and a cancelled attempt as "Cancelled" without marks, also when it was graded before it was cancelled. The three are never shown alike.
- The lecturer sees the figures of the class for an assessment: the number of students with a score, the average, the highest and the lowest score, each out of the maximum, counting for each student the score that the score rule selects.
- For one attempt the lecturer sees each question, in the order the lecturer gave the questions in the assessment, with its text, the answer of the student, the correct answer, the mark awarded and the maximum. An unanswered question shows "No answer" and 0.
- For a corrected result the lecturer sees all versions with number, total, cause, reason, author and time, and the current one is marked.
- A lecturer who does not teach the class, a student and an Admin get "Not allowed" and see nothing of the results of the class.
- The results of a closed class can still be read by its lecturers.
- For a question of the type multiple answers the lecturer sees every option the student ticked and every correct option; the mark is the full mark or 0.

**US-5.3 Publish results.** BR10, BR15, BR16, BR20.
- The responsible lecturer publishes, after a confirmation, every current result of a finalized attempt of one assessment; each is recorded with the publisher and the server time, and the list shows them as published.
- Each student with a newly published result gets one notification "Results published" for the assessment; a student whose result was already published gets none.
- The audit trail records who published the results of which assessment, when, and how many.
- A supporting lecturer, an Admin and a lecturer of another class are refused with "Not allowed", and nothing is published.
- A later publication publishes only the results that were not yet published and notifies only their students.
- When every current result is already published, a publication changes nothing, notifies nobody, and the page says that there was nothing to publish.
- A publication cannot be withdrawn and its time cannot be changed: the application offers no such function and the data refuses it.
- Before the publication a student sees nothing of the result in any way, including by its address, and cannot tell whether a result exists.
- In a closed class the publication is refused: a closed class is read-only for publishing.
- The results of an assessment that was cancelled, by hand or because its replacement was published, cannot be published; nothing is published and nobody is notified. The lecturers of the class still read them.

**US-5.4 Release responses and answers separately from marks.** BR10, BR15, BR16.
- After the responsible lecturer has released the responses, each student sees in their own published result the text of every question, its options and the answer they gave, in the order the lecturer gave the questions in the assessment; correct answers and marks per question stay hidden.
- After the responsible lecturer has released the correct answers, each student also sees, per question, the correct answer, the mark awarded and the explanation of the question when it has one.
- The answers of an assessed assessment cannot be released before its closing time; the system refuses with the reason.
- The answers of an assessed assessment cannot be released while an attempt is in progress or a make-up sitting has not ended; the system refuses with the reason.
- The answers of a practice assessment can be released while it is still open.
- A supporting lecturer, an Admin and a lecturer of another class are refused with "Not allowed" when they try to release responses or answers.
- A release that is repeated changes nothing; the first release time and person stay. There is no function to take a release back.
- The audit trail records who released what for which assessment and when.
- A release never shows more than the published result it belongs to: a student whose result is not published sees nothing, also when the answers are released.
- For a question of the type multiple answers the student sees every option they ticked once the responses are released, and every correct option and the mark once the answers are released.

**US-5.5 Export class results to Excel.** BR6, BR8, BR16.
- The responsible lecturer downloads an .xlsx file that opens in Excel, with a header row and exactly one row per student enrolled in the class: student code, full name, e-mail, enrollment status, and one column per published assessment with the published score of the student.
- The cell of a student without a published score for an assessment (no attempt, not published, or cancelled) is empty, not 0.
- For a student with several attempts the cell holds the score that counts among the published results: the highest for a practice assessment. A cancelled attempt is never the one that counts.
- A supporting lecturer, an Admin, a student and a lecturer of another class are refused with "Not allowed".
- For a class without students the file has the header row and no data row; for a class without published assessment it has no assessment column.

**US-5.6 See my own published results.** BR1, BR2, BR6, BR8, BR10, BR11, BR12, BR16.
- A student sees each own published result with the class, the assessment, the attempt number, the marks out of the maximum and the date of publication.
- An attempt whose result is not published is not listed, and its result cannot be opened.
- A student who requests the result of another student gets "Not allowed", exactly as for an address that does not exist.
- With several published attempts of a practice assessment, every attempt is listed and the one with the highest published score is marked as the one that counts; the selection uses published results only.
- When a correction is published, the student sees the new marks, that the result was corrected, and the earlier published totals with the reason of each change. A correction that is not published is not visible in any form.
- When only the marks are published, the student sees the total, the maximum and the question numbers with their maximum marks, but no question text, no answer and no mark per question.
- The published results of a class stay visible to the student after the enrollment was suspended or withdrawn and after the class was closed.
- An attempt that was cancelled after its result was published is shown as "Cancelled" without marks, without its earlier totals and without its questions, and does not count; another published attempt of the same assessment counts instead.
- A lecturer or an Admin without the Student role gets "Not allowed" on "My results".
- A result that was published before its assessment was cancelled stays visible; a publication is never withdrawn.

**US-5.7 Request a review of a result.** BR2, BR10, BR11, BR12, BR13.
- A student can request a review of the whole result of an own attempt that has a published result, with a reason, within the review period. The request is stored as open with the time and is shown under the result.
- A student can request a review of one question of that attempt instead of the whole result.
- At most one request is open per target. A second request for the same question, or for the whole result, is refused with the reason "already open"; a request for another target is accepted.
- A request sent 7 × 24 hours or more after the first publication of a result of the attempt is refused with the reason that the review period has ended, also when a corrected version was published later.
- A request without a reason is refused and nothing is stored.
- A request for another student's attempt or for an attempt whose result is not published is not allowed and reveals nothing about the attempt. A request for a cancelled attempt is refused, whatever cancelled it.
- A student whose enrollment was suspended or withdrawn after the publication can still request a review within the period.
- The student sees the decision, the lecturer's note and the time of each decided request. A new request for the same target is accepted while the period lasts; a decision does not extend the period.
- The result page shows until when a review can be requested, or that the period has ended. The date is the same before and after a correction.
- After a correction published inside the period the student sees the corrected total and that it was corrected; the end of the period is unchanged, and a request before that moment is accepted.
- After a correction published after the period the student sees the corrected total and that it was corrected; the page shows that the period has ended and offers no request; a request sent anyway is refused.
- A request for an attempt of an assessment that was cancelled after its results were published is refused with the reason, also within the review period; the page offers no "Request a review".

**US-5.8 Decide a review request and correct the score.** BR8, BR11, BR12, BR13, BR15, BR16, BR20.
- The lecturers of a class see its review requests with student, assessment, target, reason and time, open and decided.
- When the responsible lecturer accepts a request with new marks and a note, a new version of the result is created with the corrected marks and total, the note as the reason, the lecturer and the time; the earlier version is kept; the request is closed as accepted; the new version is published at once when the earlier one was published; the student is notified.
- When the responsible lecturer rejects a request with a note, the request is closed as rejected, the result is unchanged and the student is notified.
- A decision without a note, and an acceptance that changes no mark, are refused with the reason.
- A new mark above the maximum of its question or below zero is refused.
- Only the responsible lecturer decides. A supporting lecturer, a lecturer of another class and an Admin are not allowed.
- A decided request cannot be decided again or changed.
- The decision and the correction are each recorded in the audit log with the lecturer, the time, the result, its version numbers and the reason, without marks.
- A lecturer of the class sees all versions of a corrected result with their totals and the reason; the student sees the new total and that it was corrected.
- A request whose attempt was cancelled afterwards cannot be accepted, because the result of a cancelled attempt is not corrected; it can be rejected.
- A request sent within the review period can be decided after the period has ended.
- A request sent before its assessment was cancelled is still decided as usual, as in a closed class.

**US-5.9 Regrade after an answer-key correction.** BR8, BR10, BR11, BR15, BR16, BR19, BR20.
- The responsible lecturer records a regrading decision for one question of a published assessment by choosing an approved, corrected version of that question and giving a reason. The decision links the question of the assessment, the version in use so far and the corrected version, with the lecturer and the time.
- Every graded attempt of the assessment gets a new result version in which that question is marked with the key of the corrected version and all other marks are copied; the total is recomputed; earlier versions are kept. This also holds for an attempt whose total does not change.
- Where the earlier result was published, the new version is published at once, and each student whose total changed is notified. Where it was not published, the new version stays unpublished until the results are published.
- An attempt that is in progress or is started later is marked with the corrected key when it is graded.
- A cancelled attempt is not regraded and gets no new version.
- After a regrading the question is still shown with the text and options that were delivered; the correct answer shown is the corrected one.
- A version that is not approved, belongs to another question, has another type or another number of options, or is the version in use is refused with the reason.
- A second regrading of the same question starts from the corrected version of the first, and every graded attempt gets a further version.
- Only the responsible lecturer regrades. A supporting lecturer, a lecturer of another class and an Admin are not allowed.
- The regrading is recorded in the audit log once, with the lecturer, the time, the question of the assessment, the two versions, the number of results created and the reason, without marks.
- A regrading decision cannot be changed or deleted.
- A multiple-answer question is regraded all or nothing: the full marks when the options the student ticked are exactly the correct options of the corrected version, otherwise 0.

### 4.4 Progress and notifications (BP6)

**US-6.1 Own progress and deadlines.** BR1, BR10, BR12.

- A student sees each class in which they have an active enrollment with the number of published assessments, the number they have submitted, and the list of assessments with opening time, closing time and a state.
- An assessment with at least one attempt submitted by hand or by the system is "Submitted".
- An assessment whose closing time has passed without a submitted attempt is "Missing".
- An assessment that has not closed and has no submitted attempt is "In progress" when an attempt is running, otherwise "Open" when its opening time has passed and "Upcoming" before it; its closing time is the deadline. These assessments are listed first, the nearest deadline first.
- The published score is shown beside an assessment whose result is published, and no score otherwise. With several attempts that have a published result, the score shown is the one that counts: for a practice assessment the highest.
- An assessment that is a draft, waiting for approval or cancelled is not listed; an attempt cancelled together with its assessment is never shown as "Missing".
- A student sees only their own data and has no way to ask for the progress of another student.
- A lecturer or an Admin without the Student role gets "Not allowed".
- "My progress" shows no number of attempts and offers no start of an attempt; the student starts and resumes on "Assessments" (UC-36 to UC-38).

**US-6.2 Participation statistics of a class.** BR2, BR12.

- A lecturer of the class sees each published assessment with its closing time and the numbers of students who submitted, who have an attempt in progress and who have not submitted, out of the students with an active enrollment.
- For one assessment the lecturer sees the students without a submitted attempt, with student code and name, and whether an attempt is in progress.
- A student whose enrollment is suspended, withdrawn or completed is not counted and not listed.
- A lecturer who does not teach the class, a student and an Admin get "Not allowed".
- The participation page shows no mark and no answer.

**US-6.3 Class announcement.** BR1, BR2, BR16, BR20.

- A responsible or supporting lecturer of a class posts an announcement with a title and a text. It is saved with the lecturer as author and the time of posting, appears first in the announcements of the class, and every student with an active enrollment in the class gets one notification with the title.
- A student with an active enrollment reads title, text, author and time of each announcement of the class.
- A student who is not enrolled in the class and a lecturer who does not teach it get "Not allowed" for its announcements.
- A student whose enrollment is suspended gets no notification of an announcement.
- An empty title, an empty text, or a title of more than 200 characters is refused with the reason and nothing is saved.
- A student, an Admin and a lecturer who does not teach the class get "Not allowed" when they try to post.
- In a closed class posting is refused because the class is read-only; the earlier announcements can still be read.
- A student enrolled after an announcement was posted finds it in the announcements of the class; no notification is created for it afterwards.
- An announcement that was posted cannot be changed or removed by anyone.

**US-6.4 In-app notifications with read state.** BR1, BR2, BR12, BR16, BR20, BR23.

Reading and marking:

- A signed-in user sees their notifications newest first, each with a sentence that says what happened, the class or assessment it concerns and the time; unread ones are marked.
- The number of unread notifications is shown beside the notification symbol on every page.
- The number on an open page follows a new notification within 60 seconds without a reload.
- A user marks a notification as read; it is shown as read, the unread count falls by one, and it stays read after a reload and on another device.
- Read state is per user: marking one's notification leaves the notification of another recipient of the same event unread.
- A user who asks for, or tries to mark, a notification of another user gets "Not allowed" and nothing changes.
- Marking a notification that is already read changes nothing and shows no error.
- "Unread only" lists only the unread notifications.
- A user without notifications sees "No notifications." and no number.
- Selecting a notification marks it as read and opens the page it concerns: for a student, a notification about an assessment (new, replaced, cancelled, a deadline reminder, or an exception recorded for the student) opens the page "Assessments"; a notification about a material or an announcement opens that page of the class.

Events that notify:

- When the responsible lecturer publishes a material that students can open at once, each student with an active enrollment in the class gets one notification "New material" with the title of the material.
- When the responsible lecturer switches a published material to a newer version, each of these students gets one notification "Material updated".
- A student whose enrollment is suspended, withdrawn or completed gets no notification of a material.
- A material published with a release time in the future, or hidden, notifies nobody, also when the release time arrives.
- When a student submits an attempt, or the system submits it at the deadline, the student gets one notification "Submission received" with the title of the assessment and the time.
- When a replacement is published, the students get one notification that names the replacement and says that the earlier version is cancelled; the cancelled original gets no notification of its own.
- A publication or a submission that is refused notifies nobody.
- The notifications of other processes (assessment published or cancelled; results published; result corrected; review decided; exception recorded; for the responsible lecturer, a student's enrollment changed during an attempt) are each shown with a sentence of their own that names the assessment.

Deadline reminder:

- A student with an active enrollment and no submitted attempt gets one notification "Deadline reminder", with the title of the assessment and its closing time, when a published assessment of the class closes in at most 24 hours; the system checks at least every 5 minutes.
- A student who has a submitted attempt of the assessment, submitted by hand or by the system, gets no reminder.
- A student whose attempt is in progress and who has no submitted attempt gets the reminder.
- Nobody gets a second reminder of the same assessment, however often the system checks and also after a restart.
- An assessment that closes in more than 24 hours, or that has already closed, gets no reminder.
- An assessment that is a draft, waiting for approval, approved but not published, or cancelled, and an assessment of a closed class, get no reminder.
- A student whose enrollment is suspended, withdrawn or completed gets no reminder.
- For an assessment published less than 24 hours before it closes, the students get "New assessment" at once and the reminder at the system's next check.
- A reminder is in the same list as every other notification, is counted in the unread count, can be marked as read, and opens the page "Assessments" when selected.
- The lecturers of the class and the Admin get no reminder.

### 4.5 Audit and operations (BP7)

**US-7.5 Read the audit log.** BR1, BR12, BR15.
- An Admin sees the audit entries newest first. Each entry shows the time, the actor with name and e-mail, the action, the kind and identifier of the changed record, the old and new values, and the reason when one was recorded.
- With a start date and an end date, only the entries of that period are listed. The start date counts from 00:00 and the end date until 24:00, in the time zone of the browser.
- With a part of an actor's name or e-mail, only that actor's entries are listed.
- With a kind of change, only the entries of the changes of that area of the list below are listed; "results published" is found under Results, not under Assessments. Filters combine.
- A filter that matches nothing gives an empty list with the text "No entries match."
- A lecturer or a student who opens the audit log, or requests its data directly, gets "Not allowed" and sees no entry.
- An entry written by the system without a signed-in user shows the actor "System".
- No entry can be changed or deleted. The application offers no such function, and the database refuses such a change, also from the account the application itself uses.
- An entry about a result or about a question bank identifies the record, the actor, the time and the reason. It contains no mark, no answer key and no response content. For a corrected score it holds identifiers and version numbers only; the old and new scores stay in the result history, which the Admin does not read.
- Each change of the list below, when it succeeds, adds exactly one entry with the actor, the time, the changed record, its old and new values and, where the change has one, the reason. For a change made by a signed-in user the entry also holds the network address.
- A change that is refused, by a permission check or by a business rule, leaves no entry.
- The entry is saved together with its change. When the entry cannot be written, the change is not saved either.
- No entry contains a password in any form, an answer key, response content or a mark.

The changes that must leave an entry:

| Area | Changes |
|---|---|
| Accounts and roles | account created, suspended, reactivated, local password reset; role granted, role revoked |
| Enrollment and teaching | enrollment created, enrollment status changed; teaching assignment started, ended, responsible lecturer replaced; roster delegation granted, removed |
| Publication of materials | material published, hidden, shown again, published version switched, release conditions changed |
| Question banks | bank permission granted, revoked; question version retired |
| Assessments | assessment published, cancelled, replaced; exam submitted for approval, withdrawn from approval, approved, rejected, returned to draft; exam window recorded; exception recorded (time extension, extra attempt, cancellation of an attempt); an attempt finished after the student's enrollment stopped being active (BR23); responses released; correct answers released |
| Results | results published; score corrected; review request decided; regrading decided |
| Operations | backup created; restore performed |

The list says what must have an entry; it does not forbid a further one (the archiving of a question is recorded with its actor, US-3.2). The archiving of a question and the retirement of a question version (UC-44) are recorded with their actor and without question content. Attempts that are cancelled together with their assessment get no entry of their own; the entry of the cancelled assessment is their record. Sign-in and sign-out, reading of data, saving of answers, automatic submission and grading, uploads of material versions, edits of questions, announcements, changes of a class's status and deadline reminders leave no entry.

**US-7.6 Back up and restore the data.** BR1, BR15.
- An Admin starts a backup on the page "Backups". The backup holds the whole database and all uploaded material files, the database copied first, under one name made of its date and time. It appears first in the list with its time and its sizes.
- A finished backup leaves the audit entry "backup created" with the Admin as actor and the name and sizes of the backup.
- A backup that cannot be completed is reported to the Admin. Earlier backups are unchanged, and no incomplete backup appears in the list.
- Only one backup runs at a time. A second request is refused with the reason.
- A lecturer or a student who opens "Backups", or calls its functions directly, gets "Not allowed". The content of a backup cannot be downloaded through the application.
- The page lists all backups, newest first, also those made before a restore. The system removes no backup and no audit entry; a backup stays until a person removes it by hand.
- A restore of backup B, confirmed by the operator, brings back the data and the material files of B: a user of that time signs in, opens a material and sees a published result, and the changes made after B are gone. The application is stopped during the restore and started again afterwards.
- The restore asks for a confirmation that names the backup. Without it nothing changes.
- A backup that cannot be read stops the restore before anything is replaced; the current data stays.
- Before the data is replaced, the restore stores a safety copy of the current database beside the backups. After a restore that failed half-way, the safety copy can itself be restored.
- A backup of one machine, restored on a second machine with a fresh installation of the same version, gives a working system there. The restore procedure is written down step by step and is carried out once on a second machine before the demo; the result is in the test report.
- A finished restore leaves the audit entry "restore performed" with the name of the backup and the actor "System".

## 5. Behaviour models

The tables below state the allowed changes of state and who makes them; no other change of state exists. They add rows to the tables of version 2 (question version, assessment, attempt, result) and give the tables of the objects that are new in this version (review request, notification, announcement, deadline reminder, backup). The state names are those of the feature specifications. The state diagrams State 4 to State 6 of version 2 stay valid. State 7 (attempt) was redrawn on 1 Dec 2026 with the cancellation exception, and State 8 to State 11 show the review request, the result version, the notification and the backup (`docs/design/activity-state-diagram.md`); the announcement, the deadline reminder and the audit entry have no diagram.

**Question version (UC-28 to UC-30, UC-44).** The row of version 2, without "Sprint 3":

| From | To | Who | Condition |
|---|---|---|---|
| approved | retired | Lecturer with the manage permission | The version is approved; final (UC-44) |

**Question (UC-45).** A question has no state machine. It carries one mark that is set once:

| From | To | Who | Condition |
|---|---|---|---|
| in use | archived | Lecturer with the author permission | After a confirmation; final, no restore (UC-45) |

The states of the versions of an archived question do not change, with one exception: an approved version can still be retired.

**Assessment (UC-31, UC-33, UC-34, UC-35, UC-43).** One new row and one changed row:

| From | To | Who | Condition |
|---|---|---|---|
| (new) | draft | Responsible Lecturer | Replacement of a published assessment of the class, linked to it; the original has no replacement yet (UC-34) |
| published | cancelled | Responsible Lecturer | The replacement of the assessment is published; same step as the publication, with a reason set by the system (UC-34) |

The existing row "draft, approved, published → cancelled, Responsible Lecturer, with a reason (UC-43)" stays and loses the half sentence "in Sprint 3 also when the replacement of a published assessment is published (UC-34)".

**Attempt.** The row "in progress → cancelled, System, the assessment was cancelled (UC-43)" also names UC-34: "The assessment was cancelled, directly (UC-43) or by the publication of its replacement (UC-34)".

**Attempt (UC-46; adds to the table of version 2).** "Cancelled" is a state of the attempt; the result of a cancelled attempt does not count and is neither reviewed, corrected nor regraded.

| From | To | Who | Condition |
|---|---|---|---|
| in progress | cancelled | Responsible Lecturer | Cancellation exception with a reason, in a published assessment (UC-46) |
| submitted | cancelled | Responsible Lecturer | Cancellation exception with a reason, in a published assessment (UC-46) |
| submitted automatically | cancelled | Responsible Lecturer | Cancellation exception with a reason, in a published assessment (UC-46) |

A time extension changes the deadline of an attempt in progress, not its state. An exception and a regrading decision have no state: once recorded they never change.

**Result (UC-42, UC-48).** A result version never changes its marks; a correction is a new version (UC-54). A publication (UC-48) changes a version only by marking it published, and it is made once.

| From | To | Who | Condition |
|---|---|---|---|
| (none) | graded, not published | System | The attempt is finalized and graded (UC-42) |
| graded, not published | graded, published | Responsible Lecturer | The version is the current result of a submitted attempt (submitted or submitted automatically, not cancelled); the class is not closed; the assessment is published, not cancelled (UC-48) |

No change leads back from published. A published result of an attempt that is cancelled later keeps its stored state; it is shown as "Cancelled" and does not count.

**Visibility of a published result for its student (UC-49, UC-51).** The level belongs to the assessment, not to the single result; a result that is not published is not visible at any level.

| From | To | Who | Condition |
|---|---|---|---|
| not visible | marks | Responsible Lecturer | The result is published (UC-48) |
| marks | responses | Responsible Lecturer | The assessment is published; the class is not closed (UC-49) |
| marks, responses | answers | Responsible Lecturer | The assessment is published; the class is not closed; for an assessed assessment the closing time has passed, no attempt is in progress and no make-up sitting is open (UC-49) |

No change leads back to a lower level.

**Assessment (addition to the table of version 2).** After the answers of an assessed assessment are released, no new attempt of it can be started. The state of the assessment does not change.

**Review request (UC-52, UC-53).** A decided request never changes. A student cannot withdraw a request.

| From | To | Who | Condition |
|---|---|---|---|
| (new) | open | Student | Own attempt with a published result, not cancelled, of an assessment that is not cancelled; inside the review period; no open request for the same target (UC-52) |
| open | accepted | Responsible Lecturer | A note and at least one changed mark; the attempt is not cancelled; a new result version is created (UC-53, UC-54) |
| open | rejected | Responsible Lecturer | A note; the result is unchanged (UC-53) |

**Result version (UC-54).** A result has no state of its own beyond "graded"; it gains versions. No version is ever changed or deleted, and a publication is never withdrawn.

| From | To | Who | Condition |
|---|---|---|---|
| version n, published | version n + 1, published | Responsible Lecturer | Accepted review request, or regrading decision; published in the same step |
| version n, not published | version n + 1, not published | Responsible Lecturer | Accepted review request, or regrading decision; waits for the publication of the results (UC-48) |

**Notification (UC-59 to UC-61).** The state is kept per recipient. A notification is never deleted and never set back to unread.

| From | To | Who | Condition |
|---|---|---|---|
| (new) | unread | System | An including use case of UC-61 made its change and the user is affected |
| unread | read | The recipient | "Mark as read", or the recipient selects the notification (UC-60) |
| read | read | The recipient | Marking again changes nothing |

**Announcement (UC-58).**

| From | To | Who | Condition |
|---|---|---|---|
| (new) | posted | Lecturer of the class | Title and text are valid; the class is not closed |

A posted announcement has no further state: it is not changed and not removed.

**Deadline reminder of an assessment (UC-62 Send deadline reminder).**

| From | To | Who | Condition |
|---|---|---|---|
| not reminded | reminded | Scheduler | The assessment is published, its class is not closed, it closes within 24 hours, and at least one student with an active enrollment has not submitted |

A reminded assessment stays reminded; a student enrolled afterwards gets no reminder of it.

The progress state of an assessment for a student (UC-56) is not stored; it follows from the attempts and the server's time at the moment of viewing. The first condition that holds decides:

| State | Condition |
|---|---|
| Submitted | The student has at least one attempt submitted by hand or by the system |
| In progress | The student has an attempt in progress |
| Missing | The closing time has passed |
| Open | The opening time has passed |
| Upcoming | Otherwise (not open yet) |

**Audit entry and backup (UC-23 to UC-25).** An audit entry has one state: once written it never changes. A backup has the states below; the system makes no other change to a backup.

| From | To | Who | Condition |
|---|---|---|---|
| (new) | being made | Admin | UC-24; no other backup is being made |
| being made | complete | System | The database copy and the files copy are both written; the backup is listed and the audit entry is written |
| being made | (removed) | System | The backup cannot be completed (UC-24 2a); the partial backup is removed, nothing is listed and no entry is written |
| complete | (removed) | The person who operates the server machine, by hand | Never by the system |

The application has two states for a restore (UC-25): it runs, or it is stopped while the data is replaced. Only the restore procedure stops and starts it.

## 6. User interface

Interface requirements are given as designs, not as text. The designs of the screens below are made with plan task 3.4 and with the design task of each feature (a wireframe round, recorded in `DESIGN.md`). The new screens of this version are:

| Screen | Role | Use cases |
|---|---|---|
| Results of a class (tab of the class page): assessments with counts, figures and release state | Lecturer | UC-47, UC-50 |
| Results of one assessment: attempts, publication, releases | Lecturer | UC-47, UC-48, UC-49 |
| Result of one attempt: responses, keys, marks, versions | Lecturer | UC-47 |
| My results | Student | UC-51 |
| My result: one published result at its level | Student | UC-51 |
| My result, panel "Review" with the dialog "Request a review" | Student | UC-52 |
| Review requests of a class, with the dialog "Decide" | Lecturer | UC-53, UC-54 |
| Regrade a question (questions of the assessment, key in use beside the candidate keys, decisions so far) | Responsible Lecturer | UC-55, UC-54 |
| Exceptions of an assessment, with the dialog "Record exception" | Lecturer | UC-46 |
| Results of an assessment: links "Regrade a question", "Exceptions" and "Cancel attempt" | Responsible Lecturer | UC-46, UC-55 |
| Notification symbol with the unread count, on every page | Student, Lecturer, Admin | UC-59 |
| Notifications | Student, Lecturer, Admin | UC-59, UC-60 |
| Announcements of a class, with the dialog "Post announcement" | Lecturer of the class; Student of the class (reading only) | UC-58, UC-63 |
| My progress | Student | UC-56 |
| Participation of a class, with the list "Not submitted" | Lecturer of the class | UC-57 |
| Audit log (filters, list of entries, old and new values of an entry) | Admin | UC-23 |
| Backups (list of backups, start of a backup, text of the restore procedure) | Admin | UC-24, UC-25 |

The confirmation dialogs of the publication and of the two releases belong to the second screen. UC-50 has no screen of its own: it is a button of the first screen that downloads a file.

UC-54 has no screen of its own; its outcome is shown in the versions of the attempt (lecturer) and as "Corrected" on the student's result.

UC-61 and UC-62 have no screen of their own; their notifications appear on "Notifications".

UC-25 has no screen of its own: the restore runs on the server machine, and the page "Backups" shows the procedure and the name of each backup. Both pages are reached from the Admin menu.

Six screens of version 2 change: five for UC-34, UC-44 and UC-45, and the student's list of assessments for the make-up attempt (UC-46):

| Screen | Role | Use cases |
|---|---|---|
| Question banks (my banks) and the questions of a bank | Lecturer | UC-27, UC-28, UC-45 |
| Question editor | Lecturer | UC-28, UC-29 |
| Question with its versions | Lecturer | UC-29, UC-30, UC-44, UC-45 |
| Assessments of a class | Lecturer | UC-31, UC-34 |
| Assessment editor (settings, questions, totals, approval history) | Lecturer | UC-31, UC-33, UC-34, UC-35, UC-43 |
| Assessments (my assessments): the row "Make-up attempt until …" | Student | UC-36, UC-37 |

What changes on each:

- Questions of a bank: a filter "Archived"; with it, the rows carry the label "Archived". Without it, archived questions are not listed.
- Question editor: no new control. A save for a question that was archived in the meantime shows the message that the question is archived.
- Question with its versions: the action "Retire" on an approved version, for a holder of the manage permission, behind a confirmation. The action "Archive", for a holder of the author or manage permission, behind a confirmation. An archived question shows the label "Archived" with the time and none of the actions to edit, approve or archive.
- Assessments of a class: a replacement shows the line "Replaces: …" and a replaced original the line "Replaced by: …", each with a link.
- Assessment editor: the action "Replace" on a published assessment, for the responsible lecturer, behind a confirmation. The same two lines. On a new replacement, a notice that lists the questions that were left out.
- Assessments (my assessments): an assessment with an open make-up window of the student shows the row "Make-up attempt until …" and can be started inside the window.

## 7. Non-functional requirements

NFR1–NFR12 of the System-wide Requirements Outline apply. For this version the relevant ones, with the numbers the sources give, are:

| Requirement | In this version |
|---|---|
| NFR1 Performance | A publication of an assessment with 30 results is answered within 3 seconds, and all 30 students see their marks at once. The export of a class of 30 students and 5 assessments is downloaded within 5 seconds. A regrading of one question for an assessment with 30 attempts finishes within 10 seconds, and afterwards 30 of 30 attempts carry the corrected key for that question. A time extension recorded for a running attempt changes its deadline within 5 seconds. Posting an announcement to a class of 30 students, with its 30 notifications, is done within 3 seconds. Ordinary pages load within 3 seconds. |
| NFR3 Timing | Every period, deadline and state that depends on time is decided with the server time. A review request sent exactly 7 × 24 hours after the first publication is refused. An extended attempt is not submitted automatically before its new deadline. The unread count on an open page follows a new notification within 60 seconds. The check for deadline reminders runs at least every 5 minutes, so a reminder is created between 24 hours and 23 hours 55 minutes before the closing time. Attempts in progress on a replaced original are cancelled at the student's next request and within 60 seconds in every other case, as after a direct cancellation. |
| NFR4 Correctness | Each result is published once, also when two publications arrive at the same moment. The average, the highest and the lowest score on the page equal a hand calculation. A zero, "Not graded" and "Cancelled" are never shown alike. After every correction, by review or by regrading, the earlier versions of the result are still readable with their totals and reasons; no version is lost or changed, and two corrections of one result at the same moment never use one version number twice. A cancelled attempt is counted as used in every tested case. A user gets exactly one notification per event or announcement, and a notification exists only when its change was saved. An assessment gets exactly one deadline reminder, also after a restart of the server. |
| NFR5 Security | Every request is checked on the server for role, teaching assignment, responsible-lecturer designation, bank permission, ownership of the attempt or the notification, and the state of the record. Hiding a button is not enough. Only the responsible lecturer publishes, releases, exports, decides, regrades, records exceptions and replaces an assessment: of a supporting lecturer, a lecturer of another class, a student and an Admin, none succeeds. A notification is shown only to its recipient, announcements only to the members of the class, and "My progress" only to the student. The audit log and the backup functions are for the Admin role: a lecturer, a student and a request without a session are refused, 3 of 3. |
| NFR6 Privacy | Before publication a student sees no part of a result by any tested way. A student sees only the own results, requests and progress; a lecturer only those of classes they teach; an Admin none. A student sees the own responses only after the responses are released, and a correct answer or a mark per question only after the answers are released. A refused request does not show whether the result or the attempt exists. No notification contains a mark, an answer or an answer key, and "Participation" shows no mark. No audit entry contains a password, an answer key, response content or a mark, checked over every entry the coverage test produces. The content of a backup cannot be downloaded through the application. No Admin and no student reaches a question through the use cases of this version. |
| NFR7 Auditability | 100 % of the changes of the list under US-7.5 produce exactly one audit entry with actor and time, and 0 refused changes produce one. An entry is saved together with its change and cannot be edited or deleted. This covers the publication of results (with the number of results) and both releases, each decision on a review request, each correction, each regrading and each exception (with the reason), the creation and the publication of a replacement with the cancellation of its original, the archiving of a question and the retirement of a question version, each backup and each restore. Announcements, notifications and reminders are not audit entries (decided 14 Nov 2026); the event of each notification keeps who caused it and when. |
| NFR8 Usability | A lecturer finds the mark and the answers of a given student for a given assessment in under 1 minute. A student files a review request in under 2 minutes from the result page and sees its state without asking anyone. An Admin who knows the day and the person finds a given change in the audit log in under 1 minute. The symbol with the unread count is visible on every page. The pages work in current Chrome, Edge and Firefox on a laptop screen. The interface text is English; times are shown in the time zone of the browser. The exported file opens in Excel without a warning. |
| NFR9 Deployment | The backup needs no step beyond the documented start of the system, except that the backup folder must be writable by the application. The installation guide contains the restore procedure. |
| NFR10 Backup | A backup of the demo data finishes in under 2 minutes. The restore test on a second machine succeeds once before the demo: sign-in, opening a material and viewing a published result work, in under 15 minutes with the written procedure only. After a restore, 0 changes made after the backup are present and 0 material files of backup time are missing. |
| NFR11 Maintainability | Every business rule of this version has an automated test, named by the id of its acceptance criterion, with an allowed and a refused case where the rule refuses something. The restore itself and the copy of the real database are checked by hand with the written procedure. |

Other numbers: the review period is exactly 7 × 24 hours; at most one review request is open per target; an original has at most 1 replacement, and a chain of replacements never returns to an earlier assessment; a deadline reminder is created once per assessment, when 24 hours or less remain; the title of an announcement has at most 200 characters and its text at most 5,000. All tested late requests and duplicate requests are refused with a message that names the cause. The application sends no e-mail and no message outside the application.

## 8. Data

This version adds no entity that the Database Design does not already have, and it requests no change of the database: every table, column, rule and list that the five parts need is on `main`. The question type multiple answers and the ticked options of a response are in the database since the change SCR-1 was merged on 28 Nov 2026.

- **Results (UC-47 to UC-51).** The result and the result item mark of version 2 gain the publication (person and time, written once). The assessment gains the two releases (person and time each). The selected score of a student comes from the score lists of the Database Design (current and published). The class results file is not stored.
- **Review, regrading and exceptions (UC-46, UC-52 to UC-55).** The review request (one request of a student about one attempt, for the whole result or one question, with its decision), the regrading decision (for one question of one assessment: the version in use so far, the corrected version, the reason, who and when), the assessment exception (for one student in one assessment: type, reason, minutes or score rule, an optional time window, the lecturer and the time) and its link to the attempt it extends, cancels or replaces. A result gains further versions; a correction records its cause, its reason and its author.
- **Progress and notifications (UC-56 to UC-63).** The announcement (class, author, title, text, time of posting), the notification event (kind, what it concerns, who caused it, when) and the notification (one recipient, one source that is either an event or an announcement, time of reading). Progress and participation are not stored; they are read from the enrollments, the published assessments, the attempts and the published results.
- **Audit and backup (UC-23 to UC-25).** The audit entry, which every part of the system writes (Database Design, operations notes); this version adds the entries "backup created" and "restore performed". A backup is not a record of the database: it is a folder in the backup folder of the server machine, with the copy of the database, the copy of the material files and a note of who started it, when, and how large the two copies are. The safety copy of a restore lies in the same place.
- **Question bank and assessment (UC-34, UC-44, UC-45).** No new attribute. The state "retired" of a question version and the time of archiving of a question exist since version 2 of the database; UC-44 and UC-45 are the first use cases that set them. The assessment has the optional link to the assessment it replaces, with the three rules "at most one replacement per original", "same class" and "no chain that returns to an earlier assessment".

See [ERD version 3](../design/erd.md) (diagrams 2, 4, 5 and 6) and the matching [relational schemas](../design/relational-schema.md) of the Database Design (relationships ER7, ER9, ER10 and ER11 for review, regrading and exceptions). Plan task 3.5 is documented in the [data dictionary](../design/data-dictionary.md) and the [Sprint 3 data review](../design/erd-v3-review.md); it describes the same tables and adds none. The data review records the scope-to-schema mapping and distinguishes database guarantees from application responsibilities under the accepted decisions of 5 Dec 2026.

## 9. Decisions and remaining assumptions

Decisions of the Product Owner, the Scrum Master and the Tech Lead that shaped this version, with their date. They are recorded in the Business Rules, in `Questions_Human.md` (sections D and F) and in the sections "Decisions of ..." of the feature specifications. Decisions that version 2 already lists are repeated only where a use case of this version rests on them.

1. 12 Nov 2026: a cancelled attempt counts as a used attempt; a retake needs an extra-attempt exception.
2. 12 Nov 2026: a make-up sitting is granted only as an extra attempt with its own time window; a time extension only adds minutes inside the normal window.
3. 12 Nov 2026: when an enrollment stops being active during an attempt, the responsible lecturer is told by a notification and an audit entry (BR23).
4. 13 Nov 2026: a closed class is read-only for everything new: no result is published and nothing is released in it; what was published stays readable; review requests within the review period, score corrections and regrading stay possible. Recorded under BR16 on 22 Nov 2026, where it is also the rule behind the refusal to post an announcement and to create a deadline reminder in a closed class. Decision 47 adds the exceptions: in a closed class only a cancellation is recorded.
5. 13 Nov 2026: submitting only finalizes the attempt; grading runs separately, so a submitted attempt can be "Not graded" for a short time.
6. 14 Nov 2026: when only the marks are published, the student sees the total; the mark of each question appears with the released answers.
7. 14 Nov 2026: practice quizzes are published by the responsible lecturer like every other assessment; for a practice assessment the highest score counts.
8. 14 Nov 2026: the exported file holds published scores only.
9. 14 Nov 2026: "review" of class results is reading; there is no "mark as reviewed" step before publication.
10. 14 Nov 2026: a publication of results notifies the students; a release of responses or answers creates no notification.
11. 14 Nov 2026: a lecturer of the class sees the answer keys of the class's assessments without a question bank permission.
12. 14 Nov 2026: the result of a cancelled attempt does not count; "cancelled" is read from the attempt, the stored result stays as it was, is shown without marks and is neither regraded nor corrected through a review request. Recorded under BR8 on 22 Nov 2026.
13. 14 Nov 2026: a review lists the questions in the lecturer's order, although the attempt showed them shuffled.
14. 14 Nov 2026: multiple answers is a fourth question type; a question scores its full mark or zero, also when it is regraded.
15. 14 Nov 2026: the review period is exactly 7 × 24 hours from the publication, by the server time. It counts only from the first publication of a result of the attempt; a corrected score does not restart or extend it. It limits when a student may send a request, not when the lecturer decides it.
16. 14 Nov 2026: the responsible lecturer is not notified of a new review request; the list of requests is enough. A student cannot withdraw a review request.
17. 14 Nov 2026: a score is corrected only through an accepted review request or a regrading.
18. 14 Nov 2026: a regrading gives every graded attempt a new result version; only students whose published total changed are notified.
19. 14 Nov 2026: a corrected score is shown to the student at once when the earlier score was published; otherwise it waits for the publication of the results.
20. 14 Nov 2026: an extra attempt for a closed assessment must have its own time window. A midterm or final exam has exactly one attempt; a further attempt needs an extra-attempt exception.
21. 14 Nov 2026: lecturers get no class notifications; the only notification for a lecturer is the record of BR23.
22. 14 Nov 2026: a material published with a later release time notifies nobody, also when the time arrives.
23. 14 Nov 2026: students are reminded in the application before an assessment closes (BR20).
24. 14 Nov 2026: any lecturer of the class, responsible or supporting, posts announcements; an announcement is not edited, not removed and not audited.
25. 14 Nov 2026: "Missing" means closed without a submitted attempt; "My progress" covers only classes with an active enrollment. With several attempts, progress shows the score that counts; a cancelled assessment and its attempts are not shown.
26. 14 Nov 2026: the Admin does not see old and new scores in the audit log; an entry about a result holds identifiers and version numbers only.
27. 14 Nov 2026: the list of audited changes under US-7.5 is sufficient; announcements and changes of a class's status are not audited. The withdrawal of an exam from approval was added to the list on the same day.
28. 14 Nov 2026: a restore is a written procedure run with a script on the server machine, not a function of the application.
29. 14 Nov 2026: a backup is kept until a person removes it by hand, and the copy to another machine is made by hand. The system deletes neither backups nor audit entries.
30. 14 Nov 2026: two exceptions to the architecture are accepted: every part of the system writes audit entries, and the backup reads the folder of the material files directly.
31. 14 Nov 2026: only the responsible lecturer publishes, replaces and cancels. Nothing of a published assessment is edited; a correction needs a replacement (UC-34). Publishing a replacement cancels the original in the same step, with its attempts in progress.
32. 14 Nov 2026: to change the type of a question, a new question is created and the old one archived (UC-45).
33. 22 Nov 2026: UC-34, UC-44 and UC-45 move from Sprint 2 to Sprint 3.
34. 22 Nov 2026: "delete the old question" is done as archiving; the author permission is enough, also for a question with approved versions; an archived question is not restored.
35. 22 Nov 2026: a replacement still copies a question that was archived since. A draft that holds a version retired after it was added can still be submitted and published.
36. 22 Nov 2026: a finalized attempt has its result within 60 seconds.
37. 22 Nov 2026: the steps of an exam approval create no notification; an attempt cancelled with its assessment gets no notification of its own.
38. 24 Nov 2026: SRS version 2 is accepted; the specifications of features 005 and 006, with the three moved stories, are approved. Attempts cancelled together with their assessment get no audit entry of their own.
39. 28 Nov 2026: the database change SCR-1 for the question type multiple answers, written on 24 Nov 2026, is merged; the type is built in Sprint 2 with the other three.
40. 30 Nov 2026: features 005 to 008 are merged to `main`; the system test journeys and the test report of Sprint 2 follow on 1 Dec 2026.
41. Sprint 3 plan (7 to 18 Dec 2026): this document is reviewed in plan task 3.3 (7 and 8 Dec); UC-47 to UC-51 and UC-34 are built under plan task 3.6 (9 and 10 Dec), UC-46 and UC-52 to UC-55 under 3.7 (9 to 14 Dec), UC-56 to UC-63, UC-44 and UC-45 under 3.8, and UC-23 to UC-25 under 3.9.
42. 5 Dec 2026 (G1): no code of features 009 to 012 starts before this document is accepted by the Product Owner, as for Sprint 2.
43. 5 Dec 2026 (G2, G3): if plan task 3.7 runs late, the exceptions (US-4.5) are cut first, then the regrading (US-5.9); the review request and its decision stay together. The two pages and the tests of feature 012 are taken by a frontend member and the tester, not by the backend owner of plan task 3.9.
44. 5 Dec 2026 (G4): nothing more of a cancelled assessment is published, also of an original that was cancelled because its replacement was published: its results are not published, and a student cannot send a review request for one of its attempts. As before, its responses and answers are not released, it has no column in the exported file, and it is not regraded and takes no exception. Its results stay readable for the lecturers of the class. Nothing is withdrawn (confirmed by the Product Owner the same day): results published before the cancellation stay readable for their students, as every publication does, and a review request that was open when the assessment was cancelled can still be decided, as in a closed class.
45. 5 Dec 2026 (G5 to G7, G9, G10, G12): a lecturer still reads a cancelled attempt as a record; the score rule of an extra-attempt exception overrides "highest" for that student; of several attempts with the same highest score, the latest counts; a review lists the questions in the lecturer's order and shows a multiple-answers response at the same three levels as the other types; each attempt has its own review period, from the first publication of a result of that attempt; an accepted review may change the mark of any question of the attempt; attempts submitted after a regrading are marked with the corrected key from the start; exceptions are recorded for published assessments only.
46. 5 Dec 2026 (G8): UC-49 is renamed "Release responses and answers" (it was "Release correct answers"), as F5.4 is named in the backlog. It stays one use case: the release of responses is its alternative flow 1a. Use Case Diagram 3 was changed the same day.
47. 5 Dec 2026 (G11): in a closed class a time extension and an extra attempt are refused; a cancellation is still recorded.
48. 5 Dec 2026 (G13): the deadline reminder is as specified in UC-62 (one per published assessment, practice or assessed, when 24 hours or less remain, for the students with an active enrollment who have not submitted; checked every 5 minutes; none for a make-up window or an extended deadline). If plan task 3.8 runs late, the reminder may be cut; the clause about the reminder is then removed from the "Done when" of US-6.4.
49. 5 Dec 2026 (G14 to G16): on "My progress" an assessment that is open is shown as "Open"; "Upcoming" means not open yet, as on the page "Assessments". A notification about an assessment opens the page "Assessments" for a student, where the student can start it; so does the notification of an exception, by the same reasoning. "My progress" and "Assessments" stay two pages with two purposes.
50. 5 Dec 2026 (G17 to G19): the reason of an audit entry is stored and shown to the Admin as it was typed. The audit log is filtered by the seven groups of changes of US-7.5 (Accounts and roles; Enrollment and teaching; Publication of materials; Question banks; Assessments; Results; Operations), not by the kind of record. The retirement of a question version is audited, with identifiers only.
51. 5 Dec 2026 (G20): the codes UC-62 and UC-63 and the changed Use Case Diagrams 1 and 3 are taken.
52. 5 Dec 2026 (G21 to G38): the Tech Lead keeps the design of the plans: among others, a replacement is refused in a closed class; "Replace" is not offered when the original already has a replacement; publishing a replacement creates one notification; in a closed class the publication of results, the releases and an announcement are refused with the code `class_closed`; the backup is started on the page and the image of the API gets the PostgreSQL 18 client.
53. 5 Dec 2026: the Product Owner accepts this version with decisions 42 to 52, ahead of plan task 3.3 (7 and 8 Dec 2026), so that plan tasks 3.6 and 3.7 can start on time.

Changes to version 1. This version changes or extends these statements of version 1:

1. UC-23, UC-24 and UC-25 had short tables and "none in this version" as their story. They now have the stories US-7.5 and US-7.6 and the full tables of section 3.3.
2. UC-25 of version 1 let the Admin choose a backup and confirm inside the application, signed in. Since 14 Nov 2026 the restore is a written procedure with one script on the server machine: the choice and the confirmation happen there, the precondition is access to that machine, and the application is stopped while the data is replaced.
3. UC-8 Publish material and UC-9 Switch published version include UC-61: the students with an active enrollment in the class are notified when they can open the material at once. UC-10 Hide published material notifies nobody.
4. Every page of version 1 gains the notification symbol with the unread count (UC-59).

Changes to version 2. This version changes or extends these statements of version 2:

1. Section 1 and section 2 of version 2 list as "built in Sprint 3, not in this version": exceptions for single students, review and publication of results, release of answers, review requests, regrading, the list of notifications, replacing a published assessment, retiring a question version and archiving a question. All of them are specified here.
2. The sentence that the type multiple answers is built in Sprint 2 "only if the database change SCR-1 is merged by 27 Nov 2026" is out of date: the change was merged on 28 Nov 2026 and the type is built.
3. UC-34, UC-44 and UC-45 were outlines "built in Sprint 3"; their tables in section 3.3 replace the outlines. The rows of the list (section 3.1 and 3.2 of version 2) lose "Sprint 3" and "(Sprint 3)".
4. UC-44, exception 2a, and UC-45, exception 1a, said "the system refuses" for a lecturer without the needed permission. The answer is "Not allowed", as for every other permission check.
5. UC-29 Edit question and UC-30 Review question version gain the exception "The question is archived: the system refuses with the message that the question is archived." When several refusals apply, the archived question is reported first.
6. UC-43 Cancel assessment: its consequences also apply to an original that is cancelled because its replacement is published (UC-34). The bullet "Until UC-34 is built, a mistake in a published assessment is handled by cancelling it and publishing a new one" of section 4.1 no longer applies once UC-34 is built.
7. US-3.8 has its requirements in section 4.1 of this version; the sentence "The outline is UC-34; the next version of this document gives the requirements" is fulfilled.
8. UC-36 View upcoming assessments: an assessment with an open make-up window of the student is listed as open, with the end of the window ("Make-up attempt until …"). "Attempts allowed" also counts the extra attempts granted to the student.
9. UC-37 Start attempt: a student with an extra attempt and a make-up window may start inside that window although the assessment is closed; a time extension that waits for the student is added to the deadline of the attempt when it starts. After the correct answers of an assessed assessment are released, no new attempt of it can be started.
10. Section 5 of version 2: the row "approved → retired" and the row "published → cancelled" of the assessment lose "Sprint 3"; the attempt gains the transitions to cancelled by a cancellation exception (UC-46); "A finalized attempt does not change in this version" no longer holds for that case. "A correction is a new result version (Sprint 3)" is specified by UC-54.
11. UC-33, UC-40, UC-41 and UC-43 already say that students are notified. The notifications they write are shown from this version on (UC-59 to UC-61).
12. Decision 27 of version 2 ("grading has no screen in Sprint 2; the list of results stays in Sprint 3") is fulfilled by UC-47.

Still open:

Task 3.5 checked the notes of Sequence 6/10 and State 7–11 against SQL tables, enums, version history, notification sources and the absence of a database backup entity; the [data review](../design/erd-v3-review.md#kiểm-chứng) records that scope and the service-only rules under G27, while validation against future feature code remains separate.

1. The diagrams of this version were drawn on 1 Dec 2026 from the plans ("as planned"; the code does not exist yet): Sequence 6 (publication of results) and the new Sequence 10 (review request and its decision), State 7 with the cancellation exception, and the new State 8 to State 11 (review request, result version, notification, backup); `ReviewRequest.withdraw()` left Class Diagram 3. On 5 Dec 2026 State 8 and State 9 got the condition of decision 44, and UC-49 was renamed on Use Case Diagram 3. They are checked again against the code with plan task 3.5 and the design tasks of features 009 to 012. Still to draw: the design class diagram of Sprint 3, from the code, as diagrams 4c to 4e were; regrading and exceptions have no sequence diagram.
2. The designs of the screens of section 6 belong to plan task 3.4.

Still an assumption:

1. The added progress state "In progress" and the limit of 5,000 characters for the text of an announcement are chosen by the feature specification.
2. A cancelled replacement draft blocks a second replacement of the same original; accepted for the MVP in the feature specification.
3. A lecturer with the manage permission may retire any approved version, also one the lecturer wrote, and also a version of an archived question.
4. After a restore, users are signed out or keep the sessions of backup time; either is accepted, and a new sign-in always works.
5. The figures "under 2 minutes" for a backup and "under 15 minutes" for the restore test are targets of the feature specification; no other source gives them.

## 10. Where each function is specified

The three versions together cover every function of the App Functionalities list. A use case that two versions name is specified in the later one.

| Functions | Use cases | Version |
|---|---|---|
| F1.1 to F1.7 Class setup | UC-4, UC-11 to UC-18 | 1 |
| F2.1 to F2.4 Learning content | UC-3, UC-5 to UC-10, UC-19 | 1 |
| F3.1 Question bank and access | UC-26, UC-27 | 2 |
| F3.2 Questions | UC-28, UC-29 | 2 |
| F3.2 Archive a question | UC-45 | 3 |
| F3.3 Review of question versions | UC-30 | 2 |
| F3.3 Retire a question version | UC-44 | 3 |
| F3.4 to F3.6, F3.8 Assessment, exam window, publication, approval | UC-31, UC-32, UC-33, UC-35, UC-43 | 2 |
| F3.7 Replace a published assessment | UC-34 | 3 |
| F4.1 to F4.4 Assessment participation | UC-36 to UC-41 | 2 |
| F4.5 Exceptions for single students | UC-46 | 3 |
| F5.1 Automatic grading | UC-42 | 2 |
| F5.2 to F5.6 Results: review, publication, release, export, own results | UC-47 to UC-51 | 3 |
| F5.7 to F5.9 Review requests, corrections, regrading | UC-52 to UC-55 | 3 |
| F6.1 to F6.4 Progress, statistics, announcements, notifications | UC-56 to UC-63 | 3 |
| F7.1 to F7.4 Sign-in, passwords, accounts, roles | UC-1, UC-2, UC-20 to UC-22 | 1 |
| F7.5 Audit log | UC-23 | 3 |
| F7.6 Backup and restore | UC-24, UC-25 | 3 |
