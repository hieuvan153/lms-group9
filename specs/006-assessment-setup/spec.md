# Feature Specification: Assessment setup and publishing

**Feature Branch**: `006-assessment-setup` (Spec Kit feature id; working branches follow `CONTRIBUTING.md`)

**Created**: 2026-11-12

**Status**: Draft

**Sprint**: 2

**Plan task**: 2.8

**Stories**: US-3.4 Build an assessment (Must, 2 points), US-3.6 Publish an assessment (Must, 2 points), US-3.7 Approve midterm and final exams (Should, 2 points), US-3.5 Record the exam window (Could, 1 point), US-3.8 Replace a published assessment (Could, 1 point)

**Use cases / function codes**: Use Case Diagram 2: Create assessment (F3.4), Record exam window (F3.5), Publish assessment (F3.6), Replace published assessment (F3.7), Approve midterm or final exam (F3.8). The use cases of Sprint 2 have no UC numbers yet (SRS version 2 is not written).

**Business rules**: BR4 (configuration before publication; exam window; only the responsible lecturer publishes; publication fixes the item set; replacement is a new linked assessment), BR16 (publishing belongs to the responsible lecturer; supporting lecturers prepare), BR21 (midterm and final exams are approved by the lead lecturer of the subject group; other assessments are not), BR6 (attempt limit and score rule), BR17 (only reviewed versions; a question is not repeated in one assessment; lecturers use only banks they were granted), BR12, BR15, BR20; relationships ER6, ER7. Database rules R5 and R6 of `database/02_business_rules.sql`. Non-functional: NFR5, NFR6, NFR7.

**Input**: Product backlog (US-3.4 to US-3.8), requirements outline (BP3), Business Rules and decisions of 12 Nov 2026 (approval only for midterm and final exams; a closed class is read-only for publishing), Use Case Diagram 2, Sequence 4, Class Diagram 2 (Assessment, AssessmentItem, AssessmentApproval), the database scripts.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Build a draft assessment from approved questions (Priority: P1)

A lecturer assigned to a class creates an assessment for it: a title, instructions, whether it is a practice or an assessed activity, its purpose (weekly quiz, midterm, final, other), the opening and closing time, the duration of one attempt, the number of attempts and the rule that selects the score when there are several attempts. The lecturer then adds approved question versions from banks they may use, each with its marks. The screen shows the number of questions and the total marks. The draft is visible only to the lecturers of the class.

**Why this priority**: without a draft with questions there is nothing to publish or to take (US-3.4, rank 3 of Sprint 2).

**Independent Test**: with the seed data, a lecturer of class A creates a weekly quiz, adds two approved questions with marks, sees the totals, and is refused when adding one of them a second time.

**Acceptance Scenarios**:

