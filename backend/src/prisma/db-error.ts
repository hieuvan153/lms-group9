import { ApiError, ruleRefused } from '../common/api-error.js';
import { RULE_MESSAGES } from './rule-messages.js';

// Observed with Prisma 7.10.1 and PostgreSQL 18:
// P2039 / 23514: adapter cause starts with [membership_exclusive].
// P2002 / 23505: adapter cause identifies uq_users_email in constraint.index.
// P2039 / 23514: adapter message names "ck_academic_terms_dates".
// P2003 / 23503: adapter cause identifies classes_course_id_fkey in constraint.index.
// COMMIT: a bare DriverAdapterError cause starts with [enrollments_history_in_sync].
// P2039 / P2010 / 22021: a text that holds U+0000 (NUL).
function asRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : undefined;
}

/** The PostgreSQL error inside a Prisma error, and its SQLSTATE. */
function databaseCauseOf(error: unknown) {
  const outer = asRecord(error);
  const meta = asRecord(outer?.meta);
  const adapterCause = asRecord(asRecord(meta?.driverAdapterError)?.cause);
  const details =
    adapterCause ??
    (outer?.name === 'DriverAdapterError' ? asRecord(outer.cause) : undefined) ??
    (outer?.code === 'P2010' ? meta : outer);
  const sqlState = details?.originalCode ?? details?.code;
  return { details, sqlState: typeof sqlState === 'string' ? sqlState : undefined };
}

export function ruleIdOf(error: unknown): string | undefined {
  const { details, sqlState } = databaseCauseOf(error);
  if (!sqlState || !/^23[A-Z0-9]{3}$/.test(sqlState)) return undefined;

  const messageValue = details?.originalMessage ?? details?.message;
  const message = typeof messageValue === 'string' ? messageValue : '';
  const constraint = details?.constraint;
  const index = typeof constraint === 'string' ? constraint : asRecord(constraint)?.index;

  return (
    /^\[([a-z_][a-z_0-9]*)\]/i.exec(message)?.[1] ??
    (typeof index === 'string' && index ? index : undefined) ??
    /\bconstraint\s+"([^"]+)"/i.exec(message)?.[1]
  );
}

export function toApiError(error: unknown) {
  // 22021: PostgreSQL text cannot hold U+0000, which JSON and query strings can carry.
  if (databaseCauseOf(error).sqlState === '22021') {
    return new ApiError(400, 'validation_failed', 'A text cannot contain the NUL character.');
  }
  const ruleId = ruleIdOf(error);
  if (!ruleId) return undefined;
  const message = Object.hasOwn(RULE_MESSAGES, ruleId)
    ? RULE_MESSAGES[ruleId]
    : `The change was refused by rule "${ruleId}".`;
  return ruleRefused(ruleId, message);
}
