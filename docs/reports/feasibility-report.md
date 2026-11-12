# Feasibility Report

Online Learning & Assessment System (LMS), Group 9. Course Milestone 1.

## 1. Client and background

There is no external client. The team plays the client, using its own experience as students and the way courses are run at the university, and writes its assumptions down as decisions in the Business Description. The lecturer of the Software Engineering course evaluates the result in week 16.

University classes today use separate tools for materials, quizzes, announcements and grades. Students look in several places for the same class, and lecturers grade objective questions by hand or copy scores between tools.

## 2. Scope

Included in the MVP:

- class setup and enrollment (courses, terms, classes, lecturers, rosters);
- learning materials published per class with release conditions;
- question banks with versioned questions;
- practice quizzes and assessed exams: single-answer multiple choice, true/false, fill-in-the-blank;
- timed attempts with autosave, resume and automatic submission;
- automatic grading, result publication, review requests and score corrections;
- announcements, notifications and basic progress;
- accounts, roles, audit log and backup.

Excluded: attendance, file-submission assignments, essay marking, forums, teaching-assistant role, AI assistance, advanced analytics, proctoring, tuition, room scheduling, video calls, self-registration and a native mobile app.

Dependencies: students and lecturers sign in with their university Microsoft account, so the application must be registered with Microsoft Entra ID and the university tenant must allow it. Accounts and rosters are still entered by an Admin or imported from Excel; a Microsoft account that is not on a roster or created by Admin gets no access. Admin and test accounts keep a local password so the system works without Microsoft. There is no email service in the MVP.

## 3. Benefits

- Students find materials, deadlines and results of a class in one place.
- Lecturers stop grading objective questions by hand and can reuse questions across assessments.
- Every exam attempt, result and correction can be traced: who did what and when.
- For the team: practice of a full Agile project, from requirements to a tested release.

## 4. Technical feasibility

The product is a web application: React and TypeScript in the browser, a NestJS API, PostgreSQL, all started with Docker Compose on one machine. Every component is free and widely documented.

The hard parts are known and have a design already:

- exam timing and autosave: the deadline is stored per attempt on the server and every save is confirmed by the server;
- concurrent submission and auto-submission: one conditional update finalizes an attempt exactly once;
- access control that depends on role, class and publication state: one shared policy layer on the server.

A draft database schema (37 tables) with a smoke test of 162 cases already runs on PostgreSQL 18, so the data model is not a risk.

Skills are the main constraint: one of seven members has built a web application with this stack. The others learn while working. The plan answers this in three ways: the Tech Lead builds the project skeleton and one complete example feature first, every feature is built by a backend and a frontend developer who each stay in one layer, and every pull request is reviewed before merge.

Load target: 30 students taking an exam at the same time must work. 150 to 200 concurrent users is a stretch goal, measured only if time remains.

## 5. Resources

- People: 7 members in roles (Tech Lead and Project Manager, Scrum Master and Business Analyst, UI/UX and Frontend, Frontend, Backend and Database, Backend and DevOps, QA).
- Time: three two-week sprints, then one week for acceptance and the final presentation. The plan totals 184 story points.
- Tools: GitHub, Trello, Google Docs and Sheets, Docker Desktop. No paid service.
- Hardware: members' laptops. The demo runs on one laptop.

## 6. Outline plan and milestones

| Period | Dates | Result |
|---|---|---|
| Sprint 0 | 22 Oct – 6 Nov | Feasibility report, requirements outline, product backlog, Definition of Done |
| Sprint 1 | 9 – 20 Nov | SRS v1, design (UML, ERD), skeleton; login, class setup and materials working |
| Sprint 2 | 23 Nov – 4 Dec | Question bank, assessment setup, exam taking, automatic grading |
| Sprint 3 | 7 – 18 Dec | Results, reviews, notifications, audit; release candidate |
| Week 16 | 21 – 25 Dec | Acceptance, final report, final presentation |

## 7. Risks and fallback plans

| Risk | Likelihood | Impact | Fallback |
|---|---|---|---|
| Most members are new to the stack | High | High | Skeleton and example feature first; pairing; narrow ownership per layer; review of every pull request |
| Exam timer and autosave are wrong or lose answers | Medium | High | Throw-away prototype before coding; fallback is saving each answer on change with no client-side queue |
| Sprint 1 starts late because design was not finished in Sprint 0 | High | Medium | Design tasks moved to the first days of Sprint 1; scope of Sprint 3 has a buffer day and Should-have stories that can be dropped |
| Security mistakes in login and permissions | Medium | High | Server-side checks only, one policy layer, a second backend developer reviews this module |
| The university tenant blocks sign-in to an application registered by students | Medium | Medium | Local password login stays available for Admin and demo accounts; the demo can run entirely on it |
| A member is unavailable for a week | Medium | Medium | Two people per feature; Should-have stories dropped first |
| Demo machine fails | Low | High | Second laptop prepared from the installation guide; backup video of the demo |

## 8. Alternatives considered

- Use an existing product (Moodle, Google Classroom with Forms). It works, but leaves nothing to build and does not meet the course goal.
- Build only the exam module. Lower risk, but an exam needs classes, enrollment and questions anyway, so the saving is small.
- Build a mobile app. Rejected: exams and question editing need a large screen, and it would double the frontend work.

## 9. Recommendation

Go. The scope fits three sprints if the team keeps the exclusions above, accepts 30 concurrent users as the acceptance target, and drops Should-have stories (exceptions, replacing a published assessment) before any Must-have story when a sprint falls behind.
