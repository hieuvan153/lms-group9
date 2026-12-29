# Business rules

The business rules BR1 to BR23 of the LMS. This file is the **single source** of each rule: every other document (SRS, feature specifications, plans, tests, database design) names a rule by its id and does not restate it. When a rule changes, it changes here first.

- Consolidated on 11 Nov 2026 from the Business Description and the draft rules BR1 to BR15. BR1 to BR15 keep their original numbers; BR16 to BR23 number rules that so far existed only in the Business Description text.
- **Status**: `MVP` (in the first release), `Later` (not in the MVP; no feature implements it).
- **Decisions** under a rule are later answers of the team that sharpen or extend it. They are part of the rule.
- Which user stories, acceptance criteria, requirements and tests depend on each rule is listed in [`specs/traceability.md`](../../specs/traceability.md), which is generated from the feature specifications (`python scripts/spec_trace.py`). How to use it when a rule changes or a test fails is in [`specs/README.md`](../../specs/README.md), section "Traceability".

## Rules

### BR1 Role permissions

**Status**: MVP

Admin manages accounts, roles, courses, terms, classes, teaching assignments and approved rosters. Lecturers work only in the classes they are assigned to and the question banks they have been granted. Students access only classes in which they hold an approved enrollment. One user may hold several roles, but an active enrollment and an active teaching assignment in the same class are mutually exclusive.

Decisions:

- 13 Nov 2026: a draft class is listed only for an Admin; students and lecturers do not see it in "My classes".
- 13 Nov 2026: an Admin does not open the materials of a class; the Admin role opens the administration pages only (see also BR12).
- 19 Nov 2026: at least one active Admin always remains. The last active Admin cannot be suspended and cannot lose the Admin role, also when two Admins act on each other at the same time.
- 29 Dec 2026: a roster import never gives the Student role to an account that holds the Admin role; the row is rejected. An Admin who also studies gets the Student role from an Admin on the Accounts page first.

### BR2 Enrollment

**Status**: MVP

Only an active, approved enrollment allows access to restricted class content and new attempts. Enrollment comes from the roster approved by Admin, or from the responsible lecturer when that authority has been delegated; an enrollment code alone never grants access. Enrollment status is active, suspended, withdrawn or completed, and every change keeps its history. After an enrollment ends, the student still sees their own published results and review decisions.

Decisions:

- 13 Nov 2026: an enrollment can change from any status to any other status, always with a reason.
- SRS version 1, assumption 1: a roster import never reactivates an enrollment that is not active; it reports the row with the current status.

### BR3 Material release

**Status**: MVP

Materials are published per class by the responsible lecturer as a specific version with release conditions. A student cannot open unpublished, hidden or not-yet-released material, including through a direct link; every preview or download passes a permission check. Switching a publication to a newer version is an explicit action and keeps history.

Decisions:

- 13 Nov 2026: "download not allowed" can be chosen only for a PDF file or an image; every other file is always downloadable.
- 19 Nov 2026: the same holds for an external link: "download not allowed" cannot be chosen for it.

### BR4 Assessment configuration

**Status**: MVP

Before publication an assessment must have an availability window, a duration, an attempt limit, a score-selection rule and at least one item that references a reviewed question version with its marks. Midterm and final exams must lie inside the window recorded by Admin. Only the responsible lecturer publishes. Publication fixes the item set and the marking basis; a later replacement is a new assessment linked to the original.

Decisions:

- 14 Nov 2026: the lecturer can reorder the questions of a draft assessment; students see the questions and the answer options in a shuffled order.
- 14 Nov 2026: cancelling a published assessment also cancels its attempts in progress; publishing a replacement cancels the original in the same step.
- 22 Nov 2026: a replacement starts with the questions of the original whose version is still approved. A question whose version was retired since is left out and reported. A question that was archived since is still copied.

### BR5 Assessment timing

**Status**: MVP

An attempt can start only inside the availability window or under an approved exception. Each attempt stores its own deadline: the earlier of start time plus duration and the closing time. The server decides the time. An existing deadline changes only through a recorded time extension.

### BR6 Attempt limits

**Status**: MVP

An assessed exam allows one attempt by default. A practice quiz may allow several attempts and shows the highest valid submitted score. The system rejects attempts beyond the limit and allows at most one active attempt per student and assessment. An interrupted or unsubmitted attempt counts as a used attempt. An additional assessed attempt needs an approved exception that states whether it replaces an earlier attempt and which score rule applies.

Decisions:

- 12 Nov 2026: a cancelled attempt still counts as a used attempt; a retake needs an extra-attempt exception.
- 14 Nov 2026: a midterm or final exam has exactly one attempt; for a practice assessment the lecturer sets the number of attempts and the highest score counts.
- 22 Nov 2026: every other assessed activity (an assessed weekly quiz, an assessed activity of purpose "other") also has exactly one attempt. A practice run of it is a separate practice assessment.

