# Product Backlog

One epic per business process (BP1–BP7). Story points add up to the development tasks of the sprint plan (84 points). Priority: M = Must have, S = Should have (dropped first if a sprint falls behind).

## Sprint 1

| ID | Epic | User story | Done when | Pri | SP | Plan task |
|---|---|---|---|---|---|---|
| US-7.1 | BP7 | As a student or lecturer, I want to sign in with my university Microsoft account and sign out | A Microsoft account whose email has an active LMS account opens the home page of its role; any other email is refused; sign-out ends the session | M | 2 | 1.10 |
| US-7.2 | BP7 | As an Admin or test account, I want to log in with a local password, and must change a temporary one | Wrong password and suspended account give the same message; a temporary password forces a change before any other page | M | 1 | 1.10 |
| US-7.3 | BP7 | As the system, I want every page and API call checked against role and class so that users see only what they may | Each role is refused on the other roles' pages and on classes it does not belong to, including by direct URL | M | 3 | 1.10 |
| US-7.4 | BP7 | As an Admin, I want to create accounts by email, suspend them, reset local passwords and assign roles | A suspended account cannot sign in by either method; role changes apply at once | M | 2 | 1.10 |
| US-1.1 | BP1 | As an Admin, I want to maintain courses and terms | Course codes and term codes are unique; a term has start and end dates | M | 1 | 1.11 |
| US-1.2 | BP1 | As an Admin, I want to create a class for a course and term and change its status; users see their own classes | Class code is unique in its term; students and lecturers see only their classes | M | 2 | 1.11 |
| US-1.3 | BP1 | As an Admin, I want to assign lecturers and name one responsible lecturer | A class cannot become active without exactly one responsible lecturer; changes keep history | M | 2 | 1.11 |
| US-1.4 | BP1 | As an Admin, I want to import a roster from Excel (student code, full name, email) | Valid rows create enrollments and, where missing, the student account; invalid rows are listed with the reason; a lecturer of the class is never enrolled in it | M | 2 | 1.11 |
| US-1.5 | BP1 | As an Admin or delegated responsible lecturer, I want to suspend, withdraw or reactivate an enrollment with a reason | Every change adds a history row; a suspended student loses access to class content | M | 1 | 1.11 |
| US-2.1 | BP2 | As a lecturer, I want to create a material and upload new versions (PDF, Office, image or zip up to 50 MB, or an external link) | Each upload is a new version; other types and larger files are refused; old versions stay available to lecturers | M | 3 | 1.12 |
| US-2.2 | BP2 | As a responsible lecturer, I want to publish a version to my class by chapter or week with a release time | Only the responsible lecturer can publish; switching version keeps history | M | 3 | 1.12 |
| US-2.3 | BP2 | As a student, I want to browse and download released materials of my classes | Unreleased, hidden or other classes' materials are refused, including by direct link | M | 2 | 1.12 |

## Sprint 2

| ID | Epic | User story | Done when | Pri | SP | Plan task |
|---|---|---|---|---|---|---|
| US-3.1 | BP3 | As an Admin, I want to create a question bank for a course and grant lecturers access | Only granted lecturers see the bank; grants can be revoked | M | 2 | 2.7 |
| US-3.2 | BP3 | As a lecturer, I want to write multiple-choice, true/false and fill-in questions; editing creates a new version | An approved version cannot be changed; each type validates its answer key | M | 4 | 2.7 |
| US-3.3 | BP3 | As a lecturer with manage permission, I want to review and approve question versions I did not write | The author cannot approve their own version; only approved versions can be used | M | 2 | 2.7 |
| US-3.4 | BP3 | As a lecturer, I want to build an assessment from approved questions with marks, timing and attempt limit | The same question cannot appear twice; totals are shown | M | 2 | 2.8 |
| US-3.5 | BP3 | As an Admin, I want to record the midterm or final exam window of a class | The assessment must open and close inside the window | M | 1 | 2.8 |
| US-3.6 | BP3 | As a responsible lecturer, I want to publish an assessment | Publishing checks the configuration and freezes the question set; students are notified | M | 2 | 2.8 |
| US-3.7 | BP3 | As a lead lecturer, I want to approve midterm and final exams before publication | A midterm or final cannot be published without approval; a rejection needs a reason | M | 2 | 2.8 |
| US-3.8 | BP3 | As a responsible lecturer, I want to replace a published assessment with a corrected one | The replacement is linked to the original; existing attempts stay with the original | S | 1 | 2.8 |
| US-4.1 | BP4 | As a student, I want to see the rules and dates of my assessments | Opening and closing times, duration and attempts left are shown | M | 2 | 2.9 |
| US-4.2 | BP4 | As a student, I want to start or resume an attempt | Start is refused outside the window, without enrollment or over the limit; a running attempt is resumed | M | 3 | 2.9 |
| US-4.3 | BP4 | As a student, I want every answer saved and to see whether it was saved | "Saved" appears only after the server confirms; answers survive a reload; late saves are refused | M | 4 | 2.9 |
| US-4.4 | BP4 | As a student, I want to submit, and to be submitted automatically at the deadline | An attempt is finalized once; submitting twice gives the same confirmation | M | 4 | 2.9 |
| US-5.1 | BP5 | As the system, I want to grade objective answers on submission | Marks match the answer key of the delivered version; unanswered is zero; zero differs from ungraded | M | 5 | 2.10 |

