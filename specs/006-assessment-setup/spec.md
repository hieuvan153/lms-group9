# Feature Specification: Assessment setup and publishing

**Feature Branch**: `006-assessment-setup` (Spec Kit feature id; working branches follow `CONTRIBUTING.md`)

**Created**: 2026-11-12

**Status**: Approved by the Product Owner and the Tech Lead on 24 Nov 2026 (specification and plan)

**Sprint**: 2

**Plan task**: 2.8

**Stories**: US-3.4 Build an assessment (Must, 2 points), US-3.6 Publish an assessment (Must, 2 points), US-3.7 Approve midterm and final exams (Must, 2 points), US-3.5 Record the exam window (Must, 1 point), US-3.8 Replace a published assessment (Could, 1 point)

**Use cases / function codes**: Use Case Diagram 2: UC-31 Create assessment (F3.4), UC-32 Record exam window (F3.5), UC-33 Publish assessment (F3.6), UC-35 Approve midterm or final exam (F3.8), UC-43 Cancel assessment; built in Sprint 3: UC-34 Replace published assessment (F3.7). The numbers are those of SRS version 2 ([`srs-v2.md`](../../docs/requirements/srs-v2.md), section 3).

**Business rules**: BR4 (configuration before publication; exam window; only the responsible lecturer publishes; publication fixes the item set; replacement is a new linked assessment), BR16 (publishing belongs to the responsible lecturer; supporting lecturers prepare), BR21 (midterm and final exams are approved by the lead lecturer of the subject group; other assessments are not), BR6 (attempt limit and score rule), BR17 (only reviewed versions; a question is not repeated in one assessment; lecturers use only banks they were granted), BR12, BR15, BR20; relationships ER6, ER7. Database rules R5 and R6 of `database/02_business_rules.sql`. Non-functional: NFR5, NFR6, NFR7. Also checked by acceptance criteria of this feature: BR1 (role permissions). The rules are defined in [`docs/requirements/business-rules.md`](../../docs/requirements/business-rules.md); each acceptance criterion below names the rules it checks.

**Input**: Product backlog (US-3.4 to US-3.8), requirements outline (BP3), Business Rules and decisions of 12 Nov 2026 (approval only for midterm and final exams; a closed class is read-only for publishing), Use Case Diagram 2, Sequence 4, Class Diagram 2 (Assessment, AssessmentItem, AssessmentApproval), the database scripts, and the answers of the Product Owner and the Scrum Master of 13 and 14 Nov 2026 (`Questions_Human.md`, A1, A5, C7 to C14; listed at the end of this file).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Build a draft assessment from approved questions (Priority: P1)

A lecturer assigned to a class creates an assessment for it: a title, instructions, whether it is a practice or an assessed activity, its purpose (weekly quiz, midterm, final, other), the opening and closing time, the duration of one attempt, the number of attempts and the rule that selects the score when there are several attempts. The lecturer then adds approved question versions from banks they may use, each with its marks, and puts them in the order wanted. The screen shows the number of questions and the total marks. The draft is visible only to the lecturers of the class. A midterm or final exam always has one attempt; for a practice assessment the lecturer sets the number of attempts and the highest score counts. (Decided 14 Nov 2026)

**Why this priority**: without a draft with questions there is nothing to publish or to take (US-3.4, rank 3 of Sprint 2).

**Independent Test**: with the seed data, a lecturer of class A creates a weekly quiz, adds two approved questions with marks, sees the totals, swaps the two questions, and is refused when adding one of them a second time.

**Acceptance Scenarios**:

1. **AC-006-US1-01** **Given** a lecturer with a current teaching assignment in a class, **When** the lecturer creates an assessment "Week 4 quiz" of kind practice and purpose weekly quiz with an opening time, a later closing time, a duration of 20 minutes, 3 attempts and the score rule "highest", **Then** the assessment exists as a draft, is listed among the assessments of the class for its lecturers, and no student sees it. **Rules:** none.
2. **AC-006-US1-02** **Given** a draft and a lecturer who holds a permission on a question bank of the class's course, **When** the lecturer adds an approved version of a question with 2 marks and an approved version of another question with 1 mark, **Then** both are listed in the order they were added and the totals show 2 questions and 3 marks. **Rules:** BR4, BR17.
3. **AC-006-US1-03** **Given** a draft that already contains a question, **When** the lecturer adds the same question again, in the same or in another version, **Then** the request is refused with the message that the question is already in the assessment. **Rules:** BR17.
4. **AC-006-US1-04** **Given** a draft, **When** the lecturer adds a version that is a draft or retired, a version from a bank of another course, or an approved version of a question that has been archived in its bank (feature 005), **Then** the request is refused. **Rules:** BR4, BR17.
5. **AC-006-US1-05** **Given** a lecturer of the class who holds no permission on the bank of a version, **When** the lecturer adds that version, **Then** the request is refused with "Not allowed". **Rules:** BR17.
6. **AC-006-US1-06** **Given** a draft with items, **When** the lecturer changes the marks of an item or removes an item, **Then** the list and the totals show the change. **Rules:** none.
7. **AC-006-US1-07** **Given** a lecturer creating or changing a draft, **When** the closing time is not after the opening time, the duration is outside 1 to 600 minutes, the number of attempts is outside 1 to 100, the marks of an item are not greater than 0, or a midterm or final is given the kind "practice", **Then** the request is refused with the reason. **Rules:** none.
8. **AC-006-US1-08** **Given** a lecturer creating or changing a midterm or final exam, or any other assessment of kind "assessed", **When** the lecturer sets more than one attempt, **Then** the request is refused: a midterm or final exam has exactly one attempt and a further attempt needs an approved exception (feature 010). (Decided 14 Nov 2026 for midterm and final exams; for assessed weekly quizzes and assessed activities of purpose "other" the same rule was confirmed on 22 Nov 2026, F5.) **Rules:** BR6.
9. **AC-006-US1-09** **Given** a lecturer without a teaching assignment in the class, a student or an Admin, **When** they try to create an assessment in the class or to open a draft by its address, **Then** the request is refused with "Not allowed", exactly as for an assessment that does not exist. **Rules:** BR1.
10. **AC-006-US1-10** **Given** a closed class, **When** a lecturer tries to create an assessment in it, **Then** the request is refused: a closed class is read-only. **Rules:** BR16.
11. **AC-006-US1-11** **Given** a draft, **When** any lecturer of the class changes its title, instructions, kind, purpose, times, duration, attempts or score rule, **Then** the change is saved; the same change on an assessment that is no longer a draft is refused. **Rules:** BR4.
12. **AC-006-US1-12** **Given** a lecturer creating or changing a practice assessment, **When** the lecturer sets 1 to 100 attempts, **Then** the number is saved and the score rule is "highest"; **When** the request asks for the score rule "latest" on a practice assessment, **Then** it is refused: the highest score of a practice assessment counts. (Decided 14 Nov 2026) **Rules:** BR6.
13. **AC-006-US1-13** **Given** a draft with three questions in the order Q1, Q2, Q3, **When** a lecturer of the class moves Q3 to the first place, **Then** the questions are listed as Q3, Q1, Q2 with the positions 1, 2, 3, the totals are unchanged, and every lecturer of the class sees the new order. (Decided 14 Nov 2026) **Rules:** BR4.
14. **AC-006-US1-14** **Given** an assessment that is no longer a draft, **When** a lecturer tries to reorder its questions, **Then** the request is refused; **Given** a draft, **When** the new order does not name every question of the draft exactly once (for example because another lecturer added or removed a question in the meantime), **Then** the request is refused with the message to reload, and the order is unchanged. **Rules:** BR4.

---

### User Story 2 - Publish an assessment (Priority: P2)

The responsible lecturer of the class publishes a draft. The system checks that the configuration is complete: opening and closing time, duration, attempt limit, score rule and at least one question. Publication fixes the questions, their versions and their marks for all attempts, makes the assessment visible to the students of the class and notifies them.

**Why this priority**: it is the step that puts an assessment in front of students (US-3.6, rank 4). It needs story 1.

**Independent Test**: the responsible lecturer publishes a complete weekly quiz; a supporting lecturer is refused; after publication no item can be added, changed or removed.

**Acceptance Scenarios**:

1. **AC-006-US2-01** **Given** a complete draft of a weekly quiz or a practice assessment, **When** the responsible lecturer publishes it, **Then** its state is "published", the publisher and the time of publication (taken from the server) are recorded, every student with an active enrollment in the class receives a notification, and the assessment appears in the students' assessment list (feature 007). **Rules:** BR4, BR16, BR20.
2. **AC-006-US2-02** **Given** the same draft, **When** a supporting lecturer, a lecturer of another class, a student or an Admin tries to publish it, **Then** the request is refused. **Rules:** BR4, BR16.
3. **AC-006-US2-03** **Given** a draft without an opening time, a closing time or a duration, or without any question, **When** the responsible lecturer publishes it, **Then** the request is refused with the missing part named, and the assessment stays a draft. **Rules:** BR4.
4. **AC-006-US2-04** **Given** a published assessment, **When** anyone tries to add, change, reorder or remove a question, to change its marks, or to change the title, instructions, times, duration, attempts or score rule, **Then** the request is refused: published content is frozen and a correction needs a replacement (story 5). (Decided 14 Nov 2026: nothing is edited after publication, not even the title or the times.) **Rules:** BR4.
5. **AC-006-US2-05** **Given** a midterm or final exam that has not been approved by the lead lecturer, **When** the responsible lecturer publishes it, **Then** the request is refused with the message that the exam must be approved first. **Rules:** BR21.
6. **AC-006-US2-06** **Given** a class that has been closed, **When** the responsible lecturer publishes a draft of that class, **Then** the request is refused. **Rules:** none.
7. **AC-006-US2-07** **Given** a published assessment, **When** the responsible lecturer publishes it again, **Then** the request is refused and the publisher and time of the first publication are unchanged. **Rules:** none.
8. **AC-006-US2-08** **Given** a published assessment that contains version 1 of a question, **When** that version is later retired or a version 2 is approved, **Then** the assessment still contains version 1 with its original content and answer key. **Rules:** BR4, BR17.
9. **AC-006-US2-09** **Given** any publication, **When** the Admin reads the audit trail, **Then** it shows who published which assessment and when. **Rules:** BR15.

