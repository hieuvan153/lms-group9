# Research: Automatic grading

Only decisions that had a real alternative. No new library is needed.

## R1. A sweep in `results` triggers grading, not the submission

- **Decision**: `GradingJob` calls `GradingService.gradePending()` every 10 seconds; it grades the finalized attempts that have no result.
- **Rationale**: (1) Architecture 3.3 forbids `attempts` → `results`, so the call drawn in Sequence 5 cannot be written without breaking the module rule. (2) A grading fault must not undo or block a submission (BR7; the top promise to the student). (3) The work list "finalized without result" needs no extra table and makes retry after a fault or a crash automatic. (4) `uq_results_version` makes a repeated run harmless.
- **Alternatives considered**: (a) Direct call inside the submission transaction, as the Database Design sketches ("grade and create results version 1 in the same transaction"): atomic, but breaks the module rule and couples submission to grading. (b) A callback that `results` registers on `AttemptsService`: keeps the import direction, but in the same transaction it has problem (2), and after the commit it loses attempts on a crash, so a sweep is needed anyway. (c) A queue: forbidden without a measured need (Constitution III).
- **Cost**: a result appears up to about 10 seconds after the submission instead of at once. Nobody sees results before the lecturer publishes them (BR10), so this delay is not visible to users.

## R2. Marks are computed in TypeScript, not in SQL

- **Decision**: pure functions in `grading.rules.ts` compute each mark from data read in four queries.
- **Rationale**: the fill-in-the-blank matching (canonical accents, trim and collapse, case) is easier to read and to test exhaustively as functions (NFR11: every business rule has an automated test); the same functions serve the regrade of feature 010.
- **Alternatives considered**: one `INSERT … SELECT` that grades in SQL: fewer round trips, but the text rules would live in SQL expressions that are harder to test, and Unicode normalization would depend on the database build.

## R3. Decimal arithmetic with the `Decimal` type of Prisma

- **Decision**: marks stay `Decimal` from read to write; the total is a `Decimal` sum.
- **Rationale**: `max_mark` is `numeric(6,2)`; JavaScript numbers would make `0.1 + 0.2` differ from `0.3` and the deferred rule `results_marks_consistent` compares the total with the exact sum.
- **Alternatives considered**: let the database compute the total in the insert (`SELECT sum(...)`): possible, but the marks are already in memory and one type end to end is simpler.

## R4. Text comparison

- **Decision**: always `normalize('NFC')`; when "ignore extra spaces" is on, `trim()` and collapse `/\s+/` to one space; when "match case" is off, `toLowerCase()`. Both the typed text and each accepted answer go through the same steps.
- **Rationale**: BR8 names "the question's case and whitespace rules" without defining them; these are the plain readings of `case_sensitive` and `normalize_whitespace`. NFC is needed because Vietnamese text can be typed precomposed or with combining marks; the two look identical and must match. `toLowerCase()` does not depend on the server's locale (unlike `toLocaleLowerCase()`).
- **Alternatives considered**: `localeCompare` with sensitivity options: would also ignore accents in some modes, which changes the meaning of an answer in Vietnamese; removing all spaces: would make "dailyscrum" equal "daily scrum".

## R5. Interval of 10 seconds

- **Decision**: `GRADING_INTERVAL_MS` defaults to 10,000.
- **Rationale**: FR-016 asks for a result within 60 seconds (30 seconds until 22 Nov 2026); 10 seconds leaves room for a busy tick. The query is cheap, so a shorter interval than the 30 seconds of the automatic submission costs nothing.
- **Alternatives considered**: one shared timer for automatic submission and grading: would make `attempts` and `results` share a class; two 15-line jobs are simpler than one shared scheduler.

## R6. No endpoint in this feature

- **Decision**: no controller.
- **Rationale**: US-5.1 is satisfied by the stored result; reading results is US-5.2 (feature 009) and a result list here would duplicate that feature's endpoint.
- **Alternatives considered**: a minimal lecturer endpoint for the Sprint 2 demo, or pulling the result list of feature 009 forward: not chosen. Decided 14 Nov 2026 (C22): the review shows the result rows with the queries of quickstart.md.

## R7. "Cancelled" is derived from the attempt, not written into `results` (decided 14 Nov 2026, E1)

- **Decision**: no code writes `results.status = 'cancelled'`. Grading skips cancelled attempts and does nothing when an attempt is cancelled after grading; the readers of module `results` treat the result of an attempt with `attempts.status = 'cancelled'` as not counting.
- **Rationale**: `results` may read `attempts` (Architecture 3.3), so the information is already where it is needed, in one place. A result row cannot be updated (`results_immutable` covers `status`), so "setting the state" would mean adding a version without a total for every cancelled attempt, which no screen needs. The score views already count only attempts that are `submitted` or `auto_submitted`.
- **Alternatives considered**: (b) a job in `results` that adds a `cancelled` version for each cancelled attempt: one more job and one more row that only repeats `attempts.status`. (c) let `attempts` call `results` at the cancellation: breaks the one-way module rule.
