# Quickstart: check Notifications and progress by hand

Accounts are those of the seed: `admin@lms.test` (A1), `l1@lms.test` (L1, responsible lecturer of class `SE101-A`), `l2@lms.test` (L2, supporting), `l3@lms.test` (L3, no class), `s1@lms.test` (S1) and `s2@lms.test` (S2), both enrolled in `SE101-A`, `s3@lms.test` (S3, not enrolled). All use the password `SEED_PASSWORD` of `.env`. The site is `https://localhost`.

Seed rows used: the announcement AN1 "Welcome to SE101-A" with one unread notification each for S1 and S2; the assessments AS1 "Week 3 quiz" (open, feature 006) and AS4 "Week 1 quiz" (closed, nobody took it); material M2 "Week 2 slides" (not published, feature 001).

## Prerequisites

1. Features 001 to 008 are on `main` and running (`docker compose up -d --build`), with `OIDC_STUB=true` and `ALLOW_TEST_ACCOUNTS=true`. Part D step 4 needs the seeded results of feature 009; without them, skip that step. Part F needs `DEADLINE_REMINDER_INTERVAL_MS` at its default of 300000 (5 minutes): leave it out of `.env` or set it there; with 0 the reminder job is off. The variable reaches the API only because `docker-compose.yml` lists it for the service `api`.
2. Reset and reload the seed (quickstart of feature 001, part B step 7).
3. Use two browsers (or one normal and one private window) so that a lecturer and a student are signed in at the same time.

## A. Read and mark notifications (story 1)

