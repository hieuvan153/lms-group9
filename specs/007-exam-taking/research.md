# Research: Exam taking

Only decisions that had a real alternative. No new library is needed.

## R1. Raw SQL statements for the four state changes

- **Decision**: start, save, submit and auto-submit are four hand-written statements (`attempt-statements.ts`, plan S1 to S4), run with `$queryRaw`.
- **Rationale**: each must be one atomic statement whose result tells the service what happened: `INSERT … SELECT max + 1 … RETURNING`, `INSERT … ON CONFLICT … DO UPDATE … WHERE … RETURNING`, `UPDATE … WHERE status = 'in_progress' RETURNING`, `UPDATE … FROM (SELECT … FOR UPDATE SKIP LOCKED)`. The Database Design gives these statements and warns that Prisma's `upsert` returns nothing usable for an old revision and `update` throws, so "ignored" cannot be told from "failed". Values set by triggers (`started_at`, `deadline_at`, `saved_at`, `finalized_at`) must be read back with `RETURNING`.
- **Alternatives considered**: Prisma model methods with a read before the write: two statements per change, and the gap between them is exactly where the races live.
- Added 14 Nov 2026: the fifth statement S5 (cancel the attempts in progress of a cancelled assessment, R11) and, after SCR-1, S6 (the ticked options of a multiple-answers question) are written the same way, in the same file.

## R2. The service does not pre-check what the database decides

- **Decision**: no `checkEligibility()` before the insert of an attempt; the rule id raised by `attempts_guard` becomes the answer.
- **Rationale**: Constitution II. A pre-check would have to repeat the window rule, the make-up window of extra-attempt exceptions, the attempt limit including exceptions, the enrollment and class state and "answers released", and could still be overtaken by a parallel change. The trigger checks them under row locks. One message per rule id in `rule-messages.ts` gives the student the reason.
- **Alternatives considered**: pre-check for friendlier messages (Sequence 5): the messages are equally friendly through the rule ids, without a second implementation.

## R3. Revision numbers come from the client, per question

- **Decision**: the browser numbers each change of an answer (stored revision + 1); the server stores a save only when its revision is higher.
- **Rationale**: this is the mechanism of the schema (`responses.revision`, rule R8). It makes saves idempotent (a retry with the same revision is stored once) and order-independent (a late old request is ignored) without any server state. Two tabs are handled by one extra rule in the client: when the server holds another answer with an equal or higher revision, the tab that has just been changed sends again with the server's revision + 1.
- **Alternatives considered**: server-side sequence or timestamps: the arrival order would decide, so an old request that arrives late would win; version check with an error on mismatch (optimistic locking): turns the normal retry into an error path.

## R4. Timer by `setInterval` inside the API process

- **Decision**: `AutoSubmitJob` starts a `setInterval` of 30 seconds (setting `AUTO_SUBMIT_INTERVAL_MS`), with a flag against overlapping runs.
- **Rationale**: the architecture names "a timer inside the API process". One timer needs no library. `FOR UPDATE SKIP LOCKED` makes parallel runs harmless, so a second API process would need no coordination.
- **Alternatives considered**: `@nestjs/schedule`: a new dependency for one interval (Constitution III asks to justify each); a database job (`pg_cron`): an extension the image does not have; a queue with delayed jobs per attempt: forbidden without a measured need, and deadlines can change.

## R5. Finalization does not grade; feature 008 sweeps

- **Decision**: `attempts` finalizes; `results` (feature 008) grades finalized attempts without a result from its own timer.
- **Rationale**: Architecture 3.3 forbids `attempts` → `results`. Separating the two also keeps a grading fault from blocking a submission, and gives retry after a crash for free ("finalized and no result" is the work list).
- **Alternatives considered**: (a) call `GradingService` from `AttemptsService` as Sequence 5 draws: breaks the dependency rule. (b) A callback that `results` registers in `attempts` and that runs inside the finalization transaction: keeps the import direction but lets a grading error roll back the submission. (c) The same callback after the commit: an attempt finalized just before a crash would stay ungraded, so a sweep would be needed anyway.

## R6. A late manual submission is recorded as "submitted automatically"

