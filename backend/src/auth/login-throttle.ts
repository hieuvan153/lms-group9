import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiError } from '../common/api-error.js';

interface Entry {
  failures: number;
  firstFailureAt: number;
  lockedUntil: number;
}

const PRUNE_ABOVE = 10_000;

/**
 * Failed local sign-ins per e-mail (decided 19 Nov 2026): after LOGIN_MAX_FAILURES failures
 * within LOGIN_LOCK_MINUTES, local sign-in for that e-mail is refused for LOGIN_LOCK_MINUTES,
 * even with the right password. Unknown e-mails are counted the same way, so the lock does
 * not reveal whether an account exists. Kept in memory: the API runs as one instance, and a
 * restart clears the counters.
 */
@Injectable()
export class LoginThrottle {
  readonly maxFailures: number;
  readonly lockMs: number;
  private readonly entries = new Map<string, Entry>();

  constructor(config: ConfigService) {
    this.maxFailures = config.get<number>('LOGIN_MAX_FAILURES') ?? 5;
    this.lockMs = (config.get<number>('LOGIN_LOCK_MINUTES') ?? 15) * 60_000;
  }

  /** Throws 429 `too_many_attempts` while the e-mail is locked. */
  assertAllowed(key: string, now: number = Date.now()): void {
    const entry = this.entries.get(key);
    if (!entry) return;
    if (entry.lockedUntil > now) {
      const minutes = Math.ceil((entry.lockedUntil - now) / 60_000);
      throw new ApiError(
        429,
        'too_many_attempts',
        `Too many failed sign-ins. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`,
      );
    }
    if (entry.lockedUntil > 0 || now - entry.firstFailureAt >= this.lockMs) {
      this.entries.delete(key);
    }
  }

  /**
   * Starts a password check: throws 429 while the e-mail is locked, else counts the attempt as
   * a failure now, before the slow password verification. Attempts that overlap therefore stop
   * at the limit; the caller calls `reset` when the password turns out to be right.
   */
  beginAttempt(key: string, now: number = Date.now()): void {
    this.assertAllowed(key, now);
    this.recordFailure(key, now);
  }

  recordFailure(key: string, now: number = Date.now()): void {
    const current = this.entries.get(key);
    const entry =
      current && now - current.firstFailureAt < this.lockMs
        ? { ...current, failures: current.failures + 1 }
        : { failures: 1, firstFailureAt: now, lockedUntil: 0 };
    const locked =
      entry.failures >= this.maxFailures ? { ...entry, lockedUntil: now + this.lockMs } : entry;
    this.entries.set(key, locked);
    if (this.entries.size > PRUNE_ABOVE) this.prune(now);
  }

  reset(key: string): void {
    this.entries.delete(key);
  }

  private prune(now: number): void {
    for (const [key, entry] of this.entries) {
      if (entry.lockedUntil <= now && now - entry.firstFailureAt >= this.lockMs) {
        this.entries.delete(key);
      }
    }
  }
}
