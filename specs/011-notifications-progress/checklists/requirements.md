# Specification Quality Checklist: Notifications and progress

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

- **No [NEEDS CLARIFICATION] marker remains.** The one marker of the draft (story 1: notifications for lecturers) was answered on 14 Nov 2026 (D15): nothing more than the BR23 record of feature 007. The questions D15 to D19 are all answered; the section "Decisions of 14 Nov 2026" of the spec lists them.
- **Deadline reminders were added on 14 Nov 2026 (D17)** as story 6 with FR-025 to FR-028 and SC-008; the draft had none. The answer fixes only that reminders are needed. The spec chose the simplest reading and lists it under Assumptions for the Product Owner to confirm: 24 hours before closing, once per assessment, students without a submitted attempt, every published assessment, a check every 5 minutes, and the rank of the story in the sprint. BR20 and the product backlog do not mention reminders yet.
- FR-026 names the 5-minute check. Like FR-003, it is kept as a requirement because a success criterion (SC-008) depends on the interval.
- FR-003 says that the page asks the server every 60 seconds and uses no permanent connection. This is a decision of the architecture (section 8) and of the Database Design, which the feature description asks to state; it is kept as a requirement because SC-001 depends on the interval.
- Confirmed on 14 Nov 2026 and no longer assumptions: no notification for a material with a later release time (D16); announcements cannot be edited or removed and any lecturer of the class may post (D18); the meaning of "Missing" and progress only for classes with an active enrollment (D19). Still assumptions that a non-developer should confirm at backlog refinement: the details of the reminder named above; the 5,000-character limit; "Upcoming" covering both not yet open and open; the added state "In progress".
- US-6.2 belongs to this feature (plan task 3.8). The statistics of marks that the result review needs are in feature 009; the two do not overlap.
- SC-003 (30 students, 3 seconds) uses the class size of the load target (NFR1); the requirements set no figure for notifications.
