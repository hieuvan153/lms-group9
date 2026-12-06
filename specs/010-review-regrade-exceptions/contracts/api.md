# API Contract: Review requests, regrading and exceptions

Conventions (prefix `/api`, envelope, status codes, pagination) are in `specs/README.md`. Sessions, roles, CSRF and the common answers 401 `unauthenticated`, 403 `csrf_token_invalid`, 403 `password_change_required` and 400 `validation_failed` come from features 001 and 002 and are not repeated per endpoint.

Who may call:

- **Owner student**: the user holds STUDENT, the attempt belongs to one of the user's enrollments (any enrollment status) and has a published result. A foreign attempt, an unknown attempt and an attempt without a published result all give 403 `not_allowed`.
- **Lecturer of the class**: `ClassPolicy.classRoleOf(user, classId)` is `responsible` or `supporting`; the class is the one of the path, of the assessment, or of the attempt's assessment. Everyone else, including a user who is only Admin: 403 `not_allowed`, also for an unknown id.
- **Responsible lecturer**: `ClassPolicy.isResponsibleLecturer(user, classId)`. Everyone else: 403 `not_allowed`.

404 is never answered by this feature.

## Shared objects

Marks are numbers with at most two decimals. Times are ISO instants.

**ReviewRequest**:

| Field | Type | Meaning |
|---|---|---|
| `id` | UUID | |
| `attemptId`, `attemptNo` | UUID, integer | |
| `assessment` | `{ id, title }` | |
| `student` | `{ id, studentCode, fullName }` | present for lecturers; absent for the student |
| `item` | `{ assessmentItemId, position }` \| null | null = the whole result |
| `reason` | string | |
| `status` | `'open'` \| `'accepted'` \| `'rejected'` \| `'withdrawn'` | `withdrawn` exists in the database type and is never returned: no operation sets it |
| `submittedAt` | string | |
| `closedAt` | string \| null | |
| `decidedBy` | `{ id, fullName }` \| null | |
| `decisionNote` | string \| null | |
| `resultingVersionNo` | integer \| null | version created by an acceptance |

**AttemptReviewState**: `{ reviewDeadline: string, windowOpen: boolean, assessmentCancelled: boolean, requests: ReviewRequest[] }` (requests newest first). `reviewDeadline` is the first publication of a result of the attempt plus 7 × 24 hours; it is the same before and after a correction. `assessmentCancelled` is true when the assessment of the attempt was cancelled after its publication (also the original of a replacement); no review can then be requested (decided 5 Dec 2026, G4).

**VersionKey**: `{ questionVersionId, versionNo, questionType, prompt, options: [{ position, content, isCorrect }], acceptedAnswers: string[], caseSensitive: boolean, normalizeWhitespace: boolean, reviewedAt }`. `questionType` is `single_choice`, `multiple_choice`, `true_false` or `fill_blank`; a `multiple_choice` version may have several `options` with `isCorrect: true`. `options` is empty for `fill_blank`; `acceptedAnswers` is empty for the other types.

**RegradeItem**: `{ assessmentItemId, position, maxMark, questionType, prompt (first 200 characters), deliveredVersionNo, versionInUseNo }`

**RegradeDecision**: `{ id, item: { assessmentItemId, position }, fromVersionNo, toVersionNo, reason, decidedBy: { id, fullName }, decidedAt, resultsCreated: integer }`

**RegradeOutcome**: `{ decision: RegradeDecision, resultsCreated: integer, totalsChanged: integer }`

**AssessmentException**:

| Field | Type | Meaning |
|---|---|---|
| `id` | UUID | |
| `type` | `'time_extension'` \| `'extra_attempt'` \| `'cancellation'` | |
| `student` | `{ id, studentCode, fullName }` | |
| `reason` | string | |
| `extraMinutes` | integer \| null | time extension |
| `scorePolicy` | `'highest'` \| `'latest'` \| null | extra attempt |
| `effectiveFrom`, `effectiveUntil` | string \| null | make-up window of an extra attempt |
| `attempt` | `{ id, attemptNo, status, deadlineAt }` \| null | the attempt extended, cancelled or replaced; null for a waiting extension and for an extra attempt that replaces nothing |
| `approvedBy` | `{ id, fullName }` | |
| `approvedAt` | string | |

## Review requests (`ReviewRequestsController`, module `results`)

