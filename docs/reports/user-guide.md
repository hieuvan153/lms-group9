# User Guide

Task 3.12, for the system as it is on `main` after Sprint 3. The guide has one part for each role: Student (section 2), Lecturer (section 3) and Admin (section 4). Section 1 is for everyone. To install the system, read the [installation guide](installation-guide.md).

Screen names and button names are written as they appear on the screen, between quotation marks. The tasks are in the order in which a user meets them. The names of the demo accounts (`s1@lms.test`, `l1@lms.test`, `admin@lms.test`) are those of the seed; section 2.6 of the installation guide loads it.

Notifications, announcements and progress are described in section 5.

## 1. For everyone

### 1.1 The roles

| Role | Who | In short |
|---|---|---|
| Student | A student enrolled in a class | Reads published materials, takes assessments, sees published results and asks for a review |
| Lecturer | A teacher of a class | Prepares materials, questions and assessments, publishes results, decides review requests. What a lecturer may do depends on the role in the class: **responsible** or **supporting** (section 3.1) |
| Lead lecturer | A lecturer who leads a subject group | Approves midterm and final exams of the group (section 3.10) |
| Admin | The administrator | Keeps accounts, courses, terms, classes, rosters, question banks access, exam windows, the audit log and the backups. Does not read questions, answer keys or materials of a class |

One person can have several roles. The header then shows the list "View as" with the roles of that person (Admin, Lecturer, Student): choose the role whose menu you want.

### 1.2 Sign in

1. Open the address of the system (for example `https://localhost`). Accept the certificate warning once if the browser shows one.
2. Students and lecturers press "Sign in with Microsoft" and sign in with their university account.
3. Admins, and the demo accounts, use the form "Admin sign-in": e-mail and password, then "Sign in".
4. If the details are wrong, the page says "Sign-in failed. Check your details or contact your administrator." The same message is shown for an unknown e-mail, a suspended account and a wrong password. After 5 wrong passwords for one e-mail the local sign-in is locked for 15 minutes.
5. "Microsoft sign-in is not available." means that the university sign-in is not set up on this system; use the form.

A session ends after 24 hours without a request.

### 1.3 Temporary password

An account with a temporary password (for example `admin2@lms.test`) opens the page "Set a new password". Type the current (temporary) password and a new one of at least 10 characters, different from the temporary one, twice. Nothing else opens before this is done.

### 1.4 Header and menu

- The menu on the left depends on the role. Student: "My classes", "Assessments", "My results", "My progress", "Notifications". Lecturer: "My classes", "Question banks", "Exam approvals", "Notifications". Admin: "Accounts", "Courses", "Terms", "Classes", "Question banks", "Exam windows", "Audit log", "Backups", "Notifications".
- The header shows where you are (for example "My classes / SE101-A / Materials"), the list "View as" (only if you have several roles), your name, "Change password" and "Sign out".
- "Change password" asks for the current password and the new one. Your other sessions end.

### 1.5 Messages you will meet

| Message or page | Meaning |
|---|---|
| "Access Denied (403)" | You are not allowed to see this page, or it does not exist for you. The system gives the same answer for both. Use "Back to My classes" |
| "This class is closed (read-only). …" | The term is over. You can read materials and results; nobody can change anything |
| An error under a field | The form was not saved. Correct the field and send it again |

## 2. Student

### 2.1 My classes

1. Sign in. "My classes" opens: the classes you are enrolled in, with course, term, status and "My role" (Student).
2. Press "Open" on a class. The page shows the course, the term and the responsible lecturer, and the tabs "Materials" and "Announcements" (section 5).
3. For a closed class the button reads "View only". The class page shows "This class is closed (read-only). You can still open and download published materials; nothing new will be published."

You see a class only while your enrollment is active. If an Admin suspends or withdraws you, the class disappears from the list and its pages answer "Access Denied (403)". A result you already have published stays visible.

### 2.2 Open a material

1. In the class, open "Materials". The materials are grouped by teaching week or chapter, with title, type and size.
2. Press "Open": a PDF or an image opens in the browser, a link opens in a new tab, other files are downloaded.
3. Press "Download" to save the file. An entry marked "View only" has no "Download".

