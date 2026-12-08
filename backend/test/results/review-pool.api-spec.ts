import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import pg from 'pg';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { recordException } from '../attempts/exception-helpers.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { createReviewRequest } from '../helpers/factories.js';
import { createResultsClass, type ResultsClass } from './helpers.js';
import { furtherVersion, gradedAttempt, plainStudent, regradeBody } from './regrade-helpers.js';
import { publishedAttemptOf } from './review-helpers.js';

/** More requests than the 10 connections of the pool (the default of the pg pool). */
const REQUESTS = 12;
/** Time for the requests to fill the pool: each holds a connection while it waits for the row. */
const QUEUE_MS = 1000;
/** Far below the 5 seconds after which a transaction that waits for a connection fails. */
const QUICK_MS = 4000;

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * A check that runs through the pool while its request holds a transaction connection needs a
 * second connection (feature 010 review of 9 Dec 2026, C1). With the pool full of such requests
 * nothing can finish and the requests fail. The row is held by a connection that is not of the
 * pool, so that the requests fill the pool while they wait inside their transactions.
 */
describe('review requests, decisions, regrading and exceptions at the same moment (feature 010)', () => {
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

  const waitForWaiters = async (holder: pg.Client) => {
    const until = Date.now() + 10_000;
    for (;;) {
      const { rows } = await holder.query<{ waiting: number }>(
        `SELECT count(*)::int AS waiting FROM pg_stat_activity
          WHERE datname = current_database() AND wait_event_type = 'Lock'`,
      );
      if (rows[0].waiting >= 1) return;
      if (Date.now() > until) throw new Error('The requests do not wait for the row.');
      await pause(20);
    }
  };

  /** Sends every request while an independent connection holds `table`'s row, then releases it. */
  const whileRowHeld = async (
    table: 'classes' | 'assessments',
    id: string,
    send: (() => Promise<{ status: number; body: { error?: { code?: string } } }>)[],
  ) => {
    const holder = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await holder.connect();
    try {
      await holder.query('BEGIN');
      await holder.query(`SELECT id FROM ${table} WHERE id = $1 FOR NO KEY UPDATE`, [id]);
      const started = Date.now();
      const answers = send.map((request) =>
        request().then((answer) => ({ status: answer.status, code: answer.body?.error?.code })),
      );
      await waitForWaiters(holder);
      // Let every request reach the row or queue for a connection (a request that queues for a
      // connection gives up after 2 seconds).
      await pause(QUEUE_MS);
      await holder.query('COMMIT');
      const results = await Promise.all(answers);
      return { results, elapsed: Date.now() - started };
    } finally {
      await holder.end();
    }
  };

  const allAnswer = (results: { status: number }[], status: number) =>
    expect(results.map((r) => r.status)).toEqual(Array<number>(results.length).fill(status));

  it('AC-010-US1-01 thirty students who request a review at the same moment all get 201 (connection pool)', async () => {
    const assessment = await cls.exam.publish();
    const rows = [];
    for (let i = 0; i < 30; i += 1)
      rows.push(await publishedAttemptOf(prisma, cls, { assessment }));

    const started = Date.now();
    const results = await Promise.all(
      rows.map((row) =>
        row.student.session
          .post(`/api/attempts/${row.attemptId}/review-requests`, {
            reason: 'My answer was right.',
          })
          .then((answer) => answer.status),
      ),
    );

    expect(results).toEqual(Array<number>(30).fill(201));
    expect(Date.now() - started).toBeLessThan(QUICK_MS);
  }, 60_000);

  it('AC-010-US1-01 twelve requests that wait for the assessment row all get 201 (connection pool)', async () => {
    const assessment = await cls.exam.publish();
    const rows = [];
    for (let i = 0; i < REQUESTS; i += 1) {
      rows.push(await publishedAttemptOf(prisma, cls, { assessment }));
    }

    const { results, elapsed } = await whileRowHeld(
      'assessments',
      assessment.id,
      rows.map(
        (row) => () =>
          row.student.session.post(`/api/attempts/${row.attemptId}/review-requests`, {
            reason: 'My answer was right.',
          }),
      ),
    );

    allAnswer(results, 201);
    expect(elapsed).toBeLessThan(QUICK_MS);
  }, 60_000);

  it('AC-010-US2-03 twelve rejections that wait for the class row all get 200 (connection pool)', async () => {
    const requests: string[] = [];
    for (let i = 0; i < REQUESTS; i += 1) {
      const row = await publishedAttemptOf(prisma, cls);
      requests.push((await createReviewRequest(prisma, { attemptId: row.attemptId })).id);
    }

    const { results, elapsed } = await whileRowHeld(
      'classes',
      cls.klass.id,
      requests.map(
        (id) => () =>
          cls.responsible.session.post(`/api/review-requests/${id}/decision`, {
            decision: 'rejected',
            note: 'No change is needed.',
          }),
      ),
    );

    allAnswer(results, 200);
    expect(elapsed).toBeLessThan(QUICK_MS);
  }, 60_000);

  it('AC-010-US3-02 twelve regradings of different assessments that wait for the class row all get 201 (connection pool)', async () => {
    const bodies: { assessmentId: string; body: object }[] = [];
    for (let i = 0; i < REQUESTS; i += 1) {
      const assessment = await cls.exam.publish();
      const v2 = await furtherVersion(prisma, cls, assessment, 3, {
        accepted: ['answer', 'stand up'],
      });
      await gradedAttempt(prisma, cls, assessment, {
        marks: [0, 0, 0],
        answers: [{ position: 3, text: 'stand up' }],
      });
      bodies.push({
        assessmentId: assessment.id,
        body: regradeBody(assessment.assessment_items[2].id, v2.id),
      });
    }

    const { results, elapsed } = await whileRowHeld(
      'classes',
      cls.klass.id,
      bodies.map(
        ({ assessmentId, body }) =>
          () =>
            cls.responsible.session.post(`/api/assessments/${assessmentId}/regrades`, body),
      ),
    );

    allAnswer(results, 201);
    expect(elapsed).toBeLessThan(QUICK_MS);
  }, 120_000);

  it('AC-010-US4-01 twelve exceptions for different students that wait for the class row all get 201 (connection pool)', async () => {
    const assessment = await cls.exam.publish();
    const codes: string[] = [];
    for (let i = 0; i < REQUESTS; i += 1) {
      const { user } = await plainStudent(prisma, cls);
      const profile = await prisma.student_profiles.findUniqueOrThrow({
        where: { user_id: user.id },
      });
      codes.push(profile.student_code);
    }

    const { results, elapsed } = await whileRowHeld(
      'classes',
      cls.klass.id,
      codes.map(
        (studentCode) => () =>
          recordException(cls, assessment.id, {
            type: 'time_extension',
            studentCode,
            extraMinutes: 10,
            reason: 'The student could not finish the test.',
          }),
      ),
    );

    allAnswer(results, 201);
    expect(elapsed).toBeLessThan(QUICK_MS);
  }, 60_000);
});
