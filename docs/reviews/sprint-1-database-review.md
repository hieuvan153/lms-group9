# Sprint 1 database review

Reviewed the feature 002, 003 and 004 data models against `database/01_schema.sql`, the corresponding rules in `02_business_rules.sql`, `03_views.sql`, the application role and the introspected Prisma schema. This is Hoang's database review alongside the feature 004 implementation, rather than approval of the other developers' unimplemented services.

The Sprint 1 features fit the existing SQL baseline. No table, column, constraint, trigger or view change is required for these features. Prisma migrations and `db push` are not used.

| Feature | Consistency and application responsibilities |
|---|---|
| 002 Sign-in and access control | User/profile/role/session columns exist as specified. Email normalization, account/role authorization, temporary-password workflow and session invalidation remain feature-002 responsibilities. Current role grants must be read per request. Materials tests use a test-only adapter; this PR supplies no production session/CSRF/ClassPolicy implementation. |
| 003 Classes and enrollment | Courses require a department; term columns are `start_date` and `end_date`; enrollment author is `approved_by`. Active classes need exactly one responsible assignment at COMMIT. Replacing that lecturer and changing enrollment/history must be transactional. Supporting assignments must be queried from `teaching_assignments`; Prisma introspects the partial unique responsible-class index as a unique field and exposes a singular reverse relation, so that reverse relation must not be used as the complete roster of lecturers. |
| 004 Learning materials | All four tables, version source checks, same-course rule, composite version FK and deferred publication-history rules exist. Version/history/audit writes are transactional. The database rejects new publication in closed classes; the service additionally refuses placement, moving, version switching, hiding and release-setting changes there. Role, membership, release-window and download access are application checks. |

The implementation keeps the schema unchanged. Automated tests exercise concurrent version numbering, cross-course/version refusals, rollback at deferred history validation, published-version selection, immutable historical versions, and access revocation after enrollment/role/account changes. LocalVolumeStorage cleanup is tested after a database failure.

The separate `lms_app` role must retain SELECT/INSERT access and the necessary updates while lacking TRUNCATE and updates/deletes on audit/history/item-mark tables. `database/setup/app_role.sql` supplies those restrictions. Identity and class authorization remain in the API; database connection privileges alone do not implement per-user access.

**Follow-up outside Sprint 1 feature 004.** The fourth question type requested in SCR-1 belongs to Sprint 2. Its enum, correct-option rules and response-options table require a separately reviewed SQL change coordinated with the exam-taking owner. The existing three question types and Sprint 1 materials do not require that change.

Verification results are recorded in `docs/testing/learning-materials-implementation.md`. Formal acceptance still requires the team's review and the existing Definition of Done.
