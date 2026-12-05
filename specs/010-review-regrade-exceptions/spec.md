# Feature Specification: Review requests, regrading and exceptions

**Feature Branch**: `010-review-regrade-exceptions` (Spec Kit feature id; working branches follow `CONTRIBUTING.md`)

**Created**: 2026-11-12

**Status**: Draft

**Sprint**: 3

**Plan task**: 3.7

**Stories**: US-5.7 Request a result review (Should, 2 points), US-5.8 Decide a review request and correct the score (Should, 2 points), US-5.9 Regrade after an answer-key correction (Should, 2 points), US-4.5 Record a time extension, extra attempt or cancellation (Could, 2 points). Split with feature 009: US-5.2 to US-5.6 (review of results, publication, own results, export, releases) are there; this feature adds to its pages.

**Use cases / function codes**: Use Case Diagram 3: UC-52 Request result review (F5.7), UC-53 Decide review request (F5.8), UC-54 Correct score (no actor of its own; it extends UC-53 when the review is accepted and is included by UC-55), UC-55 Regrade after answer-key correction (F5.9), and the shared use case UC-61 Notify affected users (feature 011), which UC-53, UC-55 and UC-46 include. Use Case Diagram 2: UC-46 Record assessment exception (F4.5). The numbers are those of SRS version 3 ([`srs-v3.md`](../../docs/requirements/srs-v3.md), accepted on 5 Dec 2026). Sequence Diagram 6, parts 2 (second half) and 3.

**Business rules**: BR13 (review request within 7 calendar days of publication, for the whole result or one item; at most one open request per target; the responsible lecturer decides; acceptance creates a new result version, rejection keeps the original), BR11 (only the responsible lecturer authorizes a score correction; a correction creates a new result version with who, when, old and new scores and the reason; earlier versions are kept), BR19 (a flawed answer key is corrected through an explicit regrading decision that links the original and corrected question versions and all affected attempts; the delivered content stays), BR18 (time extension, extra attempt and cancellation are distinct decisions of the responsible lecturer with student, reason and effect; a make-up sitting is an extra attempt with its own time window; a time extension only adds minutes inside the normal window), BR6 (a cancelled attempt counts as used; an extra assessed attempt states whether it replaces an earlier one and which score rule applies), BR5 (a deadline changes only through a recorded time extension), BR2 (review requests stay available after an enrollment ends), BR12, BR16, BR15, BR20; relationships ER7, ER9, ER10, ER11. Non-functional: NFR5, NFR6, NFR7. Also checked by acceptance criteria of this feature: BR8 (objective grading), BR10 (publishing results). The rules are defined in [`docs/requirements/business-rules.md`](../../docs/requirements/business-rules.md); each acceptance criterion below names the rules it checks.

**Input**: Product backlog (Sprint 3, ranks 5, 6, 7, 14), requirements outline (BP4, BP5), Business Description (BP4, BP5, section 4 "Assessment and review policy", ER7, ER9, ER10, ER11), decisions of 12 Nov 2026 (points 1 and 7), Use Case Diagrams 2 and 3, Sequence Diagram 6, Class Diagram 3 (ReviewRequest, RegradeDecision, AssessmentException, Result), Database Design (tables `review_requests`, `regrade_decisions`, `results`, `result_item_marks`, `assessment_exceptions`, `exception_attempts`; rules R9 to R12), answers of 13 and 14 Nov 2026 in `Questions_Human.md` (A5, D7 to D14, E1; see the last two sections).

## User Scenarios & Testing *(mandatory)*

The order follows the rank of the stories in the Sprint 3 backlog.

### User Story 1 - Request a review of my result (Priority: P1)

A student who thinks a published result is wrong asks for a review of the whole result or of one question, with a reason, within 7 days of the first publication of the result. (US-5.7; F5.7)

**Why this priority**: Rank 5 of the sprint. It is the student's only way to have a grading mistake corrected, and the decision of story 2 needs a request.

**Independent Test**: With the results of "Week 2 test" published, S2 opens the result and requests a review of question 3 with a reason; the request is listed as open. A second request for question 3 is refused; a request for the whole result is accepted.

**Acceptance Scenarios**:

