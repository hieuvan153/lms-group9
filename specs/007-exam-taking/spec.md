# Feature Specification: Exam taking

**Feature Branch**: `007-exam-taking` (Spec Kit feature id; working branches follow `CONTRIBUTING.md`)

**Created**: 2026-11-12

**Status**: Approved by the Product Owner and the Tech Lead on 24 Nov 2026 (specification and plan)

**Sprint**: 2

**Plan task**: 2.9

**Stories**: US-4.2 Start or resume an attempt (Must, 3 points), US-4.3 Answers saved with confirmation (Must, 4 points), US-4.4 Submit and automatic submission (Must, 4 points), US-4.1 Rules and dates of my assessments (Must since 13 Nov 2026, 2 points)

**Use cases / function codes**: Use Case Diagram 2: UC-36 View upcoming assessments (F4.1), UC-37 Start attempt, UC-38 Resume attempt (F4.2), UC-39 Answer questions (F4.3), UC-40 Submit attempt, UC-41 Submit overdue attempt (F4.4; started by the actor Scheduler). The numbers are those of SRS version 2 ([`srs-v2.md`](../../docs/requirements/srs-v2.md), section 3).

**Business rules**: BR5 (start only inside the window; each attempt stores its own deadline, the earlier of start plus duration and closing time; the server decides the time), BR6 (attempt limit; at most one active attempt; an interrupted or cancelled attempt counts as used), BR7 (an answer is saved only after the server confirms it; saved answers can be recovered; the timer keeps running; saves after the deadline are rejected; manual and automatic submission finalize an attempt exactly once), BR23 (a running attempt continues when the enrollment stops being active; no new attempt starts), BR2, BR12, BR17 (a user who takes an assessment has no answer-key access to it), BR20 (submission confirmation); relationship ER8. Database rules R7 and R8 of `database/02_business_rules.sql`. Non-functional: NFR1, NFR2, NFR3, NFR4, NFR6, NFR8. Also checked by acceptance criteria of this feature: BR1 (role permissions), BR4 (decisions of 14 Nov 2026: students see questions and options in a shuffled order; cancelling a published assessment cancels its attempts in progress), BR10 (publishing results). The rules are defined in [`docs/requirements/business-rules.md`](../../docs/requirements/business-rules.md); each acceptance criterion below names the rules it checks.

**Input**: Product backlog (US-4.1 to US-4.4), requirements outline (BP4, NFR1 to NFR4, NFR8), Business Rules and decisions of 12 Nov 2026 (decision 1: a cancelled attempt counts as used; decision 6: enrollment change during an attempt; decision 8: 30 concurrent exam takers), Use Case Diagram 2, Sequence 5, Class Diagram 3 (Attempt, Response), the flow "one attempt" in `docs/design/flows.md`, the database scripts, and the answers of 14 Nov 2026 in `Questions_Human.md` (C3, C6, C7, C9, C15 to C19; summary at the end of this file).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Start or resume an attempt (Priority: P1)

A student opens a published assessment of a class in which they are enrolled and starts an attempt. The system fixes the start time and the deadline of this attempt and shows the questions and the time left. The questions, and the options of the choice questions, are shown in an order that is shuffled for this attempt and stays the same until the attempt ends. If the page is reloaded, the browser is closed, the connection drops or the student changes device, opening the assessment again continues the same attempt with the answers saved so far and the same deadline. The clock is the server's: the time shown is only a display.

**Why this priority**: nothing can be answered or submitted without an attempt, and "a reload or a lost connection does not end my exam" is the first promise of the product to a student (US-4.2, rank 5 of Sprint 2).

**Independent Test**: with the seed data, student S1 starts the published quiz, sees the questions and the time left, reloads the page and sees the same attempt with the same deadline; a start outside the opening hours and a start beyond the attempt limit are refused with the reason.

**Acceptance Scenarios**:

