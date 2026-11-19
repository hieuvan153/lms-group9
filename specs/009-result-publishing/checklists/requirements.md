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
  1. Story 2, scenario 9 (`Questions_Human.md` A5, 13 Nov 2026): publication and both releases are refused in a closed class.
  2. Story 5 (D1, 14 Nov 2026): a student sees the mark of each question only with the released answers.
- **One requirement cannot be built yet**: FR-027 (multiple-answer questions, added because of answer C3) needs the database change SCR-1 requested by feature 005. The spec says so in FR-027, in story 1 scenario 10 and story 5 scenario 10; FR-001 to FR-026 do not depend on it.
- **Assumptions made while applying the answers of 14 Nov 2026**, listed in the spec under "Assumptions to confirm", still need the Product Owner's word: a cancelled attempt keeps its line as "Cancelled" (it does not disappear); a lecturer still sees the responses and versions of a cancelled attempt as a record; an extra-attempt exception with the rule "latest" overrides "highest" for that student; between equal highest scores the latest attempt is marked; question numbers of a review follow the lecturer's order; a multiple-answer response follows the same three levels.
- ".xlsx" and "Excel" appear in the spec because the file format is the requirement of US-5.5, not a design choice. References such as "Database Design" name a source document, not a technology.
- The assumptions of the draft that a non-developer had to confirm were confirmed on 14 Nov 2026 (D2 to D6): practice quizzes need publication like assessed ones; the export holds published scores only; "review" is reading and no "mark as reviewed" step is built; no notification when responses or answers are released; lecturers of the class see the answer keys of its assessments.
- The class figures of FR-004 (count, average, highest, lowest) were asked for in the description of this feature and trace to the Lecturer role in the Business Description; the backlog has no "Done when" for them. US-6.2 (participation counts) is in feature 011.
- SC-002 and SC-005 use the class size of the load target (30); the requirements set no figure for publication or export.
- The spec assumes of feature 008 (automatic grading) only what the data model guarantees: a result version 1 with one mark per question for a submitted attempt, possibly a few seconds after the submission ("Not graded" in between).
