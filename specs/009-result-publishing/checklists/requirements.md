# Specification Quality Checklist: Result publishing and export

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

- **No clarification marker remains** (checked 14 Nov 2026). The two markers of the draft were answered as the draft assumed:
  1. AC-009-US2-09 (`Questions_Human.md` A5, 13 Nov 2026): publication and both releases are refused in a closed class.
  2. Story 5 (D1, 14 Nov 2026): a student sees the mark of each question only with the released answers.
- **Revision of 1 Dec 2026** (the spec read against Sprints 1 and 2 as built; status still Draft, not approved):
  1. No requirement waits any more: the database change SCR-1 for multiple-answer questions was merged in Sprint 2, so FR-027, AC-009-US1-10 and AC-009-US5-10 are built with the rest.
  2. The use cases have the numbers of SRS version 3 (UC-47 to UC-51, UC-61) in the header of the spec. The checklist items above were checked again; all still hold, and no [NEEDS CLARIFICATION] marker was added.
  3. No criterion was added, retired or reworded. `python3 scripts/spec_trace.py --check` reports nothing for this folder.
- **Assumptions that still needed the Product Owner's word on 1 Dec 2026**, listed in the spec under "Assumptions to confirm" and "Results of a cancelled assessment" and as open questions 10 to 15 of plan.md: a lecturer still sees the responses and versions of a cancelled attempt as a record; an extra-attempt exception with the rule "latest" overrides "highest" for that student; between equal highest scores the latest attempt is marked; question numbers of a review follow the lecturer's order; a multiple-answer response follows the same three levels; the results of an assessment that was cancelled after its publication can still be published, while its responses and answers cannot be released and it has no column in the export. "A cancelled attempt keeps its line as Cancelled" is no longer in this list: it is the decision of 14 Nov 2026 under BR8.
- **Answers of 5 Dec 2026** (`Questions_Human.md`, part G): the first five assumptions above are decided as written (G5, G6, G7, G9). The last one changed (G4, option B): nothing more of a cancelled assessment is published, so "Publish results" is refused for it; AC-009-US2-10, AC-009-US3-10 and FR-028 are new, no criterion changed. Also decided under G4: a result published before the cancellation stays visible to its student (AC-009-US3-10). UC-49 is renamed "Release responses and answers" (G8). The checklist items above still hold; no [NEEDS CLARIFICATION] marker was added.
- ".xlsx" and "Excel" appear in the spec because the file format is the requirement of US-5.5, not a design choice. References such as "Database Design" name a source document, not a technology.
- The assumptions of the draft that a non-developer had to confirm were confirmed on 14 Nov 2026 (D2 to D6): practice quizzes need publication like assessed ones; the export holds published scores only; "review" is reading and no "mark as reviewed" step is built; no notification when responses or answers are released; lecturers of the class see the answer keys of its assessments.
- The class figures of FR-004 (count, average, highest, lowest) were asked for in the description of this feature and trace to the Lecturer role in the Business Description; the backlog has no "Done when" for them. US-6.2 (participation counts) is in feature 011.
- SC-002 and SC-005 use the class size of the load target (30); the requirements set no figure for publication or export.
- The spec assumes of feature 008 (automatic grading) only what the data model guarantees: a result version 1 with one mark per question for a submitted attempt, possibly a few seconds after the submission ("Not graded" in between).