1. **AC-010-US1-01** **Given** S2 has a published result, **When** S2 requests a review of the whole result with a reason, within 7 days of its first publication, **Then** the request is saved as open with the time, and S2 sees it under the result. (BR13) **Rules:** BR13.
2. **AC-010-US1-02** **Given** a published result, **When** S2 requests a review of one question of that attempt with a reason, **Then** the request is saved for that question. (BR13 "or one item") **Rules:** BR13.
3. **AC-010-US1-03** **Given** an open request for question 3 of an attempt, **When** S2 sends another request for question 3 of the same attempt, **Then** it is refused with the reason "already open"; a request for the whole result or for another question is still accepted. (BR13 "at most one request open per target"; US-5.7 "duplicate requests are refused with the reason") **Rules:** BR13.
4. **AC-010-US1-04** **Given** 7 days (7 × 24 hours) have passed since the first publication of a result of that attempt, **When** S2 requests a review, **Then** it is refused with the reason that the review period has ended, also when a corrected version of the result was published later. (BR13; US-5.7 "late requests are refused with the reason"; decided 14 Nov 2026) **Rules:** BR13.
5. **AC-010-US1-05** **Given** a request without a reason, **When** S2 sends it, **Then** it is refused; nothing is saved. **Rules:** none.
6. **AC-010-US1-06** **Given** an attempt whose result is not published, a cancelled attempt, or another student's attempt, **When** a student requests a review of it, **Then** it is refused; for another student's attempt and for an unpublished result the answer is "Not allowed" and tells nothing about the attempt. The result of a cancelled attempt does not count, so it cannot be reviewed, whatever cancelled the attempt (a cancellation of story 4, or the cancellation of the assessment in feature 007). (BR12; BR10; decided 14 Nov 2026) **Rules:** BR10, BR12, BR13.
7. **AC-010-US1-07** **Given** S2's enrollment was suspended or withdrawn after the publication, **When** S2 requests a review within the 7 days, **Then** it is accepted. (BR2: "eligible review requests remain available") **Rules:** BR2.
8. **AC-010-US1-08** **Given** a request was decided, **When** S2 opens the result, **Then** S2 sees the decision, the lecturer's note and the time; **When** S2 sends a new request for the same target within the period, **Then** it is accepted, because the earlier one is no longer open. The period is still the 7 days from the first publication; a decision does not extend it. **Rules:** BR13.
9. **AC-010-US1-09** **Given** the review period, **When** S2 opens a published result, **Then** the page shows until when a review can be requested, or that the period has ended. The date shown is the same before and after a correction. **Rules:** BR13.
10. **AC-010-US1-10** **Given** S2's result was first published on day 0 and a corrected version is published on day 6 (by an accepted review or a regrading), **When** S2 opens the result, **Then** S2 sees the corrected total and that it was corrected, and the page still shows the end of day 7 (first publication plus 7 × 24 hours) as the end of the review period; a request sent before that moment is accepted, a request sent on day 8 is refused. (Decided 14 Nov 2026) **Rules:** BR11, BR13.
11. **AC-010-US1-11** **Given** a corrected version is published on day 8 (by a regrading, or by the decision of a request that was sent in time), **When** S2 opens the result, **Then** S2 sees the corrected total and that it was corrected, the page shows that the review period has ended and offers no "Request a review"; a request sent anyway is refused with the reason that the review period has ended. (Decided 14 Nov 2026) **Rules:** BR13.
12. **AC-010-US1-12** **Given** S2 has a published result of an assessment that was cancelled afterwards, by hand or because its replacement was published (US-3.8), **When** S2 requests a review of it, also within the 7 days, **Then** it is refused with the reason that the assessment was cancelled and nothing is saved; the result page offers no "Request a review" and still shows S2's earlier requests with their decisions. (Decided 5 Dec 2026, G4) **Rules:** BR10, BR13.

The start of the 7 days (Decided 14 Nov 2026, changed from the draft): the period is exactly 7 × 24 hours, counted from the first publication of a result of that attempt, that is the earliest publication time among the result versions of the attempt. A corrected score does not restart or extend the period. The draft had counted from the version the student now sees.

---

### User Story 2 - Decide a review request and correct the score (Priority: P2)

The responsible lecturer reads the open requests of the class and accepts or rejects each one. Accepting corrects the marks and creates a new version of the result; rejecting keeps the result. (US-5.8; F5.8; use case "Correct score")

**Why this priority**: Rank 6 of the sprint; completes story 1.

**Independent Test**: L1 opens "Review requests" of class A, accepts S2's request for question 3 with a new mark and a note: S2's result has a second version with the higher total, S2 is notified. L1 rejects another request with a note: the result is unchanged.

**Acceptance Scenarios**:

1. **AC-010-US2-01** **Given** open requests in class A, **When** L1 or L2 opens "Review requests", **Then** each request shows the student, the assessment, the target (whole result or question number), the student's reason and the time; decided requests can be listed too. **Rules:** none.
2. **AC-010-US2-02** **Given** an open request, **When** L1 (responsible lecturer) accepts it, gives a new mark for one or more questions and writes a note, **Then** a new version of the result is created with the corrected marks and total, the note as the reason, L1 and the time; the earlier version is kept; the request is closed as accepted with the note; the new version is published at once (decided 14 Nov 2026: at once when the earlier score was published); and S2 is notified of the decision. (BR13; BR11; Sequence 6 part 3) **Rules:** BR11, BR13, BR16.
3. **AC-010-US2-03** **Given** an open request, **When** L1 rejects it with a note, **Then** the request is closed as rejected with the note, the result is unchanged, and S2 is notified. (BR13) **Rules:** BR13, BR20.
4. **AC-010-US2-04** **Given** a decision without a note, or an acceptance without any changed mark, **When** L1 sends it, **Then** it is refused with the reason. (BR11 "the reason"; US-5.8) **Rules:** BR11.
5. **AC-010-US2-05** **Given** a new mark above the maximum of its question or below zero, **When** L1 sends it, **Then** it is refused. **Rules:** none.
6. **AC-010-US2-06** **Given** L2 (supporting lecturer), an Admin or a lecturer of another class, **When** they try to decide a request, **Then** they get "Not allowed". (BR13, BR16) **Rules:** BR13, BR16.
7. **AC-010-US2-07** **Given** a request that is already decided, **When** anyone tries to decide it again or change the decision, **Then** it is refused; the decision is final. (ER10; Database Design) **Rules:** none.
8. **AC-010-US2-08** **Given** an accepted request, **When** the Admin opens the audit log, **Then** entries record the decision and the correction with the lecturer, the time, the result and its version numbers and the reason, without marks. (BR15; BR12) **Rules:** BR12, BR15.
9. **AC-010-US2-09** **Given** a corrected result, **When** a lecturer of the class opens the attempt, **Then** both versions are listed with their totals and the reason; **When** S2 opens the result, **Then** S2 sees the new total and that it was corrected. (BR11) **Rules:** BR11.
10. **AC-010-US2-10** **Given** the student's attempt was cancelled after the request, **When** L1 tries to accept the request, **Then** it is refused, because the result of a cancelled attempt does not count and is not corrected; rejecting is possible. (Decided 14 Nov 2026) **Rules:** BR8.
11. **AC-010-US2-11** **Given** a request that was sent within the review period, **When** L1 decides it after the period has ended, **Then** the decision is saved as usual: the period limits when a student may send a request, not when the lecturer decides it. **Rules:** BR13.
12. **AC-010-US2-12** **Given** a request that S2 sent before its assessment was cancelled, **When** L1 decides it, **Then** the decision is saved as usual, as in a closed class: an acceptance creates the new version of the result, published at once when the replaced version was published, and S2 is notified; a decision corrects a result and is not a new publication. (Decided 5 Dec 2026, G4) **Rules:** BR11, BR13.

