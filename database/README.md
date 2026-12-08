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
| [`../docs/design/data-dictionary.md`](../docs/design/data-dictionary.md) | Catalog-derived dictionary, including source/view/function fingerprints; checked in CI |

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

The ERDs and relational-schema diagrams are under [`docs/design/`](../docs/design/README.md). The original SQL-to-diagram tooling is outside this repository. The committed draw.io files are editable sources; update affected pages after schema changes and export SVG/PNG using the [diagram export workflow](../docs/design/diagram-exports.md). The catalog-derived data dictionary has its own reproducible generator and CI check; that check does not regenerate diagram layout.

## Rules for changes

See the "Database changes" section of [CONTRIBUTING.md](../CONTRIBUTING.md).