You see a material only when the lecturer has published it and its release time has come. A hidden material disappears from the list and its address answers "Access Denied (403)".

### 2.3 Take an assessment

1. Open "Assessments" in the menu. The list is grouped: "In progress", "Open now", "Upcoming", "Closed". Each card shows the class, the kind (practice or assessed), the duration, the opening and closing time, "Attempts: 3 allowed · 0 used · 3 left" and the score rule.
2. Press "Start" on an open assessment. A window shows the duration, the closing time, the attempts left and the score rule, and the sentence "The time starts when you press Start and does not stop."
3. Press "Start attempt". The exam page opens: the title, the time left (it keeps running on the server clock), the button "Submit", the questions and the "Question map".
4. Answer each question: choose an option, tick the options (multiple answers), or type the text. The state shows "Saving…" and then "Saved" with the time. "Clear selection" takes an answer back. "Go to first unanswered" jumps to the next open question.
5. If the connection is lost the state shows "Not saved" and the page keeps trying. Do not close the page. When the connection comes back, the answers are saved without a click. Closing the tab asks for confirmation.
6. Press "Submit". The window "Submit your attempt?" tells you how many questions are unanswered, with links to them. "Back to questions" returns; "Submit attempt" ends the attempt. After that answers cannot be changed.
7. The page "Submitted" shows the time and "Responses recorded: 1 of 3 answered". "Back to assessments" returns to the list.
8. When the time is over, the system submits the saved answers for you and the page shows "Submitted automatically". Answers that were not saved by then are lost.
9. To go on with an attempt you left, press "Resume" in the list: the deadline is the same as before.

Rules:

- Time: the time starts at "Start attempt" and does not stop; closing the browser does not pause it.
- Attempts: a practice assessment can have several attempts, and the highest score counts. An assessed activity has one attempt. A cancelled attempt still counts as used.
- Order: the questions and the options appear in an order that is mixed for each attempt. True / false is always "True" then "False".
- You cannot start an assessment before it opens, after it closes, or when you have no attempt left ("You have no attempts left for this assessment.").
- A lecturer can give you more time or a make-up attempt; the list then shows "Make-up attempt until …".
- If the lecturer cancels the assessment, the exam page shows "This assessment was cancelled." and the attempt is cancelled.

### 2.4 See your results

1. Open "My results" in the menu. The table lists each published result: class, assessment, attempt, marks, "Counts", and the publication date. For several attempts "Counts" marks the one that counts for the score rule.
2. Press "Open". The page shows the total (for example "7 / 10") and the questions with their maximum marks.
3. Later the lecturer can release more. The page then also shows your answers, and finally the correct answers, the mark of each question and the explanations. Until then it says "Your responses have not been released." and "The correct answers have not been released."
4. A result can be corrected later (by a review or a regrading). The page then shows "Corrected" and the history of the versions with the reasons. The newest published version counts.

You see a result only after the responsible lecturer publishes it. A cancelled attempt is listed as "Cancelled", without marks.

### 2.5 Ask for a review of a result

1. Open the result (section 2.4). The panel "Review" says "You can request a review until <date>." The date is 7 days after the first publication of the result. A correction does not move it.
2. Press "Request a review".
3. Choose the target: "The whole result" or one question. Write the reason ("Explain clearly why this result or question should be reviewed."). The button "Send request" is off while the reason is empty.
4. The request is listed as "Open". It is decided by the responsible lecturer. The decision shows as "Accepted" or "Rejected" with the lecturer's note. If it is accepted the result gets a new version and the page shows the new total.
5. You can send another request for the same target only after the first one is decided. "A review request for this result or question is already open." is the message while it is open.

After the review period, or when the assessment was cancelled, the panel says so and offers no button. A request sent before a cancellation is still decided.

## 3. Lecturer

### 3.1 My classes and the role in the class

