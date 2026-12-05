# Feature Specification: Notifications and progress

**Feature Branch**: `011-notifications-progress` (Spec Kit feature id; working branches follow `CONTRIBUTING.md`)

**Created**: 2026-11-12

**Status**: Draft

**Sprint**: 3

**Plan task**: 3.8

**Stories**: US-6.4 In-app notifications with read state (Should, 2 points), US-6.3 Class announcement (Could, 1 point), US-6.1 Own progress and deadlines (Could, 1 point), US-6.2 Participation statistics of a class (Could, 1 point). All four stories of business process BP6 in plan task 3.8 are in this feature; the plan task also carries two stories of feature 005 (retire a question version, archive a question), which stay in `specs/005-question-bank/`. Deadline reminders (story 6 of this spec) were added by the Product Owner's decision of 14 Nov 2026 (D17); the product backlog records them in the "Done when" of US-6.4, without a story, rank or points of their own. If Sprint 3 falls behind, story 6 is the first part of this feature to be cut, and the clause about the reminder then leaves the "Done when" of US-6.4 (Decided 5 Dec 2026, G13). The statistics of marks of one assessment (count, average, highest, lowest) belong to the result review of feature 009; this feature counts participation only.

**Use cases / function codes**: Use Case Diagram 3: UC-59 View notifications, UC-60 Mark notification as read (F6.4), UC-58 Post announcement (F6.3), UC-56 View own progress (F6.1), UC-57 View class statistics (F6.2), and the shared use case UC-61 Notify affected users (no actor of its own; included by the use cases that change something a user must learn of). The numbers are those of SRS version 3 ([`srs-v3.md`](../../docs/requirements/srs-v3.md), accepted on 5 Dec 2026). SRS version 3 adds two use cases, drawn on Use Case Diagram 3 on 1 Dec 2026: UC-62 Send deadline reminder (story 6; started by the Scheduler, like UC-41 of SRS version 2) and UC-63 View class announcements (the reading side of story 3). (Decided 5 Dec 2026, G20: both codes and the changed diagram are accepted.)

