# Feature Specification: Notifications and progress

**Feature Branch**: `011-notifications-progress` (Spec Kit feature id; working branches follow `CONTRIBUTING.md`)

**Created**: 2026-11-12

**Status**: Draft

**Sprint**: 3

**Plan task**: 3.8

**Stories**: US-6.4 In-app notifications with read state (Should, 2 points), US-6.3 Class announcement (Could, 1 point), US-6.1 Own progress and deadlines (Could, 1 point), US-6.2 Participation statistics of a class (Could, 1 point). All four stories of plan task 3.8 are in this feature. The statistics of marks of one assessment (count, average, highest, lowest) belong to the result review of feature 009; this feature counts participation only.

**Use cases / function codes**: Use Case Diagram 3: View notifications, Mark notification as read (F6.4), Post announcement (F6.3), View own progress (F6.1), View class statistics (F6.2), and the shared use case Notify affected users. There is no SRS for Sprint 3 yet; the use cases have no UC number.

**Business rules**: BR20 (affected users are notified in the application of class announcements, material updates, assessment changes, submission confirmation, result publication, corrections and review decisions; read state is kept per recipient), BR12 (a student cannot see another student's progress; staff see student work only in assigned classes; the Admin role alone sees none), BR2 (only an active enrollment gives access to current class content), BR10 (a student sees only published results); relationship ER12. Non-functional: NFR5, NFR6.

**Input**: Product backlog (Sprint 3, ranks 4, 11, 12, 15), requirements outline (BP6), Business Description (BP6, ER12), Use Case Diagram 3, Class Diagram 3 (Announcement, NotificationEvent, Notification), System Architecture (sections 3.3 rule 4 and 8: `notifications` is a sink, the client polls), Database Design (tables `announcements`, `notification_events`, `notifications`, view `v_enrollment_progress`; polling every 60 seconds).

## User Scenarios & Testing *(mandatory)*

The order follows the rank of the stories in the Sprint 3 backlog.

### User Story 1 - Read my notifications and mark them as read (Priority: P1)

A signed-in user sees how many notifications are unread, opens the list, and marks a notification as read. (US-6.4; F6.4)

**Why this priority**: Rank 4 of the sprint and the only "Should" story of this feature. Notifications are already created when an assessment is published (feature 006); without this story nobody can see them.

**Independent Test**: The responsible lecturer publishes an assessment in class A. S1 sees the unread count rise without reloading the page, opens the list, marks the notification as read; S2 still has it unread.

**Acceptance Scenarios**:

1. **Given** S1 has notifications, **When** S1 opens "Notifications", **Then** they are listed newest first, each with a sentence that says what happened, the class or assessment it concerns, and the time; unread ones are marked.
2. **Given** S1 has three unread notifications, **When** S1 is on any page, **Then** the number 3 is shown beside the notification symbol. (US-6.4 "unread count is shown")
3. **Given** S1 has a page open and does nothing, **When** a new notification for S1 is created, **Then** the unread count on the open page rises within 60 seconds without a reload.
4. **Given** an unread notification, **When** S1 marks it as read, **Then** it is shown as read, the unread count falls by one, and it stays read after a reload and on another device.
5. **Given** one event that notified S1 and S2, **When** S1 marks the notification as read, **Then** S2's notification of the same event is still unread. (US-6.4 "read state is per user"; ER12)
6. **Given** a notification of S2, **When** S1 asks for it or tries to mark it as read by its identifier, **Then** S1 gets "Not allowed" and nothing changes. (BR12)
7. **Given** a notification that is already read, **When** S1 marks it as read again, **Then** nothing changes and no error is shown.
8. **Given** read and unread notifications, **When** S1 chooses "Unread only", **Then** only the unread ones are listed.
9. **Given** a user with no notification (a lecturer or an Admin, for example), **When** they open "Notifications", **Then** the text "No notifications." is shown and the count is not displayed.
10. **Given** a notification about a class the user can open, **When** the user selects it, **Then** it is marked as read and the page of that class is opened.

Notifications for lecturers: [NEEDS CLARIFICATION: US-6.4 is written for "a student or lecturer" and F6.4 names Student, Lecturer and Admin, but the events that BR20 lists concern students. The one notification a lecturer receives today is the record of BR23 (a student's enrollment stopped being active during an attempt), sent to the responsible lecturer by feature 007. A new review request (Sequence 6) has no place in the data model. Should lecturers be notified of anything more in the MVP, for example class announcements posted by a colleague or new review requests?] The plan gives every user the list and the count, shows the BR23 record, and creates the notifications of this feature for students only.

---

### User Story 2 - Be notified of material updates and of my submission (Priority: P2)

The list shows every event of BR20. Material updates, which feature 004 left to this feature, are created here; the confirmation of a submission is created by feature 007 and shown here; the other events come from features 006, 009 and 010. (US-6.4; BR20; use case "Notify affected users")

**Why this priority**: Part of the same story as P1: the list is only as useful as the events in it. Feature 004 left the notification of material updates to this feature; with them and with a sentence for every kind of event, BR20 is complete.

**Independent Test**: The responsible lecturer publishes a material in class A: S1 and S2 are notified, a suspended student is not. S1 submits an attempt: S1 is notified that the submission was received.

**Acceptance Scenarios**:

1. **Given** class A with the active students S1 and S2, **When** the responsible lecturer publishes a material that students can open at once, **Then** S1 and S2 each get one notification "New material" with the title of the material. (BR20 "material updates")
2. **Given** a material published in class A, **When** the responsible lecturer switches it to a newer version, **Then** S1 and S2 each get one notification "Material updated".
3. **Given** a student of class A whose enrollment is suspended, withdrawn or completed, **When** a material is published or updated, **Then** that student gets no notification. (BR2)
4. **Given** a material published with a release time in the future, or hidden, **When** it is saved, **Then** nobody is notified.
5. **Given** S1 has an attempt in progress, **When** S1 submits it, or the system submits it at the deadline, **Then** S1 gets one notification "Submission received" with the title of the assessment and the time. (BR20 "submission confirmation")
6. **Given** a publication or a submission that is refused, **When** the request ends, **Then** nobody is notified.
7. **Given** the notifications created by other features (assessment published or cancelled; results published; result corrected; review decided; exception recorded; for the responsible lecturer, a student's enrollment changed during an attempt), **When** the recipient opens the list, **Then** each is shown with a sentence of its own that names the assessment.

---

### User Story 3 - Post a class announcement (Priority: P3)

A lecturer of a class posts an announcement; every enrolled student is notified and can read it on the class page. (US-6.3; F6.3)

**Why this priority**: Rank 11 of the sprint ("Could"). It uses the notifications of P1.

**Independent Test**: As L2 (supporting lecturer of class A), post an announcement; S1 and S2 see a new notification and the announcement on the class page; S3, who is not enrolled, cannot read it.

**Acceptance Scenarios**:

1. **Given** L2 teaches class A, **When** L2 posts an announcement with a title and a text, **Then** it is saved with L2 as author and the time of posting, it appears first in the "Announcements" of the class, and every student with an active enrollment in class A gets one notification with the title. (US-6.3 "Enrolled students are notified")
2. **Given** an announcement in class A, **When** S1 (enrolled) opens the announcements of class A, **Then** S1 reads title, text, author and time.
3. **Given** S3 is not enrolled in class A, or a lecturer does not teach it, **When** they request the announcements of class A, **Then** they get "Not allowed".
4. **Given** a student of class A whose enrollment is suspended, **When** an announcement is posted, **Then** that student gets no notification.
5. **Given** an empty title, an empty text, or a title of more than 200 characters, **When** the lecturer posts, **Then** it is refused with the reason and nothing is saved.
6. **Given** a student, an Admin, or a lecturer who does not teach class A, **When** they try to post in class A, **Then** they get "Not allowed".
7. **Given** class A is closed, **When** a lecturer tries to post, **Then** it is refused because a closed class is read-only; the earlier announcements can still be read.
8. **Given** a student who is enrolled after an announcement was posted, **When** the student opens the class announcements, **Then** the earlier announcement is listed; no notification is created for it afterwards.

---

### User Story 4 - See my progress and deadlines (Priority: P4)

A student sees, for each of their classes, which assessments are submitted, missing and upcoming, with the dates. (US-6.1; F6.1)

**Why this priority**: Rank 12 of the sprint ("Could"). It reads data that exists since Sprint 2 and creates nothing.

**Independent Test**: As S1, open "My progress": the assessment S1 submitted is shown as submitted, a closed assessment S1 never took as missing, an open one as upcoming with its closing time.

**Acceptance Scenarios**:

1. **Given** S1 has an active enrollment in class A with published assessments, **When** S1 opens "My progress", **Then** class A is shown with the number of published assessments, the number S1 has submitted, and the list of assessments with opening time, closing time and a state. (US-6.1)
2. **Given** an assessment for which S1 has at least one submitted attempt (by hand or by the system), **Then** its state is "Submitted".
3. **Given** an assessment whose closing time has passed and for which S1 has no submitted attempt, **Then** its state is "Missing".
4. **Given** an assessment that has not closed yet and for which S1 has no submitted attempt, **Then** its state is "Upcoming" with its closing time as the deadline; if S1 has an attempt running, the state is "In progress". Upcoming assessments are listed first, the nearest deadline first.
5. **Given** S1's result of an assessment is published, **Then** the page shows the published score beside the assessment; **Given** it is not published, **Then** no score is shown. (BR10)
6. **Given** an assessment that is a draft, waiting for approval or cancelled, **Then** it is not listed.
7. **Given** S1, **When** S1 opens "My progress", **Then** only S1's own data is shown, and there is no way to ask for another student's progress. (BR12)
8. **Given** a lecturer or an Admin without the Student role, **When** they request "My progress", **Then** they get "Not allowed".

---

### User Story 5 - See who has not submitted (Priority: P5)

A lecturer of a class sees, per assessment, how many students have submitted and who has not. (US-6.2; F6.2)

**Why this priority**: Rank 15, the last of the sprint ("Could").

**Independent Test**: As L1, open "Participation" of class A: each published assessment shows the counts; for the assessment that S2 did not submit, S2 is listed under "Not submitted".

**Acceptance Scenarios**:

1. **Given** class A with published assessments, **When** L1 or L2 opens "Participation", **Then** each published assessment is listed with its closing time and the numbers of students who submitted, who have an attempt in progress and who have not submitted, out of the students with an active enrollment. (US-6.2 "counts of submitted and missing attempts per assessment")
2. **Given** an assessment in the list, **When** the lecturer opens its "Not submitted" list, **Then** the students without a submitted attempt are listed with student code and name, and whether an attempt is in progress. (US-6.2 "so that I see who has not submitted")
3. **Given** a student whose enrollment is suspended, withdrawn or completed, **Then** the student is not counted and not listed.
4. **Given** a lecturer who does not teach class A, a student, or an Admin, **When** they request the participation of class A, **Then** they get "Not allowed". (BR12)
5. **Given** the participation page, **Then** it shows no mark and no answer.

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
- **Announcements cannot be edited or removed** in this feature.
- **A class without students**: an announcement is saved and nobody is notified.
- **Progress, no enrollment**: "You are not enrolled in a class." A class in which the enrollment is no longer active is not shown on the progress page (the student's published results stay available in feature 009).
- **Individual exceptions**: a make-up window or a time extension granted to one student (feature 010) does not change the dates shown on the progress page; the student is told by the notification of the exception.
- **A cancelled attempt** does not count as submitted.
- **Participation of a closed class** can still be read.
- **Time**: "closed", "upcoming" and "missing" are decided with the server's time, never the browser's.

## Requirements *(mandatory)*

### Functional Requirements

Notifications (US-6.4, BR20)

- **FR-001**: The system MUST show every signed-in user their own notifications, newest first, in pages, each with what happened, what it concerns and when, and whether it is read. (Story 1; F6.4)
- **FR-002**: The system MUST show the number of the user's unread notifications on every page after sign-in. (Story 1; US-6.4)
- **FR-003**: The unread count on an open page MUST follow new notifications within 60 seconds without a reload, by asking the server at that interval; no permanent connection is used. (Story 1; Architecture section 8; Database Design, access paths)
- **FR-004**: A user MUST be able to mark one of their notifications as read; the time of reading is stored for that user only. Marking a read notification again changes nothing. (Story 1; BR20; ER12)
- **FR-005**: A user MUST NOT read, count or mark a notification of another user; such a request is refused with "Not allowed" whether or not the notification exists. (Story 1; BR12; Constitution II)
- **FR-006**: The list MUST be filterable to unread notifications only. (Story 1)
- **FR-007**: When a material becomes available to the students of a class by a publication, or a published material is switched to another version, the system MUST notify every student with an active enrollment in that class. A publication that is hidden or not yet released notifies nobody; hiding a material and showing it again notify nobody. (Story 2; BR20; feature 004, open question 4)
- **FR-008**: When an attempt is submitted, by the student or by the system at the deadline, the system MUST notify that student that the submission was received. The notification is created by feature 007; this feature checks it and shows it. (Story 2; BR20)
- **FR-009**: A notification MUST be created together with the change that causes it: a refused or failed change creates none, and a saved change always has its notifications. (Story 2; Architecture 3.3 rule 4)
- **FR-010**: One event MUST be stored once and give one notification per recipient; the read state MUST NOT be stored on the shared event or announcement. An event caused by the system has no acting user. (Stories 1 and 2; ER12)
- **FR-011**: The list MUST show a sentence of its own for each kind of event: material update, assessment published or cancelled, submission received, results published, result corrected, review decided, exception recorded, class announcement, and, for the responsible lecturer, a student's enrollment that changed during an attempt. (Story 2; BR20; BR23)
- **FR-012**: Only students with an active enrollment in the class MUST receive the notifications of class events (announcements, material updates, assessment changes). (Stories 2 and 3; BR2)

Announcements (US-6.3)

- **FR-013**: A lecturer with a current teaching assignment in a class, responsible or supporting, MUST be able to post an announcement with a title (1 to 200 characters) and a text (1 to 5,000 characters) in that class. The author and the time of posting are stored. (Story 3; F6.3; ER12)
- **FR-014**: Posting an announcement MUST notify every student with an active enrollment in the class, once. (Story 3; US-6.3)
- **FR-015**: Lecturers of the class and students with an active enrollment MUST be able to read the announcements of the class, newest first; everyone else is refused with "Not allowed". (Story 3; BR1, BR2)
- **FR-016**: Posting in a closed class MUST be refused; its announcements stay readable. (Story 3; SRS version 1, US-1.2: "nothing new is published" in a closed class)

Progress (US-6.1)

- **FR-017**: A student MUST see, for each class in which their enrollment is active, the number of published assessments, the number they have submitted, and each published assessment with opening time, closing time and one state: Submitted, In progress, Missing or Upcoming, as defined in story 4. (Story 4; US-6.1; F6.1)
- **FR-018**: The progress page MUST show the student's published score of an assessment when there is one, and no score otherwise. (Story 4; BR10; Business Description BP6)
- **FR-019**: The progress page MUST contain only the data of the signed-in student. (Story 4; BR12; NFR6)

Participation (US-6.2)

- **FR-020**: A lecturer with a current teaching assignment in a class MUST see, for each published assessment of the class, the number of students with an active enrollment and how many of them have submitted, have an attempt in progress, or have not submitted. (Story 5; US-6.2; F6.2)
- **FR-021**: The lecturer MUST be able to list, for one assessment, the students with an active enrollment who have not submitted, with student code, name and whether an attempt is in progress. (Story 5; US-6.2)
- **FR-022**: Participation data MUST be refused to anyone who does not teach the class, including the Admin, and MUST contain no mark and no answer. (Story 5; BR12)

General

- **FR-023**: Every decision about time on these pages (closed, upcoming, missing) MUST use the server's time. (Constitution, Technical Constraints)
- **FR-024**: The system MUST NOT send notifications by e-mail or any channel outside the application. (SRS version 1, constraints: no e-mail sending; BR20 "in the application")

### Key Entities

- **Announcement**: a message of a lecturer to one class: title, text, author, time of posting. It belongs to exactly one class and has one staff author. (ER12)
- **Notification event**: something that happened and concerns several users: its kind (material update, assessment change, submission confirmed, result published, result corrected, review decision, exception decision), the record it is about, a few display values, the acting user if there is one, the time. (ER12)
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

## Assumptions

- **Recipients of this feature's notifications are students.** Every event of BR20 concerns the students of a class or one student. Lecturers and Admins have the list and the count; the responsible lecturer finds there the BR23 record that feature 007 sends; anything more waits for the clarification in story 1.
- **Material with a later release time**: nobody is notified when it is saved, and nobody is notified when the release time arrives, because the system has no timed job for it. Students find the material on the class page.
- **No deadline reminders.** The data model knows a "deadline reminder" kind, but BR20 does not list reminders and no story asks for them; none are created. Students see deadlines on "My progress".
- **Announcements are posted at once.** There is no draft, no later editing and no removal; Class Diagram 3 has the single operation "publish".
- **Any lecturer of the class may post**, not only the responsible lecturer: F6.3 names "Lecturer", and BR16 does not list announcements among the acts of the responsible lecturer.
- **Announcement length** of 5,000 characters is chosen for this spec; the sources set none.
- **"Missing"** means closed without a submitted attempt; **"Upcoming"** covers both not yet open and open but not yet submitted, because US-6.1 names three groups: submitted, missing and upcoming. "In progress" is added so that a running attempt is not shown as upcoming.
- **Classes on the progress page** are those with an active enrollment; deadlines of a class the student has left do not matter to them.
- **Participation counts students with an active enrollment**, whatever the date of the assessment.
- **The unread count is asked every 60 seconds** while the page is visible, as the Database Design assumes for its index.
- **Not in this feature**: e-mail, push messages, a permanent connection, notification settings per user, "mark all as read", statistics of marks (feature 009), official attendance (outside the MVP).
- **Depends on**: sign-in and class checks (feature 002), classes and enrollments (003), material publication (004), assessments and the creation of notifications at publication (006), attempts (007). The notifications of results, corrections, review decisions and exceptions are created by features 009 and 010 and shown by this one.
