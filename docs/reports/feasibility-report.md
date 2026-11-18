# Feasibility Report

Online Learning & Assessment System (LMS), Group 9. Course Milestone 1.

## 1. Client and background

There is no external client. The team plays the client, using its own experience as students and the way courses are run at the university, and writes its assumptions down as decisions in the Business Description. In backlog decisions and sprint reviews the Product Owner speaks for this assumed client. The lecturer of the Software Engineering course evaluates the result in week 16.

University classes today use separate tools for materials, quizzes, announcements and grades. Students look in several places for the same class, and lecturers grade objective questions by hand or copy scores between tools.

## 2. Scope

Included in the MVP:

- class setup and enrollment (courses, terms, classes, lecturers, rosters);
- learning materials published per class with release conditions;
- question banks with versioned questions;
- practice quizzes and assessed exams: single-answer and multiple-answer multiple choice, true/false, fill-in-the-blank;
- timed attempts with autosave, resume and automatic submission;
- automatic grading, result publication, review requests and score corrections;
- announcements, notifications and basic progress;
- accounts, roles, audit log and backup.

Excluded: attendance, file-submission assignments, essay marking, forums, teaching-assistant role, AI assistance, advanced analytics, proctoring, tuition, room scheduling, video calls, self-registration and a native mobile app.

Dependencies: students and lecturers sign in with their university Microsoft account, so the application must be registered with Microsoft Entra ID and the university tenant must allow it. Accounts and rosters are still entered by an Admin or imported from Excel; a Microsoft account that is not on a roster or created by Admin gets no access. Admin and test accounts keep a local password so the system works without Microsoft. There is no email service in the MVP.

Systems replaced: none. No existing university system is switched off. The LMS replaces the present practice inside a class: quizzes on paper or in a form tool marked by hand, scores kept in Excel, materials on a shared drive and announcements in a chat group. The only data taken over is the class roster, imported from Excel.

## 3. Benefits

The benefits are for the university: lecturers, students and the faculty. The numbers are the team's estimates for one class of 30 students with six objective assessments in a term (four quizzes, a midterm and a final). They are assumptions, because there is no real client to measure.

| Benefit | Today (assumed) | With the LMS | Estimate |
|---|---|---|---|
| Less marking work for lecturers (efficiency) | A lecturer marks each paper by hand and types the score into Excel, about 2 minutes per paper | Objective questions are graded on submission | 30 papers × 2 minutes × 6 assessments = 6 hours saved per class per term |
| Faster results for students (improved service) | Results come back about a week after a quiz | Grading is finished at submission; students see the result when the lecturer publishes it, which can be the same day | From about 7 days to 1 day |
| One place per class (improved service) | Four places: a shared drive for materials, a form tool for quizzes, a chat group for announcements, Excel for grades | One site for materials, deadlines and results | From 4 places to 1 |
| Traceability (security) | No record of who changed a score | Every exam attempt, result and correction is logged: who did what and when | Not quantified |

Lecturers can also reuse questions across assessments, because questions are kept in a bank.

## 4. Technical feasibility

The product is a web application: React and TypeScript in the browser, a NestJS API, PostgreSQL, all started with Docker Compose on one machine. Every component is free and widely documented.

The hard parts are known and have a design already:

- exam timing and autosave: the deadline is stored per attempt on the server and every save is confirmed by the server;
- concurrent submission and auto-submission: one conditional update finalizes an attempt exactly once;
- access control that depends on role, class and publication state: one shared policy layer on the server.

A draft database schema (37 tables) with a smoke test of 162 cases already runs on PostgreSQL 18, so the data model is not a risk.

Skills are the main constraint: one of seven members has built a web application with this stack. The others learn while working. The plan answers this in three ways: the Tech Lead builds the project skeleton and one complete example feature first, every feature is built by a backend and a frontend developer who each stay in one layer, and every pull request is reviewed before merge.

Load target: 30 students taking an exam at the same time must work. 150 to 200 concurrent users is a stretch goal, measured only if time remains.

Rough numbers of users, data and transactions, assumed for a first term of use by one subject group:

| Item | Estimate | Basis |
|---|---|---|
| Classes | 6 | About 3 courses with 2 classes each |
| Students | About 180 | 6 classes of about 30 |
| Lecturers and Admins | About 12 lecturers, 2 Admins | 2 lecturers per class |
| Questions | About 500, about 1,000 versions | 150 to 200 per course bank, each edited once on average |
| Material files | About 200, under 2 GB | 2 files a week per class for 15 weeks, 10 MB on average (50 MB is the limit per file) |
| Exam attempts | About 1,100 per term, about 33,000 saved answers | 180 students × 6 assessments × 30 questions |
| Concurrent exam takers | 30 (acceptance target) | One class in one exam |
| Autosave requests | About 1.5 per second | 30 students changing an answer every 20 seconds |
| Autosave requests, stretch goal | About 10 per second | 200 students at the same rate |

These numbers are small for one PostgreSQL instance on one laptop, so no special hardware is needed.

## 5. Resources and effort budget

**People.** 7 members. Each member gives 8 hours a week.

| Role | Main work | Hours a week | Hours in 8 weeks |
|---|---|---|---|
| Tech Lead and Product Owner / Project Manager | Architecture, skeleton, code review, plan, backlog order | 8 | 64 |
| Scrum Master and Business Analyst | Scrum events, requirements, SRS | 8 | 64 |
| UI/UX and Frontend | Screen design, web client | 8 | 64 |
| Frontend | Web client | 8 | 64 |
| Backend and Database | API, schema, database rules | 8 | 64 |
| Backend and DevOps | API, Docker, CI | 8 | 64 |
| QA | Test plans, test cases, system test, bug tracking | 8 | 64 |
| Total | | 56 | 448 |

**Time.** The budget counts 8 weeks, course weeks 9 to 16: three two-week sprints, the week before them and one week for acceptance and the final presentation.

**Effort budget.**

| Item | Value |
|---|---|
| Capacity | 7 members × 8 hours × 8 weeks = 448 person-hours |
| Planned work | 184 story points × 1.5 hours = 276 person-hours |
| Contingency | 448 − 276 = 172 person-hours, about 62% of the estimate |

The plan in the team's Google Sheet totals 184 story points and covers every task: documents, Scrum events, design, development and testing. The 84 points of the product backlog are only the user stories inside that total.

One story point is taken as about 1.5 person-hours. This is a first guess. It is checked against the real velocity at the end of Sprint 1, and the budget is recalculated. The plan still fits the capacity as long as a point costs no more than about 2.4 hours (448 / 184).

**Scope contingency.** The product backlog marks every story Must, Should or Could. Must stories (62 of 84 points) cover the end-to-end flow: sign in, class, material, question bank, exam, automatic grading, results. Should stories (14 points) and Could stories (8 points) can be left out without breaking that flow. Together they are 22 points, 26% of the backlog, and most of them are in Sprint 3.

**Tools.** GitHub, Trello, Google Docs and Sheets, Docker Desktop. No paid service.

**Hardware.** Members' laptops. The demo runs on one laptop.

## 6. Outline plan and milestones

### 6.1 Course milestones

| Course milestone | What the team delivers | When |
|---|---|---|
| 1. Feasibility | This report | End of Sprint 0, 6 Nov |
| 2. Requirements analysis | Stakeholder analysis, requirements outline and product backlog (Sprint 0); SRS version 1 with use cases (Sprint 1) | By the end of Sprint 1, 20 Nov |
| 3. Design, implementation and testing progress | Architecture, UML diagrams and ERD; a working increment and a test report at the end of each sprint; shown in the course progress presentations on Thu 19 Nov and in the following week | Sprints 1 to 3, 9 Nov – 18 Dec |
| 4. Final report and completion | Accepted system, final report, user and installation guides, final presentation | Week 16, 21 – 25 Dec |

### 6.2 Activities, deliverables and decision points