1. **Given** a lecturer with a current teaching assignment in a class, **When** the lecturer creates an assessment "Week 4 quiz" of kind practice and purpose weekly quiz with an opening time, a later closing time, a duration of 20 minutes, 3 attempts and the score rule "highest", **Then** the assessment exists as a draft, is listed among the assessments of the class for its lecturers, and no student sees it.
2. **Given** a draft and a lecturer who holds a permission on a question bank of the class's course, **When** the lecturer adds an approved version of a question with 2 marks and an approved version of another question with 1 mark, **Then** both are listed in the order they were added and the totals show 2 questions and 3 marks.
3. **Given** a draft that already contains a question, **When** the lecturer adds the same question again, in the same or in another version, **Then** the request is refused with the message that the question is already in the assessment.
4. **Given** a draft, **When** the lecturer adds a version that is a draft or retired, or a version from a bank of another course, **Then** the request is refused.
5. **Given** a lecturer of the class who holds no permission on the bank of a version, **When** the lecturer adds that version, **Then** the request is refused with "Not allowed".
6. **Given** a draft with items, **When** the lecturer changes the marks of an item or removes an item, **Then** the list and the totals show the change.
7. **Given** a lecturer creating or changing a draft, **When** the closing time is not after the opening time, the duration is outside 1 to 600 minutes, the number of attempts is outside 1 to 100, the marks of an item are not greater than 0, or a midterm or final is given the kind "practice", **Then** the request is refused with the reason.
8. **Given** a lecturer creating an assessment of kind "assessed", **When** the lecturer sets more than one attempt, **Then** the request is refused: an assessed activity allows one attempt [NEEDS CLARIFICATION: BR6 says "an assessed exam allows one attempt by default" and also "an additional assessed attempt needs an approved exception". Is one attempt a fixed rule for every assessed activity (assumed), or only a default that the lecturer may raise, for example for an assessed weekly quiz?].
9. **Given** a lecturer without a teaching assignment in the class, a student or an Admin, **When** they try to create an assessment in the class or to open a draft by its address, **Then** the request is refused with "Not allowed", exactly as for an assessment that does not exist.
10. **Given** a closed class, **When** a lecturer tries to create an assessment in it, **Then** the request is refused: a closed class is read-only.
11. **Given** a draft, **When** any lecturer of the class changes its title, instructions, kind, purpose, times, duration, attempts or score rule, **Then** the change is saved; the same change on an assessment that is no longer a draft is refused.

---

### User Story 2 - Publish an assessment (Priority: P2)

The responsible lecturer of the class publishes a draft. The system checks that the configuration is complete: opening and closing time, duration, attempt limit, score rule and at least one question. Publication fixes the questions, their versions and their marks for all attempts, makes the assessment visible to the students of the class and notifies them.

**Why this priority**: it is the step that puts an assessment in front of students (US-3.6, rank 4). It needs story 1.

**Independent Test**: the responsible lecturer publishes a complete weekly quiz; a supporting lecturer is refused; after publication no item can be added, changed or removed.

**Acceptance Scenarios**:

1. **Given** a complete draft of a weekly quiz or a practice assessment, **When** the responsible lecturer publishes it, **Then** its state is "published", the publisher and the time of publication (taken from the server) are recorded, every student with an active enrollment in the class receives a notification, and the assessment appears in the students' assessment list (feature 007).
2. **Given** the same draft, **When** a supporting lecturer, a lecturer of another class, a student or an Admin tries to publish it, **Then** the request is refused.
3. **Given** a draft without an opening time, a closing time or a duration, or without any question, **When** the responsible lecturer publishes it, **Then** the request is refused with the missing part named, and the assessment stays a draft.
4. **Given** a published assessment, **When** anyone tries to add, change or remove a question, to change its marks, or to change the title, instructions, times, duration, attempts or score rule, **Then** the request is refused: published content is frozen and a correction needs a replacement (story 5).
5. **Given** a midterm or final exam that has not been approved by the lead lecturer, **When** the responsible lecturer publishes it, **Then** the request is refused with the message that the exam must be approved first.
6. **Given** a class that has been closed, **When** the responsible lecturer publishes a draft of that class, **Then** the request is refused.
7. **Given** a published assessment, **When** the responsible lecturer publishes it again, **Then** the request is refused and the publisher and time of the first publication are unchanged.
8. **Given** a published assessment that contains version 1 of a question, **When** that version is later retired or a version 2 is approved, **Then** the assessment still contains version 1 with its original content and answer key.
9. **Given** any publication, **When** the Admin reads the audit trail, **Then** it shows who published which assessment and when.

---

### User Story 3 - Lead lecturer approves midterm and final exams (Priority: P3)

A lecturer of the class submits a midterm or final exam for approval. The lead lecturer of the subject group that owns the course reads the exam and approves it, or rejects it with a reason. Only an approved exam can be published. Weekly quizzes and practice assessments never go through this step.

**Why this priority**: required by BR21 for midterm and final exams only; the Must flow (quiz) works without it (US-3.7, Should).