---

### User Story 3 - Lead lecturer approves midterm and final exams (Priority: P3)

A lecturer of the class submits a midterm or final exam for approval. The lead lecturer of the subject group that owns the course reads the exam and approves it, or rejects it with a reason. While the exam is still waiting, a lecturer of the class can withdraw it to correct it and submit it again later (Decided 14 Nov 2026). Only an approved exam can be published. Weekly quizzes and practice assessments never go through this step.

**Why this priority**: required by BR21 for midterm and final exams only; the quiz flow works without it (US-3.7, Must since 13 Nov 2026).

**Independent Test**: a lecturer submits a midterm; the lead lecturer rejects it with a reason and the lecturer sees the reason; after a correction and a second submission the lead lecturer approves it and the state is "approved".

**Acceptance Scenarios**:

1. **AC-006-US3-01** **Given** a draft midterm with questions, an opening time, a closing time and a duration, **When** a lecturer of the class submits it for approval, **Then** its state is "pending approval", the request shows who submitted it and when, and the lead lecturer of the course's subject group sees it under "Exam approvals". **Rules:** BR21.
2. **AC-006-US3-02** **Given** an exam that is pending approval, **When** the lead lecturer approves it, **Then** its state is "approved", the decision shows who decided and when, and the responsible lecturer can publish it (story 2). **Rules:** BR21.
3. **AC-006-US3-03** **Given** an exam that is pending approval, **When** the lead lecturer rejects it without a reason, **Then** the request is refused; **When** the lead lecturer rejects it with a reason, **Then** the request is "rejected" with that reason, the exam is a draft again, and the lecturers of the class see the reason. **Rules:** BR21.
4. **AC-006-US3-04** **Given** a lecturer who is not the lead lecturer of that subject group, a student or an Admin, **When** they open "Exam approvals" or try to decide the request, **Then** they see no request of that subject group and the decision is refused. **Rules:** BR21.
5. **AC-006-US3-05** **Given** an exam that is pending approval or approved, **When** a lecturer tries to change its questions, their order, marks, title, instructions, times or duration, **Then** the request is refused. **Rules:** BR21.
6. **AC-006-US3-06** **Given** an approved exam that needs a change before publication, **When** a lecturer of the class returns it to draft, changes it and submits it again, **Then** a new request is created and the exam cannot be published until the lead lecturer approves the new request; the earlier approval is kept in the history and no longer counts. **Rules:** BR21.
7. **AC-006-US3-07** **Given** a weekly quiz or a practice assessment, **When** a lecturer tries to submit it for approval, **Then** the request is refused with the message that only midterm and final exams are approved, and the assessment can be published directly. **Rules:** BR21.
8. **AC-006-US3-08** **Given** a draft exam without questions or without its times and duration, **When** a lecturer submits it for approval, **Then** the request is refused with the missing part named. **Rules:** BR21.
9. **AC-006-US3-09** **Given** a request that has already been approved or rejected, **When** the lead lecturer decides it again, **Then** the request is refused and the first decision is unchanged. **Rules:** none.
10. **AC-006-US3-10** **Given** an exam that is pending approval, **When** a lecturer of the class (responsible or supporting) withdraws it, **Then** the exam is a draft again and can be changed, its request is shown as "withdrawn" in the approval history, the lead lecturer no longer sees it under "Exam approvals", and the audit trail shows who withdrew it and when. (Decided 14 Nov 2026) **Rules:** BR21.
11. **AC-006-US3-11** **Given** an exam that was withdrawn, **When** a lecturer of the class submits it again, **Then** its state is "pending approval", the lead lecturer sees it under "Exam approvals" with its current content, and it can be approved or rejected as in scenarios 2 and 3. The approval history shows one request for the submission, the withdrawal and the new submission, with the time and the lecturer of the first submission (see Assumptions). **Rules:** BR21.
12. **AC-006-US3-12** **Given** an exam that was withdrawn and not yet submitted again, **When** the lead lecturer tries to approve or reject its request, for example from a page that was still open, **Then** the decision is refused with the message that the exam is not waiting for approval. **Rules:** BR21.
13. **AC-006-US3-13** **Given** an exam that is a draft, approved, published or cancelled, **When** a lecturer tries to withdraw it from approval, **Then** the request is refused; **Given** an exam that is pending approval, **When** a lecturer of another class, the lead lecturer (unless they also teach the class), a student or an Admin tries to withdraw it, **Then** the request is refused. **Rules:** BR21.
14. **AC-006-US3-14** **Given** a midterm that was submitted for approval and a lead lecturer of the subject group who has no teaching assignment in the class and no permission on the question bank of its questions, **When** the lead lecturer opens the exam, **Then** its settings, questions and answer keys are shown; for an exam of the same subject group that was never submitted, the answer is "Not allowed". (Decided 22 Nov 2026, F6) **Rules:** BR21.

