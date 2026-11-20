import { describe, expect, it } from '@jest/globals';
import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import { buildRoster } from '../../test/classes/roster-fixtures.js';
import { checkRosterArchive, ROSTER_WORKBOOK_LIMITS } from './roster-archive.js';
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

  it('rejects too many rows', async () => {
    const rows = Array.from({ length: 5_001 }, () => ['S01', 'Student', 's01@lms.test']);
    await expect(
      parseRosterWorkbook({ name: 'large.xlsx', buffer: await buildRoster(rows) }),
    ).rejects.toMatchObject({ code: 'roster_file_invalid' });
  });

  it('rejects a sparse row beyond the row limit', async () => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Roster');
    sheet.addRow(['student code', 'full name', 'email']);
    sheet.getRow(5_002).values = ['S01', 'Student', 's01@lms.test'];
    await expect(
      parseRosterWorkbook({
        name: 'sparse.xlsx',
        buffer: Buffer.from(await workbook.xlsx.writeBuffer()),
      }),
    ).rejects.toMatchObject({ code: 'roster_file_invalid' });
  });

  it('rejects oversized cell text before building the workbook model', async () => {
    await expect(
      parseRosterWorkbook({
        name: 'long-cell.xlsx',
        buffer: await buildRoster([['S01', 'a'.repeat(1_001), 's01@lms.test']]),
      }),
    ).rejects.toMatchObject({ code: 'roster_file_invalid' });
  });

  it('rejects a small compressed file whose expanded content exceeds the limit', async () => {
    const zip = await JSZip.loadAsync(await buildRoster([['S01', 'Student', 's01@lms.test']]));
    zip.file('padding.bin', Buffer.alloc(16 * 1_024 * 1_024, 'a'));
    const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
    expect(buffer.length).toBeLessThan(5_242_880);
    await expect(parseRosterWorkbook({ name: 'compressed.xlsx', buffer })).rejects.toMatchObject({
      code: 'roster_file_invalid',
      message: expect.stringContaining('expanded workbook'),
    });
  });

  it('bounds ZIP entries and XML elements before loading even an otherwise valid workbook', async () => {
    const buffer = await buildRoster([['S01', 'Student', 's01@lms.test']]);
    await expect(
      checkRosterArchive(buffer, { ...ROSTER_WORKBOOK_LIMITS, entries: 1 }),
    ).rejects.toMatchObject({ code: 'roster_file_invalid' });
    await expect(
      checkRosterArchive(buffer, { ...ROSTER_WORKBOOK_LIMITS, xmlElements: 10 }),
    ).rejects.toMatchObject({ code: 'roster_file_invalid' });
  });

  it('rejects ZIP metadata that understates the expanded size', async () => {
    const buffer = await buildRoster([['S01', 'Student', 's01@lms.test']]);
    const centralHeader = buffer.lastIndexOf('xl/sharedStrings.xml') - 46;
    expect(buffer.readUInt32LE(centralHeader)).toBe(0x02014b50);
    buffer.writeUInt32LE(1, centralHeader + 24);
    await expect(parseRosterWorkbook({ name: 'forged.xlsx', buffer })).rejects.toMatchObject({
      code: 'roster_file_invalid',
    });
  });

  it('does not let a forged ZIP entry count hide oversized content', async () => {
    const zip = await JSZip.loadAsync(await buildRoster([['S01', 'Student', 's01@lms.test']]));
    zip.file('extra.xml', '<extra>' + '<item/>'.repeat(100_001) + '</extra>');
    const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
    const endRecord = buffer.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
    buffer.writeUInt16LE(1, endRecord + 8);
    buffer.writeUInt16LE(1, endRecord + 10);
    await expect(parseRosterWorkbook({ name: 'hidden.xlsx', buffer })).rejects.toMatchObject({
      code: 'roster_file_invalid',
      message: expect.stringContaining('XML elements'),
    });
  });

  it('checks resource limits in worksheets that are not imported', async () => {
    const workbook = new ExcelJS.Workbook();
    workbook.addWorksheet('Roster').addRows([
      ['student code', 'full name', 'email'],
      ['S01', 'Student', 's01@lms.test'],
    ]);
    workbook.addWorksheet('Other').addRow(['a'.repeat(1_001)]);
    await expect(
      parseRosterWorkbook({
        name: 'other-sheet.xlsx',
        buffer: Buffer.from(await workbook.xlsx.writeBuffer()),
      }),
    ).rejects.toMatchObject({ code: 'roster_file_invalid' });
  });

  it('accepts the required 200-row roster and preserves Unicode names', async () => {
    const rows = Array.from({ length: 200 }, (_, index) => [
      `S${index}`,
      'Nguyễn Trung Kiên',
      `s${index}@lms.test`,
    ]);
    const parsed = await parseRosterWorkbook({
      name: 'normal.xlsx',
      buffer: await buildRoster(rows),
    });
    expect(parsed).toHaveLength(200);
    expect(parsed[0].fullName).toBe('Nguyễn Trung Kiên');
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
