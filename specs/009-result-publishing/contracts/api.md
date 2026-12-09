# API Contract: Result publishing and export

Conventions (prefix `/api`, envelope, status codes, pagination) are in `specs/README.md`. Sessions, roles, CSRF and the common answers 401 `unauthenticated`, 403 `csrf_token_invalid`, 403 `password_change_required` and 400 `validation_failed` come from features 001 and 002 and are not repeated per endpoint. An id in a path that is not a UUID is answered 403 `not_allowed`, like an unknown id (the convention of features 006 and 007); 400 `validation_failed` is answered for query values only. Every POST of this feature answers 200, not 201.

Who may call:

- **Lecturer of the class**: the user holds LECTURER (`@Roles('LECTURER')`) and `ClassPolicy.classRoleOf(user, classId)` is `responsible` or `supporting`, where the class is the one of the path, of the assessment, or of the attempt's assessment. Everyone else, including a user who is only Admin: 403 `not_allowed`, also when the id does not exist.
- **Responsible lecturer**: the user holds LECTURER and `ClassPolicy.isResponsibleLecturer(user, classId)` (for the releases through `AssessmentsService.responsibleAccess`). Everyone else: 403 `not_allowed`.
- **Owner student**: the user holds STUDENT and the attempt belongs to one of the user's enrollments (any enrollment status). A foreign attempt, an unknown attempt and an attempt without a published result all give 403 `not_allowed`.

404 is never answered by this feature.

## Shared objects

Marks are numbers with at most two decimals. Times are ISO instants.

**ResultSummary** (one version): `{ id, versionNo, status: 'graded' | 'cancelled', totalMarks: number | null, basis: 'auto' | 'manual' | 'regrade' | 'review', changeReason: string | null, createdBy: { id, fullName } | null, createdAt, publishedAt: string | null }`

**AssessmentResultsOverview** (lecturer):

| Field | Type | Meaning |
|---|---|---|
| `assessment` | `{ id, title, kind, purpose, status, openAt, closeAt }` | status `published`, or `cancelled` for an assessment that was cancelled after its publication |
| `maxTotal` | number | sum of the items' maximum marks |
| `attempts` | `{ submitted, inProgress, cancelled }` | counts; `submitted` includes automatic submissions |
| `results` | `{ published, unpublished, notGraded }` | current results of submitted attempts with / without publication; submitted attempts without a result |
| `figures` | `{ studentsWithScore, average, highest, lowest }` | over the selected scores (current versions); `average`, `highest`, `lowest` are null when `studentsWithScore` is 0 |
| `responsesReleasedAt`, `answersReleasedAt` | string \| null | |

**AttemptResultRow** (lecturer):

| Field | Type | Meaning |
|---|---|---|
| `attemptId` | UUID | |
| `student` | `{ id, studentCode, fullName }` | |
| `attemptNo` | integer | |
| `attemptStatus` | `'in_progress'` \| `'submitted'` \| `'auto_submitted'` \| `'cancelled'` | |
| `finalizedAt` | string \| null | |
| `result` | ResultSummary \| null | the current version; null = no result (in progress or not graded), and always null when `attemptStatus` is `cancelled`, also when a result exists: the result of a cancelled attempt does not count |
| `publishedVersionNo` | integer \| null | version the student sees; null = nothing published, and always null for a cancelled attempt |
| `counts` | boolean | this attempt gives the student's selected score: under `highest` (every practice assessment) the highest total, between equal totals the latest attempt; never true for a cancelled or replaced attempt |
| `replaced` | boolean | replaced by an extra attempt |

**ResultItem** (lecturer view: all fields; student view: fields by level, see below):

| Field | Type | Level for a student |
|---|---|---|
| `assessmentItemId` | UUID | Marks |
| `position` | integer | Marks |
| `maxMark` | number | Marks |
| `questionType` | `'single_choice'` \| `'multiple_choice'` \| `'true_false'` \| `'fill_blank'` | Responses |
| `prompt` | string | Responses |
| `options` | `[{ position, content }]` (empty for `fill_blank`) | Responses |
| `response` | `{ selectedPosition: integer \| null, textAnswer: string \| null }` (both null = no answer) | Responses |
| `awardedMark` | number \| null (null only for a lecturer when no result exists) | Answers |
| `correctPosition` | integer \| null (choice types) | Answers |
| `acceptedAnswers` | string[] (`fill_blank`; else empty) | Answers |
| `feedback` | string \| null | Answers |
| `markingVersionNo` | integer | lecturer only |