**Independent Test**: a lecturer submits a midterm; the lead lecturer rejects it with a reason and the lecturer sees the reason; after a correction and a second submission the lead lecturer approves it and the state is "approved".

**Acceptance Scenarios**:

1. **Given** a draft midterm with questions, an opening time, a closing time and a duration, **When** a lecturer of the class submits it for approval, **Then** its state is "pending approval", the request shows who submitted it and when, and the lead lecturer of the course's subject group sees it under "Exam approvals".
2. **Given** an exam that is pending approval, **When** the lead lecturer approves it, **Then** its state is "approved", the decision shows who decided and when, and the responsible lecturer can publish it (story 2).
3. **Given** an exam that is pending approval, **When** the lead lecturer rejects it without a reason, **Then** the request is refused; **When** the lead lecturer rejects it with a reason, **Then** the request is "rejected" with that reason, the exam is a draft again, and the lecturers of the class see the reason.
4. **Given** a lecturer who is not the lead lecturer of that subject group, a student or an Admin, **When** they open "Exam approvals" or try to decide the request, **Then** they see no request of that subject group and the decision is refused.
5. **Given** an exam that is pending approval or approved, **When** a lecturer tries to change its questions, marks, title, instructions, times or duration, **Then** the request is refused.
6. **Given** an approved exam that needs a change before publication, **When** a lecturer of the class returns it to draft, changes it and submits it again, **Then** a new request is created and the exam cannot be published until the lead lecturer approves the new request; the earlier approval is kept in the history and no longer counts.
7. **Given** a weekly quiz or a practice assessment, **When** a lecturer tries to submit it for approval, **Then** the request is refused with the message that only midterm and final exams are approved, and the assessment can be published directly.
8. **Given** a draft exam without questions or without its times and duration, **When** a lecturer submits it for approval, **Then** the request is refused with the missing part named.
9. **Given** a request that has already been approved or rejected, **When** the lead lecturer decides it again, **Then** the request is refused and the first decision is unchanged.

---

### User Story 4 - Admin records the exam window (Priority: P4)

For a midterm or final exam, an Admin records the official window (start and end) in which the exam must run. The lecturer's opening and closing times must lie inside it, and the exam cannot be published without a window. The Admin sees the exam's title, purpose, times and state, never its questions.

**Why this priority**: backlog priority Could (US-3.5). Note: the database refuses to publish a midterm or final exam without a recorded window, so publishing an exam end to end needs this story (see Assumptions).

**Independent Test**: the Admin records a window for a draft midterm; the lecturer is refused when setting times outside it and accepted inside it.

**Acceptance Scenarios**:

1. **Given** a draft midterm of a class, **When** an Admin records a window with a start and a later end, **Then** the window is stored with the Admin as the person who recorded it, and the lecturers of the class see it on the exam.
2. **Given** an exam with a recorded window, **When** a lecturer sets an opening time before the window starts or a closing time after it ends, **Then** the change is refused; times inside the window are accepted.
3. **Given** an exam whose opening and closing times are already set, **When** an Admin records a window that does not contain them, **Then** the request is refused with the message that the scheduled times lie outside the window.
4. **Given** an approved midterm without a window, **When** the responsible lecturer publishes it, **Then** the request is refused with the message that the exam window is missing.
5. **Given** a weekly quiz or a practice assessment, **When** an Admin tries to record a window for it, **Then** the request is refused.
6. **Given** an Admin, **When** the Admin lists the exams of a class, **Then** only title, purpose, state, opening and closing time and window are shown; the questions and answer keys are never shown and a request for them is refused (BR12).
7. **Given** a lecturer or a student, **When** they try to record or change a window, **Then** the request is refused.
8. **Given** a published or cancelled exam, **When** an Admin tries to change its window, **Then** the request is refused.

---

### User Story 5 - Replace a published assessment (Priority: P5)

