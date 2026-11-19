import { isEmail } from 'class-validator';
import ExcelJS from 'exceljs';
import { ApiError, unprocessable } from '../common/api-error.js';
import { checkRosterArchive } from './roster-archive.js';
import type { RosterRow, RosterValidationReason } from './roster-row.js';

export interface RosterFile {
  name: string;
  buffer: Buffer;
}

export interface RosterAccountLookup {
  findByEmail(email: string): Promise<{ studentCode: string | null } | null>;
  findByStudentCode(studentCode: string): Promise<{ email: string } | null>;
}

function invalidWorkbook(message: string) {
  return unprocessable('roster_file_invalid', message);
}

export async function parseRosterWorkbook({ name, buffer }: RosterFile): Promise<RosterRow[]> {
  if (!name.toLowerCase().endsWith('.xlsx')) {
    throw invalidWorkbook('Upload an .xlsx workbook.');
  }
  const workbook = new ExcelJS.Workbook();
  try {
    await checkRosterArchive(buffer);
    await workbook.xlsx.load(Uint8Array.from(buffer).buffer);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw invalidWorkbook('The file could not be read as an .xlsx workbook.');
  }
  const sheet = workbook.worksheets[0];
  if (!sheet) throw invalidWorkbook('The workbook has no worksheet.');

  const headers = ['student code', 'full name', 'email'];
  const header = sheet.getRow(1);
  for (const [index, expected] of headers.entries()) {
    const actual = header
      .getCell(index + 1)
      .text.trim()
      .toLowerCase();
    if (actual !== expected && !(expected === 'email' && actual === 'e-mail')) {
      throw invalidWorkbook(`Column ${index + 1} must be '${expected}'.`);
    }
  }
  const rows: RosterRow[] = [];
  sheet.eachRow((row, number) => {
    if (number === 1) return;
    const studentCode = row.getCell(1).text.trim();
    const fullName = row.getCell(2).text.trim();
    const email = row.getCell(3).text.trim().toLowerCase();
    if (studentCode || fullName || email) rows.push({ row: number, studentCode, fullName, email });
  });
  return rows;
}

export async function validateRosterRow(
  { studentCode, fullName, email }: RosterRow,
  accounts: RosterAccountLookup,
): Promise<RosterValidationReason | undefined> {
  if (!studentCode) return 'missing_student_code';
  if (!/^[A-Za-z0-9]{1,20}$/.test(studentCode)) return 'invalid_student_code';
  if (!email) return 'missing_email';
  if (!isEmail(email)) return 'invalid_email';

  const byEmail = await accounts.findByEmail(email);
  if (byEmail?.studentCode && byEmail.studentCode !== studentCode)
    return 'email_belongs_to_other_student';
  const byCode = await accounts.findByStudentCode(studentCode);
  if (byCode && byCode.email.toLowerCase() !== email) return 'email_mismatch';
  if (!byEmail && !byCode && !fullName) return 'missing_full_name';
  return undefined;
}
