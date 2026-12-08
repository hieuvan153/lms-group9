# Feature Specification: Result publishing and export

**Feature Branch**: `009-result-publishing` (Spec Kit feature id; working branches follow `CONTRIBUTING.md`)

**Created**: 2026-11-12

**Status**: Draft

**Sprint**: 3

**Plan task**: 3.6

**Stories**: US-5.2 Review responses and results of a class (Must, 2 points), US-5.3 Publish results (Must, 2 points), US-5.6 See my own published results (Must, 2 points), US-5.5 Export class results to Excel (Could, 1 point), US-5.4 Release responses and answers separately from marks (Could, 1 point). Split with feature 010: US-5.7, US-5.8, US-5.9 and US-4.5 (review requests, score corrections, regrading, exceptions) are there. Split with feature 011: the participation counts of US-6.2 are there; this feature shows the statistics of marks of an assessment as part of the review of US-5.2.

**Use cases / function codes**: Use Case Diagram 3: UC-47 Review class results (F5.2), UC-48 Publish results (F5.3), UC-49 Release responses and answers (F5.4; one use case with two actions, the release of the responses and the release of the answers; releasing the responses is its alternative flow 1a. Renamed from "Release correct answers" on 5 Dec 2026, G8), UC-50 Export class results (F5.5), UC-51 View own published results (F5.6), and the shared use case UC-61 Notify affected users, which UC-48 includes. The numbers are those of SRS version 3 ([`srs-v3.md`](../../docs/requirements/srs-v3.md), accepted on 5 Dec 2026). Sequence Diagram 6, parts 1 and 2 (first half).

**Business rules**: BR10 (a result is not visible to the student until the responsible lecturer publishes it; publishing marks, releasing responses and releasing answers are separate actions; answers of an assessed assessment only after every sitting has closed), BR12 (students see only their own results; staff only in assigned classes; the Admin role alone sees none), BR16 (publishing and exporting results belong to the responsible lecturer; supporting lecturers review), BR2 (after an enrollment ends the student still sees their own published results), BR8 (a zero score differs from ungraded or cancelled), BR6 (the displayed score across attempts follows the score rule), BR15 and BR20 (publication is logged and notified); relationships ER7, ER9. Non-functional: NFR5, NFR6, NFR7. Also checked by acceptance criteria of this feature: BR1 (role permissions), BR11 (grade changes). The rules are defined in [`docs/requirements/business-rules.md`](../../docs/requirements/business-rules.md); each acceptance criterion below names the rules it checks. Also checked by an acceptance criterion of this feature: BR4 (decision of 14 Nov 2026: the lecturer orders the questions of an assessment; lecturers see that order, students a shuffled one).

**Input**: Product backlog (Sprint 3, ranks 1, 2, 3, 10, 13), requirements outline (BP5), Business Description (BP5, ER7, ER9), Use Case Diagram 3, Sequence Diagram 6, Class Diagram 3 (Result, ResultItemMark, Attempt, Response), Database Design (tables `results`, `result_item_marks`, the release columns of `assessments`, rule R12, views `v_current_results`, `v_published_results`, `v_assessment_scores`, `v_published_assessment_scores`, `v_assessment_totals`).

## User Scenarios & Testing *(mandatory)*

The order follows the rank of the stories in the Sprint 3 backlog. Stories 1 to 3 are the "Must" stories of the sprint.

### User Story 1 - Review the responses and results of my class (Priority: P1)

A lecturer of a class looks at the results of an assessment before they are published: one line per attempt with its state and marks, the figures of the whole class, and each student's answers with the marks they earned. (US-5.2; F5.2)

**Why this priority**: Rank 1 of the sprint. The responsible lecturer must be able to check the automatic marks before students see them.

**Independent Test**: As L2 (supporting lecturer of class A), open "Results" of class A, open the assessment "Week 2 test", read the lines of S1 and S2, and open S1's attempt to see each answer, the correct answer and the mark.

**Acceptance Scenarios**:

1. **AC-009-US1-01** **Given** class A has assessments with attempts, **When** L1 or L2 opens "Results" of class A, **Then** each published assessment is listed with the number of submitted attempts, how many results are published and how many are not yet published, and whether responses and answers have been released. **Rules:** none.
2. **AC-009-US1-02** **Given** an assessment with submitted attempts, **When** the lecturer opens it, **Then** one line per attempt shows the student (code and name), the attempt number, the state of the attempt (in progress, submitted, submitted automatically, cancelled), the marks of its current result out of the maximum, and whether that result is published. (US-5.2 "lists show status and marks per student") **Rules:** none.
3. **AC-009-US1-03** **Given** a student with several attempts of a practice quiz, **When** the lecturer reads the list, **Then** all attempts are listed and the one whose score counts is marked: for a practice quiz that is the attempt with the highest score. (BR6; decided 14 Nov 2026, C7) **Rules:** BR6.
4. **AC-009-US1-04** **Given** an attempt that scored zero, one that is not graded yet and one that was cancelled, **When** they are listed, **Then** the first shows "0", the second "Not graded" and the third "Cancelled" without marks, also when it was graded before it was cancelled: the three are never shown alike. (BR8; decided 14 Nov 2026, E1) **Rules:** BR8.
5. **AC-009-US1-05** **Given** an assessment with graded attempts, **When** the lecturer opens it, **Then** the figures of the class are shown: number of students with a score, average, highest and lowest score, each out of the maximum, counting for each student the score that the score rule selects. **Rules:** none.
6. **AC-009-US1-06** **Given** an attempt in the list, **When** the lecturer opens it, **Then** each question is shown, in the order the lecturer gave the questions in the assessment, with its text, the student's answer, the correct answer, the mark awarded and the maximum; an unanswered question shows "No answer" and 0. (F5.2 "review responses"; order decided 14 Nov 2026, C18) **Rules:** BR4.
7. **AC-009-US1-07** **Given** a result that was corrected, **When** the lecturer opens the attempt, **Then** all versions of the result are listed with number, total, cause, reason, who made it and when, and the current one is marked. (BR11: earlier versions are kept) **Rules:** BR11.
8. **AC-009-US1-08** **Given** L3, who does not teach class A, a student, or an Admin, **When** they open the results of class A or request them directly, **Then** they get "Not allowed" and see nothing. (BR12) **Rules:** BR12.
9. **AC-009-US1-09** **Given** the results of a closed class, **When** a lecturer of the class opens them, **Then** they can still be read. **Rules:** BR16.
10. **AC-009-US1-10** **Given** an attempt with a question of the type "multiple answers", **When** the lecturer opens the attempt, **Then** every option the student ticked is marked, every correct option is shown, and the mark is the full mark or 0. (Decided 14 Nov 2026, C3 and C20; the type exists in the database since the schema change SCR-1 of feature 005 was merged in Sprint 2) **Rules:** BR8.

---

### User Story 2 - Publish results (Priority: P2)

The responsible lecturer publishes the results of an assessment; only then do the students see their marks. (US-5.3; F5.3)

**Why this priority**: Rank 2 of the sprint. Without publication no student ever sees a mark (BR10).

**Independent Test**: As L1, open "Week 2 test" and publish its results; S1 and S2 are notified and now see their marks; before that step they saw nothing.

**Acceptance Scenarios**:

1. **AC-009-US2-01** **Given** an assessment with graded results that are not published, **When** L1 (responsible lecturer) publishes the results and confirms, **Then** every current result of a submitted attempt of that assessment is published with L1 and the time, and the list shows them as published. (BR10, BR16) **Rules:** BR10, BR16.
2. **AC-009-US2-02** **Given** results were just published, **When** the students concerned open their notifications, **Then** each has one notification "Results published" for that assessment; a student whose result was already published before gets none. (US-5.3 "notified"; BR20) **Rules:** BR20.
3. **AC-009-US2-03** **Given** results were just published, **When** the Admin opens the audit log, **Then** one entry records who published the results of which assessment, when, and how many. (US-5.3 "logged"; BR15) **Rules:** BR15.
4. **AC-009-US2-04** **Given** L2 (supporting lecturer), an Admin or a lecturer of another class, **When** they try to publish, **Then** it is refused with "Not allowed" and nothing is published. (BR16) **Rules:** BR16.
5. **AC-009-US2-05** **Given** some attempts were still in progress at the first publication and were submitted later, **When** L1 publishes again, **Then** only the results that were not yet published are published and only their students are notified. **Rules:** BR10.
6. **AC-009-US2-06** **Given** all current results are already published, **When** L1 publishes again, **Then** nothing changes, nobody is notified, and the page says that there was nothing to publish. **Rules:** none.
7. **AC-009-US2-07** **Given** a published result, **When** anyone tries to withdraw the publication or change its time, **Then** it is impossible: the application offers no such function and the data refuses it. (Database Design: publication is set once) **Rules:** none.
8. **AC-009-US2-08** **Given** the results of an assessment are not published, **When** S1 looks for them in any way, including by the address of the result, **Then** S1 sees nothing and cannot tell whether a result exists. (US-5.3 "students see nothing before publication") **Rules:** BR10.
9. **AC-009-US2-09** **Given** class A is closed, **When** L1 tries to publish results in it, **Then** it is refused because a closed class is read-only for publishing. (Decided 13 Nov 2026, A5: nothing new is published or released in a closed class, also for attempts made before the class was closed; the responsible lecturer publishes before the class is closed.) **Rules:** BR16.
10. **AC-009-US2-10** **Given** an assessment with submitted attempts that was cancelled afterwards, by hand or because its replacement was published (US-3.8), **When** L1 tries to publish its results, **Then** it is refused with the reason that only the results of a published assessment can be published; nothing is published, nobody is notified and no audit entry is written; the lecturers of the class still read its line, its attempts and every version of their results. (Decided 5 Dec 2026, G4) **Rules:** BR10.