1. "My classes" lists the classes you teach, with "My role": "Responsible lecturer" or "Supporting".
2. Press "Open". The class page has the tabs "Materials", "Assessments", "Announcements", "Participation", "Results" and "Review requests". See section 5 for announcements and participation. A "Roster" tab appears only when an Admin has delegated the roster to the responsible lecturer (section 3.9).

| Task | Responsible | Supporting |
|---|---|---|
| Create a material, upload a version, place it in a week | Yes | Yes |
| Publish, hide, show, change version, release settings of a material | Yes | No |
| Create and edit a draft assessment, submit an exam for approval | Yes | Yes |
| Publish, replace or cancel an assessment | Yes | No |
| See results and review requests | Yes | Yes |
| Publish results, release responses and answers, export to Excel | Yes | No |
| Decide review requests, regrade a question, record exceptions | Yes | No (can read the list of exceptions) |

A lecturer of another class cannot open the class. Writing and approving questions depends on the permission on the bank, not on the role in the class (section 3.3).

### 3.2 Materials

Open the class, tab "Materials". The page lists the materials of the course, with the latest version, where it is published in this class and whether it is "Shown".

1. "New material": title, category (Lecture, Syllabus, Reading, Exercise, Other), then a file or an external link (it must start with `http://` or `https://`). The first version is created. Files of 50 MB or less with the types pdf, doc, docx, ppt, pptx, xls, xlsx, png, jpg, jpeg, gif, webp, zip are accepted.
2. "Upload version" adds a version with an optional change note. Earlier versions stay.
3. "Place" puts the material in a week or chapter of the class as a draft. Students do not see it yet.
4. "Publish" (responsible lecturer): choose the version, the week or chapter, the order, and optionally a release time and an end time. With no release time the material is "Shown" at once. A material with a later release time is "Scheduled".
5. "Release settings": change the times, the order, and "Allow download". "View only" applies to PDF files and images.
6. "Change version" shows students another version; "History" lists every switch with the note, the person and the time.
7. "Hide" takes the material from the students; "Show" puts it back.

In a closed class nothing can be changed. The Admin keeps the syllabus of a course (section 4.2).

### 3.3 Question banks

"Question banks" in the menu lists the banks where you have a permission:

| Permission | You can |
|---|---|
| Use | Read approved questions and select them into assessments |
| Author | Also write questions and read every version |
| Manage | Also approve versions |

The Admin gives and takes away the permissions (section 4.4).

1. Open a bank: the questions with topic, type, newest version and state (Draft, Approved). Filters: type, "Available for assessments", "Archived".
2. "New question": choose the type (Single choice, Multiple answers, True/false, Fill in the blank), write the prompt, the options and mark the correct ones, or the accepted answers of a fill-in question (with the rules "Match case" and "Ignore extra spaces"). An optional feedback is shown to students only after the answers are released. "Save question" creates version 1 as a draft.
3. "Edit (saves a new version)" never changes an old version: it makes a new draft. An approved version stays as it was.
4. A lecturer with the manage permission presses "Approve" on a version. The author of a version cannot approve it: another lecturer must. Only approved versions can be put into an assessment.

With permission Manage, open an approved version and press "Retire", then confirm. The version remains in assessments that already use it and is unavailable for new selections. With permission Author or Manage, press "Archive" and confirm to hide the question from the usual list and new assessment selections. Use the "Archived" filter to find it again. Existing versions and assessments retain their content.

### 3.4 Prepare and publish an assessment

Open the class, tab "Assessments". The list shows each assessment with kind, purpose, state, times, number of questions and total marks.

1. "New assessment": title, kind, purpose, opening and closing time, duration in minutes, number of attempts. The editor opens in the state "Draft".
   - Practice: students may try several times; the highest score counts.
   - Assessed: one attempt. A second attempt needs an exception (section 3.8).
   - Purpose Midterm or Final: the exam goes through the approval of the lead lecturer and needs an exam window (below).