---

### User Story 4 - Admin records the exam window (Priority: P4)

For a midterm or final exam, an Admin records the official window (start and end) in which the exam must run. The lecturer's opening and closing times must lie inside it, and the exam cannot be published without a window. The Admin sees the exam's title, purpose, times and state, never its questions.

**Why this priority**: backlog priority Must since 13 Nov 2026 (US-3.5); it comes after story 3 only because it is small and depends on nothing else. Note: the database refuses to publish a midterm or final exam without a recorded window, so publishing an exam end to end needs this story (see Assumptions).

**Independent Test**: the Admin records a window for a draft midterm; the lecturer is refused when setting times outside it and accepted inside it.

**Acceptance Scenarios**:

1. **AC-006-US4-01** **Given** a draft midterm of a class, **When** an Admin records a window with a start and a later end, **Then** the window is stored with the Admin as the person who recorded it, and the lecturers of the class see it on the exam. **Rules:** BR4.
2. **AC-006-US4-02** **Given** an exam with a recorded window, **When** a lecturer sets an opening time before the window starts or a closing time after it ends, **Then** the change is refused; times inside the window are accepted. **Rules:** BR4.
3. **AC-006-US4-03** **Given** an exam whose opening and closing times are already set, **When** an Admin records a window that does not contain them, **Then** the request is refused with the message that the scheduled times lie outside the window. **Rules:** BR4.
4. **AC-006-US4-04** **Given** an approved midterm without a window, **When** the responsible lecturer publishes it, **Then** the request is refused with the message that the exam window is missing. **Rules:** BR4.
5. **AC-006-US4-05** **Given** a weekly quiz or a practice assessment, **When** an Admin tries to record a window for it, **Then** the request is refused. **Rules:** none.
6. **AC-006-US4-06** **Given** an Admin, **When** the Admin lists the exams of a class, **Then** only title, purpose, state, opening and closing time and window are shown; the questions and answer keys are never shown and a request for them is refused (BR12). **Rules:** BR12.
7. **AC-006-US4-07** **Given** a lecturer or a student, **When** they try to record or change a window, **Then** the request is refused. **Rules:** BR4.
8. **AC-006-US4-08** **Given** a published or cancelled exam, **When** an Admin tries to change its window, **Then** the request is refused. **Rules:** BR4.

---

### User Story 5 - Replace a published assessment (Priority: P5)

When a published assessment contains a mistake, the responsible lecturer creates a replacement: a new draft, linked to the original, that starts with the same settings and questions. The lecturer corrects and publishes it like any assessment. Attempts already made stay with the original.

**Why this priority**: Could (US-3.8); a mistake is rare and the main flow does not need it.

**Independent Test**: replace a published quiz, change one question in the replacement, publish it, and check that the earlier attempt still belongs to the original with its original questions.

**Acceptance Scenarios**:

1. **AC-006-US5-01** **Given** a published assessment, **When** the responsible lecturer starts a replacement, **Then** a new draft exists in the same class, linked to the original, with the original's settings and questions; the original and its attempts are unchanged. **Rules:** BR4.
2. **AC-006-US5-02** **Given** a replacement draft, **When** the responsible lecturer publishes it, **Then** the replacement is published, the original is cancelled in the same step so that students never see two live versions (Decided 14 Nov 2026), attempts that are in progress on the original are cancelled as in AC-006-US6-06, submitted attempts and results of the original stay with the original, and the students are notified. **Rules:** BR4, BR20.
3. **AC-006-US5-03** **Given** an original that already has a replacement, **When** the responsible lecturer starts a second replacement of it, **Then** the request is refused; the existing replacement is opened instead. **Rules:** none.
4. **AC-006-US5-04** **Given** an assessment that is a draft, pending approval, approved or cancelled, **When** the responsible lecturer tries to replace it, **Then** the request is refused: only a published assessment is replaced, a draft is simply edited. **Rules:** none.
5. **AC-006-US5-05** **Given** a supporting lecturer, **When** the lecturer tries to start a replacement, **Then** the request is refused. **Rules:** BR16.
6. **AC-006-US5-06** **Given** an original that contains a question version which has been retired since, **When** the replacement is created, **Then** that question is not copied and the lecturer is told which questions were left out. **Rules:** BR17.
7. **AC-006-US5-07** **Given** a replacement of a midterm or final exam, **When** the responsible lecturer wants to publish it, **Then** it needs its own approval by the lead lecturer first. **Rules:** BR21.

