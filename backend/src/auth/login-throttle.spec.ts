import { describe, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import { LoginThrottle } from './login-throttle.js';

const MINUTE = 60_000;
const throttle = () => new LoginThrottle(new ConfigService({}));

describe('LoginThrottle', () => {
  it('AC-002-US1-12 locks an e-mail for 15 minutes after 5 failures', () => {
    const limit = throttle();
    const start = 1_000_000;
    for (let i = 0; i < 4; i++) limit.recordFailure('a@x.test', start + i);
    expect(() => limit.assertAllowed('a@x.test', start + 10)).not.toThrow();
    limit.recordFailure('a@x.test', start + 10);
    expect(() => limit.assertAllowed('a@x.test', start + 11)).toThrow(
      expect.objectContaining({
        code: 'too_many_attempts',
        message: expect.stringContaining('15 minutes'),
      }),
    );
    expect(() => limit.assertAllowed('b@x.test', start + 11)).not.toThrow();
    expect(() => limit.assertAllowed('a@x.test', start + 10 + 15 * MINUTE - 1)).toThrow(
      expect.objectContaining({ message: expect.stringContaining('1 minute.') }),
    );
    expect(() => limit.assertAllowed('a@x.test', start + 10 + 15 * MINUTE)).not.toThrow();
    // After the lock the count starts again.
    limit.recordFailure('a@x.test', start + 16 * MINUTE);
    expect(() => limit.assertAllowed('a@x.test', start + 16 * MINUTE)).not.toThrow();
  });

  it('counts an attempt when it begins, so attempts that overlap stop at the limit', () => {
    const limit = throttle();
    const outcomes = Array.from({ length: 7 }, () => {
      try {
        limit.beginAttempt('a@x.test', 0);
        return 'checked';
      } catch {
        return 'locked';
      }
    });
    expect(outcomes).toEqual([
      'checked',
      'checked',
      'checked',
      'checked',
      'checked',
      'locked',
      'locked',
    ]);
    // A success clears the count, as with recordFailure.
    limit.reset('a@x.test');
    expect(() => limit.beginAttempt('a@x.test', 1)).not.toThrow();
  });

  it('AC-002-US1-12 forgets failures older than the lock time and after a success', () => {
    const limit = throttle();
    for (let i = 0; i < 4; i++) limit.recordFailure('a@x.test', i);
    limit.recordFailure('a@x.test', 15 * MINUTE + 1);
    expect(() => limit.assertAllowed('a@x.test', 15 * MINUTE + 2)).not.toThrow();
    for (let i = 0; i < 4; i++) limit.recordFailure('c@x.test', i);
    limit.reset('c@x.test');
    limit.recordFailure('c@x.test', 10);
    expect(() => limit.assertAllowed('c@x.test', 11)).not.toThrow();
  });

  it('takes the limits from the settings and prunes old entries', () => {
    const limit = new LoginThrottle(
      new ConfigService({ LOGIN_MAX_FAILURES: 2, LOGIN_LOCK_MINUTES: 1 }),
    );
    limit.recordFailure('a@x.test', 0);
    limit.recordFailure('a@x.test', 1);
    expect(() => limit.assertAllowed('a@x.test', 2)).toThrow();
    for (let i = 0; i < 10_001; i++) limit.recordFailure(`u${i}@x.test`, 0);
    limit.recordFailure('late@x.test', 2 * MINUTE);
    expect(() => limit.assertAllowed('late@x.test', 2 * MINUTE)).not.toThrow();
  });
});