### BR7 Interruption and submission

**Status**: MVP

An answer is saved only after the server confirms it. Saved answers can be recovered while the attempt is active; the timer keeps running during disconnection; saves after the deadline are rejected. When time expires the system submits the last saved answers. Manual and automatic submission finalize an attempt exactly once.

### BR8 Objective grading

**Status**: MVP

Single-answer multiple choice and true/false are graded against the answer key of the question version delivered in the attempt. Fill-in-the-blank is graded against the accepted answers with the question's case and whitespace rules. An unanswered item scores zero; a zero score is different from ungraded or cancelled.

Decisions:

- 14 Nov 2026: multiple-answer multiple choice is a fourth question format. An item scores its full mark or zero; there are no partial marks. The format of a question is fixed when it is created.
- 22 Nov 2026: a multiple-answer question has 2 to 5 options, at least one of them correct; all of them may be correct, and an empty selection scores zero.
- 14 Nov 2026: the result of a cancelled attempt does not count. "Cancelled" is read from the attempt: the stored result stays as it was, is shown without marks, and is neither regraded nor corrected through a review request.

### BR9 Human approval of AI output

**Status**: Later

AI-generated questions, suggested grades and feedback cannot take effect without a lecturer's approval. AI assistance and essay grading are not in the MVP.

### BR10 Publishing results

**Status**: MVP

A new result is not visible to the student until the responsible lecturer publishes it. Students see only their own published results. Publishing marks, releasing the student's responses and releasing answer-revealing feedback are separate actions. Answers of an assessed assessment are released only after every sitting of it has closed, including make-up and extended attempts.

Decisions:

- 14 Nov 2026: with published marks only, the student sees the total; the mark of each question appears with the released answers.
- 14 Nov 2026: a practice quiz is published by the responsible lecturer like every other assessment; the exported file holds published scores only.
- 14 Nov 2026: reviewing results before publication is reading; there is no step "mark as reviewed".
- 14 Nov 2026: a lecturer of the class reads the answer keys of the class's assessments without a permission on the question bank.
- In a closed class no result is published and nothing is released (see the decision under BR16).
- 5 Dec 2026: nothing more of a cancelled assessment is published, also of an original that was cancelled because its replacement was published: its results are not published, its responses and answers are not released, and it has no column in the exported file. Results published before the cancellation stay readable; the lecturers of the class read all its results.

### BR11 Grade changes

**Status**: MVP

Only the responsible lecturer authorizes a score correction. A correction creates a new result version and records who, when, the old and new scores and the reason. Earlier versions are kept.

### BR12 Data privacy

**Status**: MVP

Students cannot view other students' answers, grades or progress. Staff access to student work is limited to assigned classes. The Admin role alone gives no access to answer keys, student responses or grading.

Decisions:

- 14 Nov 2026: an Admin does not see old and new scores in the audit log (see BR15).

### BR13 Result review requests

**Status**: MVP

A student may request a review of their own published result, for the whole result or one item, within 7 calendar days of publication. At most one request may be open per target. The responsible lecturer records the decision; acceptance creates a new result version, rejection keeps the original.

Decisions:

- 14 Nov 2026: the review period is exactly 7 × 24 hours from the first publication of the result; a corrected score does not restart it. The period limits when a student may send a request, not when the lecturer decides it.
- 5 Dec 2026: each attempt has its own review period, counted from the first publication of a result of that attempt. No request is sent for an attempt of a cancelled assessment; a request sent before the assessment was cancelled is still decided.

### BR14 Integrity monitoring

**Status**: Later

Suspicious exam activity can be flagged for review but never triggers an automatic penalty.

### BR15 Retention and audit

**Status**: MVP (basic)

Significant permission, publication, enrollment, assessment and result changes are logged with actor and time. Academic records are retired or archived, never hard-deleted. The MVP deletes nothing automatically; the retention period is left to university policy.

Decisions:

- 14 Nov 2026: the list of audited changes in `specs/012-audit-backup/spec.md` (story 2) is sufficient; announcements and changes of a class's status are not audited.
- 14 Nov 2026: an audit entry about a result holds identifiers and version numbers only; old and new scores stay in the result history.
- 14 Nov 2026: a restore is a written procedure run with a script on the server machine, not a function of the application. A backup is kept until a person removes it by hand; the copy to another machine is made by hand.
- 5 Dec 2026: the retirement of a question version is audited, with identifiers only and no question content. The reason of an entry is stored and shown as it was typed. The audit log is filtered by the seven groups of changes of the list in story 2 of feature 012, not by the kind of record.