---

### User Story 6 - Cancel an assessment (Priority: P6)

The responsible lecturer cancels an assessment that must not be used: a draft that was created by mistake, or a published assessment that must be withdrawn. Nothing is deleted.

**Why this priority**: needed to discard a draft (assessments are never deleted) and to withdraw a published assessment; ER7 names cancellation as a separate recorded decision. No backlog story of its own.

**Independent Test**: cancel a published quiz with a reason and check that it disappears from the students' list, that no attempt can start and that submitted attempts are kept; with feature 007 running, an attempt that was in progress is cancelled.

**Acceptance Scenarios**:

1. **AC-006-US6-01** **Given** a published assessment, **When** the responsible lecturer cancels it with a reason, **Then** its state is "cancelled", no new attempt can start, the submitted attempts with their responses and results are kept, the students of the class are notified, and the audit trail shows who cancelled it, when and why. The cancellation is not refused because an attempt is running (scenario 6). **Rules:** BR16, BR20.
2. **AC-006-US6-02** **Given** a draft or an approved exam, **When** the responsible lecturer cancels it with a reason, **Then** its state is "cancelled" and it was never visible to students. **Rules:** BR16.
3. **AC-006-US6-03** **Given** a cancelled assessment, **When** anyone tries to change, publish or submit it, **Then** the request is refused: cancellation is final. **Rules:** none.
4. **AC-006-US6-04** **Given** an exam that is pending approval, **When** the responsible lecturer tries to cancel it, **Then** the request is refused: the exam is first withdrawn from approval (AC-006-US3-10) or decided by the lead lecturer. **Rules:** BR21.
5. **AC-006-US6-05** **Given** a cancellation without a reason, or a supporting lecturer, a student or an Admin, **When** they try to cancel, **Then** the request is refused. **Rules:** BR16.
6. **AC-006-US6-06** **Given** a published assessment with an attempt in progress, **When** the responsible lecturer cancels it, **Then** the attempt in progress is cancelled too: from that moment the student can no longer save or submit answers and sees "This assessment was cancelled", the answers saved so far are kept, and the attempt gets no result. (Decided 14 Nov 2026. This feature sets the assessment to "cancelled"; stopping and cancelling the attempts is carried out and tested by feature 007.) **Rules:** BR4.

---

### Edge Cases

- The opening time is already past when the assessment is published: allowed; it is open at once. A closing time in the past is also accepted by the rules; the assessment then appears as closed.
- Two lecturers add a question to the same draft at the same moment: both are added, or one is told to reload; no position is used twice.
- A lecturer adds a question while the responsible lecturer publishes: the question is either part of the published assessment or refused; it is never added after publication.
- The responsible lecturer of the class is replaced: the new responsible lecturer publishes, replaces and cancels; the former one no longer can. Earlier publications keep the name of who published.
- The subject group has no lead lecturer: an exam can be submitted but nobody can decide it. The lead lecturer is set in the data of the subject group (seed data in the MVP).
- The lead lecturer also teaches the class or wrote the exam: the lead lecturer still decides; BR21 names no second person. (Decided 14 Nov 2026)
- A lecturer reorders the questions while another lecturer adds or removes one: the reorder is refused with the message to reload, or the added question ends up after the reordered ones; no position is used twice.
- A draft contains a question whose version was retired after it was added: the question stays in the draft, but its marks cannot be changed and the draft cannot be reordered until that question is removed (the database accepts a change of an item only for an approved version). Removing it is always possible.
- An exam is withdrawn from approval and then given another purpose (for example weekly quiz) or cancelled: the undecided request stays in the history as "withdrawn" and is never decided.
- An exam is withdrawn at the moment the lead lecturer decides it: one of the two wins; the other is refused and the state is consistent (either decided, or a draft with an undecided request).
- An assessment is cancelled, directly or by publishing its replacement, while students are taking it: their attempts in progress are cancelled (AC-006-US6-06). A cancelled attempt still counts as a used attempt (decision of 12 Nov 2026), which matters only when an extra attempt is granted by exception (feature 010).
- The lecturer loses the bank permission after adding a question: the question stays in the draft; adding further questions of that bank is refused.
- A question is archived (feature 005) after it was added to a draft: it stays in the draft and can be published with it; only adding it to an assessment from then on is refused.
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
- **FR-004**: A midterm or final exam MUST have an attempt limit of exactly 1; a further attempt is possible only through an approved exception (feature 010). A practice assessment MUST have the attempt limit the lecturer sets (1 to 100) and the score rule "highest". Every other assessment of kind assessed MUST have an attempt limit of 1 (confirmed 22 Nov 2026, F5). The default attempt limit is 1 and the default score rule is "highest". (BR6; decided 14 Nov 2026, C7; AC-006-US1-08 and AC-006-US1-12)
- **FR-005**: System MUST let a lecturer of the class add a question version to a draft with its marks (greater than 0, at most two decimals), change the marks of an item and remove an item. A new item is placed after the existing ones. (US-3.4, ER6)
- **FR-006**: System MUST accept only an approved version of a question from a bank of the class's course, and only when the lecturer holds a permission (use or higher) on that bank. A question that has been archived (feature 005) MUST NOT be added; items that already exist are not affected by archiving. (BR17, BR1, ER6; C3)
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
- **FR-018**: System MUST let a lecturer of the class submit a draft midterm or final exam for approval when it has at least one item, an opening time, a closing time and a duration. Each submission creates one approval request with who submitted it and when; the one exception is a submission after a withdrawal, which uses the request of the withdrawn submission again (AC-006-US3-11, FR-038). (F3.8, rule R5)
- **FR-019**: System MUST let only the lead lecturer of the subject group that owns the course approve or reject a pending request; a rejection MUST have a reason. The decision records who decided and when and can never be changed. (US-3.7 "a rejection needs a reason", BR21)
- **FR-020**: An approval MUST move the exam to "approved"; a rejection MUST move it back to "draft". (rule R5)
- **FR-021**: While an exam is pending approval or approved, its items, their order, marks, title, instructions, times and duration MUST NOT change. A lecturer of the class may return an approved exam to draft; publication then needs a new request and a new approval. (rule R5: an earlier approval cannot be reused)
- **FR-022**: System MUST keep every approval request of an exam, with its decision and reason, and show them to the lecturers of the class and to the lead lecturer. (ER7, BR15)
- **FR-023**: The lead lecturer MUST be able to read the full content of an exam submitted to them, including questions and answer keys, also without a teaching assignment in the class and without a permission on the question bank. (BR21, decision of 22 Nov 2026; AC-006-US3-14)