| Period | Dates | Principal activities | Deliverables | Decision points |
|---|---|---|---|---|
| Sprint 0 | 22 Oct – 6 Nov | Form the team and roles; write down the assumed client's needs; feasibility study; stakeholder analysis; requirements outline; product backlog and estimates; set up GitHub, Trello and the plan Sheet; draft the database schema | Feasibility report, stakeholder analysis, requirements outline, product backlog, Definition of Done, draft schema with smoke test | Go or no-go on this report; scope and exclusions fixed |
| Sprint 1 | 9 – 20 Nov | SRS version 1; architecture; use case, class and sequence diagrams, ERD; project skeleton and one example feature; CI; build sign-in, class setup and materials (24 points); test plan and test cases; system test; sprint review and retrospective | SRS v1, architecture and design documents, test plan and test report, increment 1: login, class setup and materials working | End of sprint: measure velocity and re-check 1.5 hours per point; adjust the load of Sprints 2 and 3; decide whether the demo uses Microsoft sign-in or only local accounts |
| Sprint 2 | 23 Nov – 4 Dec | Extend SRS and design for assessments; throw-away prototype of timer and autosave in the first days; build question bank, assessment setup, exam taking and automatic grading (34 points); test cases; system test; review and retrospective | SRS v2, test report, increment 2: a timed assessment is published, taken and graded | After the prototype: keep the autosave design or switch to the fallback. End of sprint: decide which Should and Could stories stay in Sprint 3 |
| Sprint 3 | 7 – 18 Dec | Extend SRS and design for results; build results, reviews, notifications, audit and backup (26 points); system test of the whole flow; load test with 30 users; bug fixing | SRS v3, test report, load test result, increment 3: release candidate | 18 Dec: feature freeze, what is not done is left out of the release; measure the 150 to 200 stretch goal only if time remains |
| Week 16 | 21 – 25 Dec | Acceptance test against the SRS; bug fixes only; user and installation guides; final report; rehearsal | Accepted system, final report, guides, final presentation and demo | Accept the release for the demo |

## 7. Progress monitoring and scope control

- **Daily scrum.** 15 minutes every working day: what was done, the plan for today, obstacles. The Scrum Master follows up on blockers.
- **Trello board.** Every task, story and bug is a card. The columns Product Backlog, Sprint Backlog, In Progress, In Review, Testing and Done show at any time what is late.
- **Sprint burndown.** Kept in the plan Sheet. The Scrum Master updates the remaining points after the daily scrum.
- **Weekly plan check.** Once a week the Project Manager compares the plan Sheet with the board: points done against points planned, and the open tasks of each member against their 8 hours.
- **Sprint review.** The increment is shown to the Product Owner, who stands in for the client. Stories done and not done are listed and the velocity is recorded.
- **Scope rule.** If the burndown at the weekly check shows that the sprint's stories will not all be done, the Product Owner removes Could stories first, then Should stories. A Must story is never dropped for a Should or Could story. A Must story that is not done moves to the next sprint and pushes out Should and Could stories there.
- **Plan revision.** The release plan is revised at the end of every sprint, using the measured velocity.

## 8. Risks and fallback plans

| Risk | Likelihood | Impact | Fallback |
|---|---|---|---|
| Most members are new to the stack | High | High | Skeleton and example feature first; pairing; narrow ownership per layer; review of every pull request |
| Exam timer and autosave are wrong or lose answers | Medium | High | Throw-away prototype before coding; fallback is saving each answer on change with no client-side queue |
| Sprint 1 starts late because design was not finished in Sprint 0 | High | Medium | Design tasks moved to the first days of Sprint 1; Sprint 3 has a buffer day and holds most of the Should and Could stories, which can be dropped |
| The estimate of 1.5 hours per point is too low | Medium | High | 172 hours of contingency; calibration checked after Sprint 1; Could and Should stories dropped if a point costs more than about 2.4 hours |
| Security mistakes in login and permissions | Medium | High | Server-side checks only, one policy layer, a second backend developer reviews this module |
| The university tenant blocks sign-in to an application registered by students | Medium | Medium | Local password login stays available for Admin and demo accounts; the demo can run entirely on it |
| A member is unavailable for a week | Medium | Medium | Two people per feature; Could and Should stories dropped first |
| Demo machine fails | Low | High | Second laptop prepared from the installation guide; backup video of the demo |

## 9. Alternatives considered

- Use an existing product (Moodle, Google Classroom with Forms). It works, but leaves nothing to build and does not meet the course goal.
- Build only the exam module. Lower risk, but an exam needs classes, enrollment and questions anyway, so the saving is small.
- Build a mobile app. Rejected: exams and question editing need a large screen, and it would double the frontend work.

## 10. Recommendation

Go. The planned work is 276 of 448 available hours, and 26% of the backlog can be dropped without breaking the main flow. The scope fits three sprints if the team keeps the exclusions above, accepts 30 concurrent users as the acceptance target, and drops Could stories and then Should stories before any Must story when a sprint falls behind.
