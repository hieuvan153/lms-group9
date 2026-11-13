# Quickstart: check the question bank by hand

For a developer or the tester. Contract: [contracts/api.md](contracts/api.md). Seed accounts sign in with `SEED_PASSWORD` on the "Admin sign-in" form (they are test accounts). Seed rows of this feature: [data-model.md](data-model.md) section 6.

## Prerequisites

1. Features 001 to 003 are running (`docker compose up -d --build`), with `OIDC_STUB=true` and `ALLOW_TEST_ACCOUNTS=true`.
2. Reset and reload the seed (quickstart of feature 001, part B step 7). The seed now contains the bank "SE101 question bank" (QB1) with L1 = manage, L2 = author, three approved questions (Q1 to Q3, written by L2, approved by L1) and two drafts (Q4 by L2, Q5 by L1).
3. Run the parts in order.

## A. Bank and access (US-3.1)

Sign in as `admin@lms.test`.

| # | Step | Expected result |
|---|---|---|
| 1 | Menu "Question banks" | "SE101 question bank" is listed with course `SE101` |
| 2 | "New bank": course `SE101`, name "SE101 exam questions" | Created and listed |
| 3 | "New bank": course `SE101`, name "SE101 exam questions" again | Refused in the dialog: "This course already has a question bank with this name." |
| 4 | "New bank": course `DB101`, name "SE101 exam questions" | Created (the name is unique per course) |
| 5 | "Access" on "SE101 exam questions" → "Grant access": search "Lecturer Three", permission Author | The grant is listed with "Granted by Admin One" and the time |
| 6 | "Grant access" for Lecturer Three again, permission Manage | Refused: "This lecturer already has a permission on the bank. Revoke it first." |
| 7 | Second browser as `l3@lms.test`: menu "Question banks" | "SE101 exam questions" is listed with the permission Author; "SE101 question bank" is not listed |
| 8 | As L3 open "SE101 exam questions" and copy the address | Empty question list with the action "New question" |
| 9 | As A1: "Access" → "Revoke" on Lecturer Three, confirm | The grant moves to the past grants with "Revoked by Admin One" and the time |
| 10 | As L3 reload the page of step 8; then replace the id in the address by a made-up UUID | "Not allowed" both times; "Question banks" is empty with the hint to ask an administrator |
| 11 | As A1 paste the address of step 8 (the question list) | "Not allowed": the Admin does not read questions |
| 12 | Second browser as `s1@lms.test`: open `https://localhost/admin/question-banks` and `https://localhost/question-banks` | "Not allowed" both times |
| 13 | Database check: `SELECT action, new_data, old_data FROM audit_logs WHERE action LIKE 'question_bank.%' ORDER BY occurred_at DESC LIMIT 2;` | One `question_bank.revoke` and one `question_bank.grant` row with bank, lecturer and permission |

The conflict of interest (a lecturer who is an active student of the course cannot receive a grant) needs a person with both roles and an enrollment; it is checked by `bank-grants.api-spec.ts`, not by hand.

## B. Questions and versions (US-3.2)

Sign in as `l2@lms.test` (author on QB1).

| # | Step | Expected result |
|---|---|---|
| 1 | "Question banks" → "SE101 question bank" | Five questions: Q1 to Q3 "Approved", Q4 and Q5 "Draft" |
| 2 | "New question": type Single choice, prompt "Which role owns the sprint backlog?", options "Developers", "Scrum Master", no option marked correct, Save | Refused in the form: exactly one option must be marked correct; nothing is stored |
| 3 | Mark "Developers" as correct, Save | The question page opens: version 1, Draft, author Lecturer Two |
| 4 | "New question": type True/false, prompt "A sprint can be extended when work is not finished.", correct answer False | Version 1 with the options "True" and "False"; "False" is marked correct |
| 5 | "New question": type Fill in the blank, prompt "The list of work for one sprint is the sprint ____.", no accepted answer | Refused: at least one accepted answer |
| 6 | Add the accepted answers "backlog" and "Backlog list", leave "Match case" off and "Ignore extra spaces" on, Save | Version 1 with both answers and both rules shown |
| 7 | Open Q4 → "Edit (saves a new version)": change "Deployment diagram" to "Component diagram", Save | Version 2 (Draft) with the new option; version 1 (Draft) still shows "Deployment diagram" |
| 8 | Open Q1 (approved) → "Edit (saves a new version)": add the word "small" to the prompt, Save | Version 2 is a Draft with the new prompt; version 1 is still Approved with the old prompt, reviewer Lecturer One |
| 9 | As A1 grant Lecturer Three the permission Use on "SE101 question bank". As L3 open the bank | Only Q1, Q2 and Q3 are listed, each with its approved version only; no "New question", no "Edit" |

## C. Review and approval (US-3.3)

| # | Step | Expected result |
|---|---|---|
| 1 | As `l1@lms.test` (manage) open Q4 | Versions 1 and 2 are drafts by Lecturer Two; each has "Approve" |
| 2 | "Approve" on version 2 | Version 2: Approved, reviewer Lecturer One, with the time. In the question list the filter "Available for assessments" now includes Q4 |
| 3 | As L1 open Q5 (written by L1) | No "Approve" button; the hint "Written by you: another lecturer with the manage permission must approve it." |
| 4 | As L2 (author) open Q5 | No "Approve" button (author permission) |
| 5 | With the developer tools as L1, send `POST /api/question-versions/<Q5 version id>/approve` with the CSRF header | 409 `ck_question_versions_reviewer_not_author`; Q5 stays a draft |
| 6 | Same request as L2 | 403 `not_allowed` |
| 7 | As L1 send the approve request for Q4 version 2 again | 409 `question_versions_status_transition`; nothing changes |
| 8 | Database check as the owner: `UPDATE question_versions SET prompt = 'changed' WHERE status = 'approved';` | Refused with `question_versions_immutable` |

## D. Retirement

| # | Step | Expected result |
|---|---|---|
| 1 | As L1 open Q4 → "Retire" on version 2, confirm | Version 2: Retired. With the filter "Available for assessments" Q4 is no longer listed |
| 2 | As L1 look at Q4 version 1 (draft) | No "Retire" on a draft |
| 3 | Send `POST /api/question-versions/<Q4 version 2 id>/approve` as L1 | 409 `question_versions_status_transition` |

## E. Timing (SC-001, SC-002)

With a stopwatch: an Admin who knows the screens creates a bank and grants one permission in under 1 minute; a lecturer writes and saves a four-option single-choice question in under 2 minutes.

## Automated checks

```bash
cd backend && npm test -- assessments policy     # unit tests of this feature
npm run test:api -- assessments                  # API tests
cd ../e2e && npx playwright test question-       # journeys
```
