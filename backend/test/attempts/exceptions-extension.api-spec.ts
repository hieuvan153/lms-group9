import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import type { Prisma } from '../../src/generated/prisma/client.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import {
  closeAssessmentWindow,
  createAssessment,
  createAttempt,
  createSubmittedAttempt,
  setEnrollmentStatus,
} from '../helpers/factories.js';
import { holdTransaction, waitForLockWaitersWhile } from '../helpers/locks.js';
import { codeOf, createResultsClass, type ResultsClass, type Student } from '../results/helpers.js';
import { pause } from './helpers.js';
import {
  exceptionAudit,
  exceptionEvents,
  linksOf,
  NOTHING,
  REASON,
  recordException,
  studentCodeOf,
  writtenBy,
} from './exception-helpers.js';

const MINUTE = 60_000;
const WAIT_MS = 15_000;
const LIMIT = 60_000;

describe('time extension (US-4.1, feature 010)', () => {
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

  const publish = (options: Parameters<ResultsClass['exam']['publish']>[0] = {}) =>
    cls.exam.publish({ durationMinutes: 30, ...options });
  const extend = async (assessmentId: string, student: Student, extraMinutes = 10, extra = {}) =>
    recordException(cls, assessmentId, {
      type: 'time_extension',
      studentCode: await studentCodeOf(prisma, student),
      extraMinutes,
      reason: REASON,
      ...extra,
    });
  const attemptOf = (attemptId: string) =>
    prisma.attempts.findUniqueOrThrow({ where: { id: attemptId } });
  const enrollmentLock = (tx: Prisma.TransactionClient, student: Student) =>
    tx.$queryRaw`SELECT id FROM enrollments WHERE id = ${student.enrollment.id}::uuid FOR NO KEY UPDATE`;

  describe('an attempt in progress and the rows written', () => {
    let assessment: Awaited<ReturnType<typeof publish>>;
    let a: Student;
    let b: Student;
    let attemptA: Awaited<ReturnType<typeof createAttempt>>;
    let response: Awaited<ReturnType<typeof extend>>;
    let exceptionId: string;

    beforeAll(async () => {
      assessment = await publish();
      a = await cls.student('A');
      b = await cls.student('B');
      attemptA = await createAttempt(prisma, {
        enrollmentId: a.enrollment.id,
        assessmentId: assessment.id,
      });
      response = await extend(assessment.id, a);
      exceptionId = response.body?.data?.id;
    }, LIMIT);

    it('AC-010-US4-01 the answer is 201 and the deadline of the attempt is exactly 10 minutes later (running)', async () => {
      expect(response.status).toBe(201);
      expect(response.body.data).toMatchObject({
        type: 'time_extension',
        student: { id: a.user.id, studentCode: await studentCodeOf(prisma, a) },
        reason: REASON,
        extraMinutes: 10,
        scorePolicy: null,
        approvedBy: { id: cls.responsible.user.id },
        attempt: { id: attemptA.id, attemptNo: 1, status: 'in_progress' },
      });
      expect(new Date(response.body.data.attempt.deadlineAt).getTime()).toBe(
        attemptA.deadline_at.getTime() + 10 * MINUTE,
      );
      expect((await attemptOf(attemptA.id)).deadline_at.getTime()).toBe(
        attemptA.deadline_at.getTime() + 10 * MINUTE,
      );
    });

    it('AC-010-US4-01 the exception row and the link row are written with the lecturer and the database time (rows)', async () => {
      expect(response.status).toBe(201);
      const row = await prisma.assessment_exceptions.findUniqueOrThrow({
        where: { id: exceptionId },
      });
      expect(row).toMatchObject({
        assessment_id: assessment.id,
        enrollment_id: a.enrollment.id,
        exception_type: 'time_extension',
        extra_minutes: 10,
        reason: REASON,
        score_policy: null,
        effective_from: null,
        effective_until: null,
        approved_by: cls.responsible.user.id,
      });
      expect(row.approved_at).toBeInstanceOf(Date);
      await expect(linksOf(prisma, assessment.id)).resolves.toEqual([
        { exception_id: exceptionId, attempt_id: attemptA.id },
      ]);
    });

    it('AC-010-US4-01 the student is notified once with the title, the class, the assessment, the type and the minutes (notification)', async () => {
      expect(response.status).toBe(201);
      const events = await exceptionEvents(prisma, [exceptionId]);
      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({
        entity_type: 'assessment_exception',
        entity_id: exceptionId,
        actor_id: cls.responsible.user.id,
      });
      expect(events[0].payload).toMatchObject({
        title: assessment.title,
        classId: cls.klass.id,
        assessmentId: assessment.id,
        exceptionType: 'time_extension',
        extraMinutes: 10,
      });
      expect(events[0].notifications.map((n) => n.recipient_id)).toEqual([a.user.id]);
    });

    it('AC-010-US4-16 one audit row assessment_exception.record with the reason as it was typed (audit)', async () => {
      expect(response.status).toBe(201);
      const rows = await exceptionAudit(prisma, [exceptionId]);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        actor_id: cls.responsible.user.id,
        entity_type: 'assessment_exception',
        reason: REASON,
        new_data: {
          exception_type: 'time_extension',
          assessment_id: assessment.id,
          enrollment_id: a.enrollment.id,
          attempt_id: attemptA.id,
          extra_minutes: 10,
        },
      });
    });

    it('AC-010-US4-02 a student without an attempt gets 201 with attempt null and no link row (no attempt)', async () => {
      const answer = await extend(assessment.id, b);

      expect(answer.status).toBe(201);
      expect(answer.body.data).toMatchObject({ type: 'time_extension', attempt: null });
      const links = await linksOf(prisma, assessment.id);
      expect(links.map((link) => link.exception_id)).not.toContain(answer.body.data.id);
    });

    it('AC-010-US4-02 the attempt that b starts afterwards ends 30 + 10 minutes after its start and is linked once (next attempt)', async () => {
      const attempt = await createAttempt(prisma, {
        enrollmentId: b.enrollment.id,
        assessmentId: assessment.id,
      });

      expect(attempt.deadline_at.getTime() - attempt.started_at.getTime()).toBe(40 * MINUTE);
      const links = await prisma.exception_attempts.findMany({ where: { attempt_id: attempt.id } });
      expect(links).toHaveLength(1);
    });

    it('AC-010-US4-02 a student whose attempt is submitted gets 201 with attempt null: the extension waits for the next attempt (submitted)', async () => {
      const done = await cls.student('C');
      await createSubmittedAttempt(prisma, {
        assessmentId: assessment.id,
        enrollmentId: done.enrollment.id,
      });

      const answer = await extend(assessment.id, done);

      expect(answer.status).toBe(201);
      expect(answer.body.data.attempt).toBeNull();
    });
  });

  describe('an extension never opens a sitting', () => {
    it('AC-010-US4-03 after the window is moved into the past the database refuses the attempt of a student with an extension (closed window)', async () => {
      const assessment = await publish();
      const b = await cls.student('B');
      await extend(assessment.id, b).then((answer) => expect(answer.status).toBe(201));
      await closeAssessmentWindow(prisma, { assessmentId: assessment.id });

      await expect(
        createAttempt(prisma, { enrollmentId: b.enrollment.id, assessmentId: assessment.id }),
      ).rejects.toThrow(/attempts_window/);
    });
  });

  describe('start at the same moment (plan.md D8 steps 2 and 5)', () => {
    it(
      'AC-010-US4-02 the start holds the enrollment first: the extension waits and answers 201 with the attempt that was started (start first)',
      async () => {
        const assessment = await publish();
        const b = await cls.student('B');
        const held = await holdTransaction(prisma, (tx) =>
          createAttempt(tx, { enrollmentId: b.enrollment.id, assessmentId: assessment.id }),
        );
        const extension = extend(assessment.id, b).then((answer) => answer);
        let answer: Awaited<typeof extension>;
        try {
          await waitForLockWaitersWhile(prisma, 1, [extension], WAIT_MS);
        } finally {
          await held.commit();
          answer = await extension;
        }

        expect(answer.status).toBe(201);
        expect(answer.body.data.attempt).toMatchObject({ id: held.value.id });
        const links = await prisma.exception_attempts.findMany({
          where: { attempt_id: held.value.id },
        });
        expect(links).toHaveLength(1);
        expect((await attemptOf(held.value.id)).deadline_at.getTime()).toBe(
          held.value.started_at.getTime() + 40 * MINUTE,
        );
      },
      LIMIT,
    );

    it(
      'AC-010-US4-02 the extension holds the enrollment first: the start waits and the trigger links the extension to the attempt (extension first)',
      async () => {
        const assessment = await publish();
        const b = await cls.student('B');
        let exceptionId = '';
        const held = await holdTransaction(prisma, async (tx) => {
          await enrollmentLock(tx, b);
          const row = await tx.assessment_exceptions.create({
            data: {
              assessment_id: assessment.id,
              enrollment_id: b.enrollment.id,
              exception_type: 'time_extension',
              extra_minutes: 10,
              reason: REASON,
              approved_by: cls.responsible.user.id,
            },
          });
          exceptionId = row.id;
        });
        const starting = createAttempt(prisma, {
          enrollmentId: b.enrollment.id,
          assessmentId: assessment.id,
        }).then((attempt) => attempt);
        let attempt: Awaited<typeof starting>;
        try {
          await waitForLockWaitersWhile(prisma, 1, [starting], WAIT_MS);
        } finally {
          await held.commit();
          attempt = await starting;
        }

        const links = await prisma.exception_attempts.findMany({
          where: { attempt_id: attempt.id },
        });
        expect(links).toEqual([{ exception_id: exceptionId, attempt_id: attempt.id }]);
        expect(attempt.deadline_at.getTime() - attempt.started_at.getTime()).toBe(40 * MINUTE);
      },
      LIMIT,
    );
  });

  describe('the enrollment status changes at the same moment (plan.md D8 step 1)', () => {
    it(
      'AC-010-US4-01 the status change holds the enrollment first: the extension waits and answers 201 after it (status first)',
      async () => {
        const assessment = await publish();
        const a = await cls.student('A');
        const attempt = await createAttempt(prisma, {
          enrollmentId: a.enrollment.id,
          assessmentId: assessment.id,
        });
        let heldTx!: Prisma.TransactionClient;
        const held = await holdTransaction(prisma, async (tx) => {
          heldTx = tx;
          await enrollmentLock(tx, a);
        });
        const extension = extend(assessment.id, a).then((answer) => answer);
        let answer: Awaited<typeof extension>;
        try {
          await waitForLockWaitersWhile(prisma, 1, [extension], WAIT_MS);
          await setEnrollmentStatus(heldTx, {
            enrollmentId: a.enrollment.id,
            status: 'suspended',
            changedBy: admin.user.id,
          });
        } finally {
          await held.commit();
          answer = await extension;
        }

        expect(answer.status).toBe(201);
        expect((await attemptOf(attempt.id)).deadline_at.getTime()).toBe(
          attempt.deadline_at.getTime() + 10 * MINUTE,
        );
      },
      LIMIT,
    );

    it(
      'AC-010-US4-01 the extension reaches the attempt first and the status change waits for the enrollment: both succeed, neither is 409 concurrent_change nor 500 (extension first)',
      async () => {
        const assessment = await publish();
        const a = await cls.student('A');
        const attempt = await createAttempt(prisma, {
          enrollmentId: a.enrollment.id,
          assessmentId: assessment.id,
        });
        const held = await holdTransaction(
          prisma,
          (tx) => tx.$queryRaw`SELECT id FROM attempts WHERE id = ${attempt.id}::uuid FOR UPDATE`,
        );
        const extension = extend(assessment.id, a).then((answer) => answer);
        let statusChange!: Promise<{ status: number }>;
        let answers: [Awaited<typeof extension>, { status: number }];
        try {
          await waitForLockWaitersWhile(prisma, 1, [extension], WAIT_MS);
          statusChange = admin
            .post(`/api/enrollments/${a.enrollment.id}/status`, {
              status: 'suspended',
              reason: 'Fees not paid',
            })
            .then((response) => response);
          await waitForLockWaitersWhile(prisma, 2, [extension, statusChange], WAIT_MS);
        } finally {
          await held.commit();
          answers = [await extension, await statusChange];
        }

        expect(answers.map((response) => response.status)).toEqual([201, 200]);
        expect((await attemptOf(attempt.id)).deadline_at.getTime()).toBe(
          attempt.deadline_at.getTime() + 10 * MINUTE,
        );
      },
      LIMIT,
    );
  });

  describe('the attempt is submitted at the same moment (plan.md D8 step 5)', () => {
    it(
      'AC-010-US4-02 an extension that waits for the submission is recorded with attempt null for the next attempt, never 409 exception_attempts_state (submitted at the same moment)',
      async () => {
        const assessment = await publish();
        const a = await cls.student('A');
        const attempt = await createAttempt(prisma, {
          enrollmentId: a.enrollment.id,
          assessmentId: assessment.id,
        });
        let heldTx!: Prisma.TransactionClient;
        const held = await holdTransaction(prisma, async (tx) => {
          heldTx = tx;
          await tx.$queryRaw`SELECT id FROM attempts WHERE id = ${attempt.id}::uuid FOR UPDATE`;
        });
        const extension = extend(assessment.id, a).then((answer) => answer);
        let answer: Awaited<typeof extension>;
        try {
          await waitForLockWaitersWhile(prisma, 1, [extension], WAIT_MS);
          await heldTx.$executeRaw`
          UPDATE attempts SET status = 'submitted' WHERE id = ${attempt.id}::uuid`;
        } finally {
          await held.commit();
          answer = await extension;
        }

        expect(answer.status).toBe(201);
        expect(answer.body.data.attempt).toBeNull();
        await expect(linksOf(prisma, assessment.id)).resolves.toEqual([]);
        const next = await prisma.assessment_exceptions.count({
          where: { assessment_id: assessment.id, exception_type: 'time_extension' },
        });
        expect(next).toBe(1);
      },
      LIMIT,
    );
  });

  describe('refusals', () => {
    it('AC-010-US4-12 extraMinutes 0, 601, a missing one and a score rule answer 400 validation_failed and nothing is written (400)', async () => {
      const assessment = await publish();
      const a = await cls.student('A');
      const code = await studentCodeOf(prisma, a);
      const bodies = [
        { extraMinutes: 0 },
        { extraMinutes: 601 },
        { extraMinutes: 1.5 },
        { extraMinutes: undefined },
        { extraMinutes: 10, scorePolicy: 'latest' },
        { extraMinutes: 10, effectiveFrom: new Date().toISOString() },
        { extraMinutes: 10, attemptId: randomUUID() },
        { extraMinutes: 10, reason: undefined },
        { extraMinutes: 10, reason: '   ' },
        { extraMinutes: 10, studentCode: undefined },
      ];
      for (const body of bodies) {
        const response = await recordException(cls, assessment.id, {
          type: 'time_extension',
          studentCode: code,
          reason: REASON,
          ...body,
        });
        expect({ body, status: response.status }).toEqual({ body, status: 400 });
        expect(codeOf(response)).toBe('validation_failed');
      }
      await expect(writtenBy(prisma, assessment.id)).resolves.toEqual(NOTHING);
    });

    it('AC-010-US4-17 a student code that is not enrolled in the class answers 409 student_not_in_class and nothing is written (student_not_in_class)', async () => {
      const assessment = await publish();
      const outsider = await cls.other.student();

      const answers = [
        await recordException(cls, assessment.id, {
          type: 'time_extension',
          studentCode: await studentCodeOf(prisma, outsider),
          extraMinutes: 10,
          reason: REASON,
        }),
        await recordException(cls, assessment.id, {
          type: 'time_extension',
          studentCode: 'NO-SUCH-CODE',
          extraMinutes: 10,
          reason: REASON,
        }),
      ];

      for (const answer of answers) {
        expect(answer.status).toBe(409);
        expect(codeOf(answer)).toBe('student_not_in_class');
      }
      await expect(writtenBy(prisma, assessment.id)).resolves.toEqual(NOTHING);
    });

    it('AC-010-US4-01 a draft assessment answers 409 assessment_not_published (draft)', async () => {
      const a = await cls.student('A');
      const draft = await createAssessment(prisma, {
        classId: cls.klass.id,
        createdBy: cls.responsible.user.id,
        durationMinutes: 30,
      });

      const answer = await extend(draft.id, a);

      expect(answer.status).toBe(409);
      expect(codeOf(answer)).toBe('assessment_not_published');
    });

    it('AC-010-US4-18 in a closed class an extension answers 409 class_closed "The class is closed. It is read-only." and nothing is written, the deadline stays (closed class)', async () => {
      const closing = await createResultsClass(app, prisma, admin);
      const assessment = await closing.exam.publish({ durationMinutes: 30 });
      const a = await closing.student('A');
      const attempt = await createAttempt(prisma, {
        enrollmentId: a.enrollment.id,
        assessmentId: assessment.id,
      });
      await prisma.classes.update({ where: { id: closing.klass.id }, data: { status: 'closed' } });

      const answer = await recordException(closing, assessment.id, {
        type: 'time_extension',
        studentCode: await studentCodeOf(prisma, a),
        extraMinutes: 10,
        reason: REASON,
      });

      expect(answer.status).toBe(409);
      expect(codeOf(answer)).toBe('class_closed');
      expect(answer.body.error.message).toBe('The class is closed. It is read-only.');
      await expect(writtenBy(prisma, assessment.id)).resolves.toEqual(NOTHING);
      expect((await attemptOf(attempt.id)).deadline_at).toEqual(attempt.deadline_at);
    });
  });

  describe('speed of an extension (T047, SC-005)', () => {
    it(
      'AC-010-US4-01 the extension of a running attempt answers within 5 seconds and the attempt is not due for the auto-submit job until the new deadline (SC-005)',
      async () => {
        const assessment = await publish({ closeInSeconds: 5, durationMinutes: 30 });
        const a = await cls.student('A');
        const attempt = await createAttempt(prisma, {
          enrollmentId: a.enrollment.id,
          assessmentId: assessment.id,
        });
        // The due condition of `finalizeOverdue` (S4 of feature 007), for this attempt only.
        const due = () =>
          prisma.$queryRaw<{ id: string }[]>`
            SELECT id FROM attempts
             WHERE id = ${attempt.id}::uuid AND status = 'in_progress'
               AND deadline_at < statement_timestamp()`;

        const sentAt = Date.now();
        const answer = await extend(assessment.id, a, 1);

        expect(answer.status).toBe(201);
        expect(Date.now() - sentAt).toBeLessThan(5000);
        await pause(Math.max(0, attempt.deadline_at.getTime() - Date.now()) + 100);
        expect(Date.now()).toBeGreaterThan(attempt.deadline_at.getTime());
        await expect(due()).resolves.toEqual([]);
        expect((await attemptOf(attempt.id)).status).toBe('in_progress');
      },
      LIMIT,
    );
  });

  describe('automatic submission at the old deadline (T067, AC-010-US4-20)', () => {
    it('AC-010-US4-20 without automatic, a submission before the deadline is unchanged and answers 200 submitted (manual submit)', async () => {
      const assessment = await publish();
      const a = await cls.student('A');
      const attempt = await createAttempt(prisma, {
        enrollmentId: a.enrollment.id,
        assessmentId: assessment.id,
      });
      await extend(assessment.id, a).then((answer) => expect(answer.status).toBe(201));

      const answer = await a.session.post(`/api/attempts/${attempt.id}/submit`).expect(200);

      expect(answer.body.data.attempt.status).toBe('submitted');
    });

    it('AC-010-US4-20 a body with another field than automatic answers 400 (body)', async () => {
      const assessment = await publish();
      const a = await cls.student('A');
      const attempt = await createAttempt(prisma, {
        enrollmentId: a.enrollment.id,
        assessmentId: assessment.id,
      });

      for (const body of [{ other: true }, { automatic: 'yes' }]) {
        const answer = await a.session.post(`/api/attempts/${attempt.id}/submit`, body);
        expect({ body, status: answer.status }).toEqual({ body, status: 400 });
      }
      expect((await attemptOf(attempt.id)).status).toBe('in_progress');
    });

    it('AC-010-US4-20 automatic null answers 400 validation_failed and the attempt before its deadline stays in progress (null)', async () => {
      const assessment = await publish();
      const a = await cls.student('A');
      const attempt = await createAttempt(prisma, {
        enrollmentId: a.enrollment.id,
        assessmentId: assessment.id,
      });

      const answer = await a.session.post(`/api/attempts/${attempt.id}/submit`, {
        automatic: null,
      });

      expect(answer.status).toBe(400);
      expect(answer.body.error.code).toBe('validation_failed');
      expect((await attemptOf(attempt.id)).status).toBe('in_progress');
    });

    it('AC-010-US4-20 at the old deadline the automatic submission answers 409 deadline_extended and the attempt stays open; at the new deadline it answers 200 auto_submitted (automatic submission at the old deadline)', async () => {
      const assessment = await publish({ closeInSeconds: 5, durationMinutes: 30 });
      const a = await cls.student('A');
      const attempt = await createAttempt(prisma, {
        enrollmentId: a.enrollment.id,
        assessmentId: assessment.id,
      });
      await extend(assessment.id, a, 1).then((answer) => expect(answer.status).toBe(201));
      const extended = await attemptOf(attempt.id);
      expect(extended.deadline_at.getTime()).toBe(attempt.deadline_at.getTime() + MINUTE);

      await pause(Math.max(0, attempt.deadline_at.getTime() - Date.now()) + 100);
      const early = await a.session.post(`/api/attempts/${attempt.id}/submit`, {
        automatic: true,
      });

      expect(early.status).toBe(409);
      expect(codeOf(early)).toBe('deadline_extended');
      const open = await attemptOf(attempt.id);
      expect(open).toMatchObject({ status: 'in_progress', finalized_at: null });
      expect(open.deadline_at).toEqual(extended.deadline_at);
      await expect(
        prisma.notification_events.count({
          where: { entity_id: attempt.id, event_type: 'submission_confirmed' },
        }),
      ).resolves.toBe(0);

      await pause(Math.max(0, extended.deadline_at.getTime() - Date.now()) + 100);
      const late = await a.session
        .post(`/api/attempts/${attempt.id}/submit`, { automatic: true })
        .expect(200);

      expect(late.body.data.attempt.status).toBe('auto_submitted');
    }, 120_000);
  });
});