---

### User Story 3 - Regrade after an answer-key correction (Priority: P3)

When the answer key of a question in a published assessment was wrong, the responsible lecturer chooses the corrected version of the question, and every attempt of the assessment is graded again for that question. (US-5.9; F5.9)

**Why this priority**: Rank 7 of the sprint. One wrong key affects every student; correcting results one by one through review requests would be slow and unequal.

**Independent Test**: Question 3 of "Week 2 test" did not accept the answer "stand up". A corrected version of the question accepts it. L1 regrades question 3 with that version and a reason: S2, who wrote "stand up", gets a new result version with 3 more marks; S1's total is unchanged; the delivered question is still shown as it was.

**Acceptance Scenarios**:

1. **AC-010-US3-01** **Given** a published assessment and an approved, newer version of one of its questions, **When** L1 chooses the question, the corrected version and a reason and confirms, **Then** a regrading decision is recorded that links the question of the assessment, the version used so far and the corrected version, with L1, the time and the reason. (BR19) **Rules:** BR19.
2. **AC-010-US3-02** **Given** the decision, **Then** every graded attempt of the assessment gets a new result version in which that question is marked with the corrected version's key and all other marks are copied; the total is recomputed; earlier versions are kept. This holds also for an attempt whose total does not change. (US-5.9; BR19 "all affected attempts"; BR11; decided 14 Nov 2026) **Rules:** BR11, BR19.
3. **AC-010-US3-03** **Given** attempts whose earlier result was published, **Then** their new version is published at once and each student whose total changed is notified "result corrected"; **Given** attempts whose result was not published yet, **Then** their new version stays unpublished until the responsible lecturer publishes the results. (BR10; BR20; decided 14 Nov 2026) **Rules:** BR10, BR19, BR20.
4. **AC-010-US3-04** **Given** an attempt that is in progress or is started later, **When** it is submitted, **Then** it is marked with the corrected key from the start. **Rules:** BR19.
5. **AC-010-US3-05** **Given** a cancelled attempt, **Then** it is not regraded: its result does not count and gets no new version. (Decided 14 Nov 2026) **Rules:** BR8.
6. **AC-010-US3-06** **Given** the regrading, **When** a student or lecturer opens an attempt, **Then** the question is shown with the text and options that were delivered, and the correct answer shown is the corrected one. (BR19 "the originally delivered content stays available") **Rules:** BR19.
7. **AC-010-US3-07** **Given** a version that is not approved, belongs to another question, has another question type, or is the version already used for marking, **When** L1 chooses it, **Then** it is refused with the reason. (Database Design, rule R10) **Rules:** BR19.
8. **AC-010-US3-08** **Given** a second mistake is found later, **When** L1 regrades the same question again with a still newer version, **Then** the new decision starts from the version of the previous decision, and every attempt gets a further version. **Rules:** BR19.
9. **AC-010-US3-09** **Given** L2, an Admin or a lecturer of another class, **When** they try to regrade, **Then** they get "Not allowed". (BR16; BR11) **Rules:** BR11, BR16.
10. **AC-010-US3-10** **Given** a regrading, **When** the Admin opens the audit log, **Then** one entry records the decision with the lecturer, the time, the question of the assessment, the two versions, the number of results created and the reason, without marks. **Rules:** BR15.
11. **AC-010-US3-11** **Given** a regrading decision, **When** anyone tries to change or delete it, **Then** it is refused. (Database Design: decisions are append-only) **Rules:** none.
12. **AC-010-US3-12** **Given** a multiple-answer question (the question type added on 14 Nov 2026 in feature 005) whose corrected version marks other options as correct, **When** L1 regrades it, **Then** each attempt gets the full mark for the question when the options the student ticked are exactly the correct options of the corrected version, and 0 otherwise; there is no partial mark. (Decided 14 Nov 2026 in features 005 and 008; the type exists in the database since the schema change SCR-1 of feature 005 was merged in Sprint 2) **Rules:** BR8, BR19.

---

### User Story 4 - Record an exception for one student (Priority: P4)

The responsible lecturer records, for one student in one assessment, a time extension, an extra attempt or the cancellation of an attempt, with a reason. (US-4.5; F4.5)

**Why this priority**: Rank 14 of the sprint ("Could"). Exceptional cases are rare; without this story they cannot be handled or traced.

**Independent Test**: S1 has an attempt of "Week 3 quiz" in progress: L1 records 10 more minutes and the attempt's deadline moves by 10 minutes. L1 cancels the attempt: it still counts as used. L1 grants S2 an extra attempt of the closed "Week 2 test" with a window of two hours: S2 can start it now, nobody else can.

**Acceptance Scenarios**:

Time extension

