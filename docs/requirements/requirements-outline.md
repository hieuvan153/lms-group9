# System-wide Requirements Outline

Outline for the whole system, written before the sprints. Details and acceptance criteria per user story are in the SRS of each sprint. Function codes (F…) and business rules (BR…) refer to the team's Business Description document.

## 1. Users and roles

Three roles: Student, Lecturer, Admin. One user may hold several roles. Two designations add rights inside a scope: the responsible lecturer of a class, and the lead lecturer of a subject group. Accounts are created by an Admin or by roster import; there is no self-registration. Students and lecturers sign in with their university Microsoft account; Admin and test accounts sign in with a local password.

## 2. Functional requirements

| Area | The system must | Functions |
|---|---|---|
| BP7 Accounts and access | Let students and lecturers sign in with Microsoft and Admin and test accounts with a local password; refuse a Microsoft account whose email has no LMS account; force a change of a temporary local password; let Admin create, suspend and reset accounts and assign roles; show each user only the pages their role and class allow | F7.1–F7.4 |
| BP1 Class setup | Let Admin maintain courses and terms, create classes, assign lecturers with one responsible lecturer, import a roster from Excel and change enrollment status with history | F1.1–F1.7 |
| BP2 Learning content | Let lecturers upload material versions and organize them by chapter or week; let the responsible lecturer publish with release conditions; let enrolled students open only released material | F2.1–F2.4 |
| BP3 Assessment preparation | Provide question banks with explicit access, versioned questions reviewed by someone other than the author, assessments built from reviewed versions, exam windows, lead-lecturer approval for midterm and final exams, publication that freezes the question set | F3.1–F3.8 |
| BP4 Assessment participation | Let eligible students start or resume an attempt, save every answer with server confirmation, submit, and be submitted automatically at the deadline; let the responsible lecturer record exceptions | F4.1–F4.5 |
| BP5 Grading and results | Grade objective answers automatically; let the responsible lecturer publish results, release answers, export to Excel, decide review requests, correct scores and regrade after an answer-key fix | F5.1–F5.9 |
| BP6 Progress and notifications | Show students their progress and deadlines, show lecturers class statistics, support class announcements and in-app notifications with per-user read state | F6.1–F6.4 |
| BP7 Audit and operations | Record significant changes with actor and time; let Admin read the audit log and back up and restore data | F7.5, F7.6 |

## 3. Decisions on the open business points

| Point | Decision |
|---|---|
| Cancelled attempts (BR6) | A cancelled attempt counts as used. A retake needs an extra-attempt exception |
| Exam approval (BR21) | Required for midterm and final exams only, by the lead lecturer of the subject group |
| Retention (BR15) | No automatic deletion in the MVP; records are archived, never hard-deleted |
| Sign-in and passwords (F7.1–F7.3) | Microsoft sign-in with the university email for students and lecturers; the LMS stores no password for them. Admin and test accounts have a local password: temporary at creation, changed at first login, reset by another Admin. No email is sent |
| Question review (BR17) | Admin creates a bank and grants manage permission; a lecturer with manage permission on a bank may also grant permissions on it (decided on 13 Nov 2026); a question version is approved by a lecturer other than its author |
| Enrollment change during an attempt | The running attempt continues to its deadline; the event is recorded for the responsible lecturer; no new attempt can start |
| Make-up sittings (BR18) | Only as an extra attempt with its own time window. A time extension only adds minutes inside the normal window |
| Load | 30 concurrent exam takers is the acceptance target; 150 to 200 is a stretch goal |
| Question formats (BR8) | Decided on 14 Nov 2026: multiple-answer multiple choice is added to single-answer multiple choice, true/false and fill-in-the-blank. An item scores its full mark or zero. The format of a question is fixed when it is created |
| Attempts per assessment (BR6) | Decided on 14 Nov 2026: a midterm or final exam has one attempt; for a practice assessment the lecturer sets the number of attempts and the highest score counts |
| Cancelled assessment | Decided on 14 Nov 2026: cancelling a published assessment also cancels its attempts in progress |
| Order of questions | Decided on 14 Nov 2026: the lecturer can reorder the questions of a draft assessment; students see the questions and the answer options in a shuffled order |
| Exam approval (BR21), withdrawal | Decided on 14 Nov 2026: the lecturer can withdraw an exam that waits for approval |
| Review period (BR13) | Decided on 14 Nov 2026: exactly 7 × 24 hours from the first publication of the result; a corrected score does not restart it |
| Deadline reminders (BR20) | Decided on 14 Nov 2026: students are reminded in the application before an assessment closes |
| Session length | Decided on 14 Nov 2026: a session ends after 24 hours without use |