---

### User Story 3 - See my own published results (Priority: P3)

A student sees the published results of their own attempts, and nothing else. (US-5.6; F5.6)

**Why this priority**: Rank 3 of the sprint; the purpose of publication.

**Independent Test**: After the publication of story 2, S1 opens "My results" and sees 7 out of 10 for "Week 2 test"; S1 cannot open S2's result by its address.

**Acceptance Scenarios**:

1. **AC-009-US3-01** **Given** S1 has published results, **When** S1 opens "My results", **Then** each is listed with the class, the assessment, the attempt number, the marks out of the maximum and the date of publication. (US-5.6) **Rules:** BR10.
2. **AC-009-US3-02** **Given** S1 has an attempt whose result is not published, **When** S1 opens "My results", **Then** that attempt is not listed and its result cannot be opened. (BR10) **Rules:** BR10.
3. **AC-009-US3-03** **Given** S2's attempt, **When** S1 requests its result by address, **Then** S1 gets "Not allowed", exactly as for an address that does not exist. (BR12; NFR6) **Rules:** BR12.
4. **AC-009-US3-04** **Given** S1 has several attempts of a practice quiz with published results, **When** S1 opens "My results", **Then** every attempt is listed and the one whose score counts is marked: the highest among the published results of the practice quiz; the selection uses published results only. (BR6; decided 14 Nov 2026, C7) **Rules:** BR6.
5. **AC-009-US3-05** **Given** a result was corrected and the correction is published, **When** S1 opens the result, **Then** S1 sees the new marks, that the result was corrected, and the earlier published totals with the reason of each change; a correction that is not published is not visible in any form. (BR11; Database Design, `v_published_results`) **Rules:** BR11.
6. **AC-009-US3-06** **Given** only the marks are published, **When** S1 opens a result, **Then** S1 sees the total, the maximum, and the list of question numbers with their maximum marks, but no question text, no answer and no mark per question. (BR10: three separate actions; decided 14 Nov 2026, D1: the total only) **Rules:** BR10.
7. **AC-009-US3-07** **Given** S1's enrollment in the class was suspended or withdrawn, or the class is closed, **When** S1 opens "My results", **Then** the published results of that class are still shown. (BR2) **Rules:** BR2, BR16.
8. **AC-009-US3-08** **Given** S1's attempt was cancelled after its result was published, **When** S1 opens "My results", **Then** the attempt is shown as "Cancelled" without marks, without its earlier totals and without its questions, and does not count; when S1 has another published attempt of the same assessment, that one counts. (Decided 14 Nov 2026, E1) **Rules:** BR8.
9. **AC-009-US3-09** **Given** a lecturer or an Admin without the Student role, **When** they request "My results", **Then** they get "Not allowed". **Rules:** BR1.
10. **AC-009-US3-10** **Given** S1's result was published before its assessment was cancelled, **When** S1 opens "My results", **Then** the result is still listed and opens at the same level as before, because a publication is never withdrawn; a result of that assessment that was not published before the cancellation is never shown. (Decided 5 Dec 2026, G4) **Rules:** BR10.

---

### User Story 4 - Export class results to Excel (Priority: P4)

The responsible lecturer downloads the results of the class as an Excel file to hand to the training office. (US-5.5; F5.5)

**Why this priority**: Rank 10 of the sprint ("Could").

**Independent Test**: As L1, press "Export to Excel" on "Results" of class A; the file opens in Excel with one row for S1 and one for S2 and one column per assessment.

**Acceptance Scenarios**:

1. **AC-009-US4-01** **Given** class A with published results, **When** L1 exports, **Then** an .xlsx file is downloaded that opens in Excel, with a header row and exactly one row per student enrolled in the class: student code, full name, e-mail, enrollment status, and one column per published assessment with the student's published score. (US-5.5 "one row per student"; decided 14 Nov 2026, D3: published scores only) **Rules:** BR16.
2. **AC-009-US4-02** **Given** a student without a published score for an assessment (no attempt, not published, or cancelled), **When** the file is opened, **Then** that cell is empty, not 0. (BR8) **Rules:** BR8.
3. **AC-009-US4-03** **Given** a student with several attempts, **When** the file is opened, **Then** the cell holds the score that counts among the published results: the highest for a practice quiz; a cancelled attempt is never the one that counts. (BR6; decided 14 Nov 2026, C7 and E1) **Rules:** BR6.
4. **AC-009-US4-04** **Given** L2, an Admin, a student or a lecturer of another class, **When** they try to export, **Then** it is refused with "Not allowed". (BR16: exporting belongs to the responsible lecturer) **Rules:** BR16.
5. **AC-009-US4-05** **Given** a class without students or without published assessment, **When** L1 exports, **Then** the file has the header row and no data row, or no assessment column. **Rules:** none.

