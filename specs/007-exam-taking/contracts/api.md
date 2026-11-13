# API Contract: Exam taking

Conventions (prefix `/api`, envelope, status codes, pagination) are in `specs/README.md`. Sessions, roles, CSRF and the common answers 401 `unauthenticated`, 403 `csrf_token_invalid`, 403 `password_change_required` and 400 `validation_failed` come from features 001 and 002 and are not repeated per endpoint. A business rule answers 409 with the rule id as `error.code`.

Who may call:

- **Student**: the user holds the role STUDENT. All endpoints of this feature require it; anyone else gets 403 `not_allowed`.
- **Student of the attempt**: the attempt belongs to an enrollment of the caller (whatever the status of that enrollment). Otherwise 403 `not_allowed`, also when the attempt does not exist.
- **Assessment visible to the student**: the assessment is published (or was published and is now cancelled) and the caller has an enrollment in its class. Otherwise 403 `not_allowed`: the same answer for a draft, an assessment of another class and a made-up id.

No answer of this feature ever contains `isCorrect`, accepted answers, matching rules or feedback.

## Shared objects

**StudentAssessment**:

| Field | Type | Notes |
|---|---|---|
| `id`, `title` | | |
| `instructions` | string \| null | |
| `class` | `{ id, classCode, courseTitle }` | |
| `kind`, `purpose` | as feature 006 | |
| `openAt`, `closeAt` | string | ISO 8601 |
| `durationMinutes` | integer | |
| `scorePolicy` | `'highest' \| 'latest'` | |
| `attemptsAllowed` | integer | `max_attempts` + extra-attempt exceptions of this student |
| `attemptsUsed` | integer | attempts ever started, whatever their state |
| `attemptsLeft` | integer | `attemptsAllowed − attemptsUsed`, not below 0 |
| `state` | `'upcoming' \| 'open' \| 'closed'` | by the server time: before `openAt`, in `[openAt, closeAt)`, after |
| `inProgressAttempt` | `{ id, attemptNo, deadlineAt } \| null` | |
| `lastAttempt` | `{ id, attemptNo, status, finalizedAt } \| null` | the newest finalized attempt |

**AttemptView** (attempt in progress):

```json
{
  "attempt": { "id": "…", "attemptNo": 1, "status": "in_progress",
               "startedAt": "2026-12-01T01:00:00.000Z", "deadlineAt": "2026-12-01T01:20:00.000Z" },
  "serverNow": "2026-12-01T01:03:12.345Z",
  "assessment": { "id": "…", "title": "Week 3 quiz", "instructions": null },
  "items": [
    { "itemId": "…", "position": 1, "maxMark": 2, "questionType": "single_choice",
      "prompt": "Which process model …?",
      "options": [ { "id": "…", "position": 1, "content": "Waterfall" }, { "id": "…", "position": 2, "content": "Incremental development" } ] },
    { "itemId": "…", "position": 3, "maxMark": 2, "questionType": "fill_blank",
      "prompt": "The Scrum event held every working day is the daily ____.", "options": [] }
  ],
  "responses": [
    { "itemId": "…", "selectedOptionId": "…", "textAnswer": null, "revision": 3, "savedAt": "2026-12-01T01:02:40.100Z" }
  ]
}
```

`responses` holds one entry per question that was ever saved; a question without an entry is unanswered with revision 0. `serverNow` and `deadlineAt` are the only times the client may use for the countdown.

**AttemptConfirmation** (attempt not in progress): `{ attempt: { id, attemptNo, status: 'submitted' | 'auto_submitted' | 'cancelled', startedAt, deadlineAt, finalizedAt }, serverNow, assessment: { id, title }, answeredCount, itemCount }`. No items, no responses.

**SaveResult**:

| Field | Type | Notes |
|---|---|---|
| `itemId` | UUID | |
| `applied` | boolean | true: this request was stored. false: the stored revision was equal or higher, nothing changed |
| `revision` | integer | the revision the server holds now |
| `selectedOptionId`, `textAnswer` | | the answer the server holds now |
| `savedAt` | string | time of the stored save, by the server clock |
| `deadlineAt`, `serverNow` | string | for the countdown |

