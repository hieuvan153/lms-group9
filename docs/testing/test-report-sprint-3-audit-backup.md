# Sprint 3 test report for audit and backup

On 15 December 2026, the feature was tested against disposable Compose projects with PostgreSQL 18, separate databases and separate material volumes. The source ran on seeded data. The restore destination started with empty application tables and different database credentials. Both projects used host networking and local Caddy ports on the same WSL host.

| Check | Result |
| --- | --- |
| Frontend regression | 606 tests passed across 79 files. Typecheck, lint and the production build succeeded. |
| Backend regression | 1,596 tests passed across 145 suites, with one todo. The suites ran in independent batches to stay within the available heap. The two corrected Admin cases passed on rerun. Typecheck and lint succeeded. |
| Backend feature coverage | 129 tests passed across 19 suites. Statement coverage was 100% for the audit log service and 88.88% for the backup service. The question-version retirement case is pending feature 005. |
| Audit log and Backups browser journeys | 6 passed across Chrome, Edge and Firefox. The journeys verified filters, details, long JSON wrapping, the disabled backup button during a request and access refusal for lecturers. |
| Backup | `20261215-033622` took 0.18 s. The database dump was 235,968 bytes and the material archive was 2,237 bytes. The manifest sizes matched the files. `pg_restore --list` listed the database tables, and `tar -tzf` listed the seed materials and excluded temporary uploads. |
| Restore preflight | A missing backup and a truncated dump were refused. Cancelling at the confirmation prompt preserved the test account created after the backup. |
| Restore to the source stack | 14.15 s including startup and verification. Sign-in succeeded, the removed PDF was recovered byte for byte, and the published Week 2 test result was readable. The account added after the backup was absent. The audit log displayed `backup.restore` with a system actor, the backup stayed listed, and the procedure kept a safety dump. |
| Restore to the fresh stack | 13.58 s including startup and verification. Sign-in, the same PDF, the same published result and the system audit row were verified against the independently provisioned database and volume. |

The audit coverage test exercised 37 implemented actions. The forbidden-key check returned zero rows. The physical second-laptop check remains open under T036.
