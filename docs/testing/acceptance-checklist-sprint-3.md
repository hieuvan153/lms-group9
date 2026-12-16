# Acceptance Test Checklist, Sprint 3

Task 3.10, 10 Dec 2026. Dovydas Gelmanas (Tester) and Hoàng Bảo Long (Business Analyst). Part of the [Sprint 3 test plan](test-plan-sprint-3.md), section 4.

One line per requirement of [SRS version 3](../requirements/srs-v3.md), accepted on 5 Dec 2026: the 197 bullets of section 4 (functional requirements, by story) and the statements of section 7 (non-functional requirements). The requirement is quoted from the SRS.

Columns:

- **Criterion**: the acceptance criterion of the feature specification that states the requirement. Its scenario is in [specs/traceability.md](../../specs/traceability.md), section 2.
- **Rules**: the business rules the criterion cites ([business-rules.md](../requirements/business-rules.md)).
- **Automated tests**: the test files of the criterion, from the table at the end of the `tasks.md` of its feature (as `specs/traceability.md` lists them on the day this checklist was made). "quickstart" means a step of the feature's `quickstart.md`; "manual" means no automated test.
- **Journey**: the step of the regression journeys J1 to J5 of the test plan, section 3, that also shows the requirement in the browser.
- **Result**: Pass, Fail (with the Trello bug), Blocked (feature not merged), or Not run (cut) with the decision that cut the part.

Where a bullet of the SRS has no criterion of its own, or two criteria state one bullet, the line says so. The pairing was checked on 10 Dec 2026: 196 criteria of the Sprint 3 scope (005 stories 4 and 5, 006 story 5, 009, 010, 011, 012) against 197 bullets; every criterion is on at least one line.

## 1. Functional requirements (SRS section 4)

### 4.1 Assessment preparation (BP3)

**US-3.8 Replace a published assessment.** SRS rules: BR4, BR16, BR17, BR20, BR21.

| # | Requirement (SRS v3) | Criterion | Rules | Automated tests | Journey | Result |
|---|---|---|---|---|---|---|
| 1 | The responsible lecturer starts a replacement of a published assessment. A new draft then exists in the same class, linked to the original, with the original's settings and questions. The original and its attempts are unchanged. | AC-006-US5-01 | BR4 | `assessment-replacement.api-spec.ts`, `assessment-replace-cancel.spec.ts`, `AssessmentEditorPage.test.tsx` | – | |
| 2 | A question of the original that was archived since is still copied into the replacement. | AC-006-US5-01 (no criterion of its own: decision F7 of 22 Nov 2026, tested under AC-006-US5-01) | BR4 | `assessment-replacement.api-spec.ts` "archived since" | – | |
| 3 | The creation of a replacement is recorded in the audit trail with actor and time. | AC-012-US2-01 (the audit list of US-7.5, action `assessment.replace`) | BR15 | `audit-coverage.api-spec.ts` | J5.1 | |
| 4 | When the responsible lecturer publishes the replacement, the original is cancelled in the same step, so that students never see two live versions. Attempts in progress on the original are cancelled; submitted attempts and results stay with the original; the students are notified. | AC-006-US5-02 | BR4, BR20 | `assessment-replacement.api-spec.ts` | – | |
| 5 | An assessment has at most one replacement. A second replacement is refused, and the existing replacement is opened instead. | AC-006-US5-03 | – | `assessment-replacement.api-spec.ts`, `AssessmentEditorPage.test.tsx` | – | |
| 6 | Only a published assessment is replaced. For a draft, an exam that is pending approval or approved, or a cancelled assessment the request is refused; a draft is simply edited. | AC-006-US5-04 | – | `assessment-replacement.api-spec.ts` | – | |
| 7 | A supporting lecturer cannot start a replacement. | AC-006-US5-05 | BR16 | `assessment-replacement.api-spec.ts`, `AssessmentEditorPage.test.tsx` | – | |
| 8 | A question whose version was retired after the original was published is not copied, and the lecturer is told which questions were left out. | AC-006-US5-06 | BR17 | `assessment-replacement.api-spec.ts`, `AssessmentEditorPage.test.tsx` | – | |
| 9 | A replacement of a midterm or final exam needs its own approval by the lead lecturer before it is published. | AC-006-US5-07 | BR21 | `assessment-replacement.api-spec.ts` | – | |
| 10 | No replacement is created in a closed class (decided 5 Dec 2026, G21). | AC-006-US1-10 (G21: refused as every new assessment in a closed class) | BR16 | `assessment-replacement.api-spec.ts` "closed since", `assessment-drafts.api-spec.ts` | – | |

**Retire a question version (UC-44, no story).** SRS rules: BR15, BR17.

| # | Requirement (SRS v3) | Criterion | Rules | Automated tests | Journey | Result |
|---|---|---|---|---|---|---|
| 11 | A lecturer with the manage permission retires an approved version. Its state is then retired, it is no longer offered when questions are selected for an assessment, and an assessment that already contains it is unchanged. | AC-005-US4-01 | BR17 | `question-review.api-spec.ts`, `question-review.spec.ts` | – | |
| 12 | A draft version cannot be retired. | AC-005-US4-02 | – | `question-review.api-spec.ts` | – | |
| 13 | A retired version is never approved again and never changed. | AC-005-US4-03 | – | `question-review.api-spec.ts` | – | |
| 14 | A lecturer with only the author or use permission cannot retire a version. | AC-005-US4-04 | BR17 | `question-review.api-spec.ts`, `QuestionPage.test.tsx` | – | |
| 15 | The retirement of a version is recorded in the audit log with the actor and the time, without question content (BR15). | AC-005-US4-05 | BR15 | `question-review.api-spec.ts`, `audit-coverage.api-spec.ts`, quickstart | – | |

**Archive a question (UC-45, no story).** SRS rules: BR4, BR15, BR17.

| # | Requirement (SRS v3) | Criterion | Rules | Automated tests | Journey | Result |
|---|---|---|---|---|---|---|
| 16 | A lecturer with the author or manage permission archives a question after a confirmation. The question is marked archived with the time, is no longer shown in the question list of the bank and is no longer offered when questions are selected for an assessment. Its versions keep their content and state. | AC-005-US5-01 | BR15 | `question-archive.api-spec.ts`, `question-archive.spec.ts` | – | |
| 17 | An assessment that already contains a version of the archived question is unchanged when it is opened, taken or marked. | AC-005-US5-02 | BR4 | `question-archive.api-spec.ts` | – | |
| 18 | A new version of an archived question, and the approval of one of its drafts, are refused with the message that the question is archived. | AC-005-US5-03 | – | `question-archive.api-spec.ts` | – | |
| 19 | With the filter "Archived" on, an archived question is listed with the label "Archived" and can be opened and read under the usual rule (use permission: approved versions only). | AC-005-US5-04 | – | `question-archive.api-spec.ts`, `QuestionBankPage.test.tsx`, `question-archive.spec.ts` | – | |
| 20 | A lecturer with only the use permission cannot archive a question. | AC-005-US5-05 | BR17 | `question-archive.api-spec.ts`, `QuestionPage.test.tsx` | – | |
| 21 | Archiving an archived question again is refused and changes nothing. | AC-005-US5-06 | – | `question-archive.api-spec.ts` | – | |
| 22 | No screen and no request deletes a question or a version. | AC-005-US5-07 | BR15 | `question-archive.api-spec.ts` | – | |

### 4.2 Assessment participation (BP4)

**US-4.5 Record a time extension, an extra attempt or a cancellation.** SRS rules: BR5, BR6, BR8, BR10, BR15, BR16, BR18, BR20.

