# Feature Specification: Sign-in and access control

**Feature Branch**: `002-sign-in-access-control` (Spec Kit feature id; working branches follow `CONTRIBUTING.md`)

**Created**: 2026-11-12

**Status**: Draft

**Sprint**: 1

**Plan task**: 1.10

**Stories**: US-7.1 Sign in with Microsoft, US-7.2 Local password login, US-7.3 Access control, US-7.4 Manage accounts and roles (12 story points, all Must)

**Use cases / function codes**: UC-1 Sign in, UC-2 Sign out, UC-20 Change local password, UC-21 Manage user accounts, UC-22 Change user roles; F7.1, F7.2, F7.3, F7.4. US-7.3 has no use case: it is the check behind the "not allowed" exceptions of every use case.

**Business rules**: BR1 (role permissions), BR12 (data privacy; Admin alone gives no access to answer keys, responses or grading), BR22 (sign-in), BR15 (permission changes are recorded); checked here on behalf of the features that use the shared class checks: BR2 (only an active enrollment gives access), BR3 (material visibility), BR16 (publishing belongs to the responsible lecturer). Non-functional: NFR5, NFR6, NFR7, NFR12. The rules are defined in [`docs/requirements/business-rules.md`](../../docs/requirements/business-rules.md); each acceptance criterion below names the rules it checks.

**Input**: SRS version 1, sections 2 (Sign-in, Constraints), 3.3 (UC-1, UC-2, UC-20, UC-21, UC-22), 4.1 and 9; UI sketches 1, 2 and 6; decisions of 12 Nov 2026 (point 4).

## User Scenarios & Testing *(mandatory)*

The order follows the rank of the stories in the Sprint 1 backlog: US-7.2, US-7.3, US-7.4, US-7.1.

### User Story 1 - Local password login with a forced change of a temporary password (Priority: P1)

An Admin or a test user signs in with e-mail and a local password, without a Microsoft account. If the password is temporary, the system opens the change-password page and nothing else until a new password is set. A signed-in user with a local password can change it, and any user can sign out. (US-7.2; UC-1 flows 3a to 3c, UC-20, UC-2)

**Why this priority**: Rank 1 of the sprint. It is the only sign-in that does not depend on Microsoft, so every other story is built and tested with it, and it must keep working when Microsoft sign-in is unavailable (NFR12).

**Independent Test**: With the seed data, sign in as `admin@lms.test`, sign out, then sign in as `admin2@lms.test` (temporary password) and go through the forced change with a too-short, an unchanged and a valid new password.

**Acceptance Scenarios**:

1. **AC-002-US1-01** **Given** A1 is active and has a local password, **When** A1 enters the e-mail and the correct password, **Then** a session starts and the Admin home page opens. (T-7.2-7) **Rules:** BR22.
2. **AC-002-US1-02** **Given** A1 is active, **When** someone enters A1's e-mail with a wrong password, **Then** sign-in is refused with the neutral sign-in message and no session exists. (T-7.2-3) **Rules:** BR22.
3. **AC-002-US1-03** **Given** an Admin has suspended S2, **When** S2 enters the e-mail and the correct local password, **Then** sign-in is refused with exactly the same message as in scenario 2 and no session exists. (T-7.2-4) **Rules:** BR22.
4. **AC-002-US1-04** **Given** an account that has no local password (it signs in with Microsoft), **When** someone enters its e-mail and any password, **Then** sign-in is refused with the same message. **Rules:** BR22.
5. **AC-002-US1-05** **Given** A2 has a temporary password, **When** A2 signs in with it and then opens the accounts page by its address, **Then** the change-password page is shown instead, with no menu and only the form and "Sign out"; no other page opens and every other request of this session is refused until a new password is set. (T-7.2-1) **Rules:** BR22.
6. **AC-002-US1-06** **Given** A2 is on the change-password page, **When** A2 enters a new password of 9 characters, **Then** it is refused, the message is shown next to the field, and the password is not changed. (T-7.2-2) **Rules:** none.
7. **AC-002-US1-07** **Given** A2 is on the change-password page, **When** A2 enters the temporary password again as the new one, **Then** it is refused and the password is not changed. (T-7.2-5) **Rules:** BR22.
8. **AC-002-US1-08** **Given** A2 is on the change-password page, **When** A2 enters the current (temporary) password and a new password of 10 characters that differs from it, **Then** the change is confirmed, the account is no longer marked temporary, the Admin home page opens, and the temporary password no longer works. (T-7.2-6) **Rules:** BR22.
9. **AC-002-US1-09** **Given** A1 is signed in with a local password that is not temporary, **When** A1 opens "Change password" and enters the current password and a valid new one, **Then** the password is changed; **When** the current password entered is wrong, **Then** the change is refused and the password stays. **Rules:** none.
10. **AC-002-US1-10** **Given** S1 is signed in and has copied the address of a page, **When** S1 chooses "Sign out" and then opens the copied address, **Then** the session is ended and the sign-in page is shown. (T-7.1-4) **Rules:** none.
11. **AC-002-US1-11** **Given** a user whose session was already ended (for example the account was suspended), **When** the user chooses "Sign out", **Then** the sign-in page is shown without an error. **Rules:** none.
12. **AC-002-US1-12** **Given** A1 is active, **When** someone enters A1's e-mail with a wrong password 5 times within 15 minutes, **Then** local sign-in for that e-mail is refused for the next 15 minutes with the message "Too many failed sign-ins. Try again in N minutes.", also with the correct password; the same happens for an e-mail that has no account, so the lock does not show whether an account exists; a successful sign-in before the fifth failure starts the count again. (Decided 19 Nov 2026) **Rules:** BR22.
13. **AC-002-US1-13** **Given** A1 is signed in on two browsers, **When** A1 changes the password in one of them, **Then** the session of the other browser is ended and the session that made the change stays. (Decided 19 Nov 2026) **Rules:** BR22.