When a published assessment contains a mistake, the responsible lecturer creates a replacement: a new draft, linked to the original, that starts with the same settings and questions. The lecturer corrects and publishes it like any assessment. Attempts already made stay with the original.

**Why this priority**: Could (US-3.8); a mistake is rare and the main flow does not need it.

**Independent Test**: replace a published quiz, change one question in the replacement, publish it, and check that the earlier attempt still belongs to the original with its original questions.

**Acceptance Scenarios**:

1. **Given** a published assessment, **When** the responsible lecturer starts a replacement, **Then** a new draft exists in the same class, linked to the original, with the original's settings and questions; the original and its attempts are unchanged.
2. **Given** a replacement draft, **When** the responsible lecturer publishes it, **Then** the replacement is published, the original is cancelled at the same moment so that students never see two live versions [NEEDS CLARIFICATION: the sources say only that the replacement is "linked to the original". Is the original cancelled automatically when the replacement is published (assumed), or does it stay open until the lecturer cancels it?], attempts and results of the original stay with the original, and the students are notified.
3. **Given** an original that already has a replacement, **When** the responsible lecturer starts a second replacement of it, **Then** the request is refused; the existing replacement is opened instead.
4. **Given** an assessment that is a draft, pending approval, approved or cancelled, **When** the responsible lecturer tries to replace it, **Then** the request is refused: only a published assessment is replaced, a draft is simply edited.
5. **Given** a supporting lecturer, **When** the lecturer tries to start a replacement, **Then** the request is refused.
6. **Given** an original that contains a question version which has been retired since, **When** the replacement is created, **Then** that question is not copied and the lecturer is told which questions were left out.
7. **Given** a replacement of a midterm or final exam, **When** the responsible lecturer wants to publish it, **Then** it needs its own approval by the lead lecturer first.

---

### User Story 6 - Cancel an assessment (Priority: P6)

The responsible lecturer cancels an assessment that must not be used: a draft that was created by mistake, or a published assessment that must be withdrawn. Nothing is deleted.

**Why this priority**: needed to discard a draft (assessments are never deleted) and to withdraw a published assessment; ER7 names cancellation as a separate recorded decision. No backlog story of its own.

**Independent Test**: cancel a published quiz with a reason and check that it disappears from the students' list, that no attempt can start and that earlier attempts are kept.

**Acceptance Scenarios**:

1. **Given** a published assessment, **When** the responsible lecturer cancels it with a reason, **Then** its state is "cancelled", no new attempt can start, the attempts, responses and results that exist are kept, the students of the class are notified, and the audit trail shows who cancelled it, when and why. Attempts that are running at that moment [NEEDS CLARIFICATION: the sources do not say what happens to an attempt that is in progress when its assessment is cancelled. Assumed: it continues to its deadline and is submitted; cancelling an attempt is a separate exception of feature 010. Alternative: refuse the cancellation while an attempt is running].
2. **Given** a draft or an approved exam, **When** the responsible lecturer cancels it with a reason, **Then** its state is "cancelled" and it was never visible to students.
3. **Given** a cancelled assessment, **When** anyone tries to change, publish or submit it, **Then** the request is refused: cancellation is final.
4. **Given** an exam that is pending approval, **When** the responsible lecturer tries to cancel it, **Then** the request is refused until the lead lecturer has decided.
5. **Given** a cancellation without a reason, or a supporting lecturer, a student or an Admin, **When** they try to cancel, **Then** the request is refused.

---

### Edge Cases

