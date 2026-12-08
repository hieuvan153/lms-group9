/*
 * The results lock of an assessment (plan.md D4; specs/010 plan.md "Lock order")
 * -------------------------------------------------------------------------------
 * Every operation that creates a result version or publishes the results of an assessment takes
 * this transaction lock first, so that a publication, a regrading and an accepted review of the
 * same assessment run one after the other. It ends with the transaction. The id is cast to
 * `uuid` before it is hashed, so one assessment always gives one key, however its id is written.
 * The two-key form never meets the one-key advisory lock of `users.service.ts`.
 */
import type { Prisma } from '../generated/prisma/client.js';

export const RESULTS_LOCK_SPACE = 20_090;

export async function lockAssessmentResults(
  tx: Pick<Prisma.TransactionClient, '$executeRaw'>,
  assessmentId: string,
): Promise<void> {
  await tx.$executeRaw`
    SELECT pg_advisory_xact_lock(${RESULTS_LOCK_SPACE}::int, hashtext(${assessmentId}::uuid::text))`;
}
