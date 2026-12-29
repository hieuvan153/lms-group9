# Demo Script

Plan task 4.4. For the rehearsal on 30 Dec 2026 and the final presentation on 31 Dec 2026.

**Time.** The length of the slot is not known. Earlier presentations of the team had 15 minutes with the demo. This script **assumes 15 minutes**: about 9 minutes of slides and 6 minutes of demo. Section 7 says what to cut if the slot is 10 minutes. Ask the lecturer for the real length.

**The story (6 minutes).** A quiz goes from the question bank to the audit log. Lecturer One publishes it. Student One takes it. The system grades it. Lecturer One publishes the result. The student asks for a review and the lecturer accepts it. The Admin shows the audit log and makes a backup.

Screen names and button names are written as they appear on the screen, between quotation marks.

## 1. Set-up for the day

### 1.1 The evening before

1. Use one laptop for the whole demo. Check out the commit that is presented.
2. Start the system as in the [installation guide](installation-guide.md), sections 2.2 to 2.4. Keep the `.env` file. The demo needs no internet once the images are built.
3. In `.env` keep `OIDC_STUB=false`. The demo accounts sign in with "Admin sign-in" and do not need the stub. With the stub on, a person who can reach the site signs in as any account, also the Admin, by typing its e-mail.
4. Stop the system only with `docker compose stop`, and start it with `docker compose up -d`. `docker compose down` removes the proxy container, and the browser then sees a new certificate.
5. Copy the backup video `demo-backup.mp4` to the laptop and to a USB stick. It is kept outside the repository. Play it once on the laptop.

### 1.2 One hour before (every run needs a fresh seed)

The story works once on one seed: the student has one attempt, and the quiz must not exist yet. Do this again after every rehearsal run.

1. Load a fresh seed:

   ```bash
   docker compose run --rm db-setup node dist/scripts/db-setup.js --reset --yes
   docker compose run --rm api npm run db:seed
   ```

   Expected last line: `seed loaded: 8 accounts, 2 classes, 3 materials`.

2. Open three separate browser sessions. Each person needs an own session. All private windows of one browser share one session, so never put two people in private windows.

   | Window | Session | Account | Leave it on |
   |---|---|---|---|
   | 1 Lecturer | Chrome, normal window | `l1@lms.test` | "My classes" |
   | 2 Student | Chrome, Incognito window | `s1@lms.test` | "My classes" |
   | 3 Admin | Firefox, or a second Chrome profile | `admin@lms.test` | "Accounts" |

3. Sign in with the form "Admin sign-in". The password of all three accounts is the value of `SEED_PASSWORD` in `.env`. Sign in before the projector shows the laptop. Never write the password on a slide or in the notes.
4. Accept the certificate warning once in each browser ("Advanced", then continue to `localhost`).
5. **Make the draft quiz** in window 1. Do not publish it.
   1. "My classes" → "Open" on `SE101-A` → tab "Assessments" → "New assessment".
   2. "Title" `Week 4 quiz`, kind "Assessed", "Purpose" "Weekly quiz", "Opens" now, "Closes" one week later, "Duration (minutes)" `10`. "Create draft".
   3. "Add questions". Add the three questions: "Which process model …" with 2 marks, "In Scrum, the Product Owner …" with 1 mark, "The Scrum event held every working day …" with 2 marks. "Done".
   4. Go back to "My classes".
6. Set the zoom of all three windows to 125 % (Ctrl and +). Turn off desktop notifications. Plug in the laptop. Put the windows in the order 1, 2, 3 on the taskbar.
7. Open the backup video in a second player, paused at the start, with the sound off.

### 1.3 Spare laptop

Prepare a second laptop in the same way (sections 1.1 and 1.2) with its own `.env`, seed, draft quiz and three windows, and keep it closed beside the first one. The restore of a backup on a second machine has **not** been run yet (NFR10b). Do not rely on a restore during the talk.

## 2. Who presents (proposal for the team)

The split follows the feature owners. One person drives the laptop, or each speaker drives the own steps. The team decides this at the rehearsal.