| # | Step | Expected result |
|---|---|---|
| 1 | Browser 1: sign in as `s1@lms.test` | The notification symbol in the header, left of "View as", shows 1 |
| 2 | Select the symbol | "Notifications" lists one line in bold: "Announcement: Welcome to SE101-A", class `SE101-A`, the time |
| 3 | "Mark as read" on that line | The line is no longer bold; the symbol shows no number |
| 4 | Reload the page | Still read, no number |
| 5 | Browser 2: sign in as `s2@lms.test` | The symbol shows 1: S2's copy is unread |
| 6 | Browser 1 (S1): "Unread only" | "No notifications." |
| 7 | Browser 1: leave the page open and do nothing. Browser 2: sign out, sign in as `l1@lms.test`, open class `SE101-A` → "Announcements" → "Post announcement": title "Room change", text "Thursday in D9-301." | Posted |
| 8 | Browser 1: wait up to 60 seconds without touching the page | The symbol shows 1 without a reload (SC-001) |
| 9 | Browser 1: open "Notifications" and select the line "Announcement: Room change" | It is marked as read and the page "Announcements" of class `SE101-A` opens with "Room change" first |
| 10 | In the browser tools of S1, copy the id of a notification from `GET /api/notifications`. Sign in as `s2@lms.test` and send `POST /api/notifications/<that id>/read` (with the CSRF token of S2's session) | 403 `not_allowed`; S1's notification is unchanged |
| 11 | Sign in as `admin@lms.test` and open "Notifications" | "No notifications."; the symbol shows no number |

## B. Material updates and submission confirmation (story 2)

| # | Step | Expected result |
|---|---|---|
| 1 | As `l1@lms.test`: class `SE101-A` → "Materials" → publish "Week 2 slides" to week 2 without a release time | Published |
| 2 | As `s1@lms.test`: "Notifications" | A new line "New material: Week 2 slides"; selecting it opens the materials of the class |
| 3 | As L1: upload a new version of "Week 1 slides" and switch the publication to it | As S1: a new line "Material updated: Week 1 slides" |
| 4 | As `s1@lms.test`: menu "Assessments" → start AS1 "Week 3 quiz", answer one question, submit | A new line "Submission received: Week 3 quiz". The exam screen offers no second "Submit"; sending `POST /api/attempts/<id>/submit` again from the browser tools adds no second line |
| 5 | As `admin@lms.test`: class `SE101-A` → "Roster" → suspend Student Two with reason "Quickstart". As L1: upload a third version of "Week 1 slides" and switch the publication to it | As S1: one new line "Material updated: Week 1 slides". As S2 (sign-in is still possible): no new line for the third version |
| 6 | As L1: hide "Week 2 slides", then show it again | Nobody gets a notification |
| 7 | As A1: put Student Two back to Active with reason "Quickstart end" | – |
| 8 | `docker compose exec db psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select event_type, entity_type, payload from notification_events order by created_at desc limit 4"` | Rows `material_update` and `submission_confirmed` with `title` and `classId` in the payload and no mark |

## C. Class announcement (story 3)

| # | Step | Expected result |
|---|---|---|
| 1 | As `l2@lms.test` (supporting): class `SE101-A` → "Announcements" → "Post announcement": title "Quiz reminder", text of two lines | Posted; listed first with "Lecturer Two" and the time; the two lines are kept |
| 2 | As `s1@lms.test` and as `s2@lms.test` | Each has the notification "Announcement: Quiz reminder" and reads the text on the class page |
| 3 | As L2: post with an empty title; then with a title of 201 characters | Each refused in the dialog with the reason; nothing is added |
| 4 | As `s3@lms.test`: open `https://localhost/classes/<id of SE101-A>/announcements` | "Not allowed" |
| 5 | As `l3@lms.test`: the same address | "Not allowed" |
| 6 | As `s1@lms.test`: class `SE101-A` → "Announcements" | No "Post announcement" button. A direct `POST /api/classes/<id>/announcements` from the browser tools answers 403 `not_allowed` |
| 7 | As `admin@lms.test`: create a class `SE101-C`, assign L1 as responsible lecturer, activate it, then close it. As L1: open it → "Announcements" | No "Post announcement" button; a direct `POST` answers 409 `class_closed` "The class is closed. It is read-only." |

## D. My progress (story 4)

| # | Step | Expected result |
|---|---|---|
| 1 | Reload the seed. As `s1@lms.test`: menu "My progress" (under "Assessments") | One card "SE101-A Software Engineering" with "x of y submitted". The page has no "Start" button and no number of attempts: those are on "Assessments" |
| 2 | Look at the first line | "Week 3 quiz", state "Open" (it opened yesterday), with its opening and closing time: the nearest deadline is first (SC-005) |
| 3 | Look for "Week 1 quiz" | State "Missing" (it closed 7 days ago and S1 has no attempt) |
| 4 | With feature 009 installed: look for "Week 2 test" | State "Submitted"; no score while the result is unpublished. After L1 publishes the results (quickstart of feature 009), the line shows "7 / 10" |
| 5 | Start "Week 3 quiz" from "Assessments" in a second tab without submitting; reload "My progress" | "Week 3 quiz" shows "In progress" |
| 6 | As `l1@lms.test`: request `GET /api/me/progress` from the browser tools | 403 `not_allowed` (L1 has no Student role) |
| 7 | As `s3@lms.test`: "My progress" | "You are not enrolled in a class." |
| 8 | As `l1@lms.test`: class `SE101-A` → "Assessments": create the practice assessment "Next week quiz" with one question, opening in 2 days and closing in 9 days, and publish it. As `s1@lms.test`: reload "My progress" | "Next week quiz" shows "Upcoming" (not open yet); "Week 3 quiz" still shows "In progress" from step 5 (G14) |

## E. Participation (story 5)

| # | Step | Expected result |
|---|---|---|
| 1 | As `l1@lms.test`: class `SE101-A` → "Participation" | One line per published assessment with its closing time and the counts; "Week 1 quiz": 0 submitted, 0 in progress, 2 not submitted, of 2 students |
| 2 | "Not submitted" of "Week 1 quiz" | Student One `20260001` and Student Two `20260002`, both "Not started" |
| 3 | After part D step 5 (S1 has an attempt in progress on "Week 3 quiz"): reload | "Week 3 quiz": 0 submitted, 1 in progress, 1 not submitted; the list shows Student One "In progress" |
| 4 | As `l2@lms.test`: the same tab | Same numbers |
| 5 | As `l3@lms.test`, `s1@lms.test` and `admin@lms.test`: `GET /api/classes/<id of SE101-A>/participation` from the browser tools | 403 `not_allowed` for each |
| 6 | Look at the page and at the answers in the browser tools | No mark and no answer anywhere |

## F. Deadline reminder (story 6)

The reminder job runs when the API starts and then every 5 minutes. Where a step says "wait for the job", wait up to 5 minutes or run `docker compose restart api`, which makes it run at once. Do parts A to E first: an assessment that closes within 24 hours adds a notification and changes the counts of part A.

| # | Step | Expected result |
|---|---|---|
| 1 | Reload the seed. As `l1@lms.test`: class `SE101-A` → "Assessments": create the practice assessment "Far deadline" with one question, opening now and closing in 30 hours, and publish it. Wait for the job | As `s1@lms.test`: "New assessment: Far deadline" and no reminder (the assessment closes in more than 24 hours) |
| 2 | As L1: create the practice assessment "Reminder check" with one question, opening now and closing in 2 hours, and publish it | As S1 and as `s2@lms.test`: "New assessment: Reminder check" at once. As S2: selecting it opens the page "Assessments" with "Reminder check" and its "Start" button (G15) |
| 3 | Wait for the job | As S1 and as S2: one new line "Deadline reminder: Reminder check closes at <time>", unread and counted at the symbol; the time is the closing time of step 2 |
| 4 | As S1: select the line | It is marked as read and the page "Assessments" opens, where "Reminder check" can be started (G15) |
| 5 | Run `docker compose restart api` twice, one minute apart, and wait 5 more minutes | S1 and S2 still have exactly one reminder for "Reminder check" (SC-008) |
| 6 | As `l1@lms.test`, `l2@lms.test` and `admin@lms.test`: "Notifications" | No reminder for any of them |
| 7 | `docker compose exec db psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select entity_type, actor_id, payload from notification_events where event_type = 'deadline_reminder'"` | One row: `assessment`, `actor_id` empty, `payload` with `title`, `classId`, `openAt`, `closeAt` |
| 8 | As L1: create the practice assessment "Reminder check 2" with one question, opening now and closing in 2 hours, and leave it a draft. Run `docker compose restart api`: the next run of the job is then 5 minutes away. At once: L1 publishes it, S2 starts it and submits it. Then wait 5 minutes for the job (no restart) | As S1: a reminder for "Reminder check 2". As S2: none for it (S2 has submitted); S2's reminder of step 3 is still in the list |
| 9 | As L1: cancel "Far deadline". Wait for the job | As S1: "Assessment cancelled: Far deadline" and still no reminder for it (that a cancelled assessment gets none when its last 24 hours begin is checked by the API tests) |