- The opening time is already past when the assessment is published: allowed; it is open at once. A closing time in the past is also accepted by the rules; the assessment then appears as closed.
- Two lecturers add a question to the same draft at the same moment: both are added, or one is told to reload; no position is used twice.
- A lecturer adds a question while the responsible lecturer publishes: the question is either part of the published assessment or refused; it is never added after publication.
- The responsible lecturer of the class is replaced: the new responsible lecturer publishes, replaces and cancels; the former one no longer can. Earlier publications keep the name of who published.
- The subject group has no lead lecturer: an exam can be submitted but nobody can decide it. The lead lecturer is set in the data of the subject group (seed data in the MVP).
- The lead lecturer also teaches the class or wrote the exam: the lead lecturer still decides; BR21 names no second person.
- The lecturer loses the bank permission after adding a question: the question stays in the draft; adding further questions of that bank is refused.
- The purpose of a draft is changed from midterm to weekly quiz: the window, if recorded, stays stored but is no longer required.
- A replacement draft is cancelled: the original keeps its replacement link, so it cannot be replaced a second time (schema: one replacement per original). The lecturer should correct the replacement draft instead of cancelling it (see Assumptions).
- A class is closed while an assessment is published and open: nothing is unpublished; no new attempt starts (feature 007).
- The Admin records a window while the exam is pending approval or approved: allowed, as long as the scheduled times lie inside it.

## Requirements *(mandatory)*

### Functional Requirements

Draft and items

- **FR-001**: System MUST let a lecturer with a current teaching assignment in a class create an assessment for that class, with title, optional instructions, kind (practice or assessed), purpose (weekly quiz, midterm, final, other), opening time, closing time, duration in minutes, attempt limit and score rule (highest or latest). Times and duration may be left empty in a draft. An assessment belongs to one class for ever. (US-3.4, F3.4, ER6)
- **FR-002**: A new assessment MUST start as a draft and MUST be visible only to the lecturers of its class. (US-3.4, ER6)
- **FR-003**: System MUST refuse: a closing time that is not after the opening time; a duration outside 1 to 600 minutes; an attempt limit outside 1 to 100; a midterm or final exam of kind practice. (BR4; schema constraints)
- **FR-004**: An assessment of kind assessed MUST have an attempt limit of 1; the default attempt limit is 1 and the default score rule is "highest". (BR6; see the clarification in story 1 scenario 8)
- **FR-005**: System MUST let a lecturer of the class add a question version to a draft with its marks (greater than 0, at most two decimals), change the marks of an item and remove an item. Items keep the order in which they were added. (US-3.4, ER6)
- **FR-006**: System MUST accept only an approved version of a question from a bank of the class's course, and only when the lecturer holds a permission (use or higher) on that bank. (BR17, BR1, ER6)
- **FR-007**: System MUST refuse a question that is already in the assessment, in any version. (US-3.4 "the same question cannot appear twice", BR17, ER6)
- **FR-008**: System MUST show the number of questions and the total marks of an assessment. (US-3.4 "totals are shown")
- **FR-009**: System MUST refuse creating an assessment in a closed class. (decision "a closed class is read-only"; SRS assumption 4)
- **FR-010**: Settings and items MUST be changeable only while the assessment is a draft. (BR4, ER7, rules R5 and R6)

Publication

- **FR-011**: Only the current responsible lecturer of the class MUST be able to publish an assessment. (US-3.6, BR4, BR16)
- **FR-012**: System MUST refuse publication unless the assessment has an opening time, a closing time, a duration, an attempt limit, a score rule and at least one item. (US-3.6 "publishing checks the configuration", BR4)
- **FR-013**: On publication the system MUST fix the item set, the selected question versions and the marks for all attempts, and MUST record the publisher and the time of publication from the server clock, once. (US-3.6, BR4, ER7)
- **FR-014**: System MUST refuse publication in a closed class. (decision of 12 Nov 2026; rule R5)
- **FR-015**: On publication the system MUST notify every student with an active enrollment in the class. (US-3.6 "students are notified", BR20)
- **FR-016**: A published assessment MUST never return to an earlier state; its only further state is "cancelled". (ER7, rule R5)

Approval of midterm and final exams