2. "Add questions": choose a bank and select approved questions, each with its marks. A question can be in an assessment once. The totals follow. "Move up" and "Move down" order the questions for lecturers; students see them mixed.
3. "Save settings" stores the title, times, duration and attempts. The closing time must be after the opening time.
4. The list "Before publishing" shows what is missing: opening and closing time, duration, at least one question and, for an exam, the exam window and the approval.
5. For a midterm or final: "Submit for approval". The state is "Pending approval" and the exam is read-only. The lead lecturer approves or rejects it with a reason (section 3.10). After a rejection the exam is a draft again with the reason shown. "Withdraw from approval" takes it back.
6. The Admin records the exam window (section 4.4). Your opening and closing times must lie inside it.
7. "Publish" (responsible lecturer only): confirm. The state is "Published". The questions and settings are now fixed. Students enrolled in the class see the assessment.

After publishing:

- "Replace" (responsible lecturer): makes a new draft with the same settings and questions. When the replacement is published, the original is cancelled with "Replaced by …".
- "Cancel assessment" (responsible lecturer): needs a reason. Attempts in progress are cancelled. Results published before the cancellation stay visible.

### 3.5 Results

Open the class, tab "Results". Each assessment has a line with the number submitted, published and not published, the figures (average, highest, lowest) and the release state ("Not released", "Responses released", "Answers released", "Responses and answers released").

1. "Open" shows one line per attempt: student, attempt, marks, "Counts", publication. "Open" on an attempt shows each question with the answer, the key and the mark.
2. "Publish results" (responsible lecturer): the window says how many results students will see. After "Publish" the students can see their marks. This cannot be undone. Pressing it again says "There was nothing new to publish."
3. "Release responses" lets students see their own answers. "Release answers" lets them see the correct answers, the marks per question and the explanations; it warns that no new attempt can be started afterwards. Both cannot be undone. For an assessed assessment "Release answers" works only after its closing time and after all attempts in progress and make-up windows have ended.
4. "Export to Excel" (responsible lecturer) downloads `results-<class>-<date>.xlsx`: one row per student, one column per published assessment. A cell stays empty when the student has no published score.

A result is graded automatically within a minute of the submission. Marks stay hidden from students until you publish them.

### 3.6 Decide a review request

1. Open the class, tab "Review requests". Filter by "Open", "Accepted", "Rejected" or "All". Each request shows the student, the target, the reason and the time.
2. The responsible lecturer presses "Decide". The window shows the questions of the attempt with the answer, the key and the mark.
3. "Accept": change at least one mark (between 0 and the maximum of the question) and write the note. "Save decision" creates a new result version, published at once, and the student is told by the changed total. "Reject": write the note.
4. A decision is final. A supporting lecturer sees the requests but cannot decide.

### 3.7 Regrade a question

Use this when the answer key was wrong or incomplete and another approved version of the question should count.

1. Open the class, "Results", the assessment, then "Regrade a question".
2. Choose the question. The page shows the version in use and the versions you may choose.
3. Choose the corrected version and write the reason. Press "Regrade question" and confirm.
4. Every graded attempt of the assessment gets a new result version. The page says how many versions were created and how many totals changed. Published results change at once.
5. The decisions are listed under "Recorded regrade decisions" and cannot be changed. A version of another question, another type or with another number of options is refused.

### 3.8 Exceptions

Open "Results", the assessment, then "Exceptions" and "Record exception". Choose the type, give the student code and a reason (required):

| Type | What it does |
|---|---|
| Time extension | Adds minutes to the attempt in progress. The student's screen shows the new time without a reload |
| Extra attempt | Gives one more attempt in its own time window; choose the score rule ("Highest" or "Latest") and, optionally, the attempt it replaces. For a closed assessment the window is required |
| Cancellation | Cancels one attempt ("Attempt to cancel"). The attempt still counts as used; a retake needs an extra attempt |

An exception cannot be changed or deleted. In a closed class only a cancellation can be recorded.

### 3.9 Roster (only when delegated)

When the Admin has ticked "Responsible lecturer may manage this roster", the class has a tab "Roster". "Import from Excel" takes an `.xlsx` file of at most 5 MB. Row 1 holds the headings "Student code", "Full name" and "E-mail", in this order; each next row is one student. The summary shows "Enrolled", "Accounts created", "Skipped" and "Rejected" with the reason of each rejected row. Fix the rows and import the file again. A row with the e-mail of an Admin account is rejected until an Admin gives that account the Student role.

