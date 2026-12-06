# API Contract: Audit log and backup

Conventions (prefix `/api`, envelope, status codes, pagination) are in `specs/README.md`. Sessions, roles, CSRF and the common answers 401 `unauthenticated`, 403 `csrf_token_invalid`, 403 `password_change_required` and 400 `validation_failed` come from features 001 and 002 and are not repeated per endpoint.

Who may call: **Admin** = the user holds the role ADMIN (`@Roles('ADMIN')`). Everyone else: 403 `not_allowed`.

## Shared objects

**AuditEntry**:

| Field | Type | Meaning |
|---|---|---|
| `id` | UUID | |
| `occurredAt` | string (ISO instant) | time of the change, set by the database |
| `actor` | `{ id, fullName, email }` or `null` | `null` = system |
| `action` | string | for example `enrollment.status_change` |
| `entityType` | string | for example `enrollment` |
| `entityId` | UUID or `null` | |
| `oldData` | object or `null` | as stored |
| `newData` | object or `null` | as stored |
| `reason` | string or `null` | |
| `ipAddress` | string or `null` | |

**Backup**: `{ name, createdAt, createdBy: { id, fullName, email }, databaseBytes: integer, filesBytes: integer }`

## Audit log (`AuditLogController`)

| Method and path | Who | Request | Success | Errors |
|---|---|---|---|---|
| GET `/api/audit-logs` | Admin | Query, all optional: `from` (ISO instant, inclusive), `to` (ISO instant, exclusive; must be later than `from`), `actor` (1–100 characters; part of the actor's full name or e-mail, case-insensitive), `action` (may be repeated, at most 50 values; each value is an action name of data-model.md section 2; the entry's action equals one of the values), `entityId` (UUID), `page`, `limit` | 200 AuditEntry[], ordered by `occurredAt` descending then `id` descending; `meta` | 400 `validation_failed`; 403 `not_allowed` |

Notes:

- Filters combine with AND. An `actor` filter never matches entries without actor.
- `action` is how the client filters by kind of change (decided 5 Dec 2026, G18): the page offers the seven areas of data-model.md section 2 and sends the actions of the chosen area, one `action` parameter per action, for example `?action=result.publish&action=result.correct&action=review_request.decide&action=regrade.decide` for "Results". One value alone is accepted too. A value that is not a known action name (`AUDIT_ACTIONS`) is answered 400 `validation_failed`; a known action that no entry has gives an empty list, not an error. There is no filter by `entityType`.
- `oldData`, `newData` and `reason` are returned as stored. What an entry may hold is decided where it is written (plan.md D4); the Admin reads the reason of every entry as typed (decided 5 Dec 2026, G17).
- `ipAddress` is `null` for an entry without actor. The entries of module `classes` have it after T043.
- There is no endpoint that creates, changes or deletes an entry.

Example:

```json
{
  "success": true,
  "data": [
    {
      "id": "0193…",
      "occurredAt": "2026-12-14T09:31:07.512Z",
      "actor": { "id": "0192…", "fullName": "Admin One", "email": "admin@lms.test" },
      "action": "enrollment.status_change",
      "entityType": "enrollment",
      "entityId": "0192…",
      "oldData": { "status": "active" },
      "newData": { "status": "suspended" },
      "reason": "Did not pay the fee",
      "ipAddress": "172.18.0.1"
    }
  ],
  "error": null,
  "meta": { "total": 1, "page": 1, "limit": 20 }
}
```

## Backups (`BackupController`)

| Method and path | Who | Request | Success | Errors |
|---|---|---|---|---|
| GET `/api/backups` | Admin | none | 200 Backup[], newest first (by `name` descending); no `meta` (the list is not paginated: one line per backup made by hand) | 403 `not_allowed` |
| POST `/api/backups` | Admin | no body | 201 Backup, after the backup is complete | 403 `not_allowed`; 409 `backup_in_progress` "A backup is already running."; 500 `backup_failed` "The backup failed. Earlier backups are unchanged." |

Notes:

- `POST` answers only when the database dump and the files archive are written; the client shows "Backup running…" meanwhile.
- A successful `POST` writes the audit entry `backup.create`.
- `backup_failed` is raised by the application as `ApiError(500, 'backup_failed', …)`; it is not the general 500 `internal_error` of feature 001, whose message carries a reference number.
- There is no endpoint that downloads, deletes or restores a backup. The restore is `scripts/restore.sh <name>` on the server machine (plan.md D6).