- **FR-017**: A midterm or final exam MUST be approved by the lead lecturer of the subject group of the course before it can be published; assessments of any other purpose MUST NOT go through approval and are published directly. (US-3.7, BR21)
- **FR-018**: System MUST let a lecturer of the class submit a draft midterm or final exam for approval when it has at least one item, an opening time, a closing time and a duration. Each submission creates one approval request with who submitted it and when. (F3.8, rule R5)
- **FR-019**: System MUST let only the lead lecturer of the subject group that owns the course approve or reject a pending request; a rejection MUST have a reason. The decision records who decided and when and can never be changed. (US-3.7 "a rejection needs a reason", BR21)
- **FR-020**: An approval MUST move the exam to "approved"; a rejection MUST move it back to "draft". (rule R5)
- **FR-021**: While an exam is pending approval or approved, its items, marks, title, instructions, times and duration MUST NOT change. A lecturer of the class may return an approved exam to draft; publication then needs a new request and a new approval. (rule R5: an earlier approval cannot be reused)
- **FR-022**: System MUST keep every approval request of an exam, with its decision and reason, and show them to the lecturers of the class and to the lead lecturer. (ER7, BR15)
- **FR-023**: The lead lecturer MUST be able to read the full content of an exam submitted to them, including questions and answer keys, also without a teaching assignment in the class. (BR21; see Assumptions)

Exam window

- **FR-024**: System MUST let an Admin record, for a midterm or final exam that is not yet published or cancelled, a window with a start and a later end, and MUST record which Admin did it. (US-3.5, F3.5, BR4)
- **FR-025**: The opening and closing times of an exam with a recorded window MUST lie inside the window, whichever of the two is set last. (US-3.5 "the assessment must open and close inside the window", BR4)
- **FR-026**: System MUST refuse the publication of a midterm or final exam without a recorded window. (BR4)
- **FR-027**: The Admin MUST see of an exam only its title, purpose, state, times and window, and MUST NOT see items, questions or answer keys. (BR12)

Replacement and cancellation

- **FR-028**: System MUST let the responsible lecturer create a replacement for a published assessment: a new draft in the same class, linked to the original, starting with the original's settings and those of its items whose version is still approved. The items that were left out MUST be reported. (US-3.8, F3.7, BR4, ER7)
- **FR-029**: An assessment MUST have at most one replacement, and a chain of replacements MUST never return to an earlier assessment. (ER7; schema)
- **FR-030**: A replacement MUST follow the same rules as any assessment (configuration, approval for exams, publication by the responsible lecturer). Attempts, responses and results of the original MUST stay with the original. (US-3.8 "existing attempts stay with the original")
- **FR-031**: When a replacement is published, the system MUST cancel the original in the same step. (Assumption; clarification in story 5 scenario 2)
- **FR-032**: System MUST let the responsible lecturer cancel a draft, an approved exam or a published assessment, with a reason. Cancellation is final, deletes nothing, stops new attempts and, for a published assessment, notifies the students of the class. (ER7, BR15, BR20)
- **FR-033**: Assessments MUST never be deleted. (BR15, ER11)

Access and audit

- **FR-034**: Every request MUST be checked on the server for the caller's role, teaching assignment or lead-lecturer designation, and the state of the assessment; a refused request MUST NOT reveal whether the assessment exists. (US-7.3, NFR5)
- **FR-035**: Students MUST NOT see an assessment that is not published, and nobody without the rights above sees its questions or answer keys. (NFR6, BR12)
- **FR-036**: System MUST record in the audit trail, with actor and time: publication, submission for approval, approval, rejection (with the reason), return to draft, recording of the exam window (old and new values), creation of a replacement and cancellation (with the reason). (BR15, NFR7)

### Key Entities