| # | Requirement (SRS v3) | Criterion | Rules | Automated tests | Journey | Result |
|---|---|---|---|---|---|---|
| 23 | A time extension for a student with an attempt in progress moves the deadline of that attempt by the given minutes; saving and automatic submission follow the new deadline; the student is notified. | AC-010-US4-01, AC-010-US4-20 | BR5, BR18 | `exceptions-extension.api-spec.ts`, `AttemptPage.test.tsx`, quickstart | J2.7, J2.8 (AC-010-US4-01) | |
| 24 | A time extension for a student without an attempt in progress is kept and added to the deadline of the student's next attempt of that assessment. | AC-010-US4-02 | BR18 | `exceptions-extension.api-spec.ts` | – | |
| 25 | A time extension never lets an attempt start outside the availability window of the assessment. | AC-010-US4-03 | BR18 | `exceptions-extension.api-spec.ts` | – | |
| 26 | An extra attempt, with a reason and a score rule, lets a student who has used all attempts start one more while the assessment is open. For a midterm or final exam it is the only way to a further attempt. | AC-010-US4-04 | BR6, BR18 | `exceptions-extra-attempt.api-spec.ts` | – | |
| 27 | An extra attempt with its own time window lets the student start inside that window although the assessment is closed; the deadline is the earlier of start plus duration and the end of the window; other students cannot start. | AC-010-US4-05 | BR18 | `exceptions-extra-attempt.api-spec.ts`, `my-assessments.api-spec.ts`, `exceptions.spec.ts` | – | |
| 28 | An extra attempt for a closed assessment without a time window is refused with the reason that a make-up sitting needs its own window. | AC-010-US4-06 | BR18 | `exceptions-extra-attempt.api-spec.ts`, `exceptions.service.spec.ts` | – | |
| 29 | An extra attempt may name an earlier submitted attempt that it replaces; the replaced attempt no longer counts toward the score, and the score rule of the exception applies to the student in this assessment. | AC-010-US4-07 | BR6, BR18 | `exceptions-extra-attempt.api-spec.ts` | – | |
| 30 | An extra attempt for an assessed assessment whose correct answers were released is refused. | AC-010-US4-08 | BR10 | `exceptions-extra-attempt.api-spec.ts` | – | |
| 31 | A cancellation of an attempt that is in progress or submitted makes the attempt cancelled; its marks no longer count, it is shown as "Cancelled", and the student is notified. Its result versions stay stored as they were. | AC-010-US4-09 | BR8, BR18, BR20 | `exceptions-cancellation.api-spec.ts`, `exceptions.spec.ts` | – | |
| 32 | A cancelled attempt counts as used: a student whose only attempt was cancelled cannot start a new one without an extra attempt. | AC-010-US4-10 | BR6 | `exceptions-cancellation.api-spec.ts` | – | |
| 33 | An attempt that is already cancelled cannot be cancelled again. | AC-010-US4-11 | – | `exceptions-cancellation.api-spec.ts` | – | |
| 34 | An exception without a reason, a time extension without minutes or with zero minutes, and an extra attempt without a score rule are refused. | AC-010-US4-12 | BR18 | `record-exception.dto.spec.ts` | – | |
| 35 | Only the responsible lecturer records an exception. A supporting lecturer, a lecturer of another class and an Admin are not allowed. | AC-010-US4-13 | BR16, BR18 | `exceptions-roles.api-spec.ts` | – | |
| 36 | The lecturers of the class see the exceptions of an assessment with type, student, reason, effect, lecturer and time. | AC-010-US4-14 | BR18 | `exceptions-roles.api-spec.ts`, `exceptions.spec.ts` | J2.7 | |
| 37 | A recorded exception cannot be changed or deleted; a different decision is a new exception. | AC-010-US4-15 | – | `exceptions-roles.api-spec.ts` | – | |
| 38 | Each exception is recorded in the audit log with the lecturer, the time, the student's enrollment, the type, the effect and the reason. | AC-010-US4-16 | BR15 | `audit-coverage.api-spec.ts` | – | |
| 39 | An exception for a student code that is not enrolled in the class of the assessment is refused with the reason. | AC-010-US4-17 | – | `exceptions-extension.api-spec.ts` | – | |
| 40 | In a closed class a time extension and an extra attempt are refused because a closed class is read-only; the cancellation of an attempt is still recorded. | AC-010-US4-18, AC-010-US4-19 | BR16, BR18, BR20 | `exceptions-extension.api-spec.ts`, `exceptions-extra-attempt.api-spec.ts`, `exceptions.service.spec.ts`, `RecordExceptionDialog.test.tsx`, quickstart, `exceptions-cancellation.api-spec.ts` | – | |

### 4.3 Grading and results (BP5)

**US-5.2 Review the responses and results of a class.** SRS rules: BR4, BR6, BR8, BR11, BR12, BR16.

| # | Requirement (SRS v3) | Criterion | Rules | Automated tests | Journey | Result |
|---|---|---|---|---|---|---|
| 41 | A lecturer of the class sees, for each published assessment of the class, the number of submitted attempts, the numbers of published and of unpublished results, and whether responses and answers have been released. | AC-009-US1-01 | – | `class-results.api-spec.ts`, `results-review-publish.spec.ts` | J3.1 | |
| 42 | For one assessment the lecturer sees one line per attempt with the student (code and name), the attempt number, the state of the attempt, the marks of its current result out of the maximum, and whether that result is published. | AC-009-US1-02 | – | `class-results.api-spec.ts`, `results-review-publish.spec.ts` | J2.12 | |
| 43 | When a student has several attempts, all are listed and the attempt whose score counts is marked; for a practice assessment that is the attempt with the highest score. | AC-009-US1-03 | BR6 | `class-results.api-spec.ts`, `result-queries.spec.ts`, `ClassResultsPage.test.tsx` | – | |
| 44 | A score of zero is shown as "0", a finalized attempt without a result as "Not graded" and a cancelled attempt as "Cancelled" without marks, also when it was graded before it was cancelled. The three are never shown alike. | AC-009-US1-04 | BR8 | `class-results.api-spec.ts`, `result-views.spec.ts`, `ClassResultsPage.test.tsx` | – | |
| 45 | The lecturer sees the figures of the class for an assessment: the number of students with a score, the average, the highest and the lowest score, each out of the maximum, counting for each student the score that the score rule selects. | AC-009-US1-05 | – | `class-results.api-spec.ts`, `result-queries.spec.ts`, quickstart | J3.1 | |
| 46 | For one attempt the lecturer sees each question, in the order the lecturer gave the questions in the assessment, with its text, the answer of the student, the correct answer, the mark awarded and the maximum. An unanswered question shows "No answer" and 0. | AC-009-US1-06 | BR4 | `attempt-result.api-spec.ts`, `ResultItemList.test.tsx`, `results-review-publish.spec.ts` | J2.12, J3.2 | |
| 47 | For a corrected result the lecturer sees all versions with number, total, cause, reason, author and time, and the current one is marked. | AC-009-US1-07 | BR11 | `attempt-result.api-spec.ts` | J4.6 | |
| 48 | A lecturer who does not teach the class, a student and an Admin get "Not allowed" and see nothing of the results of the class. | AC-009-US1-08 | BR12 | `results-roles.api-spec.ts` | – | |
| 49 | The results of a closed class can still be read by its lecturers. | AC-009-US1-09 | BR16 | `class-results.api-spec.ts` | – | |
| 50 | For a question of the type multiple answers the lecturer sees every option the student ticked and every correct option; the mark is the full mark or 0. | AC-009-US1-10 | BR8 | `attempt-result.api-spec.ts`, `ResultItemList.test.tsx` | – | |

**US-5.3 Publish results.** SRS rules: BR10, BR15, BR16, BR20.

| # | Requirement (SRS v3) | Criterion | Rules | Automated tests | Journey | Result |
|---|---|---|---|---|---|---|
| 51 | The responsible lecturer publishes, after a confirmation, every current result of a finalized attempt of one assessment; each is recorded with the publisher and the server time, and the list shows them as published. | AC-009-US2-01 | BR10, BR16 | `publish-results.api-spec.ts`, `results.service.spec.ts`, `results-review-publish.spec.ts` | J3.4 | |
| 52 | Each student with a newly published result gets one notification "Results published" for the assessment; a student whose result was already published gets none. | AC-009-US2-02 | BR20 | `publish-results.api-spec.ts` | J3.5 | |
| 53 | The audit trail records who published the results of which assessment, when, and how many. | AC-009-US2-03 | BR15 | `publish-results.api-spec.ts`, `audit-coverage.api-spec.ts` | – | |
| 54 | A supporting lecturer, an Admin and a lecturer of another class are refused with "Not allowed", and nothing is published. | AC-009-US2-04 | BR16 | `results-roles.api-spec.ts`, `ClassResultsPage.test.tsx`, `results-review-publish.spec.ts` | J3.2 | |
| 55 | A later publication publishes only the results that were not yet published and notifies only their students. | AC-009-US2-05 | BR10 | `publish-results.api-spec.ts` | – | |
| 56 | When every current result is already published, a publication changes nothing, notifies nobody, and the page says that there was nothing to publish. | AC-009-US2-06 | – | `publish-results.api-spec.ts`, `ClassResultsPage.test.tsx` | J3.6 | |
| 57 | A publication cannot be withdrawn and its time cannot be changed: the application offers no such function and the data refuses it. | AC-009-US2-07 | – | `publish-results.api-spec.ts` | – | |
| 58 | Before the publication a student sees nothing of the result in any way, including by its address, and cannot tell whether a result exists. | AC-009-US2-08 | BR10 | `result-visibility.api-spec.ts`, `results-review-publish.spec.ts` | J2.13, J3.3 | |
| 59 | In a closed class the publication is refused: a closed class is read-only for publishing. | AC-009-US2-09 | BR16 | `publish-results.api-spec.ts`, `ClassResultsPage.test.tsx` | – | |
| 60 | The results of an assessment that was cancelled, by hand or because its replacement was published, cannot be published; nothing is published and nobody is notified. The lecturers of the class still read them. | AC-009-US2-10 | BR10 | `publish-results.api-spec.ts`, `results.service.spec.ts`, `ClassResultsPage.test.tsx`, quickstart | – | |

