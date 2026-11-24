# Specification Quality Checklist: Automatic grading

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

- No [NEEDS CLARIFICATION] marker (0 before and after the answers of 14 Nov 2026): BR8, ER9 and database rule R12 decide the behaviour. Five assumptions filled details the sources leave open; the Product Owner confirmed all five (1 on 13 Nov 2026 with A3; 2 with C20, 3 and 4 with C21, 5 with C22 on 14 Nov 2026):
  1. "Graded on submission" is met by grading within 60 seconds (30 seconds until 22 Nov 2026, `Questions_Human.md` F9), separately from the submission (the first assumption of the spec explains why; it mentions the module order of the architecture because that is the reason, not as a design instruction).
  2. Full marks or zero; no partial and no negative marks.
  3. The exact meaning of "ignore extra spaces" (trim and collapse) and that leading and trailing spaces matter when the rule is off.
  4. Accented letters always match across keyboards (needed for Vietnamese answers).
  5. No screen in Sprint 2: the result becomes visible to lecturers with feature 009.
- The backlog has one story (US-5.1). The three user stories of the spec are slices of it that can be built and tested one after the other: choice questions, fill in the blank, reliability and the meaning of zero.
- When this spec was written there was no SRS for Sprint 2; SRS version 2 (`docs/requirements/srs-v2.md`, 22 Nov 2026) now gives the use cases their numbers. The scenarios were derived from the "Done when" of US-5.1, BR8, ER9 and rule R12.
- **Sequence 5 and the architecture disagreed** until 23 Nov 2026: the diagram showed grading called inside the submission by the attempts service; the architecture places grading in the results module, which the attempts module must not call. The spec follows the architecture (assumption 1), and since 23 Nov 2026 the diagram does too: grading is a job of its own, started every 10 seconds.
- SC-002 is the table-driven test of the matching rules; SC-003 a test that triggers grading at the same moment; SC-006 a timed test with 30 prepared attempts.
- Updated 14 Nov 2026. Two answers changed the spec: E1 (nothing writes the result state "cancelled"; AC-008-US3-09, FR-022) and C3 (a fourth question type, multiple answers: story 4, FR-021).
- Story 4 cannot be built on the present database. The spec names the database change request (SCR-1 in `specs/005-question-bank/plan.md`) because the story is blocked until it is merged; this is a dependency, not a design instruction. Stories 1 to 3 are not affected.
- Still to confirm, none of them blocking: "match case" off compares the texts in lower case; no audit entry for an automatic result (plan, open question 5); the names of the new type follow SCR-1.
