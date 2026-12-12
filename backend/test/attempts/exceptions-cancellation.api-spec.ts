import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { createAttempt, createResponse } from '../helpers/factories.js';
import {
  codeOf,
  createResultsClass,
  submittedWithResult,
  type ResultsClass,
  type Student,
} from '../results/helpers.js';
import {
  exceptionAudit,
  exceptionEvents,
  NOTHING,
  REASON,
  recordException,
  studentCodeOf,
  writtenBy,
} from './exception-helpers.js';

describe('cancellation of an attempt (US-4.3, feature 010)', () => {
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

  const cancel = (assessmentId: string, attemptId: string, extra: object = {}, to = cls) =>
    recordException(to, assessmentId, {
      type: 'cancellation',
      attemptId,
      reason: REASON,
      ...extra,
    });
  const attemptOf = (id: string) => prisma.attempts.findUniqueOrThrow({ where: { id } });
  const resultsOf = async (attemptId: string) => ({
    results: await prisma.results.findMany({
      where: { attempt_id: attemptId },
      orderBy: { version_no: 'asc' },
    }),
    marks: await prisma.result_item_marks.count({ where: { results: { attempt_id: attemptId } } }),
  });
  const scoresOf = (student: Student, assessmentId: string) =>
    prisma.$queryRaw<{ attempt_id: string }[]>`
      SELECT attempt_id FROM v_assessment_scores
       WHERE enrollment_id = ${student.enrollment.id}::uuid AND assessment_id = ${assessmentId}::uuid`;
  /** One submitted attempt with a graded result of a new student, in a one-attempt assessment. */
  const submitted = async (target: ResultsClass = cls) => {
    const assessment = await target.exam.publish({ maxAttempts: 1 });
    const student = await target.student('A');
    const { attempt } = await submittedWithResult(prisma, {
      assessmentId: assessment.id,
      enrollmentId: student.enrollment.id,
      marks: [2, 2, 0],
    });
    return { assessment, student, attempt };
  };

  describe('a submitted attempt with a result', () => {
    it('AC-010-US4-09 the answer is 201 with the attempt cancelled and the result rows are the same before and after (results unchanged)', async () => {
      const { assessment, attempt } = await submitted();
      const before = await resultsOf(attempt.id);

      const answer = await cancel(assessment.id, attempt.id);

      expect(answer.status).toBe(201);
      expect(answer.body.data).toMatchObject({
        type: 'cancellation',
        reason: REASON,
        extraMinutes: null,
        scorePolicy: null,
        attempt: { id: attempt.id, attemptNo: 1, status: 'cancelled' },
        approvedBy: { id: cls.responsible.user.id },
      });
      expect((await attemptOf(attempt.id)).status).toBe('cancelled');
      const after = await resultsOf(attempt.id);
      expect(after).toEqual(before);
      expect(after.results).toHaveLength(1);
      expect(after.results[0].status).toBe('graded');
    });

    it('AC-010-US4-09 the attempt is absent from v_assessment_scores and the results list of feature 009 shows it as cancelled (list)', async () => {
      const { assessment, student, attempt } = await submitted();
      expect(await scoresOf(student, assessment.id)).toHaveLength(1);

      await cancel(assessment.id, attempt.id).then((answer) => expect(answer.status).toBe(201));

      await expect(scoresOf(student, assessment.id)).resolves.toEqual([]);
      const { body } = await cls.responsible.session
        .get(`/api/assessments/${assessment.id}/results`)
        .expect(200);
      const row = body.data.find((r: { attemptId: string }) => r.attemptId === attempt.id);
      expect(row).toMatchObject({ attemptStatus: 'cancelled', replaced: false });
    });

    it('AC-010-US4-09 one notification with the type cancellation and one audit row for the attempt (notification and audit)', async () => {
      const { assessment, student, attempt } = await submitted();

      const answer = await cancel(assessment.id, attempt.id);

      expect(answer.status).toBe(201);
      const id = answer.body.data.id as string;
      const events = await exceptionEvents(prisma, [id]);
      expect(events).toHaveLength(1);
      expect(events[0].payload).toMatchObject({
        title: assessment.title,
        classId: cls.klass.id,
        assessmentId: assessment.id,
        exceptionType: 'cancellation',
      });
      expect(events[0].notifications.map((n) => n.recipient_id)).toEqual([student.user.id]);
      const audit = await exceptionAudit(prisma, [id]);
      expect(audit).toHaveLength(1);
      expect(audit[0]).toMatchObject({
        actor_id: cls.responsible.user.id,
        reason: REASON,
        new_data: {
          exception_type: 'cancellation',
          assessment_id: assessment.id,
          enrollment_id: student.enrollment.id,
          attempt_id: attempt.id,
        },
      });
    });

    it('AC-010-US4-11 cancelling again answers 409 exception_attempts_state and no second exception row is written (again)', async () => {
      const { assessment, attempt } = await submitted();
      await cancel(assessment.id, attempt.id).then((answer) => expect(answer.status).toBe(201));

      const again = await cancel(assessment.id, attempt.id);

      expect(again.status).toBe(409);
      expect(codeOf(again)).toBe('exception_attempts_state');
      await expect(writtenBy(prisma, assessment.id)).resolves.toMatchObject({
        exceptions: 1,
        links: 1,
        events: 1,
        audit: 1,
      });
    });
  });

  describe('an attempt in progress', () => {
    it('AC-010-US4-09 the attempt is cancelled with finalized_at set and a later save of an answer is refused with responses_attempt_open (in progress)', async () => {
      const assessment = await cls.exam.publish();
      const student = await cls.student('A');
      const attempt = await createAttempt(prisma, {
        enrollmentId: student.enrollment.id,
        assessmentId: assessment.id,
      });

      const answer = await cancel(assessment.id, attempt.id);

      expect(answer.status).toBe(201);
      expect(answer.body.data.attempt).toMatchObject({ id: attempt.id, status: 'cancelled' });
      expect(await attemptOf(attempt.id)).toMatchObject({ status: 'cancelled' });
      expect((await attemptOf(attempt.id)).finalized_at).toBeInstanceOf(Date);
      await expect(
        createResponse(prisma, {
          attemptId: attempt.id,
          itemId: assessment.assessment_items[2].id,
          answer: { textAnswer: 'late' },
        }),
      ).rejects.toThrow(/responses_attempt_open/);
    });
  });

  describe('a cancelled attempt counts as used', () => {
    it('AC-010-US4-10 with one attempt allowed a new attempt is refused with attempts_limit, and accepted after an extra attempt exception (counts as used)', async () => {
      const { assessment, student, attempt } = await submitted();
      await cancel(assessment.id, attempt.id).then((answer) => expect(answer.status).toBe(201));
      await expect(
        createAttempt(prisma, { enrollmentId: student.enrollment.id, assessmentId: assessment.id }),
      ).rejects.toThrow(/attempts_limit/);

      const extra = await recordException(cls, assessment.id, {
        type: 'extra_attempt',
        studentCode: await studentCodeOf(prisma, student),
        scorePolicy: 'latest',
        reason: REASON,
      });

      expect(extra.status).toBe(201);
      const second = await createAttempt(prisma, {
        enrollmentId: student.enrollment.id,
        assessmentId: assessment.id,
      });
      expect(second.attempt_no).toBe(2);
    });
  });

  describe('refusals', () => {
    it('AC-010-US4-12 an attempt of another assessment answers 403 not_allowed and nothing is written (another assessment)', async () => {
      const { attempt } = await submitted();
      const other = await cls.exam.publish();

      const answer = await cancel(other.id, attempt.id);

      expect(answer.status).toBe(403);
      expect(codeOf(answer)).toBe('not_allowed');
      await expect(writtenBy(prisma, other.id)).resolves.toEqual(NOTHING);
      expect((await attemptOf(attempt.id)).status).toBe('submitted');
    });

    it('AC-010-US4-12 a body with studentCode or extraMinutes, or without attemptId or reason, answers 400 validation_failed (400)', async () => {
      const { assessment, student, attempt } = await submitted();
      const code = await studentCodeOf(prisma, student);
      const bodies: object[] = [
        { studentCode: code },
        { extraMinutes: 10 },
        { scorePolicy: 'latest' },
        { attemptId: undefined },
        { reason: undefined },
        { reason: '  ' },
      ];
      for (const extra of bodies) {
        const answer = await cancel(assessment.id, attempt.id, extra);
        expect({ extra, status: answer.status }).toEqual({ extra, status: 400 });
        expect(codeOf(answer)).toBe('validation_failed');
      }
      await expect(writtenBy(prisma, assessment.id)).resolves.toEqual(NOTHING);
    });

    it('AC-010-US4-01 a cancelled assessment answers 409 assessment_not_published for a cancellation (not published)', async () => {
      const { assessment, attempt } = await submitted();
      await prisma.$executeRaw`
        UPDATE assessments SET status = 'cancelled' WHERE id = ${assessment.id}::uuid`;

      const answer = await cancel(assessment.id, attempt.id);

      expect(answer.status).toBe(409);
      expect(codeOf(answer)).toBe('assessment_not_published');
      await expect(writtenBy(prisma, assessment.id)).resolves.toEqual(NOTHING);
    });
  });

  describe('a closed class', () => {
    it('AC-010-US4-19 the cancellation is recorded as in an active class, with its notification and audit row (closed class)', async () => {
      const closing = await createResultsClass(app, prisma, admin);
      const { assessment, attempt } = await submitted(closing);
      await prisma.classes.update({ where: { id: closing.klass.id }, data: { status: 'closed' } });

      const answer = await cancel(assessment.id, attempt.id, {}, closing);

      expect(answer.status).toBe(201);
      expect(answer.body.data.attempt).toMatchObject({ id: attempt.id, status: 'cancelled' });
      expect((await attemptOf(attempt.id)).status).toBe('cancelled');
      await expect(writtenBy(prisma, assessment.id)).resolves.toEqual({
        exceptions: 1,
        links: 1,
        events: 1,
        audit: 1,
      });
    });
  });
});
