# Working with the specs

How each member of Group 9 uses the feature folders in `specs/`. The assignment follows the RESPONSIBLE column of the Agile plan (Google Sheet): for a development task the first name builds the backend and the second builds the frontend.

## 1. What a feature folder is

Each folder `specs/NNN-name/` describes one development task of the plan.

| File | Answers | Read it when |
|---|---|---|
| `spec.md` | What the feature does and why: user stories, acceptance scenarios (Given / When / Then), requirements FR-…, success criteria | Before anything else |
| `plan.md` | How it is built: files to add or change, design decisions, database rules that can refuse a request, open questions | Before you write code |
| `data-model.md` | Which tables, columns and states the feature uses | When you touch the database or a service |
| `contracts/api.md` | Every endpoint: who may call it, request, response, errors | When backend and frontend agree on the interface |
| `quickstart.md` | How to check the feature by hand on a local setup | When you test or demo |
| `tasks.md` | The ordered work list; each task names its file and how to verify it | Every day |

The rules for all features are in `.specify/memory/constitution.md`; the shared conventions (folder layout, API envelope, status codes, tests) are in `specs/README.md`.

## 2. The steps for one feature

1. **Approve.** The Product Owner approves `spec.md`; the Tech Lead approves `plan.md`. Questions are answered in `Questions_Human.md` first (a copy to tick online: https://docs.google.com/document/d/1u6dWjH1aT0ci75inCJ-AmU0c_M5C1oK6MFibxSVyIHA/edit). No code before both approvals.
2. **Make cards.** The Scrum Master turns `tasks.md` into Trello cards: one card per phase (or per task for the long phases), with the task ids in the card title, for example "003 T021–T027 roster import, backend". The "Depends on" line at the top of `tasks.md` gives the order between features.
3. **Build.** Take a card, create a branch (`feat/bp1-roster-import`), and do the tasks in order. Tests come first: write the test of a task, see it fail, then write the code. Tasks marked `[P]` can be done at the same time by different people.
4. **Tick.** In the same pull request, change `- [ ]` to `- [x]` for the tasks you finished in `tasks.md`.
5. **Check.** The tester follows `quickstart.md` and the table at the end of `tasks.md` that maps every acceptance scenario to a test.
6. **Change.** If the code cannot follow the spec, or the spec is wrong, do not work around it silently: open a Trello card, get the Product Owner's or Tech Lead's decision, and change the spec in the same pull request as the code (change control in `CONTRIBUTING.md`).

A feature is done when every task is ticked, the acceptance scenarios pass, and the Definition of Done is met.

## 3. With a coding assistant (optional)

The repository contains the Spec Kit skills in `.claude/skills/`. A member who uses Claude Code can run `/speckit-implement` inside a feature branch to work through `tasks.md`, `/speckit-analyze` to check that spec, plan and tasks agree, and `/speckit-converge` to list what is still missing. The assistant follows the same constitution. You stay responsible for the code: read it, run the tests, and be able to explain it in the review. A member who does not use an assistant simply follows `tasks.md` by hand.

Two more skills are enabled for everyone who opens the repository in Claude Code (`.claude/settings.json`; Claude Code asks once to install the two plugins). They are used from Sprint 2 on.

| Skill | Used for | By whom | What it must not do |
|---|---|---|---|
| `karpathy-guidelines` (plugin `andrej-karpathy-skills`) | Every task where the assistant writes, changes or reviews code. It is principles III to VI of the constitution as instructions for the assistant: state assumptions, write the minimum, touch only what the task needs, turn the task into a check and run it | Every developer | It does not replace `tasks.md`: the check of a task is its "verify" part and the criterion id it names |
| `ui-ux` (plugin `evon`, called as `/evon:ui-ux`) | Screens: the design of the screens of a feature before its frontend tasks start (plan tasks 2.4 and 3.4), a review of a screen that is built, and the look of a new shared component | The UI/UX designer for the design; the frontend developer of the feature for building and review | It decides layout, style and how each state looks (empty, loading, error, locked). It does not decide what a screen contains or does: fields, labels, messages, who sees which control and the error codes come from `spec.md`, `plan.md` and `contracts/api.md`. It does not write request logic; the data hooks are tasks of `tasks.md` |

How the screen design fits the steps of section 2:

1. Before the first frontend task of a feature, the UI/UX designer runs `/evon:ui-ux` with the "Client" section of `plan.md` and the user stories of `spec.md` as the brief, for all screens of the feature at once. The skill first reads what the client already has (it reports one line starting with "Audit:"), then proposes two or three wireframes. The designer chooses one; the frontend developer of the feature is in that review.
2. The choice is recorded in `DESIGN.md` at the repository root (the skill writes it): the look that was chosen, what the Product Owner or the designer asked for, and the list of screens built. Every later run of the skill, by any member, reads this file first, so that the screens of different developers look like one application. The file is changed by pull request like any document.
3. The frontend developer builds the screen from the chosen wireframe and the shared components (`frontend/src/components/ui`, `frontend/src/shared/ui`). A component that exists is reused, not built a second time. Before the pull request the developer asks the skill to review the built screen ("review this screen") and attaches the screenshots.
4. If the chosen design needs something the spec does not have (a field, a state, a message), that is a change to the spec: step 6 of section 2.

A member who does not use an assistant follows `DESIGN.md` and the existing screens by hand.

## 4. Who uses what

### Nguyễn Lê Hiểu Văn — Tech Lead, Project Manager, Product Owner

- Approves every `spec.md` (as Product Owner) and every `plan.md` (as Tech Lead); answers `Questions_Human.md` with the Scrum Master.
- Builds the backend of 002 Sign-in and access control (plan task 1.10), 007 Exam taking (2.9) and 010 Review requests, regrading and exceptions (3.7).
- Reads first: `plan.md` and `data-model.md` of those features; the "Open questions" of all plans.
- Reviews every pull request that touches sign-in, permissions, grading or `database/`.

### Hoàng Bảo Long — Scrum Master, Business Analyst

- Reviews every `spec.md` with the Product Owner against the SRS and the business rules; records the answers of `Questions_Human.md` in the SRS.
- Turns each `tasks.md` into Trello cards and follows the "Depends on" order; uses the "Independent Test" of each user story as the demo script of the sprint review.
- Reads first: `spec.md` of every feature; the phase list of every `tasks.md`.
- Writes the acceptance checklist (3.10, with Dovydas) from the acceptance scenarios, and the user guides (3.12, with Kiên) from the `quickstart.md` files.

### Nguyễn Trà My — UI/UX Designer, Frontend Developer

- Designs the screens (1.4, 2.4, 3.4) from the user stories in `spec.md` and the sketches in `docs/design/ui-sketch.md`; from Sprint 2 on with the skill `/evon:ui-ux` (section 3), and keeps `DESIGN.md` up to date.
- Builds the frontend of 003 Classes and enrollment (1.11), 007 Exam taking (2.9) and 011 Notifications and progress (3.8).
- Reads first: `spec.md` (user stories, edge cases), `contracts/api.md` (data on each screen, error codes to show), then the frontend tasks in `tasks.md` (files under `frontend/src/features/`).

### Nguyễn Hồng Quân — Frontend Developer

- Builds the frontend part of 001 Project skeleton (1.7, with Kiên) and the frontend of 002 Sign-in and access control (1.10), 004 Learning materials (1.12), 005 Question bank (2.7), 006 Assessment setup and publishing (2.8), 009 Result publishing and export (3.6) and 010 Review requests, regrading and exceptions (3.7).
- Reads first: `contracts/api.md`, then the frontend tasks in `tasks.md`; `specs/README.md` for the client folder rules.
- Agrees the contract with the backend developer of the feature before either side starts; a change to the contract is made in `contracts/api.md` first.

### Nguyễn Lê Minh Hoàng — Backend Developer, Database Developer

- Builds the backend of 004 Learning materials (1.12), 005 Question bank (2.7), 008 Automatic grading (2.10) and 011 Notifications and progress (3.8).
- Owns the database: checks the `data-model.md` of every feature against `database/`, and reviews every pull request that touches `database/`. The plans do not change the schema; if one seems to need it, that is a change request.
- Reads first: `data-model.md` and the list of database rule ids in `plan.md`, then the backend tasks in `tasks.md`.

### Phạm Trung Kiên — Backend Developer, DevOps

- Leads 001 Project skeleton (1.7): repository layout, Docker Compose, CI, seed data. Every other feature depends on it, so it is done first.
- Builds the backend of 003 Classes and enrollment (1.11), 006 Assessment setup and publishing (2.8), 009 Result publishing and export (3.6) and 012 Audit log and backup (3.9).
- Reads first: `plan.md` (project structure, test approach) and `quickstart.md` of 001; then `plan.md` and the backend tasks of his features.
- Writes the installation guide (3.12) from the `quickstart.md` of 001 and 012.

### Dovydas Gelmanas — QA / Tester

- For every feature: reads the acceptance scenarios and edge cases in `spec.md`, follows `quickstart.md`, and owns the test tasks in `tasks.md` (API tests in `backend/test/`, journeys in `e2e/`).
- Uses the table at the end of each `tasks.md` to see that every acceptance scenario has a test, and adds the cases to the sprint test plan (1.8, 2.6, 3.10).
- Runs the system tests at the end of each sprint (1.13, 2.11, 3.11) and reports bugs on Trello with the scenario number, for example "004 US2 scenario 5".

## 5. Order of the features

| Sprint | Order | Features |
|---|---|---|
| 1 | 001 first, then 002, then 003 and 004 in parallel | 001 Project skeleton, 002 Sign-in and access control, 003 Classes and enrollment, 004 Learning materials |
| 2 | 005 and 006 first, then 007, then 008 | 005 Question bank, 006 Assessment setup and publishing, 007 Exam taking, 008 Automatic grading |
| 3 | 009 first, then 010; 011 and 012 in parallel with them | 009 Result publishing and export, 010 Review requests, regrading and exceptions, 011 Notifications and progress, 012 Audit log and backup |

The exact dependencies are on the "Depends on" line of each `tasks.md`.