1. **AC-010-US4-01** **Given** S1 has an attempt in progress, **When** L1 records a time extension of 10 minutes for S1 in that assessment with a reason, **Then** the deadline of the attempt is 10 minutes later, saving and automatic submission follow the new deadline, and S1 is notified. (BR18; BR5) **Rules:** BR5, BR18.
2. **AC-010-US4-02** **Given** S1 has no attempt in progress, **When** L1 records a time extension of 10 minutes, **Then** it is kept and added to the deadline of S1's next attempt when S1 starts it. (Database Design, rule R7) **Rules:** BR18.
3. **AC-010-US4-03** **Given** an assessment that has closed, **When** S1, who has only a time extension, tries to start an attempt, **Then** it is refused: a time extension never opens a sitting outside the normal window. (BR18; decision 7) **Rules:** BR18.

Extra attempt

4. **AC-010-US4-04** **Given** S2 has used all attempts of an assessment, **When** L1 grants an extra attempt with a reason and a score rule (highest or latest), **Then** S2 may start one more attempt while the assessment is open. For a midterm or final exam, which has exactly one attempt, this exception is the only way to a further attempt; a practice assessment has the number of attempts its lecturer set, and the exception adds one to it. (BR6; decided 14 Nov 2026 in feature 006) **Rules:** BR6, BR18.
5. **AC-010-US4-05** **Given** the assessment has closed, **When** L1 grants S2 an extra attempt with its own time window (from, until), a reason and a score rule, **Then** S2 may start the attempt inside that window and its deadline is the earlier of start plus duration and the end of the window; other students cannot start. (BR18 "a make-up sitting is granted only as an extra attempt with its own time window") **Rules:** BR18.
6. **AC-010-US4-06** **Given** the assessment has closed, **When** L1 grants an extra attempt without a time window, **Then** it is refused with the reason that a make-up sitting needs its own window. (Decided 14 Nov 2026) **Rules:** BR18.
7. **AC-010-US4-07** **Given** an extra attempt that replaces an earlier submitted attempt, **When** L1 names that attempt, **Then** the replaced attempt no longer counts toward the student's score, and the score rule of the exception applies to the student in this assessment. (BR6 "states whether it replaces an earlier attempt and which score rule applies") **Rules:** BR6, BR18.
8. **AC-010-US4-08** **Given** an assessed assessment whose correct answers were released, **When** L1 tries to grant an extra attempt, **Then** it is refused, because no attempt can start after the answers are known. (BR10) **Rules:** BR10.

Cancellation

9. **AC-010-US4-09** **Given** an attempt that is in progress or submitted, **When** L1 cancels it with a reason, **Then** the attempt is cancelled, its marks no longer count, it is shown as "Cancelled", and S1 is notified. The result versions of the attempt stay stored as they were; "cancelled" is read from the attempt, and nothing is written to the result. (BR18; BR8; decided 14 Nov 2026) **Rules:** BR8, BR18, BR20.
10. **AC-010-US4-10** **Given** S1's only allowed attempt was cancelled, **When** S1 tries to start a new attempt, **Then** it is refused: the cancelled attempt counts as used; a retake needs an extra-attempt exception. (BR6; decision 1; US-4.5) **Rules:** BR6.
11. **AC-010-US4-11** **Given** an attempt that is already cancelled, **When** L1 cancels it again, **Then** it is refused. **Rules:** none.

All three

12. **AC-010-US4-12** **Given** an exception without a reason, a time extension without minutes or with zero minutes, or an extra attempt without a score rule, **When** L1 sends it, **Then** it is refused. (BR18; US-4.5 "each exception has a student, reason and effect") **Rules:** BR18.
13. **AC-010-US4-13** **Given** L2, an Admin or a lecturer of another class, **When** they try to record an exception, **Then** they get "Not allowed". (BR18, BR16) **Rules:** BR16, BR18.
14. **AC-010-US4-14** **Given** recorded exceptions, **When** L1 or L2 opens the exceptions of the assessment, **Then** each is listed with type, student, reason, effect (minutes, window, score rule, attempt), lecturer and time. (US-4.5 "can be traced") **Rules:** BR18.
15. **AC-010-US4-15** **Given** a recorded exception, **When** anyone tries to change or delete it, **Then** it is refused; a different decision is a new exception. (Database Design: every column of an exception is immutable) **Rules:** none.
16. **AC-010-US4-16** **Given** an exception is recorded, **When** the Admin opens the audit log, **Then** an entry records it with the lecturer, the time, the student's enrollment, the type, the effect and the reason. (BR15) **Rules:** BR15.
17. **AC-010-US4-17** **Given** a student code that is not enrolled in the class of the assessment, **When** L1 records an exception for it, **Then** it is refused with the reason. **Rules:** none.

Closed class

18. **AC-010-US4-18** **Given** class A is closed, **When** L1 records a time extension or an extra attempt for a student in one of its assessments, **Then** it is refused with the reason that the class is closed and read-only; nothing is recorded and nobody is notified. (Decided 5 Dec 2026, G11) **Rules:** BR16, BR18.
19. **AC-010-US4-19** **Given** class A is closed, **When** L1 cancels an attempt of one of its assessments with a reason, **Then** the cancellation is recorded as in an active class: the attempt is cancelled, S1 is notified and an audit entry is written. (Decided 5 Dec 2026, G11) **Rules:** BR18, BR20.

Time extension and the open exam screen

20. **AC-010-US4-20** **Given** S1 has an attempt in progress and L1 records a time extension of 10 minutes for S1 shortly before its deadline, **When** S1 keeps the exam screen open without saving or reloading until the old deadline, **Then** the attempt is not submitted: the screen shows the new time left and S1 can still change answers; it is submitted automatically only at the new deadline. (Plan review 5 Dec 2026) **Rules:** BR5, BR18.

---

### Edge Cases

