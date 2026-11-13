# Specification Quality Checklist: Review requests, regrading and exceptions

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

- **Three [NEEDS CLARIFICATION] markers remain** (the maximum). Each has a default that the plan implements, so development can start; the Product Owner must answer them before the spec is approved:
  1. Story 1: do the 7 days count from the first publication of a result or from the publication of the version the student now sees? Default: the latest published version.
  2. FR-006: should the responsible lecturer be notified of a new review request (Sequence 6 says yes; BR20 and the data model have no such event)? Default: no notification; the request is in the lecturer's list.
  3. Edge cases, closed class: may reviews be requested and decided, and regradings recorded, after the class was closed? Default: yes.
- Story 4 has 17 scenarios because it covers three different decisions (time extension, extra attempt, cancellation) that share one form and one list; they are grouped under sub-headings.
- Assumptions that a non-developer should confirm at backlog refinement: "7 calendar days" means 7 × 24 hours; a student cannot withdraw a request; there is no correction without a review request or a regrading; an accepted review may change any question; regrading gives every graded attempt a new version and notifies only students whose total changed; attempts submitted after a regrading are marked with the corrected key; exceptions only for published assessments.
- Sources that disagree, recorded in the plan: Sequence 6 notifies the lecturer of a review request, the data model cannot store that event; Sequence 6 answers a refused review request with 422, the shared conventions fix 409 for a refused business rule; the class diagram has `ReviewRequest.withdraw()` and the backlog has no story for it.
- SC-004 and SC-005 (10 seconds, 5 seconds) are targets chosen for this spec with the class size of the load target; the requirements set no figure.
- The spec assumes of features 007 and 008 only what the data model guarantees about attempts, deadlines and the first result version. One point differs from the plan of feature 008, which expects this feature to add a result state "cancelled": this spec shows a cancellation through the attempt's state and adds no such result version (plan, open question 6).
