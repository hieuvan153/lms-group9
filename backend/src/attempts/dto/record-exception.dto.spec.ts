import 'reflect-metadata';
import { describe, expect, it } from '@jest/globals';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { RecordExceptionDto } from './record-exception.dto.js';

async function fields(plain: object): Promise<string[]> {
  const errors = await validate(plainToInstance(RecordExceptionDto, plain), {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return errors.map((error) => error.property).sort();
}

const ATTEMPT = '0193c5d0-0000-7000-8000-000000000001';
const FROM = '2026-12-15T02:00:00.000Z';
const UNTIL = '2026-12-15T04:00:00.000Z';
const reason = 'Medical certificate.';
const extension = { type: 'time_extension', studentCode: '20260001', extraMinutes: 10, reason };
const extra = { type: 'extra_attempt', studentCode: '20260001', scorePolicy: 'latest', reason };
const cancellation = { type: 'cancellation', attemptId: ATTEMPT, reason };

describe('RecordExceptionDto (feature 010, T043)', () => {
  it('AC-010-US4-12 one valid body per type is accepted, with and without the optional fields', async () => {
    for (const body of [
      extension,
      extra,
      { ...extra, effectiveFrom: FROM, effectiveUntil: UNTIL },
      { ...extra, effectiveFrom: FROM, effectiveUntil: UNTIL, attemptId: ATTEMPT },
      { ...extra, attemptId: ATTEMPT },
      cancellation,
    ]) {
      await expect(fields(body)).resolves.toEqual([]);
    }
  });

  it('AC-010-US4-12 a time extension needs the student code and 1 to 600 whole minutes', async () => {
    await expect(fields({ ...extension, extraMinutes: 0 })).resolves.toEqual(['extraMinutes']);
    await expect(fields({ ...extension, extraMinutes: 601 })).resolves.toEqual(['extraMinutes']);
    await expect(fields({ ...extension, extraMinutes: 1.5 })).resolves.toEqual(['extraMinutes']);
    await expect(fields({ ...extension, extraMinutes: undefined })).resolves.toEqual([
      'extraMinutes',
    ]);
    await expect(fields({ ...extension, studentCode: undefined })).resolves.toEqual([
      'studentCode',
    ]);
    await expect(fields({ ...extension, studentCode: 'x'.repeat(21) })).resolves.toEqual([
      'studentCode',
    ]);
  });

  it('AC-010-US4-12 an extra attempt needs the score rule; minutes are refused', async () => {
    await expect(fields({ ...extra, scorePolicy: undefined })).resolves.toEqual(['scorePolicy']);
    await expect(fields({ ...extra, scorePolicy: 'average' })).resolves.toEqual(['scorePolicy']);
    await expect(fields({ ...extra, extraMinutes: 10 })).resolves.toEqual(['extraMinutes']);
  });

  it('AC-010-US4-12 the window is given as two instants together and the end is after the start', async () => {
    await expect(fields({ ...extra, effectiveFrom: FROM })).resolves.toEqual(['effectiveFrom']);
    await expect(fields({ ...extra, effectiveUntil: UNTIL })).resolves.toEqual(['effectiveUntil']);
    await expect(fields({ ...extra, effectiveFrom: UNTIL, effectiveUntil: FROM })).resolves.toEqual(
      ['effectiveUntil'],
    );
    await expect(
      fields({ ...extra, effectiveFrom: UNTIL, effectiveUntil: UNTIL }),
    ).resolves.toEqual(['effectiveUntil']);
    await expect(
      fields({ ...extra, effectiveFrom: '2026-12-15 02:00', effectiveUntil: UNTIL }),
    ).resolves.toEqual(['effectiveFrom']);
  });

  it('AC-010-US4-12 a time extension takes no score rule, window or attempt', async () => {
    for (const field of [
      { scorePolicy: 'latest' },
      { effectiveFrom: FROM, effectiveUntil: UNTIL },
      { attemptId: ATTEMPT },
    ]) {
      const names = await fields({ ...extension, ...field });
      expect(names.length).toBeGreaterThan(0);
    }
  });

  it('AC-010-US4-12 a cancellation needs the attempt and takes no student, minutes, rule or window', async () => {
    await expect(fields({ ...cancellation, attemptId: undefined })).resolves.toEqual(['attemptId']);
    await expect(fields({ ...cancellation, attemptId: 'not-a-uuid' })).resolves.toEqual([
      'attemptId',
    ]);
    for (const field of [
      { studentCode: '20260001' },
      { extraMinutes: 10 },
      { scorePolicy: 'latest' },
      { effectiveFrom: FROM, effectiveUntil: UNTIL },
    ]) {
      const names = await fields({ ...cancellation, ...field });
      expect(names.length).toBeGreaterThan(0);
    }
  });

  it('AC-010-US4-12 the reason has 1 to 1,000 characters after trimming; the type is one of three', async () => {
    await expect(fields({ ...extension, reason: '   ' })).resolves.toEqual(['reason']);
    await expect(fields({ ...extension, reason: undefined })).resolves.toEqual(['reason']);
    await expect(fields({ ...extension, reason: 'a'.repeat(1001) })).resolves.toEqual(['reason']);
    await expect(fields({ ...extension, reason: ` ${'a'.repeat(1000)} ` })).resolves.toEqual([]);
    await expect(fields({ ...extension, type: 'waiver' })).resolves.toContain('type');
  });
});