## 4. Non-functional requirements

Each line can be tested. The requirements are grouped as product, organizational and external requirements. The IDs are kept from the earlier version, so other documents still point to the right line; that is why the numbers are not in order inside a group.

These lines say what is required, not how it is built. The mechanisms chosen (sign-in protocol, password storage, session cookie, programming language) are in the [System Architecture](../architecture/architecture.md), sections 2 and 4.

### 4.1 Product requirements

How the running system must behave.

| ID | Requirement | How it is checked |
|---|---|---|
| NFR1 Performance | With 30 students in one exam, 95% of answer saves are confirmed within 1 second and ordinary pages load within 3 seconds | Load test with 30 virtual users |
| NFR2 Reliability | No answer that the server confirmed as saved is lost, including after a page reload or a server restart | Scripted test: save, restart, reload |
| NFR3 Timing | An attempt past its deadline accepts no save and is submitted automatically within 60 seconds | Test with a short deadline |
| NFR4 Correctness | An attempt is finalized exactly once, even when the student submits while the timer expires | Two concurrent requests in a test |
| NFR5 Security | Only a signed-in user reaches any page or data other than the sign-in page. The LMS never receives or stores a Microsoft password. A local password cannot be read back from the stored data, not even by an Admin. A script running in the page cannot read the session identifier. A session ends at sign-out and when the account is suspended. Every request is checked on the server for role, class and publication state. Mechanisms: see Architecture, section 4 | Negative tests per role; inspection of the stored account data and of the session cookie |
| NFR7 Auditability | Changes to roles, enrollment, publication, assessments and results are logged with actor, time and old and new values | Inspect the log after each action |
| NFR8 Usability | 4 of 5 first-time test users sign in and open a published material within 3 minutes without help. The main tasks work in current Chrome, Edge and Firefox on a laptop screen. The exam screen always shows time left and save status | Timed test with 5 students who have not seen the system; manual test on the three browsers |
| NFR10 Backup | A backup can be restored to a working system | Restore test once before the demo |

### 4.2 Organizational requirements

How the system is delivered and maintained by the team.

| ID | Requirement | How it is checked |
|---|---|---|
| NFR9 Deployment | The whole system starts from the repository with one documented command on a laptop | Fresh machine, installation guide only |
| NFR11 Maintainability | Every business rule has an automated test. Unit tests cover at least 80% of the statements of services and permission policies. All automated checks run on every pull request and must pass before merge. Language and tools: see Architecture, section 2 | CI results and coverage report |

### 4.3 External requirements

What comes from outside the system: privacy of student records and the university's sign-in service.

| ID | Requirement | How it is checked |
|---|---|---|
| NFR6 Privacy | A student can never read another student's responses or results, or an answer key before release, including by direct URL | Negative tests |
| NFR12 Interoperability | Students and lecturers sign in with the university's Microsoft account, and only accounts of the university's domain are accepted. The system still works for Admin and test accounts when Microsoft sign-in is not available | Sign-in test with a university account and with an account of another domain; test run with Microsoft sign-in switched off |

## 5. Constraints and assumptions

- Web application only; desktop and laptop browsers.
- One deployment on one machine; the only external dependency is Microsoft sign-in.
- Interface language: English.
- Demo data is fictional; no real student data is used.
