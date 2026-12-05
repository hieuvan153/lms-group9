# Product Backlog

One epic per business process (BP1–BP7). Every story has the form "As a role, I want a goal so that a benefit". Story points add up to the development tasks of the sprint plan (84 points). The whole plan has 184 points because it also counts documents, Scrum events, design and testing.

The Product Owner owns this list and its order.

## Priority

- **Must**: needed for the end-to-end flow (sign in, class, material, question bank, exam, automatic grading, results). The release is not accepted without it.
- **Should**: important, but the flow works without it.
- **Could**: wanted if time allows. Dropped first.

Rank is the order inside the sprint: the team takes rank 1 first. Must stories come before Should, Should before Could.

The Should and Could stories are the scope contingency. When a sprint falls behind, the Product Owner removes Could stories first, then Should stories, starting from the lowest rank. If a dropped story leaves a gap in a Must story, the Product Owner writes the simpler rule in the SRS (for example, without US-6.4 students find changes on the class pages instead of in a notification list).

Decided for Sprint 3 on 5 Dec 2026: if plan task 3.7 runs late, the exceptions of US-4.5 are cut first, then the regrading of US-5.9; the review request and its decision (US-5.7, US-5.8) stay together. If plan task 3.8 runs late, the deadline reminder is cut first, and the clause "a student who has not submitted gets a reminder before an assessment closes" is then removed from the "Done when" of US-6.4.

| Sprint | Must | Should | Could | Total |
|---|---|---|---|---|
| 1 | 23 | 1 | 0 | 24 |
| 2 | 33 | 0 | 0 | 33 |
| 3 | 6 | 13 | 8 | 27 |
| Total | 62 (74%) | 14 (17%) | 8 (10%) | 84 |

## Sprint 1

| Rank | ID | Epic | User story | Done when | Pri | SP | Plan task |
|---|---|---|---|---|---|---|---|
| 1 | US-7.2 | BP7 | As an Admin or test user, I want to log in with a local password, and to be made to change a temporary one, so that I can work without a Microsoft account and only I know my password | Wrong password and suspended account give the same message; a temporary password forces a change before any other page | Must | 1 | 1.10 |
| 2 | US-7.3 | BP7 | As a student or lecturer, I want every page and API call checked against role and class so that only members of my class reach its content | Each role is refused on the other roles' pages and on classes it does not belong to, including by direct URL | Must | 3 | 1.10 |
| 3 | US-7.4 | BP7 | As an Admin, I want to create accounts by email, suspend them, reset local passwords and assign roles so that only the right people can use the system | A suspended account cannot sign in by either method; role changes apply at once | Must | 2 | 1.10 |
| 4 | US-7.1 | BP7 | As a student or lecturer, I want to sign in with my university Microsoft account and sign out so that I do not need another password | A Microsoft account whose email has an active LMS account opens the home page of its role; any other email is refused; sign-out ends the session | Must | 2 | 1.10 |
| 5 | US-1.1 | BP1 | As an Admin, I want to maintain courses and terms so that classes can be created for them | Course codes and term codes are unique; a term has start and end dates | Must | 1 | 1.11 |
| 6 | US-1.2 | BP1 | As an Admin, I want to create a class for a course and term and change its status so that students and lecturers see their own classes | Class code is unique in its term; students and lecturers see only their classes | Must | 2 | 1.11 |
| 7 | US-1.3 | BP1 | As an Admin, I want to assign lecturers to a class and name one responsible lecturer so that every class has one person who publishes and decides | A class cannot become active without exactly one responsible lecturer; changes keep history | Must | 2 | 1.11 |
| 8 | US-1.4 | BP1 | As an Admin, I want to import a roster from Excel (student code, full name, email) so that I do not enroll students one by one | Valid rows create enrollments and, where missing, the student account; invalid rows are listed with the reason; a lecturer of the class is never enrolled in it | Must | 2 | 1.11 |
| 9 | US-2.1 | BP2 | As a lecturer, I want to create a material and upload new versions (PDF, Office, image or zip up to 50 MB, or an external link) so that I can correct a material without losing the old version | Each upload is a new version; other types and larger files are refused; old versions stay available to lecturers | Must | 3 | 1.12 |
| 10 | US-2.2 | BP2 | As a responsible lecturer, I want to publish a version to my class by chapter or week with a release time so that students get the right material at the right time | Only the responsible lecturer can publish; switching version keeps history | Must | 3 | 1.12 |
| 11 | US-2.3 | BP2 | As a student, I want to browse and download the released materials of my classes so that I find everything for a class in one place | Unreleased, hidden or other classes' materials are refused, including by direct link | Must | 2 | 1.12 |
| 12 | US-1.5 | BP1 | As an Admin or delegated responsible lecturer, I want to suspend, withdraw or reactivate an enrollment with a reason so that access to the class follows the real roster | Every change adds a history row; a suspended student loses access to class content | Should | 1 | 1.11 |

