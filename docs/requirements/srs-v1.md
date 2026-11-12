# Software Requirements Specification, version 1

Online Learning & Assessment System (LMS), Group 9. Course Milestone 2. Version 1 details the Sprint 1 scope: accounts and access (BP7), class setup and enrollment (BP1), learning content (BP2). Later sprints extend this document.

## 1. Introduction

**Purpose.** State what the system must do so the team can design, build and test it, and so the result can be accepted against it.

**Product scope.** A web application for university classes: class setup, materials, question banks, online assessments with automatic grading, results and reviews, notifications and audit. There is no mobile app.

**Definitions.** Course: a subject in the catalog. Term: an academic period. Class: one offering of a course in a term, with its own roster and lecturers. Enrollment: a student's membership of a class. Responsible lecturer: the lecturer of a class who publishes and decides. Material version: one uploaded file or link of a material. Publication: a material version made available to one class.

**References.** Business Description (processes BP1–BP7, relationships ER1–ER13), Business Rules BR1–BR23, App Functionalities (F codes), Use Case, Class and Sequence Diagrams, ERD and Database Design, Product Backlog, System-wide Requirements Outline.

## 2. Overall description

**Users.** Student, Lecturer, Admin. One person may hold several roles. The responsible lecturer of a class and the lead lecturer of a subject group are designations, not roles.

**Environment.** Current Chrome, Edge or Firefox on a laptop. Server: one machine running the web client, the API and PostgreSQL through Docker Compose.

**Sign-in.** Students and lecturers sign in with their university Microsoft account. The LMS only accepts a Microsoft account whose email already has an LMS account, created by an Admin or by a roster import. Admin and test accounts sign in with a local password.

**Constraints.** No self-registration, no email sending, no integration with other university systems.

## 3. Use cases in this version

See Use Case Diagram 1. Each use case below is one or more user stories in section 4.

| Use case | Actors | Stories |
|---|---|---|
| Sign in / sign out | Student, Lecturer, Admin | US-7.1, US-7.2 |
| Manage user accounts, assign roles | Admin | US-7.4 |
| Manage courses and terms | Admin | US-1.1 |
| Create class and change its status; view my classes | Admin; Student, Lecturer | US-1.2 |
| Assign lecturers | Admin | US-1.3 |
| Import class roster | Admin, delegated responsible lecturer | US-1.4 |
| Change enrollment status | Admin, delegated responsible lecturer | US-1.5 |
| Create material / upload version | Lecturer, Admin (syllabus) | US-2.1 |
| Publish, update or hide material | Responsible lecturer | US-2.2 |
| Browse and download released materials | Student | US-2.3 |

## 4. Functional requirements

### 4.1 Accounts and access (BP7)

**US-7.1 Sign in with Microsoft.** BR1.
- A student or lecturer chooses "Sign in with Microsoft", authenticates with Microsoft, and returns to the LMS.
- Only Microsoft accounts of the university's domain are accepted; the domain is a configuration value.
- If the email returned by Microsoft matches an active LMS account (case-insensitive), a session starts and the home page of the user's role opens. A user with several roles picks the role view from a menu.
- If no LMS account has that email, or the account is suspended, sign-in is refused with one neutral message and no session is created.
- Sign-out ends the LMS session.

**US-7.2 Local password login.** For Admin and test accounts only.
- Login needs email and password. A wrong password and a suspended account give the same message.
- An account with a temporary password must set a new password before any other page opens. The new password has at least 10 characters and differs from the temporary one.
- A user with a local password can change it after entering the current one.

**US-7.3 Access control.** BR1, BR12.
- Every page and API call is checked on the server for role, class membership and, where relevant, publication state. Hiding a button is not enough.
- A student reaches only classes with an active enrollment (and, read-only, classes that are closed). A lecturer reaches only classes with a current teaching assignment. Admin reaches administration pages but not answer keys, student responses or grading.
- A refused request returns "not allowed" without revealing whether the resource exists.

**US-7.4 Manage accounts and roles.**
- Admin creates an account with email, full name and one or more roles. A Student role needs a student code, a Lecturer role a staff code. Email, student code and staff code are unique.
- Admin can suspend and reactivate an account. A suspended account cannot sign in by either method and its open sessions end.
- Admin can give an account a new temporary local password. Admin cannot see any password.
- Granting or revoking a role takes effect on the user's next request and is recorded with who and when.

