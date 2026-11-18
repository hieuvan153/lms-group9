import { describe, expect, it } from '@jest/globals';
import { buildRoster } from '../../test/classes/roster-fixtures.js';
import { parseRosterWorkbook, validateRosterRow } from './roster-workbook.js';

describe('roster workbook', () => {
  it('normalizes headers and values, drops blank rows and keeps Excel row numbers', async () => {
    const buffer = await buildRoster(
      [
        [' 20260001 ', ' Student One ', 'S1@LMS.TEST'],
        [],
        ['20260002', 'Student Two', 's2@lms.test'],
      ],
      [' STUDENT CODE ', 'Full Name', 'E-Mail'],
    );
    await expect(parseRosterWorkbook({ name: 'students.XLSX', buffer })).resolves.toEqual([
      { row: 2, studentCode: '20260001', fullName: 'Student One', email: 's1@lms.test' },
      { row: 4, studentCode: '20260002', fullName: 'Student Two', email: 's2@lms.test' },
    ]);
    await expect(
      parseRosterWorkbook({ name: 'empty.xlsx', buffer: await buildRoster([]) }),
    ).resolves.toEqual([]);
  });

  it.each([
    ['roster.xls', ['student code', 'full name', 'email']],
    ['roster.xlsx', ['student code', 'full name']],
    ['roster.xlsx', ['student code', 'full name', 'phone']],
  ])('rejects an unsupported extension or header', async (name, headers) => {
    await expect(
      parseRosterWorkbook({ name, buffer: await buildRoster([], headers) }),
    ).rejects.toMatchObject({ code: 'roster_file_invalid' });
  });

  it('rejects text renamed to .xlsx', async () => {
    await expect(
      parseRosterWorkbook({ name: 'broken.xlsx', buffer: Buffer.from('hello') }),
    ).rejects.toMatchObject({ code: 'roster_file_invalid' });
  });
});

describe('validateRosterRow', () => {
  const row = { row: 2, studentCode: '20260001', fullName: 'Student One', email: 's1@lms.test' };
  it.each([
    [{ studentCode: '' }, 'missing_student_code'],
    [{ studentCode: 'a b' }, 'invalid_student_code'],
    [{ studentCode: 'a'.repeat(21) }, 'invalid_student_code'],
    [{ email: '' }, 'missing_email'],
    [{ email: 'n7-at-lms.test' }, 'invalid_email'],
    [{ fullName: '' }, 'missing_full_name'],
  ])('rejects invalid input %# with %s', async (change, reason) => {
    await expect(
      validateRosterRow(
        { ...row, ...change },
        {
          findByEmail: () => Promise.resolve(null),
          findByStudentCode: () => Promise.resolve(null),
        },
      ),
    ).resolves.toBe(reason);
  });

  it('rejects a different e-mail for an existing code and an e-mail owned by another student', async () => {
    await expect(
      validateRosterRow(row, {
        findByEmail: () => Promise.resolve(null),
        findByStudentCode: () => Promise.resolve({ email: 'other@lms.test' }),
      }),
    ).resolves.toBe('email_mismatch');
    await expect(
      validateRosterRow(row, {
        findByEmail: () => Promise.resolve({ studentCode: '20260002' }),
        findByStudentCode: () => Promise.resolve(null),
      }),
    ).resolves.toBe('email_belongs_to_other_student');
  });

  it('accepts an existing account even if the name is omitted', async () => {
    await expect(
      validateRosterRow(
        { ...row, fullName: '' },
        {
          findByEmail: () => Promise.resolve({ studentCode: row.studentCode }),
          findByStudentCode: () => Promise.resolve({ email: row.email.toUpperCase() }),
        },
      ),
    ).resolves.toBeUndefined();
  });
});