**US-5.4 Release responses and answers separately from marks.** SRS rules: BR10, BR15, BR16.

| # | Requirement (SRS v3) | Criterion | Rules | Automated tests | Journey | Result |
|---|---|---|---|---|---|---|
| 61 | After the responsible lecturer has released the responses, each student sees in their own published result the text of every question, its options and the answer they gave, in the order the lecturer gave the questions in the assessment; correct answers and marks per question stay hidden. | AC-009-US5-01 | BR10 | `assessment-release.api-spec.ts`, `result-visibility.api-spec.ts`, `ResultItemList.test.tsx`, `results-release.spec.ts` | J3.10 | |
| 62 | After the responsible lecturer has released the correct answers, each student also sees, per question, the correct answer, the mark awarded and the explanation of the question when it has one. | AC-009-US5-02 | BR10 | `assessment-release.api-spec.ts`, `result-visibility.api-spec.ts`, `ResultItemList.test.tsx`, `results-release.spec.ts` | J3.11 | |
| 63 | The answers of an assessed assessment cannot be released before its closing time; the system refuses with the reason. | AC-009-US5-03 | BR10 | `assessment-release.api-spec.ts` | – | |
| 64 | The answers of an assessed assessment cannot be released while an attempt is in progress or a make-up sitting has not ended; the system refuses with the reason. | AC-009-US5-04 | BR10 | `assessment-release.api-spec.ts` | – | |
| 65 | The answers of a practice assessment can be released while it is still open. | AC-009-US5-05 | BR10 | `assessment-release.api-spec.ts` | – | |
| 66 | A supporting lecturer, an Admin and a lecturer of another class are refused with "Not allowed" when they try to release responses or answers. | AC-009-US5-06 | BR16 | `assessment-release.api-spec.ts`, `ClassResultsPage.test.tsx` | – | |
| 67 | A release that is repeated changes nothing; the first release time and person stay. There is no function to take a release back. | AC-009-US5-07 | – | `assessment-release.api-spec.ts` | J3.11 | |
| 68 | The audit trail records who released what for which assessment and when. | AC-009-US5-08 | BR15 | `assessment-release.api-spec.ts`, `audit-coverage.api-spec.ts` | – | |
| 69 | A release never shows more than the published result it belongs to: a student whose result is not published sees nothing, also when the answers are released. | AC-009-US5-09 | BR10 | `result-visibility.api-spec.ts` | – | |
| 70 | For a question of the type multiple answers the student sees every option they ticked once the responses are released, and every correct option and the mark once the answers are released. | AC-009-US5-10 | BR10 | `result-visibility.api-spec.ts`, `ResultItemList.test.tsx` | – | |

**US-5.5 Export class results to Excel.** SRS rules: BR6, BR8, BR16.

| # | Requirement (SRS v3) | Criterion | Rules | Automated tests | Journey | Result |
|---|---|---|---|---|---|---|
| 71 | The responsible lecturer downloads an .xlsx file that opens in Excel, with a header row and exactly one row per student enrolled in the class: student code, full name, e-mail, enrollment status, and one column per published assessment with the published score of the student. | AC-009-US4-01 | BR16 | `results-export.api-spec.ts`, `results-export.spec.ts`, quickstart | J3.12 | |
| 72 | The cell of a student without a published score for an assessment (no attempt, not published, or cancelled) is empty, not 0. | AC-009-US4-02 | BR8 | `results-export.api-spec.ts`, `results-export.service.spec.ts` | J3.12 | |
| 73 | For a student with several attempts the cell holds the score that counts among the published results: the highest for a practice assessment. A cancelled attempt is never the one that counts. | AC-009-US4-03 | BR6 | `results-export.api-spec.ts` | – | |
| 74 | A supporting lecturer, an Admin, a student and a lecturer of another class are refused with "Not allowed". | AC-009-US4-04 | BR16 | `results-export.api-spec.ts`, `ClassResultsTab.test.tsx`, `results-export.spec.ts` | J3.13 | |
| 75 | For a class without students the file has the header row and no data row; for a class without published assessment it has no assessment column. | AC-009-US4-05 | – | `results-export.api-spec.ts` | – | |

**US-5.6 See my own published results.** SRS rules: BR1, BR2, BR6, BR8, BR10, BR11, BR12, BR16.

| # | Requirement (SRS v3) | Criterion | Rules | Automated tests | Journey | Result |
|---|---|---|---|---|---|---|
| 76 | A student sees each own published result with the class, the assessment, the attempt number, the marks out of the maximum and the date of publication. | AC-009-US3-01 | BR10 | `my-results.api-spec.ts`, `my-results.spec.ts` | J3.7 | |
| 77 | An attempt whose result is not published is not listed, and its result cannot be opened. | AC-009-US3-02 | BR10 | `my-results.api-spec.ts`, `result-visibility.api-spec.ts` | J2.13 | |
| 78 | A student who requests the result of another student gets "Not allowed", exactly as for an address that does not exist. | AC-009-US3-03 | BR12 | `result-visibility.api-spec.ts`, `my-results.spec.ts` | J3.8 | |
| 79 | With several published attempts of a practice assessment, every attempt is listed and the one with the highest published score is marked as the one that counts; the selection uses published results only. | AC-009-US3-04 | BR6 | `my-results.api-spec.ts`, `MyResultsPage.test.tsx` | – | |
| 80 | When a correction is published, the student sees the new marks, that the result was corrected, and the earlier published totals with the reason of each change. A correction that is not published is not visible in any form. | AC-009-US3-05 | BR11 | `result-visibility.api-spec.ts` | J4.7 | |
| 81 | When only the marks are published, the student sees the total, the maximum and the question numbers with their maximum marks, but no question text, no answer and no mark per question. | AC-009-US3-06 | BR10 | `result-visibility.api-spec.ts`, `result-views.spec.ts`, `MyResultPage.test.tsx`, `my-results.spec.ts` | J3.7 | |
| 82 | The published results of a class stay visible to the student after the enrollment was suspended or withdrawn and after the class was closed. | AC-009-US3-07 | BR2, BR16 | `my-results.api-spec.ts` | – | |
| 83 | An attempt that was cancelled after its result was published is shown as "Cancelled" without marks, without its earlier totals and without its questions, and does not count; another published attempt of the same assessment counts instead. | AC-009-US3-08 | BR8 | `my-results.api-spec.ts`, `result-views.spec.ts`, `MyResultsPage.test.tsx`, `MyResultPage.test.tsx` | – | |
| 84 | A lecturer or an Admin without the Student role gets "Not allowed" on "My results". | AC-009-US3-09 | BR1 | `my-results.api-spec.ts` | – | |
| 85 | A result that was published before its assessment was cancelled stays visible; a publication is never withdrawn. | AC-009-US3-10 | BR10 | `my-results.api-spec.ts`, quickstart | – | |

**US-5.7 Request a review of a result.** SRS rules: BR2, BR10, BR11, BR12, BR13.

