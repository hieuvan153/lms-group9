# Definition of Done and Sprint Calendar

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

## Sprint calendar

| Event | When | Who | Length |
|---|---|---|---|
| Sprint planning | First day of the sprint | Whole team | 1 hour |
| Daily scrum | Every working day | Whole team, run by the Scrum Master | 15 minutes |
| Backlog refinement | Middle of the sprint | Business Analyst, Tech Lead, Tester | 30 minutes |
| Sprint review | Last day of the sprint | Whole team | 30 minutes |
| Retrospective | After the review | Whole team | 30 minutes |

Board columns in Trello: Product Backlog, Sprint Backlog, In Progress, In Review, Testing, Done.