- **Decision**: S3 sets `auto_submitted` when the statement time is at or after the deadline, `submitted` otherwise.
- **Rationale**: the database accepts a manual submission at any time while the attempt is in progress, and accepts `auto_submitted` only at or after the deadline. Choosing the state inside the statement with the same clock keeps the label truthful (the time was over) and can never trip the trigger. It also lets the exam screen call the same endpoint when its countdown ends, which finalizes at once instead of waiting up to 30 seconds for the job.
- **Alternatives considered**: always `submitted` for a manual call: an attempt could show "submitted" with a finalization time after its deadline.

## R7. A reload opens the attempt by its id

- **Decision**: the exam page lives at `/attempts/:attemptId` and loads `GET /api/attempts/:attemptId`; "start or resume" is called only from the list.
- **Rationale**: after a reload at the wrong moment (the attempt was just finalized), calling "start or resume" would start the next attempt without the student asking for it.
- **Alternatives considered**: one endpoint for both (Sequence 5 has only `startOrResume`): simpler by one endpoint, but with that surprise.

## R8. No copy of answers in the browser's storage

- **Decision**: unsaved answers live only in the page's memory.
- **Rationale**: BR7 defines "saved" as "confirmed by the server"; a second store in the browser would need its own rules for conflicts with the server and would leave exam answers on shared computers. The status "Not saved", automatic retries and the warning before leaving cover the need.
- **Alternatives considered**: `localStorage` draft per attempt: more recovery after a crash of the browser, at the cost above; not asked for by any story.

## R9. Load test with k6 and its own fixture

- **Decision**: `backend/scripts/load-fixture.ts` creates one class with 30 student accounts with local passwords and a published 20-question assessment; `e2e/load/exam-autosave.js` signs each virtual student in and replays an attempt.
- **Rationale**: NFR1 is "checked with a load test with 30 virtual users"; k6 is the tool named by the constitution. The seed has three students, so a fixture is needed; it uses test accounts (`ALLOW_TEST_ACCOUNTS=true`) so that no Microsoft sign-in is involved.
- **Alternatives considered**: Playwright with 30 browsers: heavy and measures the laptop, not the API.

## R10. The shuffled order is derived from the attempt id, in the API (decision of 14 Nov 2026, C18)

- **Decision**: `buildAttemptView` orders the questions by the SHA-256 digest of "attempt id : item id" and the options of a single-choice question by the digest of "attempt id : item id : option id" (plan D10). Nothing is stored; the view carries no `position`.
- **Rationale**: the order must be fixed per attempt and survive a reload, another device and a restart, and the database has no place to store it. A value computed from ids that never change has all three properties without a schema change. Computing it in the API means the lecturer's order is not sent. Sorting by a digest needs no random generator and gives the same result whatever order the rows are read in, so a test can recompute it.
- **Alternatives considered**: (a) store the order per attempt (a column or a table): a schema change for something that can be computed. (b) Shuffle in the client with a seed: the client would receive the lecturer's order, and every client version would have to produce the same permutation. (c) A new random order at every load: the questions would move after a reload. (d) A seeded generator with a Fisher–Yates shuffle on the server: works, but the generator must be written or pinned and its result depends on the order of the input rows. (e) A per-assessment switch for the lecturer: no column for it, and the answer does not ask for one.

## R11. Attempts of a cancelled assessment are cancelled by this module, on the next request and by the job (decision of 14 Nov 2026, C9)

- **Decision**: one statement (S5) sets attempts in progress of cancelled assessments to `cancelled`. `findOwnAttempt` runs it for one attempt when its student next calls the API, and `AutoSubmitJob` runs it for all before each automatic submission. A save is refused by an application check on `assessments.status` (plan D11).
- **Rationale**: the database refuses a start on a cancelled assessment but not a save or a submission of a running attempt (`trg_responses_guard` and `trg_attempts_guard` do not read the assessment after the start), so something must act. Module `assessments` (feature 006) may not depend on `attempts`, so it cannot cancel them in its own transaction. Running S5 on the student's request makes the attempt row itself final at once, so every existing path (confirmation, refusal of saves by `responses_attempt_open`, "submit finds nothing in progress") applies unchanged; the job covers students who are not on the page.
- **Alternatives considered**: (a) feature 006 updates `attempts` in the cancel transaction: breaks the dependency rule of Architecture 3.3. (b) A database trigger on `assessments` that cancels the attempts: a database change, not made by a feature; possible later, and then S5 finds nothing to do. (c) The job alone: for up to 30 seconds the exam screen would still show the questions and a submission would be accepted. (d) Only an application check, the attempt row stays `in_progress` until the job: the API would have to report a state that the row does not have.
