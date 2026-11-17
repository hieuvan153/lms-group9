# Specification Quality Checklist: Classes and enrollment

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

- **Two [NEEDS CLARIFICATION] markers remain.** Both have a default that the plan implements, so development can start; the Product Owner must answer them before the spec is approved:
  1. Story 2, scenario 13: do draft classes appear in "My classes" of lecturers and students? (UI sketch 2 lists the lecturer case as open.)
  2. Story 5, scenario 12: which changes of enrollment status are allowed: any change (UC-12) or only those drawn in State diagram 2?
- ".xlsx" and "Excel" appear in the spec because the file format is a requirement of US-1.4 and UC-11, not a design choice.
- Three assumptions deserve a confirmation at backlog refinement because the sources are silent: an existing student code with another e-mail in the file is enrolled by its code; an account found by e-mail without a student code receives the Student role; the roster is visible only to the Admin and the delegated responsible lecturer.
- The SRS and the schema disagree on one point that affects this spec: UC-17 creates a course with code, title and credits, the schema also requires a department. The spec follows the schema and says so.
- SC-002 (200 rows in 30 seconds) is a target chosen for this spec; the requirements documents set no performance figure for the import.
- T-1.2-4 (a student still opens a published material after the class is closed) and the "S2 opens M1" halves of T-1.5-1 and T-1.5-3 need the materials of feature 004 and are tested there; this feature tests the class page and "My classes" for the same situations.
