# Design

Version 1 of the design (Sprint 1), updated on 12 Nov 2026 for the decided business rules and for the notation taught in the course. Draft until the team review. Notes are in Vietnamese; text inside the diagrams is English. Order of work: use cases, class diagram, sequence diagrams, then the ERD and the relational schema.

| Document | Content |
|---|---|
| [use-case.md](use-case.md) | 3 use case diagrams by business process (BP1–BP7) |
| [activity-state-diagram.md](activity-state-diagram.md) | 2 activity diagrams and 3 state diagrams for the Sprint 1 scope; 4 state diagrams for the Sprint 2 scope (question version, assessment, approval request, attempt) |
| [ui-sketch.md](ui-sketch.md) | 6 low-fidelity sketches of the Sprint 1 screens |
| [prototype/](prototype/README.md) | Clickable prototype of the exam screens (Sprint 2, task 2.4) and the script for the test with two students |
| [architecture-diagram.md](architecture-diagram.md) | Component, deployment and package diagrams |
| [class-diagram.md](class-diagram.md) | 3 class diagrams of the domain, and 2 diagrams of the design classes of Sprint 1 |
| [sequence-diagram.md](sequence-diagram.md) | 6 sequence diagrams of the main flows, drawn with objects and operations |
| [erd.md](erd.md) | ERD overview and 6 detailed ERDs, in the notation of the Database course slides |
| [relational-schema.md](relational-schema.md) | Relational schema overview (37 tables) and 6 detailed schemas, with the mapping rules |
| [flows.md](flows.md) | Business flow and the exam-attempt sequence from the first draft |

`images/` holds the SVG files shown in the notes. `drawio/` holds editable copies, one page per diagram; open them at app.diagrams.net.

The use case specifications are in the [SRS](../requirements/srs-v1.md); the architecture description is in [architecture.md](../architecture/architecture.md). The SQL that the ERD and the schema describe is in [`database/`](../../database/README.md). Business rules (BR1–BR23) and system functions (F codes) are in the team's working document (Google Doc).