---

### User Story 2 - Access control on every page and request (Priority: P2)

Every page and every request is checked on the server against the user's roles, the user's membership of the class concerned, and, where it matters, the publication state. A refused request says "not allowed" and does not show whether the thing asked for exists. (US-7.3; BR1, BR12)

**Why this priority**: Rank 2 and the main security risk of the product. Features 003 and 004 call these checks before they read or write anything.

**Independent Test**: With the seed data, for each of S1, S3, L1, L2, L3 and A1 ask the access checks about class A and class B and compare with the expected answer; call an administration request as S1 and without a session.

**Acceptance Scenarios**:

1. **AC-002-US2-01** **Given** no session, **When** any request other than sign-in or the health check is sent, **Then** it is refused as "not signed in", and any page of the client leads to the sign-in page. (T-7.3-4) **Rules:** none.
2. **AC-002-US2-02** **Given** S1 is signed in as a student, **When** S1 opens the Admin accounts page by its address, **Then** "Not allowed" is shown and the request for the account list is refused. (T-7.3-1) **Rules:** BR1.
3. **AC-002-US2-03** **Given** S1 has an active enrollment in class A, **When** the system checks S1's access to class A, **Then** access is granted as a student. (T-7.3-5) **Rules:** BR1, BR2.
4. **AC-002-US2-04** **Given** S3 has no enrollment in class A, **When** S3 asks for anything of class A, **Then** the answer is "not allowed", and it is the same answer S3 gets for a class that does not exist. (T-7.3-2) **Rules:** BR1, BR2.
5. **AC-002-US2-05** **Given** L2 teaches class A but has no teaching assignment in class B, **When** L2 asks for anything of class B, **Then** the answer is "not allowed". (T-7.3-3) **Rules:** BR1.
6. **AC-002-US2-06** **Given** S2's enrollment in class A is suspended or withdrawn, **When** the system checks S2's access to the content of class A, **Then** access is refused at once, on the next request. **Rules:** BR2.
7. **AC-002-US2-07** **Given** a lecturer whose teaching assignment in a class has ended, **When** the lecturer asks for anything of that class, **Then** the answer is "not allowed". **Rules:** BR1.
8. **AC-002-US2-08** **Given** L1 is the responsible lecturer of class A and L2 a supporting lecturer, **When** the system checks who may publish in class A, **Then** only L1 may; **When** it checks who may manage the roster of class A, **Then** A1 may, and L1 may only while roster management is delegated to L1. **Rules:** BR2, BR16.
9. **AC-002-US2-09** **Given** A1 holds only the Admin role, **When** A1 asks for class content that is reserved to the members of a class, **Then** the answer is "not allowed": the Admin role opens the administration pages, not class content, answer keys, student responses or grading. (BR12) **Rules:** BR12.
10. **AC-002-US2-10** **Given** S1 is an active student of class A, **When** S1 asks for a material of class A that is hidden, not yet released or past its end time, **Then** the check refuses; a lecturer who currently teaches class A is allowed. (The screens that use this check are in feature 004.) **Rules:** BR3.
11. **AC-002-US2-11** **Given** a signed-in user, **When** a request that changes data arrives without the proof that it was sent by the LMS client of this session, **Then** it is refused and nothing changes. (NFR5) **Rules:** none.