| # | Requirement (SRS v3) | Criterion | Rules | Automated tests | Journey | Result |
|---|---|---|---|---|---|---|
| 86 | A student can request a review of the whole result of an own attempt that has a published result, with a reason, within the review period. The request is stored as open with the time and is shown under the result. | AC-010-US1-01 | BR13 | `review-requests.api-spec.ts`, `review-request.spec.ts` | J4.4 | |
| 87 | A student can request a review of one question of that attempt instead of the whole result. | AC-010-US1-02 | BR13 | `review-requests.api-spec.ts`, `review-request.spec.ts` | J4.2 | |
| 88 | At most one request is open per target. A second request for the same question, or for the whole result, is refused with the reason "already open"; a request for another target is accepted. | AC-010-US1-03 | BR13 | `review-requests.api-spec.ts`, `review-request.spec.ts` | J4.3 | |
| 89 | A request sent 7 × 24 hours or more after the first publication of a result of the attempt is refused with the reason that the review period has ended, also when a corrected version was published later. | AC-010-US1-04 | BR13 | `review-requests.api-spec.ts`, `review-window.spec.ts` | – | |
| 90 | A request without a reason is refused and nothing is stored. | AC-010-US1-05 | – | `review-requests.api-spec.ts` | – | |
| 91 | A request for another student's attempt or for an attempt whose result is not published is not allowed and reveals nothing about the attempt. A request for a cancelled attempt is refused, whatever cancelled it. | AC-010-US1-06 | BR10, BR12, BR13 | `review-requests.api-spec.ts` | – | |
| 92 | A student whose enrollment was suspended or withdrawn after the publication can still request a review within the period. | AC-010-US1-07 | BR2 | `review-requests.api-spec.ts` | – | |
| 93 | The student sees the decision, the lecturer's note and the time of each decided request. A new request for the same target is accepted while the period lasts; a decision does not extend the period. | AC-010-US1-08 | BR13 | `review-requests.api-spec.ts`, `review-decisions.api-spec.ts`, quickstart | J4.7 | |
| 94 | The result page shows until when a review can be requested, or that the period has ended. The date is the same before and after a correction. | AC-010-US1-09 | BR13 | `review-requests.api-spec.ts`, `ReviewPanel.test.tsx`, quickstart | J4.1 | |
| 95 | After a correction published inside the period the student sees the corrected total and that it was corrected; the end of the period is unchanged, and a request before that moment is accepted. | AC-010-US1-10 | BR11, BR13 | `review-requests.api-spec.ts`, `review-decisions.api-spec.ts`, quickstart | J4.7 | |
| 96 | After a correction published after the period the student sees the corrected total and that it was corrected; the page shows that the period has ended and offers no request; a request sent anyway is refused. | AC-010-US1-11 | BR13 | `review-requests.api-spec.ts`, `ReviewPanel.test.tsx`, quickstart | – | |
| 97 | A request for an attempt of an assessment that was cancelled after its results were published is refused with the reason, also within the review period; the page offers no "Request a review". | AC-010-US1-12 | BR10, BR13 | `review-requests.api-spec.ts`, `ReviewPanel.test.tsx`, quickstart | – | |

**US-5.8 Decide a review request and correct the score.** SRS rules: BR8, BR11, BR12, BR13, BR15, BR16, BR20.

| # | Requirement (SRS v3) | Criterion | Rules | Automated tests | Journey | Result |
|---|---|---|---|---|---|---|
| 98 | The lecturers of a class see its review requests with student, assessment, target, reason and time, open and decided. | AC-010-US2-01 | – | `review-decisions.api-spec.ts` | J4.5 | |
| 99 | When the responsible lecturer accepts a request with new marks and a note, a new version of the result is created with the corrected marks and total, the note as the reason, the lecturer and the time; the earlier version is kept; the request is closed as accepted; the new version is published at once when the earlier one was published; the student is notified. | AC-010-US2-02 | BR11, BR13, BR16 | `review-decisions.api-spec.ts`, `regrade-later-attempts.api-spec.ts`, `result-correction.service.spec.ts`, `review-request.spec.ts` | J4.6 | |
| 100 | When the responsible lecturer rejects a request with a note, the request is closed as rejected, the result is unchanged and the student is notified. | AC-010-US2-03 | BR13, BR20 | `review-decisions.api-spec.ts`, `review-request.spec.ts` | J4.8 | |
| 101 | A decision without a note, and an acceptance that changes no mark, are refused with the reason. | AC-010-US2-04 | BR11 | `review-decisions.api-spec.ts`, `decide-review.dto.spec.ts` | – | |
| 102 | A new mark above the maximum of its question or below zero is refused. | AC-010-US2-05 | – | `review-decisions.api-spec.ts` | – | |
| 103 | Only the responsible lecturer decides. A supporting lecturer, a lecturer of another class and an Admin are not allowed. | AC-010-US2-06 | BR13, BR16 | `review-regrade-roles.api-spec.ts` | J4.5 | |
| 104 | A decided request cannot be decided again or changed. | AC-010-US2-07 | – | `review-decisions.api-spec.ts` | – | |
| 105 | The decision and the correction are each recorded in the audit log with the lecturer, the time, the result, its version numbers and the reason, without marks. | AC-010-US2-08 | BR12, BR15 | `review-decisions.api-spec.ts`, `audit-coverage.api-spec.ts` | – | |
| 106 | A lecturer of the class sees all versions of a corrected result with their totals and the reason; the student sees the new total and that it was corrected. | AC-010-US2-09 | BR11 | `result-correction.service.spec.ts` | J4.6 | |
| 107 | A request whose attempt was cancelled afterwards cannot be accepted, because the result of a cancelled attempt is not corrected; it can be rejected. | AC-010-US2-10 | BR8 | `review-decisions.api-spec.ts` | – | |
| 108 | A request sent within the review period can be decided after the period has ended. | AC-010-US2-11 | BR13 | `review-decisions.api-spec.ts` | – | |
| 109 | A request sent before its assessment was cancelled is still decided as usual, as in a closed class. | AC-010-US2-12 | BR11, BR13 | `review-decisions.api-spec.ts`, quickstart | – | |

**US-5.9 Regrade after an answer-key correction.** SRS rules: BR8, BR10, BR11, BR15, BR16, BR19, BR20.

| # | Requirement (SRS v3) | Criterion | Rules | Automated tests | Journey | Result |
|---|---|---|---|---|---|---|
| 110 | The responsible lecturer records a regrading decision for one question of a published assessment by choosing an approved, corrected version of that question and giving a reason. The decision links the question of the assessment, the version in use so far and the corrected version, with the lecturer and the time. | AC-010-US3-01 | BR19 | `regrades.api-spec.ts`, `result-locks.api-spec.ts` | J4.9 | |
| 111 | Every graded attempt of the assessment gets a new result version in which that question is marked with the key of the corrected version and all other marks are copied; the total is recomputed; earlier versions are kept. This also holds for an attempt whose total does not change. | AC-010-US3-02 | BR11, BR19 | `regrades.api-spec.ts`, `regrade.service.spec.ts`, `regrade-later-attempts.api-spec.ts` | J4.9 | |
| 112 | Where the earlier result was published, the new version is published at once, and each student whose total changed is notified. Where it was not published, the new version stays unpublished until the results are published. | AC-010-US3-03 | BR10, BR19, BR20 | `regrades.api-spec.ts`, `result-locks.api-spec.ts` | J4.9 | |
| 113 | An attempt that is in progress or is started later is marked with the corrected key when it is graded. | AC-010-US3-04 | BR19 | `regrade-later-attempts.api-spec.ts` | – | |
| 114 | A cancelled attempt is not regraded and gets no new version. | AC-010-US3-05 | BR8 | `regrades.api-spec.ts` | – | |
| 115 | After a regrading the question is still shown with the text and options that were delivered; the correct answer shown is the corrected one. | AC-010-US3-06 | BR19 | `regrades.api-spec.ts` | J4.10 | |
| 116 | A version that is not approved, belongs to another question, has another type or another number of options, or is the version in use is refused with the reason. | AC-010-US3-07 | BR19 | `regrades.api-spec.ts`, quickstart | J4.11 | |
| 117 | A second regrading of the same question starts from the corrected version of the first, and every graded attempt gets a further version. | AC-010-US3-08 | BR19 | `regrades.api-spec.ts`, `marking-basis.spec.ts` | – | |
| 118 | Only the responsible lecturer regrades. A supporting lecturer, a lecturer of another class and an Admin are not allowed. | AC-010-US3-09 | BR11, BR16 | `review-regrade-roles.api-spec.ts` | – | |
| 119 | The regrading is recorded in the audit log once, with the lecturer, the time, the question of the assessment, the two versions, the number of results created and the reason, without marks. | AC-010-US3-10 | BR15 | `regrades.api-spec.ts`, `audit-coverage.api-spec.ts` | – | |
| 120 | A regrading decision cannot be changed or deleted. | AC-010-US3-11 | – | `regrades.api-spec.ts` | – | |
| 121 | A multiple-answer question is regraded all or nothing: the full marks when the options the student ticked are exactly the correct options of the corrected version, otherwise 0. | AC-010-US3-12 | BR8, BR19 | `marking-basis.spec.ts`, `regrades.api-spec.ts` | – | |

### 4.4 Progress and notifications (BP6)

**US-6.1 Own progress and deadlines.** SRS rules: BR1, BR10, BR12.