### BR16 Responsible lecturer

**Status**: MVP

An active class has at least one teaching assignment and exactly one responsible lecturer. Publishing materials, assessments and results, approving exceptions, exporting results and deciding review requests belong to the responsible lecturer. Supporting lecturers prepare and review. Changes of responsibility keep history.

Decisions:

- 13 Nov 2026: a closed class is read-only for everything new: no roster is imported, no material is published or switched to another version, no assessment or result is published and no answers are released in it. What was published before stays readable. Review requests within the review period, score corrections and regrading stay possible. The responsible lecturer therefore publishes before the class is closed.
- 22 Nov 2026: the decision of 13 Nov 2026 is also the rule behind two refusals of feature 011: no class announcement is posted and no deadline reminder is created in a closed class.
- 5 Dec 2026: in a closed class a time extension and an extra attempt are refused; the cancellation of an attempt is still recorded (see BR18).

### BR17 Question banks and versions

**Status**: MVP

A question bank belongs to one course; access is an explicit grant to a lecturer. Editing a question creates a new version; only a reviewed version can be used in an assessment; the same question is not repeated inside one assessment. A user who takes an assessment must not have authoring or answer-key access to it. Admin creates a bank and grants manage permission; a question version is approved by a lecturer other than its author.

Decisions:

- 13 Nov 2026: a lecturer with the manage permission on a bank may also grant and revoke permissions on that bank.
- 22 Nov 2026: a question that is no longer used is archived, never deleted. The author permission is enough, also for a question with approved versions. An archived question is not restored; it takes no new version and no approval.

### BR18 Assessment exceptions

**Status**: MVP

Time extension, extra attempt and cancellation are distinct decisions recorded by the responsible lecturer with the affected student, the reason and the effective conditions. A make-up sitting is granted only as an extra attempt with its own time window; a time extension only adds minutes inside the normal window.

Decisions:

- 5 Dec 2026: an exception is recorded only for a published assessment. In a closed class only a cancellation is recorded; a time extension and an extra attempt are refused.

### BR19 Regrading

**Status**: MVP

A flawed answer key is corrected through an explicit regrading decision that links the original and corrected question versions and all affected attempts. The originally delivered content stays available.

### BR20 Notifications

**Status**: MVP

Affected users are notified in the application of class announcements, material updates, assessment changes, submission confirmation, result publication, corrections and review decisions. Read state is kept per recipient.

Decisions:

- 14 Nov 2026: students are reminded in the application before an assessment closes.
- 14 Nov 2026: the lecturers of a class get no class notifications; the responsible lecturer gets only the record of BR23. A lecturer is not notified of a new review request, and nobody is notified when responses or answers are released.
- 14 Nov 2026: a material published with a release time in the future notifies nobody, also when that time arrives.
- 14 Nov 2026: any lecturer of the class posts announcements; an announcement is not edited and not removed.
- 5 Dec 2026: one reminder per published assessment, practice or assessed, created when 24 hours or less remain before it closes, for the students with an active enrollment who have not submitted; no reminder for a make-up window or an extended deadline. A notification about an assessment (published, replaced, cancelled, the reminder, or an exception recorded for the student) opens the student's page "Assessments"; the publication of a replacement creates one notification, none for the cancelled original.

### BR21 Exam approval by the lead lecturer

**Status**: MVP

Midterm and final exams prepared by lecturers are approved by the lead lecturer of the subject group before publication. Weekly quizzes and practice quizzes do not need approval.

Decisions:

- 14 Nov 2026: a lecturer of the class can withdraw an exam that waits for approval.
- 22 Nov 2026: the lead lecturer reads the full content of an exam submitted to them, including the answer keys, also without a teaching assignment in the class and without a permission on the question bank. This is an exception to BR1 and BR17 for the approval only.

### BR22 Sign-in

**Status**: MVP

Students and lecturers sign in with their university Microsoft account; the LMS accepts only an email that already has an active LMS account. Admin and test accounts use a local password that is temporary at creation and must be changed at first login.

Decisions:

- 12 Nov 2026: a local password is reset by another Admin; no e-mail is sent.
- 14 Nov 2026: a session ends after 24 hours without use.
- 19 Nov 2026: local sign-in of an e-mail is locked for 15 minutes after 5 failed attempts within 15 minutes, also for an e-mail without an account.
- 19 Nov 2026: a password reset ends the sessions of the account; a password change ends its other sessions.

### BR23 Enrollment change during an attempt

**Status**: MVP

When a student's enrollment stops being active, a running attempt continues to its deadline and the event is recorded for the responsible lecturer; no new attempt can start.