| Part | Business process | Proposed speaker | Demo steps | Seconds |
|---|---|---|---|---|
| Question bank and publishing | BP3 Assessment preparation | Nguyễn Hồng Quân | 1, 2 | 55 |
| Notification, attempt, autosave, submission | BP6, BP4 | Nguyễn Trà My | 3, 4, 5 | 75 |
| Grading and publication of results | BP5 Grading and results | Nguyễn Lê Minh Hoàng | 6 | 55 |
| Review request and decision | BP5 Grading and results | Phạm Trung Kiên | 7, 8, 9 | 120 |
| Audit log and backup | BP7 Audit and operations | Nguyễn Lê Hiểu Văn | 10, 11 | 55 |

Slides: the speaker of each slide is in the speaker notes of the deck (also a proposal). Hoàng Bảo Long opens and closes, Dovydas Gelmanas presents testing.

## 3. The demo, step by step

"If it fails" means: try the fix once, for at most 15 seconds, then switch to the backup video (section 4). The column "Video" is the time in `demo-backup.mp4` where the step starts.

### Step 1. Approved questions (20 s, video 0:06)

| | |
|---|---|
| Signed in | Lecturer One (window 1) |
| Do | Menu "Question banks" → "Open" on "SE101 question bank". |
| Say | "Questions live in a bank of the course. Another lecturer has to approve a version before it can go into a test." |
| Expected | The list of questions with their states: approved ones and drafts. |
| If it fails | Skip this step and start at step 2. |

### Step 2. Publish the quiz (35 s, video 0:21)

| | |
|---|---|
| Signed in | Lecturer One |
| Do | "My classes" → "Open" on `SE101-A` → tab "Assessments" → "Open" on "Week 4 quiz". Show the questions and the list "Before publishing". Press "Publish", then "Publish" in the window "Publish assessment". |
| Say | "The quiz was saved as a draft with three approved questions. After publishing, the questions, marks and settings can no longer change." |
| Expected | A note "This assessment is published." |
| If it fails | "Publish" is grey: the list "Before publishing" shows what is missing. No draft: create it as in section 1.2, step 5 (about 40 s), or switch to the video. |

### Step 3. The student is notified and starts (25 s, video 0:54)

| | |
|---|---|
| Signed in | Student One (window 2) |
| Do | Press the bell in the header → "New assessment: Week 4 quiz". On "Assessments" press "Start" on "Week 4 quiz", then "Start attempt". |
| Say | "The student gets a notification. The time starts now and the server keeps the deadline." |
| Expected | The exam page with the time left, three questions and the "Question map". |
| If it fails | No new number on the bell: press F5. Not in the list: menu "Assessments". |

### Step 4. Answer, autosave, reload (35 s, video 1:17)

| | |
|---|---|
| Signed in | Student One |
| Do | Choose "Incremental development" and "True". In the text field type `stand-up meeting`, then click outside the field. Wait for "Saved". Press F5. |
| Say | "Every answer is saved on the server at once. I reload the page: the answers are still there and the time kept running." |
| Expected | "Saving…", then "Saved". After F5 the same answers and less time. The order of the questions can differ from the draft: each attempt has its own order. |
| If it fails | "Not saved": wait, the page retries by itself. After 15 s switch to the video. |

The answer `stand-up meeting` is not in the answer key on purpose. It gives the reason for the review in step 7. Type it exactly.

### Step 5. Submit (15 s, video 1:39)

| | |
|---|---|
| Signed in | Student One |
| Do | "Submit" → "Submit attempt" → "Back to assessments". |
| Say | "After this the answers are locked. When the time runs out, the system submits for the student." |
| Expected | The page "Submitted" with "3 of 3 answered". |
| If it fails | Press "Submit" again. |

### Step 6. Automatic grading and publication (55 s, video 1:54)

| | |
|---|---|
| Signed in | Lecturer One |
| Do | "My classes" → "Open" on `SE101-A` → tab "Results" → "Open" on "Week 4 quiz" → "Open" on the attempt of Student One. Show the marks. Go back (browser arrow). "Publish results" → "Publish". "Release responses" → "Release". |
| Say | "The system graded the attempt. The third answer got 0 of 2 because it is not in the key. Students see nothing until the responsible lecturer publishes. Releasing the responses also shows students their own answers." |
| Expected | 3 of 5 marks. After "Publish results" the line is published. |
| If it fails | No marks yet: the grading job runs every 10 seconds, so wait and press F5. |

### Step 7. The student sees the result and asks for a review (55 s, video 2:52)