| # | Requirement (SRS v3) | Criterion | Rules | Automated tests | Journey | Result |
|---|---|---|---|---|---|---|
| 122 | A student sees each class in which they have an active enrollment with the number of published assessments, the number they have submitted, and the list of assessments with opening time, closing time and a state. | AC-011-US4-01 | – | `progress.api-spec.ts`, `MyProgressPage.test.tsx` | J2.4 | |
| 123 | An assessment with at least one attempt submitted by hand or by the system is "Submitted". | AC-011-US4-02 | – | `progress.api-spec.ts`, `MyProgressPage.test.tsx` | J2.11 | |
| 124 | An assessment whose closing time has passed without a submitted attempt is "Missing". | AC-011-US4-03 | – | `progress.api-spec.ts`, `progress.service.spec.ts`, `progress.spec.ts` | – | |
| 125 | An assessment that has not closed and has no submitted attempt is "In progress" when an attempt is running, otherwise "Open" when its opening time has passed and "Upcoming" before it; its closing time is the deadline. These assessments are listed first, the nearest deadline first. | AC-011-US4-04 | – | `progress.api-spec.ts`, `progress.service.spec.ts`, `MyProgressPage.test.tsx`, `progress.spec.ts`, quickstart | J2.4 | |
| 126 | The published score is shown beside an assessment whose result is published, and no score otherwise. With several attempts that have a published result, the score shown is the one that counts: for a practice assessment the highest. | AC-011-US4-05 | BR10 | `progress.api-spec.ts`, `MyProgressPage.test.tsx` | J2.11, J3.9 | |
| 127 | An assessment that is a draft, waiting for approval or cancelled is not listed; an attempt cancelled together with its assessment is never shown as "Missing". | AC-011-US4-06 | – | `progress.api-spec.ts` | – | |
| 128 | A student sees only their own data and has no way to ask for the progress of another student. | AC-011-US4-07 | BR12 | `progress.api-spec.ts` | – | |
| 129 | A lecturer or an Admin without the Student role gets "Not allowed". | AC-011-US4-08 | BR1 | `progress.api-spec.ts` | – | |
| 130 | "My progress" shows no number of attempts and offers no start of an attempt; the student starts and resumes on "Assessments" (UC-36 to UC-38). | – (no criterion; stated in the 011 spec under G16) | – | manual | J2.4 | |

**US-6.2 Participation statistics of a class.** SRS rules: BR2, BR12.

| # | Requirement (SRS v3) | Criterion | Rules | Automated tests | Journey | Result |
|---|---|---|---|---|---|---|
| 131 | A lecturer of the class sees each published assessment with its closing time and the numbers of students who submitted, who have an attempt in progress and who have not submitted, out of the students with an active enrollment. | AC-011-US5-01 | – | `participation.api-spec.ts`, `progress.service.spec.ts`, `progress.spec.ts` | J2.5, J2.9 | |
| 132 | For one assessment the lecturer sees the students without a submitted attempt, with student code and name, and whether an attempt is in progress. | AC-011-US5-02 | – | `participation.api-spec.ts`, `ParticipationTab.test.tsx`, `progress.spec.ts` | J2.5, J2.9 | |
| 133 | A student whose enrollment is suspended, withdrawn or completed is not counted and not listed. | AC-011-US5-03 | BR2 | `participation.api-spec.ts` | – | |
| 134 | A lecturer who does not teach the class, a student and an Admin get "Not allowed". | AC-011-US5-04 | BR12 | `participation.api-spec.ts` | – | |
| 135 | The participation page shows no mark and no answer. | AC-011-US5-05 | BR12 | `participation.api-spec.ts` | J2.5 | |

**US-6.3 Class announcement.** SRS rules: BR1, BR2, BR16, BR20.

| # | Requirement (SRS v3) | Criterion | Rules | Automated tests | Journey | Result |
|---|---|---|---|---|---|---|
| 136 | A responsible or supporting lecturer of a class posts an announcement with a title and a text. It is saved with the lecturer as author and the time of posting, appears first in the announcements of the class, and every student with an active enrollment in the class gets one notification with the title. | AC-011-US3-01 | BR20 | `announcements.api-spec.ts`, `announcements.spec.ts` | J1.6 | |
| 137 | A student with an active enrollment reads title, text, author and time of each announcement of the class. | AC-011-US3-02 | – | `announcements.api-spec.ts`, `announcements.spec.ts` | J1.9 | |
| 138 | A student who is not enrolled in the class and a lecturer who does not teach it get "Not allowed" for its announcements. | AC-011-US3-03 | BR1, BR2 | `announcements.api-spec.ts`, `announcements.spec.ts` | J1.10 | |
| 139 | A student whose enrollment is suspended gets no notification of an announcement. | AC-011-US3-04 | BR2 | `announcements.api-spec.ts` | – | |
| 140 | An empty title, an empty text, or a title of more than 200 characters is refused with the reason and nothing is saved. | AC-011-US3-05 | – | `announcements.api-spec.ts`, `PostAnnouncementDialog.test.tsx` | – | |
| 141 | A student, an Admin and a lecturer who does not teach the class get "Not allowed" when they try to post. | AC-011-US3-06 | BR1 | `announcements.api-spec.ts`, `AnnouncementsTab.test.tsx` | J1.9 | |
| 142 | In a closed class posting is refused because the class is read-only; the earlier announcements can still be read. | AC-011-US3-07 | BR16 | `announcements.api-spec.ts`, quickstart | – | |
| 143 | A student enrolled after an announcement was posted finds it in the announcements of the class; no notification is created for it afterwards. | AC-011-US3-08 | – | `announcements.api-spec.ts` | – | |
| 144 | An announcement that was posted cannot be changed or removed by anyone. | AC-011-US3-09 | – | `announcements.api-spec.ts` | – | |

**US-6.4 In-app notifications with read state.** SRS rules: BR1, BR2, BR12, BR16, BR20, BR23.