---

### User Story 5 - Release responses and correct answers separately from marks (Priority: P5)

The responsible lecturer decides, separately from the marks, when students may see their own responses and when they may see the correct answers. (US-5.4; F5.4)

**Why this priority**: Rank 13 of the sprint ("Could"). Until it is built, students see totals only.

**Independent Test**: With the results of "Week 2 test" published: S1 sees the total only. L1 releases the responses: S1 sees the questions and their own answers. L1 releases the answers: S1 sees the correct answers, the mark per question and the explanation.

**Acceptance Scenarios**:

1. **AC-009-US5-01** **Given** published results and nothing released, **When** L1 releases the responses, **Then** each student sees, in their own published result, the text of every question, its options and the answer they gave, in the order the lecturer gave the questions in the assessment; correct answers and marks per question stay hidden. (BR10; order decided 14 Nov 2026, C18) **Rules:** BR10.
2. **AC-009-US5-02** **Given** released responses, **When** L1 releases the correct answers, **Then** each student also sees, per question, the correct answer, the mark awarded and the explanation of the question when it has one. (BR10) **Rules:** BR10.
3. **AC-009-US5-03** **Given** an assessed assessment whose closing time has not passed, **When** L1 tries to release the answers, **Then** it is refused with the reason. (BR10; Database Design) **Rules:** BR10.
4. **AC-009-US5-04** **Given** an assessed assessment with an attempt still in progress, or with a make-up sitting that has not ended, **When** L1 tries to release the answers, **Then** it is refused with the reason. (US-5.4 "cannot be released while an attempt is running"; BR10 "every sitting has closed") **Rules:** BR10.
5. **AC-009-US5-05** **Given** a practice quiz, **When** L1 releases the answers while it is still open, **Then** it is accepted. (the rule of BR10 covers assessed assessments) **Rules:** BR10.
6. **AC-009-US5-06** **Given** L2, an Admin or a lecturer of another class, **When** they try to release responses or answers, **Then** it is refused with "Not allowed". (BR16) **Rules:** BR16.
7. **AC-009-US5-07** **Given** responses or answers were released, **When** L1 presses the same button again, **Then** nothing changes; the first release time and person stay. There is no function to take a release back. **Rules:** none.
8. **AC-009-US5-08** **Given** a release, **When** the Admin opens the audit log, **Then** an entry records who released what for which assessment and when. (BR15) **Rules:** BR15.
9. **AC-009-US5-09** **Given** answers are released but a student's result is not published, **When** that student looks for the result, **Then** nothing is shown: a release never shows more than the published result it belongs to. **Rules:** BR10.
10. **AC-009-US5-10** **Given** a published result with a question of the type "multiple answers", **When** the responses are released, **Then** the student sees every option they ticked; **When** the answers are released, **Then** the student also sees every correct option and the mark. (Decided 14 Nov 2026, C3; the type exists in the database since the schema change SCR-1 of feature 005 was merged in Sprint 2) **Rules:** BR10.

Marks per question (decided 14 Nov 2026, D1): when only the marks are published a student sees the total only. The mark of each question appears once the answers are released, because a mark per question tells the correct answer of a true/false question and narrows it for a choice question, while BR10 keeps answers hidden until every sitting has closed.

---

### Edge Cases

