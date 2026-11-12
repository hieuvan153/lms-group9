# Contributing

Rules for the seven members of Group 9. They apply to code, SQL and documents alike.

## Workflow

`main` is always demo-able. Nobody pushes to it directly.

1. Pick an issue from the project board and assign yourself.
2. Update `main` and create a branch:
   ```bash
   git switch main
   git pull
   git switch -c feat/bp1-roster-import
   ```
3. Commit small, working steps. Push the branch and open a pull request early (as a draft if it is not ready).
4. Link the issue in the pull request description (`Closes #12`).
5. Wait for the automatic checks and one approving review, then **squash and merge**. Delete the branch.

## Branch names

`<type>/<module>-<short-description>`, lowercase, hyphens.

| Type | Use for | Example |
|---|---|---|
| `feat` | New behaviour | `feat/bp4-autosave` |
| `fix` | Bug fix | `fix/bp5-regrade-total` |
| `db` | Schema, trigger, view or seed change | `db/add-seed-data` |
| `docs` | SRS, design, API, reports | `docs/srs-v1` |
| `test` | Tests only | `test/bp7-login-e2e` |
| `chore` | Tooling, CI, dependencies | `chore/ci-backend` |

Modules follow the business processes: `bp1` class setup and enrollment, `bp2` learning content, `bp3` assessment preparation, `bp4` assessment participation, `bp5` grading and results, `bp6` progress and notifications, `bp7` administration and audit.

## Commit messages

```
<type>: <what changed, imperative mood>

<optional body: why>
```

Types: `feat`, `fix`, `refactor`, `docs`, `test`, `chore`, `perf`, `ci`.

## Pull requests

- One topic per pull request; aim for under about 400 changed lines so it can be reviewed properly.
- Fill in the template: what changed, how you tested it, screenshots for UI.
- At least **one approval** from another member. Changes to login, permissions, grading or anything under `database/` also need the Tech Lead or the database owner.
- The author merges after approval and green checks. Reviewers answer within one working day.
- Resolve conflicts by merging or rebasing on the latest `main` in your branch, never by force-pushing `main`.

## Reviewing

Check that the change does what the issue asks, that permissions are enforced on the server and not only hidden in the UI, that errors are handled, that tests cover the new behaviour, and that no secret or personal data is included. Comment on the code, be specific, and approve only what you have read.

## Definition of Done

A task is done when the code is reviewed, tested, merged into `main` and can be shown in a demo. Acceptance criteria of the user story are met and the related documents are updated.

## Database changes

- The files in `database/` are the baseline. Change them in a pull request; never alter a shared database by hand.
- Load order is `01_schema.sql` → `02_business_rules.sql` → `03_views.sql`. Run `database/tests/smoke_test.sql` before pushing; CI runs it again.
- When a table or column changes, update `database/erd.mmd` and `database/LMS_database_design.md` in the same pull request, and ask the Tech Lead to refresh the diagrams under `docs/design/`.
- Once the backend exists, every schema change ships as a migration committed with the code that needs it.

## Documents

SRS, design, API documentation and reports live under `docs/` (see `docs/README.md`) and change through pull requests like code, so their history and reviewers are visible. Prefer Markdown; export from Google Docs when a document is finalized for a milestone.

## Secrets

- Real values go in `.env`, which git ignores. Add new variable **names** to `.env.example` with a placeholder.
- Never commit passwords, API keys, session secrets, database dumps with real data, or student data.
- If a secret is pushed by mistake, tell the team immediately and rotate it. Deleting the commit is not enough.
