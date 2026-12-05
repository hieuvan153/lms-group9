# Research: Review requests, regrading and exceptions

Only decisions that had a real alternative.

## 1. One function for "Correct score"

- **Decision**: `ResultCorrectionService.correct(tx, input)` writes the next result version (copy the item marks, replace the changed ones, recompute the total) and is called by the review decision and by the regrading.
- **Rationale**: Use Case Diagram 3 draws "Correct score" as one shared use case (extended from "Decide review request", included by "Regrade"). The database demands the same things from both: a mark for every item, a total equal to the sum, a reason, a link to the cause. One function, one set of tests.
- **Alternatives considered**: each caller inserts its own rows: two copies of the copy-and-sum logic; a manual correction endpoint on top: no story and no use case reaches "Correct score" directly.

## 2. When a correction becomes visible

- **Decision** (confirmed on 14 Nov 2026, question D13): the new version is published in the same transaction when the version it replaces was published; otherwise it stays unpublished.
- **Rationale**: Sequence 6 publishes the corrected version of an accepted review at once; the student asked about a result they can see, so the answer must be visible. For a regrading before the first publication nothing was visible, and BR10 keeps it so until the responsible lecturer publishes. The actor of every correction is the responsible lecturer, the one person allowed to publish (BR16).
- **Alternatives considered**: always unpublished until "Publish results" is pressed again: students would keep seeing a mark the lecturer has already declared wrong, and a notified decision "accepted" would show the old total; always published: a regrading would reveal marks of an assessment that was never published.

## 3. Which attempts a regrading touches

- **Decision** (confirmed on 14 Nov 2026, question D12): every graded, submitted attempt of the assessment gets a new version; attempts graded later use the corrected version from the start (`effectiveMarkingVersions`).
- **Rationale**: BR19 links the decision to "all affected attempts", and every attempt that contains the question is affected: its recorded answer key changes even when its mark does not, and the key shown after the release of answers must be the corrected one. A regrading can happen while a practice quiz is still open or a make-up sitting is pending, so later attempts must not fall back to the wrong key.
- **Alternatives considered**: new versions only where the mark changes: attempts with an unchanged mark would keep pointing to the wrong key and show it to the student; refusing a regrading until every sitting has closed: a known wrong key would keep producing wrong marks, and an extra attempt granted afterwards would still be marked with it.

## 4. Comparing the answer of a choice question with a corrected version

- **Decision**: by the position of the option: `translateAnswer` replaces the selected option by the corrected version's option at the same position, and `gradeItem` of feature 008 then marks it unchanged. The corrected version must have the same question type and the same number of options (`regrade_version_mismatch` otherwise). The same holds for every ticked option of a `multiple_choice` answer (the type exists since SCR-1 of `specs/005-question-bank/plan.md` was merged in Sprint 2).
- **Rationale**: a response stores the id of an option of the delivered version; a new version has option rows of its own, so ids never match. A key correction changes which option is right, not the order of the options that the students saw.
- **Alternatives considered**: matching options by their text: a corrected typo in an option would break the match; re-linking responses to the new options: responses are the student's record and must not change (BR19: the delivered content stays).

## 5. Where the 7 days are checked

- **Decision** (changed on 14 Nov 2026, questions D7 and D8): in `ReviewRequestsService`, with a constant `REVIEW_WINDOW_DAYS = 7` and the database clock, exactly 7 × 24 hours from the first publication of a result of the attempt: the earliest `results.published_at` among the attempt's result versions.
- **Rationale**: the Database Design leaves this rule to the service on purpose ("the 7-day limit is a configuration parameter"), and the trigger `results_release_once` guarantees that a publication time cannot be moved, so the earliest one is fixed for good. The Product Owner decided that a corrected score does not restart the period: the review period then has one end per attempt, which a correction cannot reopen. The Business Description allows a change of the period only "through an explicit project change", so a named constant in one file is enough and a setting would invite accidental changes.
- **Alternatives considered**: counting from the latest published version (the draft): every correction would open 7 more days, and a result could be questioned again after each decision; rejected by the Product Owner. Counting to the end of the seventh calendar day: rejected with question D7. An environment setting: nothing asks for different values per installation; checking in the browser only: the constitution forbids client-only rules and client time.

## 6. Identifying the student of an exception

- **Decision**: by student code for a time extension and an extra attempt; by attempt for a cancellation.
- **Rationale**: the responsible lecturer may not be allowed to list the roster (feature 003 shows it to the Admin and the delegated lecturer only), and a student who needs a make-up sitting may have no attempt to click on. The student code is what the lecturer has on the paper request. A cancellation always concerns an existing attempt, which the results list of feature 009 shows.
- **Alternatives considered**: a new endpoint that lists the enrollments of the class for lecturers: an extra read path to personal data for one dialog; the enrollment id in the request: the lecturer has no way to know it.