| Method and path | Who | Request | Success | Errors |
|---|---|---|---|---|
| POST `/api/attempts/:attemptId/review-requests` | Owner student | Body: `reason` (string, 1–2,000 characters after trimming), `assessmentItemId` (UUID, optional; omitted = the whole result) | 201 ReviewRequest with `status` `open` | 403 `not_allowed`; 409 `assessment_not_published` ("This assessment was cancelled. A review cannot be requested."); 409 `review_window_closed`; 409 `uq_review_requests_open`; 409 `review_requests_published_result` (attempt cancelled); 409 `review_requests_item_in_assessment` |
| GET `/api/attempts/:attemptId/review-requests` | Owner student; Lecturer of the class | none | 200 AttemptReviewState | 403 `not_allowed` |
| GET `/api/classes/:classId/review-requests` | Lecturer of the class | Query: `status` (`open` \| `accepted` \| `rejected`, optional), `page`, `limit` | 200 ReviewRequest[], ordered by `submittedAt` descending; `meta` | 403 `not_allowed` |
| POST `/api/review-requests/:requestId/decision` | Responsible lecturer | Body: `decision` (`accepted` \| `rejected`), `note` (string, 1–2,000 characters after trimming), `itemMarks` (array of `{ assessmentItemId: UUID, awardedMark: number ≥ 0, at most two decimals }`; required with at least one entry for `accepted`, no item twice; must be absent for `rejected`), `baseVersionNo` (integer ≥ 1: the `versionNo` of the result version whose marks the lecturer saw; required for `accepted`, must be absent for `rejected`) | 200 ReviewRequest with the decision; for `accepted` `resultingVersionNo` is set | 403 `not_allowed`; 409 `review_requests_final`; 409 `review_no_change`; 409 `result_not_graded`; 409 `attempt_cancelled`; 409 `result_item_marks_valid`; 409 `result_changed`; 409 `uq_results_version`; 409 `concurrent_change` |

Notes:

- `reviewDeadline` is the earliest publication time among the result versions of the attempt plus 7 × 24 hours (decided 14 Nov 2026); `windowOpen` compares it with the database time. A corrected version that is published later changes neither: after a correction on day 6 the student may still send a request until the same `reviewDeadline`; after a correction on day 8 `windowOpen` is false and `POST` answers 409 `review_window_closed`.
- `POST …/decision` is not limited by `reviewDeadline`: a request that was sent in time can be decided later.
- A cancelled assessment (decided 5 Dec 2026, G4): `POST …/review-requests` for an attempt of an assessment that was cancelled after its publication, by hand or because its replacement was published, answers 409 `assessment_not_published` with the message above, also within the period, and saves nothing; the check comes after the ownership check, so a foreign attempt still answers 403. `GET …/review-requests` still answers, with `assessmentCancelled: true`. A request that was sent before the cancellation is still decided with `POST …/decision`, as in a closed class.
- A cancelled attempt: `POST …/review-requests` answers 409 `review_requests_published_result`, and an acceptance answers 409 `attempt_cancelled`; the result of a cancelled attempt does not count and is not corrected.
- An acceptance creates the next result version (cause `review`), published at once when the replaced version was published, notifies the student (`review_decision`) and writes the audit entries `review_request.decide` and `result.correct`. A rejection changes no result, notifies the student and writes `review_request.decide`.
- `baseVersionNo` (plan review of 5 Dec 2026): the client sends the `versionNo` of the newest entry of `versions` of `GET /api/attempts/:attemptId/result` (feature 009), the response whose marks the dialog shows. When the current version of the result is no longer that one (a regrading or another acceptance came first), the acceptance answers 409 `result_changed` ("The result was changed. Reload the page."), nothing is written and the request stays `open`. Acceptances, regradings and publications of results of the same assessment run one after the other (plan.md "Lock order"): a regrading that came first makes an acceptance with the earlier `baseVersionNo` answer 409 `result_changed`, and a regrading that comes after an acceptance starts from the corrected version. A database deadlock or serialization failure, or a transaction that ran past its limit of 30 seconds (Prisma P2028), answers 409 `concurrent_change` ("Another change was saved at the same moment. Reload the page and try again."), never 500; `result_changed` is answered only for a `baseVersionNo` that is no longer current (second round of the plan review).
- An item of another assessment in `itemMarks` answers 409 `result_item_marks_valid` before anything is written.
- There is no endpoint that withdraws, edits or deletes a request, or that corrects a result without a request.

Example of an acceptance:

```json
POST /api/review-requests/0193…/decision
{ "decision": "accepted",
  "note": "\"stand up\" is the same answer as \"stand-up\".",
  "itemMarks": [ { "assessmentItemId": "0193…", "awardedMark": 3 } ],
  "baseVersionNo": 1 }
```

## Regrading (`RegradesController`, module `results`)

