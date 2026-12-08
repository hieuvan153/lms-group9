import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { lockAssessmentResults } from '../../src/results/result-locks.js';
import { pause } from '../attempts/helpers.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { holdTransaction, waitForLockWaitersWhile } from '../helpers/locks.js';
import { codeOf, createResultsClass, type ResultsClass } from './helpers.js';
import { furtherVersion, gradedAttempt, regradeBody, versionsOf } from './regrade-helpers.js';

const WAIT_MS = 15_000;
const LIMIT = 60_000;

describe('the results lock of an assessment: publication, regrading and cancellation (feature 010)', () => {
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

  const regrade = (assessmentId: string, body: object) =>
    cls.responsible.session.post(`/api/assessments/${assessmentId}/regrades`, body);
  const publish = (assessmentId: string) =>
    cls.responsible.session.post(`/api/assessments/${assessmentId}/results/publish`);
  const cancel = (assessmentId: string) =>
    cls.responsible.session.post(`/api/assessments/${assessmentId}/cancel`, {
      reason: 'The answer key was wrong.',
    });
  const lock = (assessmentId: string) =>
    prisma.$transaction((tx) => lockAssessmentResults(tx, assessmentId), { timeout: 20_000 });

  /**
   * Sends `first` and then `second` while a test transaction holds the results lock of the
   * assessment, and releases the lock once both wait (one waiter for the first, two for both).
   */
  const inOrder = async <A, B>(
    assessmentId: string,
    first: () => Promise<A>,
    second: () => Promise<B>,
  ): Promise<[A, B]> => {
    const held = await holdTransaction(prisma, (tx) => lockAssessmentResults(tx, assessmentId));
    let one!: Promise<A>;
    let two!: Promise<B>;
    try {
      one = first();
      await waitForLockWaitersWhile(prisma, 1, [one], WAIT_MS);
      two = second();
      await waitForLockWaitersWhile(prisma, 2, [one, two], WAIT_MS);
    } finally {
      await held.commit();
    }
    return [await one, await two];
  };

  describe('the lock', () => {
    it(
      'AC-010-US3-01 a second transaction waits for the first one on the same assessment and not on another assessment (lock)',
      async () => {
        const a = await cls.exam.publish();
        const b = await cls.exam.publish();
        const held = await holdTransaction(prisma, (tx) => lockAssessmentResults(tx, a.id));
        let waited = 'not reached';
        try {
          const other = lock(b.id).then(() => 'granted');
          expect(await Promise.race([other, pause(5000).then(() => 'waited')])).toBe('granted');
          const same = lock(a.id).then(() => 'granted');
          await waitForLockWaitersWhile(prisma, 1, [same], WAIT_MS);
          waited = 'waits';
          await held.commit();
          expect(await same).toBe('granted');
        } finally {
          if (waited !== 'waits') await held.commit();
        }
        expect(waited).toBe('waits');
      },
      LIMIT,
    );

    it(
      'AC-010-US3-03 the id of the assessment in capitals and in small letters gives one key (one key per assessment)',
      async () => {
        const a = await cls.exam.publish();
        const held = await holdTransaction(prisma, (tx) => lockAssessmentResults(tx, a.id));
        let second: Promise<void> | undefined;
        try {
          second = lock(a.id.toUpperCase());
          await waitForLockWaitersWhile(prisma, 1, [second], WAIT_MS);
        } finally {
          await held.commit();
        }
        await expect(second).resolves.toBeUndefined();
      },
      LIMIT,
    );
  });

  describe('a publication and a regrading of the same assessment (feature 009 and 010)', () => {
    /** Two graded attempts of students with a session whose version 1 is not published. */
    const scenario = async () => {
      const assessment = await cls.exam.publish();
      const [, , fill] = assessment.assessment_items;
      const v2 = await furtherVersion(prisma, cls, assessment, 3, {
        accepted: ['answer', 'stand up'],
      });
      const students = [await cls.student(), await cls.student()];
      const attempts = [];
      for (const student of students) {
        attempts.push(
          await gradedAttempt(prisma, cls, assessment, {
            student,
            marks: [0, 0, 0],
            answers: [{ position: 3, text: 'stand up' }],
            publish: false,
          }),
        );
      }
      return { assessment, fill, v2, students, attempts };
    };
    type Scenario = Awaited<ReturnType<typeof scenario>>;

    /** Each student reads the total of version 2, and no current version is unpublished. */
    const expectVersion2Everywhere = async (f: Scenario) => {
      for (const [index, student] of f.students.entries()) {
        const { body } = await student.session.get('/api/me/results').expect(200);
        const own = body.data.find(
          (row: { attemptId: string }) => row.attemptId === f.attempts[index].attemptId,
        );
        expect(own).toMatchObject({ versionNo: 2, totalMarks: 2 });
        const rows = await versionsOf(prisma, f.attempts[index].attemptId);
        expect(rows.map((row) => row.version_no)).toEqual([1, 2]);
        const current = rows[rows.length - 1];
        expect(current.published_at).toBeInstanceOf(Date);
      }
    };

    it(
      'AC-010-US3-03 publication first: version 1 is published and the version 2 of the regrading is published at once (publish and regrade: publication first)',
      async () => {
        const f = await scenario();

        const [published, regraded] = await inOrder(
          f.assessment.id,
          () => publish(f.assessment.id).then((response) => response),
          () =>
            regrade(f.assessment.id, regradeBody(f.fill.id, f.v2.id)).then((response) => response),
        );

        expect(published.status).toBe(200);
        expect(published.body.data).toMatchObject({ publishedCount: 2 });
        expect(regraded.status).toBe(201);
        for (const attempt of f.attempts) {
          const [v1, v2] = await versionsOf(prisma, attempt.attemptId);
          expect(v1.published_at).toBeInstanceOf(Date);
          expect(v2.published_at).toBeInstanceOf(Date);
        }
        await expectVersion2Everywhere(f);
      },
      LIMIT,
    );

    it(
      'AC-010-US3-03 regrading first: version 2 is created unpublished and the publication then publishes version 2 (publish and regrade: regrading first)',
      async () => {
        const f = await scenario();

        const [regraded, published] = await inOrder(
          f.assessment.id,
          () =>
            regrade(f.assessment.id, regradeBody(f.fill.id, f.v2.id)).then((response) => response),
          () => publish(f.assessment.id).then((response) => response),
        );

        expect(regraded.status).toBe(201);
        expect(published.status).toBe(200);
        expect(published.body.data).toMatchObject({ publishedCount: 2 });
        for (const attempt of f.attempts) {
          const [v1, v2] = await versionsOf(prisma, attempt.attemptId);
          expect(v1.published_at).toBeNull();
          expect(v2.published_at).toBeInstanceOf(Date);
        }
        await expectVersion2Everywhere(f);
      },
      LIMIT,
    );
  });

  describe('a regrading and a cancellation of the assessment', () => {
    const scenario = async () => {
      const assessment = await cls.exam.publish();
      const [, , fill] = assessment.assessment_items;
      const v2 = await furtherVersion(prisma, cls, assessment, 3, {
        accepted: ['answer', 'stand up'],
      });
      const attempt = await gradedAttempt(prisma, cls, assessment, {
        marks: [0, 0, 0],
        answers: [{ position: 3, text: 'stand up' }],
      });
      return { assessment, fill, v2, attempt };
    };

    it(
      'AC-010-US3-01 a cancellation committed while the regrading waits makes it answer 409 assessment_not_published and nothing is written (cancelled while a regrading waits)',
      async () => {
        const f = await scenario();
        const held = await holdTransaction(
          prisma,
          (tx) =>
            tx.$executeRaw`UPDATE assessments SET status = 'cancelled' WHERE id = ${f.assessment.id}::uuid`,
        );
        let regrading!: ReturnType<typeof regrade>;
        let answer: Awaited<typeof regrading>;
        try {
          regrading = regrade(f.assessment.id, regradeBody(f.fill.id, f.v2.id));
          await waitForLockWaitersWhile(prisma, 1, [regrading], WAIT_MS);
        } finally {
          await held.commit();
          answer = await regrading;
        }

        expect(answer.status).toBe(409);
        expect(codeOf(answer)).toBe('assessment_not_published');
        await expect(
          prisma.regrade_decisions.count({
            where: { assessment_items: { assessment_id: f.assessment.id } },
          }),
        ).resolves.toBe(0);
        await expect(versionsOf(prisma, f.attempt.attemptId)).resolves.toHaveLength(1);
        await expect(
          prisma.notification_events.count({
            where: { event_type: 'result_corrected', entity_id: f.attempt.attemptId },
          }),
        ).resolves.toBe(0);
      },
      LIMIT,
    );

    it(
      'AC-010-US3-01 a regrading that holds the assessment first answers 201 and the cancellation sent after it waits and answers 200, neither 500 nor 409 concurrent_change (regrading holds first)',
      async () => {
        const f = await scenario();

        const [regraded, cancelled] = await inOrder(
          f.assessment.id,
          () =>
            regrade(f.assessment.id, regradeBody(f.fill.id, f.v2.id)).then((response) => response),
          () => cancel(f.assessment.id).then((response) => response),
        );

        expect(regraded.status).toBe(201);
        expect(cancelled.status).toBe(200);
        await expect(versionsOf(prisma, f.attempt.attemptId)).resolves.toHaveLength(2);
        await expect(
          prisma.assessments.findUniqueOrThrow({ where: { id: f.assessment.id } }),
        ).resolves.toMatchObject({ status: 'cancelled' });
      },
      LIMIT,
    );
  });
});