- **Attempt in progress at publication**: it has no result yet; it is not published and its student is not notified. A later publication picks it up (AC-009-US2-05).
- **Cancelled attempts** are never published, never counted in the figures, never chosen as the attempt that counts and never exported. A cancelled attempt keeps its line, shown as "Cancelled" without marks, also when it was graded or published before it was cancelled. Nothing rewrites its result: the system reads the state of the attempt each time it shows or counts a result. (Decided 14 Nov 2026, E1)
- **Cancelled attempt opened by a lecturer**: the page says that the attempt was cancelled and that its result does not count; the responses and the versions of the result stay readable as a record.
- **Attempt replaced by an extra attempt** (feature 010): listed and marked as "replaced"; it does not count in the score rule.
- **Extra attempt with its own score rule** (feature 010): for that student the rule stated in the exception (highest or latest) applies instead of the rule of the assessment, in the lecturer's list, the student's list and the export alike.
- **Several attempts with the same highest score**: the latest of them is marked as the one that counts; the score is the same.
- **Order of questions**: every review of responses and answers, for the lecturer and for the student, lists the questions in the order the lecturer gave them in the assessment and the options in the order of the question. During the attempt the student saw a shuffled order (feature 007), so question 3 of the review need not be the third question the student answered. (Decided 14 Nov 2026, C18)
- **Not graded**: a submitted attempt without a result (grading failed or is pending) is listed as "Not graded" and blocks nothing; it is published once it has a result.
- **Result corrected but correction unpublished**: the lecturer's list shows the current version and "published: version n"; the student keeps seeing version n. (Feature 010 publishes its corrections at once, so this state is short.)
- **Assessment cancelled after attempts were made** (decided 5 Dec 2026, G4): nothing more of it is published. Its results cannot be published (AC-009-US2-10), its responses and answers cannot be released, and it has no column in the export. Its lecturers still read its line, its attempts and every version of their results. A result that was published before the cancellation stays visible to its student, because a publication is never withdrawn (AC-009-US3-10). This also holds for an original that was cancelled because its replacement was published (feature 006, story 5, US-3.8): its submitted attempts and their results stay with the original and are listed under it. An assessment that was cancelled before it was ever published has no attempts and is not listed. Attempts that were in progress when the assessment was cancelled are cancelled with it (feature 007, decided 14 Nov 2026, C9); they are listed as "Cancelled" and have no result.
- **Student removed from the class**: lines of their attempts stay in the lecturer's list; the export shows their enrollment status.
- **Two lecturers publish at the same moment**: each result is published once; the second request finds nothing to publish.
- **Responsible lecturer replaced**: the new one publishes; results published by the former one keep their name.
- **Answers released for an assessed assessment**: afterwards nobody can start a new attempt of it; the confirmation says so.
- **Answers released but responses not released**: the student sees the questions and their own answers together with the correct answers, because a correct answer without its question means nothing.
- **Large class**: lists are paged, 20 lines per page; the export holds all students.
- **Marks** are shown with at most two decimals.
- **Time**: publication and release times are the server's.

## Requirements *(mandatory)*

### Functional Requirements

Review (US-5.2)

- **FR-001**: A lecturer with a current teaching assignment in a class MUST see, per published assessment of the class, the number of submitted attempts, the numbers of published and unpublished results, and the release state of responses and answers. (Story 1; F5.2)
- **FR-002**: The lecturer MUST see, for one assessment, one line per attempt with student code and name, attempt number, state of the attempt, the marks of its current result with the maximum, whether the result is published, and which attempt counts under the score rule. (Story 1; US-5.2; BR6)
- **FR-003**: The system MUST show a zero score, a missing result and a cancelled attempt as three different things everywhere. (Stories 1, 3, 4; BR8)
- **FR-004**: The system MUST show the figures of an assessment: number of students with a score, average, highest and lowest selected score, and the maximum. (Story 1; Business Description, Lecturer: "view basic class statistics")
- **FR-005**: The lecturer MUST be able to open one attempt and see every question with its text, the student's answer, the correct answer used for marking, the mark awarded and the maximum, and the list of all versions of the result. (Story 1; F5.2; BR11)
- **FR-006**: Results, responses and figures of a class MUST be shown only to lecturers with a current teaching assignment in that class. Students, lecturers of other classes and a user who is only Admin are refused with "Not allowed", whether or not the record exists. (Story 1; BR12; Constitution II)

Publication (US-5.3)

- **FR-007**: Only the responsible lecturer of the class MUST be able to publish the results of an assessment. Publishing marks every current result of a submitted attempt of that assessment that is not yet published, with the lecturer and the server's time. (Story 2; BR10, BR16)
- **FR-008**: A publication MUST be permanent: it cannot be withdrawn and its time and person cannot change. Publishing again publishes only what is not yet published. (Story 2; Database Design, rule R12)
- **FR-009**: Publishing MUST notify, once, each student who has a newly published result, and MUST write one audit entry with the lecturer, the assessment and the number of results published. The entry holds no mark. (Story 2; US-5.3; BR15, BR20, BR12)
- **FR-010**: Publishing in a closed class MUST be refused. (Story 2; SRS version 1, US-1.2; decided 13 Nov 2026, A5)
- **FR-028**: Publishing the results of an assessment that is not published MUST be refused, in particular for an assessment that was cancelled by hand or because its replacement was published. Its responses and answers are not released either, and it has no column in the export (FR-017, FR-018). Its lecturers keep reading its results (FR-001, FR-005), and results published before the cancellation stay visible to their students (FR-008). (Stories 2 and 3; BR10; decided 5 Dec 2026, G4)
- **FR-011**: Before publication a student MUST NOT be able to see a result or learn that it exists, by any page or address. (Stories 2 and 3; BR10; NFR6)

Own results (US-5.6)