| Method and path | Who | Request | Success | Errors |
|---|---|---|---|---|
| GET `/api/assessments/:assessmentId/regrades` | Lecturer of the class | none | 200 `{ items: RegradeItem[], decisions: RegradeDecision[] }` (items by position; decisions newest first); not paginated | 403 `not_allowed` |
| GET `/api/assessment-items/:itemId/regrade-options` | Responsible lecturer | none | 200 `{ item: RegradeItem, inUse: VersionKey, candidates: VersionKey[] }`: candidates are the approved versions of the same question with the same question type and, for the types with options, the same number of options, other than the version in use | 403 `not_allowed` |
| POST `/api/assessments/:assessmentId/regrades` | Responsible lecturer | Body: `assessmentItemId` (UUID, an item of this assessment), `toQuestionVersionId` (UUID), `reason` (string, 1–2,000 characters after trimming) | 201 RegradeOutcome | 403 `not_allowed`; 409 `assessment_not_published`; 409 `regrade_version_mismatch`; 409 `regrade_decisions_versions`; 409 `ck_regrade_decisions_versions`; 409 `regrade_decisions_from_version`; 409 `uq_results_version`; 409 `concurrent_change` |

Notes:

- The version in use ("from") is not sent: the server takes the delivered version of the item or the corrected version of the item's latest decision.
- A regrading gives every graded, submitted attempt of the assessment a new result version (cause `regrade`), also when its total does not change, published at once where the replaced version was published; cancelled attempts get none; students whose published total changed are notified (`result_corrected`); one audit entry `regrade.decide`.
- The corrected version is not made here. It is a new version of the same question, saved with `POST /api/questions/:questionId/versions` and approved with `POST /api/question-versions/:versionId/approve` (feature 005). A retired version is not a candidate.
- Order of the refusals (plan review of 5 Dec 2026): a `toQuestionVersionId` that is not an approved version of the item's question answers 409 `regrade_decisions_versions`, whatever its type; an approved version of the same question with another question type or another number of options answers 409 `regrade_version_mismatch`.
- Two regradings of one assessment, or a regrading and an acceptance or a publication of its results, run one after the other (plan.md "Lock order"); a database deadlock or serialization failure, or a transaction that ran past its limit of 30 seconds (Prisma P2028), answers 409 `concurrent_change` ("Another change was saved at the same moment. Reload the page and try again."), never 500. A cancellation of the assessment that is saved while a regrading waits makes the regrading answer 409 `assessment_not_published`, with nothing written; a cancellation sent while a regrading runs waits for it (plan.md D7 step 1). `decidedAt` is the database time at which the decision row is written.
- There is no endpoint that changes or deletes a decision.

## Exceptions (`ExceptionsController`, module `attempts`)

| Method and path | Who | Request | Success | Errors |
|---|---|---|---|---|
| GET `/api/assessments/:assessmentId/exceptions` | Lecturer of the class | Query: `page`, `limit` | 200 AssessmentException[], ordered by `approvedAt` descending; `meta` | 403 `not_allowed` |
| POST `/api/assessments/:assessmentId/exceptions` | Responsible lecturer | Body: see below | 201 AssessmentException | 403 `not_allowed`; 409 `assessment_not_published`; 409 `class_closed` ("The class is closed. It is read-only."; time extension and extra attempt only); 409 `student_not_in_class`; 409 `makeup_window_required`; 409 `makeup_window_past`; 409 `attempts_answers_released`; 409 `exception_attempts_state`; 409 `exception_attempts_match` |

Body of `POST`, by `type` (a field that is listed as "not allowed" for the type gives 400 `validation_failed`):

| Field | Type and rule | `time_extension` | `extra_attempt` | `cancellation` |
|---|---|---|---|---|
| `type` | one of the three values | required | required | required |
| `reason` | string, 1–1,000 characters after trimming | required | required | required |
| `studentCode` | string, 1–20 characters | required | required | not allowed |
| `extraMinutes` | integer 1–600 | required | not allowed | not allowed |
| `scorePolicy` | `highest` \| `latest` | not allowed | required | not allowed |
| `effectiveFrom`, `effectiveUntil` | ISO instants; both or none; until later than from | not allowed | optional (required when the assessment has closed) | not allowed |
| `attemptId` | UUID | not allowed | optional: the submitted attempt that is replaced | required: the attempt to cancel |

Effects (applied by the database in the same transaction):

- `time_extension`: with an attempt of the student in progress, its `deadlineAt` is later by `extraMinutes` and `attempt` shows it; without one, `attempt` is null and the minutes are added to the student's next attempt of this assessment.
- `extra_attempt`: the student may start one more attempt; with a window, also while the assessment is closed, inside the window; the replaced attempt, when named, no longer counts; the score rule of the exception applies to the student in this assessment.
- `cancellation`: the attempt has `status` `cancelled`; it still counts as a used attempt. Nothing is written to its result versions; every result endpoint shows the attempt as cancelled from the attempt's status.

