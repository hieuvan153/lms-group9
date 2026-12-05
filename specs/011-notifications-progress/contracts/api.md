# API Contract: Notifications and progress

Conventions (prefix `/api`, envelope, status codes, pagination) are in `specs/README.md`. Sessions, roles, CSRF and the common answers 401 `unauthenticated`, 403 `csrf_token_invalid`, 403 `password_change_required` and 400 `validation_failed` come from features 001 and 002 and are not repeated per endpoint.

Who may call:

- **Signed-in user**: any user with a session, whatever the role. Works on the caller's own rows only.
- **Class member**: `ClassPolicy.classRoleOf(user, classId)` is not null (lecturer with a current assignment, or student with an active enrollment). Everyone else: 403 `not_allowed`, also when the class does not exist.
- **Lecturer of the class**: `classRoleOf` is `responsible` or `supporting`. Everyone else, including a user who is only Admin: 403 `not_allowed`.
- **Student**: the user holds the role STUDENT (`@Roles('STUDENT')`).

404 is never answered by this feature: an unknown id and a foreign id both give 403 `not_allowed`.

## Shared objects

**Notification**:

| Field | Type | Meaning |
|---|---|---|
| `id` | UUID | |
| `kind` | `'event'` \| `'announcement'` | the source |
| `eventType` | string \| null | a value of `notification_event_type`; null for an announcement |
| `title` | string | `payload.title` of the event, or the announcement's title |
| `classId` | UUID \| null | class the notification concerns |
| `classCode` | string \| null | its class code |
| `entityType` | string \| null | `notification_events.entity_type`; null for an announcement |
| `entityId` | UUID \| null | `notification_events.entity_id`; for an announcement, the announcement id |
| `payload` | object | the event's payload (data-model.md section 3); `{}` for an announcement |
| `createdAt` | string (ISO instant) | |
| `readAt` | string \| null | null = unread |

**Announcement**: `{ id, classId, title, body, author: { id, fullName }, publishedAt }`

**ClassProgress**:

```text
{ class: { id, classCode, course: { code, title } },
  publishedAssessments: integer, submittedAssessments: integer,
  assessments: AssessmentProgress[] }
```

**AssessmentProgress**: `{ id, title, kind: 'practice' | 'assessed', purpose, openAt, closeAt, state: 'submitted' | 'in_progress' | 'missing' | 'upcoming', open: boolean, publishedScore: { marks: number, maxTotal: number } | null }`

`state` `upcoming` means "not submitted and not closed"; `open` is true when the opening time has passed, by the database time of the request. The page shows `upcoming` with `open` true as "Open" and with `open` false as "Upcoming" (Decided 5 Dec 2026, G14; data-model.md section 5). The client never compares times itself.

**AssessmentParticipation**: `{ assessment: { id, title, kind, openAt, closeAt }, activeStudents: integer, submitted: integer, inProgress: integer, notSubmitted: integer }`

**NotSubmittedStudent**: `{ enrollmentId, studentCode, fullName, state: 'in_progress' | 'not_started' }`

Marks are numbers with at most two decimals.

## Notifications (`NotificationsController`)

