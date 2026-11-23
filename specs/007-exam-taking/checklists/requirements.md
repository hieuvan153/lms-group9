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

- **No [NEEDS CLARIFICATION] marker remains** (checked 14 Nov 2026). The one marker of the draft (AC-007-US1-09, FR-011: form and moment of the BR23 record) was answered on 14 Nov 2026 (`Questions_Human.md` C15): an audit entry and a notification to the responsible lecturer when the attempt is finalized.
- **Answers of 14 Nov 2026 applied** (section "Decisions of 14 Nov 2026" of the spec): C15, C16, C17, C19 and C6 confirm the draft. Changed: C18 (shuffled order per attempt: AC-007-US1-15 and AC-007-US1-16, FR-037 to FR-039), C9 (cancelling an assessment cancels its attempts in progress: AC-007-US1-17, AC-007-US2-13, AC-007-US3-12 to AC-007-US3-14, FR-040 to FR-042), C7 (attempt limits: AC-007-US4-08, FR-044) and C3 (multiple-answers questions: AC-007-US2-14, FR-043).
- **One requirement cannot be built on the present database**: FR-043 (multiple answers) waits for the schema change request SCR-1 of `specs/005-question-bank/plan.md`. All other requirements, including the two other changed decisions, use the existing tables and rules.
- "No implementation details" holds with two deliberate exceptions besides the revision number noted below: the spec names SCR-1, because it decides when FR-043 can be built, and it gives the exact screen text "This assessment was cancelled", which is a requirement on the exam screen (FR-041).
- When this spec was written there was no SRS for Sprint 2; SRS version 2 (`docs/requirements/srs-v2.md`, 22 Nov 2026) now gives the use cases their numbers. The scenarios were derived from the "Done when" column of the backlog, BR5 to BR7, BR23, NFR1 to NFR4, NFR8 and database rules R7 and R8.
- "Revision number" appears in the spec (FR-016) because it is the business mechanism named by the sources for "an older save does not overwrite a newer one" (rule R8, the flow of `docs/design/flows.md`); how it is transported is left to the plan.
- The words "Saving", "Saved" and "Not saved" are requirements on the exam screen (US-4.3, NFR8), not design choices.
- **Priority dependency**: US-4.1 (Must since 13 Nov 2026; Should in the first draft) provides the list from which US-4.2 (Must) is reached. A first version of the list is part of story 1.
- The assumptions of the draft are decided: no grace period after the deadline (C16); unsaved answers are lost on a reload (C17); a person with a bank permission in the course cannot take its assessments (C6); nothing is shown to the student after submission except the confirmation (C19). "The same order for every student" was replaced by the shuffled order (C18).
- Confirmed on 22 Nov 2026 (`Questions_Human.md`, F8; all under Assumptions in the spec): both the questions and the options are shuffled; shuffling applies to every assessment and cannot be switched off per assessment; a true/false question keeps its two options in place; an attempt whose time ended within the last 30 seconds before the cancellation, and was not yet submitted automatically, is cancelled with the others; a student whose attempt is cancelled with the assessment gets no message besides the notification of feature 006 and the text on the exam screen.
- Details of that design which F8 did not name and which stay assumptions, none of them blocking: the open exam screen shows the text only at the next save, return to the window or end of time; an attempt cancelled with its assessment gets no audit entry of its own and no BR23 record.
- SC-001 is checked with a load test of 30 virtual students; SC-004 and SC-005 with tests that send requests at the same moment; SC-006 and SC-007 by hand (quickstart.md).