Exam window

- **FR-024**: System MUST let an Admin record, for a midterm or final exam that is not yet published or cancelled, a window with a start and a later end, and MUST record which Admin did it. (US-3.5, F3.5, BR4)
- **FR-025**: The opening and closing times of an exam with a recorded window MUST lie inside the window, whichever of the two is set last. (US-3.5 "the assessment must open and close inside the window", BR4)
- **FR-026**: System MUST refuse the publication of a midterm or final exam without a recorded window. (BR4)
- **FR-027**: The Admin MUST see of an exam only its title, purpose, state, times and window, and MUST NOT see items, questions or answer keys. (BR12)

Replacement and cancellation

- **FR-028**: System MUST let the responsible lecturer create a replacement for a published assessment: a new draft in the same class, linked to the original, starting with the original's settings and those of its items whose version is still approved. The items that were left out MUST be reported. (US-3.8, F3.7, BR4, ER7)
- **FR-029**: An assessment MUST have at most one replacement, and a chain of replacements MUST never return to an earlier assessment. (ER7; schema)
- **FR-030**: A replacement MUST follow the same rules as any assessment (configuration, approval for exams, publication by the responsible lecturer). Attempts, responses and results of the original MUST stay with the original. (US-3.8 "existing attempts stay with the original")
- **FR-031**: When a replacement is published, the system MUST cancel the original in the same step. (Decided 14 Nov 2026, C8; AC-006-US5-02)
- **FR-032**: System MUST let the responsible lecturer cancel a draft, an approved exam or a published assessment, with a reason. Cancellation is final, deletes nothing, stops new attempts and, for a published assessment, notifies the students of the class. A cancellation MUST NOT be refused because attempts are in progress. (ER7, BR15, BR20; C9)
- **FR-033**: Assessments MUST never be deleted. (BR15, ER11)

Access and audit

- **FR-034**: Every request MUST be checked on the server for the caller's role, teaching assignment or lead-lecturer designation, and the state of the assessment; a refused request MUST NOT reveal whether the assessment exists. (US-7.3, NFR5)
- **FR-035**: Students MUST NOT see an assessment that is not published, and nobody without the rights above sees its questions or answer keys. (NFR6, BR12)
- **FR-036**: System MUST record in the audit trail, with actor and time: publication, submission for approval, withdrawal from approval, approval, rejection (with the reason), return to draft, recording of the exam window (old and new values), creation of a replacement and cancellation (with the reason). (BR15, NFR7)

Added by the decisions of 14 Nov 2026