---

### User Story 3 - Manage accounts and roles (Priority: P3)

An Admin creates accounts by e-mail with one or more roles, suspends and reactivates them, gives an account a new temporary local password, and grants or revokes roles. Changes of roles and of account state take effect on the user's next request and are recorded with who and when. (US-7.4; UC-21, UC-22)

**Why this priority**: Rank 3. Without it only the seed accounts exist; with it the Admin can admit the people of a real class.

**Independent Test**: As A1, create a lecturer account, try a duplicate e-mail, suspend L2 while L2 is signed in on a second browser, revoke and re-grant L2's Lecturer role, and reset A2's password.

**Acceptance Scenarios**:

1. **AC-002-US3-01** **Given** no account has `l4@lms.test` or staff code GV004, **When** A1 creates an account with that e-mail, the name "Lecturer Four", the role Lecturer, staff code GV004 and a department, **Then** the account is created and listed as active with sign-in method Microsoft. (T-7.4-4) **Rules:** BR1, BR22.
2. **AC-002-US3-02** **Given** S1 exists, **When** A1 creates an account with e-mail `s1@lms.test`, **Then** it is refused because the e-mail is already used, the message is shown in the form, and nothing is created; the same holds for a student code or a staff code that is already used. (T-7.4-1) **Rules:** none.
3. **AC-002-US3-03** **Given** the create form, **When** A1 chooses the Student role without a student code, or the Lecturer role without a staff code, **Then** the account is refused and nothing is created. **Rules:** none.
4. **AC-002-US3-04** **Given** the create form, **When** A1 creates an account with the Admin role and a temporary password, **Then** the account is created with sign-in method Local, and its first sign-in leads to the forced change of story 1. **Rules:** BR22.
5. **AC-002-US3-05** **Given** L2 is signed in on a second browser, **When** A1 suspends L2 and confirms, **Then** L2's open sessions are ended, L2's next request is refused, and L2 cannot sign in with Microsoft or with a local password; **When** A1 reactivates L2, **Then** L2 can sign in again, and the sessions that were ended stay ended. (T-7.4-2) **Rules:** BR22.
6. **AC-002-US3-06** **Given** A2 has a local password, **When** A1 gives A2 a new temporary password, **Then** A2's next sign-in with it leads to the forced change; at no point does the system show A1 an existing password. **Rules:** BR22.
7. **AC-002-US3-07** **Given** L2 is signed in on a second browser, **When** A1 revokes L2's Lecturer role, **Then** L2 loses the lecturer pages on the next request and the revocation is recorded with A1 and the time; **When** A1 grants the role again, **Then** L2 has it again on the next request, without entering the staff code again, and the grant is recorded. (T-7.4-3) **Rules:** BR1, BR15.
8. **AC-002-US3-08** **Given** an account without the Student role, **When** A1 grants it the Student role with a student code, **Then** the role applies from the user's next request and is recorded with A1 and the time. **Rules:** BR1, BR15.
9. **AC-002-US3-09** **Given** many accounts, **When** A1 searches by name, e-mail or code and filters by role and state, **Then** the list shows the matching accounts with name, e-mail, roles, student or staff code, sign-in method (Microsoft or Local) and state. **Rules:** none.
10. **AC-002-US3-10** **Given** A1 is signed in, **When** A1 tries to suspend the own account or to revoke the own Admin role, **Then** it is refused. **Rules:** none.
11. **AC-002-US3-11** **Given** a signed-in user without the Admin role, **When** the user sends any account or role request, **Then** it is refused as "not allowed". **Rules:** BR1.
12. **AC-002-US3-12** **Given** A1 and A2 are the only active Admins, **When** one of them is suspended and the other one would then be suspended or lose the Admin role, also when both requests arrive at the same moment, **Then** the second change is refused with the reason that at least one active Admin must remain; exactly one active Admin is left. (Decided 19 Nov 2026) **Rules:** BR1.
13. **AC-002-US3-13** **Given** A2 is signed in, **When** A1 gives A2 a new temporary password, **Then** A2's open sessions are ended and A2 has to sign in again with the temporary password. (Decided 19 Nov 2026) **Rules:** BR22.