| | |
|---|---|
| Signed in | Student One |
| Do | Bell → "Results published: Week 4 quiz" → "Open" on "Week 4 quiz". Scroll to the question "… the daily ____." and read its number **on this page** (it can differ from the number during the attempt). "Request a review". "Target": that "Question N". "Reason": `My answer "stand-up meeting" names the same daily event as "stand-up".` "Send request". |
| Say | "Three of five. The student sees the own answers, not the key, and has seven days to ask for a review." |
| Expected | "Week 4 quiz — 3 / 5", then the request with the state "Open". |
| If it fails | No "Request a review": check that step 6 published the results. |

### Step 8. The lecturer decides (45 s, video 3:37)

| | |
|---|---|
| Signed in | Lecturer One |
| Do | "My classes" → "Open" on `SE101-A` → tab "Review requests" → "Decide". Change the mark of the question with the answer "stand-up meeting" from 0 to 2. Choose "Accept". "Decision note (required)": `Accepted. "stand-up meeting" is a correct name of the Daily Scrum.` "Save decision". Then "Status": "Accepted". |
| Say | "The responsible lecturer decides. The decision is final and creates a new version of the result. The old version stays." |
| Expected | The window closes and the list of open requests is empty. Under "Accepted" the request is listed. On this tab the path in the top bar says "Roster": a known display fault. |
| If it fails | "Accept" is grey: the mark was not changed. |

### Step 9. The corrected result (20 s, video 4:29)

| | |
|---|---|
| Signed in | Student One |
| Do | Bell → "Your review request was accepted: Week 4 quiz". |
| Say | "Five of five, marked Corrected, with both published versions in the history." |
| Expected | "Week 4 quiz — 5 / 5" and "Corrected (version 2)". |
| If it fails | Press F5, or open "My results" → "Open" on "Week 4 quiz". |

### Step 10. Audit log (30 s, video 4:51)

| | |
|---|---|
| Signed in | Admin One (window 3) |
| Do | Menu "Audit log". "Kind of change": "Results". "Details" on the entry of the review decision, then close the window. |
| Say | "Every important change is recorded with who and when. No one can edit or delete an entry, not even the Admin." |
| Expected | Three entries: the publication of the result, the corrected result and the review decision. The release of the responses is under the kind "Assessments". |
| If it fails | Press F5. |

### Step 11. Backup (25 s, video 5:20)

| | |
|---|---|
| Signed in | Admin One |
| Do | Menu "Backups" → "Start backup". |
| Say | "One button saves the database and the material files. A restore is one script on the server, with the command shown here." |
| Expected | "Backup running…", then a new line with name, time, "Admin One" and two sizes. |
| If it fails | "The backup failed. Earlier backups are unchanged.": say that the folder `backups/` must be writable, and go on to the slides. |

The seconds of the steps add up to 360.

## 4. Switching to the backup video

- **When:** a step fails and the fix does not work in 15 seconds, the page shows an error, or the projector or the laptop has a problem.
- **Who:** the speaker says "We show the rest from a recording of the same steps." The person at the laptop switches. No debugging on stage.
- **Where:** jump to the time of the current step (column "Video" above). The speaker keeps talking with the same sentences.
- The video has no sound and short captions. It was recorded on 23 Dec 2026 on a fresh seed; the whole video is 5 minutes 39 seconds long.
- Do not go back to the live system after the switch. The data no longer matches the video.

## 5. Questions the instructor may ask