### 3.10 Lead lecturer: approve an exam

A lecturer who leads a subject group has "Exam approvals" in the menu.

1. Open "Exam approvals". The tabs "Waiting for approval", "Approved", "Rejected" and "All" list the midterm and final exams of the group.
2. Open a request. The exam is shown read-only with its questions and answer keys.
3. "Approve", or "Reject" with a reason. The lecturer who submitted the exam sees the decision in the approval history.

You cannot approve an exam of a group you do not lead. The list is empty for other lecturers.

## 4. Admin

### 4.1 Accounts

Menu "Accounts". The list shows name, e-mail, roles, code, sign-in ("Local" or "Microsoft") and state. Filters: role and status.

1. "Create account": e-mail, full name, roles (one or more), the student code for a Student, the staff code and department for a Lecturer. An Admin needs a temporary password of 10 to 128 characters; for other roles it is allowed only when `ALLOW_TEST_ACCOUNTS` is on. An e-mail that is in use is refused.
2. "Roles": tick or untick Student, Lecturer, Admin and give the codes the new role needs. You cannot take away your own Admin role.
3. "Reset password": type a new temporary password. The person must set a new one at the next sign-in. Passwords are never shown.
4. "Suspend": the person cannot sign in and open sessions end. "Reactivate" allows it again. You cannot suspend your own account.

Changes apply on the user's next request. Every change is written to the audit log.

### 4.2 Courses, terms and classes

1. "Courses": "New course" (code, title, credits, department), "Edit", "Archive" and "Delete" (refused while a class uses the course). "Syllabus" opens the syllabus materials of the course: "New version" keeps the older ones.
2. "Terms": "New term" with code, name, start and end (the end after the start). A term that has classes cannot be deleted.
3. "Classes": "New class" (course, term, class code). The class is a "Draft". "Activate" needs exactly one responsible lecturer. "Close" ends the term for the class: it becomes read-only.
4. "Lecturers" of a class: "Assign lecturer" (Responsible or Supporting), "Replace responsible lecturer", "End". The lists "Current" and "Past" keep the history. A person cannot teach a class and be an active student of it.

### 4.3 Rosters

1. In "Classes" press "Roster". The list shows code, name, e-mail, state and the date since which it holds.
2. "Import from Excel": an `.xlsx` file with the headings "Student code", "Full name" and "E-mail" in row 1 and one student per row. An unknown student gets an account with Microsoft sign-in. The summary shows "Enrolled", "Accounts created", "Skipped" and "Rejected" with the reason per row (for example "Row 2: already enrolled.").
3. "Change status": Active, Suspended, Withdrawn or Completed, with a reason. "History" lists the changes with the person, the time and the reason.
4. The check box "Responsible lecturer may manage this roster" delegates the roster to the responsible lecturer.

In a closed class the import is refused.

### 4.4 Question banks and exam windows

1. "Question banks": "New bank" (course, name). "Access" opens the permissions: "Grant access" (search a lecturer, choose Use, Author or Manage), "Revoke". The lists "Current" and "Past" keep the history. A lecturer can have one permission on a bank at a time.
2. "Exam windows": choose a class, then "Record window" for a midterm or final exam with the start and the end. The lecturer's opening and closing times must lie inside it, and an exam cannot be published without it. A window of a published exam cannot be changed. The page shows no question.

### 4.5 Audit log

Menu "Audit log". Entries are newest first: time, actor, action and kind. Filters: "Kind of change" (Accounts and roles, Enrollment and teaching, Publication of materials, Question banks, Assessments, Results, Operations), "Actor", "From" and "To". "Details" shows the old and new values and the reason. Passwords, answers and marks are never in an entry. The log cannot be changed or deleted.

### 4.6 Backups

