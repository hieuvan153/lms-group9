# Research: Result publishing and export

Only decisions that had a real alternative.

## 1. Library for the Excel export

- **Decision**: `exceljs`, already a dependency since feature 003.
- **Rationale**: feature 003 chose it for reading the roster and noted that it also writes workbooks, so the project keeps one spreadsheet library. It builds the workbook in memory and returns a buffer, which is enough for one sheet of a class.
- **Alternatives considered**: `xlsx` (SheetJS): rejected in feature 003 (distribution outside the npm registry, advisories on the registry version); writing CSV: US-5.5 says "the file opens in Excel", and CSV opens with wrong characters for Vietnamese names unless the user imports it by hand; a streaming writer: unnecessary for about 30 rows.

## 2. Where the two releases live

- **Decision**: `AssessmentReleaseController` and `AssessmentReleaseService` in module `assessments`, although US-5.4 belongs to plan task 3.6 (results).
- **Rationale**: the release columns are in the table `assessments`, and the architecture lets only the owner module write a table. `results` may not import `assessments` directly either (Architecture 3.3 lists `attempts`, `notifications`, `auth`, `policy`, `prisma`). Class Diagram 2 already gives the operation to the class `Assessment` (`releaseAnswers()`).
- **Alternatives considered**: an update of `assessments` from `ResultsService`: breaks "each table is written by one module"; adding the two operations to `AssessmentsService` of feature 006: that file is already large and belongs to another sprint's work; two new files keep the change surgical.
- **Confirmed** by the Tech Lead on 14 Nov 2026 (`Questions_Human.md` E12). As built in Sprint 2, module `assessments` already works this way: `AssessmentApprovalsController` and `AssessmentApprovalsService` are separate files that reuse `AssessmentsService` for the access check and `auditAssessment` for the audit row; the two release files follow them.

## 3. How the publication is written

- **Decision**: one `UPDATE … RETURNING` through `tx.$queryRaw` that sets `published_by` on the current, unpublished results of the submitted attempts of the assessment.
- **Rationale**: one statement is atomic against a second lecturer and against a correction arriving at the same moment; the trigger sets the time for all rows; `RETURNING` gives the recipients without a second read. The Database Design gives this statement as its sample for publication.
- **Alternatives considered**: a loop of `update` calls per result: 30 round trips and a window for races; `updateMany` of Prisma: it cannot express "current version" (the `NOT EXISTS`) and does not return the rows.

## 4. How the student's visibility is enforced

- **Decision**: the student's endpoints read only `v_published_results` and `v_published_assessment_scores`, restricted to the caller's own enrollments in the same query; the history of the published versions of one attempt is read from `results` with `published_at IS NOT NULL`, because the view keeps only the newest published version (plan.md D3) (plan review of 9 Dec 2026, second round); the mapper adds fields by level and leaves the others out of the JSON.
- **Rationale**: the views are the database's definition of "what a student may see" (BR10), so an unpublished version cannot leak by a forgotten condition; absent keys can be asserted by tests, null values could hide a leak in another field.
- **Alternatives considered**: reading `results` and filtering in TypeScript: re-implements the view; one endpoint for lecturer and student with a role switch: the two audiences need different fields and different checks, and a mistake in the switch would show keys to students.

## 5. Showing the key as a position

- **Decision**: correct answers of choice questions are returned as the `position` of the correct option of the marking version, and the student's choice as the `position` of the selected option.
- **Rationale**: after a regrade (feature 010) the marking version is another question version with its own option rows; option ids of the two versions differ, positions are what they share. The client highlights the option at that position in the delivered question.
- **Alternatives considered**: returning the option id of the marking version: it does not exist among the delivered options after a regrade; returning the corrected version's whole option list: the student would see a question text that was not the one delivered (BR19: the delivered content stays).
- **After the decisions of 14 Nov 2026**: positions also fit the two new facts. The attempt shows questions and options in a shuffled order (C18), but the review uses the stored order, so `position` means the same for every reader. A multiple-answer question (C3; the type exists since the schema change SCR-1 was merged in Sprint 2) is shown with arrays of positions for the ticked and the correct options.