## Sprint 3

| ID | Epic | User story | Done when | Pri | SP | Plan task |
|---|---|---|---|---|---|---|
| US-5.2 | BP5 | As a lecturer, I want to review responses and results of my class | Lists show status and marks per student | M | 2 | 3.6 |
| US-5.3 | BP5 | As a responsible lecturer, I want to publish results | Students see nothing before publication; publication is logged and notified | M | 2 | 3.6 |
| US-5.4 | BP5 | As a responsible lecturer, I want to release responses and answers separately from marks | Answers of an assessed exam cannot be released while an attempt is running | M | 1 | 3.6 |
| US-5.5 | BP5 | As a responsible lecturer, I want to export class results to Excel | The file opens in Excel with one row per student | M | 1 | 3.6 |
| US-5.6 | BP5 | As a student, I want to see my own published results | Only my own and only published results are shown | M | 2 | 3.6 |
| US-5.7 | BP5 | As a student, I want to request a review of a result or one item within 7 days | Late or duplicate requests are refused with the reason | M | 2 | 3.7 |
| US-5.8 | BP5 | As a responsible lecturer, I want to accept or reject a review request and correct the score | Acceptance creates a new result version with a reason; rejection keeps the result | M | 2 | 3.7 |
| US-5.9 | BP5 | As a responsible lecturer, I want to regrade all attempts after fixing an answer key | Affected attempts get a new result version; old scores are kept | M | 2 | 3.7 |
| US-4.5 | BP4 | As a responsible lecturer, I want to record a time extension, extra attempt or cancellation | Each exception has a student, reason and effect; a cancelled attempt still counts as used | S | 2 | 3.7 |
| US-6.1 | BP6 | As a student, I want to see my progress and deadlines | Submitted, missing and upcoming assessments are listed | M | 1 | 3.8 |
| US-6.2 | BP6 | As a lecturer, I want basic participation statistics of my class | Counts of submitted and missing attempts per assessment | S | 1 | 3.8 |
| US-6.3 | BP6 | As a lecturer, I want to post a class announcement | Enrolled students are notified | M | 1 | 3.8 |
| US-6.4 | BP6 | As a user, I want in-app notifications that I can mark as read | Read state is per user; unread count is shown | M | 2 | 3.8 |
| US-7.5 | BP7 | As an Admin, I want to read the audit log | Entries show actor, time, action and old and new values; they cannot be edited | M | 3 | 3.9 |
| US-7.6 | BP7 | As an Admin, I want to back up and restore the data | A restore from backup gives a working system | M | 2 | 3.9 |

## Release plan

| Sprint | Stories | Points | Increment |
|---|---|---|---|
| 1 | US-7.1–7.4, US-1.1–1.5, US-2.1–2.3 | 24 | Users log in by role; Admin sets up classes and rosters; lecturers publish materials that enrolled students can open |
| 2 | US-3.1–3.8, US-4.1–4.4, US-5.1 | 34 | A lecturer publishes a timed assessment; students take it; answers are graded |
| 3 | US-5.2–5.9, US-4.5, US-6.1–6.4, US-7.5–7.6 | 26 | Results, reviews, notifications, audit and backup: the complete MVP |