## 7. Effects of exceptions

- **Decision**: the service only inserts `assessment_exceptions` and, when an attempt is concerned, `exception_attempts`; it never updates `attempts`.
- **Rationale**: the triggers of rule R9 apply the minutes and the cancellation, rule R7 applies a waiting extension at the next start and counts extra attempts in the limit, and `attempts_deadline_locked` refuses any other change of a deadline. Doing the same in TypeScript would be a second implementation of the rule (Constitution II) and would be refused by the database anyway.
- **Alternatives considered**: updating `deadline_at` and `status` in the service: refused by `attempts_deadline_locked`; a cancellation without an exception row: the Database Design notes that a direct cancellation is possible, but BR18 wants the decision recorded with student, reason and lecturer.

## 8. No notification for a new review request

- **Decision** (confirmed on 14 Nov 2026, question D9): none; the request appears in the lecturers' list.
- **Rationale**: `notification_event_type` has no value for it, BR20 does not list it, and the schema is finished. Using another kind (for example `review_decision`) would show the lecturer a wrong sentence and break the meaning of the kinds.
- **Alternatives considered**: misusing an existing kind; adding a value to the enum: a schema change, which the Product Owner did not ask for (plan, open question 1).

## 9. A cancelled attempt and its result

- **Decision** (14 Nov 2026, question E1, option A): a cancellation changes `attempts.status` only. No code writes `results.status = 'cancelled'`; the `results` module takes "cancelled" from the attempt when it reads, and this feature refuses a review request, a correction and a regrade for the result of a cancelled attempt.
- **Rationale**: `ExceptionsService` is in module `attempts`, which may not call or write `results` (dependencies run `results` → `attempts`). Every reader already has the attempt at hand, and the score views leave cancelled attempts out, so a result row with the state `cancelled` would show nothing new to a user.
- **Alternatives considered**: a job in `results` that writes the state after a cancellation: a second copy of a fact the attempt already holds, and a delay in which the two disagree; letting `attempts` call `results`: turns the dependency rule of the architecture around for one status value.

## 10. A grading and a regrading at the same moment (added 1 Dec 2026)

- **Decision** (proposal of 1 Dec 2026, decided 5 Dec 2026 by the Tech Lead, `Questions_Human.md` G31; plan.md open question 12): the regrading locks the row of the item (`FOR UPDATE`), and the first grading reads the items of the assessment `FOR SHARE` before it reads the regrading decisions.
- **Rationale**: the grading job of feature 008 marks finalized attempts every few seconds, in a transaction of its own. Without a lock it can read "no decision" while the regrading is open and commit version 1 with the old key after the regrading has looked for results; that attempt would then carry the wrong key and no new version, against FR-014 and FR-015. With the lock one of the two always sees the other.
- **Alternatives considered**: no lock, and a count on the regrade page that shows attempts without the decision: the lecturer would have to notice and no operation could repair it, because the same version cannot be chosen twice; a second pass of the regrading after its commit: a second transaction and still a gap between the two.

## 11. Review requests of a cancelled assessment, and exceptions in a closed class (added 5 Dec 2026)

- **Decision** (Product Owner, 5 Dec 2026, `Questions_Human.md` G4 option B and G11 option C; both changed from the draft): `ReviewRequestsService.requestReview` refuses an attempt whose assessment is not published with `assessment_not_published`, the code that regrading and exceptions already answer, with a message that names the cancellation. `ExceptionsService.record` refuses a time extension and an extra attempt in a closed class with `class_closed`, the code that features 003, 004 and 009 answer for a closed class; a cancellation is still recorded. A request sent before the cancellation is still decided, and a result published before it stays visible (decided the same day).
- **Rationale**: G4: one rule for publication, export, regrading, releases and review requests; a review would show the questions of a cancelled assessment beside its replacement. A decision on a request that was already open corrects a result and is not a new publication, which is how a closed class treats it. G11: a closed class is read-only for everything new, so an extension or an extra attempt, which could not be used there anyway, is refused; a cancellation corrects the record, like a score correction. Both checks read a row `FOR SHARE` in the transaction (G27).
- **Alternatives considered**: a new error code for each refusal: the client already shows the message of any 409, and two codes for "not published" would say the same thing; a trigger in the database for either rule: a schema change in a sprint without one (plan.md, Complexity Tracking).