- **Decisions and a regrading at the same moment** (changed by the second round of the plan review of 5 Dec 2026): decisions and regradings of one assessment are applied one after the other. Two acceptances based on the same version of a result: the first is saved, the second is refused with "the result was changed, reload the page" and its request stays open. A regrading saved first: an acceptance based on the version before it is refused the same way and its request stays open. An acceptance saved first: the regrading then creates the next version from the corrected one. No version number is used twice.
- **Review of an attempt that does not count** (not the selected one): allowed; any own attempt with a published result can be reviewed.
- **Open requests when a regrading runs**: they stay open; the lecturer decides them against the new version.
- **Accepted request whose correction lowers the total**: allowed; the lecturer decides the marks.
- **Regrading lowers a student's total**: possible when the old key accepted a wrong answer; the student is notified like any other change.
- **Regrading a fill-in question**: the corrected version's accepted answers and its rules for capital letters and spaces are used.
- **Regrading a choice question**: the student's chosen option is compared by its place in the list of options; the corrected version must have the same number of options.
- **Regrading a multiple-answer question**: every option the student ticked is compared by its place in the list of options; the mark is all or nothing (AC-010-US3-12); the corrected version must have the same number of options. A student who ticked nothing gets 0.
- **Corrected score after the review period has ended** (a regrading, or a late decision): the student sees the corrected total and is notified, but cannot request a review of it; the 7 days are not counted again (AC-010-US1-11).
- **Several attempts of one student**: each attempt has its own review period, counted from the first publication of that attempt's result.
- **Regrading in an assessment without attempts**: the decision is recorded; later attempts are marked with the corrected key (decided 5 Dec 2026, G12).
- **Extension during the last minute**: if the attempt was already submitted (by the student or automatically) when the extension is saved, nothing changes for that attempt; the extension is kept for the student's next attempt of the assessment, if one is allowed. An attempt that is past its deadline but not yet submitted automatically gets the minutes and continues.
- **Extension and the open exam screen**: the student sees the new deadline at the next save or when returning to the exam window; the server's deadline is what counts. A screen that has not seen the extension yet and reaches the old deadline does not close the attempt: the server refuses the automatic submission while the deadline is still ahead, and the screen then shows the new time left (AC-010-US4-20; plan review of 5 Dec 2026).
- **Cancellation of an attempt in progress**: the student's next save is refused and the exam screen shows that the attempt was cancelled.
- **Extra attempt, enrollment not active**: the exception is recorded, but only an active enrollment can start an attempt (BR2).
- **Answers cannot be released while a make-up window is open** (feature 009, story 5).
- **Responsible lecturer replaced**: open requests are decided by the new responsible lecturer; earlier decisions keep their names.
- **Closed class** (Decided 13 Nov 2026, question A5): review requests, decisions with their score corrections and regrading stay possible after the class was closed, because the 7 days of BR13 can run past the end of term and BR2 keeps review requests available. A correction of a score that was already published is shown to the student at once, also in a closed class; it is a correction, not a new publication. A corrected version of a result that was never published stays unpublished, since feature 009 refuses publishing in a closed class. Exceptions (decided 5 Dec 2026, G11): a time extension and an extra attempt are refused in a closed class, because nothing new is opened there; a cancellation is still recorded, because it corrects the record (AC-010-US4-18, AC-010-US4-19).
- **Cancelled assessment** (decided 5 Dec 2026, G4): nothing more of an assessment that was cancelled after students had submitted is published, also of an original that was cancelled because its replacement was published (US-3.8). A student cannot send a review request for one of its attempts (AC-010-US1-12); it is not regraded and takes no exception, as before (FR-013, FR-019). A request that was sent before the cancellation is still decided, as in a closed class (AC-010-US2-12).
- **Time**: every deadline and period is decided with the server's time.

## Requirements *(mandatory)*

### Functional Requirements

Review requests (US-5.7)

