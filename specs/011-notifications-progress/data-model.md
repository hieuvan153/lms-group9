# Data Model: Notifications and progress

No table, column, constraint, trigger or view is added or changed. Names are those of `database/01_schema.sql`, `02_business_rules.sql` and `03_views.sql`. Revised on 1 Dec 2026 against the scripts and the code on `main` after Sprint 2, and on 5 Dec 2026 after the answers to `Questions_Human.md` section G (G14, G15, G25, G28).

## 1. Enum used

| Enum | Values | Used by this feature |
|---|---|---|
| `notification_event_type` | `material_update`, `assessment_change`, `deadline_reminder`, `submission_confirmed`, `result_published`, `result_corrected`, `review_decision`, `exception_decision` | creates `material_update` and `deadline_reminder` (decided 14 Nov 2026, D17); displays all. Written on `main` today: `assessment_change` (feature 006, feature 007 for BR23) and `submission_confirmed` (feature 007). The other six have no writer yet: two are written by this feature, `result_published` by feature 009, `result_corrected`, `review_decision` and `exception_decision` by feature 010. No event of BR20 lacks a value: an announcement is not an event (it has its own table), and the BR23 record uses `assessment_change` |
| `enrollment_status` | `active`, `suspended`, `withdrawn`, `completed` | recipients and progress: `active` only |
| `attempt_status` | `in_progress`, `submitted`, `auto_submitted`, `cancelled` | progress states |
| `assessment_status` | `draft`, `pending_approval`, `approved`, `published`, `cancelled` | progress and participation: `published` only |
| `class_status` | `draft`, `active`, `closed` | announcements: no posting when `closed`; reminders: none for a `closed` class |

## 2. Tables written

### `announcements`

| Column | Type | Written as |
|---|---|---|
| `id` | uuid | database |
| `class_id` | uuid → `classes`, NOT NULL | the class of the request |
| `author_id` | uuid → `users`, NOT NULL | the acting lecturer |
| `title` | varchar(200), NOT NULL | 1–200 characters after trimming |
| `body` | text, NOT NULL | 1–5,000 characters after trimming |
| `published_at` | timestamptz, NULL | `DbClock.now()` at posting (never NULL for rows of this feature) |
| `created_at`, `updated_at` | timestamptz, default `now()` | database defaults |

Trigger `announcements_immutable`: `class_id`, `author_id` cannot change. Index `ix_announcements_class (class_id, published_at DESC)`. This feature never updates or deletes a row. No trigger refuses an announcement in a closed class; the application refuses it (plan.md D6 and Complexity Tracking).

### `notification_events` (through `NotificationsService.notify`)

| Column | Type | Written as |
|---|---|---|
| `id` | uuid | database |
| `event_type` | `notification_event_type`, NOT NULL | section 3 |
| `entity_type` | varchar(50), NOT NULL | section 3 |
| `entity_id` | uuid, NOT NULL | section 3 |
| `payload` | jsonb, NOT NULL, default `{}` | section 3; always `title` and `classId`; never a mark, an answer or a key |
| `actor_id` | uuid → `users`, NULL | the acting user; NULL for the auto-submit job and the reminder job |
| `created_at` | timestamptz, default `now()` | database |

### `notifications`

| Column | Type | Written as |
|---|---|---|
| `id` | uuid | database |
| `recipient_id` | uuid → `users`, NOT NULL | one row per recipient |
| `announcement_id` | uuid → `announcements`, NULL | set for an announcement |
| `event_id` | uuid → `notification_events`, NULL | set for an event |
| `created_at` | timestamptz, default `now()` | database |
| `delivered_at` | timestamptz, NULL | not used (channel outside the application) |
| `read_at` | timestamptz, NULL | `now()` in the update statement of "mark as read" (plan.md D5), so that it is never before `created_at`; the only column this feature updates |

Constraints and triggers:

