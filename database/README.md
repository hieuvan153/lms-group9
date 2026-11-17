# Database

PostgreSQL 18 design for the LMS. Proposed design, pending team review.

| File | Content |
|---|---|
| `01_schema.sql` | Enum types, tables, keys, UNIQUE and CHECK constraints, indexes |
| `02_business_rules.sql` | Trigger functions for rules that span several tables |
| `03_views.sql` | Derived data (totals, selected scores, progress) |
| `tests/smoke_test.sql` | Self-checking test cases; runs in one transaction and rolls back |
| `erd.mmd` | Mermaid ERD of the whole schema |
| `LMS_database_design.md` | Design document: entities, relationships, table details, rule-to-mechanism mapping (Vietnamese) |

## Load and test

Requires PostgreSQL 18 (`uuidv7()`). Run from the repository root:

```bash
psql -d lms -v ON_ERROR_STOP=1 -f database/01_schema.sql
psql -d lms -v ON_ERROR_STOP=1 -f database/02_business_rules.sql
psql -d lms -v ON_ERROR_STOP=1 -f database/03_views.sql
psql -d lms -v ON_ERROR_STOP=1 -f database/tests/smoke_test.sql
```

`01_schema.sql` sets the database time zone to UTC. Each expected-failure case in the smoke test prints `PASS` with the constraint that blocked it; an unexpected result stops the run.

## Diagrams

The ERDs and relational-schema diagrams are under [`docs/design/`](../docs/design/README.md). They are generated from the database catalog by tooling kept outside the repository; ask the Tech Lead to refresh them after a schema change.

## Rules for changes

See the "Database changes" section of [CONTRIBUTING.md](../CONTRIBUTING.md).
