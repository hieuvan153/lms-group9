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

- No [NEEDS CLARIFICATION] marker: BR8, ER9 and database rule R12 decide the behaviour. Five assumptions fill details the sources leave open and should be confirmed by the Product Owner at backlog refinement:
  1. "Graded on submission" is met by grading within 30 seconds, separately from the submission (the first assumption of the spec explains why; it mentions the module order of the architecture because that is the reason, not as a design instruction).
  2. Full marks or zero; no partial and no negative marks.
  3. The exact meaning of "ignore extra spaces" (trim and collapse) and that leading and trailing spaces matter when the rule is off.
  4. Accented letters always match across keyboards (needed for Vietnamese answers).
  5. No screen in Sprint 2: the result becomes visible to lecturers with feature 009.
- The backlog has one story (US-5.1). The three user stories of the spec are slices of it that can be built and tested one after the other: choice questions, fill in the blank, reliability and the meaning of zero.
- There is no SRS for Sprint 2 yet. The scenarios were derived from the "Done when" of US-5.1, BR8, ER9 and rule R12.
- **Sequence 5 and the architecture disagree**: the diagram shows grading called inside the submission by the attempts service; the architecture places grading in the results module, which the attempts module must not call. The spec follows the architecture (assumption 1).
- SC-002 is the table-driven test of the matching rules; SC-003 a test that triggers grading at the same moment; SC-006 a timed test with 30 prepared attempts.
