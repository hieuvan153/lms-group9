# Documentation

Documents change through pull requests, like code. Create a folder when its first document is added.

| Document | Location | Plan task |
|---|---|---|
| Feasibility report | [reports/feasibility-report.md](reports/feasibility-report.md) | 0.3 |
| Stakeholder and viewpoint analysis | [requirements/stakeholder-analysis.md](requirements/stakeholder-analysis.md) | 0.4 |
| System-wide requirements outline | [requirements/requirements-outline.md](requirements/requirements-outline.md) | 0.5 |
| Business rules BR1–BR23 (single source; traced to stories, acceptance criteria and tests in [`specs/traceability.md`](../specs/traceability.md)) | [requirements/business-rules.md](requirements/business-rules.md) | 0.2, 0.5 |
| Product backlog and release plan | [requirements/product-backlog.md](requirements/product-backlog.md) | 0.6 |
| Definition of Done and sprint calendar | [process/definition-of-done.md](process/definition-of-done.md) | 0.8 |
| SRS version 1 (Sprint 1 scope) | [requirements/srs-v1.md](requirements/srs-v1.md) | 1.3 |
| SRS version 2 (adds the Sprint 2 scope: assessments, attempts, automatic grading; accepted 24 Nov 2026) | [requirements/srs-v2.md](requirements/srs-v2.md) | 2.3 |
| SRS version 3 (adds the Sprint 3 scope: results, reviews, regrading, exceptions, notifications, progress, audit log, backup; accepted by the Product Owner on 5 Dec 2026, merged in PR #44) | [requirements/srs-v3.md](requirements/srs-v3.md) | 3.3 |
| System architecture | [architecture/architecture.md](architecture/architecture.md) | 1.5 |
| Use case, activity, state, class and sequence diagrams, architecture diagrams, UI sketches, ERD, relational schema | [design/](design/README.md) | 1.3, 1.4, 1.5, 1.6 |
| Database scripts and design document | [`database/`](../database/README.md) | 1.6, 2.5, 3.5 |
| ERD v3, relational schema, data dictionary and Sprint 3 database review | [design/erd-v3-review.md](design/erd-v3-review.md) | 3.5 |
| Test plan and test cases, Sprint 1 | [testing/test-plan-sprint-1.md](testing/test-plan-sprint-1.md) | 1.8 |
| Test plan and test cases, Sprint 2; test report of Sprint 2 | [testing/test-plan-sprint-2.md](testing/test-plan-sprint-2.md), [testing/test-report-sprint-2.md](testing/test-report-sprint-2.md) | 2.6, 2.11 |
| Test plan of Sprint 3: regression journeys J1 to J5 and the acceptance test checklist (one line per requirement of SRS version 3) | [testing/test-plan-sprint-3.md](testing/test-plan-sprint-3.md), [testing/acceptance-checklist-sprint-3.md](testing/acceptance-checklist-sprint-3.md) | 3.10 |
| Test report of Sprint 3: pre-run of 14 Dec, system test of 20 Dec and system test after task 3.8 on 22 Dec 2026 | [testing/test-report-sprint-3.md](testing/test-report-sprint-3.md) | 3.11 |
| Test report of audit log and backup (15 Dec 2026) | [testing/test-report-sprint-3-audit-backup.md](testing/test-report-sprint-3-audit-backup.md) | 3.9 |
| API documentation: one contract per feature; extra notes on learning materials | `specs/*/contracts/api.md`, [api/learning-materials.md](api/learning-materials.md) | with each module |
| User guide: one part per role (Student, Lecturer, Admin) | [reports/user-guide.md](reports/user-guide.md) | 3.12 |
| Installation guide: install, demo data, backup, restore, restore on a second machine | [reports/installation-guide.md](reports/installation-guide.md) | 3.12 |
| Acceptance report (accepted with conditions, signed on 29 Dec 2026) | [testing/acceptance-report.md](testing/acceptance-report.md) | 4.2 |
| Final report | [reports/final-report.md](reports/final-report.md) | 4.3 |
| Demo script for the final presentation | [reports/demo-script.md](reports/demo-script.md) | 4.4 |

## Source documents

The team's working document (one Google Doc with a tab per part: business description, business rules, app functionalities, sprint documents, diagrams) and the Agile plan (Google Sheet) are kept in the team's Google Drive. The Business Description tab is the authoritative source for scope, roles and domain relationships. When a document is finalized for a milestone, export it here so the version that was submitted stays in the repository history.
