# Definition of Done and Sprint Calendar

## Scrum roles

| Role | Who | Responsibility |
|---|---|---|
| Product Owner | The Business Analyst (Hoàng Bảo Long) | Speaks for the assumed client. Writes the user stories, owns the order of the product backlog and keeps it up to date. Accepts or rejects stories in the sprint review |
| Scrum Master | The Business Analyst (Hoàng Bảo Long) | Runs the Scrum events, keeps the Trello board and the burndown chart current, follows up on blockers |
| Development Team | All seven members, including the member above | Estimates the stories, selects the work of the sprint, designs, builds and tests it |

## Definition of Done

A user story is done when all of these hold:

1. Its acceptance criteria pass, checked by someone other than the author.
2. Server-side permission checks exist for every new endpoint, with at least one negative test.
3. Unit or API tests cover the business rules it touches, and all tests pass.
4. The code is reviewed in a pull request and merged into `main`; the automated checks are green.
5. The Tester has run the story's test cases and there is no open critical or high bug.
6. It can be shown in the sprint review on the demo machine with seed data.
7. Documents affected by the change (SRS, design, API notes) are updated.

A document task is done when it is reviewed by one other member and placed in the team document or the repository.

## Sprint events

| Event | When | Who | Length | What happens |
|---|---|---|---|---|
| Sprint planning | First day of the sprint | Whole team | 1 hour | The Product Owner presents the top of the product backlog. The team agrees the sprint goal, selects the highest-ranked stories it can finish, and breaks them into tasks on the Sprint Backlog |
| Daily scrum | Every working day | Whole team, run by the Scrum Master | 15 minutes | Each member: done since the last meeting, plan for today, obstacles |
| Backlog refinement | Middle of the sprint | Led by the Product Owner, with the Scrum Master and the Tester | 30 minutes | Stories of the next sprint are clarified, re-estimated and re-ordered; change requests are decided |
| Sprint review | Last day of the sprint | Whole team | 30 minutes | The team demos the increment on the demo machine to the Product Owner, who stands in for the client. Each story is listed as done or not done against the Definition of Done. Stories that are not done go back to the product backlog |
| Retrospective | After the review | Whole team | 30 minutes | The team looks at the sprint burndown chart and the velocity (points done against points planned), and agrees what to change in the next sprint |

Board columns in Trello: Product Backlog, Sprint Backlog, In Progress, In Review, Testing, Done.

## Sprint calendar

| Period | Dates (2026) | Fixed points |
|---|---|---|
| Sprint 0 | Thu 22 Oct – Fri 06 Nov | Planning documents and set-up |
| Sprint 1 | Mon 09 Nov – Fri 20 Nov | Planning Mon 09 Nov; course progress presentation Thu 19 Nov; review and retrospective Fri 20 Nov |
| Sprint 2 | Mon 23 Nov – Fri 04 Dec | Planning Mon 23 Nov; course progress presentation in the week of 23 Nov; review and retrospective Fri 04 Dec |
| Sprint 3 | Mon 07 Dec – Fri 18 Dec | Planning Mon 07 Dec; review and retrospective Fri 18 Dec |
| Acceptance and demo | Mon 21 Dec – Fri 25 Dec | Acceptance test, final report, final presentation in this week |

The sprint goals are in the release plan of the product backlog.
