# Research: Classes and enrollment

Decisions with a real alternative.

## R1. Library that reads the Excel roster

- **Decision**: `exceljs`.
- **Rationale**: it reads an .xlsx workbook from a buffer, gives the cells of a row by position, is published on the npm registry under an MIT licence, and can also write workbooks. The same library builds the seven roster fixtures of the test plan, and feature 009 (export of class results to Excel) can reuse it, so the project needs one spreadsheet library in total.
- **Alternatives considered**: `xlsx` (SheetJS): current versions are distributed from the vendor's own site and no longer through the npm registry, and the last registry version has published security advisories, which complicates `npm ci` and the dependency review; `read-excel-file`: reading only, so the export feature would need a second library; asking for CSV instead: US-1.4 and UC-11 require .xlsx.

## R2. One transaction per roster row

- **Decision**: each data row runs in its own transaction (find or create the student, enroll, history row, audit row). A row that is refused rolls back only itself.
- **Rationale**: US-1.4 requires that "valid rows are imported even if other rows fail". A single transaction for the file could not keep the good rows after a database rule refused one row, because PostgreSQL aborts the whole transaction on an error. Per-row transactions also make "a rejected row creates no account" true without clean-up code.
- **Alternatives considered**: one transaction with a savepoint per row (the same effect, but Prisma's interactive transactions give no direct savepoint control); validating everything first and then writing all rows in one transaction (a row can still fail at write time, for example when two imports run at once, and would then lose the whole file).

## R3. Roster file in memory, not stored

- **Decision**: the upload is read into memory with a size limit (`ROSTER_MAX_BYTES`, default 5 MB) and discarded after the import.
- **Rationale**: the file is only an input; the result is the enrollments and their history. Not storing it means no personal data lies in a temporary folder and no storage code is needed. 5 MB holds far more rows than a class has students.
- **Alternatives considered**: writing the file to the files volume (needs clean-up and access rules for a file nobody reads again); streaming the workbook row by row (more code; unnecessary at this size).

## R4. Roster delegation as "end the assignment and insert a new one"

- **Decision**: granting or removing delegation ends the responsible lecturer's current `teaching_assignments` row and inserts a new one with the other value of `can_manage_roster`, in one transaction.
- **Rationale**: the trigger `teaching_assignments_immutable` forbids changing `can_manage_roster` (and `teaching_role`) on an existing row; the comment in the schema says "đổi vai trò/ủy quyền = đóng dòng cũ, mở dòng mới". The two rows are exactly the record of "the grant and its period" that the Business Description (section 4) asks for. The deferred rule `classes_active_has_responsible` is satisfied at COMMIT.
- **Alternatives considered**: updating the flag in place (refused by the database); a separate delegation table (a schema change, not allowed).

## R5. Where the allowed class status changes are checked

- **Decision**: in `ClassesService`: only draft → active and active → closed.
- **Rationale**: the SRS (UC-16, State 1) describes only these two; the database restricts the set of statuses but not the direction (noted in `activity-state-diagram.md`). This is one of the few data-shaped checks the service adds, because the database does not have it and adding it there would be a schema change.
- **Alternatives considered**: no check (an Admin could reopen a closed class through the API, which no document allows).

## R6. Roster fixtures

- **Decision**: `backend/test/classes/roster-fixtures.ts` builds the seven workbooks of the test plan with `exceljs`; API tests use them in memory with codes and e-mails adapted to the test's own class; the script `npm run fixtures:rosters` writes the seven files with the test plan's exact content to `e2e/fixtures/rosters/` for the tester and the Playwright journeys.
- **Rationale**: the fixtures are defined once in readable code instead of seven binary files edited by hand, and the tester still gets real files to upload.
- **Alternatives considered**: committing hand-made .xlsx files only (binary files that cannot be reviewed in a pull request).