## Endpoints (`AttemptsController`)

| Method and path | Who | Request | Success | Errors |
|---|---|---|---|---|
| GET `/api/me/assessments` | Student | Query: `classId` (UUID, optional), `page`, `limit` | 200 StudentAssessment[]: published assessments of the classes in which the caller has an active enrollment, plus any assessment on which the caller has an attempt in progress; ordered by `openAt`; `meta` | – |
| GET `/api/me/assessments/:assessmentId` | Student, assessment listed for the caller by the rule above | – | 200 StudentAssessment | 403 |
| POST `/api/assessments/:assessmentId/attempts` | Student, assessment visible to the student | none | 201 `{ resumed: false, …AttemptView }` when a new attempt was started; 200 `{ resumed: true, …AttemptView }` when an attempt in progress was opened | 403; 409 `attempts_window`; 409 `attempts_limit`; 409 `attempts_active_enrollment`; 409 `attempts_class_active`; 409 `attempts_published_assessment` (cancelled); 409 `attempts_answers_released`; 409 `attempt_conflict_of_interest`; 409 `attempt_start_conflict` |
| GET `/api/attempts/:attemptId` | Student of the attempt | – | 200 AttemptView when `in_progress` (also when its deadline has just passed and it is not yet finalized: `serverNow` is then not before `deadlineAt`); 200 AttemptConfirmation otherwise | 403 |
| PUT `/api/attempts/:attemptId/responses/:itemId` | Student of the attempt | Body: `revision` (integer 1 to 2,147,483,647), `selectedOptionId` (UUID \| null), `textAnswer` (string of at most 1,000 characters \| null); at most one of the two answers is not null; both null = unanswered | 200 SaveResult | 403; 400; 409 `responses_attempt_open` (finalized, or the deadline has passed: nothing stored); 409 `responses_item_in_assessment`; 409 `responses_option_in_version`; 409 `responses_text_for_fill_blank` |
| POST `/api/attempts/:attemptId/submit` | Student of the attempt | none | 200 AttemptConfirmation. The first call finalizes the attempt (`submitted`, or `auto_submitted` when the deadline has passed); every later call returns the same confirmation and changes nothing | 403 |

## How the client must read the answers of a save

| Answer | Meaning | Status on screen |
|---|---|---|
| 200, `applied: true` | stored | "Saved" (unless a newer change of the same question is waiting) |
| 200, `applied: false`, `revision` equals the one sent and the answer equals the one sent | the same save had already arrived | "Saved" |
| 200, `applied: false`, otherwise | the server holds another answer (other tab or device) | send again with `revision` = returned revision + 1; "Saving" |
| 409 `responses_attempt_open` | attempt closed | "Not saved"; stop retrying; reload the attempt |
| no answer, time-out, 5xx, 429 | unknown whether stored | "Not saved"; retry with the same revision |
| 401 | session ended | "Not saved"; sign-in page (feature 002) |
| other 4xx | refused | "Not saved"; no retry; show the message |

## No endpoint: automatic submission

`AttemptsService.finalizeOverdueAttempts()` is called by `AutoSubmitJob` every `AUTO_SUBMIT_INTERVAL_MS` (default 30,000 ms; first run at the start of the API). It finalizes every attempt in progress whose `deadline_at` has passed as `auto_submitted` and writes the same notification as a manual submission. It has no HTTP endpoint.

## Side effects other features rely on

- Each finalization writes one notification for the student: `event_type` `submission_confirmed`, `entity_type` `attempt`, `entity_id` = attempt id, `payload` `{ title, classId, assessmentId, submittedAt, automatic }`, `actor_id` = the student (endpoint) or NULL (job). Feature 011 shows it; this is the call its plan (D4) describes.
- A finalized attempt (`submitted` or `auto_submitted`) without a result is the work list of feature 008.
- An attempt finalized while its enrollment was not active writes the audit row `attempt.finalized_enrollment_inactive` and a notification to the responsible lecturer.