Menu "Backups". "Start backup" makes a backup of the database and the material files; the list shows the name, time, who started it and the sizes. The page also shows the command to restore. A restore is run on the server machine, with the command `./scripts/restore.sh <backup name>`, not in the browser. The steps, the safety copy and the restore on a second machine are in the [installation guide](installation-guide.md), sections 5 to 7.

### 4.7 What the Admin does not see

The Admin does not read questions, answer keys, assessments or the materials of a class, and does not publish results. These pages answer "Access Denied (403)" for an Admin, on purpose.

## 5. Notifications and progress

### 5.1 Notifications

Open "Notifications" from the menu or the bell. The number by the bell counts unread entries and refreshes automatically. Unread entries appear in bold. Press "Mark as read" or select a notification to open its related page. Use "Unread only" to show unread entries. Each recipient has their own read state.

Students receive announcements, new and updated materials, new, replaced and cancelled assessments, submission confirmations, published and corrected results, decisions on their review requests, exceptions recorded for them (time extension, extra attempt, cancelled attempt), and reminders for published assessments that close within 24 hours and that they have not submitted. The responsible lecturer is notified when a student's enrollment changes during an attempt. The reminder job checks every five minutes. A notification contains no marks, answers or answer keys.

### 5.2 Class announcements

In a class, open "Announcements". A responsible or supporting lecturer can press "Post announcement", enter a title and text, and post it. Active students in the class receive a notification and can read the announcement. Closed classes are read-only.

### 5.3 Student progress

Open "My progress" to see the submitted count for each enrolled class and the state of each published assessment: Upcoming, Open, In progress, Submitted, or Missing. Published results also show the published score. Use "Assessments" to start or resume an attempt.

### 5.4 Lecturer participation

Open "Participation" in a class you teach. Each published assessment shows the counts submitted, in progress, and not submitted out of the active students. Press "Not submitted" on a line to list the active students without a submitted attempt, each with the student code, the name and "Not started" or "In progress". No mark is shown here. The responsible and supporting lecturers can read this page.

## 6. Rules at a glance

| Rule | Value |
|---|---|
| Review period | 7 days after the first publication of the result; a correction does not extend it |
| Who publishes results, releases answers, exports, decides reviews, regrades, records exceptions | The responsible lecturer of the class |
| Who publishes an assessment, replaces it, cancels it | The responsible lecturer |
| Who approves a version of a question | A lecturer with the manage permission who did not write it |
| Who approves a midterm or final exam | The lead lecturer of the subject group |
| Who records the exam window | The Admin |
| Attempts | Practice: as set, the highest score counts. Assessed: one |
| Time of an attempt | Starts at "Start attempt", does not stop, ends with an automatic submission |
| Password | At least 10 characters; a temporary password must be replaced at the first sign-in |
| Failed sign-in | 5 wrong passwords for one e-mail lock its local sign-in for 15 minutes |
| Session | Ends after 24 hours without a request |
| Material upload | At most 50 MB; pdf, doc, docx, ppt, pptx, xls, xlsx, png, jpg, jpeg, gif, webp, zip |
| Roster file | At most 5 MB, `.xlsx` |
| Closed class | Read-only for everyone |

## 7. Sources

The tasks come from the quickstarts of the features: [002 sign-in](../../specs/002-sign-in-access-control/quickstart.md), [003 classes](../../specs/003-classes-enrollment/quickstart.md), [004 materials](../../specs/004-learning-materials/quickstart.md), [005 question bank](../../specs/005-question-bank/quickstart.md), [006 assessment setup](../../specs/006-assessment-setup/quickstart.md), [007 exam taking](../../specs/007-exam-taking/quickstart.md), [008 grading](../../specs/008-auto-grading/quickstart.md), [009 results](../../specs/009-result-publishing/quickstart.md), [010 reviews, regrading and exceptions](../../specs/010-review-regrade-exceptions/quickstart.md), [011 notifications and progress](../../specs/011-notifications-progress/quickstart.md) and [012 audit log and backup](../../specs/012-audit-backup/quickstart.md). The screen names were checked against the client. Business rules: [business-rules.md](../requirements/business-rules.md).