- **Assessment**: a practice or assessed activity of one class with purpose, state (draft, pending approval, approved, published, cancelled), times, duration, attempt limit, score rule, optional exam window, optional link to the assessment it replaces, publisher and time of publication.
- **Assessment item**: one question of an assessment: the question, the selected approved version, its position and its marks. A question appears at most once per assessment.
- **Assessment approval**: one submission of a midterm or final exam to the lead lecturer: who submitted it and when, the decision (pending, approved, rejected), who decided and when, and the reason of a rejection.
- **Exam window**: start and end recorded by an Admin on a midterm or final exam.
- **Subject group (department) and its lead lecturer**: the group that owns the course; its lead lecturer decides approval requests.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A lecturer builds a draft with 10 questions and its settings in under 5 minutes.
- **SC-002**: 100% of published assessments have an opening time, a closing time, a duration, an attempt limit, a score rule and at least one question.
- **SC-003**: After publication, 0 changes to the questions, versions or marks of an assessment are possible; every attempt in the tests is refused.
- **SC-004**: 100% of published midterm and final exams have an approval by the lead lecturer that is newer than their last change, and lie inside the recorded window.
- **SC-005**: 100% of publication attempts by anyone other than the responsible lecturer are refused.
- **SC-006**: In the tests, no student and no Admin receives a question or an answer key of an assessment through any request of this feature.
- **SC-007**: After a replacement is published, every earlier attempt still shows the original assessment and its original questions.

## Assumptions

- **One attempt for every assessed activity** (FR-004), pending the clarification in story 1. Practice assessments may have 1 to 100 attempts.
- **Draft editing is open to every lecturer of the class**, responsible or supporting (BR16 "supporting lecturers prepare"; Sequence 4 checks only the teaching assignment). Any lecturer of the class may also submit an exam for approval and return an approved exam to draft; publishing, replacing and cancelling belong to the responsible lecturer.
- **Lecturers of the class see the full content of the items**, including answer keys, whether or not they hold a bank permission; the bank permission is needed to select a question, not to read an assessment of one's own class.
- **Items keep the order in which they were added; there is no reorder action.** To change the order, remove and add again.
- **After publication nothing is edited**, not even the title or the times. The database would still allow a change of title and times on a published assessment; the business description asks that such changes are recorded and notified, which no story of this sprint covers. Corrections go through a replacement; timing problems of single students through exceptions (feature 010).
- **A pending request is not withdrawn by the lecturer.** The lead lecturer approves or rejects it. This keeps "one pending request per exam" simple.
- **The lead lecturer may be the author of the exam or a lecturer of the class**; BR21 names no separation.
- **Subject groups and their lead lecturer are seed data**; no screen maintains them in the MVP.
- **The Admin records the window on an existing exam.** The schema stores the window on the assessment, so a lecturer creates the draft midterm or final first; the Admin then records the window.
- **Priority conflict to note**: US-3.5 (exam window) is "Could", but the database refuses to publish a midterm or final exam without a window. If US-3.5 is dropped, midterm and final exams cannot be published through the application.
- **Publishing a replacement cancels the original** (FR-031), pending the clarification in story 5.
- **Cancelling an assessment does not touch attempts** (story 6), pending its clarification.
- **A cancelled replacement blocks a second replacement of the same original** (one replacement per original in the schema). Accepted for the MVP; the lecturer edits the replacement draft instead of cancelling it.
- **Notifications are written, not yet shown.** This feature writes the notification for each affected student; the screen that lists notifications is feature 011 (Sprint 3).
- Sessions, roles and "Not allowed" come from feature 002; classes, teaching assignments and enrollments from 003; banks, approved versions and bank permissions from 005; what students see and do with a published assessment is feature 007.

## Decisions of 13 Nov 2026

- US-3.5 (record the exam window) and US-3.7 (approve midterm and final exams) are now **Must** in the product backlog (`Questions_Human.md` A1). Where this spec or its tasks call them Could or Should, read Must: they are no longer candidates for dropping.
- A closed class refuses the publication of an assessment (A5 confirmed).
- The other questions of this feature (C7 to C14) are not answered yet; the assumptions marked in this spec still stand.
