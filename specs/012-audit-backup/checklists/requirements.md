# Specification Quality Checklist: Audit log and backup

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

- **No [NEEDS CLARIFICATION] marker remains.** The two markers of the draft were answered on 14 Nov 2026 as the draft assumed (`Questions_Human.md` D22 and D20):
  1. Story 4: the restore is a written procedure run with a script on the server machine, not a function inside the application.
  2. FR-005: the old and new scores of a correction stay out of the audit entry that the Admin reads; they are in the result history.
- The assumption that was left to confirm on 14 Nov 2026 is settled: the attempts that are cancelled together with their assessment get no audit entry of their own (feature 007 is built this way; its plan was approved on 24 Nov 2026).
- "Database" and "material files" appear in the spec because US-7.6 and Architecture 6.1 define the backup by these two things; no product or tool is named.
- BR14 was named together with BR15 in the description of this feature, but its status in the business rules is "Later". The spec says so in its header and contains no requirement for it.
- The list of audited changes (story 2) is derived from the words of NFR7, BR15 and Architecture 6.2; no source gives the list change by change. The Product Owner confirmed it as sufficient on 14 Nov 2026 (D21); the withdrawal from approval, decided the same day for feature 006, was added to its Assessments line.
- Of features 007 and 008 the list contains one change, the BR23 record of feature 007; saving answers, submission and automatic grading are not audited changes. The coverage test of story 2 is the safeguard if a feature adds one later.
- Feature 005 records the archiving of a question as an entry of its own. The list of story 2 does not name it and does not forbid it; the spec says so under the list.
- SC-005 and SC-006 (2 minutes, 15 minutes) are targets chosen for this spec; the requirements set no figure.
- **Revision of 1 Dec 2026** (against the code of Sprints 1 and 2): no criterion and no requirement changed its text; all items above still hold. The header of the spec names SRS version 3 for UC-23 to UC-25. Two assumptions are to confirm with the Product Owner before the pages are built: the reason of an entry is shown to the Admin as typed (it may speak about a question or an answer), and the "Kind of change" filter offers the kinds of record, so that "results published" is found under "Assessments". They are written as assumptions in the spec, not as [NEEDS CLARIFICATION] markers, because the spec states the behaviour it assumes. The specification stays a draft until the Product Owner approves it.
- **Decisions of 5 Dec 2026** (`Questions_Human.md`, section G): the two assumptions of 1 Dec 2026 are settled. G17: the reason of an entry is shown to the Admin as typed (unchanged). G18: the "Kind of change" filter offers the seven areas of the list of story 2, not the kinds of record, so "results published" is found under "Results"; AC-012-US1-04 was reworded and AC-012-US1-10 added. G19: the retirement of a question version is added to the Question banks line of the list. No [NEEDS CLARIFICATION] marker and no assumption to confirm remains in the spec.
