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

- **Three [NEEDS CLARIFICATION] markers remain.** Each has a default that the plan implements, so development can start; the Product Owner must answer them before the spec is approved:
  1. Story 1, scenario 8 (FR-004): is "one attempt" a fixed rule for every assessed activity, or a default that the lecturer may raise?
  2. Story 5, scenario 2 (FR-031): is the original cancelled automatically when its replacement is published?
  3. Story 6, scenario 1: what happens to an attempt that is in progress when its assessment is cancelled?
- There is no SRS for Sprint 2 yet. The scenarios were derived from the "Done when" column of the backlog, BR4, BR16, BR21, ER6, ER7 and database rules R5 and R6.
- Story 6 (cancel) has no backlog story. It is needed because assessments are never deleted (a mistaken draft must be discarded somehow) and ER7 names cancellation as a recorded decision.
- **Priority conflict between the backlog and the schema**: US-3.5 (record the exam window) is "Could" and US-3.7 (approval) is "Should", but the database refuses to publish a midterm or final exam without a recorded window (`ck_assessments_exam_window`). If US-3.5 is dropped, US-3.7 can be shown only up to the state "approved".
- **Status code difference**: the endpoint table under Sequence 4 shows 422 for a refused publication; `specs/README.md` fixes 409 for a business rule. The plan follows `specs/README.md` (the table of Sequence 4 says it is only an illustration).
- Assumptions that the Product Owner should confirm: nothing is edited after publication; a pending approval request cannot be withdrawn by the lecturer; the lead lecturer may approve an exam they wrote; no reorder action for items; the lecturers of a class read the answer keys of its assessments without a bank permission.
- SC-001 is checked by hand with a stopwatch (quickstart.md); the others by automated tests.