| Name | Guards |
|---|---|
| `ck_notifications_source` | exactly one of `announcement_id`, `event_id` |
| `uq_notifications_announcement (recipient_id, announcement_id)`, `uq_notifications_event (recipient_id, event_id)` | one notification per recipient and source |
| `ck_notifications_read` | `read_at >= created_at` |
| `notifications_immutable` | `recipient_id`, `announcement_id`, `event_id`, `created_at` cannot change |

Indexes used: `ix_notifications_recipient (recipient_id, created_at DESC)` for the list; `ix_notifications_unread (recipient_id) WHERE read_at IS NULL` for the count; `ix_notification_events_entity (entity_type, entity_id)` for "does this assessment have its reminder event" (section 5).

## 3. Kinds of notification

Who creates which event, with which values, and what the client shows (`notification-text.ts`). `<title>` is `payload.title`.

| Source | Created by | `entity_type` / `entity_id` | `payload` (besides `title`, `classId`) | Recipients | Sentence | Target |
|---|---|---|---|---|---|---|
| announcement | 011 `AnnouncementsService.post` | – (`announcement_id`) | – | active students of the class | "Announcement: <title>" | `/classes/<classId>/announcements` |
| `material_update` | 011, inside `MaterialsService.publish` (its `publishInTransaction`) and `switchVersion` (feature 004); `actor_id` = the lecturer | `material_publication` / publication id | `change`: `published` or `version_switched`; `title` = material title | active students of the class | "New material: <title>" or "Material updated: <title>" | `/classes/<classId>/materials` |
| `assessment_change` | 006 `AssessmentsService.publish`, and `cancel` when the assessment was published; `actor_id` = the lecturer | `assessment` / assessment id | `change`: `published` or `cancelled`; for a publication also `openAt`, `closeAt` (ISO instant or null) and `replacesAssessmentId` (id or null) | active students of the class | "New assessment: <title>"; with `replacesAssessmentId` set, "Assessment replaced: <title>. The earlier version is cancelled." (one notification, none for the original: Decided 5 Dec 2026, G25); "Assessment cancelled: <title>" | `/my-assessments` (Decided 5 Dec 2026, G15) |
| `submission_confirmed` | 007 (`AttemptsService.afterFinalize`, on submission and on automatic submission); `actor_id` = the student, NULL for the job | `attempt` / attempt id | `assessmentId`, `submittedAt` (ISO instant), `automatic` (boolean) | the student of the attempt | "Submission received: <title>" (with "submitted automatically at the deadline" when `automatic`) | `/my-progress` |
| `assessment_change` with `change` = `enrollment_changed_during_attempt` | 007 (`AttemptsService.recordInactiveEnrollment`, BR23); `actor_id` NULL | `attempt` / attempt id | `change`, `assessmentId`, `studentId`, `attemptNo`, `enrollmentStatus` | the current responsible lecturer of the class; nobody when the class has none | "A student's enrollment changed during an attempt: <title>" | `/classes/<classId>` |
| `result_published` | 009 (not built yet) | `assessment` / assessment id | – | students whose result was published by that action; a release of responses or answers notifies nobody | "Results published: <title>" | `/my-results` |
| `result_corrected` | 010 (not built yet) | `attempt` / attempt id | `assessmentId`, `attemptId`, `cause`: `regrade` (feature 010 writes this event for a regrading only; an accepted review request notifies with `review_decision`) | the student of the attempt | "Your result was corrected: <title>" | `/my-results/<attemptId>` |
| `review_decision` | 010 (not built yet) | `review_request` / request id | `attemptId`, `decision`: `accepted` or `rejected` | the student who asked | "Your review request was accepted: <title>" or "… was rejected: <title>" | `/my-results/<attemptId>` |
| `exception_decision` | 010 (not built yet) | `assessment_exception` / exception id | `assessmentId`, `exceptionType`, and `extraMinutes` or `effectiveFrom`, `effectiveUntil` | the student of the enrollment | "A time extension was recorded for you: <title>", "An extra attempt was granted to you: <title>", "Your attempt was cancelled: <title>" | `/my-assessments` (5 Dec 2026, by analogy with G15) |
| `deadline_reminder` | 011 `NotificationsService.createDeadlineReminders`, called by `DeadlineReminderJob` every 5 minutes (plan.md D10); `actor_id` NULL | `assessment` / assessment id | `openAt`, `closeAt` | students with an active enrollment in the class of the assessment and no attempt of it with status `submitted` or `auto_submitted`, when the event is created | "Deadline reminder: <title> closes at <closeAt>" (time in the browser's time zone) | `/my-assessments` (Decided 5 Dec 2026, G15) |

At most one `deadline_reminder` event exists per assessment (section 5).

The rows of features 006 and 007 are quoted from their code as it is on `main` (`backend/src/assessments/assessments.service.ts`, `backend/src/attempts/attempts.service.ts`); a notification stored today has exactly these values. The rows of features 009 and 010 are quoted from their plans; when one of those plans changes a payload, its row here and its case in `notification-text.test.ts` change with it. Events that create no notification, on purpose: a step of the exam approval (feature 006), a new review request for the lecturer (decision D9 of 14 Nov 2026), a release of responses or answers (D5), an attempt cancelled with its assessment (decision F8 of 22 Nov 2026).

For a student the target `/classes/<classId>` shows the materials and the announcements of the class, not its assessments. The three kinds about an assessment (published, also as a replacement; cancelled; deadline reminder) therefore open the student's page "Assessments", `/my-assessments` of feature 007, where the attempt is started (Decided 5 Dec 2026, G15). `exception_decision` opens the same page (5 Dec 2026, by analogy with G15): the student starts an extra attempt or uses a time extension there (make-up window, `makeupUntil` of feature 010, G33), and sees there that a cancelled attempt still counts as used. The other kinds keep the targets of the table.

## 4. Tables and views read

| Table or view | For |
|---|---|
| `enrollments` (`class_id`, `student_id`, `status`) | recipients, also of reminders; the student's classes; the population of participation |
| `classes`, `courses` | class code, course title, class status (closed: no posting, no reminder) |
| `teaching_assignments` | through `ClassPolicy.classRoleOf` |
| `users`, `student_profiles` | author name; student code and name in the "not submitted" list |
| `assessments` (`class_id`, `title`, `kind`, `purpose`, `status`, `open_at`, `close_at`, `max_attempts`) | progress, participation and reminders: rows with `status = 'published'`; `close_at` decides when a reminder is due |
| `attempts` (`enrollment_id`, `assessment_id`, `attempt_no`, `status`) | states and counts; who has submitted and gets no reminder |
| `material_publications`, `materials` | title and release state for the material event |
| `v_enrollment_progress` (`enrollment_id`, `class_id`, `student_id`, `published_assessments`, `submitted_assessments`) | header numbers of a class on "My progress" |
| `v_published_assessment_scores` (`enrollment_id`, `assessment_id`, `attempt_id`, `selected_marks`, `policy`) | the student's published score per assessment (published versions only, BR10) |
| `v_assessment_totals` (`assessment_id`, `item_count`, `max_total`) | maximum of the score |

The views are read with `prisma.$queryRaw`, filtered by `enrollment_id = ANY($1)` or `assessment_id = ANY($1)`.

`v_published_assessment_scores` returns one row per enrollment and assessment: the published result that counts under the score policy (the highest when the policy is `highest`), taken only from attempts with status `submitted` or `auto_submitted`. A practice assessment with several attempts (decision C7 of 14 Nov 2026) therefore shows its highest published score, and a cancelled attempt never supplies the score.

## 5. Derived states (not stored)

Progress state of one assessment for one enrollment, with `now` from the database:

| State | Condition (first that holds) | Label on "My progress" |
|---|---|---|
| `submitted` | an attempt with `status` `submitted` or `auto_submitted` exists | Submitted |
| `in_progress` | an attempt with `status` `in_progress` exists | In progress |
| `missing` | `now >= close_at` | Missing |
| `upcoming` | otherwise (`open` is true when `now >= open_at`) | Open when `open` is true; Upcoming when it is false |

"Upcoming" means "not open yet", as on the page "Assessments" of feature 007 (Decided 5 Dec 2026, G14). `open` is computed with `now` from the database like the state, so the client chooses between the two labels without reading the browser's clock.

Participation of one assessment, over the enrollments of its class with `status = 'active'`: `submitted` (as above), `inProgress` (no submitted attempt, one in progress), `notSubmitted` (neither); `activeStudents` is their sum.

A cancelled assessment is outside both derivations, with all its attempts: only assessments with `status = 'published'` are read (decision C9 of 14 Nov 2026: its attempts in progress become `cancelled`; none of them is shown as `missing`).

Due for a deadline reminder (decided 14 Nov 2026, D17), with `now` from the database; plan.md D10 has the statement:

| Who | Condition (all must hold) |
|---|---|
| the assessment | `assessments.status = 'published'`; its class has `classes.status <> 'closed'`; `now < close_at <= now + 24 hours`; no `notification_events` row with `event_type = 'deadline_reminder'`, `entity_type = 'assessment'` and `entity_id` = its id |
| each recipient | an `enrollments` row of the class with `status = 'active'`; no `attempts` row of this enrollment and assessment with `status` `submitted` or `auto_submitted` |

When the conditions give at least one recipient, one event and one notification per recipient are written, and the fourth condition of the assessment is false from then on: the reminder is created once. Nothing is stored about reminders outside `notification_events` and `notifications`.

Read state of a notification: `read_at IS NULL` (unread) → set once (read). It is never cleared.

## 6. Seed rows added (after the rows of features 005, 006 and 009, in the same transaction)

The seed on `main` has two assessments, AS1 "Week 3 quiz" (published) and AS2 "Midterm exam" (draft), and no announcement and no notification. In `database/seed/seed-data.json` an assessment gives its times as `openInDays` and `closeInDays`; AS4 uses −10 and −7. The rows go into the seed class `SE101-A` (Decided 5 Dec 2026, G28): T002 is merged after AS3 "Week 2 test" of feature 009 (009 T003, merged first and on its own) and runs the API tests and the journeys of Sprints 1 and 2 again.

| Table | Rows |
|---|---|
| `assessments` (inserted as draft, then published) | AS4 "Week 1 quiz": class `SE101-A`, `kind` `practice`, `purpose` `weekly_quiz`, `open_at` = seed time − 10 days, `close_at` = seed time − 7 days, `duration_minutes` 15, `max_attempts` 1, `score_policy` `highest`, `created_by` L2; one item: Q2 version 1, position 1, 1.00 mark; then `status` `published`, `published_by` L1. Nobody has an attempt: S1 and S2 are "Missing" |
| `announcements` | AN1: class `SE101-A`, `author_id` L1, `title` "Welcome to SE101-A", `body` "Materials are published every Monday. Quizzes close on Sunday evening.", `published_at` = seed time |
| `notifications` | AN1 × S1 and AN1 × S2 (`announcement_id` = AN1, `read_at` NULL) |

Rules the seed must satisfy: AS4 is inserted as a draft with its item and published by a later statement (`assessments_initial_status`, `assessment_items_locked`); the publication trigger does not look at the times, so a window in the past is accepted; each notification has exactly one source (`ck_notifications_source`).

AS1 "Week 3 quiz" of feature 006 (open for 30 days, no attempt) gives the "Open" line (G14); the submitted attempts that feature 009 seeds give the "Submitted" line. No seeded assessment is "Upcoming" (not open yet); the API and unit tests build one, and quickstart.md part D publishes one.

No seed row is added for reminders, on purpose: no seeded published assessment closes within 24 hours of the seed time (AS1 closes 30 days later; AS3 of feature 009 and AS4 have closed), so the reminder job writes nothing on a freshly seeded system and the unread counts of the seed stay as the quickstarts and journeys expect. A later feature that seeds a published assessment closing within 24 hours would change those counts.