- **FR-012**: A student MUST see the published results of their own attempts, with class, assessment, attempt number, marks, maximum and publication date, and which attempt counts under the score rule; the selection uses published results only. (Story 3; US-5.6; BR6)
- **FR-013**: A student MUST always see the latest published version of a result, never an unpublished one, together with the earlier published totals and the reason of each change. (Story 3; BR11)
- **FR-014**: A student MUST NOT see any result, response or mark of another student; a request for one is refused with "Not allowed", as for a record that does not exist. (Story 3; BR12; NFR6)
- **FR-015**: A student MUST keep access to their own published results after their enrollment ends or the class is closed. (Story 3; BR2)
- **FR-016**: A cancelled attempt MUST be shown to its student as cancelled, without marks, without earlier totals and without questions. (Story 3; BR8; FR-025)

Export (US-5.5)

- **FR-017**: Only the responsible lecturer MUST be able to export the results of the class as one .xlsx file with a header row and one row per enrolled student: student code, full name, e-mail, enrollment status, and for each published assessment the student's published selected score; a missing score is an empty cell. (Story 4; US-5.5; BR16, BR8)

Release (US-5.4)

- **FR-018**: Only the responsible lecturer MUST be able to release the students' own responses of an assessment, and, as a separate action, its correct answers with the explanations. Each release records the lecturer and the server's time, happens once and cannot be taken back. (Story 5; BR10, BR16)
- **FR-019**: The correct answers of an assessed assessment MUST NOT be released before its closing time, while an attempt of it is in progress, or while a make-up sitting of it has not ended. (Story 5; BR10; US-5.4)
- **FR-020**: What a student sees in a published result MUST depend on the releases: marks published: total, maximum and the numbered questions with their maximum marks; responses released: also question texts, options and the student's own answers; answers released: also the correct answer, the mark and the explanation per question. Nothing is shown for an unpublished result. (Stories 3 and 5; BR10; decided 14 Nov 2026, D1: no mark per question before the answers are released)
- **FR-021**: Each release MUST write an audit entry. Releases in a closed class are refused like publications. (Story 5; BR15; FR-010)

General

- **FR-022**: The Admin role alone MUST give no access to any function of this feature. (BR12; Constitution II)
- **FR-023**: Publication and release times MUST be the server's time. (Constitution, Technical Constraints)
- **FR-024**: Where a student has several graded attempts of one assessment, the score that counts MUST be chosen by the score rule of the assessment, which is "highest" for a practice assessment, and by the rule of the student's extra-attempt exception when there is one. The same choice MUST be used in the lecturer's list and figures (over current results) and in the student's list and the export (over published results only). (Stories 1, 3, 4; BR6; decided 14 Nov 2026, C7)
- **FR-025**: The result of a cancelled attempt MUST NOT count anywhere: it is not shown as a score in any list, not included in the figures, never the attempt that counts, not published and not exported. The system decides this from the state of the attempt each time it reads a result; no result is changed when an attempt is cancelled. (Stories 1, 3, 4; BR8; decided 14 Nov 2026, E1)
- **FR-026**: Every review of responses and answers, for a lecturer and for a student, MUST list the questions in the order the lecturer gave them in the assessment and the options in the order of the question, not in the shuffled order of the attempt. (Stories 1 and 5; decided 14 Nov 2026, C18)
- **FR-027**: For a question of the type "multiple answers" the review MUST show every option the student ticked and, where correct answers may be shown (to a lecturer, and to the student once the answers are released), every correct option. The database change SCR-1 of feature 005 that this requirement waited for was merged in Sprint 2, so it is built with the other three question types. (AC-009-US1-10, AC-009-US5-10; decided 14 Nov 2026, C3)

### Key Entities

- **Result**: the grading of one attempt, in versions. Each version has a number, a state (graded or cancelled), the total marks, the cause (automatic, manual, regrade, review), a reason from the second version on, and who published it and when. The latest version is the current one; the latest published version is what the student sees. Nothing sets the state "cancelled" on a version: a result does not count when its attempt is cancelled (decided 14 Nov 2026, E1). (ER9)
- **Mark per question**: for each version, the mark awarded for each question of the assessment and the answer key that was used. (ER9)
- **Attempt** and **Response**: the sitting and the answers that are reviewed; read only here. (ER8)
- **Assessment**: carries the two releases: responses (who, when) and answers (who, when). (ER7)
- **Selected score**: the score that counts for one student in one assessment under the score rule, over valid submitted attempts (not cancelled, not replaced by an extra attempt); one variant counts all current results (for lecturers), the other only published ones (for students and the export). The rule is "highest" for a practice assessment; an assessed assessment has one attempt, so its rule matters only together with an extra attempt, whose exception states the rule (highest or latest). Derived, not stored. (ER9; BR6; decided 14 Nov 2026, C7)

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Before publication, 0 of the tested ways (list, address of the result, export by a student) show a student any part of a result.
- **SC-002**: After one publication of an assessment with 30 results, all 30 students see their marks at once, each has exactly one notification, and the lecturer's page answers within 3 seconds.
- **SC-003**: In every tested case a student sees only their own results and a lecturer only those of classes they teach (0 leaks across the tested roles, classes and addresses); the Admin sees none.
- **SC-004**: A lecturer finds the mark and the answers of a given student for a given assessment in under 1 minute.
- **SC-005**: The export of a class of 30 students and 5 assessments is downloaded in under 5 seconds, opens in Excel without a warning, and has exactly 30 data rows.
- **SC-006**: For the seeded class, average, highest and lowest score on the page equal a hand calculation.
- **SC-007**: In every tested case, a student sees a correct answer or a mark per question only after the answers were released, and their own responses only after the responses or the answers were released (a key without its question means nothing; data-model.md section 5) (plan review of 9 Dec 2026).

