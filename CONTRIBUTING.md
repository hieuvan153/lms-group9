# Contributing

Rules for the seven members of Group 9. They apply to code, SQL and documents alike.

## Workflow

`main` is always demo-able. Nobody pushes to it directly.

1. Pick a card from the team's Trello board and assign yourself. Tasks, user stories and bugs all live on that board.
2. Update `main` and create a branch:
   ```bash
   git switch main
   git pull
   git switch -c feat/bp1-roster-import
   ```
3. Commit small, working steps. Push the branch and open a pull request early (as a draft if it is not ready).
4. Put the link of the Trello card in the pull request description.
5. Wait for the automatic checks and one approving review, then **squash and merge**. Delete the branch.

## Automatic checks and delivery

Every pull request and every push to `main` runs the workflow `ci` (`.github/workflows/ci.yml`). It looks at the changed folders and runs only what they need:

| Changed | Check | What it runs |
|---|---|---|
| `backend/` or `database/` | `backend / checks` | PostgreSQL 18, database setup and schema check, lint, format, types, unit tests, API tests, build |
| `database/`, `scripts/data-dictionary*.mjs` or `docs/design/data-dictionary.md` | `database / smoke-test` | the three SQL scripts, smoke tests, dictionary/catalog check and drift regression checks |
| `frontend/` | `frontend / checks` | types, unit tests, build, no mock code in the bundle |
| `specs/` or `docs/requirements/business-rules.md` | `specs / traceability` | `python scripts/spec_trace.py --check`: every acceptance criterion has its id and its business rules, and `specs/traceability.md` is up to date |
| `backend/`, `database/`, `frontend/`, `e2e/` or `docker-compose.yml` | `browser journeys` | the whole system with Docker Compose and the Playwright journeys in Chrome, Edge and Firefox |
| `.github/workflows/` or `.nvmrc` | all five | |

The job **CI passed** sums them up; it is the check that `main` requires. Ordinary document changes run no application check; data dictionary changes still run the database checks.

After a push to `main`, or a baseline tag (`sprint-N`, `vX.Y`), and once the checks pass:

- the API image is published to the GitHub Container Registry as `ghcr.io/hieuvan153/lms-group9-api`, tagged `sha-<commit>`, `main`, and the tag name (`latest` for `vX.Y`). Pull it with `docker pull ghcr.io/hieuvan153/lms-group9-api:main` after `docker login ghcr.io` with a token that can read packages;
- the client build is kept as the artifact `frontend-dist-<commit>` of the run for 30 days. The image of the client (`frontend/Dockerfile`) is built by `docker compose` on the server and is not published.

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

Check that the change does what the card asks, that permissions are enforced on the server and not only hidden in the UI, that errors are handled, that tests cover the new behaviour, and that no secret or personal data is included. Comment on the code, be specific, and approve only what you have read.

## Definition of Done

A task is done when the code is reviewed, tested, merged into `main` and can be shown in a demo. Acceptance criteria of the user story are met and the related documents are updated. The full list is in `docs/process/definition-of-done.md`.

## Baselines and releases

Configuration items are everything in this repository: code, SQL scripts, documents and diagrams.

- A baseline is a state of `main` that the team has reviewed at a milestone. It is marked with an annotated git tag and changes only through the change control below.
- Tags: `sprint-0`, `sprint-1`, `sprint-2`, `sprint-3` after each sprint review; `srs-v1`, `srs-v2`, `srs-v3` when an SRS version is accepted; `v1.0` for the version shown at the final demo.
- A release is a tagged commit that passes all automatic checks and has its documents updated. The Tech Lead creates the tag after the sprint review; the tag message lists the stories that are done.

## Change control

1. A change to something already in a baseline (a requirement, the schema, an agreed design) starts as a Trello card that says what should change and why.
2. The Product Owner and the Tech Lead evaluate it at backlog refinement: effect on scope, schedule and other modules. They accept it into a sprint, postpone it, or reject it with the reason written on the card.
3. An accepted change follows the normal workflow: branch, pull request, review, merge. The pull request description is the change report.
4. Urgent fixes during a sprint need the Tech Lead's agreement before work starts.

## Status and audit

- Status: the Trello board and the list of merged pull requests show what changed, who did it and when. The Scrum Master summarizes them in the sprint review.
- Audit before a tag: every merged change has a card and a reviewed pull request, the automatic checks pass on `main`, and the documents named in `docs/README.md` match the code.

## Database changes

- The files in `database/` are the baseline. Change them in a pull request; never alter a shared database by hand.
- Load order is `01_schema.sql` → `02_business_rules.sql` → `03_views.sql`. Run `database/tests/smoke_test.sql` before pushing; CI runs it again.
- When a table or column changes, update `database/erd.mmd` and `database/LMS_database_design.md` in the same pull request, and ask the Tech Lead to refresh the diagrams under `docs/design/`.
- After any table, constraint, enum, index, view formula or trigger/helper function changes, load the three SQL files into an isolated PostgreSQL 18 database, regenerate `docs/design/data-dictionary.md` with `node scripts/data-dictionary.mjs`, then run `node scripts/data-dictionary.mjs --check` and `node --test scripts/data-dictionary.test.mjs` with `DATABASE_URL` pointing to that server. The regression checks create and remove their own uniquely named database and need an owner with CREATEDB. Review table-specific meanings and the explicit technical-table list in the generator. Dates, authors and task status belong in the review record, not the generated dictionary. See [diagram export instructions](docs/design/diagram-exports.md) for the editable diagrams and report images.
- Schema changes are made only in the SQL scripts of `database/`. Prisma migrations and `prisma db push` are not used; after a schema change the Prisma schema is introspected again from the database (`prisma db pull`) and committed with the code that needs the change.

## Documents

SRS, design, API documentation and reports live under `docs/` (see `docs/README.md`) and change through pull requests like code, so their history and reviewers are visible. Prefer Markdown; export from Google Docs when a document is finalized for a milestone.

## Secrets

- Real values go in `.env`, which git ignores. Add new variable **names** to `.env.example` with a placeholder.
- Never commit passwords, API keys, session secrets, database dumps with real data, or student data.
- If a secret is pushed by mistake, tell the team immediately and rotate it. Deleting the commit is not enough.