## Sprint 2

| Rank | ID | Epic | User story | Done when | Pri | SP | Plan task |
|---|---|---|---|---|---|---|---|
| 1 | US-3.1 | BP3 | As an Admin, I want to create a question bank for a course and grant lecturers access so that only the lecturers of that course see its questions | Only granted lecturers see the bank; grants can be revoked | Must | 2 | 2.7 |
| 2 | US-3.2 | BP3 | As a lecturer, I want to write single-answer and multiple-answer multiple-choice, true/false and fill-in questions, with every edit saved as a new version, so that I can reuse questions and past exams keep the version they used | An approved version cannot be changed; each type validates its answer key; the type of a question is fixed when it is created | Must | 4 | 2.7 |
| 3 | US-3.4 | BP3 | As a lecturer, I want to build an assessment from approved questions with marks, timing and an attempt limit so that it is ready to publish to my class | The same question cannot appear twice; totals are shown; the questions of a draft can be reordered | Must | 2 | 2.8 |
| 4 | US-3.6 | BP3 | As a responsible lecturer, I want to publish an assessment so that my students can see it and take it | Publishing checks the configuration and freezes the question set; students are notified | Must | 2 | 2.8 |
| 5 | US-4.2 | BP4 | As a student, I want to start or resume an attempt so that a reload or a lost connection does not end my exam | Start is refused outside the window, without enrollment or over the limit; a running attempt is resumed; questions and options are shown in a shuffled order that stays the same when the attempt is resumed | Must | 3 | 2.9 |
| 6 | US-4.3 | BP4 | As a student, I want every answer saved and to see whether it was saved so that I do not lose work | "Saved" appears only after the server confirms; answers survive a reload; late saves are refused | Must | 4 | 2.9 |
| 7 | US-4.4 | BP4 | As a student, I want to submit, and to be submitted automatically at the deadline, so that my answers always count | An attempt is finalized once; submitting twice gives the same confirmation | Must | 4 | 2.9 |
| 8 | US-5.1 | BP5 | As a lecturer, I want objective answers graded automatically on submission so that I do not mark them by hand | Marks match the answer key of the delivered version; unanswered is zero; zero differs from ungraded | Must | 5 | 2.10 |
| 9 | US-3.3 | BP3 | As a lecturer with manage permission, I want to review and approve question versions I did not write so that every question in an assessment was checked by a second person | The author cannot approve their own version; only approved versions can be used | Must | 2 | 2.7 |
| 10 | US-4.1 | BP4 | As a student, I want to see the rules and dates of my assessments so that I know when and how I can take them | Opening and closing times, duration and attempts left are shown | Must | 2 | 2.9 |
| 11 | US-3.7 | BP3 | As a lead lecturer, I want to approve midterm and final exams before publication so that exams of my subject group are checked before students see them | A midterm or final cannot be published without approval; a rejection needs a reason; the lecturer can withdraw an exam that waits for approval | Must | 2 | 2.8 |
| 12 | US-3.5 | BP3 | As an Admin, I want to record the midterm or final exam window of a class so that these exams run only inside the official window | The assessment must open and close inside the window | Must | 1 | 2.8 |

## Sprint 3

