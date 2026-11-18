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

- **No [NEEDS CLARIFICATION] marker remains.** The two of the draft were answered on 13 Nov 2026: FR-022 (the Admin types the temporary password) and FR-023 (test accounts are switched on per installation by a setting). The answers of 14 Nov 2026 (session length of 24 hours, `UsersService` in module `auth`, unit tests for the web client) are listed at the end of the spec.
- "Microsoft account" appears in the spec because it is a business decision (BR22, decision 4 of 12 Nov 2026), not a technology chosen by the plan. The protocol, the password storage and the session mechanism are named only in plan.md.
- FR-019 and scenario 11 of story 2 state the protection against forged requests as an outcome; the mechanism (token) is in the plan.
- FR-028 (an Admin cannot suspend the own account or revoke the own Admin role) is not in the SRS. The Product Owner confirmed it on 13 Nov 2026.
- Scenario 10 of story 2 (material visibility) is specified here because the shared check belongs to this feature (Class Diagram 4a, `ClassPolicy.canViewMaterial`); its screens and end-to-end cases are in feature 004.
- The SRS and the schema disagree on one point that affects this spec: the SRS does not ask for a department when the Lecturer role is granted, the schema requires one. The spec follows the schema and says so.
