import { describe, expect, it } from '@jest/globals';
import { ruleIdOf, toApiError } from './db-error.js';

function wrapped(cause: unknown) {
  return { meta: { driverAdapterError: { cause } } };
}

describe('ruleIdOf', () => {
  it.each([
    [
      'membership_exclusive',
      wrapped({ originalCode: '23514', originalMessage: '[membership_exclusive] Rule refused' }),
    ],
    ['uq_users_email', wrapped({ originalCode: '23505', constraint: { index: 'uq_users_email' } })],
    [
      'ck_academic_terms_dates',
      wrapped({
        originalCode: '23514',
        originalMessage: 'new row violates check constraint "ck_academic_terms_dates"',
      }),
    ],
    [
      'classes_course_id_fkey',
      wrapped({
        originalCode: '23503',
        constraint: { index: 'classes_course_id_fkey' },
      }),
    ],
    [
      'enrollments_history_in_sync',
      {
        name: 'DriverAdapterError',
        cause: {
          originalCode: '23514',
          originalMessage: '[enrollments_history_in_sync] Rule refused',
        },
      },
    ],
  ])('extracts %s from the observed PostgreSQL error shape', (ruleId, error) => {
    expect(ruleIdOf(error)).toBe(ruleId);
  });

  it('prefers the rule prefix over a constraint identifier', () => {
    expect(
      ruleIdOf({
        code: '23514',
        message: '[membership_exclusive] Rule refused',
        constraint: 'other_constraint',
      }),
    ).toBe('membership_exclusive');
  });

  it('accepts a named PostgreSQL constraint reported by a Prisma raw query', () => {
    expect(
      ruleIdOf({
        code: 'P2010',
        meta: { code: '23505', message: 'violates unique constraint "uq_users_email"' },
      }),
    ).toBe('uq_users_email');
  });

  it('ignores non-database errors and errors without a named constraint', () => {
    expect(ruleIdOf(new Error('[membership_exclusive] Ordinary error'))).toBeUndefined();
    expect(
      ruleIdOf(
        wrapped({
          originalCode: '42P01',
          originalMessage: 'relation does not exist',
        }),
      ),
    ).toBeUndefined();
    expect(
      ruleIdOf(
        wrapped({
          originalCode: '23502',
          constraint: { fields: ['email'] },
        }),
      ),
    ).toBeUndefined();
  });
});

describe('ruleIdOf: concurrent_change (feature 010, T002)', () => {
  it.each([
    [
      'a deadlock (40P01)',
      wrapped({ originalCode: '40P01', originalMessage: 'deadlock detected' }),
    ],
    [
      'a serialization failure (40001)',
      wrapped({ originalCode: '40001', originalMessage: 'could not serialize access' }),
    ],
    [
      'a deadlock reported by a raw query',
      { code: 'P2010', meta: { code: '40P01', message: 'deadlock detected' } },
    ],
    [
      'an interactive transaction that ran past its limit (P2028)',
      { code: 'P2028', message: 'Transaction API error: Transaction already closed.' },
    ],
  ])('maps %s to concurrent_change, never to result_changed', (_name, error) => {
    expect(ruleIdOf(error)).toBe('concurrent_change');
    expect(ruleIdOf(error)).not.toBe('result_changed');
  });

  it('answers a deadlock with 409 concurrent_change and the message of plan.md', () => {
    const result = toApiError(wrapped({ originalCode: '40P01', originalMessage: 'deadlock' }));
    expect(result?.getStatus()).toBe(409);
    expect(result?.code).toBe('concurrent_change');
    expect(result?.message).toBe(
      'Another change was saved at the same moment. Reload the page and try again.',
    );
  });

  it('leaves other SQLSTATE classes and other Prisma codes unmapped', () => {
    expect(ruleIdOf(wrapped({ originalCode: '40002', originalMessage: 'other' }))).toBeUndefined();
    expect(ruleIdOf({ code: 'P2025', message: 'Record not found' })).toBeUndefined();
  });
});

describe('toApiError', () => {
  it('returns an English 409 message for a known rule', () => {
    const result = toApiError({ code: '23505', constraint: 'uq_users_email' });
    expect(result?.getStatus()).toBe(409);
    expect(result?.code).toBe('uq_users_email');
    expect(result?.message).toBe('This email address is already in use.');
  });

  it('uses a safe fallback for an unknown named constraint', () => {
    const result = toApiError({
      code: '23514',
      constraint: 'example_rule',
      message: 'Private detail',
    });
    expect(result?.message).toBe('The change was refused by rule "example_rule".');
    expect(toApiError(new Error('Ordinary error'))).toBeUndefined();
  });

  it('returns 400 validation_failed for a text that holds the NUL character (SQLSTATE 22021)', () => {
    const result = toApiError(
      wrapped({
        originalCode: '22021',
        originalMessage: 'invalid byte sequence for encoding "UTF8": 0x00',
      }),
    );
    expect(result?.getStatus()).toBe(400);
    expect(result?.code).toBe('validation_failed');
    expect(result?.message).toBe('A text cannot contain the NUL character.');
    expect(ruleIdOf(wrapped({ originalCode: '22021' }))).toBeUndefined();
  });
});
