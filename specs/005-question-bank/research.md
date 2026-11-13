# Research: Question bank

Only decisions that had a real alternative. No new library is needed.

## R1. Every save creates a new version

- **Decision**: content is written in one way only: insert a new `question_versions` row (next `version_no`, state `draft`) with its options or accepted answers. Draft versions are not updated in place and not deleted by this feature.
- **Rationale**: US-3.2 says "every edit saved as a new version"; BR17 says "editing a question creates a new version". One write path means one transaction shape, no partial update of options, and no question about what an "edit of a draft" does to a reviewer who is reading it.
- **Alternatives considered**: (a) edit a draft in place until it is approved, new version only after approval: allowed by the database (rule R4 locks only non-draft versions), fewer rows, but two write paths, option rows to diff, and it is not what the story says. (b) Let the author delete drafts: allowed by the database, not asked for by any story.

## R2. Cumulative permission levels with one current grant

- **Decision**: use < author < manage; a check asks for a minimum level.
- **Rationale**: `uq_question_bank_grants_active` allows one current grant per lecturer and bank and `permission` is a single value, so the levels cannot be independent flags. The schema comment gives the order: use selects, author writes, manage reviews.
- **Alternatives considered**: independent permissions would need several current rows per lecturer and bank, which the unique index forbids (no schema change is allowed).

## R3. Permission level changes are "revoke, then grant"

- **Decision**: no "change permission" endpoint. The Admin revokes the current grant and creates a new one.
- **Rationale**: `permission` is an immutable column (`question_bank_grants_immutable`), so a change is two rows in any case; two existing endpoints cover it and the history shows both.
- **Alternatives considered**: one endpoint doing both in a transaction: saves one click, adds an endpoint and a test matrix for a rare action.

## R4. The bank permission check lives in `policy`

- **Decision**: `BankPolicy` in `backend/src/policy/`.
- **Rationale**: feature 006 (selecting versions) and feature 007 (conflict of interest at attempt start, module `attempts`) need it. `attempts` may depend on `assessments`, but Architecture 3.3 puts shared permission checks in `policy`, which reads through `prisma` and depends on no feature module.
- **Alternatives considered**: a private method of `QuestionsService` exported from `assessments`: works for 006, but makes `attempts` call into question-bank code for a permission question.

## R5. Answer key validated at save, not only at approval

- **Decision**: `validateAnswerKey` refuses an invalid key when the version is saved.
- **Rationale**: the "Done when" of US-3.2 is "each type validates its answer key". The database checks the key only when the state becomes `approved` (`question_versions_answer_key`); without the earlier check the author would learn about a missing correct option from the reviewer.
- **Alternatives considered**: allow incomplete drafts and rely on the database rule at approval: fewer checks, worse for the author, and every draft a reviewer opens could be incomplete.

## R6. True/false stored as two fixed options

- **Decision**: the request carries `correctAnswer: boolean`; the service stores the options "True" (position 1) and "False" (position 2).
- **Rationale**: rule R4 requires exactly two options with one correct for `true_false`; fixed texts make the request small and the exam screen uniform.
- **Alternatives considered**: free option texts for true/false ("Yes"/"No"): no requirement asks for it.

## R7. Service refusals reuse the database rule id where both guard the same fact

- **Decision**: when the service refuses something that a named constraint or rule also guards (author approves own version; grant already revoked; wrong state), it answers 409 with that rule id.
- **Rationale**: the client and the tests see one code per fact, whichever layer catches it first.
- **Alternatives considered**: separate application codes: two codes for one fact, two messages to keep equal.