| Rank | ID | Epic | User story | Done when | Pri | SP | Plan task |
|---|---|---|---|---|---|---|---|
| 1 | US-5.2 | BP5 | As a lecturer, I want to review the responses and results of my class so that I can check them before they are published | Lists show status and marks per student | Must | 2 | 3.6 |
| 2 | US-5.3 | BP5 | As a responsible lecturer, I want to publish results so that students see their marks only after I have checked them | Students see nothing before publication; publication is logged and notified | Must | 2 | 3.6 |
| 3 | US-5.6 | BP5 | As a student, I want to see my own published results so that I know how I did | Only my own and only published results are shown | Must | 2 | 3.6 |
| 4 | US-6.4 | BP6 | As a student or lecturer, I want in-app notifications that I can mark as read so that I notice what is new in my classes | Read state is per user; unread count is shown; a student who has not submitted gets a reminder before an assessment closes | Should | 2 | 3.8 |
| 5 | US-5.7 | BP5 | As a student, I want to request a review of a result or one item within 7 days so that a grading mistake can be corrected | Late or duplicate requests are refused with the reason; the 7 days count from the first publication of the result | Should | 2 | 3.7 |
| 6 | US-5.8 | BP5 | As a responsible lecturer, I want to accept or reject a review request and correct the score so that the final mark is right and the reason is recorded | Acceptance creates a new result version with a reason; rejection keeps the result | Should | 2 | 3.7 |
| 7 | US-5.9 | BP5 | As a responsible lecturer, I want to regrade all attempts after fixing an answer key so that every affected student gets the corrected score | Affected attempts get a new result version; old scores are kept | Should | 2 | 3.7 |
| 8 | US-7.5 | BP7 | As an Admin, I want to read the audit log so that I can find who changed what and when | Entries show actor, time, action and old and new values; they cannot be edited | Should | 3 | 3.9 |
| 9 | US-7.6 | BP7 | As an Admin, I want to back up and restore the data so that a failure does not lose it | A restore from backup gives a working system (the backup is started on the page; the restore is run with a script on the server machine, decided 14 Nov 2026) | Should | 2 | 3.9 |
| 10 | US-5.5 | BP5 | As a responsible lecturer, I want to export class results to Excel so that I can hand them to the training office | The file opens in Excel with one row per student | Could | 1 | 3.6 |
| 11 | US-6.3 | BP6 | As a lecturer, I want to post a class announcement so that all enrolled students get the same information | Enrolled students are notified | Could | 1 | 3.8 |
| 12 | US-6.1 | BP6 | As a student, I want to see my progress and deadlines so that I do not miss an assessment | Submitted, missing, open and upcoming assessments are listed | Could | 1 | 3.8 |
| 13 | US-5.4 | BP5 | As a responsible lecturer, I want to release responses and answers separately from marks so that the answer key stays hidden while the exam can still be taken | Answers of an assessed exam cannot be released while an attempt is running | Could | 1 | 3.6 |
| 14 | US-4.5 | BP4 | As a responsible lecturer, I want to record a time extension, extra attempt or cancellation so that an exceptional case is handled and can be traced | Each exception has a student, reason and effect; a cancelled attempt still counts as used | Could | 2 | 3.7 |
| 15 | US-6.2 | BP6 | As a lecturer, I want basic participation statistics of my class so that I see who has not submitted | Counts of submitted and missing attempts per assessment | Could | 1 | 3.8 |
| 16 | US-3.8 | BP3 | As a responsible lecturer, I want to replace a published assessment with a corrected one so that a mistake is fixed without touching attempts already made | The replacement is linked to the original; existing attempts stay with the original | Could | 1 | 3.6 (was 2.8; moved from Sprint 2 on 22 Nov 2026) |

## Release plan

| Sprint | Dates (2026) | Sprint goal | Stories | Points (Must / Should / Could) | Increment |
|---|---|---|---|---|---|
| 1 | 09 Nov – 20 Nov | Users sign in by role, an Admin sets up a class with its roster, and an enrolled student opens a material published by the responsible lecturer | US-7.1–7.4, US-1.1–1.5, US-2.1–2.3 | 24 (23 / 1 / 0) | Users log in by role; Admin sets up classes and rosters; lecturers publish materials that enrolled students can open |
| 2 | 23 Nov – 04 Dec | A lecturer publishes a timed assessment built from the question bank, students take it without losing answers, and it is graded automatically | US-3.1–3.7, US-4.1–4.4, US-5.1 | 33 (33 / 0 / 0) | A lecturer publishes a timed assessment; students take it; answers are graded |
| 3 | 07 Dec – 18 Dec | The responsible lecturer publishes results and students see their own; reviews, notifications, audit and backup complete the MVP | US-3.8, US-5.2–5.9, US-4.5, US-6.1–6.4, US-7.5–7.6 | 27 (6 / 13 / 8) | Results, reviews, notifications, audit and backup: the complete MVP |
| Acceptance and demo | 21 Dec – 25 Dec | The release is accepted against the SRS and presented | No new stories | – | Accepted release, final report, final presentation |

This release plan is a forecast, not a commitment. Sprint 1 has fewer story points than Sprint 2 because it also holds the SRS, the design and the project skeleton. At the Sprint 1 review the team records its velocity: the points done, counting every task of the plan Sheet and not only the stories. At the planning of Sprint 2 the Product Owner and the team re-check the load of Sprints 2 and 3 against that velocity. If a sprint plans more points than the team has shown it can finish, Could and then Should stories are taken out; if there is room, stories are pulled forward. The same check is repeated after Sprint 2.