A field above the student's level is absent from the object.

Order: `items` are always ordered by `position`, the order the lecturer gave the questions in the assessment, and `options` by their `position` in the question. This holds for the lecturer and for the student; the shuffled order of the attempt (feature 007) is not returned by any endpoint here.

Multiple-answer questions (the type exists since the schema change SCR-1 was merged in Sprint 2). An item with `questionType: 'multiple_choice'` has two more fields, and the other three types are unchanged:

| Field | Type | Level for a student |
|---|---|---|
| `response.selectedPositions` | integer[]: positions of all ticked options, ascending; empty = no answer (`selectedPosition` and `textAnswer` are null) | Responses |
| `correctPositions` | integer[]: positions of all correct options of the marking version, ascending (`correctPosition` is null, `acceptedAnswers` is empty) | Answers |

**AttemptResultDetail** (lecturer): `{ attemptId, attemptNo, attemptStatus, startedAt, finalizedAt, student: { id, studentCode, fullName }, assessment: { id, title, classId }, maxTotal, counts, replaced, versions: ResultSummary[] (newest first), items: ResultItem[] }`. For a cancelled attempt `attemptStatus` is `cancelled` and `counts` is false; `versions` and `items` are still returned, as a record for the lecturer.

**MyResultSummary** (student): `{ attemptId, attemptNo, cancelled: boolean, class: { id, classCode }, assessment: { id, title, kind }, versionNo, totalMarks: number | null, maxTotal, publishedAt, corrected: boolean, counts: boolean }`

**MyResultDetail** (student): MyResultSummary plus `level: 'marks' | 'responses' | 'answers'`, `responsesReleasedAt`, `answersReleasedAt`, `history: [{ versionNo, totalMarks, publishedAt, changeReason }]` (published versions, newest first; empty when `cancelled`), `items: ResultItem[]` (empty when `cancelled`)

**PublishOutcome**: `{ publishedCount: integer, publishedAt: string | null }`

**ReleaseState**: `{ id, responsesReleasedAt: string | null, answersReleasedAt: string | null }`

## Review and publication (`ResultsController`)