- **FR-037**: System MUST let a lecturer of the class change the order of the items of a draft. The request names every item of the draft exactly once in the new order; the items then have the positions 1 to n. Outside the draft state the order MUST NOT change. The order set by the lecturer is the order of every lecturer view, of the review of responses and answers, and of exports; students who take the assessment see the questions in a shuffled order (C18, feature 007). (C14; AC-006-US1-13 and AC-006-US1-14)
- **FR-038**: System MUST let a lecturer of the class withdraw an exam that is pending approval: the exam returns to draft and its request is shown as withdrawn and can no longer be decided. When the exam is submitted again, the lead lecturer decides it as any pending request. (C12; AC-006-US3-10 to AC-006-US3-13)
- **FR-039**: When a published assessment is cancelled, directly (FR-032) or because its replacement is published (FR-031), its attempts in progress MUST be cancelled: no further answer is saved or submitted, the saved answers are kept and no result is produced. This feature changes the state of the assessment; feature 007 stops and cancels the attempts. (C9; AC-006-US6-06, AC-006-US5-02)

### Key Entities

- **Assessment**: a practice or assessed activity of one class with purpose, state (draft, pending approval, approved, published, cancelled), times, duration, attempt limit, score rule, optional exam window, optional link to the assessment it replaces, publisher and time of publication.
- **Assessment item**: one question of an assessment: the question, the selected approved version, its position (the order set by the lecturer, changeable in a draft) and its marks. A question appears at most once per assessment.
- **Assessment approval**: one submission of a midterm or final exam to the lead lecturer: who submitted it and when, the decision (pending, approved, rejected), who decided and when, and the reason of a rejection. A request whose exam was withdrawn stays undecided and is shown as withdrawn; it is used again when the exam is submitted again.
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
- **SC-008**: 100% of midterm and final exams have an attempt limit of 1, and 100% of practice assessments use the score rule "highest".
- **SC-009**: A lecturer moves a question to another place in a draft of 10 questions in under 10 seconds, and the new order is the one shown after a reload.

## Assumptions

- **Attempts** (FR-004; decided 14 Nov 2026, C7): a midterm or final exam has exactly one attempt; a practice assessment has 1 to 100 attempts as the lecturer sets, and its highest score counts.
- **Confirmed 22 Nov 2026 (F5): an assessed weekly quiz and an assessed activity of purpose "other" also have exactly one attempt.** A practice run of such a quiz is a separate practice assessment with its own number of attempts. The answer to C7 names only midterm and final exams and practice assessments; for the remaining assessed activities the rule of the first draft is kept.
- **Confirmed 22 Nov 2026 (F5): the score rule of an assessed activity stays a choice of the lecturer** (highest or latest, default highest). With one attempt it has an effect only when an extra attempt is granted by exception (feature 010). The answer to C7 fixes the rule only for practice assessments.
- **Draft editing is open to every lecturer of the class**, responsible or supporting (BR16 "supporting lecturers prepare"; Sequence 4 checks only the teaching assignment). Any lecturer of the class may also reorder the items, submit an exam for approval, withdraw it while it is pending and return an approved exam to draft; publishing, replacing and cancelling belong to the responsible lecturer. (Decided 14 Nov 2026, C10; reordering and withdrawing are added to the preparing work of C10 as the simplest reading.)
- **Lecturers of the class see the full content of the items**, including answer keys, whether or not they hold a bank permission; the bank permission is needed to select a question, not to read an assessment of one's own class.
- **The lecturer sets the order of the items** (FR-037; decided 14 Nov 2026, C14). A new item goes to the end; in a draft the items can be reordered. Students see a shuffled order that is fixed per attempt (C18, feature 007); the lecturer's order is used in lecturer views, reviews and exports.
- **After publication nothing is edited**, not even the title or the times (decided 14 Nov 2026, C11). The database would still allow a change of title and times on a published assessment; the application refuses it. Corrections go through a replacement; timing problems of single students through exceptions (feature 010).
- **A pending request can be withdrawn by a lecturer of the class** (FR-038; decided 14 Nov 2026, C12). Limitation of the current database: a request can only be pending, approved or rejected, and only the lead lecturer may decide it. A withdrawn request therefore stays stored as undecided, is shown as "withdrawn", and is used again when the exam is submitted again. The approval history then shows one request for "submit, withdraw, submit again", with the time and the lecturer of the first submission; the audit trail shows every step with its actor and time.
- **Confirmed 22 Nov 2026 (F7): a replacement still copies a question that was archived since** (feature 005, C3). Archiving stops a new selection of the question; the replacement is a copy of an assessment that already used it.
- **Confirmed 22 Nov 2026 (F7): the lead lecturer is not notified of a withdrawal.** The request disappears from "Exam approvals"; a submission is not notified either.
- **The lead lecturer may be the author of the exam or a lecturer of the class**; BR21 names no separation. (Decided 14 Nov 2026, C13)
- **Subject groups and their lead lecturer are seed data**; no screen maintains them in the MVP.
- **The Admin records the window on an existing exam.** The schema stores the window on the assessment, so a lecturer creates the draft midterm or final first; the Admin then records the window.
- **The exam window is needed to publish an exam**: the database refuses to publish a midterm or final exam without a window, which is why US-3.5 was raised from Could to Must on 13 Nov 2026 (`Questions_Human.md` A1). If US-3.5 were dropped, midterm and final exams could not be published through the application.
- **Publishing a replacement cancels the original** in the same step (FR-031; decided 14 Nov 2026, C8).
- **Cancelling a published assessment cancels its attempts in progress** (FR-039; decided 14 Nov 2026, C9). Submitted attempts and their results are kept. This feature only changes the assessment; feature 007 stops further saving and submitting at once (a save is refused; a submit only shows that the attempt was cancelled) and sets the attempts in progress to "cancelled" within a minute. The students get the one notification of the cancellation; there is no second notification per attempt.
- **A cancelled replacement blocks a second replacement of the same original** (one replacement per original in the schema). Accepted for the MVP; the lecturer edits the replacement draft instead of cancelling it.
- **Notifications are written, not yet shown.** This feature writes the notification for each affected student; the screen that lists notifications is feature 011 (Sprint 3).
- Sessions, roles and "Not allowed" come from feature 002; classes, teaching assignments and enrollments from 003; banks, approved versions and bank permissions from 005; what students see and do with a published assessment is feature 007.