- **FR-001**: A student MUST be able to request a review of one of their own attempts that has a published result, for the whole result or for one question of that attempt, with a reason of 1 to 2,000 characters. (Story 1; BR13; ER10)
- **FR-002**: A request MUST be refused when 7 × 24 hours or more have passed since the first publication of a result of that attempt (the earliest publication time among the attempt's result versions), with a message that says so. A corrected version that is published later MUST NOT restart or extend the period. (Story 1; BR13; decided 14 Nov 2026, changed from the draft)
- **FR-003**: At most one request MUST be open per target (the whole result, or one question) of an attempt; a second one is refused with a message that says so. (Story 1; BR13)
- **FR-004**: A request for an attempt that is not the student's own, or whose result is not published, MUST be refused with "Not allowed" without revealing anything about the attempt; a request for a cancelled attempt MUST be refused. (Story 1; BR12; BR10)
- **FR-005**: A student MUST see their own requests of an attempt with state, decision note and times, and until when a review can be requested; that moment is the same before and after a correction. This stays available after the enrollment ends. (Story 1; BR2)
- **FR-030**: A review request for an attempt of an assessment that is no longer published, that is one cancelled by hand or because its replacement was published, MUST be refused with a reason, also within the review period. A request sent before the cancellation is still decided (FR-008). (Stories 1 and 2; BR10; BR13; decided 5 Dec 2026, G4)
- **FR-006**: The system MUST show open requests to the lecturers of the class in a list; no notification is sent to the lecturer when a request is sent. (Story 2; decided 14 Nov 2026: the list is enough. Sequence Diagram 6 draws such a notification; BR20 and the data model have no event for it.)

Decisions and corrections (US-5.8)

- **FR-007**: Lecturers with a current teaching assignment in a class MUST be able to list its review requests, filtered by state, with student, assessment, target, reason and time. (Story 2)
- **FR-008**: Only the responsible lecturer MUST be able to decide an open request, as accepted or rejected, with a note of 1 to 2,000 characters. A decided request is final. (Story 2; BR13; BR16; ER10)
- **FR-009**: Accepting MUST create a new version of the result with the corrected marks of the named questions, all other marks copied, the total recomputed, the note as reason, the lecturer and the time, and a link to the request. At least one mark must change; each mark lies between 0 and the maximum of its question. Earlier versions are kept unchanged. (Story 2; BR11; BR13)
- **FR-010**: Rejecting MUST leave the result unchanged. (Story 2; BR13)
- **FR-011**: A correction MUST be published at once when the version it replaces was published; otherwise it stays unpublished until the results are published. (Stories 2 and 3; BR10; Sequence 10 part 2, until 1 Dec 2026 Sequence 6 part 3; decided 14 Nov 2026)
- **FR-012**: The student MUST be notified of each decision; the decision and the correction MUST each write an audit entry without marks. (Story 2; BR20; BR15; BR12)

Regrading (US-5.9)

- **FR-013**: Only the responsible lecturer MUST be able to record a regrading decision for one question of a published assessment, naming an approved version of the same question and a reason of 1 to 2,000 characters. The decision links the question of the assessment, the version used for marking so far and the corrected version, and cannot be changed or deleted. (Story 3; BR19; ER7)
- **FR-014**: A regrading MUST give every graded, submitted attempt of the assessment a new result version in which that question is marked with the corrected version, linked to the decision, with the decision's reason, also when its total does not change. Cancelled attempts are left out. (Story 3; US-5.9; BR19; decided 14 Nov 2026)
- **FR-015**: Attempts of the assessment that are graded after a regrading MUST be marked with the corrected version for that question. (Story 3; BR19 "all affected attempts")
- **FR-016**: The corrected version MUST have the same question type as the delivered one and, for questions with options (single choice, true or false, multiple answers), the same number of options; otherwise the regrading is refused. The delivered text and options stay what students and lecturers are shown. (Story 3; BR19)
- **FR-017**: Students whose published total changed MUST be notified; the regrading MUST write one audit entry without marks. (Story 3; BR20; BR15)
- **FR-018**: The responsible lecturer MUST be shown, before confirming, the key used so far and the key of each approved version that can be chosen. (Story 3)
- **FR-029**: A multiple-answer question MUST be regraded all or nothing: the full mark when the options the student ticked, compared by their place in the list, are exactly the correct options of the corrected version, otherwise 0. The schema change SCR-1 of feature 005 that this requirement waited for was merged in Sprint 2, so it is built with the other three question types. (AC-010-US3-12; decided 14 Nov 2026 in features 005 and 008)

Exceptions (US-4.5)

- **FR-019**: Only the responsible lecturer MUST be able to record an exception for one student in one published assessment of the class: time extension, extra attempt or cancellation, always with a reason of 1 to 1,000 characters. An exception cannot be changed or deleted. (Story 4; BR18; ER11)
- **FR-031**: In a closed class a time extension and an extra attempt MUST be refused; the cancellation of an attempt MUST still be recorded. (Story 4; BR16; BR18; decided 5 Dec 2026, G11)
- **FR-020**: A time extension MUST state a number of minutes (1 to 600). It is added to the deadline of the student's attempt in progress, or, when there is none, to the student's next attempt of that assessment. It MUST NOT allow an attempt to start outside the normal window. (Story 4; BR18; BR5)
- **FR-021**: An extra attempt MUST state the score rule that applies (highest or latest) and MAY name the earlier submitted attempt it replaces and a time window of its own. When the assessment has closed, the window is required and must end in the future; without it the exception is refused. Inside the window the student may start the attempt although the assessment is closed. (Story 4; BR6; BR18; decided 14 Nov 2026)
- **FR-022**: An extra attempt for an assessed assessment whose answers were released MUST be refused. (Story 4; BR10)
- **FR-023**: A cancellation MUST name the attempt; the attempt becomes cancelled, no longer counts toward any score, and still counts as a used attempt: a student whose only attempt of a midterm or final exam was cancelled can sit it again only through an extra attempt (FR-021). (Story 4; BR6; BR18; decision 1 of 12 Nov 2026)
- **FR-024**: Lecturers of the class MUST be able to list the exceptions of an assessment with type, student, reason, effect, lecturer and time. (Story 4; US-4.5)
- **FR-025**: Each exception MUST notify the student and write an audit entry. (Story 4; BR20; BR15)

General

- **FR-026**: The Admin role alone MUST give no access to any function of this feature. (BR12)
- **FR-027**: Every period and deadline MUST be decided with the server's time. (Constitution, Technical Constraints)
- **FR-028**: Cancelling an attempt MUST NOT add or change a result version. Wherever a result is read, the result of a cancelled attempt does not count: it is not eligible for a review request (FR-004), for a score correction (AC-010-US2-10) or for a regrading (FR-014). (Stories 1 to 4; decided 14 Nov 2026, question E1)

### Key Entities

- **Review request**: a student's request about one attempt: target (whole result or one question), reason, state (open, accepted, rejected; the data model also has "withdrawn", which nothing sets), time of the request, the lecturer it is assigned to, the decision with its note, who decided and when, and the result version it led to. (ER10)
- **Result version**: see feature 009; a correction is a new version with cause "review" or "regrade", a reason, its author, and a link to the request or the regrading decision. The time of the first publication among the versions of an attempt starts the review period. A cancellation writes no version: "cancelled" is a state of the attempt. (ER9)
- **Regrading decision**: for one question of one assessment: the version used for marking so far, the corrected version, the reason, who and when. Later decisions for the same question form a chain. (ER7)
- **Assessment exception**: for one student's enrollment in one assessment: type (time extension, extra attempt, cancellation), reason, minutes or score rule, an optional time window, the approving lecturer and the time, and optionally the attempt it applies to (extended, cancelled, or replaced). (ER11)

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A student files a review request in under 2 minutes from the result page, and sees its state without asking anyone.
- **SC-002**: 100% of the tested late requests (7 days after the first publication, with and without a later correction) and duplicate requests are refused with a message that names the cause.
- **SC-003**: After every correction, by review or by regrading, the earlier versions of the result are still readable with their totals and reasons (0 versions lost or changed in the tests).
- **SC-004**: A regrading of one question for an assessment with 30 attempts finishes within 10 seconds, and afterwards 30 of 30 attempts carry the corrected key for that question.
- **SC-005**: An extension recorded for a running attempt changes its deadline within 5 seconds, and the attempt is not submitted automatically before the new deadline.
- **SC-006**: In every tested case only the responsible lecturer decides, regrades and records exceptions (supporting lecturer, other lecturer, student, Admin: 0 of 4 succeed), and a student reaches only their own requests.
- **SC-007**: A cancelled attempt is counted as used in 100% of the tested cases: a new attempt is refused until an extra attempt is granted.
- **SC-008**: Each decision, correction, regrading and exception appears in the audit log exactly once, with no mark in the entry.

## Assumptions

- **"7 calendar days"** is exactly 7 times 24 hours from the moment of the first publication of a result of the attempt, by the server's clock (Decided 14 Nov 2026). Business Description, section 4, allows an institution to change the period "through an explicit project change"; it is therefore a fixed value of the system, not a setting.
- **Withdrawing a request** is not built (Decided 14 Nov 2026). The class diagram has the operation and the data model the state "withdrawn", but no story asks for it; a student who changes their mind waits for the decision.
- **A manual correction without a review request** is not built (Decided 14 Nov 2026): Use Case Diagram 3 reaches "Correct score" only from an accepted review and from a regrading.
- **An accepted review may change any question of the attempt**, also when the request named one question (decided 5 Dec 2026, G12).
- **Regrading gives every graded attempt a new version**, also when its total does not change, so that every result carries the corrected key; only students whose published total changed are notified (Decided 14 Nov 2026).
- **A corrected score that appears after the review period has ended cannot be questioned in the system.** It follows from two decisions of 14 Nov 2026 (D8 and D11): the 7 days are not counted again, and there is no correction without a review request or a regrading. A student who finds a mistake in such a correction speaks to the responsible lecturer; inside the system only a further regrading can change the score (AC-010-US1-11).
- **A request sent in time may be decided after the period has ended**: the 7 days limit the student, not the lecturer (BR13, decision of 14 Nov 2026; AC-010-US2-11).
- **Each attempt has its own review period** (decided 5 Dec 2026, G10; open question 11 of plan.md, answered), counted from the first publication of that attempt's result, also when one student has several attempts of an assessment.
- **A question with options is regraded by the place of the options**, and the corrected version must have the same number of options (FR-016). The same holds for a multiple-answer question (decided 5 Dec 2026, G32; open question 9 of plan.md, answered); the type itself exists since SCR-1 was merged.
- **In a closed class only a cancellation is recorded** (decided 5 Dec 2026, G11, changed from the draft; open question 3 of plan.md, answered): a time extension and an extra attempt are refused with the reason that the class is closed, because a closed class is read-only for everything new; an extra attempt could not be started there anyway, since no attempt starts in a class that is not active. A cancellation is still recorded, because it corrects the record as a score correction does (AC-010-US4-18, AC-010-US4-19, FR-031). The draft had refused none of the three; question A5 did not mention exceptions.
- **Review requests of a cancelled assessment** (decided 5 Dec 2026, G4, changed from the draft; open question 13 of plan.md, answered): a student cannot send a review request for an attempt of an assessment that was cancelled after its results were published (AC-010-US1-12, FR-030). The draft had allowed it. Also decided the same day: a request that was open before the cancellation is still decided by the responsible lecturer, as in a closed class, because a decision corrects a result and is not a new publication (AC-010-US2-12); and a result published before the cancellation stays visible to its student (feature 009).
- **Creating the corrected question version** is done with the question bank (feature 005, built in Sprint 2): a lecturer with the author permission saves a new version of the same question, and another lecturer with the manage permission approves it. An approved version and the questions of a published assessment never change, so this is the only way to correct a key. This feature only chooses among approved versions; a version that was retired (feature 005, story 4) cannot be chosen.
- **The responsible lecturer sees the answer keys of the versions of a question that is in the class's assessment**, whatever their question bank permission, because regrading is their duty (BR16, BR19; confirmed 14 Nov 2026 by question D6, which belongs to feature 009).
- **Exceptions are identified by student code**, except a cancellation, which names the attempt.
- **A time extension has no window of its own**: it applies to the running attempt or to the next one.
- **Exceptions are recorded for published assessments only** (decided 5 Dec 2026, G12); a cancelled assessment takes none.
- **No exception changes the class dates** shown to other students.
- **Audit entries carry no marks** (feature 012, FR-005).
- **Not in this feature**: appeals above the responsible lecturer, bulk exceptions for a whole class, changing the class's opening and closing times after publication (feature 006 refuses it), proctoring and integrity flags (BR14, Later).
- **Depends on**: results, their publication and the result pages (feature 009, built in plan task 3.6 just before this feature), automatic grading and its marking rule (008), attempts and their deadlines (007), assessments (006), question versions (005), `NotificationsService.notify` (built by 006), classes and enrollments (003), sign-in and class checks (002). Everything except feature 009 is built (Sprints 1 and 2), and the schema change SCR-1 for multiple-answer questions is merged, so the whole feature is built on the database as it is.

## Decisions of 13 Nov 2026

- Closed class (`Questions_Human.md` A5 confirmed): nothing new is published or released in a closed class; review requests, score corrections and regrading stay possible.
- The questions of part D and question E1 for this feature were answered on 14 Nov 2026; see the next section.

## Decisions of 14 Nov 2026

Answered by the Product Owner and the Scrum Master (`Questions_Human.md`, D7 to D14) and by the Tech Lead (E1):

- D7: "7 days" is exactly 7 × 24 hours from the publication, by the server's clock.
- D8: the 7 days are counted only from the first publication of a result of the attempt; a corrected score does not restart or extend them (changed from the draft, which counted from the version the student now sees). A correction published on day 6 leaves the student the rest of the 7 days; after a correction published on day 8 no review can be requested.
- D9: the responsible lecturer is not notified of a new review request; the list of requests is enough.
- D10: a student cannot withdraw a review request.
- D11: a score is corrected only through an accepted review request or a regrading; there is no other manual correction.
- D12: a regrading gives every graded attempt a new result version; only students whose published total changed are notified.
- D13: a corrected score is shown to the student at once when the earlier score was published; otherwise it waits for the publication of the results.
- D14: an extra attempt for an assessment that has closed must have its own time window; without one it is refused.
- E1: nothing writes a "cancelled" state to a result. Cancelling an attempt changes the attempt only; wherever results are read, the result of a cancelled attempt does not count and is not eligible for a review request, a correction or a regrading (the open point of the draft is settled; FR-028).

Decisions of the same day in other features that this spec follows:

- New question type "multiple answers" (C3, C20; features 005 and 008): regraded all or nothing (AC-010-US3-12, FR-029). The schema change request SCR-1 of `specs/005-question-bank/plan.md` that it waited for was merged in Sprint 2.
- Number of attempts (C7; feature 006): a midterm or final exam has exactly one attempt and more only through an extra-attempt exception; a practice assessment has the number its lecturer set; a cancelled attempt counts as used (AC-010-US4-04 and AC-010-US4-10).
- Cancelled assessment (C9; feature 007): its attempts in progress are cancelled there; this spec treats every cancelled attempt alike, whatever cancelled it.
- Unit tests for the web client (E8): see plan.md and tasks.md.

## Revision of 1 Dec 2026 (Sprints 1 and 2 as built)

The specification was read against the code and the database scripts on `main` after Sprint 2. No criterion was added, retired or renumbered, and no requirement changed its meaning.

- The use cases have their numbers of SRS version 3 (header line "Use cases / function codes").
- The schema change SCR-1 is merged: the question type "multiple answers" and the table of ticked options exist, and the marking rule of feature 008 marks the type. AC-010-US3-12 and FR-029 no longer wait for it.
- Two former "assumptions to confirm" are decided already: a request sent in time may be decided after the period (BR13, decision of 14 Nov 2026), and a corrected score that appears after the period cannot be questioned (D8 and D11; AC-010-US1-11 already said "decided").
- The remaining assumptions to confirm name their open question of plan.md (all answered on 5 Dec 2026; see the next section).
- The assumption on the corrected question version says how a key is corrected with what feature 005 built, and that a retired version cannot be chosen (database rule `regrade_decisions_versions`).

## Decisions of 5 Dec 2026

Answered by the Product Owner and the Tech Lead (`Questions_Human.md`, part G):

- G4 (option B, changed from the draft): nothing more of a cancelled assessment is published. A student cannot send a review request for one of its attempts (AC-010-US1-12, FR-030); a regrading and an exception were already refused for it. Also decided: a request sent before the cancellation is still decided, as in a closed class (AC-010-US2-12). New criteria: AC-010-US1-12, AC-010-US2-12. New requirement: FR-030.
- G11 (option C, changed from the draft): in a closed class a time extension and an extra attempt are refused; a cancellation is still recorded. New criteria: AC-010-US4-18, AC-010-US4-19. New requirement: FR-031.
- G10, G12, G32: the assumptions on the review period per attempt, on an accepted review that may change any question, on later attempts marked with the corrected key, on exceptions for published assessments only, and on multiple answers regraded by the place of the options are decided as written.
- G8: UC-49 of feature 009 is renamed "Release responses and answers"; this specification does not name it.
- For the plan and the tasks, not for this text: G1 (no code before SRS version 3 is accepted), G2 (cut order: exceptions first, then regrading), G17 (the reason of an audit entry is stored and shown as typed), G29 (version 2 of Q3 in the seed), G31 (the lock of D7 step 2), G33 (`makeupUntil`), G34 (the default transaction limit, measured by T054), G35 (`NotificationsService` built with `(prisma, clock)` in unit tests).

## Changes of 5 Dec 2026

- Plan review of 5 Dec 2026: new criterion AC-010-US4-20 (an extension recorded while the exam screen is open is not lost when the screen reaches the old deadline: the automatic submission waits for the new deadline) and a sentence in the edge case "Extension and the open exam screen". No other criterion changed its text or number. Second round: the edge case "Request and correction at the same moment" is renamed "Decisions and a regrading at the same moment" and states the two orders of an acceptance and a regrading (an acceptance on the version before a regrading is refused and its request stays open; a regrading after an acceptance starts from the corrected version), as SRS UC-53 exception 6b says; no criterion changed.
