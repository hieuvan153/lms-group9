import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import pg from 'pg';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { createResultsClass, submittedWithResult, type ResultsClass } from './helpers.js';

/** More requests than the 10 connections of the pool (the default of the pg pool). */
const REQUESTS = 12;
/** Time for the requests to fill the pool: each holds a connection while it waits for the row. */
const QUEUE_MS = 1000;
/** Far below the 30 seconds after which a transaction that waits for a connection fails. */
const QUICK_MS = 15_000;

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * A request that runs a check through the pool while it holds a transaction connection needs
 * a second connection. With the pool full of such requests nothing can finish, and after 30
 * seconds the requests fail. The class row is held by a connection that is not of the pool, so
 * that the requests fill the pool while they wait inside their transactions, then it is
 * released.
 */
describe('publishing and releasing many assessments of one class at once (feature 009)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: SignedIn;
  let cls: ResultsClass;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    admin = await loginAs(app, 'admin@lms.test');
    cls = await createResultsClass(app, prisma, admin);
  }, 60_000);
  afterAll(() => app.close());

  /** Published assessments of the class, each with a student whose attempt has a result. */
  const assessments = async (count: number) => {
    const ids: string[] = [];
    for (let i = 0; i < count; i += 1) {
      const assessment = await cls.exam.publish();
      const student = await cls.student();
      await submittedWithResult(prisma, {
        assessmentId: assessment.id,
        enrollmentId: student.enrollment.id,
        marks: [2, 0, 0],
      });
      ids.push(assessment.id);
    }
    return ids;
  };

  /**
   * Waits until `count` statements wait for a lock. The poll runs on the connection that is not
   * of the pool: with the pool in use by the waiting requests, a query of the application would
   * wait with them.
   */
  const waitForWaiters = async (holder: pg.Client, count: number) => {
    const until = Date.now() + 10_000;
    for (;;) {
      const { rows } = await holder.query<{ waiting: number }>(
        `SELECT count(*)::int AS waiting FROM pg_stat_activity
          WHERE datname = current_database() AND wait_event_type = 'Lock'`,
      );
      if (rows[0].waiting >= count) return;
      if (Date.now() > until) throw new Error('The requests do not wait for the class row.');
      await pause(20);
    }
  };

  /** Posts to every path while an independent connection holds the class row, then releases it. */
  const whileClassRowHeld = async (paths: string[]) => {
    const holder = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await holder.connect();
    try {
      await holder.query('BEGIN');
      await holder.query('SELECT id FROM classes WHERE id = $1 FOR NO KEY UPDATE', [cls.klass.id]);
      const started = Date.now();
      const answers = paths.map((path) =>
        cls.responsible.session.post(path).then((answer) => ({
          status: answer.status,
          code: answer.body?.error?.code as string | undefined,
        })),
      );
      await waitForWaiters(holder, 1);
      // Let every request reach the class row or queue for a connection. A request that
      // queues for a connection gives up after 2 seconds, so the wait stays well below that.
      await pause(QUEUE_MS);
      await holder.query('COMMIT');
      const results = await Promise.all(answers);
      return { results, elapsed: Date.now() - started };
    } finally {
      await holder.end();
    }
  };

  it('AC-009-US2-01 twelve publications of different assessments of one class wait for the class row and all answer 200 (connection pool)', async () => {
    const ids = await assessments(REQUESTS);

    const { results, elapsed } = await whileClassRowHeld(
      ids.map((id) => `/api/assessments/${id}/results/publish`),
    );

    expect(results.map((r) => r.status)).toEqual(Array<number>(REQUESTS).fill(200));
    expect(elapsed).toBeLessThan(QUICK_MS);
    const published = await prisma.results.count({
      where: { attempts: { assessment_id: { in: ids } }, published_at: { not: null } },
    });
    expect(published).toBe(REQUESTS);
  }, 60_000);

  it('AC-009-US5-01 twelve releases of the responses of different assessments of one class wait for the class row and all answer 200 (connection pool)', async () => {
    const ids = await assessments(REQUESTS);

    const { results, elapsed } = await whileClassRowHeld(
      ids.map((id) => `/api/assessments/${id}/release-responses`),
    );

    expect(results.map((r) => r.status)).toEqual(Array<number>(REQUESTS).fill(200));
    expect(elapsed).toBeLessThan(QUICK_MS);
    const released = await prisma.assessments.count({
      where: { id: { in: ids }, responses_released_at: { not: null } },
    });
    expect(released).toBe(REQUESTS);
  }, 60_000);
});
