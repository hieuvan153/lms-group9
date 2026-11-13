# Feature Specification: Automatic grading

**Feature Branch**: `008-auto-grading` (Spec Kit feature id; working branches follow `CONTRIBUTING.md`)

**Created**: 2026-11-12

**Status**: Draft

**Sprint**: 2

**Plan task**: 2.10

**Stories**: US-5.1 Objective answers graded automatically (Must, 5 points)

**Use cases / function codes**: Use Case Diagram 2: Grade attempt automatically (F5.1), included by Submit attempt and Submit overdue attempt. The use cases of Sprint 2 have no UC numbers yet (SRS version 2 is not written).

**Business rules**: BR8 (single choice and true/false are graded against the answer key of the question version delivered in the attempt; fill in the blank against the accepted answers with the question's case and whitespace rules; an unanswered item scores zero; a zero score differs from ungraded or cancelled), BR10 (a new result is not visible to the student until it is published), BR11 (earlier result versions are kept; corrections add versions); relationships ER7, ER9. Database rules R0 and R12 of `database/02_business_rules.sql`. Non-functional: NFR11.

**Input**: Product backlog (US-5.1), requirements outline (BP5), Business Rules, Use Case Diagram 2, Sequence 5 (`GradingService`), Class Diagram 3 (Result, ResultItemMark), the database scripts.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A finalized attempt is graded against the frozen answer key (Priority: P1)

When a student's attempt is finalized, by the student or automatically at the deadline, the system grades it without any action by a lecturer: for each question of the assessment it compares the student's answer with the answer key of the question version that the assessment contains, awards the full marks of the question or zero, and records one result with a mark per question and the total. The result is the first version for this attempt; it is not visible to the student until the lecturer publishes it.

**Why this priority**: it is the story (US-5.1, rank 8): lecturers do not mark objective answers by hand. Single choice and true/false are the simplest case and carry the whole mechanism.

**Independent Test**: finalize an attempt with a correct single-choice answer, a wrong true/false answer and an unanswered question; a result exists shortly after with full marks, zero and zero for the three questions and the right total.

**Acceptance Scenarios**:

1. **Given** a submitted attempt on an assessment with a single-choice question worth 2 marks and a true/false question worth 1 mark, where the student selected the correct option of the first and the wrong option of the second, **When** the system grades the attempt, **Then** one result exists for the attempt: version 1, state "graded", produced by the system, with 2 marks for the first question, 0 for the second and a total of 2; it is not published.
2. **Given** an attempt that was submitted automatically at its deadline, **When** the system grades it, **Then** it is graded in the same way as a manually submitted attempt.
3. **Given** a finalized attempt with a question that has no answer (never answered, or the answer was removed), **When** it is graded, **Then** that question receives 0 marks; an attempt without any answer receives a result with total 0.
4. **Given** questions worth 2.50 and 0.25 marks that are both answered correctly, **When** the attempt is graded, **Then** the total is exactly 2.75.
5. **Given** a published assessment that contains version 1 of a question, and a version 2 with a different correct option that was approved later (or version 1 was retired later), **When** an attempt on that assessment is graded, **Then** the answer is compared with the key of version 1, and the result records version 1 as the marking basis of that question.
6. **Given** a finalized attempt, **When** grading is triggered twice for it, also at the same moment, **Then** exactly one result version 1 exists and the second run changes nothing.
7. **Given** an attempt that is still in progress, **When** grading runs, **Then** the attempt is not graded.
8. **Given** an attempt that has just been finalized, **When** 30 seconds have passed in normal operation, **Then** its result exists.
9. **Given** an automatic result, **When** anyone tries to change or delete it or one of its question marks, **Then** the request is refused; a correction is a new result version (features 009 and 010).

---

### User Story 2 - Fill-in-the-blank answers are matched by the rules of the question (Priority: P2)

For a fill-in-the-blank question the system compares the text the student typed with the accepted answers of the question version, using that version's two rules: whether upper and lower case matter, and whether extra spaces are ignored. A match with any accepted answer gives the full marks, anything else zero.

**Why this priority**: the third supported question type (BR8); it needs the mechanism of story 1 and adds only the matching.

**Independent Test**: one question with the accepted answer "Scrum", graded for the typed texts " scrum ", "SCRUM", "Scrum master" under the four combinations of the two rules, gives the marks listed in the scenarios.

**Acceptance Scenarios**:

1. **Given** a question with the accepted answer "Scrum", "match case" off and "ignore extra spaces" on, **When** the student's answer is "  scrum ", **Then** the full marks are awarded.
2. **Given** the same question with "match case" on, **When** the answer is "scrum", **Then** 0 marks are awarded; **When** the answer is "Scrum", **Then** the full marks are awarded.
3. **Given** a question with the accepted answer "daily scrum" and "ignore extra spaces" on, **When** the answer is "daily    scrum" or " daily scrum", **Then** the full marks are awarded; with "ignore extra spaces" off, the same answers receive 0 and only the exact text "daily scrum" receives the full marks.
4. **Given** a question with the accepted answers "stand-up" and "standup", **When** the answer matches either of them under the rules, **Then** the full marks are awarded.
5. **Given** an answer that matches no accepted answer, for example "Scrum master" for "Scrum", **When** it is graded, **Then** 0 marks are awarded; there are no partial marks.
6. **Given** an answer that is empty or consists only of spaces, **When** it is graded, **Then** 0 marks are awarded.
7. **Given** an accepted answer with accented letters, for example "Hà Nội", **When** the student types the same visible text with a keyboard that composes the accents differently, **Then** the answer matches.
8. **Given** a published assessment whose question version has "match case" off, and a newer version of the question with "match case" on, **When** an attempt on the assessment is graded, **Then** the rules of the version in the assessment apply.

---

### User Story 3 - Zero, not graded and cancelled stay different, and no finalized attempt is left ungraded (Priority: P3)

A result of 0 marks means "graded, nothing correct". An attempt that has not been graded yet has no result, and a cancelled attempt is not graded at all; neither is ever shown as 0. Grading is independent of submission: if grading fails for one attempt or the server stops, the student's submission is unaffected and the attempt is graded at the next run.

**Why this priority**: it protects the meaning of the marks (BR8, ER9) and the reliability of the mechanism; the happy path of stories 1 and 2 works without it.

**Independent Test**: one attempt with all answers wrong, one finalized attempt held back from grading, and one cancelled attempt show "result with total 0", "no result" and "no result"; after the held-back attempt is released it is graded at the next run.

**Acceptance Scenarios**:

1. **Given** a finalized attempt in which every answer is wrong, **When** it is graded, **Then** a result with the state "graded" and total 0 exists, with a mark of 0 for every question.
2. **Given** a finalized attempt that has not been graded yet, **When** its result is looked up, **Then** there is none; no total is stored or shown for it.
3. **Given** an attempt that was cancelled before grading ran, **When** grading runs, **Then** the attempt is not graded and has no result with marks.
4. **Given** several finalized attempts of which one cannot be graded at this moment because of a fault, **When** grading runs, **Then** the others are graded, the fault is logged with the attempt, and that attempt is graded at a later run when the fault is gone.
5. **Given** attempts that were finalized just before the server stopped, **When** the server starts again, **Then** they are graded within 30 seconds of the start.
6. **Given** a fault in grading, **When** a student submits an attempt, **Then** the submission succeeds and is confirmed as usual.
7. **Given** any automatic result, **When** it is inspected, **Then** it has exactly one mark for every question of the assessment, each mark is 0 or the full marks of the question, and the total equals the sum of the marks.
8. **Given** 30 attempts of an assessment with 20 questions that are finalized at the same time, **When** grading runs, **Then** all 30 are graded within 60 seconds.

---

### Edge Cases

- The attempt has answers for only some questions: the others receive 0; the result still has a mark for every question.
- A question version is retired after publication: grading still uses it; a retired version stays readable.
- The answer of a choice question refers to an option that is not the correct one: 0 marks. (An option of another question cannot be stored: feature 007.)
- The typed text is the accepted answer followed by a line break or a tab: with "ignore extra spaces" on it matches (line breaks and tabs count as spaces); with the rule off it does not.
- Two accepted answers differ only in case and "match case" is off: both match the same texts; no error.
- An attempt is cancelled (feature 010) while it is being graded: the automatic result may be written just before the cancellation; feature 010 decides how a cancelled attempt's result is treated. Selected scores ignore cancelled attempts.
- The answer key is found to be wrong after grading: the automatic result stays as version 1; the correction is a regrading decision that adds a version (feature 010).
- Many attempts wait for grading (after a long stop): they are graded in the order of their finalization, in batches, without blocking submissions.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST grade every attempt that is finalized as "submitted" or "submitted automatically", without any action by a user. (US-5.1, F5.1)
- **FR-002**: System MUST NOT grade an attempt that is in progress or cancelled. (BR8, ER9; rule R12)
- **FR-003**: For each question of the assessment the system MUST use the answer key and the matching rules of the question version that the assessment contains (the version frozen at publication), whatever happened to the question in the bank afterwards. (US-5.1 "marks match the answer key of the delivered version", BR8, ER7)
- **FR-004**: A single-choice or true/false answer MUST receive the full marks of the question when the selected option is the correct option of that version, and 0 otherwise. (BR8)
- **FR-005**: A fill-in-the-blank answer MUST receive the full marks of the question when, after the version's rules are applied to both texts, it equals one of the version's accepted answers, and 0 otherwise. (BR8)
- **FR-006**: The rule "ignore extra spaces", when on, MUST remove spaces at the beginning and the end and replace every run of spaces, tabs and line breaks by one space before comparing; when off, the texts are compared as typed. (BR8; see Assumptions)
- **FR-007**: The rule "match case", when off, MUST make the comparison ignore the difference between upper and lower case; when on, case matters. (BR8)
- **FR-008**: Two texts that show the same characters MUST match even when their accented letters are encoded differently. (Assumption; needed for Vietnamese text)
- **FR-009**: An unanswered question MUST receive 0 marks. (US-5.1 "unanswered is zero", BR8)
- **FR-010**: There MUST be no partial marks and no negative marks: each question receives either its full marks or 0. (BR8; no source defines another scheme)
- **FR-011**: The result MUST hold one mark for every question of the assessment, the version used as the marking basis of each, and a total that equals the sum of the marks, computed without rounding error. (ER9; rule R12)
- **FR-012**: The automatic result MUST be version 1 of the attempt's results, in the state "graded", marked as produced automatically by the system (no user as author), not reviewed and not published. (ER9, BR10)
- **FR-013**: System MUST create the automatic result exactly once per attempt, also when grading is triggered several times or at the same moment. (ER9 "a graded attempt has one current result version")
- **FR-014**: A result with total 0 MUST be distinguishable from "not graded" (no result exists) and from "cancelled" (the attempt is cancelled and has no marks). The system MUST never store or report 0 for an attempt that was not graded. (US-5.1 "zero differs from ungraded", BR8, ER9)
- **FR-015**: An automatic result and its question marks MUST never be changed or deleted. (BR11, ER9; rules R0, R12)
- **FR-016**: In normal operation an attempt MUST be graded within 30 seconds of its finalization. (US-5.1 "graded automatically on submission")
- **FR-017**: Grading MUST be independent of submission: a fault in grading MUST NOT make a submission fail or be undone. (BR7 "manual and automatic submission finalize an attempt exactly once")
- **FR-018**: An attempt whose grading failed, or that was finalized before a stop of the server, MUST be graded at a later run without manual action; a fault with one attempt MUST NOT prevent the grading of others. (FR-001)
- **FR-019**: The automatic result MUST NOT be visible to the student, and no notification about it is sent, until the responsible lecturer publishes it (feature 009). (BR10)
- **FR-020**: Grading MUST never write the content of answers or answer keys to the logs. (Architecture 6.3)

### Key Entities

- **Result**: one grading of an attempt: version number, state (graded, cancelled), total marks, basis (automatic, manual, regrade, review), who created it (nobody for the system), review and publication marks. This feature creates version 1 with the basis "automatic".
- **Result item mark**: the mark awarded for one question of the assessment in one result, with the question version used as the marking basis.
- **Attempt and responses** (feature 007): the finalized attempt and its saved answers.
- **Assessment item and question version** (features 006 and 005): the question, its marks, and the frozen version with its correct option or accepted answers and matching rules.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of finalized attempts have a result within 30 seconds of finalization in normal operation, and within 30 seconds of the start after a stop of the server.
- **SC-002**: For a prepared set of at least 40 answer cases covering the three question types and the four combinations of the two matching rules, the awarded marks equal the expected marks in every case.
- **SC-003**: When grading is triggered repeatedly and at the same moment for the same attempts, every attempt ends with exactly one automatic result, 100 times out of 100.
- **SC-004**: In 100% of automatic results the total equals the sum of the question marks and there is one mark per question of the assessment.
- **SC-005**: A lecturer needs 0 marking actions for attempts on assessments made of the three supported question types.
- **SC-006**: 30 attempts of an assessment with 20 questions are graded within 60 seconds after they are finalized together.

## Assumptions

- **"Graded on submission" means within seconds, not inside the submission itself.** Grading runs separately every 10 seconds and picks up finalized attempts without a result. Reason: the architecture places grading after attempts in the module order, a grading fault must never block a submission, and the same mechanism grades attempts left over from a failure. Sequence 5 draws grading as a direct step of the submission; it should be updated.
- **Full marks or zero.** No partial or negative marking; no source defines one.
- **"Ignore extra spaces"** = trim, and collapse runs of spaces, tabs and line breaks to one space (FR-006). With the rule off, leading and trailing spaces matter. The sources name the rule but do not define it.
- **"Match case" off** compares the texts after converting both to lower case in a way that does not depend on the language settings of the server.
- **Accented letters** are compared in one canonical encoding (FR-008), always, independent of the two rules. The sources do not mention it; without it the same Vietnamese word typed on two keyboards could fail to match.
- **This feature has no screen and no request of its own.** Lecturers see results in feature 009 (US-5.2, Sprint 3). In the Sprint 2 review, grading is shown through the result rows in the database (quickstart.md) unless the result list of feature 009 is pulled forward.
- **No audit entry per automatic result.** The result version itself records what was graded, when and on which basis, and can never be changed; the audit trail starts with publication and corrections (features 009 and 010).
- **A cancelled attempt gets no automatic result.** The result state "cancelled" of the schema is written by the cancellation exception of feature 010, not here.
- **Only the three supported question types exist** (feature 005), so every question of an assessment can be graded automatically.
- Finalized attempts and responses come from feature 007; assessment items and their frozen versions from features 006 and 005.

## Decisions of 13 Nov 2026

- Grading is separate from submission: a job grades finalized attempts, and a result exists within about 30 seconds (`Questions_Human.md` A3 confirmed).
- The other questions of this feature (C20 to C22) are not answered yet; the assumptions marked in this spec still stand.