Each exception notifies the student (`exception_decision`) and writes the audit entry `assessment_exception.record`, whose reason is shown to the Admin as it was typed (decided 5 Dec 2026, G17). There is no endpoint that changes or deletes an exception.

In a closed class a `time_extension` and an `extra_attempt` answer 409 `class_closed` and nothing is written; a `cancellation` is recorded as in an active class (decided 5 Dec 2026, G11). An assessment that is not published, also a cancelled one, answers 409 `assessment_not_published` for every type (decided 5 Dec 2026, G12 and G4); that check comes before the check of the class.

Where the client takes `attemptId` (plan review of 5 Dec 2026): from the rows of `GET /api/assessments/:assessmentId/results` of feature 009 (`attemptId`, `attemptNo`, `attemptStatus`, `student`). This feature adds no endpoint that lists attempts.

A `time_extension` sent at the moment the student's attempt is submitted waits for the submission and is then recorded with `attempt: null` for the student's next attempt; it does not answer 409. An `extra_attempt` sent at the moment the answers are released either is recorded first, and the release is then refused while its window is open, or answers 409 `attempts_answers_released`.

409 `attempts_answers_released` carries the message that feature 007 gave this rule id ("The answers of this assessment have been released; it can no longer be taken.").

Example of a make-up sitting:

```json
POST /api/assessments/0193…/exceptions
{ "type": "extra_attempt",
  "studentCode": "20260002",
  "reason": "Medical certificate for the day of the test.",
  "scorePolicy": "latest",
  "effectiveFrom": "2026-12-15T02:00:00.000Z",
  "effectiveUntil": "2026-12-15T04:00:00.000Z",
  "attemptId": "0193…" }
```

## Change to two endpoints of feature 007 (task T065)

A make-up window after the closing time needs an entry point in the student's list. `GET /api/me/assessments` and `GET /api/me/assessments/:assessmentId` (`AttemptsController`, contract of feature 007) keep their paths, their access rule and every existing field. StudentAssessment gets one field, and `state` gets one more case:

| Field | Type | Meaning |
|---|---|---|
| `makeupUntil` | string \| null | the end of the caller's `extra_attempt` window that contains the database time; null when the caller has no such window |
| `state` | `'upcoming'` \| `'open'` \| `'closed'` | as today from `openAt` and `closeAt`; in addition `open` while `makeupUntil` is set |

`attemptsAllowed`, `attemptsUsed` and `attemptsLeft` are unchanged (feature 007 already counts the caller's `extra_attempt` exceptions). The same text is added to `specs/007-exam-taking/contracts/api.md` by T065 (decided 5 Dec 2026, G33).

## Change to one endpoint of feature 007 (task T068)

Added by the plan review of 5 Dec 2026 (plan.md D8, last list; spec AC-010-US4-20). `POST /api/attempts/:attemptId/submit` (`AttemptsController`, contract of feature 007) keeps its path, its access rule, its answer and every existing error. It gets an optional body:

| Field | Type | Meaning |
|---|---|---|
| `automatic` | boolean, optional | `true` when the exam screen submits because its timer reached zero; absent or `false` for the button "Submit" |

With `automatic: true` the attempt is finalized only when the database time has reached its `deadlineAt` (status `auto_submitted`), or cancelled as before when its assessment was cancelled. While the deadline of an attempt in progress is still ahead, because a time extension was recorded after the screen last read it, the attempt stays in progress and nothing is written (an attempt that is already finalized gets its confirmation as before):

| Status | Code | Message |
|---|---|---|
| 409 | `deadline_extended` | "The deadline of this attempt was extended. Keep working." |

The error has the standard envelope `{ code, message }`. The client then reads `GET /api/attempts/:attemptId` again, which returns the new `deadlineAt` and `serverNow`, and keeps the attempt open. A body with another field answers 400. Without `automatic` the endpoint behaves as before.

## Changes of 5 Dec 2026

- Plan review of 5 Dec 2026: `baseVersionNo` and 409 `result_changed` for a decision (with the example); 409 `result_changed` for a regrading and the order of its refusals; an item of another assessment refused before anything is written; where the client takes `attemptId` for an exception; an extension or an extra attempt at the moment of a submission or of a release of answers; the new section on the body `automatic` of the submission of feature 007 and 409 `deadline_extended` (T068). Second round: 409 `concurrent_change` replaces `result_changed` in the errors of a regrading and is added to the errors of a decision; the note on `baseVersionNo` no longer answers `result_changed` for a deadlock or serialization failure, and names both orders of an acceptance and a regrading; P2028 (a transaction past its limit of 30 seconds) also answers `concurrent_change`; a regrading and a cancellation of the assessment at the same moment.