## 6. Scope of the export

- **Decision**: one workbook per class, one row per enrollment, one column per published assessment, published selected scores.
- **Rationale**: US-5.5 says "class results" and "one row per student", which is the shape of a class grade sheet; the published score view already applies the score rule and the exceptions.
- **Alternatives considered**: one file per assessment with one row per attempt: not "one row per student" for a quiz with several attempts; current (unpublished) scores: the training office could receive marks the students have never seen.

## 7. Test data without the endpoints of features 007 and 008

- **Decision**: `createSubmittedAttempt` and `createResult` in `backend/test/helpers/factories.ts` insert attempts, responses, results and item marks directly, in the order the triggers require; the seed gets AS3 with two submitted attempts and their first results the same way.
- **Rationale**: the tests of this feature do not break when the endpoints of 007 and 008 change, and a test can build any state (a cancelled attempt with a result, two versions, an attempt in progress) in a few lines. Features 007 and 008 are built since Sprint 2 and brought factories of the same kind (`createAttempt`, `createResponse`, `finalizeAttemptRow`); `createSubmittedAttempt` composes them and `createResult` adds the result rows. The database rules (`attempts_guard`, `responses_guard`, `results_guard`, `results_marks_consistent`) still check every inserted row.
- **Alternatives considered**: driving the tests through start, save and submit of feature 007: slower, and it couples every result test to the exam screens' API.

## 8. Results of cancelled attempts

- **Decision** (Tech Lead, 14 Nov 2026, `Questions_Human.md` E1): nothing writes `results.status = 'cancelled'`. Module `results` derives it when reading: a result whose attempt has `attempts.status = 'cancelled'` does not count.
- **Rationale**: `results` already reads `attempts` (an allowed dependency), and the publication statement and both score views already take only submitted attempts, so the rule needs one condition in the mappers and no new writer. A result row is immutable (`results_immutable`), so "setting it to cancelled" would mean inserting another version for every cancellation.
- **Alternatives considered**: a job in `results` that inserts a `cancelled` version for each cancelled attempt: a second source of the same fact, late by the job's interval, and one more version in every history; letting `attempts` call `results` when it cancels: breaks the one-way dependency `results` → `attempts` (Architecture 3.3).

## 9. Which attempt counts

- **Decision** (14 Nov 2026, `Questions_Human.md` C7): for a practice assessment the highest score counts. This feature takes the attempt that counts from `v_assessment_scores` (lecturer) and `v_published_assessment_scores` (student, export) and has no selection code of its own.
- **Rationale**: the views exist for this purpose, apply `assessments.score_policy`, the `score_policy` of an `extra_attempt` exception, leave out replaced and cancelled attempts, and are the same for the three places that must agree (list, student's view, export).
- **Alternatives considered**: `max(total_marks)` in TypeScript over the attempts of a student: would ignore the exception's rule and the replaced attempt, and would have to be written three times.

## 10. Results of a cancelled assessment

- **Decision** (Product Owner, 5 Dec 2026, `Questions_Human.md` G4, option B; changed from the draft): nothing more of a cancelled assessment is published. `ResultsService.publish` refuses an assessment whose status is not `published` with `assessment_not_published`, the code the releases already answer; the releases and the export already took published assessments only. The lecturers of the class keep reading the lines, attempts and versions of a cancelled assessment.
- **Rationale**: the Product Owner's note: one rule for the publication, the export, the regrading and the releases, no question of a cancelled assessment shown beside its replacement, and the cost is one check of the state. A refusal withdraws nothing: a result published before the cancellation stays visible to its student, because a publication is never withdrawn (SRS version 3, section 2) and BR2 keeps published results readable; the Product Owner confirmed this on the same day.
- **Alternatives considered**: option A of the draft (results of a cancelled assessment can still be published, nothing else): the student would be told the mark of a sitting that was made, but the assessment would be treated differently by the publication than by every other action; option C (a cancelled assessment acts like a published one everywhere): the release of answers would show the questions that the replacement may reuse.
