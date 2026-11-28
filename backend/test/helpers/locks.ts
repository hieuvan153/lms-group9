/*
 * Feature 007: forcing the order of two statements in a test. `holdTransaction` runs some work
 * in a transaction and keeps it open, so that its row locks stay; `waitForLockWaiters` waits
 * until another statement of the database waits for a lock, so that the test knows a request
 * has reached the statement that must wait.
 */
import type { Prisma } from '../../src/generated/prisma/client.js';
import type { PrismaService } from '../../src/prisma/prisma.service.js';

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Runs `work` in a transaction that stays open until `commit` is called. */
export async function holdTransaction<T>(
  prisma: PrismaService,
  work: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<{ value: T; commit: () => Promise<void> }> {
  let release!: () => void;
  const released = new Promise<void>((resolve) => (release = resolve));
  let done!: (value: T) => void;
  const ready = new Promise<T>((resolve) => (done = resolve));
  const transaction = prisma.$transaction(
    async (tx) => {
      done(await work(tx));
      await released;
    },
    { timeout: 20_000 },
  );
  const value = await Promise.race([ready, transaction.then(() => ready)]);
  return {
    value,
    commit: async () => {
      release();
      await transaction;
    },
  };
}

/** Waits until at least `count` statements of the current database wait for a lock. */
export async function waitForLockWaiters(
  db: Pick<Prisma.TransactionClient, '$queryRaw'>,
  count = 1,
  timeoutMs = 5000,
): Promise<void> {
  const until = Date.now() + timeoutMs;
  for (;;) {
    const [{ waiting }] = await db.$queryRaw<{ waiting: number }[]>`
      SELECT count(*)::int AS waiting FROM pg_stat_activity
       WHERE datname = current_database() AND wait_event_type = 'Lock'`;
    if (waiting >= count) return;
    if (Date.now() > until) {
      throw new Error(`No statement waits for a lock after ${timeoutMs} ms.`);
    }
    await pause(20);
  }
}
