# Specification Quality Checklist: Exam taking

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

- **One [NEEDS CLARIFICATION] marker remains** (story 1 scenario 9, FR-011): in which form, and at which moment, is "the event recorded for the responsible lecturer" when an enrollment stops being active during a running attempt (BR23, decision 6)? The schema has no dedicated structure; the Database Design lists this as an open point. The plan writes an audit entry and a notification to the responsible lecturer when the attempt is finalized, so development can start.
- There is no SRS for Sprint 2 yet. The scenarios were derived from the "Done when" column of the backlog, BR5 to BR7, BR23, NFR1 to NFR4, NFR8 and database rules R7 and R8.
- "Revision number" appears in the spec (FR-016) because it is the business mechanism named by the sources for "an older save does not overwrite a newer one" (rule R8, the flow of `docs/design/flows.md`); how it is transported is left to the plan.
- The words "Saving", "Saved" and "Not saved" are requirements on the exam screen (US-4.3, NFR8), not design choices.
- **Priority dependency**: US-4.1 (Should) provides the list from which US-4.2 (Must) is reached. A first version of the list is part of story 1.
- Assumptions that the Product Owner should confirm: no grace period after the deadline; unsaved answers are lost on a reload; all questions on one page in the same order for every student; a person with a bank permission in the course cannot take its assessments; nothing is shown to the student after submission except the confirmation.
- SC-001 is checked with a load test of 30 virtual students; SC-004 and SC-005 with tests that send requests at the same moment; SC-006 and SC-007 by hand (quickstart.md).