1. **AC-007-US1-01** **Given** a student with an active enrollment in a class, a published assessment of that class that is open now, and attempts left, **When** the student starts, **Then** attempt number 1 exists in the state "in progress", its start time is the server's time, its deadline is the earlier of start time plus duration and the closing time, and the student sees the questions with the answer options in the order of this attempt (scenario 15), without any answer key, and the time left. **Rules:** BR2, BR5.
2. **AC-007-US1-02** **Given** an assessment with a duration of 20 minutes that closes in 10 minutes, **When** the student starts, **Then** the deadline is the closing time (10 minutes), not 20 minutes. **Rules:** BR5.
3. **AC-007-US1-03** **Given** an assessment that has not opened yet or has already closed, **When** the student starts, **Then** the request is refused with the message that the assessment is not open now, and no attempt is created. **Rules:** BR5.
4. **AC-007-US1-04** **Given** a student who has used all allowed attempts (submitted, automatically submitted or cancelled attempts all count), **When** the student starts, **Then** the request is refused with the message that no attempts are left. **Rules:** BR6.
5. **AC-007-US1-05** **Given** a student whose enrollment in the class is suspended, withdrawn or completed and who has no attempt in progress, **When** the student starts, **Then** the request is refused with the message that the enrollment is not active. **Rules:** BR2, BR23.
6. **AC-007-US1-06** **Given** a student with an attempt in progress, **When** the student starts the same assessment again, **Then** the same attempt is opened with its saved answers and its original deadline; no second attempt is created and the number of used attempts does not change. **Rules:** BR6.
7. **AC-007-US1-07** **Given** a student who sends two start requests at the same moment (double click, two tabs), **When** both arrive, **Then** exactly one attempt exists and both requests show it. **Rules:** BR6.
8. **AC-007-US1-08** **Given** an attempt in progress, **When** the student reloads the page, closes and reopens the browser, or opens the attempt on another device, **Then** the same questions in the same order, every saved answer, and the time left according to the server are shown; the deadline is unchanged. **Rules:** BR7.
9. **AC-007-US1-09** **Given** an attempt in progress, **When** the student's enrollment is suspended or withdrawn, **Then** the attempt continues: the student can still open it, save answers and submit until its deadline; after it, the student cannot start a new attempt; and the event is recorded for the responsible lecturer: when the attempt is submitted (by the student or automatically), an audit entry and an in-application notification to the responsible lecturer state that the enrollment was no longer active. (Decided 14 Nov 2026, C15: the record is written when the attempt is finalized, not at the moment of the enrollment change.) **Rules:** BR20, BR23.
10. **AC-007-US1-10** **Given** an assessment that is cancelled, or a class that is closed, **When** the student starts, **Then** the request is refused with the reason; for a cancelled assessment also when the student still had an attempt in progress on it (scenario 17). **Rules:** none.
11. **AC-007-US1-11** **Given** an assessment that is not published (draft, pending approval, approved), an assessment of a class in which the student has no enrollment, or another student's attempt, **When** the student opens it by its address, **Then** the answer is "Not allowed", exactly as for something that does not exist. **Rules:** BR1, BR12.
12. **AC-007-US1-12** **Given** a person who holds a permission on a question bank of the class's course, **When** that person tries to start an attempt as a student, **Then** the request is refused (BR17). (Decided 14 Nov 2026, C6) **Rules:** BR17.
13. **AC-007-US1-13** **Given** a lecturer or an Admin, **When** they try to start an attempt, **Then** the request is refused. **Rules:** BR1.
14. **AC-007-US1-14** **Given** a student whose device clock is wrong by hours, **When** the student takes the assessment, **Then** the deadline and the time left are the same as for everyone else: they depend only on the server's clock. **Rules:** BR5.
15. **AC-007-US1-15** **Given** a published assessment with several questions, **When** two students start it, or one student starts a second attempt, **Then** every attempt shows the same questions with the same options, each attempt in its own shuffled order of the questions and of the options of each single-choice question; the two options of a true/false question keep their order. (Decided 14 Nov 2026, C18) **Rules:** BR4.
16. **AC-007-US1-16** **Given** an attempt in progress, **When** the student reloads the page, resumes the attempt from the list or opens it on another device, **Then** the questions and the options are in exactly the same order as when the attempt started. **Rules:** BR4.
17. **AC-007-US1-17** **Given** an attempt in progress on an assessment that the responsible lecturer cancels, or that is cancelled because its replacement is published (feature 006), **When** the student opens the attempt, **Then** the attempt is cancelled and the screen shows "This assessment was cancelled" instead of the questions; the answers saved so far are kept and not shown; a new start is refused; the attempt still counts as used. (Decided 14 Nov 2026, C9) **Rules:** BR4.

---

### User Story 2 - Answer with saving confirmed by the server (Priority: P2)

While the attempt is in progress, every change of an answer is sent to the server. The screen shows the save status at all times: "Saving" while a change is on its way, "Saved" only after the server has confirmed that it stored the answer, "Not saved" when the change could not be stored. A lost connection keeps the answer on the screen, shows "Not saved", and is retried until it succeeds or the attempt closes. Answers survive a reload.

**Why this priority**: losing answers is the worst failure of an online exam (US-4.3; NFR2). It needs story 1.

**Independent Test**: answer a question and see "Saved"; reload and find the answer; cut the connection, change an answer and see "Not saved"; restore the connection and see "Saved"; try to save after the deadline and see "Not saved" with the reason.

**Acceptance Scenarios**:

1. **AC-007-US2-01** **Given** an attempt in progress, **When** the student selects an option or types an answer, **Then** the status shows "Saving" and changes to "Saved" only after the server has confirmed the save; the time of the last confirmed save is shown. **Rules:** BR7.
2. **AC-007-US2-02** **Given** an answer shown as "Saved", **When** the student reloads the page or opens the attempt on another device, **Then** that answer is shown. **Rules:** BR7.
3. **AC-007-US2-03** **Given** a lost connection, **When** the student changes an answer, **Then** the answer stays on the screen, the status shows "Not saved", and the system retries; when the connection returns the answer is stored and the status changes to "Saved" without any action by the student. **Rules:** BR7.
4. **AC-007-US2-04** **Given** an attempt whose deadline has passed or which is already submitted, **When** a save arrives, **Then** it is refused, nothing is stored, the status shows "Not saved" and the student is told that the attempt is closed. **Rules:** BR7.
5. **AC-007-US2-05** **Given** two changes of the same answer made quickly one after the other, **When** the older change reaches the server after the newer one, **Then** the stored answer is the newer one; the older request is ignored without an error. **Rules:** BR7.
6. **AC-007-US2-06** **Given** a save whose confirmation was lost on the way back, **When** the same save is sent again, **Then** the answer is stored once and the status becomes "Saved". **Rules:** BR7.
7. **AC-007-US2-07** **Given** a saved answer, **When** the student removes it (deselects the option or empties the text), **Then** the question is saved as unanswered and stays unanswered after a reload; an older save cannot bring the answer back. **Rules:** none.
8. **AC-007-US2-08** **Given** an attempt in progress, **When** a save names an option that does not belong to the question, a question that does not belong to the assessment, or a text answer for a choice question, **Then** it is refused and nothing is stored. **Rules:** none.
9. **AC-007-US2-09** **Given** another student, a lecturer or an Admin, **When** they try to save into or read this attempt, **Then** the request is refused. **Rules:** BR12.
10. **AC-007-US2-10** **Given** the same attempt open in two tabs, **When** the student changes the same answer first in one tab and then in the other, **Then** the later change is the stored answer, and the other tab shows the stored answer when the student returns to it or reloads it. **Rules:** none.
11. **AC-007-US2-11** **Given** the exam screen, **When** the student scrolls or moves between questions, **Then** the time left and the save status stay visible; and when the student tries to leave the page while an answer is "Not saved" or "Saving", the browser asks for confirmation. **Rules:** none.
12. **AC-007-US2-12** **Given** answers confirmed as "Saved", **When** the server is restarted, **Then** all of them are still there when the student continues. **Rules:** BR7.
13. **AC-007-US2-13** **Given** an attempt in progress whose assessment has been cancelled, **When** a save arrives, **Then** it is refused and nothing is stored; the status shows "Not saved" and the screen then shows "This assessment was cancelled" (AC-007-US1-17). (Decided 14 Nov 2026, C9) **Rules:** BR4.
14. **AC-007-US2-14** **Given** a question of the type "multiple answers", **When** the student ticks or unticks an option, **Then** the whole set of ticked options is saved as one answer, with the same "Saving" and "Saved" states as any other answer; after a reload the same options are ticked; unticking every option saves the question as unanswered; the screen does not say how many options are correct. (Decided 14 Nov 2026, C3. This type needs the database change SCR-1 of `specs/005-question-bank/plan.md` and is built after it.) **Rules:** BR7.

---

### User Story 3 - Submit, and be submitted automatically at the deadline (Priority: P3)

The student submits the attempt and receives a confirmation. If the deadline passes first, the system submits the saved answers by itself: at once when the exam screen is open, and within one minute in every other case (browser closed, connection lost). Whoever comes first, an attempt is finalized exactly once, and submitting twice gives the same confirmation.

**Why this priority**: it completes the attempt so that it can be graded ("my answers always count", US-4.4; NFR3, NFR4). It needs stories 1 and 2.

**Independent Test**: submit an attempt and see the confirmation; send the submission again and get the same confirmation; let a short attempt expire with the browser closed and find it submitted automatically within a minute with the saved answers.

**Acceptance Scenarios**:

