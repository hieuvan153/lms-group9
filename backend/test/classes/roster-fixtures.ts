import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ExcelJS from 'exceljs';

export async function buildRoster(
  rows: readonly (readonly string[])[],
  headers = ['student code', 'full name', 'email'],
) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Roster');
  sheet.addRow(headers);
  for (const row of rows) sheet.addRow([...row]);
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

const fixtures = {
  'roster-new.xlsx': [
    ['20260003', 'Student Three', 's3@lms.test'],
    ['20260004', 'Student Four', 'n4@lms.test'],
  ],
  'roster-missing-email.xlsx': [
    ['20260005', 'Student Five', ''],
    ['20260006', 'Student Six', 'n6@lms.test'],
  ],
  'roster-enrolled.xlsx': [['20260001', 'Student One', 's1@lms.test']],
  'roster-lecturer.xlsx': [['20260009', 'Lecturer One', 'l1@lms.test']],
  'roster-delegated.xlsx': [['20260008', 'Student Eight', 'n8@lms.test']],
  'roster-bad-email.xlsx': [['20260007', 'Student Seven', 'n7-at-lms.test']],
  'roster-other-code.xlsx': [['20260010', 'Student Two', 's2@lms.test']],
  'roster-email-mismatch.xlsx': [['20260001', 'Student One', 'other1@lms.test']],
};

if (import.meta.main) {
  const destination = fileURLToPath(new URL('../../../e2e/fixtures/rosters/', import.meta.url));
  await mkdir(destination, { recursive: true });
  for (const [file, rows] of Object.entries(fixtures)) {
    await writeFile(join(destination, file), await buildRoster(rows));
  }
  console.log(`Wrote ${Object.keys(fixtures).length} roster fixtures.`);
}