### 4.2 Class setup and enrollment (BP1)

**US-1.1 Courses and terms.** ER2.
- Admin creates and edits courses (code, title, credits) and terms (code, name, start date, end date). Codes are unique; a term ends after it starts.
- A course or term that has classes cannot be deleted; a course can be archived.

**US-1.2 Classes.** ER2, BR16.
- Admin creates a class for one course and one term with a class code that is unique in the term. A new class is a draft.
- Admin activates a class. Activation is refused unless the class has exactly one responsible lecturer.
- Admin closes a class at the end of the term. In a closed class, students still open published materials and their own results, nobody starts a new attempt, and nothing new is published.
- Students and lecturers see a list of their own classes with course, term and status.

**US-1.3 Teaching assignments.** ER3, BR16.
- Admin assigns lecturers to a class as responsible or supporting. A class has at most one current responsible lecturer.
- Replacing the responsible lecturer ends the old assignment and starts the new one in one step; both stay in the history with their dates.
- A user who is actively enrolled in a class cannot be assigned to teach it.

**US-1.4 Import roster.** BR2, F1.4.
- Admin, or the responsible lecturer when roster management has been delegated, uploads an .xlsx file with a header row and the columns student code, full name, email.
- For each row: if no account has that student code, the system creates one with the Student role and the given email; then it creates an active enrollment in the class.
- A row is rejected, with the reason shown, when the code or email is missing or badly formed, the email belongs to a different student code, or the user currently teaches the class. A student already enrolled is skipped and reported.
- Valid rows are imported even if other rows fail. The result shows how many were enrolled, created, skipped and rejected, with the row numbers.

**US-1.5 Enrollment status.** ER3, BR2.
- Admin, or the delegated responsible lecturer, changes an enrollment to suspended, withdrawn, active or completed, with a reason.
- Every change is added to the enrollment's history with who and when.
- A suspended or withdrawn student loses access to the class's restricted content at once, and keeps access to their own published results.
- Admin grants or removes roster delegation for the responsible lecturer of a class.

### 4.3 Learning content (BP2)

**US-2.1 Materials and versions.** ER4, F2.1.
- A lecturer assigned to a class of the course creates a material (title, category, description) and uploads its first version. Admin may upload a material of category syllabus.
- A version is a file or an external link. Allowed files: PDF, Word, PowerPoint, Excel, common image formats and zip, up to 50 MB. Other types and larger files are refused before upload completes.
- Uploading again creates a new version with a change note. Earlier versions are kept and cannot be edited.

**US-2.2 Publish to a class.** ER4, BR3, BR16.
- The responsible lecturer publishes one version of a material to the class, in a chapter or week with an order, optionally with a release time, an end time and whether download is allowed.
- A material is published at most once per class. The responsible lecturer can switch the publication to another version, hide it, or show it again. Every switch of version is kept in a history.
- Only materials of the class's course can be published. Supporting lecturers and Admin cannot publish.

**US-2.3 Student access.** BR2, BR3.
- A student with an active enrollment sees the class's published materials whose release time has passed and end time has not, grouped by chapter or week.
- PDF files and images open in the browser; other files download. When download is not allowed, only the in-browser view is offered.
- A request for a material that is hidden, not yet released, expired, or of another class is refused, including when the student uses a direct link.

## 5. Non-functional requirements

NFR1–NFR11 of the System-wide Requirements Outline apply. For this version the relevant ones are NFR5 (security), NFR6 (privacy), NFR7 (auditability), NFR8 (usability) and NFR9 (deployment).

## 6. Data

The entities of this version are User, Role, Student, Lecturer, Department, AcademicTerm, Course, Class, Enrollment and its status history, TeachingAssignment, Material, MaterialVersion, MaterialPublication and its version history. See ERD 1 and ERD 2 and Database Design schemas 1 and 2.

## 7. Assumptions to confirm

These were chosen by the team so work can start. They are not yet agreed in a sprint review.

1. A student who was withdrawn from a class and appears again in a roster file is reported, not reactivated automatically.
2. The file size limit of 50 MB and the list of allowed types are configuration values.