---

### User Story 4 - Sign in with the university Microsoft account (Priority: P4)

A student or lecturer chooses "Sign in with Microsoft", proves who they are on Microsoft's page, and returns to the LMS. The LMS accepts only an e-mail of the university's domain that already has an active LMS account. (US-7.1; UC-1 basic flow, UC-2)

**Why this priority**: Rank 4. It is the sign-in of the real users, but it depends on the registration of the application with the university, which is outside the team's control; stories 1 to 3 do not wait for it.

**Independent Test**: With the stub identity provider switched on, sign in as `s1@lms.test`, `nobody@lms.test`, a suspended account and `guest@other.test`. Once the application is registered with the university, one sign-in with a member's real university account.

**Acceptance Scenarios**:

1. **AC-002-US4-01** **Given** S1 is active, **When** S1 chooses "Sign in with Microsoft" and Microsoft confirms `s1@lms.test`, **Then** a session starts and the student home page ("My classes") opens. (T-7.1-1) **Rules:** BR22.
2. **AC-002-US4-02** **Given** no LMS account has `nobody@lms.test`, **When** Microsoft confirms that e-mail, **Then** sign-in is refused with the neutral sign-in message and no session exists. (T-7.1-2) **Rules:** BR22.
3. **AC-002-US4-03** **Given** an Admin has suspended S1, **When** Microsoft confirms `s1@lms.test`, **Then** sign-in is refused with the same message as in scenario 2 and no session exists. (T-7.1-3) **Rules:** BR22.
4. **AC-002-US4-04** **Given** the university's domain is `lms.test`, **When** Microsoft confirms `guest@other.test`, **Then** sign-in is refused with the same message and no session exists, even if an LMS account had that e-mail. (T-7.1-5) **Rules:** BR22.
5. **AC-002-US4-05** **Given** the user is on Microsoft's page, **When** the user cancels or Microsoft does not confirm the identity, **Then** the sign-in page is shown again and no session exists. **Rules:** none.
6. **AC-002-US4-06** **Given** an account stored as `s1@lms.test`, **When** Microsoft returns `S1@LMS.TEST`, **Then** the account is matched. **Rules:** BR22.
7. **AC-002-US4-07** **Given** a user who holds several roles, **When** the user signs in, **Then** one role view opens and a "View as" menu offers the other roles; changing it changes the menu and the home page. A user with one role sees no such menu. **Rules:** BR1.
8. **AC-002-US4-08** **Given** a signed-in user, **When** the user chooses "Sign out", **Then** the LMS session ends and every page asks for sign-in again. (T-7.1-4) **Rules:** none.
9. **AC-002-US4-09** **Given** Microsoft sign-in is not configured or not reachable, **When** an Admin or test user signs in with a local password, **Then** sign-in works as in story 1; "Sign in with Microsoft" answers with a message that it is unavailable. (NFR12) **Rules:** BR22.
10. **AC-002-US4-10** **Given** an answer that returns from Microsoft's page but does not belong to a sign-in that this browser started, **When** it reaches the LMS, **Then** it is refused and no session exists. **Rules:** none.

---

### Edge Cases

- E-mail entered with capital letters or spaces around it at local login: it is trimmed and compared without regard to case.
- An account holds both a local password and a university e-mail: either method works while the account is active.
- An account whose state is neither active nor suspended (the database also knows "deactivated"): treated as not active everywhere; this version offers no way to set it.
- An Admin revokes the last role of an account: the account can still sign in but sees only a page saying that it has no role.
- The role a user is viewing is revoked while the user is signed in: on the next request the pages of that role answer "not allowed" and the client falls back to a role the user still holds.
- Granting a role the account already holds: refused; nothing changes.
- Re-granting the Student or Lecturer role to an account that held it before: the stored student or staff code is kept; a code sent with the request is ignored.
- Two Admins create accounts with the same e-mail at the same moment: one succeeds, the other is refused as "already used".
- The new password is 10 characters or more but equal to the current one outside the forced change: refused in the same way.
- A user with a temporary password closes the browser and signs in again: the change-password page is shown again.
- Suspension during a request that is being processed: that request may finish; the next one is refused.
- The sign-in page is opened by a user who is already signed in: the user is taken to the home page.
- A session receives no request for 24 hours: it has ended; the next request is refused as "not signed in" and the sign-in page is shown. Every request renews the 24 hours. (Decided; figure corrected on 14 Nov 2026.)

