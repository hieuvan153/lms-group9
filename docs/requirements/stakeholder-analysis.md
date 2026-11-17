# Stakeholder and Viewpoint Analysis

The team plays the client, so the needs below come from the team's own experience as students and from how courses are run at the university. They are assumptions, recorded so they can be challenged.

## 1. Stakeholders

| Stakeholder | Type | Uses the system | What they need |
|---|---|---|---|
| Students | User (largest group) | Yes | Find materials and deadlines quickly; fair exams that survive a lost connection; fast results; privacy of their scores |
| Lecturers | User | Yes | Less manual grading; control of exam settings; reuse of questions; a view of class progress |
| Responsible lecturer of a class | User (designation) | Yes | Authority to publish materials, assessments and results, to approve exceptions and to decide review requests |
| Lead lecturer of a subject group | User (designation) | Yes | Approve midterm and final exams before they are published |
| Admin | User | Yes | Simple account, class and roster management; a stable system; an audit trail |
| Faculty or department leadership | Client (assumed) | No | Consistent teaching quality, transparent grading, less repeated work |
| Training office | Other | No | Results exported in a usable format; rules followed |
| IT department | Other | No | Security, simple hosting, backups |

## 2. Viewpoints

**Student.** Sees only classes with an approved enrollment. Opens released materials, takes quizzes and exams, sees own published results, asks for a review within 7 days. Must never see another student's answers or scores, or an answer key before it is released.

**Lecturer.** Works in assigned classes and granted question banks. Prepares materials, writes and reviews questions, builds assessments, reviews results and posts announcements. A lecturer cannot approve a question they wrote.

**Responsible lecturer.** One per active class. Publishes materials, assessments and results; records time extensions, extra attempts and cancellations; exports results; decides review requests and corrections.

**Lead lecturer.** Approves midterm and final exams of the subject group. Weekly quizzes do not need approval.

**Admin.** Creates accounts by email (students and lecturers then sign in with Microsoft; Admin and test accounts get a temporary local password), assigns roles, maintains courses, terms, classes, teaching assignments and rosters, records exam windows, reads the audit log, runs backups. The Admin role alone gives no access to answer keys, student responses or grading.

**Faculty or department leadership.** Does not log in. Wants a responsible person behind every published grade, midterm and final exams checked before students see them, and a record of who changed a result. This becomes: results reach students only when the responsible lecturer publishes them, the lead lecturer approves midterm and final exams, and changes are written to the audit log.

**Training office.** Does not log in. Receives the results of a class from the responsible lecturer as an Excel file with one row per student. Expects exams to run inside the official exam window and review requests to follow the 7-day rule.

**IT department (university IT).** Does not log in. Decides whether the university Microsoft tenant accepts the application for sign-in. Expects that the LMS keeps no Microsoft password, runs on one machine from one documented command, and has a backup that can be restored.

## 3. Conflicts and how they are resolved

| Conflict | Decision |
|---|---|
| Lecturers want strict time limits; students want flexibility when the connection fails | The timer keeps running on the server, saved answers are kept, and only the responsible lecturer can grant a recorded time extension or an extra attempt |
| Integrity wants detailed activity logs; students and IT want little personal data | The MVP logs business events only (attempt start, save, submit, result changes). Proctoring and activity tracking are out of scope |
| Lecturers want fast grading; leadership wants a human accountable for every grade | Objective questions are graded automatically, but nothing reaches students until the responsible lecturer publishes it |
| Admin needs to manage everything; exam content must stay confidential | Admin manages structure and accounts and has no access to answer keys or responses |
| A student is removed from a class during an exam | The running attempt continues to its deadline and the event is recorded; the responsible lecturer decides afterwards whether the result stands |
