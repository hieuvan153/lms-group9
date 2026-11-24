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

- **No [NEEDS CLARIFICATION] marker remains** (checked 14 Nov 2026). The three markers of the draft were answered in `Questions_Human.md`:
  1. Story 1, start of the 7 days (D8): from the first publication of a result of the attempt; a corrected score does not restart the period. This differs from the draft, which counted from the latest published version; AC-010-US1-04, AC-010-US1-10 and AC-010-US1-11 and FR-002 were rewritten.
  2. FR-006, notification of the lecturer for a new review request (D9): no notification, as the draft assumed.
  3. Edge cases, closed class (A5, 13 Nov 2026): review requests, decisions and regrading stay possible, as the draft assumed.
- The other answers of 14 Nov 2026 (D7, D10 to D14) confirm the draft. E1 settles the result state "cancelled": nothing writes it, "cancelled" is read from the attempt (FR-028).
- AC-010-US3-12 and FR-029 (regrading a multiple-answer question) cannot be built on the current database; they wait for schema change request SCR-1 of feature 005. The rest of the spec does not depend on it.
- Assumptions added on 14 Nov 2026 that the Product Owner should confirm: a corrected score that appears after the review period has ended cannot be questioned in the system; a request sent in time may be decided after the period; each attempt has its own review period; a multiple-answer question is regraded by the place of its options; exceptions are not refused in a closed class.
- Story 4 has 17 scenarios because it covers three different decisions (time extension, extra attempt, cancellation) that share one form and one list; they are grouped under sub-headings.
- Assumptions of the draft that were confirmed on 14 Nov 2026: "7 calendar days" means 7 × 24 hours; a student cannot withdraw a request; there is no correction without a review request or a regrading; regrading gives every graded attempt a new version and notifies only students whose total changed. Still to confirm at backlog refinement: an accepted review may change any question; attempts submitted after a regrading are marked with the corrected key; exceptions only for published assessments.
- Sources that disagree, recorded in the plan: Sequence 6 notifies the lecturer of a review request, the data model cannot store that event (decided: no notification); Sequence 6 answers a refused review request with 422, the shared conventions fix 409 for a refused business rule; the class diagram has `ReviewRequest.withdraw()` and the backlog has no story for it.
- SC-004 and SC-005 (10 seconds, 5 seconds) are targets chosen for this spec with the class size of the load target; the requirements set no figure.
- The spec assumes of features 007 and 008 only what the data model guarantees about attempts, deadlines and the first result version. The plan of feature 008 expected this feature to add a result state "cancelled"; question E1 settled on 14 Nov 2026 that no feature writes it and that a cancellation is shown through the attempt's state (plan, open question 6, resolved).
