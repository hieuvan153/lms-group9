import { describe, expect, it } from 'vitest';

// CI runs in UTC, where converting a UTC time to local time changes nothing, so the
// time-zone tests would pass even with the old `.slice(0, 16)` bug. Vitest therefore pins
// the tests to Vietnam time (UTC+7) in vite.config.ts.
describe('test time zone', () => {
  it('is UTC+7 wherever the tests run', () => {
    expect(new Date('2026-12-21T08:00:00.000Z').getTimezoneOffset()).toBe(-420);
    expect(new Date('2026-12-21T08:00:00.000Z').getHours()).toBe(15);
  });
});