## Assumptions

- **Results exist when this feature starts.** Automatic grading (feature 008) writes the first version of a result for every submitted attempt. This feature writes no result; it sets the publication of results and the two releases of an assessment.
- **"Review" is reading.** US-5.2 asks for lists and for the responses. The data model can also store who reviewed a result and when; no "mark as reviewed" step is built and publication does not depend on one. (Decided 14 Nov 2026, D4)
- **Publication is per assessment**, for all its unpublished results at once, as Sequence Diagram 6 shows. Publishing a single student's result alone is not offered.
- **Practice quizzes are published like any other assessment.** BR10 makes no exception; a student sees the score of a practice attempt only after the responsible lecturer has published it. (Decided 14 Nov 2026, D2)
- **Which score counts.** A practice assessment has the number of attempts its lecturer set and the highest score counts; midterm and final exams have one attempt (decided 14 Nov 2026, C7; the settings are made in feature 006). This feature does not choose the score itself: it shows the choice of the two score lists of the Database Design, which already apply the rule of the assessment, the rule of an extra-attempt exception, and leave out cancelled and replaced attempts.
- **Class figures** (FR-004) come from the Lecturer's responsibilities in the Business Description ("view basic class statistics"); the backlog has no acceptance sentence for them. They use the current results, published or not, because they serve the check before publication.
- **The export contains published scores only**, so that the file handed to the training office never shows a mark the students have not been told (decided 14 Nov 2026, D3). It contains every student who has an enrollment in the class, whatever its status, with that status in a column.
- **Releasing responses does not need a closing time check.** BR10 restricts only answers. A released response shows the student the questions again; the responsible lecturer decides when that is acceptable.
- **A release shows nothing without a published result** (AC-009-US5-09).
- **No notification on release.** BR20 lists result publication, not the release of responses or answers. (Decided 14 Nov 2026, D5)
- **Lecturers of the class see the questions and the correct answers of its assessments** when they review, whatever their question bank permission: reviewing results is their duty in the class (BP5), and they cannot be students of it (BR1). (Decided 14 Nov 2026, D6)
- **The two releases are built in the part of the system that owns assessments**, not in the part that owns results, because the release is a property of the assessment. (Decided 14 Nov 2026, E12)
- **A cancelled attempt keeps its line.** The lecturer's list shows it as "Cancelled", and the student's list shows it as "Cancelled" when its result had been published before the cancellation; only its marks, earlier totals and questions are left out. (BR8, decision of 14 Nov 2026: the stored result stays as it was and is shown without marks.)
- **Decided on 5 Dec 2026 as assumed** while applying the answers of 14 Nov 2026 (open questions 10 to 14 of plan.md, answered):
  - A lecturer who opens a cancelled attempt still sees the responses and the versions of its result as a record, under a notice that the result does not count. (G5)
  - An extra-attempt exception that states the rule "latest" overrides "highest" for that one student, also in a practice assessment (BR6: the exception states which score rule applies). (G6)
  - When several attempts share the highest score, the latest of them is marked as the one that counts. (G7)
  - The question numbers of a review follow the lecturer's order and can differ from the order the student saw during the attempt; no page shows the shuffled order again. (G9)
  - A multiple-answer response is shown at the same three levels as the other types: the ticked options with the released responses, the correct options and the mark with the released answers. (G9)
- **Audit entries carry no marks** (feature 012, FR-005).
- **Not in this feature**: review requests, score corrections, regrading, exceptions (feature 010); participation counts (feature 011); official transcripts and GPA (outside the MVP); export formats other than .xlsx.
- **Results of a cancelled assessment** (decided 5 Dec 2026, G4, changed from the draft; open question 15 of plan.md, answered). Nothing more of an assessment that was cancelled after its publication is published, whether it was cancelled by hand or because its replacement was published: its results cannot be published, its responses and answers cannot be released, and it has no column in the export. It keeps its line in the lecturer's lists, and its lecturers read its attempts and results as before. The draft had let its results still be published. Two points were confirmed by the Product Owner on the same day (decided 5 Dec 2026, G4):
  - a result that was published before the cancellation stays visible to its student (AC-009-US3-10): a publication of results is never withdrawn, and BR2 keeps published results readable;
  - a review request that was open before the cancellation is still decided by the responsible lecturer (feature 010), as in a closed class: a decision and its score correction are not a new publication.
