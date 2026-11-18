# Data Model: Notifications and progress

No table, column, constraint, trigger or view is added or changed. Names are those of `database/01_schema.sql`, `02_business_rules.sql` and `03_views.sql`.

## 1. Enum used

| Enum | Values | Used by this feature |
|---|---|---|
| `notification_event_type` | `material_update`, `assessment_change`, `deadline_reminder`, `submission_confirmed`, `result_published`, `result_corrected`, `review_decision`, `exception_decision` | creates `material_update` and `deadline_reminder` (decided 14 Nov 2026, D17); displays all |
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

Trigger `announcements_immutable`: `class_id`, `author_id` cannot change. Index `ix_announcements_class (class_id, published_at DESC)`. This feature never updates or deletes a row.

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
| `read_at` | timestamptz, NULL | `DbClock.now()` by "mark as read"; the only column this feature updates |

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
| `material_update` | 011, inside `MaterialsService.publish` and `switchVersion` (feature 004) | `material_publication` / publication id | `change`: `published` or `version_switched`; `title` = material title | active students of the class | "New material: <title>" or "Material updated: <title>" | `/classes/<classId>/materials` |
| `assessment_change` | 006 `AssessmentsService.publish`, `cancel` | `assessment` / assessment id | `change`: `published` or `cancelled`; `openAt`, `closeAt`, `replacesAssessmentId` for a publication | active students of the class | "New assessment: <title>" or "Assessment cancelled: <title>" | `/classes/<classId>` |
| `submission_confirmed` | 007 (`afterFinalize`, on submission and on automatic submission) | `attempt` / attempt id | `assessmentId`, `submittedAt`, `automatic` | the student of the attempt | "Submission received: <title>" (with "submitted automatically at the deadline" when `automatic`) | `/my-progress` |
| `assessment_change` with `change` = `enrollment_changed_during_attempt` | 007 (`afterFinalize`, BR23) | `attempt` / attempt id | `change`, `assessmentId`, `studentId`, `attemptNo`, `enrollmentStatus` | the responsible lecturer of the class | "A student's enrollment changed during an attempt: <title>" | `/classes/<classId>` |
| `result_published` | 009 | `assessment` / assessment id | – | students whose result was published | "Results published: <title>" | `/my-results` |
| `result_corrected` | 010 | `attempt` / attempt id | `assessmentId`, `attemptId`, `cause`: `review` or `regrade` | the student of the attempt | "Your result was corrected: <title>" | `/my-results/<attemptId>` |
| `review_decision` | 010 | `review_request` / request id | `attemptId`, `decision`: `accepted` or `rejected` | the student who asked | "Your review request was accepted: <title>" or "… was rejected: <title>" | `/my-results/<attemptId>` |
| `exception_decision` | 010 | `assessment_exception` / exception id | `assessmentId`, `exceptionType`, and `extraMinutes` or `effectiveFrom`, `effectiveUntil` | the student of the enrollment | "A time extension was recorded for you: <title>", "An extra attempt was granted to you: <title>", "Your attempt was cancelled: <title>" | `/classes/<classId>` |
| `deadline_reminder` | 011 `NotificationsService.createDeadlineReminders`, called by `DeadlineReminderJob` every 5 minutes (plan.md D10); `actor_id` NULL | `assessment` / assessment id | `openAt`, `closeAt` | students with an active enrollment in the class of the assessment and no attempt of it with status `submitted` or `auto_submitted`, when the event is created | "Deadline reminder: <title> closes at <closeAt>" (time in the browser's time zone) | `/classes/<classId>` |

At most one `deadline_reminder` event exists per assessment (section 5).

Features 009 and 010 take their rows of this table from here; features 006 and 007 are quoted from their plans.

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

| State | Condition (first that holds) |
|---|---|
| `submitted` | an attempt with `status` `submitted` or `auto_submitted` exists |
| `in_progress` | an attempt with `status` `in_progress` exists |
| `missing` | `now >= close_at` |
| `upcoming` | otherwise (`open` is true when `now >= open_at`) |

Participation of one assessment, over the enrollments of its class with `status = 'active'`: `submitted` (as above), `inProgress` (no submitted attempt, one in progress), `notSubmitted` (neither); `activeStudents` is their sum.

A cancelled assessment is outside both derivations, with all its attempts: only assessments with `status = 'published'` are read (decision C9 of 14 Nov 2026: its attempts in progress become `cancelled`; none of them is shown as `missing`).

Due for a deadline reminder (decided 14 Nov 2026, D17), with `now` from the database; plan.md D10 has the statement:

| Who | Condition (all must hold) |
|---|---|
| the assessment | `assessments.status = 'published'`; its class has `classes.status <> 'closed'`; `now < close_at <= now + 24 hours`; no `notification_events` row with `event_type = 'deadline_reminder'`, `entity_type = 'assessment'` and `entity_id` = its id |
| each recipient | an `enrollments` row of the class with `status = 'active'`; no `attempts` row of this enrollment and assessment with `status` `submitted` or `auto_submitted` |

When the conditions give at least one recipient, one event and one notification per recipient are written, and the fourth condition of the assessment is false from then on: the reminder is created once. Nothing is stored about reminders outside `notification_events` and `notifications`.

Read state of a notification: `read_at IS NULL` (unread) → set once (read). It is never cleared.

## 6. Seed rows added (after the rows of features 005 and 006, in the same transaction)

| Table | Rows |
|---|---|
| `assessments` (inserted as draft, then published) | AS4 "Week 1 quiz": class `SE101-A`, `kind` `practice`, `purpose` `weekly_quiz`, `open_at` = seed time − 10 days, `close_at` = seed time − 7 days, `duration_minutes` 15, `max_attempts` 1, `score_policy` `highest`, `created_by` L2; one item: Q2 version 1, position 1, 1.00 mark; then `status` `published`, `published_by` L1. Nobody has an attempt: S1 and S2 are "Missing" |
| `announcements` | AN1: class `SE101-A`, `author_id` L1, `title` "Welcome to SE101-A", `body` "Materials are published every Monday. Quizzes close on Sunday evening.", `published_at` = seed time |
| `notifications` | AN1 × S1 and AN1 × S2 (`announcement_id` = AN1, `read_at` NULL) |

Rules the seed must satisfy: AS4 is inserted as a draft with its item and published by a later statement (`assessments_initial_status`, `assessment_items_locked`); the publication trigger does not look at the times, so a window in the past is accepted; each notification has exactly one source (`ck_notifications_source`).

AS1 "Week 3 quiz" of feature 006 (open for 30 days, no attempt) gives the "Upcoming" line; the submitted attempts that feature 009 seeds give the "Submitted" line.

No seed row is added for reminders, on purpose: no seeded published assessment closes within 24 hours of the seed time (AS1 closes 30 days later; AS3 of feature 009 and AS4 have closed), so the reminder job writes nothing on a freshly seeded system and the unread counts of the seed stay as the quickstarts and journeys expect. A later feature that seeds a published assessment closing within 24 hours would change those counts.
