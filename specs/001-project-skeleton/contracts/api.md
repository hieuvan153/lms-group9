# API Contract: Project skeleton

The conventions (prefix `/api`, envelope, status codes, pagination, rule ids as error codes) are defined in `specs/README.md`. This feature implements them and adds one endpoint.

## GET /api/health

| | |
|---|---|
| Who may call | Anyone; no session. (Feature 002 marks it as public when it adds the session guard.) |
| Request | No parameters, no body |
| Success | 200 |
| Used by | The compose health check of `api`, the start page of the client, the smoke journey |

Response data:

| Field | Type | Value |
|---|---|---|
| `status` | string | `"ok"` |
| `database` | string | `"up"` |

```json
{ "success": true, "data": { "status": "ok", "database": "up" }, "error": null }
```

Errors:

| Status | `error.code` | When |
|---|---|---|
| 503 | `database_unavailable` | The API runs but `SELECT 1` fails. Message: "The database is not reachable." No technical detail in the answer. |

## Behaviour that every endpoint inherits from the skeleton

| Situation | Status | `error.code` | `error.message` |
|---|---|---|---|
| Body, query or path parameter fails a DTO rule, or an unknown field is sent | 400 | `validation_failed` | The validator messages joined with "; " (each starts with the field name) |
| No route for the address | 404 | `not_found` | "Not found" |
| A handler throws `notAllowed()` | 403 | `not_allowed` | "Not allowed" |
| The database refuses with a rule or a named constraint | 409 | the rule id, for example `uq_users_email` | The text of `rule-messages.ts` for that id, or `The change was refused by rule "<id>".` |
| A handler throws `unprocessable(code, message)` | 422 | given by the feature | given by the feature |
| An upload is larger than the limit of its endpoint | 413 | `file_too_large` | "The file is too large." |
| Anything unexpected | 500 | `internal_error` | "Something went wrong. Reference: <request id>" |

A validation failure is not split per field: `error.message` is one text (decided 14 Nov 2026). Forms also validate in the browser; the server stays the check that counts.

401 `unauthenticated` is added by feature 002.

Headers:

| Header | Direction | Meaning |
|---|---|---|
| `X-Request-Id` | request (optional), response (always) | Request number; created by the API when the request has none; written in the log line and in the message of a 500 answer |

Lists:

| Query parameter | Type | Rule | Default |
|---|---|---|---|
| `page` | integer | ≥ 1 | 1 |
| `limit` | integer | 1 to 100 | 20 |

A list answer has `data` as an array and `meta: { "total", "page", "limit" }`. `meta` is absent on every other answer.

Not wrapped in the envelope: file downloads (`StreamableFile`) and redirects. An error on such an endpoint is still an envelope.
