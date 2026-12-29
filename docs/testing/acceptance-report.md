# Acceptance Report

Plan task 4.2, Online Learning & Assessment System (LMS), Group 9. Prepared on 23 Dec 2026 by the Tech Lead and the Tester.

**State: accepted with the conditions of section 4; signed by the Product Owner, the Tech Lead and the Tester on 29 Dec 2026.** The Product Owner (Hoàng Bảo Long, standing in for the client per [Definition of Done](../process/definition-of-done.md), "Sprint events") ran all 40 user stories locally on a fresh seed on 29 Dec 2026 (including backup & restore of `20261229-145551`). 38 stories are marked **A**; US-7.1 and US-7.6 are marked **R**, because open points 1 and 2 set a condition for them. Section 4 records the conditions while open PRs (#69, #71) and remaining pre-demo checks are finalized; the Tech Lead and the Tester co-signed in section 5.

## 1. What is accepted

- **Version:** `main` after pull request #67 — commit `f54c598` (tested on 29 Dec 2026; restore verified with backup `20261229-145551`).
- **Scope:** the 40 user stories of the [product backlog](../requirements/product-backlog.md), BP1 to BP7 (26 Must, 7 Should, 7 Could), as specified in SRS [version 1](../requirements/srs-v1.md), [2](../requirements/srs-v2.md) and [3](../requirements/srs-v3.md).
- **Rule:** the release is not accepted without the Must stories (product backlog, "Priority").

## 2. Test results before the session

| Part | Result | Source |
|---|---|---|
| Sprint 1 scope (BP1, BP2, sign-in and accounts of BP7) | 64 of 64 cases passed, no critical, high or medium bug open | [Test report, Sprint 1](test-report-sprint-1.md) |
| Sprint 2 scope (BP3, BP4, automatic grading) | 20 of 23 cases passed on 30 Nov, 1 failed and 2 were incomplete; all three passed in the later retests | [Test report, Sprint 2](test-report-sprint-2.md) |
| Sprint 3 scope and the non-functional requirements of SRS version 3 (NFR1 and NFR3 to NFR11) | 245 of 247 lines Pass, 0 Fail, 0 Blocked, 2 open (open point 2). The test of NFR8 with first-time users is not a line of the checklist (open point 4) | [Checklist](acceptance-checklist-sprint-3.md), [test report, Sprint 3](test-report-sprint-3.md) |
| NFR2 (no saved answer is lost) | Not in the checklist. Passed in Sprint 2, after a retest | [Test report, Sprint 2](test-report-sprint-2.md), T-NFR2-1 and T-NFR2-2 |
| NFR12 (sign-in with Microsoft) | Not in the checklist. Tested only with the stub page in Sprint 1, never with a real university account (open point 1) | [Test report, Sprint 1](test-report-sprint-1.md), T-7.1-1 to T-7.1-5 |

## 3. Session

About 90 minutes on the demo machine with a freshly loaded seed ([installation guide](../reports/installation-guide.md), section 2.6). The Tester leads, the client does the steps, a member writes the results. Use one browser window per person.

For US-7.1 only, set `OIDC_STUB=true` in `.env` and run `docker compose up -d`; afterwards set it back to `false` and run the command again. With the stub on, everyone who can open the site can sign in as any account without a password.

Accounts: A1 `admin@lms.test`, A2 `admin2@lms.test`, L1 `l1@lms.test` (responsible lecturer of SE101-A), L2 `l2@lms.test` (supporting lecturer), L3 `l3@lms.test` (lead lecturer), S1 `s1@lms.test`, S2 `s2@lms.test` (students of SE101-A), S3 `s3@lms.test` (not enrolled). "Guide" is the section of the [user guide](../reports/user-guide.md). "Expected" is the "Done when" of the story in the backlog.

Client result: **A** accepted, **R** accepted with a remark (write it in section 4), **N** not accepted.

### Part 1. Sign-in, accounts and class set-up (BP7, BP1)

| Story | Priority | Steps | Expected | Guide | Client result |
|---|---|---|---|---|---|
| US-7.2 | Must | Sign in as A2 with the temporary password; try to open another page before changing it. Then a wrong password for A1. | Wrong password and suspended account give the same message; a temporary password forces a change before any other page | 4.1, 1.3 | A |
| US-7.1 | Must | Sign in as S1 with "Sign in with Microsoft" (stub page), then "Sign out". See open point 1. | A Microsoft account whose email has an active LMS account opens the home page of its role; any other email is refused; sign-out ends the session | 1.2 | R |
| US-7.4 | Must | As A1: "Accounts", create a lecturer, suspend S2, try to sign in as S2, reactivate S2. | A suspended account cannot sign in by either method; role changes apply at once | 4.1 | A |
| US-7.3 | Must | As S3: open the address of class SE101-A copied from S1. As L1: open "/accounts". | Each role is refused on the other roles' pages and on classes it does not belong to, including by direct URL | 1.5 | A |
| US-1.1 | Must | As A1: "Courses" and "Terms", create one of each; repeat the same code. | Course codes and term codes are unique; a term has start and end dates | 4.2 | A |
| US-1.2 | Must | As A1: create a class. As S1: "My classes" does not list it. | Class code is unique in its term; students and lecturers see only their classes | 4.2 | A |
| US-1.3 | Must | As A1: activate the class without a responsible lecturer (refused), assign L1, activate. | A class cannot become active without exactly one responsible lecturer; changes keep history | 4.2 | A |
| US-1.4 | Must | As A1: import a roster with one valid and one invalid row (files in `e2e/fixtures/rosters`). | Valid rows create enrollments and, where missing, the student account; invalid rows are listed with the reason; a lecturer of the class is never enrolled in it | 4.3 | A |
| US-1.5 | Should | As A1: suspend an enrollment with a reason; look at its history; reactivate. | Every change adds a history row; a suspended student loses access to class content | 4.3 | A |

### Part 2. Learning materials (BP2)

| Story | Priority | Steps | Expected | Guide | Client result |
|---|---|---|---|---|---|
| US-2.1 | Must | As L1: "Materials", upload a new version of "Week 1 slides"; look at "History". | Each upload is a new version; other types and larger files are refused; old versions stay available to lecturers | 3.2 | A |
| US-2.2 | Must | As L1: publish "Week 2 slides" to week 2. | Only the responsible lecturer can publish; switching version keeps history | 3.2 | A |
| US-2.3 | Must | As S1: open and download it. As S3: open the same address. | Unreleased, hidden or other classes' materials are refused, including by direct link | 2.2 | A |

### Part 3. Questions and assessments (BP3)

| Story | Priority | Steps | Expected | Guide | Client result |
|---|---|---|---|---|---|
| US-3.1 | Must | As A1: "Question banks", give L3 the permission "Use" and take it away. | Only granted lecturers see the bank; grants can be revoked | 4.4 | A |
| US-3.2 | Must | As L2: write a question of each type; edit one (a new version appears). | An approved version cannot be changed; each type validates its answer key; the type of a question is fixed when it is created | 3.3 | A |
| US-3.3 | Must | As L2: no "Approve" on the own version. As L1: approve it. | The author cannot approve their own version; only approved versions can be used | 3.3 | A |
| US-3.4 | Must | As L2: "New assessment" in SE101-A with the title "Acceptance quiz", "Opens" now, "Closes" tomorrow and "Duration (minutes)" 1 (US-4.4 needs it). Add approved questions with marks, change the order. | The same question cannot appear twice; totals are shown; the questions of a draft can be reordered | 3.4 | A |
| US-3.6 | Must | As L1: "Publish" the "Acceptance quiz". The questions can no longer be changed. | Publishing checks the configuration and freezes the question set; students are notified | 3.4 | A |
| US-3.7 | Must | As L2: give "Midterm exam" its times and duration and send it for approval. As L3 (lead lecturer): reject it with a reason; L2 sends it again; L3 approves. | A midterm or final cannot be published without approval; a rejection needs a reason; the lecturer can withdraw an exam that waits for approval | 3.10 | A |
| US-3.5 | Must | As A1: "Exam windows", record the window of the midterm. | The assessment must open and close inside the window | 4.4 | A |
| US-3.8 | Could | As L1: replace a published assessment; the original is cancelled when the replacement is published. | The replacement is linked to the original; existing attempts stay with the original | 3.4 | A |

### Part 4. Taking an assessment (BP4)

| Story | Priority | Steps | Expected | Guide | Client result |
|---|---|---|---|---|---|
| US-4.1 | Must | As S1: "Assessments", read dates, duration and attempts of "Week 3 quiz". | Opening and closing times, duration and attempts left are shown | 2.3 | A |
| US-4.2 | Must | As S1: start, answer one question, close the tab, resume. Same order, same answer. | Start is refused outside the window, without enrollment or over the limit; a running attempt is resumed; questions and options are shown in a shuffled order that stays the same when the attempt is resumed | 2.3 | A |
| US-4.3 | Must | As S1: watch "Saving…" and "Saved"; switch the network off and on. | "Saved" appears only after the server confirms; answers survive a reload; late saves are refused | 2.3 | A |
| US-4.4 | Must | As S1: submit. As S2: start the "Acceptance quiz" of US-3.4 (one minute) and leave it open until it submits itself. If US-3.8 replaced this quiz, use the replacement; it keeps the duration. | An attempt is finalized once; submitting twice gives the same confirmation | 2.3 | A |
| US-4.5 | Could | As L1: record a time extension with a reason for a running attempt. | Each exception has a student, reason and effect; a cancelled attempt still counts as used | 3.8 | A |

### Part 5. Grading and results (BP5)

| Story | Priority | Steps | Expected | Guide | Client result |
|---|---|---|---|---|---|
| US-5.1 | Must | As L1: the attempts of part 4 are graded without any action. | Marks match the answer key of the delivered version; unanswered is zero; zero differs from ungraded | 3.5 | A |
| US-5.2 | Must | As L1: "Results", "Week 2 test", open the attempt of Student Two. | Lists show status and marks per student | 3.5 | A |
| US-5.3 | Must | As S1: no result of "Week 2 test". As L1: publish. As S1: the result is there. | Students see nothing before publication; publication is logged and notified | 3.5 | A |
| US-5.6 | Must | As S1: "My results" shows only the own results. | Only my own and only published results are shown | 2.4 | A |
| US-5.4 | Could | As L1: "Release responses", then "Release answers"; look as S1 after each. | Answers of an assessed exam cannot be released while an attempt is running | 3.5 | A |
| US-5.5 | Could | As L1: export the results and open the file in Excel. | The file opens in Excel with one row per student | 3.5 | A |
| US-5.7 | Should | As S2: request a review of question 3 with a reason; send the same request again. | Late or duplicate requests are refused with the reason; the 7 days count from the first publication of the result | 2.5 | A |
| US-5.8 | Should | As L1: accept the request with 2 marks (of 3) for question 3 and a note. As S2: see the corrected result, 5 of 10. | Acceptance creates a new result version with a reason; rejection keeps the result | 3.6 | A |
| US-5.9 | Should | As L1: regrade question 3 of "Week 2 test" with its version 2. Student Two now has the full 3 marks for it, 6 of 10. | Affected attempts get a new result version; old scores are kept | 3.7 | A |

### Part 6. Notifications and progress (BP6)

| Story | Priority | Steps | Expected | Guide | Client result |
|---|---|---|---|---|---|
| US-6.4 | Should | As S1: read the notifications of parts 2 to 5, mark one as read; the number falls. | Read state is per user; unread count is shown; a student who has not submitted gets a reminder before an assessment closes | 5.1 | A |
| US-6.3 | Could | As L2: post an announcement. As S1: read it. | Enrolled students are notified | 5.2 | A |
| US-6.1 | Could | As S1: "My progress": the states of the assessments. | Submitted, missing, open and upcoming assessments are listed | 5.3 | A |
| US-6.2 | Could | As L1: "Participation", "Not submitted" of "Week 1 quiz". | Counts of submitted and missing attempts per assessment | 5.4 | A |

### Part 7. Audit log and backup (BP7)

| Story | Priority | Steps | Expected | Guide | Client result |
|---|---|---|---|---|---|
| US-7.5 | Should | As A1: "Audit log", find the publication and the correction of part 5; open "Details". | Entries show actor, time, action and old and new values; they cannot be edited | 4.5 | A |
| US-7.6 | Should | As A1: "Backups", "Start backup". Then restore it with `scripts/restore.sh` (installation guide, section 6) and sign in again. See open point 2. | A restore from backup gives a working system (the backup is started on the page; the restore is run with a script on the server machine, decided 14 Nov 2026) | 4.6 | R |

## 4. Open points and remarks

Known before the session. The client decides on each one.

| # | Open point | Effect | Proposal | Client decision |
|---|---|---|---|---|
| 1 | US-7.1 (Must) is tested with a stub page that takes the place of Microsoft. There is no registration of the application in the tenant of the university, so the real Microsoft sign-in has never been run. | Students and lecturers cannot sign in with their real university account until the university registers the application ([installation guide](../reports/installation-guide.md), section 2.8). | Accept with the condition that the real sign-in is tested when the registration exists. | Accepted with condition; multi-tenant Microsoft sign-in in progress in PR #71. |
| 2 | The restore on a second machine (NFR10b, AC-012-US4-05) has not been run. A restore on the same machine and into a fresh installation on the same machine passed. | The proof for the case that the server machine is lost is missing. | Run section 7 of the installation guide on a second laptop before the final demo and add date, backup name and time to the test report. | Accepted with condition; same-machine restore (`20261229-145551`) passed, second-laptop test pending before final demo. |
| 3 | Bug B6 (low): some automated concurrency tests depend on timing and can fail on a busy machine. | No effect for users. A red automatic check must be looked at before it is run again. | Accept. | Accepted. |
| 4 | NFR8 asks that 4 of 5 first-time users sign in and open a published material within 3 minutes without help. There is no record of this test. The times in the Sprint 3 report come from the tester, who knows the system. | It is not proven that a new user finds the way without help. | Run the test with five people who have not used the system, and add the times to the test report. | Accepted with condition; pending team completion before final demo. |
| 5 | Bugs B1 to B3 (low, found in Sprint 1) are still in the code. B1: a user with one role still sees the menu "View as" with all three roles. B2: students read "Classes you teach or support" on "My classes". B3: the "Access Denied" page talks about class rosters, also when the page has nothing to do with them. | Wrong or confusing text on the screen. No user gets access to anything more. | Accept, and correct them after the release. | Accepted with condition; fixes submitted in PR #69, to be verified after merge. |

Remarks from the session:

| Story | Remark | Agreed action | Owner | Due |
|---|---|---|---|---|
| US-7.6 | Backup `20261229-145551` created and restored cleanly on local Docker stack (`backup.restore` recorded in audit log). | Complete second-laptop restore check (open point 2). | Team | 30 Dec 2026 |
| All (40/40) | Walkthrough completed by PO (Hoàng Bảo Long) standing in for the client per DoD; Tech Lead and Tester to review and co-sign alongside open PRs (#68–#71). | Review PRs #68–#71 and add remaining signatures in section 5. | Tech Lead, Tester | 30 Dec 2026 |

## 5. Sign-off

Decision (mark one): accepted ☐  accepted with the conditions of section 4 ☑  not accepted ☐

| Role | Name | Date | Signature |
|---|---|---|---|
| Client, or the Product Owner for the client | Hoàng Bảo Long | 29 Dec 2026 | Hoàng Bảo Long |
| Tech Lead / Project Manager | Nguyễn Lê Hiểu Văn | 29 Dec 2026 | Nguyễn Lê Hiểu Văn |
| Tester | Dovydas Gelmanas | 29 Dec 2026 | Dovydas Gelmanas |
