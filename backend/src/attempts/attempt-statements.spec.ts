import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import pg from 'pg';
import {
  createAttempt,
  createClass,
  createEnrollment,
  createPublishedAssessment,
  createResponse,
  createUser,
} from '../../test/helpers/factories.js';
import { holdTransaction, waitForLockWaiters } from '../../test/helpers/locks.js';
import type { Prisma } from '../generated/prisma/client.js';
import { ruleIdOf } from '../prisma/db-error.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  cancelForCancelledAssessment,
  finalizeAttempt,
  finalizeOverdue,
  insertAttempt,
  replaceResponseOptions,
  upsertResponse,
} from './attempt-statements.js';

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const MINUTE = 60_000;

/** The five statements of plan.md D3 to D6 and D11 against the real database. */
describe('attempt statements', () => {
  const prisma = new PrismaService(new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }));
  let adminId: string;
  let classId: string;

  beforeAll(async () => {
    await prisma.$connect();
    adminId = (await createUser(prisma, { roles: ['ADMIN'] })).id;
    classId = (await createClass(prisma, { status: 'active', createdBy: adminId })).id;
  });
  afterAll(() => prisma.$disconnect());

  const enroll = async () => {
    const student = await createUser(prisma, { roles: ['STUDENT'], grantedBy: adminId });
    return createEnrollment(prisma, { classId, studentId: student.id, approvedBy: adminId });
  };
  const refusal = async (work: Promise<unknown>) => {
    try {
      await work;
    } catch (error) {
      return ruleIdOf(error);
    }
    return 'not refused';
  };
  const statusOf = async (attemptId: string) =>
    (await prisma.attempts.findUniqueOrThrow({ where: { id: attemptId } })).status;

  describe('S1 insertAttempt', () => {
    it('AC-007-US1-01 numbers the attempts 1, 2 and lets the database set the start and the deadline', async () => {
      const enrollment = await enroll();
      const assessment = await createPublishedAssessment(prisma, { classId, maxAttempts: 3 });
      const [{ now }] = await prisma.$queryRaw<{ now: Date }[]>`SELECT now()`;

      const first = await insertAttempt(prisma, enrollment.id, assessment.id);
      expect(first).toMatchObject({ attempt_no: 1, status: 'in_progress' });
      expect(Math.abs(first.started_at.getTime() - now.getTime())).toBeLessThan(5000);
      expect(first.deadline_at.getTime() - first.started_at.getTime()).toBe(20 * MINUTE);

      await finalizeAttempt(prisma, first.id);
      const second = await insertAttempt(prisma, enrollment.id, assessment.id);
      expect(second.attempt_no).toBe(2);
    });

    it('AC-007-US1-02 the deadline is the closing time when the assessment closes before the duration ends', async () => {
      const enrollment = await enroll();
      const assessment = await createPublishedAssessment(prisma, { classId, closeInSeconds: 600 });
      const attempt = await insertAttempt(prisma, enrollment.id, assessment.id);
      expect(attempt.deadline_at).toEqual(assessment.close_at);
      expect(attempt.deadline_at.getTime() - attempt.started_at.getTime()).toBeLessThan(
        10 * MINUTE,
      );
    });

    it('AC-007-US1-14 a start time sent by the caller is ignored', async () => {
      const enrollment = await enroll();
      const assessment = await createPublishedAssessment(prisma, { classId });
      const [row] = await prisma.$queryRaw<{ started_at: Date; deadline_at: Date }[]>`
        INSERT INTO attempts (enrollment_id, assessment_id, attempt_no, started_at, deadline_at)
        VALUES (${enrollment.id}::uuid, ${assessment.id}::uuid, 1,
                '2000-01-01T00:00:00Z', '2000-01-01T05:00:00Z')
        RETURNING started_at, deadline_at`;
      expect(row.started_at.getFullYear()).toBeGreaterThan(2000);
      expect(row.deadline_at.getTime() - row.started_at.getTime()).toBe(20 * MINUTE);
    });

    it('AC-007-US1-07 two starts at once: the second waits for the first and is refused by a unique index', async () => {
      const enrollment = await enroll();
      const assessment = await createPublishedAssessment(prisma, { classId, maxAttempts: 3 });
      const held = await holdTransaction(prisma, (tx) =>
        insertAttempt(tx, enrollment.id, assessment.id),
      );
      const second = refusal(insertAttempt(prisma, enrollment.id, assessment.id));
      await waitForLockWaiters(prisma);
      await held.commit();
      expect(['uq_attempts_one_active', 'uq_attempts_no']).toContain(await second);
      const rows = await prisma.attempts.findMany({
        where: { enrollment_id: enrollment.id, assessment_id: assessment.id },
      });
      expect(rows.map(({ id }) => id)).toEqual([held.value.id]);
    });

    it('AC-007-US1-07 ruleIdOf reads uq_attempts_one_active and attempts_limit from a raw statement', async () => {
      const enrollment = await enroll();
      const open = await createPublishedAssessment(prisma, { classId, maxAttempts: 3 });
      await insertAttempt(prisma, enrollment.id, open.id);
      expect(await refusal(insertAttempt(prisma, enrollment.id, open.id))).toBe(
        'uq_attempts_one_active',
      );

      const single = await createPublishedAssessment(prisma, { classId, maxAttempts: 1 });
      const used = await insertAttempt(prisma, enrollment.id, single.id);
      await finalizeAttempt(prisma, used.id);
      expect(await refusal(insertAttempt(prisma, enrollment.id, single.id))).toBe('attempts_limit');
    });
  });

  describe('S2 upsertResponse', () => {
    it('AC-007-US2-05 stores a higher revision and ignores an equal or lower one without an error', async () => {
      const enrollment = await enroll();
      const assessment = await createPublishedAssessment(prisma, { classId });
      const attempt = await createAttempt(prisma, {
        enrollmentId: enrollment.id,
        assessmentId: assessment.id,
      });
      const item = assessment.assessment_items[0];
      const [a, b] = item.question_versions.question_options;
      const save = (selectedOptionId: string | null, revision: number) =>
        upsertResponse(
          prisma,
          attempt.id,
          item.id,
          { selectedOptionId, textAnswer: null },
          revision,
        );

      const first = await save(a.id, 1);
      expect(first).toMatchObject({ selected_option_id: a.id, text_answer: null, revision: 1 });
      const [{ now }] = await prisma.$queryRaw<{ now: Date }[]>`SELECT now()`;
      expect(Math.abs(first!.saved_at.getTime() - now.getTime())).toBeLessThan(5000);

      expect(await save(b.id, 3)).toMatchObject({ selected_option_id: b.id, revision: 3 });
      await expect(save(a.id, 3)).resolves.toBeUndefined();
      await expect(save(a.id, 2)).resolves.toBeUndefined();
      const stored = await prisma.responses.findUniqueOrThrow({
        where: {
          attempt_id_assessment_item_id: { attempt_id: attempt.id, assessment_item_id: item.id },
        },
      });
      expect(stored).toMatchObject({ selected_option_id: b.id, revision: 3 });
    });

    it('AC-007-US2-07 an unanswered save with a higher revision clears both answer columns', async () => {
      const enrollment = await enroll();
      const assessment = await createPublishedAssessment(prisma, { classId });
      const attempt = await createAttempt(prisma, {
        enrollmentId: enrollment.id,
        assessmentId: assessment.id,
      });
      const fillBlank = assessment.assessment_items[2];
      await upsertResponse(
        prisma,
        attempt.id,
        fillBlank.id,
        { selectedOptionId: null, textAnswer: 'scrum' },
        1,
      );
      const cleared = await upsertResponse(
        prisma,
        attempt.id,
        fillBlank.id,
        { selectedOptionId: null, textAnswer: null },
        2,
      );
      expect(cleared).toMatchObject({ selected_option_id: null, text_answer: null, revision: 2 });
    });
  });

  describe('S3 finalizeAttempt and S4 finalizeOverdue', () => {
    let early: { id: string };
    let overdue: { id: string };
    let overdueOfCancelled: { id: string };
    let overdueLocked: { id: string };
    let running: { id: string };

    beforeAll(async () => {
      const short = await createPublishedAssessment(prisma, { classId, closeInSeconds: 2 });
      const cancelled = await createPublishedAssessment(prisma, { classId, closeInSeconds: 2 });
      const long = await createPublishedAssessment(prisma, { classId });
      const start = async (assessmentId: string) =>
        createAttempt(prisma, { enrollmentId: (await enroll()).id, assessmentId });
      early = await start(long.id);
      overdue = await start(short.id);
      overdueLocked = await start(short.id);
      overdueOfCancelled = await start(cancelled.id);
      running = await start(long.id);
      await prisma.$executeRaw`UPDATE assessments SET status = 'cancelled' WHERE id = ${cancelled.id}::uuid`;
      await pause(2100);
    }, 30_000);

    it('AC-007-US3-02 S3 finalizes an attempt once as submitted before its deadline and sets finalized_at', async () => {
      const row = await finalizeAttempt(prisma, early.id);
      expect(row).toMatchObject({ id: early.id, status: 'submitted', attempt_no: 1 });
      expect(row!.finalized_at).toBeInstanceOf(Date);
      await expect(finalizeAttempt(prisma, early.id)).resolves.toBeUndefined();
      const stored = await prisma.attempts.findUniqueOrThrow({ where: { id: early.id } });
      expect(stored.finalized_at).toEqual(row!.finalized_at);
    });

    it('AC-007-US3-04 S4 skips a locked row, leaves running attempts and cancelled assessments alone, and finalizes the overdue', async () => {
      let release!: () => void;
      const held = new Promise<void>((resolve) => (release = resolve));
      let lockTaken!: () => void;
      const locked = new Promise<void>((resolve) => (lockTaken = resolve));
      const holder = prisma.$transaction(
        async (tx) => {
          await tx.$queryRaw`SELECT id FROM attempts WHERE id = ${overdueLocked.id}::uuid FOR UPDATE`;
          lockTaken();
          await held;
        },
        { timeout: 20_000 },
      );
      await locked;
      const rows = await finalizeOverdue(prisma, 200);
      release();
      await holder;

      const ids = rows.map((row) => row.id);
      expect(ids).toContain(overdue.id);
      expect(ids).not.toContain(overdueLocked.id);
      expect(ids).not.toContain(overdueOfCancelled.id);
      expect(ids).not.toContain(running.id);
      expect(rows.find((row) => row.id === overdue.id)).toMatchObject({ status: 'auto_submitted' });
      expect(await statusOf(overdueLocked.id)).toBe('in_progress');
      expect(await statusOf(overdueOfCancelled.id)).toBe('in_progress');
      expect(await statusOf(running.id)).toBe('in_progress');
      expect((await finalizeOverdue(prisma, 200)).map((row) => row.id)).toContain(overdueLocked.id);
    });

    it('AC-007-US3-03 S3 records a submission after the deadline as auto_submitted', async () => {
      const short = await createPublishedAssessment(prisma, { classId, closeInSeconds: 2 });
      const attempt = await createAttempt(prisma, {
        enrollmentId: (await enroll()).id,
        assessmentId: short.id,
      });
      await pause(2100);
      expect(await finalizeAttempt(prisma, attempt.id)).toMatchObject({
        status: 'auto_submitted',
      });
    }, 30_000);
  });

  describe('S5 cancelForCancelledAssessment', () => {
    const cancelledAssessment = async () => {
      const assessment = await createPublishedAssessment(prisma, { classId });
      const start = async () =>
        createAttempt(prisma, { enrollmentId: (await enroll()).id, assessmentId: assessment.id });
      const attempts = { one: await start(), two: await start(), submitted: await start() };
      await finalizeAttempt(prisma, attempts.submitted.id);
      await prisma.$executeRaw`UPDATE assessments SET status = 'cancelled' WHERE id = ${assessment.id}::uuid`;
      return { assessment, ...attempts };
    };

    it('AC-007-US3-12 with one attempt id: cancels that attempt in progress only, once, and keeps its answers', async () => {
      const { assessment, one, two } = await cancelledAssessment();
      const item = assessment.assessment_items[0];
      const option = item.question_versions.question_options[0].id;
      await createResponse(prisma, {
        attemptId: one.id,
        itemId: item.id,
        answer: { selectedOptionId: option },
      });

      expect(await cancelForCancelledAssessment(prisma, one.id)).toEqual([{ id: one.id }]);
      const cancelled = await prisma.attempts.findUniqueOrThrow({ where: { id: one.id } });
      expect(cancelled.status).toBe('cancelled');
      expect(cancelled.finalized_at).toBeInstanceOf(Date);
      expect(await statusOf(two.id)).toBe('in_progress');
      await expect(cancelForCancelledAssessment(prisma, one.id)).resolves.toEqual([]);

      expect(await prisma.responses.count({ where: { attempt_id: one.id } })).toBe(1);
      expect(
        await refusal(
          upsertResponse(
            prisma,
            one.id,
            item.id,
            { selectedOptionId: option, textAnswer: null },
            2,
          ),
        ),
      ).toBe('responses_attempt_open');
    });

    it('AC-007-US3-14 with NULL: cancels every attempt in progress of cancelled assessments, and nothing else', async () => {
      const first = await cancelledAssessment();
      const second = await cancelledAssessment();
      const published = await createPublishedAssessment(prisma, { classId });
      const running = await createAttempt(prisma, {
        enrollmentId: (await enroll()).id,
        assessmentId: published.id,
      });
      const overdue = await createPublishedAssessment(prisma, { classId, closeInSeconds: 2 });
      const autoSubmitted = await createAttempt(prisma, {
        enrollmentId: (await enroll()).id,
        assessmentId: overdue.id,
      });
      await pause(2100);
      await finalizeAttempt(prisma, autoSubmitted.id);
      await prisma.$executeRaw`UPDATE assessments SET status = 'cancelled' WHERE id = ${overdue.id}::uuid`;

      const ids = (await cancelForCancelledAssessment(prisma, null)).map(({ id }) => id);
      expect(ids).toEqual(
        expect.arrayContaining([first.one.id, first.two.id, second.one.id, second.two.id]),
      );
      for (const id of [first.submitted.id, second.submitted.id, running.id, autoSubmitted.id]) {
        expect(ids).not.toContain(id);
      }
      expect(await statusOf(first.submitted.id)).toBe('submitted');
      expect(await statusOf(autoSubmitted.id)).toBe('auto_submitted');
      expect(await statusOf(running.id)).toBe('in_progress');
      await expect(cancelForCancelledAssessment(prisma, null)).resolves.toEqual([]);
    }, 30_000);
  });

  describe('S6 replaceResponseOptions', () => {
    it('AC-007-US2-14 makes the ticked options of one answer equal to the set', async () => {
      const assessment = await createPublishedAssessment(prisma, {
        classId,
        multipleChoiceItem: true,
      });
      const attempt = await createAttempt(prisma, {
        enrollmentId: (await enroll()).id,
        assessmentId: assessment.id,
      });
      const item = assessment.assessment_items.find(
        ({ question_versions }) => question_versions.question_type === 'multiple_choice',
      )!;
      const [a, b, c] = item.question_versions.question_options.map(({ id }) => id);
      const ticked = async () =>
        (
          await prisma.response_options.findMany({
            where: { attempt_id: attempt.id, assessment_item_id: item.id },
            select: { option_id: true },
          })
        )
          .map(({ option_id }) => option_id)
          .sort();
      await upsertResponse(
        prisma,
        attempt.id,
        item.id,
        { selectedOptionId: null, textAnswer: null },
        1,
      );

      await replaceResponseOptions(prisma, attempt.id, item.id, [a, b]);
      expect(await ticked()).toEqual([a, b].sort());
      await replaceResponseOptions(prisma, attempt.id, item.id, [a, b]);
      expect(await ticked()).toEqual([a, b].sort());
      await replaceResponseOptions(prisma, attempt.id, item.id, [c]);
      expect(await ticked()).toEqual([c]);
      await replaceResponseOptions(prisma, attempt.id, item.id, []);
      expect(await ticked()).toEqual([]);
    });
  });

  /*
   * At the deadline, to the microsecond (C16: no grace period; R8; S3 and S4). Every statement of
   * one simple-query message shares statement_timestamp(), so a fixture statement can set the
   * deadline of an attempt to the very time at which the next statement of the same message runs
   * the real SQL of this file. The fixture bypasses attempts_deadline_locked with
   * session_replication_role, for its own statement only (test database, superuser).
   */
  describe('at the deadline, to the microsecond', () => {
    const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
    beforeAll(() => client.connect());
    afterAll(() => client.end());

    const literal = (value: unknown) => {
      if (value === null || value === undefined) return 'NULL';
      if (typeof value === 'number') return String(value);
      if (typeof value === 'string') return client.escapeLiteral(value);
      throw new Error(`No SQL literal for ${typeof value}`);
    };
    const setDeadline = (attemptId: string, offsetSeconds: number) => `
      SET LOCAL session_replication_role = replica;
      UPDATE attempts SET deadline_at = statement_timestamp() + make_interval(secs => ${offsetSeconds})
       WHERE id = ${literal(attemptId)};
      SET LOCAL session_replication_role = origin;`;
    /** A client whose `$queryRaw` sends `before`, the statement and `after` as one message. */
    const inMessage = (before: string, after: string, extra: { results?: pg.QueryResult[] }) =>
      ({
        $queryRaw: async (strings: TemplateStringsArray, ...values: unknown[]) => {
          const statement = strings.reduce(
            (text, part, i) => text + part + (i < values.length ? literal(values[i]) : ''),
            '',
          );
          const statementIndex = before.split(';').filter((part) => part.trim()).length;
          try {
            const results = (await client.query(
              `${before} ${statement}; ${after}`,
            )) as unknown as pg.QueryResult[];
            extra.results = results;
            return results[statementIndex].rows;
          } catch (error) {
            await client.query('ROLLBACK');
            throw error;
          }
        },
      }) as unknown as Pick<Prisma.TransactionClient, '$queryRaw'>;
    /**
     * Runs `statement` in one message right after the deadline of the attempt was set to the
     * message's time plus `offsetSeconds`; `sameTime` proves the statement ran at that time.
     */
    const atDeadline = async <T>(
      attemptId: string,
      offsetSeconds: number,
      statement: (db: Pick<Prisma.TransactionClient, '$queryRaw'>) => Promise<T>,
    ) => {
      const extra: { results?: pg.QueryResult[] } = {};
      const before = `BEGIN; ${setDeadline(attemptId, offsetSeconds)} SELECT statement_timestamp()::text AS at;`;
      const after = `SELECT statement_timestamp()::text AS at,
                            deadline_at = statement_timestamp() + make_interval(secs => ${offsetSeconds}) AS fixed
                       FROM attempts WHERE id = ${literal(attemptId)}; COMMIT;`;
      const value = await statement(inMessage(before, after, extra));
      const results = extra.results!;
      const [first] = results[4].rows as { at: string }[];
      const [last] = results[6].rows as { at: string; fixed: boolean }[];
      return { value, sameTime: first.at === last.at && last.fixed };
    };
    const freshAttempt = async () => {
      const assessment = await createPublishedAssessment(prisma, { classId });
      const attempt = await createAttempt(prisma, {
        enrollmentId: (await enroll()).id,
        assessmentId: assessment.id,
      });
      const [item] = assessment.assessment_items;
      const answer = {
        selectedOptionId: item.question_versions.question_options[0].id,
        textAnswer: null,
      };
      return { attempt, item, answer };
    };
    const MICROSECOND = 0.000001;

    it('AC-007-US2-04 a save exactly at the deadline is stored; one microsecond later it is refused', async () => {
      const onTime = await freshAttempt();
      const saved = await atDeadline(onTime.attempt.id, 0, (db) =>
        upsertResponse(db, onTime.attempt.id, onTime.item.id, onTime.answer, 1),
      );
      expect(saved.sameTime).toBe(true);
      expect(saved.value).toMatchObject({ revision: 1 });

      const late = await freshAttempt();
      const refused = await refusal(
        atDeadline(late.attempt.id, -MICROSECOND, (db) =>
          upsertResponse(db, late.attempt.id, late.item.id, late.answer, 1),
        ),
      );
      expect(refused).toBe('responses_attempt_open');
      expect(await prisma.responses.count({ where: { attempt_id: late.attempt.id } })).toBe(0);
    });

    it('AC-007-US3-03 S3 exactly at the deadline is auto_submitted; one microsecond before it is submitted', async () => {
      const atTime = await freshAttempt();
      const automatic = await atDeadline(atTime.attempt.id, 0, (db) =>
        finalizeAttempt(db, atTime.attempt.id),
      );
      expect(automatic.sameTime).toBe(true);
      expect(automatic.value).toMatchObject({ status: 'auto_submitted' });

      const early = await freshAttempt();
      const manual = await atDeadline(early.attempt.id, MICROSECOND, (db) =>
        finalizeAttempt(db, early.attempt.id),
      );
      expect(manual.sameTime).toBe(true);
      expect(manual.value).toMatchObject({ status: 'submitted' });
    });

    it('AC-007-US3-04 S4 leaves an attempt alone at its deadline and takes it one microsecond after', async () => {
      const atTime = await freshAttempt();
      const left = await atDeadline(atTime.attempt.id, 0, (db) => finalizeOverdue(db, 200));
      expect(left.sameTime).toBe(true);
      expect(left.value.map(({ id }) => id)).not.toContain(atTime.attempt.id);
      expect(await statusOf(atTime.attempt.id)).toBe('in_progress');

      const after = await freshAttempt();
      const taken = await atDeadline(after.attempt.id, -MICROSECOND, (db) =>
        finalizeOverdue(db, 200),
      );
      expect(taken.value.map(({ id }) => id)).toContain(after.attempt.id);
    });

    it('AC-007-US3-06 a save that holds the attempt when the deadline passes is not overtaken by the job', async () => {
      const { attempt, item, answer } = await freshAttempt();
      await client.query(`BEGIN; ${setDeadline(attempt.id, 0.5)} COMMIT;`);
      const held = inMessage('BEGIN;', '', {});
      await upsertResponse(held, attempt.id, item.id, answer, 1);
      await pause(600);
      expect((await finalizeOverdue(prisma, 200)).map(({ id }) => id)).not.toContain(attempt.id);
      await client.query('COMMIT');
      const [finalized] = (await finalizeOverdue(prisma, 200)).filter(
        ({ id }) => id === attempt.id,
      );
      expect(finalized).toMatchObject({ status: 'auto_submitted' });
      const stored = await prisma.responses.findFirstOrThrow({ where: { attempt_id: attempt.id } });
      expect(stored.saved_at.getTime()).toBeLessThanOrEqual(finalized.finalized_at.getTime());
    });
  });
});
