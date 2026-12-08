import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { createTestApp } from '../../test/helpers/app.js';
import { DbClock } from './db-clock.js';
import { PrismaService } from './prisma.service.js';

describe('DbClock', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('returns the PostgreSQL time', async () => {
    const [row] = await app.get(PrismaService).$queryRaw<{ now: Date }[]>`SELECT now()`;
    const now = await app.get(DbClock).now();

    expect(Math.abs(now.getTime() - row.now.getTime())).toBeLessThan(2000);
  });

  it('inside a transaction reads the time of its own statement, after a wait, not of the transaction start', async () => {
    const prisma = app.get(PrismaService);
    const clock = app.get(DbClock);

    const { started, read } = await prisma.$transaction(async (tx) => {
      const [{ now: started }] = await tx.$queryRaw<{ now: Date }[]>`SELECT now()`;
      await tx.$executeRaw`SELECT pg_sleep(0.3)`;
      return { started, read: await clock.now(tx) };
    });

    expect(read.getTime() - started.getTime()).toBeGreaterThanOrEqual(250);
  });

  it('can be replaced by a fixed clock in API tests', async () => {
    const fixed = new Date('2026-01-01T00:00:00Z');
    const app = await createTestApp((builder) => {
      builder.overrideProvider(DbClock).useValue({ now: async () => fixed });
    });
    try {
      await expect(app.get(DbClock).now()).resolves.toBe(fixed);
    } finally {
      await app.close();
    }
  });
});