| Method and path | Who | Request | Success | Errors |
|---|---|---|---|---|
| GET `/api/notifications` | Signed-in user | Query: `unread` (`true` \| `false`, optional; `true` = unread only), `page`, `limit` | 200 Notification[] of the caller, ordered by `createdAt` descending; `meta` | – |
| GET `/api/notifications/unread-count` | Signed-in user | none | 200 `{ "count": integer }` | – |
| POST `/api/notifications/:id/read` | Signed-in user (recipient) | no body | 200 Notification with `readAt` set (unchanged when it was already read) | 403 `not_allowed` (not the caller's notification, or unknown id) |

Notes:

- The client asks `unread-count` every 60 seconds while the page is visible.
- There is no endpoint that creates a notification: they are created inside other operations (`NotificationsService.notify`, announcements) and, for deadline reminders, by the timer job of this module (plan.md D10; decided 14 Nov 2026, D17).
- The page a notification opens is chosen by the client from `eventType`, `payload` and `classId` (data-model.md section 3); since 5 Dec 2026 a notification about an assessment opens `/my-assessments` (G15). No field of the contract changes for it.
- A deadline reminder is an ordinary Notification of these three endpoints: `kind` `'event'`, `eventType` `'deadline_reminder'`, `title` = title of the assessment, `classId` and `classCode` of its class, `entityType` `'assessment'`, `entityId` = assessment id, `payload` `{ "title": "…", "classId": "…", "openAt": "<ISO instant>", "closeAt": "<ISO instant>" }`. It is counted by `unread-count` and marked as read like every other notification.
- There is no endpoint that marks a notification as unread, marks all as read, or deletes one.
- `payload` is passed on as it is stored. The keys of every kind, as features 006 and 007 store them today and as features 009 and 010 plan them, are in data-model.md section 3.
- Paginated answers are the `Page` of feature 001: the list in `data`, `{ total, page, limit }` in `meta`.

## Announcements (`AnnouncementsController`)

| Method and path | Who | Request | Success | Errors |
|---|---|---|---|---|
| GET `/api/classes/:classId/announcements` | Class member | Query: `page`, `limit` | 200 Announcement[], ordered by `publishedAt` descending; `meta` | 403 `not_allowed` |
| POST `/api/classes/:classId/announcements` | Lecturer of the class | Body: `title` (string, 1–200 characters after trimming), `body` (string, 1–5,000 characters after trimming) | 201 Announcement; one notification for every student with an active enrollment in the class | 403 `not_allowed`; 409 `class_closed` (message "The class is closed. It is read-only."; Decided 5 Dec 2026, G26) |

There is no endpoint that changes or removes an announcement (decided 14 Nov 2026, D18); such a request finds no route (404 `not_found` of feature 001).

## Progress and participation (`ProgressController`)

| Method and path | Who | Request | Success | Errors |
|---|---|---|---|---|
| GET `/api/me/progress` | Student | none | 200 ClassProgress[]: one entry per class in which the caller's enrollment is `active`, ordered by class code; not paginated (a student has a handful of classes) | 403 `not_allowed` (no Student role) |
| GET `/api/classes/:classId/participation` | Lecturer of the class | none | 200 AssessmentParticipation[]: one entry per published assessment of the class, ordered by `closeAt` descending; not paginated | 403 `not_allowed` |
| GET `/api/assessments/:assessmentId/participation/not-submitted` | Lecturer of the class of the assessment | Query: `page`, `limit` | 200 NotSubmittedStudent[], ordered by `studentCode`; `meta` | 403 `not_allowed` (also for an unknown assessment or one that is not published) |

Notes:

- `GET /api/me/progress` takes no student id: it always answers for the caller.
- No endpoint of this group returns a mark of another person; `publishedScore` is the caller's own published score. With several attempts it is the score that counts under the score policy of the assessment (the highest for a practice assessment), and `state` is `submitted` from the first submitted attempt on.
- A cancelled assessment appears in none of the three answers, whatever the state of its attempts.
- States use the database time of the request.
- The answer has no number of attempts (removed on 1 Dec 2026): the attempts allowed, used and left of an assessment are in `GET /api/me/assessments` of feature 007, which also counts extra attempts. `state` here is not the `state` there: feature 007 answers `upcoming` (not open yet), `open` or `closed` by the time alone; this endpoint answers whether the student has handed in. The labels on the screen agree: an assessment that is open and not handed in is "Open" on both pages, and "Upcoming" means "not open yet" on both (G14).
- `publishedAssessments` and `submittedAssessments` count assessments: they equal the number of entries of `assessments` and the number of those with `state` `submitted`.

Example of `GET /api/me/progress`:

```json
{
  "success": true,
  "data": [
    {
      "class": { "id": "0192…", "classCode": "SE101-A", "course": { "code": "SE101", "title": "Software Engineering" } },
      "publishedAssessments": 3,
      "submittedAssessments": 1,
      "assessments": [
        { "id": "0193…", "title": "Week 3 quiz", "kind": "practice", "purpose": "weekly_quiz",
          "openAt": "2026-12-06T02:00:00.000Z", "closeAt": "2027-01-06T02:00:00.000Z",
          "state": "upcoming", "open": true, "publishedScore": null },
        { "id": "0193…", "title": "Week 1 quiz", "kind": "practice", "purpose": "weekly_quiz",
          "openAt": "2026-11-27T02:00:00.000Z", "closeAt": "2026-11-30T02:00:00.000Z",
          "state": "missing", "open": true, "publishedScore": null },
        { "id": "0193…", "title": "Week 2 test", "kind": "assessed", "purpose": "weekly_quiz",
          "openAt": "2026-12-04T02:00:00.000Z", "closeAt": "2026-12-05T02:00:00.000Z",
          "state": "submitted", "open": true,
          "publishedScore": { "marks": 7, "maxTotal": 10 } }
      ]
    }
  ],
  "error": null
}
```