1. **AC-007-US3-01** **Given** an attempt in progress, **When** the student chooses "Submit" and confirms in the dialog that shows the number of unanswered questions, **Then** the attempt is finalized in the state "submitted" with the server's time, the student sees a confirmation with that time and the number of answered questions, receives a notification, and can no longer change any answer. **Rules:** BR7, BR20.
2. **AC-007-US3-02** **Given** a submitted attempt, **When** the submission is sent again (double click, retry after a lost confirmation), **Then** the same confirmation is returned; the finalization time does not change and no second notification is created. **Rules:** BR7, BR20.
3. **AC-007-US3-03** **Given** an attempt in progress with the exam screen open, **When** the time left reaches zero, **Then** the attempt is finalized in the state "submitted automatically" with the answers saved until the deadline, and the student sees the confirmation. **Rules:** BR7.
4. **AC-007-US3-04** **Given** an attempt in progress whose student has closed the browser or lost the connection, **When** the deadline passes, **Then** the system finalizes it as "submitted automatically" within 60 seconds, with the answers saved until the deadline. **Rules:** BR7.
5. **AC-007-US3-05** **Given** a student who submits at the very moment the deadline passes and the automatic submission runs, **When** both happen at once, **Then** the attempt is finalized exactly once, with one finalization time and one confirmation. **Rules:** BR7.
6. **AC-007-US3-06** **Given** a save that arrives while the submission is being processed, **When** both complete, **Then** either the answer was stored before the finalization and is part of the submitted attempt, or it is refused and shown as "Not saved"; it is never stored after the finalization. **Rules:** BR7.
7. **AC-007-US3-07** **Given** an attempt with answers that are "Not saved", **When** the student chooses "Submit", **Then** the dialog says which answers are not saved and will not count unless saving succeeds first. **Rules:** none.
8. **AC-007-US3-08** **Given** a finalized attempt, **When** the student opens it, **Then** the confirmation is shown (state, time, number of answered questions) and not the questions; answers and marks are shown only when the lecturer releases them (feature 009). (Decided 14 Nov 2026, C19) **Rules:** BR10.
9. **AC-007-US3-09** **Given** another student, a lecturer or an Admin, **When** they try to submit this attempt, **Then** the request is refused. **Rules:** BR12.
10. **AC-007-US3-10** **Given** an attempt whose student's enrollment stopped being active while it was running, **When** its deadline passes, **Then** it is finalized like any other attempt. **Rules:** BR23.
11. **AC-007-US3-11** **Given** the server was stopped while deadlines passed, **When** it starts again, **Then** every overdue attempt is finalized within 60 seconds of the start, and no save was accepted after a deadline in the meantime. **Rules:** BR7.
12. **AC-007-US3-12** **Given** attempts in progress on an assessment, whose students are not on the exam screen, **When** the assessment is cancelled, **Then** the system sets each of these attempts to "cancelled" within 60 seconds; the saved answers are kept; no submission confirmation is created and the attempts are not graded. (Decided 14 Nov 2026, C9) **Rules:** BR4.
13. **AC-007-US3-13** **Given** an attempt in progress on an assessment that has been cancelled, **When** the student chooses "Submit" or the time left reaches zero, **Then** nothing is submitted: the attempt is cancelled and the screen shows "This assessment was cancelled". **Rules:** BR4.
14. **AC-007-US3-14** **Given** an attempt that was submitted, by the student or automatically, before its assessment was cancelled, **When** the assessment is cancelled, **Then** the attempt stays as it is; only attempts in progress are cancelled. **Rules:** BR4.

---

### User Story 4 - See my assessments and their rules (Priority: P4)

A student sees the published assessments of their classes with what they need to know before starting: opening and closing time, duration, how many attempts are allowed, used and left, which score counts when there are several attempts, and the instructions. From this list the student starts or resumes an attempt.

**Why this priority**: backlog priority Must since 13 Nov 2026 (US-4.1; Should in the first draft). The list with "Start" and "Resume" is the only way a student reaches an assessment, so a first version of the list belongs to story 1; this story completes it with the rules, the counts and the states.

**Independent Test**: S1 sees the published quiz of class A with its times, duration, attempts left and score rule; after one submitted attempt the number of attempts left is one lower; a draft assessment is not listed.

**Acceptance Scenarios**:

1. **AC-007-US4-01** **Given** a student with an active enrollment in a class that has published assessments, **When** the student opens "Assessments", **Then** each one is listed with title, class, kind, opening and closing time, duration, attempts allowed, attempts used, attempts left, score rule and instructions. **Rules:** BR2.
2. **AC-007-US4-02** **Given** the list, **When** an assessment has not opened yet, is open, or has closed (by the server's time), **Then** it is marked "Upcoming", "Open" or "Closed"; "Start" is offered only for an open assessment with attempts left, "Resume" whenever the student has an attempt in progress. **Rules:** BR5.
3. **AC-007-US4-03** **Given** assessments that are drafts, pending approval, approved or cancelled, **When** the student opens the list, **Then** they are not listed; a cancelled assessment is not listed either when the student had an attempt in progress on it. **Rules:** none.
4. **AC-007-US4-04** **Given** assessments of classes in which the student is not enrolled, **When** the student opens the list or the address of such an assessment, **Then** they are not listed and the address answers "Not allowed". **Rules:** BR1, BR2.
5. **AC-007-US4-05** **Given** a student who has one submitted and one cancelled attempt on an assessment that allows three, **When** the student opens the list, **Then** it shows 2 attempts used and 1 left. **Rules:** BR6.
6. **AC-007-US4-06** **Given** a student without any published assessment, **When** the student opens the list, **Then** an empty state says that no assessment is available yet. **Rules:** none.
7. **AC-007-US4-07** **Given** a student whose enrollment is no longer active but who has an attempt in progress, **When** the student opens the list, **Then** that assessment is still listed with "Resume"; other assessments of the class are not listed. **Rules:** BR23.
8. **AC-007-US4-08** **Given** a midterm or final exam, which allows exactly one attempt, and a practice assessment for which the lecturer set five attempts, **When** the student opens the list, **Then** the exam shows 1 attempt allowed and, once that attempt is used, 0 left and no "Start"; the practice assessment shows 5 attempts allowed and the score rule "Highest score counts"; an extra attempt granted to this student as an exception (feature 010) adds one to the attempts allowed of that assessment. (Decided 14 Nov 2026, C7) **Rules:** BR6.

---

### Edge Cases

- The student starts one second before the closing time: the attempt is created with a deadline at the closing time; saves after it are refused.
- A fill-in-the-blank answer longer than 1,000 characters: refused before it is sent, with the limit in the message.
- The session ends during the attempt (signed out elsewhere, account suspended): saves show "Not saved"; after signing in again the saved answers are there and the deadline is unchanged. A suspended account cannot sign in; its attempt is submitted automatically at the deadline.
- The student opens the attempt on two devices: both show the same attempt; the last change of an answer wins, and a device that was overtaken shows the stored answer after its next contact with the server (AC-007-US2-10).
- The student presses the browser's back button or closes the tab: nothing is submitted; the attempt stays in progress until it is submitted or its deadline passes.
- The deadline passes between pressing "Submit" and the arrival of the request: the attempt is finalized as "submitted automatically" (its time was over); the confirmation is the same.
- The responsible lecturer extends the time of a running attempt (feature 010): the new deadline applies; the time left on the screen follows at the next contact with the server.
- A make-up sitting (feature 010) gives a student an extra attempt with its own window: the same start rules apply inside that window.
- The answers of an assessed assessment have been released (feature 009): no new attempt can start.
- The assessment is cancelled while an attempt is running: the attempt is cancelled too (AC-007-US1-17, AC-007-US2-13, AC-007-US3-12 to AC-007-US3-14). The student on an open exam screen learns it at the next save, when returning to the window, or when the time ends; feature 006 also notifies the students of the class.
- The assessment is cancelled a few seconds after the deadline of an attempt that the system has not yet submitted automatically: that attempt is cancelled, not submitted (see Assumptions).
- An assessment with a single question, or with only true/false and fill-in-the-blank questions: shuffling changes nothing visible in the options; the order of the questions is still shuffled.
- The lecturer's order of the questions (feature 006) is never the order of an attempt, except by chance; lecturer screens, the review of responses and exports keep the lecturer's order (features 006 and 009).
- The automatic submission runs late or twice: no effect on what is stored (saves are refused by the deadline, not by the job) and no attempt is finalized twice.
- A question version is retired after publication: the attempt shows the version that was published.

## Requirements *(mandatory)*

### Functional Requirements

Starting and resuming

- **FR-001**: System MUST let a student start an attempt on a published assessment of a class in which the student has an active enrollment, while the class is active. (US-4.2, BR2, BR5)
- **FR-002**: System MUST refuse a start before the opening time or at or after the closing time, unless an approved make-up window for that student is open (feature 010). (BR5; decision 7)
- **FR-003**: System MUST refuse a start when the student has used all allowed attempts. Every attempt ever started counts, whatever its final state, including cancelled ones. The number allowed is the attempt limit of the assessment (1 for a midterm or final exam; the number set by the lecturer for a practice assessment; feature 006) plus the extra attempts granted to this student (feature 010). (BR6; decision 1; decided 14 Nov 2026, C7)
- **FR-004**: System MUST allow at most one attempt in progress per student and assessment, also when several start requests arrive at the same moment. (BR6, ER8)
- **FR-005**: When the student already has an attempt in progress, a start MUST open that attempt instead of creating a new one. (US-4.2 "a running attempt is resumed", BR7)
- **FR-006**: At the start the system MUST record the start time from the server clock and the deadline as the earlier of start time plus duration and the closing time (or the end of the make-up window). The deadline MUST NOT change afterwards except through a recorded time extension (feature 010). (BR5)
- **FR-007**: System MUST number the attempts of a student on an assessment 1, 2, 3 … in the order they are started. (ER8)
- **FR-008**: System MUST refuse a start by a person who holds a current permission on a question bank of the class's course. (BR17; decided 14 Nov 2026, C6)
- **FR-009**: System MUST refuse a start when the assessment is cancelled, when the class is not active, or when the answers of an assessed assessment have been released. (BR5, rule R7)
- **FR-010**: Once an attempt is in progress, the system MUST let its student open it, save into it and submit it until its deadline whatever happens to the enrollment afterwards; no new attempt starts while the enrollment is not active. (BR23; decision 6)
- **FR-011**: System MUST record for the responsible lecturer that an attempt ran while the student's enrollment was no longer active: an audit entry and an in-application notification to the responsible lecturer, written when the attempt is submitted, by the student or automatically. (BR23; decided 14 Nov 2026, C15)
- **FR-012**: Opening an attempt in progress MUST return the questions with their options in the order of this attempt (FR-037), every saved answer, the deadline and the current server time. (US-4.2, BR7)
- **FR-013**: System MUST NOT send to the student, at any time during or after the attempt, which option is correct, how many options are correct, the accepted answers, the matching rules or the feedback of a question. (NFR6, BR12)

Answering

- **FR-014**: System MUST save an answer only while the attempt is in progress and the server time is not after its deadline; any other save MUST be refused and nothing stored. (BR7, NFR3)
- **FR-015**: System MUST keep at most one current answer per question of an attempt: for single choice and true/false one selected option of that question's version; for fill in the blank one text of at most 1,000 characters; for multiple answers the set of ticked options (FR-043); an unanswered question is valid. (ER8)
- **FR-016**: Every save MUST carry a revision number that grows with each change of that answer. The system MUST store a save only when its revision is higher than the stored one and MUST ignore, without an error, a save with an equal or lower revision. (BR7; rule R8)
- **FR-017**: Removing an answer MUST be a save of "unanswered" with a new revision; answers are never deleted. (rule R8)
- **FR-018**: System MUST confirm a save only after the answer is stored durably, and the confirmation MUST state the stored revision and the time of the save by the server clock. (BR7, NFR2)
- **FR-019**: The exam screen MUST show one of three save states: "Saving" (a change is on its way), "Saved" (the server confirmed that it holds the answer shown), "Not saved" (the change was refused or did not reach the server). "Saved" MUST never be shown before the confirmation. (US-4.3, NFR8)
- **FR-020**: After a save that did not reach the server, the screen MUST keep the answer, show "Not saved" and retry automatically until the save is confirmed or the attempt is closed. (US-4.3, BR7)
- **FR-021**: The exam screen MUST always show the time left, computed from the deadline and the server's time, independent of the clock of the student's device. (BR5, NFR8)
- **FR-022**: System MUST refuse a save by anyone other than the student of the attempt. (BR12, NFR6)
- **FR-023**: The screen MUST warn before the student leaves the page while an answer is "Saving" or "Not saved". (US-4.3 "so that I do not lose work")

Submitting

- **FR-024**: System MUST let the student of an attempt submit it; the attempt becomes "submitted" with the finalization time from the server clock. (US-4.4, F4.4)
- **FR-025**: An attempt MUST be finalized exactly once. A repeated submission MUST return the same confirmation without changing anything. (US-4.4, BR7, NFR4)
- **FR-026**: System MUST finalize every attempt whose deadline has passed as "submitted automatically", with the answers saved until the deadline, within 60 seconds of the deadline, without any action by the student and also when the browser is closed. (BR7, NFR3)
- **FR-027**: A manual submission that arrives after the deadline MUST be recorded as "submitted automatically". (BR7: the time was over)
- **FR-028**: When manual submission, automatic submission and saves happen at the same moment, the system MUST finalize once, and every answer MUST be either part of the finalized attempt or refused. (BR7, NFR4)
- **FR-029**: After finalization the system MUST show the student a confirmation (state, finalization time, number of answered questions) and MUST create one in-application notification for the student. (US-4.4, BR20)
- **FR-030**: After finalization the student MUST NOT see the questions, the answers or any mark until they are released (feature 009). (BR10; decided 14 Nov 2026, C19)
- **FR-031**: After a stop of the server, the automatic submission MUST catch up: every overdue attempt is finalized within 60 seconds of the restart. (NFR3)
- **FR-032**: A finalized attempt MUST be available for automatic grading (feature 008). (F5.1)

Assessments and rules

- **FR-033**: System MUST show a student the published assessments of the classes in which the student has an active enrollment, and any published assessment on which the student has an attempt in progress, with title, class, kind, opening and closing time, duration, attempts allowed, used and left, score rule and instructions. (US-4.1, F4.1, BR23)
- **FR-034**: System MUST mark each listed assessment as upcoming, open or closed by the server's time, offer "Start" only when it is open and attempts are left, and offer "Resume" when the student has an attempt in progress. (US-4.1, US-4.2)
- **FR-035**: Assessments that are not published MUST NOT be listed or opened by a student. (NFR6)

Access

- **FR-036**: Every request MUST be checked on the server: the caller is the student of the attempt, or a student with an enrollment in the class of the assessment; a refused request MUST NOT reveal whether the assessment or attempt exists. (US-7.3, NFR5, NFR6)

Order of questions and options (decided 14 Nov 2026, C18)

- **FR-037**: System MUST show the questions of an attempt in a shuffled order, and the options of each single-choice question (and of each multiple-answers question, FR-043) in a shuffled order. The two options of a true/false question MUST keep their order. (AC-007-US1-15)
- **FR-038**: The order MUST be fixed for the whole attempt: the same after a reload, a resume and on another device. Each attempt has its own order; a second attempt of the same student is shuffled again. Shuffling applies to every assessment. (AC-007-US1-15, AC-007-US1-16)
- **FR-039**: The order shown MUST NOT change what is stored or how it is marked: a saved answer names the question and the option themselves, never a place on the page. The lecturer's order of the questions and options MUST NOT be sent to the student during the attempt. (AC-007-US1-15, AC-007-US2-01, AC-007-US2-02; NFR6)

Cancelled assessment (decided 14 Nov 2026, C9)

- **FR-040**: When an assessment is cancelled, also as the original of a published replacement (feature 006), System MUST cancel every attempt in progress on it: at the student's next request for that attempt, and within 60 seconds in every other case. (AC-007-US1-17, AC-007-US3-12)
- **FR-041**: From the moment an assessment is cancelled, System MUST refuse every save into its attempts, MUST NOT submit them, and the exam screen MUST show "This assessment was cancelled" instead of the questions. (AC-007-US2-13, AC-007-US3-13)
- **FR-042**: An attempt cancelled with its assessment MUST keep its saved answers, MUST NOT produce a submission confirmation or a result, and MUST still count as a used attempt. Attempts that were submitted before the cancellation MUST stay unchanged. (AC-007-US3-12, AC-007-US3-14; decision 1 of 12 Nov 2026)

Multiple-answers questions (decided 14 Nov 2026, C3; needs the database change SCR-1 of `specs/005-question-bank/plan.md`)

- **FR-043**: For a question of the type "multiple answers" the system MUST let the student tick any number of options and MUST save the set of ticked options as one answer under the rules of FR-014 to FR-020 (one revision per change of the set, "Saved" only after confirmation). An empty set is "unanswered". (AC-007-US2-14)

Attempts allowed (decided 14 Nov 2026, C7)

- **FR-044**: For each listed assessment the system MUST show "attempts allowed" as the attempt limit of the assessment plus the extra attempts granted to this student, "attempts used" as every attempt the student ever started on it, and "attempts left" as the difference, never below 0. (AC-007-US4-05, AC-007-US4-08; FR-003)

### Key Entities

- **Attempt**: one sitting of one student (through the enrollment) on one assessment: attempt number, state (in progress, submitted, submitted automatically, cancelled), start time, deadline, finalization time. An attempt is cancelled by an exception (feature 010) or because its assessment was cancelled while it was in progress.
- **Response**: the current answer of an attempt to one question of the assessment: the selected option, the text or, for a multiple-answers question, the set of ticked options; the revision number; the time of the last confirmed save.
- **Assessment and its items** (feature 006): what the attempt is taken on; frozen at publication.
- **Enrollment** (feature 003): links the student to the class; must be active to start.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: With 30 students taking the same assessment at the same time, 95% of answer saves are confirmed within 1 second (NFR1).
- **SC-002**: 0 answers that were shown as "Saved" are missing after a page reload, a reconnection or a restart of the server (NFR2).
- **SC-003**: 0 saves are accepted after a deadline, and 100% of overdue attempts are finalized within 60 seconds of their deadline (NFR3).
- **SC-004**: In tests that send a manual submission, the automatic submission and further saves at the same moment, every attempt has exactly one finalization time and one confirmation, in each of the 20 repetitions of the test (NFR4).
- **SC-005**: In tests that send several start requests at the same moment, a student never has more than one attempt in progress on an assessment and never more attempts than allowed.
- **SC-006**: After a reload during an attempt, the student is back on the questions with all saved answers within 5 seconds.
- **SC-007**: The time left and the save status are visible at every moment of the attempt in current Chrome, Edge and Firefox on a laptop screen, checked at 1366 × 768 pixels as the smallest size (NFR8).
- **SC-008**: In the tests, no response to a student contains an answer key, and no user other than the student reads or changes an attempt through this feature (NFR6).
- **SC-009**: In the tests, every load of an attempt shows the questions and options in the same order, and no response to a student contains the lecturer's order.
- **SC-010**: In the tests, 0 saves and 0 submissions are accepted after an assessment was cancelled, and 100% of its attempts in progress are cancelled within 60 seconds.

## Assumptions

- **No grace period.** A save is accepted up to and including the deadline by the server clock; a request sent before the deadline that arrives after it is refused (BR7 "saves after the deadline are rejected"). (Decided 14 Nov 2026, C16)
- **Unsaved answers are not kept by the browser across a reload.** "An answer is saved only after the server confirms it" (BR7); the status "Not saved" and the warning before leaving tell the student. Nothing about the exam is stored on the device. (Decided 14 Nov 2026, C17)
- **When the time left reaches zero on an open exam screen, the screen sends the submission itself**; the periodic automatic submission (every 30 seconds) covers every other case. Both lead to the state "submitted automatically".
- **All questions are on one page; their order and the order of the options are shuffled per attempt** (decided 14 Nov 2026, C18; the draft showed the same order to every student). Three details were confirmed on 22 Nov 2026 (F8): (1) the answer says "questions or options"; this spec shuffles both; (2) shuffling applies to every assessment, practice and assessed, and the lecturer cannot switch it off for one assessment (the database has no place to store such a switch); (3) a true/false question always shows its two options in the order the lecturer gave them.
- **The shuffled order exists only while the attempt is taken.** Lecturer screens, the later review of responses and answers by the student, and exports use the lecturer's order (features 006 and 009).
- **Cancelling an assessment cancels its attempts in progress** (decided 14 Nov 2026, C9; the draft let them run to their deadline). Confirmed on 22 Nov 2026 (F8): (1) an attempt whose time had just ended but which the system had not yet submitted automatically (at most 30 seconds) is cancelled with the others, because the time of the cancellation is not stored and the two cases cannot be told apart later; (2) the student gets no separate message about the cancelled attempt from this feature: feature 006 notifies the students of the class that the assessment was cancelled, and the exam screen shows "This assessment was cancelled" at the student's next save, return to the window or end of time (the screen is not updated by itself before that); (3) the BR23 record of FR-011 is not written for an attempt cancelled this way; (4) an attempt cancelled this way gets no audit entry of its own: the audit entry of the cancelled assessment (feature 006) is the record, as an automatic submission has none either.
- **Attempt limits come from the assessment** (decided 14 Nov 2026, C7): 1 for a midterm or final exam, the number set by the lecturer for a practice assessment, where the highest score counts. Feature 006 sets and checks these values; this feature counts attempts against whatever limit the assessment has. Assessed assessments that are not exams (weekly quiz, other) stay at 1 attempt in feature 006; the answer does not mention them, which was confirmed on 22 Nov 2026 (F5).
- **Multiple-answers questions** (decided 14 Nov 2026, C3) can be taken only after the database change SCR-1 (`specs/005-question-bank/plan.md`) is made; single choice, true/false and fill in the blank do not depend on it. Marking (all or nothing) is feature 008.
- **Lecturers and Admins have no screen for attempts in this sprint.** Reviewing responses and results is feature 009; exceptions (time extension, extra attempt, cancellation of an attempt) are feature 010. The rules of this feature already respect such exceptions because the database does.
- **The record of BR23** is an audit entry plus a notification to the responsible lecturer, written when the attempt is finalized (decided 14 Nov 2026, C15).
- **The notification of a submission is written now and shown later**: the screen that lists notifications is feature 011 (Sprint 3); the confirmation on the exam screen is what the student sees in Sprint 2.
- **Priority dependency**: US-4.1 was "Should" in the first draft and is "Must" since 13 Nov 2026. The list with "Start" and "Resume" is needed by the other stories, so it is built with story 1 and completed by story 4.
- **A person who holds a bank permission in the course cannot take its assessments** (FR-008; decided 14 Nov 2026, C6). The permission is checked when an attempt starts, not when it is resumed.
- **The session does not end by a time limit during an attempt** (SRS version 1: no rule ends a session after a time limit; a session ends after 24 hours without use, decided 14 Nov 2026, A4).
- Sessions, roles and "Not allowed" come from feature 002; enrollments and classes from 003; published assessments and the notification write path from 006; bank permissions from 005; grading of finalized attempts is feature 008.

## Decisions of 13 Nov 2026

- US-4.1 (see the rules and dates of my assessments) is now **Must** in the product backlog (`Questions_Human.md` A2).
- Submitting only finalizes the attempt; grading runs separately and the result exists within 60 seconds (A3 confirmed; bound decided 22 Nov 2026, F9).
- The other questions of this feature (C15 to C19) were answered on 14 Nov 2026; see the next section.

## Decisions of 14 Nov 2026

Answered by the Product Owner and the Scrum Master (`Questions_Human.md`, section C):

- **C15**: the enrollment change during a running attempt (BR23) is recorded as an audit entry plus a notification to the responsible lecturer when the attempt is finalized.
- **C16**: no grace period after the deadline.
- **C17**: answers that were not saved are lost on a reload; the page warns before the student leaves.
- **C18**: the questions and the options are shown in a shuffled order that is fixed per attempt (changed from the draft).
- **C19**: after submitting, the student sees only the confirmation until the result is published.
- **C6** (taking part): a person who holds a permission on a question bank of the course cannot start an attempt in that course.
- **C9** (taking part): cancelling an assessment also cancels its attempts in progress; from that moment saves and submissions are refused (changed from the draft).
- **C7** (taking part): a midterm or final exam allows 1 attempt; for a practice assessment the lecturer sets the number of attempts and the highest score counts; the list shows attempts allowed, used and left accordingly (changed from the draft).
- **C3** (taking part): a new question type "multiple answers", answered by ticking any number of options; it is built after the database change SCR-1 (changed from the draft).

## Decisions of 22 Nov 2026

Answers of the sprint planning (`Questions_Human.md`, section F).

- **F8**: the details of the shuffled order and of the cancellation are confirmed as written in "Assumptions": questions and options are both shuffled, for every assessment and without a switch for the lecturer; the two options of a true/false question keep their order; an attempt whose time had just ended but was not yet submitted automatically is cancelled with the others; the student gets the notification of the cancelled assessment and no separate one for the attempt.
- **F4**: a multiple-answers question has at most 5 options, so a saved answer names at most 5 options (after SCR-1).
- **F2**: the replacement of a published assessment (feature 006, story 5) moves to Sprint 3. The cancellation of attempts in progress is built and tested in Sprint 2 through the cancellation of an assessment; the path through a published replacement is tested with that story.
- **F13**: that a save on a cancelled assessment is refused is kept by the application (plan.md, "Complexity Tracking").
