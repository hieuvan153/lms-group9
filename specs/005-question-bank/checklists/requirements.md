# Specification Quality Checklist: Question bank

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2026-11-12
**Feature**: [spec.md](../spec.md)

## Content Quality

- [x] No implementation details (languages, frameworks, APIs)
- [x] Focused on user value and business needs
- [x] Written for non-technical stakeholders
- [x] All mandatory sections completed

## Requirement Completeness

- [ ] No [NEEDS CLARIFICATION] markers remain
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

- **One [NEEDS CLARIFICATION] marker remains** (FR-011): may a lecturer with the manage permission also grant and revoke permissions on that bank? US-3.1, Use Case Diagram 2 and decision 5 name only the Admin; F3.1 and the schema comment on `bank_permission` say manage includes granting. The plan implements "Admin only", so development can start; the Product Owner must answer before the spec is approved.
- There is no SRS for Sprint 2 yet. The acceptance scenarios were derived from the "Done when" column of the backlog, BR17 and database rule R4; the use cases have names but no UC numbers.
- Story 4 (retire) has no backlog story of its own. It comes from the operation `retire()` of Class Diagram 2 and the state `retired` of rule R4; it is small and can be dropped first if the sprint falls behind.
- Assumptions that the Product Owner should confirm at backlog refinement: cumulative permission levels; every save is a new version and drafts are never deleted; the question type is fixed at creation; no rejection with a note for question versions; a use-permission holder sees the answer key of approved versions.
- The text limits for prompt, feedback and options and the numbers of options and accepted answers are chosen for this spec; the requirements documents give none.
- SC-001 and SC-002 are checked by hand with a stopwatch (quickstart.md); SC-003 to SC-006 by automated tests.