## Requirements *(mandatory)*

### Functional Requirements

**Sign-in and sign-out**

- **FR-001**: The sign-in page MUST offer "Sign in with Microsoft" as the main action and a form for e-mail and local password as the secondary one; there is no self-registration. (US-7.1, US-7.2; UC-1 step 2; UI 1)
- **FR-002**: The system MUST accept a local sign-in only when the e-mail belongs to an active account that has a local password and the password is correct. (US-7.2; BR22)
- **FR-003**: Every refused sign-in, by either method and for every cause (unknown e-mail, wrong password, no local password, suspended account, e-mail outside the university's domain), MUST show the same neutral message and MUST NOT create a session. (US-7.1, US-7.2; UC-1 3c, 7a; UI 1 note 2)
- **FR-004**: An account whose local password is temporary MUST be taken to the change-password page after sign-in; until a new password is set, the system MUST refuse every other page and request of that session except sign-out. (US-7.2; UC-1 3b; UC-20 1a)
- **FR-005**: A user with a local password MUST be able to change it after entering the current one; the new password MUST have at least 10 characters and MUST differ from the current (or temporary) one; after the change the account is no longer marked temporary. (US-7.2; UC-20)
- **FR-006**: Students and lecturers MUST be able to sign in with their university Microsoft account; the LMS MUST never receive or store a Microsoft password. (US-7.1; BR22; NFR5)
- **FR-007**: The system MUST accept a Microsoft sign-in only when the returned e-mail belongs to the university's domain and matches, without regard to case, an active LMS account. The domain MUST be a configuration value. (US-7.1; UC-1 step 7)
- **FR-008**: The system MUST refuse an answer from the identity provider that does not belong to a sign-in started by the same browser. (US-7.1; NFR5)
- **FR-009**: After a successful sign-in the system MUST open the home page of the user's role: the administration home for Admin, "My classes" for Lecturer and Student. A user with several roles MUST get one role view and a menu to pick another. (US-7.1; UC-1 step 8, 8a; UI 2)
- **FR-010**: Sign-out MUST end the session; afterwards every page asks for sign-in. Signing out without a session MUST lead to the sign-in page without an error. (US-7.1; UC-2)
- **FR-011**: Local sign-in MUST keep working when Microsoft sign-in is not configured or not reachable. (NFR12)
- **FR-012**: A local password MUST be stored so that it cannot be read back, not even by an Admin, and a script running in a page MUST NOT be able to read the session identifier. (NFR5)

**Access control**

- **FR-013**: Every request except sign-in and the health check MUST require a session whose account is active; the check is repeated on every request. (US-7.3; NFR5)
- **FR-014**: The system MUST check the role on the server for every request that is reserved to a role; hiding a control in the client is never the only check. (US-7.3; BR1)
- **FR-015**: The system MUST provide one shared set of checks that answer, for a user and a class: whether the user currently teaches the class, whether the user is its responsible lecturer, whether the user has an active enrollment in it, whether the user may manage its roster (Admin, or the responsible lecturer while delegated), and whether the user may view a given material publication. (US-7.3; BR1, BR2, BR3, BR16)
- **FR-016**: The class checks MUST use the current state: an enrollment counts only while active, a teaching assignment only while current, a role only while granted, each from the next request after a change. (US-7.3; US-1.5; US-7.4)
- **FR-017**: A refused request MUST answer "not allowed" in the same way whether or not the resource exists. (US-7.3; SRS 3.3)
- **FR-018**: The Admin role alone MUST NOT give access to class content reserved to class members, to answer keys, to student responses or to grading. (US-7.3; BR12)
- **FR-019**: A request that changes data MUST be refused unless it carries proof that it was sent by the LMS client within the same session. (NFR5)
- **FR-020**: The client MUST show only the menu and pages of the role view in use, and MUST show "Not allowed" when a page of another role is opened by its address. (US-7.3; UI 2)

**Accounts and roles**

- **FR-021**: An Admin MUST be able to create an account with e-mail, full name and one or more roles. The Student role requires a student code; the Lecturer role requires a staff code and a department. E-mail, student code and staff code MUST each be unique. (US-7.4; UC-21; department: see Assumptions)
- **FR-022**: An account created with the Admin role MUST get a temporary local password that has to be changed at the first sign-in. (Decided 13 Nov 2026: the Admin types the temporary password.) (US-7.4; UC-21 step 5)
- **FR-023**: Accounts without the Admin role sign in with Microsoft and have no local password, except test accounts. (Decided 13 Nov 2026: test accounts are allowed per installation by a setting that is switched on only on development and test machines.) (BR22; decision 4)
- **FR-024**: An Admin MUST be able to suspend and reactivate an account. A suspended account MUST NOT be able to sign in by either method, and its open sessions MUST be ended. (US-7.4; UC-21 1a, 1b)
- **FR-025**: An Admin MUST be able to give an account that may have a local password a new temporary one; the next sign-in leads to the forced change. The system MUST never display an existing password. (US-7.4; UC-21 1c)
- **FR-026**: An Admin MUST be able to grant and revoke roles. A change MUST apply from the user's next request and MUST be recorded with who made it and when; earlier grants stay in the history. (US-7.4; UC-22; BR15)
- **FR-027**: The account list MUST show name, e-mail, roles, student or staff code, sign-in method and state, and MUST be searchable by name, e-mail or code and filterable by role and state. (US-7.4; UI 6)
- **FR-028**: An Admin MUST NOT be able to suspend the own account or revoke the own Admin role. (Assumption; see below)
- **FR-029**: Creating an account, suspending or reactivating it, resetting its password, and granting or revoking a role MUST each leave an audit entry with actor, time and old and new values; a password or its stored form MUST never appear in an entry. (NFR7; BR15)
- **FR-030**: Only an Admin MUST be able to use the account and role functions. (BR1)
- **FR-031**: After 5 refused local sign-ins for the same e-mail within 15 minutes, local sign-in for that e-mail MUST be refused for 15 minutes, also with the correct password and also for an e-mail without an account; a successful sign-in clears the count. Both figures MUST be settings. (BR22; decided 19 Nov 2026)
- **FR-032**: At least one active Admin MUST always remain: suspending an active Admin or revoking the Admin role MUST be refused when no other active Admin would be left, also when two such changes arrive at the same moment. (BR1; decided 19 Nov 2026)
- **FR-033**: A password reset by an Admin MUST end the sessions of the account; a change of the own password MUST end the other sessions of the account and keep the one that made the change. (BR22; decided 19 Nov 2026)

### Key Entities

- **User (account)**: one person: e-mail (unique, stored in lower case), full name, state (active, suspended), an optional local password with a "temporary" mark.
- **Role**: Student, Lecturer, Admin.
- **Role assignment**: that a user holds a role, with who granted it and when, and who revoked it and when. A revoked assignment stays as history; granting again adds a new one.
- **Student profile**: the student code of a user who is or was a student (unique).
- **Lecturer profile**: the staff code (unique) and the department of a user who is or was a lecturer.
- **Department**: the subject group a lecturer and a course belong to. Read-only in this feature.
- **Session**: the signed-in state of one browser of one user; ended by sign-out, by suspension, or after 24 hours without use.
- **Class membership (read only here)**: enrollments and teaching assignments, which features 003 writes and the access checks read.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An Admin signs in with a local password and sees the home page in under 30 seconds; a first-time user with a temporary password completes the forced change in under 2 minutes without help.
- **SC-002**: 100% of the requests of this feature, sent without a session, are refused; an automated test covers each one.
- **SC-003**: For each of the three roles, every page and request reserved to another role is refused in an automated test (role matrix: 3 roles × the endpoints of this feature).
- **SC-004**: A suspension, a reactivation, a role grant and a role revocation each take effect on the affected user's very next request.
- **SC-005**: The five causes of a refused sign-in produce one identical message; an automated test compares them.
- **SC-006**: An inspection of the stored account data finds no password in readable form, and an inspection of the audit entries finds no password in any form.
- **SC-007**: An Admin creates an account (one role, valid data) in under 1 minute.
- **SC-008**: Each class check has at least one granted and one refused automated case per role (student, lecturer, Admin).

## Assumptions

- **Department for lecturers.** The database requires a department for every lecturer; the SRS (UC-21, UC-22) does not mention it. The form for the Lecturer role therefore has a required department field filled from the departments that exist (the seed has one). Managing departments is not part of Sprint 1.
- **Temporary password.** The Admin types the temporary password (at least 10 characters, shown as dots; decided 13 Nov 2026, FR-022). "The Admin cannot see any password" is read as: an existing password can never be displayed.
- **Test accounts.** A setting of the installation says whether non-Admin accounts may be given a local password (decided 13 Nov 2026, FR-023). The seed accounts all have one.
- **Which method an account may use.** Microsoft sign-in works for every active account whose e-mail is confirmed by Microsoft; local sign-in works for every active account that has a local password. An Admin whose e-mail is a university address may therefore use either.
- **E-mail returned by Microsoft.** The university sign-in name returned by Microsoft is the e-mail address stored in the LMS account.
- **Session length.** A session that is not used for 24 hours ends; each request renews the 24 hours. The value is a setting. (Decided by the Product Owner, `Questions_Human.md` A4. The note of 13 Nov 2026 said 12 hours by a misreading of the chosen option; corrected on 14 Nov 2026.)
- **No lock after failed sign-ins**, as the SRS states.
- **Own account.** FR-028 is added so that an installation cannot lose its only Admin by a slip; the SRS is silent. Confirmed on 13 Nov 2026.
- **Default role view** for a user with several roles: Admin, then Lecturer, then Student; the choice is remembered in the browser.
- **Same temporary-password rule.** A temporary password typed by an Admin must also have at least 10 characters.
- **Admin and class content.** The test plan (5.3) notes that the SRS does not say whether an Admin opens class materials. The material check of this feature refuses a user who is only Admin; feature 004 carries the question to the Product Owner.
- **Lecturers and hidden material.** A lecturer who currently teaches a class may view its publications in any state (test plan 5.3, rule R6, to be confirmed at backlog refinement).
- **Not in this feature**: the audit log screen and backup (feature 012), e-mail sending, password reset by the user, changing an account's e-mail, name or codes, and managing departments.
- **Dependencies**: feature 001 (skeleton, seed data, envelope, error mapping). Features 003 and 004 use the guards and class checks of this feature; feature 003 uses its account service to create student accounts during roster import.

## Decisions of 13 Nov 2026

Answered by the Product Owner and the Scrum Master (`Questions_Human.md`, B1 to B4 and A4):

- The Admin types the temporary password (FR-022).
- Test accounts are switched on per installation (FR-023).
- An Admin cannot suspend the own account or revoke the own Admin role (FR-028 confirmed).
- A lecturer must belong to a department; the account form asks for it.
- A session ends after 24 hours without use. (Until 14 Nov 2026 this line said 12 hours; the chosen option of A4 is 24 hours.)

## Decisions of 14 Nov 2026

Answered by the Product Owner and the Tech Lead (`Questions_Human.md`, A4 and section E):

- A4: a session ends after 24 hours without use (changed from the draft, which assumed 12 hours; the note of 13 Nov 2026 above is corrected).
- E3: a business rule that refuses a request answers status 409 with the rule id as error code; confirmed, nothing in this feature answers otherwise.
- E8: the web client gets unit tests (changed from the draft, which tested the client through browser journeys only). In this feature they cover the sign-in form, the change-password form, the role views and the account dialogs.
- E10: the account service (`UsersService`) belongs to the sign-in module `auth`, as this feature assumed; the class diagram is corrected.

## Decisions of 19 Nov 2026

By the Tech Lead after the security review of the implementation (plan.md, "Decisions of 19 Nov 2026"); they extend BR22 and BR1 in `docs/requirements/business-rules.md`:

- Failed local sign-ins are limited: 5 failures within 15 minutes lock local sign-in of that e-mail for 15 minutes (AC-002-US1-12, FR-031).
- The last active Admin cannot be suspended or lose the Admin role (AC-002-US3-12, FR-032).
- A password reset ends the sessions of the account; a password change ends its other sessions (AC-002-US1-13, AC-002-US3-13, FR-033).