**Business rules**: BR20 (affected users are notified in the application of class announcements, material updates, assessment changes, submission confirmation, result publication, corrections and review decisions; read state is kept per recipient; the decision line of 14 Nov 2026 under BR20 adds the reminder before an assessment closes, answer D17; the decision line of 5 Dec 2026 fixes the details of the reminder and the page that a notification about an assessment opens, answers G13 and G15), BR12 (a student cannot see another student's progress; staff see student work only in assigned classes; the Admin role alone sees none), BR2 (only an active enrollment gives access to current class content), BR10 (a student sees only published results); relationship ER12. Non-functional: NFR5, NFR6. Also checked by acceptance criteria of this feature: BR1 (role permissions). The rules are defined in [`docs/requirements/business-rules.md`](../../docs/requirements/business-rules.md); each acceptance criterion below names the rules it checks. Also checked by acceptance criteria of this feature: BR16 (decision of 13 Nov 2026: a closed class is read-only for everything new).

**Input**: Product backlog (Sprint 3, ranks 4, 11, 12, 15), requirements outline (BP6), Business Description (BP6, ER12), Use Case Diagram 3, Class Diagram 3 (Announcement, NotificationEvent, Notification), System Architecture (sections 3.3 rule 4 and 8: `notifications` is a sink, the client polls), Database Design (tables `announcements`, `notification_events`, `notifications`, view `v_enrollment_progress`; polling every 60 seconds).

## User Scenarios & Testing *(mandatory)*

The order follows the rank of the stories in the Sprint 3 backlog.

### User Story 1 - Read my notifications and mark them as read (Priority: P1)

A signed-in user sees how many notifications are unread, opens the list, and marks a notification as read. (US-6.4; F6.4)

**Why this priority**: Rank 4 of the sprint and the only "Should" story of this feature. Notifications are already created when an assessment is published (feature 006); without this story nobody can see them.

**Independent Test**: The responsible lecturer publishes an assessment in class A. S1 sees the unread count rise without reloading the page, opens the list, marks the notification as read; S2 still has it unread.

**Acceptance Scenarios**:

1. **AC-011-US1-01** **Given** S1 has notifications, **When** S1 opens "Notifications", **Then** they are listed newest first, each with a sentence that says what happened, the class or assessment it concerns, and the time; unread ones are marked. **Rules:** BR20.
2. **AC-011-US1-02** **Given** S1 has three unread notifications, **When** S1 is on any page, **Then** the number 3 is shown beside the notification symbol. (US-6.4 "unread count is shown") **Rules:** BR20.
3. **AC-011-US1-03** **Given** S1 has a page open and does nothing, **When** a new notification for S1 is created, **Then** the unread count on the open page rises within 60 seconds without a reload. **Rules:** none.
4. **AC-011-US1-04** **Given** an unread notification, **When** S1 marks it as read, **Then** it is shown as read, the unread count falls by one, and it stays read after a reload and on another device. **Rules:** BR20.
5. **AC-011-US1-05** **Given** one event that notified S1 and S2, **When** S1 marks the notification as read, **Then** S2's notification of the same event is still unread. (US-6.4 "read state is per user"; ER12) **Rules:** BR20.
6. **AC-011-US1-06** **Given** a notification of S2, **When** S1 asks for it or tries to mark it as read by its identifier, **Then** S1 gets "Not allowed" and nothing changes. (BR12) **Rules:** BR12.
7. **AC-011-US1-07** **Given** a notification that is already read, **When** S1 marks it as read again, **Then** nothing changes and no error is shown. **Rules:** none.
8. **AC-011-US1-08** **Given** read and unread notifications, **When** S1 chooses "Unread only", **Then** only the unread ones are listed. **Rules:** none.
9. **AC-011-US1-09** **Given** a user with no notification (a lecturer or an Admin, for example), **When** they open "Notifications", **Then** the text "No notifications." is shown and the count is not displayed. **Rules:** none.
10. **AC-011-US1-10** **Given** a notification about a class the user can open, **When** the user selects it, **Then** it is marked as read and the page it concerns is opened: a notification about an assessment of the class ("New assessment", also for a replacement, "Assessment cancelled", "Deadline reminder") opens the student's page "Assessments", and so does the notification of an exception recorded for the student; a notification about a material or an announcement opens that page of the class. (Decided 5 Dec 2026, G15) **Rules:** none.

Notifications for lecturers (Decided 14 Nov 2026, D15): a lecturer receives no notification besides the record of BR23 (a student's enrollment stopped being active during an attempt), which feature 007 sends to the responsible lecturer. US-6.4 is written for "a student or lecturer" and F6.4 names Student, Lecturer and Admin: every user has the list and the count, and the notifications that this feature creates go to students only. A notification about a colleague's announcement or about a new review request (Sequence 6) is not part of the MVP.

---

### User Story 2 - Be notified of material updates and of my submission (Priority: P2)

The list shows every event of BR20. Material updates, which feature 004 left to this feature, are created here; the confirmation of a submission is created by feature 007 and shown here; the other events come from features 006, 009 and 010. (US-6.4; BR20; use case "Notify affected users")

**Why this priority**: Part of the same story as P1: the list is only as useful as the events in it. Feature 004 left the notification of material updates to this feature; with them and with a sentence for every kind of event, BR20 is complete.

**Independent Test**: The responsible lecturer publishes a material in class A: S1 and S2 are notified, a suspended student is not. S1 submits an attempt: S1 is notified that the submission was received.

**Acceptance Scenarios**:

1. **AC-011-US2-01** **Given** class A with the active students S1 and S2, **When** the responsible lecturer publishes a material that students can open at once, **Then** S1 and S2 each get one notification "New material" with the title of the material. (BR20 "material updates") **Rules:** BR20.
2. **AC-011-US2-02** **Given** a material published in class A, **When** the responsible lecturer switches it to a newer version, **Then** S1 and S2 each get one notification "Material updated". **Rules:** BR20.
3. **AC-011-US2-03** **Given** a student of class A whose enrollment is suspended, withdrawn or completed, **When** a material is published or updated, **Then** that student gets no notification. (BR2) **Rules:** BR2.
4. **AC-011-US2-04** **Given** a material published with a release time in the future, or hidden, **When** it is saved, **Then** nobody is notified; nobody is notified when the release time arrives either. (Decided 14 Nov 2026, D16) **Rules:** BR20.
5. **AC-011-US2-05** **Given** S1 has an attempt in progress, **When** S1 submits it, or the system submits it at the deadline, **Then** S1 gets one notification "Submission received" with the title of the assessment and the time. (BR20 "submission confirmation") **Rules:** BR20.
6. **AC-011-US2-06** **Given** a publication or a submission that is refused, **When** the request ends, **Then** nobody is notified. **Rules:** none.
7. **AC-011-US2-07** **Given** the notifications created by other features (assessment published or cancelled; results published; result corrected; review decided; exception recorded; for the responsible lecturer, a student's enrollment changed during an attempt), **When** the recipient opens the list, **Then** each is shown with a sentence of its own that names the assessment. **Rules:** BR20.
8. **AC-011-US2-08** **Given** the responsible lecturer publishes a replacement of a published assessment (feature 006), **When** a student of the class opens "Notifications", **Then** the student has one notification that names the replacement and says that the earlier version is cancelled, and no second notification "Assessment cancelled" for the original. (Decided 5 Dec 2026, G25) **Rules:** BR20.

---

### User Story 3 - Post a class announcement (Priority: P3)

A lecturer of a class posts an announcement; every enrolled student is notified and can read it on the class page. (US-6.3; F6.3)

**Why this priority**: Rank 11 of the sprint ("Could"). It uses the notifications of P1.

**Independent Test**: As L2 (supporting lecturer of class A), post an announcement; S1 and S2 see a new notification and the announcement on the class page; S3, who is not enrolled, cannot read it.

**Acceptance Scenarios**:

1. **AC-011-US3-01** **Given** L2 teaches class A as responsible or supporting lecturer, **When** L2 posts an announcement with a title and a text, **Then** it is saved with L2 as author and the time of posting, it appears first in the "Announcements" of the class, and every student with an active enrollment in class A gets one notification with the title. (US-6.3 "Enrolled students are notified") **Rules:** BR20.
2. **AC-011-US3-02** **Given** an announcement in class A, **When** S1 (enrolled) opens the announcements of class A, **Then** S1 reads title, text, author and time. **Rules:** none.
3. **AC-011-US3-03** **Given** S3 is not enrolled in class A, or a lecturer does not teach it, **When** they request the announcements of class A, **Then** they get "Not allowed". **Rules:** BR1, BR2.
4. **AC-011-US3-04** **Given** a student of class A whose enrollment is suspended, **When** an announcement is posted, **Then** that student gets no notification. **Rules:** BR2.
5. **AC-011-US3-05** **Given** an empty title, an empty text, or a title of more than 200 characters, **When** the lecturer posts, **Then** it is refused with the reason and nothing is saved. **Rules:** none.
6. **AC-011-US3-06** **Given** a student, an Admin, or a lecturer who does not teach class A, **When** they try to post in class A, **Then** they get "Not allowed". **Rules:** BR1.
7. **AC-011-US3-07** **Given** class A is closed, **When** a lecturer tries to post, **Then** it is refused because a closed class is read-only; the earlier announcements can still be read. **Rules:** BR16.
8. **AC-011-US3-08** **Given** a student who is enrolled after an announcement was posted, **When** the student opens the class announcements, **Then** the earlier announcement is listed; no notification is created for it afterwards. **Rules:** none.
9. **AC-011-US3-09** **Given** an announcement that was posted, **When** its author or any other user looks for a way to change or remove it, **Then** there is none. (Decided 14 Nov 2026, D18) **Rules:** none.

---

### User Story 4 - See my progress and deadlines (Priority: P4)

A student sees, for each of their classes, which assessments are submitted, missing, open and upcoming, with the dates. (US-6.1; F6.1)

**Why this priority**: Rank 12 of the sprint ("Could"). It reads data that exists since Sprint 2 and creates nothing.

**Independent Test**: As S1, open "My progress": the assessment S1 submitted is shown as submitted, a closed assessment S1 never took as missing, an open one as open with its closing time, one that has not opened yet as upcoming.

**Acceptance Scenarios**:

1. **AC-011-US4-01** **Given** S1 has an active enrollment in class A with published assessments, **When** S1 opens "My progress", **Then** class A is shown with the number of published assessments, the number S1 has submitted, and the list of assessments with opening time, closing time and a state. (US-6.1) **Rules:** none.
2. **AC-011-US4-02** **Given** an assessment for which S1 has at least one submitted attempt (by hand or by the system), **Then** its state is "Submitted". **Rules:** none.
3. **AC-011-US4-03** **Given** an assessment whose closing time has passed and for which S1 has no submitted attempt, **Then** its state is "Missing". (Decided 14 Nov 2026, D19) **Rules:** none.
4. **AC-011-US4-04** **Given** an assessment that has not closed yet and for which S1 has no submitted attempt, **Then** its state is "In progress" if S1 has an attempt running, otherwise "Open" when its opening time has passed and "Upcoming" when it has not opened yet; its closing time is shown as the deadline. These assessments are listed first, the nearest deadline first. (Decided 5 Dec 2026, G14) **Rules:** none.
5. **AC-011-US4-05** **Given** S1's result of an assessment is published, **Then** the page shows the published score beside the assessment; **Given** it is not published, **Then** no score is shown. When S1 has several attempts with a published result, the score shown is the one that counts: for a practice assessment the highest. (BR10; decision C7 of 14 Nov 2026) **Rules:** BR10.
6. **AC-011-US4-06** **Given** an assessment that is a draft, waiting for approval or cancelled, **Then** it is not listed; an attempt that was cancelled together with its assessment is therefore never shown as "Missing". (Decision C9 of 14 Nov 2026) **Rules:** none.
7. **AC-011-US4-07** **Given** S1, **When** S1 opens "My progress", **Then** only S1's own data is shown, and there is no way to ask for another student's progress. (BR12) **Rules:** BR12.
8. **AC-011-US4-08** **Given** a lecturer or an Admin without the Student role, **When** they request "My progress", **Then** they get "Not allowed". **Rules:** BR1.

---

### User Story 5 - See who has not submitted (Priority: P5)

A lecturer of a class sees, per assessment, how many students have submitted and who has not. (US-6.2; F6.2)

**Why this priority**: Rank 15, the last of the sprint ("Could").

**Independent Test**: As L1, open "Participation" of class A: each published assessment shows the counts; for the assessment that S2 did not submit, S2 is listed under "Not submitted".

**Acceptance Scenarios**:

1. **AC-011-US5-01** **Given** class A with published assessments, **When** L1 or L2 opens "Participation", **Then** each published assessment is listed with its closing time and the numbers of students who submitted, who have an attempt in progress and who have not submitted, out of the students with an active enrollment. (US-6.2 "counts of submitted and missing attempts per assessment") **Rules:** none.
2. **AC-011-US5-02** **Given** an assessment in the list, **When** the lecturer opens its "Not submitted" list, **Then** the students without a submitted attempt are listed with student code and name, and whether an attempt is in progress. (US-6.2 "so that I see who has not submitted") **Rules:** none.
3. **AC-011-US5-03** **Given** a student whose enrollment is suspended, withdrawn or completed, **Then** the student is not counted and not listed. **Rules:** BR2.
4. **AC-011-US5-04** **Given** a lecturer who does not teach class A, a student, or an Admin, **When** they request the participation of class A, **Then** they get "Not allowed". (BR12) **Rules:** BR12.
5. **AC-011-US5-05** **Given** the participation page, **Then** it shows no mark and no answer. **Rules:** BR12.

---

### User Story 6 - Be reminded before an assessment closes (Priority: P6)

A student who has not submitted an assessment gets one reminder in the notification list when the assessment closes within 24 hours. (Decision D17 of 14 Nov 2026; kind "deadline reminder" of the data model)

**Why this priority**: The story has no rank in the Sprint 3 backlog: the Product Owner added it on 14 Nov 2026 (D17, "deadline reminders are needed"). It is numbered last so that the other stories keep their numbers. It needs only story 1 (the list and the count) and can be built right after it.

**Independent Test**: The responsible lecturer publishes an assessment in class A that closes in 2 hours. Within 5 minutes S1, who has not submitted, sees "Deadline reminder" with the title and the closing time in "Notifications"; after further checks of the system there is still exactly one reminder.

**Acceptance Scenarios**:

1. **AC-011-US6-01** **Given** a published assessment of class A that closes in at most 24 hours, and S1 with an active enrollment in class A and no submitted attempt of it, **When** the system makes its next check (at most 5 minutes later), **Then** S1 gets one notification "Deadline reminder" with the title of the assessment and its closing time. **Rules:** BR20.
2. **AC-011-US6-02** **Given** S2 has a submitted attempt of that assessment (submitted by hand or by the system), **When** the reminder is created, **Then** S2 gets none. **Rules:** BR20.
3. **AC-011-US6-03** **Given** S1 has an attempt in progress and no submitted attempt, **When** the reminder is created, **Then** S1 gets it. **Rules:** BR20.
4. **AC-011-US6-04** **Given** the reminder of an assessment was created, **When** the system checks again, any number of times and also after a restart, **Then** nobody gets a second reminder of that assessment. **Rules:** none.
5. **AC-011-US6-05** **Given** an assessment that closes in more than 24 hours, or that has already closed, **When** the system checks, **Then** no reminder is created for it. **Rules:** BR20.
6. **AC-011-US6-06** **Given** an assessment that is a draft, waiting for approval, approved but not published, or cancelled, or an assessment of a closed class, **When** the system checks, **Then** no reminder is created for it. **Rules:** BR16.
7. **AC-011-US6-07** **Given** a student of class A whose enrollment is suspended, withdrawn or completed, **When** the reminder is created, **Then** that student gets none. (BR2) **Rules:** BR2.
8. **AC-011-US6-08** **Given** an assessment that is published less than 24 hours before it closes, **When** it is published, **Then** the students get the notification "New assessment" at once and the reminder at the system's next check (at most 5 minutes later). **Rules:** BR20.
9. **AC-011-US6-09** **Given** S1 received a reminder, **When** S1 opens "Notifications", **Then** the reminder is in the same list as every other notification, it is counted in the unread count, it can be marked as read, and selecting it opens the student's page "Assessments". (Decided 5 Dec 2026, G15) **Rules:** BR20.
10. **AC-011-US6-10** **Given** the lecturers of class A and the Admin, **When** the reminder is created, **Then** none of them gets one. (D15) **Rules:** none.

---

### Edge Cases

- **Same event twice for one user**: a user gets at most one notification per event and at most one per announcement.
- **The acting lecturer** is not notified of their own action: recipients are students.
- **A user with several roles** has one list for all roles.
- **Account suspended**: notifications created while the account was suspended are in the list when it is reactivated; an enrollment that is not active receives none.
- **Enrollment ends after a notification was created**: the notification stays in the user's list; selecting it may lead to "Not allowed" when the class can no longer be opened.
- **Many notifications**: the list is paged, 20 per page.
- **Polling while signed out or with the browser tab in the background**: the count is not requested; it is fetched again when the tab is shown.
- **Announcement text**: plain text; line breaks are kept; no formatting and no attachments.
- **Announcements cannot be edited or removed.** (Decided 14 Nov 2026, D18)
- **A class without students**: an announcement is saved and nobody is notified.
- **Progress, no enrollment**: "You are not enrolled in a class." A class in which the enrollment is no longer active is not shown on the progress page (the student's published results stay available in feature 009).
- **Individual exceptions**: a make-up window or a time extension granted to one student (feature 010) does not change the dates shown on the progress page; the student is told by the notification of the exception. No reminder is created for a personal window: reminders follow the closing time of the assessment.
- **A cancelled attempt** does not count as submitted. A cancelled assessment is listed neither on "My progress" nor on "Participation", whatever the state of its attempts.
- **Several attempts** (a practice assessment may allow more than one): the assessment is "Submitted" as soon as one attempt is submitted; the score shown is the one that counts.
- **Reminder, everybody has submitted**: nobody is notified.
- **Reminder, assessment not open yet**: an assessment that closes within 24 hours gets its reminder also when it has not opened yet; the reminder names the closing time.
- **Reminder, several attempts allowed**: a student who has submitted one attempt gets no reminder, even with attempts left.
- **Reminder, later changes**: a student who submits after the reminder keeps it in the list; when the assessment is cancelled afterwards, the reminder stays and the student gets "Assessment cancelled". A student who is enrolled after the reminder was created gets none.
- **Reminder, system not running**: when the system was stopped and starts again before the assessment closes, the reminder is created at the start; after the closing time none is created.
- **Participation of a closed class** can still be read.
- **Time**: "closed", "open", "upcoming" and "missing" are decided with the server's time, never the browser's.

## Requirements *(mandatory)*

### Functional Requirements

Notifications (US-6.4, BR20)

- **FR-001**: The system MUST show every signed-in user their own notifications, newest first, in pages, each with what happened, what it concerns and when, and whether it is read. (Story 1; F6.4)
- **FR-002**: The system MUST show the number of the user's unread notifications on every page after sign-in. (Story 1; US-6.4)
- **FR-003**: The unread count on an open page MUST follow new notifications within 60 seconds without a reload, by asking the server at that interval; no permanent connection is used. (Story 1; Architecture section 8; Database Design, access paths)
- **FR-004**: A user MUST be able to mark one of their notifications as read; the time of reading is stored for that user only. Marking a read notification again changes nothing. (Story 1; BR20; ER12)
- **FR-005**: A user MUST NOT read, count or mark a notification of another user; such a request is refused with "Not allowed" whether or not the notification exists. (Story 1; BR12; Constitution II)
- **FR-006**: The list MUST be filterable to unread notifications only. (Story 1)
- **FR-007**: When a material becomes available to the students of a class by a publication, or a published material is switched to another version, the system MUST notify every student with an active enrollment in that class. A publication that is hidden or not yet released notifies nobody; hiding a material and showing it again notify nobody; the arrival of a later release time notifies nobody. (Story 2; BR20; feature 004, open question 4; decided 14 Nov 2026, D16)
- **FR-008**: When an attempt is submitted, by the student or by the system at the deadline, the system MUST notify that student that the submission was received. The notification is created by feature 007; this feature checks it and shows it. (Story 2; BR20)
- **FR-009**: A notification MUST be created together with the change that causes it: a refused or failed change creates none, and a saved change always has its notifications. (Story 2; Architecture 3.3 rule 4)
- **FR-010**: One event MUST be stored once and give one notification per recipient; the read state MUST NOT be stored on the shared event or announcement. An event caused by the system has no acting user. (Stories 1 and 2; ER12)
- **FR-011**: The list MUST show a sentence of its own for each kind of event: material update, assessment published, published as a replacement (Decided 5 Dec 2026, G25) or cancelled, deadline reminder, submission received, results published, result corrected, review decided, exception recorded, class announcement, and, for the responsible lecturer, a student's enrollment that changed during an attempt. (Stories 2 and 6; BR20; BR23)
- **FR-012**: Only students with an active enrollment in the class MUST receive the notifications of class events (announcements, material updates, assessment changes, deadline reminders). (Stories 2, 3 and 6; BR2)

Announcements (US-6.3)

- **FR-013**: A lecturer with a current teaching assignment in a class, responsible or supporting, MUST be able to post an announcement with a title (1 to 200 characters) and a text (1 to 5,000 characters) in that class. The author and the time of posting are stored. A posted announcement cannot be changed or removed. (Story 3; F6.3; ER12; decided 14 Nov 2026, D18)
- **FR-014**: Posting an announcement MUST notify every student with an active enrollment in the class, once. (Story 3; US-6.3)
- **FR-015**: Lecturers of the class and students with an active enrollment MUST be able to read the announcements of the class, newest first; everyone else is refused with "Not allowed". (Story 3; BR1, BR2)
- **FR-016**: Posting in a closed class MUST be refused; its announcements stay readable. (Story 3; SRS version 1, US-1.2: "nothing new is published" in a closed class)

Progress (US-6.1)

- **FR-017**: A student MUST see, for each class in which their enrollment is active, the number of published assessments, the number they have submitted, and each published assessment with opening time, closing time and one state: Submitted, In progress, Missing, Open or Upcoming, as defined in story 4. (Story 4; US-6.1; F6.1; decided 5 Dec 2026, G14)
- **FR-018**: The progress page MUST show the student's published score of an assessment when there is one, and no score otherwise. With several attempts it is the score that counts under the score policy of the assessment (the highest for a practice assessment). (Story 4; BR10; Business Description BP6; decision C7 of 14 Nov 2026)
- **FR-019**: The progress page MUST contain only the data of the signed-in student. (Story 4; BR12; NFR6)

Participation (US-6.2)

- **FR-020**: A lecturer with a current teaching assignment in a class MUST see, for each published assessment of the class, the number of students with an active enrollment and how many of them have submitted, have an attempt in progress, or have not submitted. (Story 5; US-6.2; F6.2)
- **FR-021**: The lecturer MUST be able to list, for one assessment, the students with an active enrollment who have not submitted, with student code, name and whether an attempt is in progress. (Story 5; US-6.2)
- **FR-022**: Participation data MUST be refused to anyone who does not teach the class, including the Admin, and MUST contain no mark and no answer. (Story 5; BR12)

General

- **FR-023**: Every decision about time on these pages (closed, open, upcoming, missing) MUST use the server's time. (Constitution, Technical Constraints)
- **FR-024**: The system MUST NOT send notifications by e-mail or any channel outside the application. (SRS version 1, constraints: no e-mail sending; BR20 "in the application")

Deadline reminders (decision D17 of 14 Nov 2026)

- **FR-025**: For every published assessment of a class that is not closed, the system MUST create one deadline reminder when the closing time of the assessment is at most 24 hours away and has not passed. The recipients are the students with an active enrollment in the class who have no submitted attempt of that assessment, submitted by hand or by the system, at that moment. (Story 6; D17)
- **FR-026**: The system MUST look for assessments that are due for a reminder without any user action, at least every 5 minutes and once when it starts. (Story 6)
- **FR-027**: A reminder MUST be created at most once per assessment, however often the system checks; a student never gets two reminders of the same assessment. An assessment that is not published, is cancelled, has closed or belongs to a closed class gets none. (Story 6)
- **FR-028**: A reminder MUST be shown in the same notification list and unread count as the other notifications, with the title of the assessment and its closing time. It has no acting user and is sent inside the application only (FR-024). (Story 6; ER12)

### Key Entities

- **Announcement**: a message of a lecturer to one class: title, text, author, time of posting. It belongs to exactly one class and has one staff author. (ER12)
- **Notification event**: something that happened and concerns several users: its kind (material update, assessment change, deadline reminder, submission confirmed, result published, result corrected, review decision, exception decision), the record it is about, a few display values, the acting user if there is one, the time. (ER12)
- **Notification**: one user's copy of one event or one announcement, with the time it was created and the time that user read it, if ever. Exactly one source: an event or an announcement. (ER12)
- **Progress** and **participation** are not stored: they are derived from enrollments, assessments, attempts and published results. (ER13: derived statistics are not entities)

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A student sees a new notification's count on an open page within 60 seconds of the event, without reloading, in 10 of 10 trials.
- **SC-002**: In every tested case, a user receives a notification only for classes in which they hold an active enrollment, and reads only their own notifications (0 leaks across the tested roles and classes).
- **SC-003**: After one lecturer action that concerns a class of 30 students, all 30 have their notification and the lecturer's page answers within 3 seconds.
- **SC-004**: A lecturer posts an announcement in under 1 minute, and 100% of the students with an active enrollment are notified.
- **SC-005**: A student finds the next deadline on "My progress" within 10 seconds of opening it: it is the first line.
- **SC-006**: For the seeded class, the counts on "Participation" equal a hand count of the attempts, and every student without a submission is in the "Not submitted" list (0 missing, 0 extra).
- **SC-007**: Reading a notification as one user never changes the read state of another user, checked for every kind of notification.
- **SC-008**: For every tested assessment, each student without a submitted attempt has exactly one reminder within 6 minutes of the moment the assessment comes within 24 hours of its closing time (or of its publication, when that is later), and a student who has submitted has none; after ten further checks of the system there are 0 duplicates.

## Assumptions

- **Recipients of this feature's notifications are students** (Decided 14 Nov 2026, D15). Every event of BR20 concerns the students of a class or one student. Lecturers and Admins have the list and the count; the responsible lecturer finds there the BR23 record that feature 007 sends, and nothing more.
- **Material with a later release time** (Decided 14 Nov 2026, D16): nobody is notified when it is saved, and nobody is notified when the release time arrives. Students find the material on the class page. The timed check of story 6 looks at the closing times of assessments only.
- **Deadline reminders are part of the MVP** (Decided 14 Nov 2026, D17; changed from the draft, which had none). The answer of 14 Nov 2026 said only that reminders are needed. The details below were the simplest reading and are decided (Decided 5 Dec 2026, G13):
  - one reminder per assessment, 24 hours before it closes, and no second one closer to the closing time;
  - only students without a submitted attempt are reminded; a student with an attempt in progress is reminded;
  - every published assessment gets a reminder, practice or assessed, with no switch per assessment and no setting per student;
  - an assessment published less than 24 hours before it closes gets its reminder at the next check after publication;
  - there is no reminder before the opening time and none for a personal make-up window;
  - the system checks every 5 minutes, so a reminder can be up to 5 minutes late.
- **Place of story 6 in the sprint** (Decided 5 Dec 2026, G13): the backlog gives it no rank and no points. It is planned after the existing stories, and it is the first part of this feature to be cut. The Product Owner's answer: "If Sprint 3 is late, the reminder may be cut, and the clause about the reminder is then removed from the 'Done when' of US-6.4." US-6.4 then counts as done without the reminder. The line of the product backlog is changed only when the story is really cut; what is dropped with it is listed in tasks.md, "Incremental Delivery".
- **Announcements are posted at once** (Decided 14 Nov 2026, D18). There is no draft, no later editing and no removal; Class Diagram 3 has the single operation "publish".
- **Any lecturer of the class may post**, not only the responsible lecturer (Decided 14 Nov 2026, D18): F6.3 names "Lecturer", and BR16 does not list announcements among the acts of the responsible lecturer.
- **Announcement length** of 5,000 characters is chosen for this spec; the sources set none.
- **"Missing"** means closed without a submitted attempt (Decided 14 Nov 2026, D19). An assessment that is open, with no submitted and no running attempt, is **"Open"**; **"Upcoming"** is used only before the opening time, as on the page "Assessments" (Decided 5 Dec 2026, G14; changed from the draft, in which "Upcoming" covered both not yet open and open). "In progress" is added so that a running attempt is not shown as open. US-6.1 names three groups (submitted, missing and upcoming); "Open" and "Upcoming" together are its third group.
- **Classes on the progress page** are those with an active enrollment (Decided 14 Nov 2026, D19); deadlines of a class the student has left do not matter to them.
- **Participation counts students with an active enrollment**, whatever the date of the assessment.
- **The unread count is asked every 60 seconds** while the page is visible, as the Database Design assumes for its index.
- **Not in this feature**: e-mail, push messages, a permanent connection, notification settings per user, reminder settings per assessment, "mark all as read", statistics of marks (feature 009), official attendance (outside the MVP).
- **"My progress" and the page "Assessments" of feature 007** (stated 1 Dec 2026; two pages with two jobs: Decided 5 Dec 2026, G16). Feature 007 built the student page "Assessments" (US-4.1): the published assessments of the student's classes, each marked "Upcoming" (not open yet), "Open" or "Closed" by the time, with the attempts allowed, used and left and the buttons "Start" and "Resume". It is the page on which a student acts. "My progress" is the page on which a student looks back: per class, what is submitted and what is missing, with the published score. Both pages list the same assessments, so "My progress" shows no number of attempts and no button to start or resume; the student uses "Assessments" for that, and a notification about an assessment opens "Assessments" (Decided 5 Dec 2026, G15). "Upcoming" means "not open yet" on both pages, and an open assessment that is not handed in is "Open" on both (Decided 5 Dec 2026, G14).
- **Depends on**: sign-in and class checks (feature 002), classes and enrollments (003), material publication (004), assessments and the creation of notifications at publication (006), attempts (007). The notifications of results, corrections, review decisions and exceptions are created by features 009 and 010 and shown by this one. Story 6 reads published assessments (006), enrollments (003) and attempts (007) and needs no change in those features.

## Decisions of 14 Nov 2026

Answered by the Product Owner and the Scrum Master (`Questions_Human.md`, D15 to D19):

- **D15**: lecturers receive no notification besides the BR23 record of feature 007; this feature notifies students only.
- **D16**: a material published with a release time in the future notifies nobody, neither when it is saved nor when the release time arrives.
- **D17**: deadline reminders are part of the MVP: one reminder per assessment, 24 hours before it closes, to the students of the class who have not submitted (changed from the draft; story 6, FR-025 to FR-028, SC-008). The details listed under Assumptions were confirmed on 5 Dec 2026 (G13).
- **D18**: every lecturer of the class, responsible or supporting, may post an announcement; a posted announcement cannot be edited or removed.
- **D19**: "Missing" means that the assessment has closed and the student has no submitted attempt; "My progress" shows only the classes in which the enrollment is active.

Decisions of the same day on other features that touch this one: C7 (a practice assessment may allow several attempts and the highest score counts: AC-011-US4-05, FR-018) and C9 (cancelling an assessment cancels its attempts in progress: AC-011-US4-06).

## Revision of 1 Dec 2026 (Sprints 1 and 2 as built)

The specification was read against the code of features 001 to 008 on `main` and against the database scripts. No acceptance criterion and no requirement changes its text.

- The use cases have the numbers of SRS version 3 (header).
- BR20 carries the reminder since the decision line of 14 Nov 2026; the header no longer says that the rule does not list it.
- The notifications that story 2 displays are written by features 006 and 007 as their plans said: assessment published and cancelled, submission received (by hand and automatic), and the record of BR23 for the responsible lecturer. Material updates are not written by any code yet; story 2 adds them.
- "My progress" is set beside the page "Assessments" that feature 007 built (Assumptions).
- Still to confirm by the Product Owner on 1 Dec 2026: the details of the reminder and the rank of story 6 (Assumptions), the label "Upcoming", and the page a notification about an assessment opens for a student (plan.md, open questions 10 to 12). Answered on 5 Dec 2026 (section below).

## Decisions of 5 Dec 2026

Answered by the Product Owner and the Tech Lead (`Questions_Human.md`, section G). Changed from what this specification assumed:

- **G14**: on "My progress" an assessment that is open, with no submitted and no running attempt, is "Open"; "Upcoming" is used only before the opening time. The states are Submitted, In progress, Missing, Open and Upcoming (AC-011-US4-04, FR-017, FR-023, Assumptions). The server still decides with its own time whether an assessment has opened; the browser's clock decides nothing.
- **G15**: a notification about an assessment ("New assessment", also for a replacement, "Assessment cancelled", "Deadline reminder") opens the student's page "Assessments", where the student can start the attempt, and not the page of the class (AC-011-US1-10, AC-011-US6-09). The notification of an exception (`exception_decision`) opens the same page, by the same reasoning: the extra attempt or the make-up sitting is started there.
- **G13**: the details of the reminder stay as written (Assumptions). The Product Owner adds: if Sprint 3 is late, the reminder may be cut, and the clause about the reminder is then removed from the "Done when" of US-6.4. Story 6 is the first part of this feature to be cut (header, Assumptions; tasks.md, "Incremental Delivery").

Kept as written, now decided:

- **G16**: "My progress" and "Assessments" stay two pages with two jobs (Assumptions).
- **G20**: the codes UC-62 Send deadline reminder and UC-63 View class announcements, and the changed Use Case Diagram 3, are accepted (header).
- **G25**: the publication of a replacement gives the students one notification, which carries the original assessment and is worded as a replacement by this feature; the cancelled original gets no notification of its own. AC-011-US2-08 is added for it, and FR-011 names it.

The decisions G1, G26, G27, G28 and G35 concern the plan and the tasks (plan.md, "Decisions of 5 Dec 2026").
