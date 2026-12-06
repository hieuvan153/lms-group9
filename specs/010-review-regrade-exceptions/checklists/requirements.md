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
- AC-010-US3-12 and FR-029 (regrading a multiple-answer question) waited for schema change request SCR-1 of feature 005 until it was merged in Sprint 2 (see the note of 1 Dec 2026).
- Assumptions added on 14 Nov 2026 that the Product Owner should confirm: a corrected score that appears after the review period has ended cannot be questioned in the system; a request sent in time may be decided after the period; each attempt has its own review period; a multiple-answer question is regraded by the place of its options; exceptions are not refused in a closed class.
- Story 4 has 17 scenarios because it covers three different decisions (time extension, extra attempt, cancellation) that share one form and one list; they are grouped under sub-headings.
- Assumptions of the draft that were confirmed on 14 Nov 2026: "7 calendar days" means 7 × 24 hours; a student cannot withdraw a request; there is no correction without a review request or a regrading; regrading gives every graded attempt a new version and notifies only students whose total changed. Still to confirm at backlog refinement (answered 5 Dec 2026, G12; see the last item): an accepted review may change any question; attempts submitted after a regrading are marked with the corrected key; exceptions only for published assessments.
- Sources that disagree, recorded in the plan: Sequence 6 notifies the lecturer of a review request, the data model cannot store that event (decided: no notification); Sequence 6 answers a refused review request with 422, the shared conventions fix 409 for a refused business rule; the class diagram has `ReviewRequest.withdraw()` and the backlog has no story for it.
- SC-004 and SC-005 (10 seconds, 5 seconds) are targets chosen for this spec with the class size of the load target; the requirements set no figure.
- The spec assumes of features 007 and 008 only what the data model guarantees about attempts, deadlines and the first result version. The plan of feature 008 expected this feature to add a result state "cancelled"; question E1 settled on 14 Nov 2026 that no feature writes it and that a cancellation is shown through the attempt's state (plan, open question 6, resolved).
- **Revision of 1 Dec 2026** (the spec was read against the code and the database scripts on `main` after Sprint 2; the status stays Draft and nothing here claims an approval):
  1. The header names the use cases with their numbers of SRS version 3 (draft of 1 Dec 2026): UC-46, UC-52, UC-53, UC-54, UC-55, and UC-61 of feature 011.
  2. SCR-1 is merged: AC-010-US3-12 and FR-029 no longer wait; the whole spec is built on the database as it is.
  3. No criterion was added, retired or renumbered: 51 criteria (11, 11, 12, 17). The text of AC-010-US3-12 lost its sentence about SCR-1; no other criterion changed.
  4. Of the five assumptions of 14 Nov 2026 that waited for the Product Owner, two are decided already and say so now: a request sent in time may be decided after the period (BR13, decision of 14 Nov 2026), and a corrected score that appears after the period cannot be questioned (D8 and D11). Three stay "to confirm" (answered 5 Dec 2026; see the last item) and name their open question of plan.md: one review period per attempt (11), exceptions in a closed class (3), a multiple-answer question regraded by the place of its options (9).
  5. The assumption on the corrected question version now says how a key is corrected with what feature 005 built, and that a retired version cannot be chosen.
  6. Checklist items re-checked: all still hold. "No implementation details" holds for the requirements and criteria; the Assumptions and the two "Decisions" sections name SCR-1 and one database rule, as the draft did.
- **Answers of 5 Dec 2026** (`Questions_Human.md`, part G):
  1. Decided as written: one review period per attempt (G10); an accepted review may change any question, later attempts are marked with the corrected key, exceptions only for published assessments (G12); a multiple-answer question is regraded by the place of its options (G32).
  2. Changed from the draft: in a closed class a time extension and an extra attempt are refused and a cancellation is still recorded (G11; AC-010-US4-18, AC-010-US4-19, FR-031); a student cannot send a review request for an attempt of a cancelled assessment (G4; AC-010-US1-12, FR-030). Decided the same day: a request sent before the cancellation is still decided (AC-010-US2-12).
  3. Criteria: 55 (12, 12, 12, 19); the four new ones are at the end of their stories, and no criterion changed its text or number. No assumption of this spec waits for an answer any more; no [NEEDS CLARIFICATION] marker was added. The checklist items above still hold.

## Changes of 5 Dec 2026

- Plan review of 5 Dec 2026: AC-010-US4-20 is new, at the end of story 4 under its own sub-heading (an extension recorded while the exam screen is open is not lost at the old deadline); criteria: 56 (12, 12, 12, 20); no criterion changed its text or number. The edge case "Extension and the open exam screen" gained one sentence. Checklist items re-checked: all still hold.