| # | Question | Short answer | Who answers | Where in the repository |
|---|---|---|---|---|
| 1 | How are passwords stored? | As Argon2id hashes. A password or a hash is never logged or returned. Students and lecturers are meant to use Microsoft sign-in. | Phạm Trung Kiên | `backend/src/auth/password.ts` |
| 2 | What stops someone who guesses passwords? | After 5 wrong tries for one e-mail, local sign-in for it is locked for 15 minutes. The counter is in memory, so a restart clears it. | Phạm Trung Kiên | `backend/src/auth/login-throttle.ts` |
| 3 | Can a student open another student's result by changing the address? | No. The server checks role, class and ownership on every request. Hiding a button is not the protection. | Nguyễn Lê Hiểu Văn | `backend/src/auth/roles.guard.ts`, `backend/src/policy/` |
| 4 | Can the browser see the correct answers during the test? | No. The queries for an attempt name their columns and never read the answer key. | Nguyễn Trà My | `backend/src/attempts/attempt-views.ts` |
| 5 | What if the network drops during a test? | The page shows "Not saved", keeps the answer and retries by itself. It was tested with the browser offline. | Nguyễn Trà My | `frontend/src/features/attempts/autosave.ts` |
| 6 | What if the student closes the browser? | The time goes on. A job in the API checks every 30 seconds and submits the saved answers of overdue attempts. | Nguyễn Lê Hiểu Văn | `backend/src/attempts/auto-submit.job.ts` |
| 7 | Can a student get more time by changing the clock of the laptop? | No. Start, deadline and save times are set by the database from its own clock. | Nguyễn Lê Hiểu Văn | `backend/src/attempts/attempt-statements.ts`, `database/02_business_rules.sql` |
| 8 | Which questions can be graded automatically? | Single choice, multiple answers, true/false and fill in the blank. Essays and file uploads are out of scope. | Nguyễn Lê Minh Hoàng | `backend/src/results/grading.rules.ts` |
| 9 | Can a published mark be changed? | Only by a review or a regrading. Each makes a new version. Database triggers refuse to change or delete old marks. | Phạm Trung Kiên | `database/02_business_rules.sql`, `backend/src/results/result-correction.service.ts` |
| 10 | Can the Admin delete an entry of the audit log? | Not through the system: the database role of the API has no right to update or delete it, and triggers refuse it. The owner of the database on the server can still reset the whole database. | Nguyễn Lê Hiểu Văn | `database/setup/app_role.sql`, `database/02_business_rules.sql` |
| 11 | Does it work for a whole class at the same time? | A load test with 30 students for 5 minutes had 0 failed requests of 1,341; 95 % of saves took under 25 ms on the test laptop. We did not test more than 30. | Dovydas Gelmanas | `e2e/load/exam-autosave.js`, `docs/testing/test-report-sprint-2.md` |
| 12 | How did you test? | Unit, API and browser tests, and an acceptance checklist: 245 of 247 lines pass, 2 are still open. Each business rule has a test named by its acceptance criterion. | Dovydas Gelmanas | `docs/testing/test-report-sprint-3.md`, `scripts/spec_trace.py` |
| 13 | Have you restored a backup on another machine? | Not yet on a second laptop. It passed on a fresh installation on the same laptop. | Phạm Trung Kiên | `scripts/restore.sh`, `docs/reports/installation-guide.md` section 7 |
| 14 | Why do you not show Microsoft sign-in? | The code is there, but no application was registered with the university, so it was not run against the real service. | Phạm Trung Kiên | `backend/src/auth/microsoft-oidc.client.ts` |
| 15 | Did the client accept the system? | There is no external client: the team plays the client. On 29 Dec the Product Owner ran all 40 user stories and accepted the system with conditions; the Tech Lead and the Tester signed too. Still open: the restore on a second laptop, the real Microsoft sign-in and the test with first-time users. | Hoàng Bảo Long | `docs/testing/acceptance-report.md` sections 4 and 5, `docs/reports/feasibility-report.md` section 1 |

Before the rehearsal each person reads the own answers and opens the files.

## 6. What this demo does not show

Materials, rosters and accounts (they are on the slides), exam approval by the lead lecturer, regrading of a whole question, exceptions (more time, extra attempt), export to Excel, announcements and progress. If the instructor asks for one of them, use the [user guide](user-guide.md).

## 7. If the slot is 10 minutes

Plan about 5.5 minutes of slides and 4.5 minutes of demo.

| Cut | Saves |
|---|---|
| Slides "Contents", "From requirements to tests" and "Data" | 70 s |
| The four slides with screenshots (the demo shows the product) | 100 s |
| Slide "Lessons learned" (keep it ready for questions) | 35 s |
| Demo step 1 (question bank) | 20 s |
| Demo step 4: no F5, only show "Saved" | 15 s |
| Demo step 6: do not open the single attempt | 20 s |
| Demo step 11 (backup): say it in one sentence in step 10 | 25 s |
| Demo step 7: paste the reason from a text file instead of typing | 15 s |

This leaves about 5 min 20 s of slides and 4 min 25 s of demo, 9 min 45 s in total.
