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

- **No [NEEDS CLARIFICATION] marker remains.** FR-011 (who grants) was answered on 13 Nov 2026 (A6: the Admin and a lecturer with the manage permission on the bank); C1 to C6 were answered on 14 Nov 2026 and are listed at the end of spec.md.
- **Part of the spec cannot be built on the present database.** The question type "multiple answers" (FR-013, FR-028, FR-029; AC-005-US2-12 and AC-005-US2-13, AC-005-US3-07) waits for the schema change SCR-1, requested in plan.md. The spec names the request because these scenarios are blocked by it; everything else, including archiving (story 5), needs no schema change.
- When this spec was written there was no SRS for Sprint 2, and the acceptance scenarios were derived from the "Done when" column of the backlog, BR17 and database rule R4. SRS version 2 (`docs/requirements/srs-v2.md`, accepted 24 Nov 2026) now gives the use cases their numbers: UC-26 to UC-30, and UC-44 and UC-45 for the two stories moved to Sprint 3; they are in the header of spec.md.
- Story 4 (retire) has no backlog story of its own. It comes from the operation `retire()` of Class Diagram 2 and the state `retired` of rule R4; it is small and can be dropped first if the sprint falls behind.
- Story 5 (archive a question) and the type "multiple answers" have no backlog story either; they come from the answer to C3 of 14 Nov 2026. Since then: US-3.2 of the backlog names the multiple-answer type; archiving has no story in the backlog (UC-45 of SRS version 2, Sprint 3); Class Diagram 2 shows `Question.archive()` and `archivedAt` since 24 Nov 2026, and the type multiple answers once SCR-1 is merged.
- The assumptions of the draft (cumulative permission levels; every save is a new version and drafts are never deleted; the question type is fixed at creation; no rejection with a note; a use-permission holder sees the answer key) were confirmed on 14 Nov 2026. Confirmed on 22 Nov 2026 (`Questions_Human.md`, F3 and F4): "delete the old question" is built as archiving; the author permission is enough to archive, also a question with approved versions; an archived question is not restored and takes no new version or approval; a multiple-answers question has 2 to 5 options with at least one correct. Still open, not blocking: the database name `multiple_choice` of the new type is a proposal until SCR-1 is merged (F1: by 27 Nov 2026).
- The text limits for prompt, feedback and options and the numbers of options and accepted answers are chosen for this spec; the requirements documents give none.
- SC-001 and SC-002 are checked by hand with a stopwatch (quickstart.md); SC-003 to SC-007 by automated tests.
- **Decisions of 5 Dec 2026** (`Questions_Human.md`, G19 and G24): the retirement of a version is recorded in the audit trail with actor and time and without question content (new criterion AC-005-US4-05, FR-025; BR15 is now named for it in the header). The message of `question_archived` is confirmed. All items above still hold.
