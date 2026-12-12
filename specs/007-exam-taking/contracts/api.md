# API Contract: Exam taking

Conventions (prefix `/api`, envelope, status codes, pagination) are in `specs/README.md`. Sessions, roles, CSRF and the common answers 401 `unauthenticated`, 403 `csrf_token_invalid`, 403 `password_change_required` and 400 `validation_failed` come from features 001 and 002 and are not repeated per endpoint. A business rule answers 409 with the rule id as `error.code`.

Who may call:

- **Student**: the user holds the role STUDENT. All endpoints of this feature require it; anyone else gets 403 `not_allowed`.
- **Student of the attempt**: the attempt belongs to an enrollment of the caller (whatever the status of that enrollment). Otherwise 403 `not_allowed`, also when the attempt does not exist.
- **Assessment visible to the student**: the assessment is published (or was published and is now cancelled) and the caller has an enrollment in its class. Otherwise 403 `not_allowed`: the same answer for a draft, an assessment of another class and a made-up id.

No answer of this feature ever contains `isCorrect`, the number of correct options, accepted answers, matching rules or feedback, nor the `position` the lecturer gave to a question or an option.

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
| `attemptsAllowed` | integer | `max_attempts` + extra-attempt exceptions of this student. `max_attempts` is 1 for a midterm or final exam and the number set by the lecturer for a practice assessment (feature 006; decided 14 Nov 2026, C7) |
| `attemptsUsed` | integer | attempts ever started, whatever their state |
| `attemptsLeft` | integer | `attemptsAllowed − attemptsUsed`, not below 0 |
| `state` | `'upcoming' \| 'open' \| 'closed'` | by the server time: before `openAt`, in `[openAt, closeAt)`, after; `open` also while `makeupUntil` is set (feature 010, T065) |
| `makeupUntil` | string \| null | the end of the caller's `extra_attempt` window that contains the server time; null when the caller has no such window (feature 010, T065) |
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
    { "itemId": "…", "maxMark": 2, "questionType": "fill_blank",
      "prompt": "The Scrum event held every working day is the daily ____.", "options": [] },
    { "itemId": "…", "maxMark": 2, "questionType": "single_choice",
      "prompt": "Which process model …?",
      "options": [ { "id": "…", "content": "Incremental development" }, { "id": "…", "content": "Waterfall" } ] }
  ],
  "responses": [
    { "itemId": "…", "selectedOptionId": "…", "textAnswer": null, "revision": 3, "savedAt": "2026-12-01T01:02:40.100Z" }
  ]
}
```

`responses` holds one entry per question that was ever saved; a question without an entry is unanswered with revision 0. `serverNow` and `deadlineAt` are the only times the client may use for the countdown.

**Order** (decided 14 Nov 2026, C18). `items`, and `options` inside each item, arrive in the order of this attempt, and the client shows them exactly in that order, numbering the questions 1, 2, 3 … by their place in the array. The order is the same on every read of the same attempt and differs between attempts. Rule (plan D10): `items` ascending by the SHA-256 hex digest of `"<attempt id>:<item id>"`; the options of a `single_choice` question ascending by the SHA-256 hex digest of `"<attempt id>:<item id>:<option id>"`; the two options of a `true_false` question in the lecturer's order. Items and options carry no `position`. A save names the option by its `id`, so the order has no effect on what is stored.

`questionType` is `'single_choice' | 'true_false' | 'fill_blank'`. The fourth value `'multiple_choice'` exists only after SCR-1; see "Multiple-answers questions" at the end.

**AttemptConfirmation** (attempt not in progress): `{ attempt: { id, attemptNo, status: 'submitted' | 'auto_submitted' | 'cancelled', startedAt, deadlineAt, finalizedAt }, serverNow, assessment: { id, title, status: 'published' | 'cancelled' }, answeredCount, itemCount }`. No items, no responses. When `assessment.status` is `cancelled`, the screen adds "This assessment was cancelled."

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
| GET `/api/me/assessments` | Student | Query: `classId` (UUID, optional), `page`, `limit` | 200 StudentAssessment[]: published assessments of the classes in which the caller has an active enrollment, plus any published assessment on which the caller has an attempt in progress; a cancelled assessment is never listed; ordered by `openAt`; `meta` | – |
| GET `/api/me/assessments/:assessmentId` | Student, assessment listed for the caller by the rule above | – | 200 StudentAssessment | 403 |
| POST `/api/assessments/:assessmentId/attempts` | Student, assessment visible to the student | none | 201 `{ resumed: false, …AttemptView }` when a new attempt was started; 200 `{ resumed: true, …AttemptView }` when an attempt in progress was opened | 403; 409 `attempts_window`; 409 `attempts_limit`; 409 `attempts_active_enrollment`; 409 `attempts_class_active`; 409 `attempts_published_assessment` (cancelled, also when the caller had an attempt in progress on it: that attempt is not resumed); 409 `attempts_answers_released`; 409 `attempt_conflict_of_interest`; 409 `attempt_start_conflict` |
| GET `/api/attempts/:attemptId` | Student of the attempt | – | 200 AttemptView when `in_progress` (also when its deadline has just passed and it is not yet finalized: `serverNow` is then not before `deadlineAt`); 200 AttemptConfirmation otherwise. An attempt in progress whose assessment is cancelled is set to `cancelled` by this request and answered as AttemptConfirmation | 403 |
| PUT `/api/attempts/:attemptId/responses/:itemId` | Student of the attempt | Body: `revision` (integer 1 to 2,147,483,647), `selectedOptionId` (UUID \| null), `textAnswer` (string of at most 1,000 characters \| null); at most one of the two answers is not null; both null = unanswered | 200 SaveResult | 403; 400; 409 `responses_attempt_open` (finalized, or the deadline has passed: nothing stored); 409 `attempt_assessment_cancelled` (the assessment was cancelled: nothing stored); 409 `responses_item_in_assessment`; 409 `responses_option_in_version`; 409 `responses_text_for_fill_blank` |
| POST `/api/attempts/:attemptId/submit` | Student of the attempt | none | 200 AttemptConfirmation. The first call finalizes the attempt (`submitted`, or `auto_submitted` when the deadline has passed); every later call returns the same confirmation and changes nothing. When the assessment was cancelled while the attempt was in progress, nothing is submitted: the attempt is `cancelled` and the confirmation says so | 403 |

## How the client must read the answers of a save

| Answer | Meaning | Status on screen |
|---|---|---|
| 200, `applied: true` | stored | "Saved" (unless a newer change of the same question is waiting) |
| 200, `applied: false`, `revision` equals the one sent and the answer equals the one sent | the same save had already arrived | "Saved" |
| 200, `applied: false`, otherwise | the server holds another answer (other tab or device) | send again with `revision` = returned revision + 1; "Saving" |
| 409 `responses_attempt_open` | attempt closed | "Not saved"; stop retrying; reload the attempt |
| 409 `attempt_assessment_cancelled` | the assessment was cancelled | "Not saved"; stop retrying; reload the attempt (it then shows "This assessment was cancelled.") |
| no answer, time-out, 5xx, 429 | unknown whether stored | "Not saved"; retry with the same revision |
| 401 | session ended | "Not saved"; sign-in page (feature 002) |
| other 4xx | refused | "Not saved"; no retry; show the message |

## No endpoint: automatic submission

`AttemptsService.finalizeOverdueAttempts()` is called by `AutoSubmitJob` every `AUTO_SUBMIT_INTERVAL_MS` (default 30,000 ms; first run at the start of the API). It finalizes every attempt in progress whose `deadline_at` has passed as `auto_submitted` and writes the same notification as a manual submission. It has no HTTP endpoint.

## No endpoint: attempts of a cancelled assessment

Before each run of the automatic submission, the same job calls `AttemptsService.cancelAttemptsOfCancelledAssessments()`: every attempt in progress whose assessment has `status` `cancelled` becomes `cancelled` (decided 14 Nov 2026, C9). The same change is made for one attempt at once when its student calls `GET /api/attempts/:attemptId`, the save or the submit endpoint. It writes no notification and no audit row, and it keeps the saved responses. The cancel endpoint itself is feature 006 (`POST /api/assessments/:assessmentId/cancel`); this feature only reads `assessments.status`.

## Side effects other features rely on

- Each finalization writes one notification for the student: `event_type` `submission_confirmed`, `entity_type` `attempt`, `entity_id` = attempt id, `payload` `{ title, classId, assessmentId, submittedAt, automatic }`, `actor_id` = the student (endpoint) or NULL (job). Feature 011 shows it; this is the call its plan (D4) describes.
- A finalized attempt (`submitted` or `auto_submitted`) without a result is the work list of feature 008.
- An attempt finalized (`submitted` or `auto_submitted`) while its enrollment was not active writes the audit row `attempt.finalized_enrollment_inactive` and a notification to the responsible lecturer. This is the only audit row of this feature.
- After an assessment is cancelled (feature 006), each of its attempts in progress becomes `cancelled` within one job interval (30 seconds by default) or at its student's next request: no result (feature 008 does not grade it), no `submission_confirmed` notification, no audit row; the attempt still counts as used. Attempts that were `submitted` or `auto_submitted` before stay as they are.
- The order in which a student saw the questions and options is not stored. Features 006 and 009 show `assessment_items.position` and `question_options.position`.

## Multiple-answers questions (after SCR-1, merged on 28 Nov 2026)

Status on 1 Dec 2026: SCR-1 is merged into `main` (28 Nov 2026, pull request #27). The text of this section is kept as it was written before the merge.

Valid only after the schema change request SCR-1 of `specs/005-question-bank/plan.md` is merged (plan D12, tasks T065 to T069). Until then no request or answer of this feature contains the fields below, and `questionType` never is `multiple_choice`.

- AttemptView: an item may have `questionType: 'multiple_choice'`; its `options` are shuffled like those of a single-choice question. Each entry of `responses` gets `selectedOptionIds` (UUID[]): the ticked options; `[]` for the other question types and when nothing is ticked.
- `PUT /api/attempts/:attemptId/responses/:itemId`: the body may carry `selectedOptionIds` (array of at most 5 distinct UUIDs, or null) in place of `selectedOptionId` and `textAnswer`; at most one of the three is set (400 otherwise); an empty array means unanswered. The set replaces the stored set when the revision is higher; otherwise nothing changes and the answer is `applied: false` with the stored set.
- SaveResult gets `selectedOptionIds`. The client treats two answers of this form as equal when they hold the same ids, in any order.
- Errors, in addition to those of the save above (ids as proposed in SCR-1 on 23 Nov 2026): 409 `response_options_multiple_choice_only` (`selectedOptionIds` for a question of another type), 409 `response_options_option_in_version` (an option of another question), 409 `responses_option_in_version` (`selectedOptionId` for a multiple-answers question), 409 `response_options_attempt_open` (the time ran out during the save).
- AttemptConfirmation: `answeredCount` counts a multiple-answers question when at least one option is ticked.