| # | Requirement (SRS v3) | Criterion | Rules | Automated tests | Journey | Result |
|---|---|---|---|---|---|---|
| 145 | A signed-in user sees their notifications newest first, each with a sentence that says what happened, the class or assessment it concerns and the time; unread ones are marked. | AC-011-US1-01 | BR20 | `notifications.api-spec.ts`, `notifications.service.spec.ts` | J1.4 | |
| 146 | The number of unread notifications is shown beside the notification symbol on every page. | AC-011-US1-02 | BR20 | `notifications.api-spec.ts`, `NotificationBell.test.tsx`, `notifications.spec.ts` | J1.1 | |
| 147 | The number on an open page follows a new notification within 60 seconds without a reload. | AC-011-US1-03 | – | `notifications.spec.ts`, quickstart | J1.3 | |
| 148 | A user marks a notification as read; it is shown as read, the unread count falls by one, and it stays read after a reload and on another device. | AC-011-US1-04 | BR20 | `notifications.api-spec.ts`, `notifications.spec.ts` | J1.5, J1.7 | |
| 149 | Read state is per user: marking one's notification leaves the notification of another recipient of the same event unread. | AC-011-US1-05 | BR20 | `notifications.api-spec.ts`, `notifications.spec.ts` | J1.8 | |
| 150 | A user who asks for, or tries to mark, a notification of another user gets "Not allowed" and nothing changes. | AC-011-US1-06 | BR12 | `notifications.api-spec.ts` | – | |
| 151 | Marking a notification that is already read changes nothing and shows no error. | AC-011-US1-07 | – | `notifications.api-spec.ts` | – | |
| 152 | "Unread only" lists only the unread notifications. | AC-011-US1-08 | – | `notifications.api-spec.ts`, `notifications.spec.ts` | J1.7 | |
| 153 | A user without notifications sees "No notifications." and no number. | AC-011-US1-09 | – | `notifications.api-spec.ts`, quickstart | – | |
| 154 | Selecting a notification marks it as read and opens the page it concerns: for a student, a notification about an assessment (new, replaced, cancelled, a deadline reminder, or an exception recorded for the student) opens the page "Assessments"; a notification about a material or an announcement opens that page of the class. | AC-011-US1-10 | – | `notifications.spec.ts`, `notification-text.test.ts`, quickstart | J1.5, J2.3 | |
| 155 | When the responsible lecturer publishes a material that students can open at once, each student with an active enrollment in the class gets one notification "New material" with the title of the material. | AC-011-US2-01 | BR20 | `notification-events.api-spec.ts`, `notifications.spec.ts` | J1.3 | |
| 156 | When the responsible lecturer switches a published material to a newer version, each of these students gets one notification "Material updated". | AC-011-US2-02 | BR20 | `notification-events.api-spec.ts` | – | |
| 157 | A student whose enrollment is suspended, withdrawn or completed gets no notification of a material. | AC-011-US2-03 | BR2 | `notification-events.api-spec.ts`, `notifications.service.spec.ts` | – | |
| 158 | A material published with a release time in the future, or hidden, notifies nobody, also when the release time arrives. | AC-011-US2-04 | BR20 | `notification-events.api-spec.ts` | – | |
| 159 | When a student submits an attempt, or the system submits it at the deadline, the student gets one notification "Submission received" with the title of the assessment and the time. | AC-011-US2-05 | BR20 | `notification-events.api-spec.ts` | J2.10 | |
| 160 | When a replacement is published, the students get one notification that names the replacement and says that the earlier version is cancelled; the cancelled original gets no notification of its own. | AC-011-US2-08 | BR20 | `notification-text.test.ts` | – | |
| 161 | A publication or a submission that is refused notifies nobody. | AC-011-US2-06 | – | `notification-events.api-spec.ts`, `notifications.service.spec.ts` | – | |
| 162 | The notifications of other processes (assessment published or cancelled; results published; result corrected; review decided; exception recorded; for the responsible lecturer, a student's enrollment changed during an attempt) are each shown with a sentence of their own that names the assessment. | AC-011-US2-07 | BR20 | `notification-text.test.ts`, `notification-events.api-spec.ts`, quickstart | J2.3, J3.5 | |
| 163 | A student with an active enrollment and no submitted attempt gets one notification "Deadline reminder", with the title of the assessment and its closing time, when a published assessment of the class closes in at most 24 hours; the system checks at least every 5 minutes. | AC-011-US6-01 | BR20 | `deadline-reminders.api-spec.ts`, `notifications.service.spec.ts`, `deadline-reminder.job.spec.ts`, `notification-text.test.ts`, quickstart | – | |
| 164 | A student who has a submitted attempt of the assessment, submitted by hand or by the system, gets no reminder. | AC-011-US6-02 | BR20 | `deadline-reminders.api-spec.ts`, quickstart | – | |
| 165 | A student whose attempt is in progress and who has no submitted attempt gets the reminder. | AC-011-US6-03 | BR20 | `deadline-reminders.api-spec.ts` | – | |
| 166 | Nobody gets a second reminder of the same assessment, however often the system checks and also after a restart. | AC-011-US6-04 | – | `deadline-reminders.api-spec.ts`, `deadline-reminder.job.spec.ts`, quickstart | – | |
| 167 | An assessment that closes in more than 24 hours, or that has already closed, gets no reminder. | AC-011-US6-05 | BR20 | `deadline-reminders.api-spec.ts`, `notifications.service.spec.ts`, quickstart | – | |
| 168 | An assessment that is a draft, waiting for approval, approved but not published, or cancelled, and an assessment of a closed class, get no reminder. | AC-011-US6-06 | BR16 | `deadline-reminders.api-spec.ts` | – | |
| 169 | A student whose enrollment is suspended, withdrawn or completed gets no reminder. | AC-011-US6-07 | BR2 | `deadline-reminders.api-spec.ts` | – | |
| 170 | For an assessment published less than 24 hours before it closes, the students get "New assessment" at once and the reminder at the system's next check. | AC-011-US6-08 | BR20 | `deadline-reminders.api-spec.ts`, quickstart | – | |
| 171 | A reminder is in the same list as every other notification, is counted in the unread count, can be marked as read, and opens the page "Assessments" when selected. | AC-011-US6-09 | BR20 | `deadline-reminders.api-spec.ts`, `notification-text.test.ts`, quickstart | – | |
| 172 | The lecturers of the class and the Admin get no reminder. | AC-011-US6-10 | – | `deadline-reminders.api-spec.ts`, quickstart | – | |

### 4.5 Audit and operations (BP7)

**US-7.5 Read the audit log.** SRS rules: BR1, BR12, BR15.

| # | Requirement (SRS v3) | Criterion | Rules | Automated tests | Journey | Result |
|---|---|---|---|---|---|---|
| 173 | An Admin sees the audit entries newest first. Each entry shows the time, the actor with name and e-mail, the action, the kind and identifier of the changed record, the old and new values, and the reason when one was recorded. | AC-012-US1-01 | BR15 | `audit-log.api-spec.ts`, `audit-log.service.spec.ts` | J5.1 | |
| 174 | With a start date and an end date, only the entries of that period are listed. The start date counts from 00:00 and the end date until 24:00, in the time zone of the browser. | AC-012-US1-02 | – | `audit-log.api-spec.ts`, `audit-log.service.spec.ts`, `AuditLogPage.test.tsx` | J5.5 | |
| 175 | With a part of an actor's name or e-mail, only that actor's entries are listed. | AC-012-US1-03 | – | `audit-log.api-spec.ts` | – | |
| 176 | With a kind of change, only the entries of the changes of that area of the list below are listed; "results published" is found under Results, not under Assessments. Filters combine. | AC-012-US1-04, AC-012-US1-10 | – | `audit-log.api-spec.ts`, `audit-log.service.spec.ts`, `AuditLogPage.test.tsx`, `audit-coverage.api-spec.ts`, `audit-log.spec.ts`, quickstart | J5.2 | |
| 177 | A filter that matches nothing gives an empty list with the text "No entries match." | AC-012-US1-05 | – | `audit-log.api-spec.ts`, `AuditLogPage.test.tsx`, quickstart | J5.5 | |
| 178 | A lecturer or a student who opens the audit log, or requests its data directly, gets "Not allowed" and sees no entry. | AC-012-US1-06 | BR1 | `audit-log.api-spec.ts`, `audit-log.spec.ts` | J5.6 | |
| 179 | An entry written by the system without a signed-in user shows the actor "System". | AC-012-US1-07 | – | `audit-log.api-spec.ts`, `AuditLogPage.test.tsx`, quickstart | – | |
| 180 | No entry can be changed or deleted. The application offers no such function, and the database refuses such a change, also from the account the application itself uses. | AC-012-US1-08 | BR15 | `audit-append-only.api-spec.ts`, `app-role.api-spec.ts`, `smoke_test.sql`, quickstart | – | |
| 181 | An entry about a result or about a question bank identifies the record, the actor, the time and the reason. It contains no mark, no answer key and no response content. For a corrected score it holds identifiers and version numbers only; the old and new scores stay in the result history, which the Admin does not read. | AC-012-US1-09 | BR12 | `audit-coverage.api-spec.ts` | J5.3 | |
| 182 | Each change of the list below, when it succeeds, adds exactly one entry with the actor, the time, the changed record, its old and new values and, where the change has one, the reason. For a change made by a signed-in user the entry also holds the network address. | AC-012-US2-01 | BR15 | `audit-coverage.api-spec.ts` | J5.1 | |
| 183 | A change that is refused, by a permission check or by a business rule, leaves no entry. | AC-012-US2-02 | – | `audit-coverage.api-spec.ts` | – | |
| 184 | The entry is saved together with its change. When the entry cannot be written, the change is not saved either. | AC-012-US2-03 | BR15 | `audit-rollback.spec.ts` | – | |
| 185 | No entry contains a password in any form, an answer key, response content or a mark. | AC-012-US2-04 | BR12 | `audit-coverage.api-spec.ts`, quickstart | J5.3 | |

**US-7.6 Back up and restore the data.** SRS rules: BR1, BR15.

| # | Requirement (SRS v3) | Criterion | Rules | Automated tests | Journey | Result |
|---|---|---|---|---|---|---|
| 186 | An Admin starts a backup on the page "Backups". The backup holds the whole database and all uploaded material files, the database copied first, under one name made of its date and time. It appears first in the list with its time and its sizes. | AC-012-US3-01 | – | `backup.service.spec.ts`, `backup.api-spec.ts`, `backup.spec.ts`, quickstart | J5.7 | |
| 187 | A finished backup leaves the audit entry "backup created" with the Admin as actor and the name and sizes of the backup. | AC-012-US3-02 | BR15 | `backup.service.spec.ts`, `backup.spec.ts`, quickstart | J5.7 | |
| 188 | A backup that cannot be completed is reported to the Admin. Earlier backups are unchanged, and no incomplete backup appears in the list. | AC-012-US3-03 | – | `backup.service.spec.ts`, `backup.api-spec.ts`, `BackupPage.test.tsx`, quickstart | – | |
| 189 | Only one backup runs at a time. A second request is refused with the reason. | AC-012-US3-04 | – | `backup.service.spec.ts`, `BackupPage.test.tsx` | – | |
| 190 | A lecturer or a student who opens "Backups", or calls its functions directly, gets "Not allowed". The content of a backup cannot be downloaded through the application. | AC-012-US3-05 | BR1 | `backup.api-spec.ts`, `backup.spec.ts` | J5.6 | |
| 191 | The page lists all backups, newest first, also those made before a restore. The system removes no backup and no audit entry; a backup stays until a person removes it by hand. | AC-012-US3-06 | – | `backup.service.spec.ts`, quickstart | J5.13 | |
| 192 | A restore of backup B, confirmed by the operator, brings back the data and the material files of B: a user of that time signs in, opens a material and sees a published result, and the changes made after B are gone. The application is stopped during the restore and started again afterwards. | AC-012-US4-01 | – | quickstart | J5.10, J5.11 | |
| 193 | The restore asks for a confirmation that names the backup. Without it nothing changes. | AC-012-US4-02 | – | quickstart | J5.9 | |
| 194 | A backup that cannot be read stops the restore before anything is replaced; the current data stays. | AC-012-US4-03 | – | quickstart | – | |
| 195 | Before the data is replaced, the restore stores a safety copy of the current database beside the backups. After a restore that failed half-way, the safety copy can itself be restored. | AC-012-US4-04 | – | quickstart | J5.10, J5.13 | |
| 196 | A backup of one machine, restored on a second machine with a fresh installation of the same version, gives a working system there. The restore procedure is written down step by step and is carried out once on a second machine before the demo; the result is in the test report. | AC-012-US4-05 | – | quickstart | – | |
| 197 | A finished restore leaves the audit entry "restore performed" with the name of the backup and the actor "System". | AC-012-US4-06 | BR15 | quickstart | J5.13 | |

## 2. Non-functional requirements (SRS section 7)

One line per statement of the table of section 7, lettered in the order of the SRS. NFR2 has no statement of its own in this version.

| # | Requirement (SRS v3) | Criteria | Automated tests | How it is checked | Journey | Result |
|---|---|---|---|---|---|---|
| NFR1a | **NFR1 Performance.** A publication of an assessment with 30 results is answered within 3 seconds, and all 30 students see their marks at once. | AC-009-US2-01 | `publish-results.api-spec.ts`, `results.service.spec.ts`, `results-review-publish.spec.ts` | Measured in task 3.11 with the load fixture (`npm run load:fixture` in `backend/`): L1 publishes the 30 graded results of "Load result quiz 1" of class `LOAD-A`; the request answers in under 3 s in the browser tools; `publishedCount` 30. | – | |
| NFR1b | **NFR1 Performance.** The export of a class of 30 students and 5 assessments is downloaded within 5 seconds. | AC-009-US4-01 | `results-export.api-spec.ts`, `results-export.spec.ts`, quickstart | Measured in task 3.11: after L1 has published "Load result quiz 1" to "Load result quiz 5", the export of `LOAD-A` (30 students) downloads in under 5 s and has 30 rows with a score in each of the five columns. | – | |
| NFR1c | **NFR1 Performance.** A regrading of one question for an assessment with 30 attempts finishes within 10 seconds, and afterwards 30 of 30 attempts carry the corrected key for that question. | AC-010-US3-02 | `regrades.api-spec.ts`, `regrade.service.spec.ts`, `regrade-later-attempts.api-spec.ts` | Measured in task 3.11: L2 writes a corrected version of question 1 of "Load result quiz 1" (key B), L1 approves it and regrades the question (30 attempts); the request answers in under 10 s with `resultsCreated` 30, and a `psql` count gives 30 of 30 current results marked with the corrected version. | – | |
| NFR1d | **NFR1 Performance.** A time extension recorded for a running attempt changes its deadline within 5 seconds. | AC-010-US4-01 | `exceptions-extension.api-spec.ts` | Journey step. | J2.8 | |
| NFR1e | **NFR1 Performance.** Posting an announcement to a class of 30 students, with its 30 notifications, is done within 3 seconds. | AC-011-US3-01 | `announcements.api-spec.ts`, `announcements.spec.ts` | Measured in task 3.11: post in the load class; the request answers in under 3 s; `psql` counts 30 notifications. | – | |
| NFR1f | **NFR1 Performance.** Ordinary pages load within 3 seconds. | – | – | Browser tools ("Load") on the new pages (Results, My results, Review requests, Notifications, My progress, Participation, Audit log, Backups) while the load test runs; each under 3 s. | – | |
| NFR3a | **NFR3 Timing.** Every period, deadline and state that depends on time is decided with the server time. | AC-010-US1-04, AC-011-US6-05 | `review-requests.api-spec.ts`, `review-window.spec.ts`, `deadline-reminders.api-spec.ts`, `notifications.service.spec.ts`, quickstart | The API tests move the server clock; no time from the browser is used. | – | |
| NFR3b | **NFR3 Timing.** A review request sent exactly 7 × 24 hours after the first publication is refused. | AC-010-US1-04 | `review-requests.api-spec.ts`, `review-window.spec.ts` | API test "after 7 days" at exactly 7 × 24 hours. | – | |
| NFR3c | **NFR3 Timing.** An extended attempt is not submitted automatically before its new deadline. | AC-010-US4-20 | `exceptions-extension.api-spec.ts`, `AttemptPage.test.tsx`, quickstart | Quickstart of 010, part D step 17. | – | |
| NFR3d | **NFR3 Timing.** The unread count on an open page follows a new notification within 60 seconds. | AC-011-US1-03 | `notifications.spec.ts`, quickstart | Journey step. | J1.3 | |
| NFR3e | **NFR3 Timing.** The check for deadline reminders runs at least every 5 minutes, so a reminder is created between 24 hours and 23 hours 55 minutes before the closing time. | AC-011-US6-01, AC-011-US6-08 | `deadline-reminders.api-spec.ts`, `notifications.service.spec.ts`, `deadline-reminder.job.spec.ts`, `notification-text.test.ts`, quickstart | Job interval 300000 ms by default; quickstart of 011, part F. | – | |
| NFR3f | **NFR3 Timing.** Attempts in progress on a replaced original are cancelled at the student's next request and within 60 seconds in every other case, as after a direct cancellation. | AC-006-US5-02 | `assessment-replacement.api-spec.ts` | As T-FLOW-3 of Sprint 2, with a published replacement instead of a cancellation. | – | |
| NFR4a | **NFR4 Correctness.** Each result is published once, also when two publications arrive at the same moment. | AC-009-US2-01 | `publish-results.api-spec.ts`, `results.service.spec.ts`, `results-review-publish.spec.ts` | `publish-results.api-spec.ts` "two publications at the same moment". | – | |
| NFR4b | **NFR4 Correctness.** The average, the highest and the lowest score on the page equal a hand calculation. | AC-009-US1-05 | `class-results.api-spec.ts`, `result-queries.spec.ts`, quickstart | Journey step (hand calculation). | J3.1 | |
| NFR4c | **NFR4 Correctness.** A zero, "Not graded" and "Cancelled" are never shown alike. | AC-009-US1-04, AC-009-US3-08, AC-009-US4-02 | `class-results.api-spec.ts`, `result-views.spec.ts`, `ClassResultsPage.test.tsx`, `my-results.api-spec.ts`, `MyResultsPage.test.tsx`, `MyResultPage.test.tsx`, `results-export.api-spec.ts`, `results-export.service.spec.ts` | The tests of the criteria. | – | |
| NFR4d | **NFR4 Correctness.** After every correction, by review or by regrading, the earlier versions of the result are still readable with their totals and reasons; no version is lost or changed, and two corrections of one result at the same moment never use one version number twice. | AC-009-US1-07, AC-010-US2-09, AC-010-US3-08 | `attempt-result.api-spec.ts`, `result-correction.service.spec.ts`, `regrades.api-spec.ts`, `marking-basis.spec.ts` | And the concurrency tests of feature 010 (one results lock per assessment, plan D4). | – | |
| NFR4e | **NFR4 Correctness.** A cancelled attempt is counted as used in every tested case. | AC-010-US4-10, AC-007-US1-04 | `exceptions-cancellation.api-spec.ts`, `attempt-start.api-spec.ts` | The tests of the criteria. | – | |
| NFR4f | **NFR4 Correctness.** A user gets exactly one notification per event or announcement, and a notification exists only when its change was saved. | AC-009-US2-02, AC-011-US2-06 | `publish-results.api-spec.ts`, `notification-events.api-spec.ts`, `notifications.service.spec.ts` | The tests of the criteria. | – | |
| NFR4g | **NFR4 Correctness.** An assessment gets exactly one deadline reminder, also after a restart of the server. | AC-011-US6-04 | `deadline-reminders.api-spec.ts`, `deadline-reminder.job.spec.ts`, quickstart | The tests of the criteria. | – | |
| NFR5a | **NFR5 Security.** Every request is checked on the server for role, teaching assignment, responsible-lecturer designation, bank permission, ownership of the attempt or the notification, and the state of the record. | – | – | Every "who may" criterion of 009 to 012 sends the request directly, past the screen; the quickstarts repeat it from the browser tools. | – | |
| NFR5b | **NFR5 Security.** Hiding a button is not enough. | – | – | As NFR5a: a direct request with a hidden button is refused. | – | |
| NFR5c | **NFR5 Security.** Only the responsible lecturer publishes, releases, exports, decides, regrades, records exceptions and replaces an assessment: of a supporting lecturer, a lecturer of another class, a student and an Admin, none succeeds. | AC-009-US2-04, AC-009-US4-04, AC-009-US5-06, AC-010-US2-06, AC-010-US3-09, AC-010-US4-13, AC-006-US5-05 | `results-roles.api-spec.ts`, `ClassResultsPage.test.tsx`, `results-review-publish.spec.ts`, `results-export.api-spec.ts`, `ClassResultsTab.test.tsx`, `results-export.spec.ts`, `assessment-release.api-spec.ts`, `review-regrade-roles.api-spec.ts`, `exceptions-roles.api-spec.ts`, `assessment-replacement.api-spec.ts`, `AssessmentEditorPage.test.tsx` | The tests of the criteria. | – | |
| NFR5d | **NFR5 Security.** A notification is shown only to its recipient, announcements only to the members of the class, and "My progress" only to the student. | AC-011-US1-06, AC-011-US3-03, AC-011-US4-07, AC-011-US4-08 | `notifications.api-spec.ts`, `announcements.api-spec.ts`, `announcements.spec.ts`, `progress.api-spec.ts` | The tests of the criteria. | – | |
| NFR5e | **NFR5 Security.** The audit log and the backup functions are for the Admin role: a lecturer, a student and a request without a session are refused, 3 of 3. | AC-012-US1-06, AC-012-US3-05 | `audit-log.api-spec.ts`, `audit-log.spec.ts`, `backup.api-spec.ts`, `backup.spec.ts` | The request without a session is checked by hand in task 3.11 (`curl` without the cookie: 401). | – | |
| NFR6a | **NFR6 Privacy.** Before publication a student sees no part of a result by any tested way. | AC-009-US2-08 | `result-visibility.api-spec.ts`, `results-review-publish.spec.ts` | The tests of the criteria. | – | |
| NFR6b | **NFR6 Privacy.** A student sees only the own results, requests and progress; a lecturer only those of classes they teach; an Admin none. | AC-009-US1-08, AC-009-US3-03, AC-010-US1-06, AC-011-US4-07 | `results-roles.api-spec.ts`, `result-visibility.api-spec.ts`, `my-results.spec.ts`, `review-requests.api-spec.ts`, `progress.api-spec.ts` | The tests of the criteria. | – | |
| NFR6c | **NFR6 Privacy.** A student sees the own responses only after the responses are released, and a correct answer or a mark per question only after the answers are released. | AC-009-US5-01, AC-009-US5-02, AC-009-US5-09 | `assessment-release.api-spec.ts`, `result-visibility.api-spec.ts`, `ResultItemList.test.tsx`, `results-release.spec.ts` | The tests of the criteria. | J3.10 | |
| NFR6d | **NFR6 Privacy.** A refused request does not show whether the result or the attempt exists. | AC-009-US3-03, AC-010-US1-06 | `result-visibility.api-spec.ts`, `my-results.spec.ts`, `review-requests.api-spec.ts` | The tests of the criteria. | J3.8 | |
| NFR6e | **NFR6 Privacy.** No notification contains a mark, an answer or an answer key, and "Participation" shows no mark. | AC-011-US2-07, AC-011-US5-05 | `notification-text.test.ts`, `notification-events.api-spec.ts`, quickstart, `participation.api-spec.ts` | Also quickstart of 011, part B step 8 (`psql`: no mark in the payloads). | J3.5 | |
| NFR6f | **NFR6 Privacy.** No audit entry contains a password, an answer key, response content or a mark, checked over every entry the coverage test produces. | AC-012-US2-04 | `audit-coverage.api-spec.ts`, quickstart | Also quickstart of 012, part B step 3 (`psql`: 0 forbidden keys). | – | |
| NFR6g | **NFR6 Privacy.** The content of a backup cannot be downloaded through the application. | AC-012-US3-05 | `backup.api-spec.ts`, `backup.spec.ts` | The tests of the criteria. | – | |
| NFR6h | **NFR6 Privacy.** No Admin and no student reaches a question through the use cases of this version. | – | – | Manual in task 3.11: as A1 and as S1, the question addresses of feature 005 and the result pages answer "Not allowed" or show no question before the release. | – | |
| NFR7a | **NFR7 Auditability.** 100 % of the changes of the list under US-7.5 produce exactly one audit entry with actor and time, and 0 refused changes produce one. | AC-012-US2-01, AC-012-US2-02 | `audit-coverage.api-spec.ts` | `audit-coverage` runs one case per audited change. | – | |
| NFR7b | **NFR7 Auditability.** An entry is saved together with its change and cannot be edited or deleted. | AC-012-US2-03, AC-012-US1-08 | `audit-rollback.spec.ts`, `audit-append-only.api-spec.ts`, `app-role.api-spec.ts`, `smoke_test.sql`, quickstart | The tests of the criteria. | – | |
| NFR7c | **NFR7 Auditability.** This covers the publication of results (with the number of results) and both releases, each decision on a review request, each correction, each regrading and each exception (with the reason), the creation and the publication of a replacement with the cancellation of its original, the archiving of a question and the retirement of a question version, each backup and each restore. | AC-009-US2-03, AC-009-US5-08, AC-010-US2-08, AC-010-US3-10, AC-010-US4-16, AC-005-US4-05, AC-012-US3-02, AC-012-US4-06 | `publish-results.api-spec.ts`, `audit-coverage.api-spec.ts`, `assessment-release.api-spec.ts`, `review-decisions.api-spec.ts`, `regrades.api-spec.ts`, `question-review.api-spec.ts`, quickstart, `backup.service.spec.ts`, `backup.spec.ts` | The tests of the criteria. | – | |
| NFR7d | **NFR7 Auditability.** Announcements, notifications and reminders are not audit entries (decided 14 Nov 2026); the event of each notification keeps who caused it and when. | – | – | Journey step. | J5.4 | |
| NFR8a | **NFR8 Usability.** A lecturer finds the mark and the answers of a given student for a given assessment in under 1 minute. | – | – | Timed by hand in the journey step. | J3.2 | |
| NFR8b | **NFR8 Usability.** A student files a review request in under 2 minutes from the result page and sees its state without asking anyone. | – | – | Timed by hand in the journey step. | J4.2 | |
| NFR8c | **NFR8 Usability.** An Admin who knows the day and the person finds a given change in the audit log in under 1 minute. | – | – | Timed by hand in the journey step. | J5.3 | |
| NFR8d | **NFR8 Usability.** The symbol with the unread count is visible on every page. | AC-011-US1-02 | `notifications.api-spec.ts`, `NotificationBell.test.tsx`, `notifications.spec.ts` | The tests of the criteria. | – | |
| NFR8e | **NFR8 Usability.** The pages work in current Chrome, Edge and Firefox on a laptop screen. | – | – | R0.2 runs the Playwright journeys in Chrome, Edge and Firefox; J1 to J3 by hand in all three. | – | |
| NFR8f | **NFR8 Usability.** The interface text is English; times are shown in the time zone of the browser. | – | – | By inspection during the journeys (the times of J3.7 and J4.1 in the time zone of the browser). | – | |
| NFR8g | **NFR8 Usability.** The exported file opens in Excel without a warning. | – | – | Journey step. | J3.12 | |
| NFR9a | **NFR9 Deployment.** The backup needs no step beyond the documented start of the system, except that the backup folder must be writable by the application. | – | – | J5.7 on a system started only as the installation guide says. | – | |
| NFR9b | **NFR9 Deployment.** The installation guide contains the restore procedure. | – | – | Review of the installation guide (task 3.12) against quickstart of 012, part D. | – | |
| NFR10a | **NFR10 Backup.** A backup of the demo data finishes in under 2 minutes. | – | – | Journey step (timed). | J5.7 | |
| NFR10b | **NFR10 Backup.** The restore test on a second machine succeeds once before the demo: sign-in, opening a material and viewing a published result work, in under 15 minutes with the written procedure only. | AC-012-US4-05 | quickstart | Quickstart of 012, part E, once before the demo; date, backup and time go in the test report. | J5.11 | |
| NFR10c | **NFR10 Backup.** After a restore, 0 changes made after the backup are present and 0 material files of backup time are missing. | AC-012-US4-01 | quickstart | The tests of the criteria. | J5.12 | |
| NFR11a | **NFR11 Maintainability.** Every business rule of this version has an automated test, named by the id of its acceptance criterion, with an allowed and a refused case where the rule refuses something. | – | – | `python scripts/spec_trace.py --check` (R0.3); test names start with the criterion id. | R0.1, R0.3 | |
| NFR11b | **NFR11 Maintainability.** The restore itself and the copy of the real database are checked by hand with the written procedure. | AC-012-US4-05 | quickstart | Quickstart of 012, parts D and E, by hand. | – | |

## 3. Summary

| Part | Lines | Pass | Fail | Blocked | Not run (cut) |
|---|---|---|---|---|---|
| Functional requirements (section 4) | 197 | | | | |
| Non-functional requirements (section 7) | 50 | | | | |
| Total | 247 | | | | |

Accepted by the Product Owner: ______________________ Date: __________