- **Depends on**: sign-in and class checks (002), classes and enrollments (003), assessments (006), attempts and responses (007), automatic grading (008), `NotificationsService.notify` (built by 006), the spreadsheet library chosen by 003. All of them are built (Sprints 1 and 2), and the schema change SCR-1 for multiple-answer questions is merged, so the whole feature is built on the database as it is. Story 5 of feature 006 (US-3.8, replace a published assessment) is built in the same plan task 3.6 but is not needed here: this feature treats the cancelled original like any other cancelled assessment.

## Decisions of 13 Nov 2026

- Closed class (`Questions_Human.md` A5 confirmed): nothing new is published or released in a closed class; review requests, score corrections and regrading stay possible.
- The questions of part D for this feature were answered on 14 Nov 2026; see the next section.

## Decisions of 14 Nov 2026

Answered by the Product Owner and the Scrum Master (`Questions_Human.md`, D1 to D6 and C7) and by the Tech Lead (E1, E12):

- D1: when only the marks are published, a student sees the total only; the mark of each question appears with the released answers.
- D2: a practice quiz needs publication by the responsible lecturer like every other assessment.
- D3: the Excel export holds published scores only.
- D4: "review" before publication is reading; there is no "mark as reviewed" step and publication does not wait for one.
- D5: students are not notified when responses or answers are released.
- D6: a lecturer of the class sees the correct answers of its assessments without a question bank permission.
- E1: the result of a cancelled attempt does not count; the system derives this from the state of the attempt when it reads results, and nothing sets a result to "cancelled" (the question had no assumed option; the draft already displayed cancelled attempts this way, and FR-025 now states it as a rule for lists, figures, the student's view and the export).
- E12: the two release operations are built in the module that owns assessments.
- C7, the part on which score counts: practice assessments have the number of attempts the lecturer sets and the highest score counts; midterm and final exams have one attempt (changed from the draft of feature 006; in this feature the scenarios now name "highest", FR-024 is added, and the design is unchanged because the score lists of the database already choose the attempt).

Also applied from answers that belong to other features:

- C18 (feature 007): students take the questions in a shuffled order; every review of responses and answers here uses the lecturer's order (FR-026).
- C3 (feature 005): a new question type "multiple answers"; a review shows all ticked and all correct options (FR-027), once the database change SCR-1 exists.
- C9 (features 006 and 007): attempts in progress are cancelled when their assessment is cancelled; here they are listed as "Cancelled" without a result.
- E8 (all features): the web client gets unit tests; see tasks.md.

## Revision of 1 Dec 2026 (Sprints 1 and 2 as built)

The specification was read against the code and the database scripts on `main` after Sprint 2. No criterion was added, retired or renumbered, and no requirement changed its meaning.

- The use cases have their numbers of SRS version 3 (header line "Use cases / function codes").
- The schema change SCR-1 is merged: the question type "multiple answers" and the table of ticked options exist. AC-009-US1-10, AC-009-US5-10 and FR-027 no longer wait for it.
- One former "assumption to confirm" is a rule already: a cancelled attempt keeps its line and is shown without marks (BR8, decision of 14 Nov 2026). The other five stay to confirm (decided on 5 Dec 2026; see the next section).
- The lists of a class show an assessment that is published or that was cancelled after its publication, also the original of a replacement (US-3.8). What may still be done with the results of a cancelled assessment is an assumption to confirm (decided on 5 Dec 2026, G4; see the next section).
- "Depends on" names what exists; nothing in this feature waits for another Sprint 3 story.

## Decisions of 5 Dec 2026

Answered by the Product Owner and the Tech Lead (`Questions_Human.md`, part G):

- G4 (option B, changed from the draft): nothing more of a cancelled assessment is published. "Publish results" is refused for it (AC-009-US2-10, FR-028); its responses and answers stay unreleased and it has no column in the export, as the draft already said. What was not published before the cancellation is read only by the lecturers of the class. Also decided: a result published before the cancellation stays visible to its student (AC-009-US3-10), and a review request that was open before the cancellation is still decided (feature 010), as in a closed class. New criteria: AC-009-US2-10, AC-009-US3-10. New requirement: FR-028.
- G8 (option C): UC-49 is renamed "Release responses and answers". It stays one use case; releasing the responses is its alternative flow 1a. Only the documents change.
- G5, G6, G7, G9: the five assumptions listed under "Assumptions" are decided as written.
- For the plan and the tasks, not for this text: G1 (no code before SRS version 3 is accepted), G26 (`class_closed`), G27 (rules kept by the application only, accepted for the MVP), G28 (AS3 in the seed class `SE101-A`), G30 (own copies of the pager and `formatMarks`), G35 (`NotificationsService` built with `(prisma, clock)` in unit tests).