## Decisions of 13 Nov 2026

- US-3.5 (record the exam window) and US-3.7 (approve midterm and final exams) are now **Must** in the product backlog (`Questions_Human.md` A1). The header, the two stories and the assumption about the window were corrected on 22 Nov 2026; they are no longer candidates for dropping.
- A closed class refuses the publication of an assessment (A5 confirmed).
- The other questions of this feature (C7 to C14) were answered on 14 Nov 2026; see the next section.

## Decisions of 14 Nov 2026

Answered by the Product Owner and the Scrum Master (`Questions_Human.md`, C7 to C14):

- C7: a midterm or final exam has exactly one attempt; for a practice assessment the lecturer sets the number of attempts and the highest score counts (changed from the draft, which fixed one attempt for every assessed activity and left the score rule of a practice assessment open). Assessed weekly quizzes and assessed activities of purpose "other" keep one attempt (confirmed 22 Nov 2026, F5).
- C8: publishing a replacement cancels the original in the same step.
- C9: cancelling a published assessment also cancels its attempts in progress (changed from the draft, which let them run to their deadline). Feature 007 carries out the effect on the attempts.
- C10: supporting lecturers prepare drafts, submit exams for approval and return approved exams to draft; only the responsible lecturer publishes, replaces and cancels.
- C11: nothing of a published assessment is edited, not even the title or the times; a change needs a replacement.
- C12: a lecturer of the class may withdraw an exam that is pending approval (changed from the draft).
- C13: the lead lecturer may approve an exam they wrote themselves.
- C14: the items of a draft can be reordered (changed from the draft, which kept the order of adding).

Also applied here from answers that belong to other features: a question archived in the question bank can no longer be added to an assessment (C3, feature 005; FR-006), and students see the questions in a shuffled order while the lecturer's order is used for lecturer views, reviews and exports (C18, feature 007; FR-037).

## Decisions of 22 Nov 2026

Answers of the sprint planning (`Questions_Human.md`, section F).

- **F2**: story 5 (US-3.8, replace a published assessment) moves to Sprint 3. Sprint 2 delivers stories 1 to 4 and 6. Until then a mistake in a published assessment is handled by cancelling it (story 6) and publishing a new one.
- **F5**: every assessed activity has exactly one attempt; a practice run is a separate practice assessment.
- **F6**: the lead lecturer reads the answer keys of an exam submitted to them, also without a teaching assignment and without a bank permission (BR21; AC-006-US3-14 added).
- **F7**: three assumptions are confirmed: a draft that holds a version retired after it was added can still be submitted and published; a replacement copies a question that was archived since; the lead lecturer is not notified of a withdrawal.
- **F12**: the review page is addressed by the exam (plan.md, "Changes of 22 Nov 2026").
- **F13**: that nothing of a published assessment is edited is kept by the application (plan.md, "Complexity Tracking").

## Decisions of 5 Dec 2026

Answers to section G of `Questions_Human.md` that concern story 5 (Sprint 3). All five keep what plan.md wrote on 1 Dec 2026; no criterion changes.

- **G21**: a replacement is refused in a closed class, as any new assessment there (FR-009, AC-006-US1-10).
- **G22**: the lines "Replaces: …" and "Replaced by: …" show the title of the linked assessment.
- **G23**: an assessment that already has a replacement does not offer "Replace"; the line "Replaced by: …" opens the existing replacement (AC-006-US5-03).
- **G24**: replacing an assessment that is not published is refused with "Only a published assessment can be replaced." (AC-006-US5-04)
- **G25**: the students get one notification when a replacement is published, about the replacement; the original that it cancels gets no notification of its own (AC-006-US5-02).
