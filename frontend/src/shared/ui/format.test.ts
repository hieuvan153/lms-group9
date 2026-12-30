import { describe, expect, it } from 'vitest';
import { formatDate, formatDateTime, getErrorMessage, greetingFor } from './format';

describe('formatDate', () => {
  it('returns — for nullish input', () => {
    expect(formatDate(null)).toBe('—');
    expect(formatDate(undefined)).toBe('—');
  });

  it('renders the date in the local timezone, not raw UTC', () => {
    const local = new Date(2026, 10, 19, 10, 0, 0); // local Nov 19 10:00
    const iso = local.toISOString();
    const expected = `${local.getFullYear()}-${String(local.getMonth() + 1).padStart(2, '0')}-${String(local.getDate()).padStart(2, '0')}`;
    expect(formatDate(iso)).toBe(expected);
  });
});

describe('formatDateTime', () => {
  it('returns — for nullish input', () => {
    expect(formatDateTime(null)).toBe('—');
  });

  it('renders date and time in the local timezone', () => {
    const local = new Date(2026, 10, 19, 10, 30, 45);
    const iso = local.toISOString();
    const pad = (n: number) => String(n).padStart(2, '0');
    const expected = `${local.getFullYear()}-${pad(local.getMonth() + 1)}-${pad(local.getDate())} ${pad(local.getHours())}:${pad(local.getMinutes())}:${pad(local.getSeconds())}`;
    expect(formatDateTime(iso)).toBe(expected);
  });
});

describe('getErrorMessage', () => {
  it('uses the error message when present', () => {
    expect(getErrorMessage(new Error('boom'))).toBe('boom');
  });

  it('falls back to the provided default', () => {
    expect(getErrorMessage(undefined, 'nope')).toBe('nope');
  });
});

const at = (hour: number, minute = 0) => new Date(2026, 11, 31, hour, minute);

describe('greetingFor', () => {
  it.each([
    [at(0), 'Good morning'],
    [at(11, 59), 'Good morning'],
    [at(12), 'Good afternoon'],
    [at(17, 59), 'Good afternoon'],
    [at(18), 'Good evening'],
    [at(23, 59), 'Good evening'],
  ])('at %s says %s', (time, greeting) => {
    expect(greetingFor(time)).toBe(greeting);
  });
});
