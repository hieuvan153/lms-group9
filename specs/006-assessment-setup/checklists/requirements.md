# Specification Quality Checklist: Assessment setup and publishing

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2026-11-12
**Feature**: [spec.md](../spec.md)

## Content Quality

- [x] No implementation details (languages, frameworks, APIs)
- [x] Focused on user value and business needs
- [x] Written for non-technical stakeholders
- [x] All mandatory sections completed

## Requirement Completeness

- [x] No [NEEDS CLARIFICATION] markers remain
- [x] Requirements are testable and unambiguous
- [x] Success criteria are measurable
- [x] Success criteria are technology-agnostic (no implementation details)
- [x] All acceptance scenarios are defined
- [x] Edge cases are identified
- [x] Scope is clearly bounded
- [x] Dependencies and assumptions identified

## Feature Readiness

- [x] All functional requirements have clear acceptance criteria
- [x] User scenarios cover primary flows
- [x] Feature meets measurable outcomes defined in Success Criteria
- [x] No implementation details leak into specification

## Notes

- **No [NEEDS CLARIFICATION] marker remains (updated 14 Nov 2026).** The three markers of the first draft were answered by the Product Owner and the Scrum Master (`Questions_Human.md`):
  1. AC-006-US1-08 (FR-004), C7: one attempt for midterm and final exams; for practice assessments the lecturer sets the attempts and the highest score counts.
  2. AC-006-US5-02 (FR-031), C8: the original is cancelled when its replacement is published.
  3. AC-006-US6-01, C9: attempts in progress are cancelled with the assessment (AC-006-US6-06, FR-039; carried out by feature 007).
- The answers C12 (withdraw a pending exam) and C14 (reorder the questions) added scenarios (AC-006-US3-10 to AC-006-US3-13, AC-006-US1-13 and AC-006-US1-14) and FR-037 to FR-039. C10, C11 and C13 confirmed the assumptions of the draft. All are listed in spec.md "Decisions of 14 Nov 2026".
- When this spec was written there was no SRS for Sprint 2; SRS version 2 (`docs/requirements/srs-v2.md`, 22 Nov 2026) now gives the use cases their numbers. The scenarios were derived from the "Done when" column of the backlog, BR4, BR16, BR21, ER6, ER7 and database rules R5 and R6.
- Story 6 (cancel) has no backlog story. It is needed because assessments are never deleted (a mistaken draft must be discarded somehow) and ER7 names cancellation as a recorded decision.
- **Priority conflict between the backlog and the schema**: resolved on 13 Nov 2026 (A1): US-3.5 (record the exam window) and US-3.7 (approval) are Must. Before, US-3.5 was "Could" although the database refuses to publish a midterm or final exam without a recorded window (`ck_assessments_exam_window`).
- **Status code difference**: the endpoint table under Sequence 4 shows 422 for a refused publication; `specs/README.md` fixes 409 for a business rule. The plan follows `specs/README.md` (the table of Sequence 4 says it is only an illustration).
- Confirmed on 22 Nov 2026 (`Questions_Human.md`, F5 and F7): an assessed weekly quiz and an assessed activity of purpose "other" also have exactly one attempt; the score rule of an assessed activity stays a choice of the lecturer; the lead lecturer is not notified of a withdrawal; a replacement still copies a question that was archived since. F6 added that the lead lecturer reads the answer keys of an exam submitted for approval (BR21, AC-006-US3-14).
- Assumptions that the Product Owner should still confirm (spec.md, Assumptions), none of them blocking: every lecturer of the class, responsible or supporting, may reorder items and withdraw a pending exam; the approval history shows one request for "submit, withdraw, submit again" (a limit of the current database); the lecturers of a class read the answer keys of its assessments without a bank permission.
- Detail level: FR-038 and the Assumptions name the limit of the current database for a withdrawn request because it is visible to users (one line in the approval history); the mechanism is in plan.md.
- SC-001 is checked by hand with a stopwatch (quickstart.md); the others by automated tests.
- **Decisions of 5 Dec 2026** (`Questions_Human.md`, G21 to G25, story 5): all five keep what the plan wrote on 1 Dec 2026 (refusal in a closed class, titles of the linked assessments, no second "Replace", the message "Only a published assessment can be replaced.", one notification for the publication of a replacement). No criterion changed.