| Method and path | Who | Request | Success | Errors |
|---|---|---|---|---|
| GET `/api/classes/:classId/results` | Lecturer of the class | none | 200 AssessmentResultsOverview[], one per assessment of the class that is published or was cancelled after its publication (an assessment that never was published is left out), ordered by `openAt` descending; not paginated | 403 `not_allowed` |
| GET `/api/assessments/:assessmentId/results` | Lecturer of the class | Query: `page`, `limit` | 200 AttemptResultRow[], ordered by `studentCode` then `attemptNo`; `meta` | 403 `not_allowed` |
| GET `/api/attempts/:attemptId/result` | Lecturer of the class | none | 200 AttemptResultDetail | 403 `not_allowed` |
| POST `/api/assessments/:assessmentId/results/publish` | Responsible lecturer | no body | 200 PublishOutcome. Publishes the current, unpublished result of every submitted attempt of the assessment; `publishedCount` 0 when there was nothing to publish | 403 `not_allowed`; 409 `assessment_not_published` ("Only the results of a published assessment can be published."); 409 `class_closed` ("The class is closed. It is read-only.") |
| GET `/api/classes/:classId/results/export` | Responsible lecturer | none | 200 file, content type `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, header `Content-Disposition: attachment; filename="results-<class code>-<YYYYMMDD>.xlsx"` (the date is the date of the database time in the time zone `Asia/Ho_Chi_Minh` (plan review of 9 Dec 2026)); not wrapped in the envelope | 403 `not_allowed` (as an envelope) |

Notes:

- A successful publication with `publishedCount` greater than 0 creates one notification `result_published` for each student with a newly published result and one audit entry `result.publish`.
- There is no endpoint that withdraws a publication, publishes a single result, or marks a result as reviewed.
- The result of a cancelled attempt is never published, also when it was graded before the cancellation.
- The publication takes only an assessment whose `status` is `published`. An assessment that was cancelled after students had submitted, by hand or because its replacement was published (US-3.8), answers 409 `assessment_not_published` and nothing is published, nobody is notified and no audit entry is written (decided 5 Dec 2026, G4; plan.md, open question 15). Its results stay readable for the lecturers of the class through the three GET endpoints above, and results published before the cancellation stay visible to their students through `GET /api/me/results` (a publication is never withdrawn). The overview carries `assessment.status`, so the page offers no publication or release for a cancelled assessment.
- When the assessment is not published and the class is closed, `assessment_not_published` is answered.
- `class_closed` is the code that the roster import and the materials already answer for a closed class (decided 5 Dec 2026, G26; plan.md, open question 17).

Workbook of the export: sheet "Results"; row 1: "Student code", "Full name", "E-mail", "Enrollment status", then one column per assessment of the class with status `published`, ordered by `openAt` then title, headed "<title> (max <maxTotal>)"; one row per enrollment of the class ordered by student code; a score cell holds the student's published selected score as a number or is empty. The selected score is the one of `counts` above, taken over published results only: for a practice assessment the highest published score. A cancelled attempt gives no score; when it was the student's only attempt the cell is empty.

## Own results (`ResultsController`)

| Method and path | Who | Request | Success | Errors |
|---|---|---|---|---|
| GET `/api/me/results` | Student | Query: `classId` (UUID, optional), `page`, `limit` | 200 MyResultSummary[]: the caller's attempts that have a published result, ordered by `publishedAt` descending; `meta` | 403 `not_allowed` (no Student role) |
| GET `/api/me/results/:attemptId` | Owner student | none | 200 MyResultDetail at the level allowed by the releases | 403 `not_allowed` (foreign, unknown, or not published) |

Notes:

- Both endpoints answer for the caller only; no parameter names another student.
- `totalMarks`, `items` and `history` come from published versions only. For a cancelled attempt `cancelled` is true, `totalMarks` is null, `counts` is false, and `items` and `history` are empty. A cancelled attempt is listed only when its result had been published before the cancellation.
- `counts` uses published results only: of several published attempts of a practice assessment the one with the highest total has `counts: true`.
- At the level `marks` no mark per question is returned; `awardedMark` appears at the level `answers` only.

Example of `GET /api/me/results/:attemptId` at level `marks`:

```json
{
  "success": true,
  "data": {
    "attemptId": "0193…", "attemptNo": 1, "cancelled": false,
    "class": { "id": "0192…", "classCode": "SE101-A" },
    "assessment": { "id": "0193…", "title": "Week 2 test", "kind": "assessed" },
    "versionNo": 1, "totalMarks": 7, "maxTotal": 10,
    "publishedAt": "2026-12-08T03:12:44.101Z", "corrected": false, "counts": true,
    "level": "marks", "responsesReleasedAt": null, "answersReleasedAt": null,
    "history": [ { "versionNo": 1, "totalMarks": 7, "publishedAt": "2026-12-08T03:12:44.101Z", "changeReason": null } ],
    "items": [
      { "assessmentItemId": "0193…", "position": 1, "maxMark": 4 },
      { "assessmentItemId": "0193…", "position": 2, "maxMark": 3 },
      { "assessmentItemId": "0193…", "position": 3, "maxMark": 3 }
    ]
  },
  "error": null
}
```

## Releases (`AssessmentReleaseController`, module `assessments`)

| Method and path | Who | Request | Success | Errors |
|---|---|---|---|---|
| POST `/api/assessments/:assessmentId/release-responses` | Responsible lecturer | no body | 200 ReleaseState; unchanged when the responses were already released | 403 `not_allowed`; 409 `assessment_not_published`; 409 `class_closed` |
| POST `/api/assessments/:assessmentId/release-answers` | Responsible lecturer | no body | 200 ReleaseState; unchanged when the answers were already released | 403 `not_allowed`; 409 `assessment_not_published`; 409 `class_closed`; 409 `ck_assessments_answers_after_close` (assessed, before the closing time); 409 `assessments_answers_sittings_open` (assessed, an attempt in progress or a make-up sitting not ended) |

Notes:

- Each first release writes one audit entry (`assessment.release_responses`, `assessment.release_answers`). No release creates a notification (decided 14 Nov 2026, D5).
- There is no endpoint that takes a release back.
- `assessment_not_published` ("Only a published assessment can release responses or answers.") is a new code of this feature; it is also the answer for a cancelled assessment (decided 5 Dec 2026, G4; plan.md, open question 15). The publication of results answers the same code with its own message (above).
- After the answers of an assessed assessment are released, the database refuses the start of a new attempt of it (`attempts_answers_released`, an error of feature 007).
