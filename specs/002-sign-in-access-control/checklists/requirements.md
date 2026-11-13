# Specification Quality Checklist: Sign-in and access control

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

- **Two [NEEDS CLARIFICATION] markers remain** (FR-022, FR-023). Both have a default in the Assumptions section, and the plan isolates each in one place (one request field; one setting), so development can start. They must be answered by the Product Owner before the spec is approved:
  1. FR-022: is the temporary password typed by the Admin or generated and shown once? (UI sketch 6 lists this as an open point.)
  2. FR-023: how is a test account designated, that is, which non-Admin accounts may have a local password?
- "Microsoft account" appears in the spec because it is a business decision (BR22, decision 4 of 12 Nov 2026), not a technology chosen by the plan. The protocol, the password storage and the session mechanism are named only in plan.md.
- FR-019 and scenario 11 of story 2 state the protection against forged requests as an outcome; the mechanism (token) is in the plan.
- FR-028 (an Admin cannot suspend the own account or revoke the own Admin role) is not in the SRS. It is marked as an assumption to confirm; if the Product Owner rejects it, one check and two tests are removed.
- Scenario 10 of story 2 (material visibility) is specified here because the shared check belongs to this feature (Class Diagram 4a, `ClassPolicy.canViewMaterial`); its screens and end-to-end cases are in feature 004.
- The SRS and the schema disagree on one point that affects this spec: the SRS does not ask for a department when the Lecturer role is granted, the schema requires one. The spec follows the schema and says so.
