import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import {
  closeAssessmentWindow,
  createAttempt,
  createResult,
  createSubmittedAttempt,
} from '../helpers/factories.js';
import { holdTransaction, waitForLockWaitersWhile } from '../helpers/locks.js';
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
  exceptionRows,
  NOTHING,
  REASON,
  recordException,
  studentCodeOf,
  writtenBy,
} from './exception-helpers.js';

const MINUTE = 60_000;
const WAIT_MS = 15_000;
const LIMIT = 60_000;

describe('extra attempt (US-4.2, feature 010)', () => {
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

  const grant = async (
    assessmentId: string,
    student: Student,
    extra: object = {},
    target: ResultsClass = cls,
  ) =>
    recordException(target, assessmentId, {
      type: 'extra_attempt',
      studentCode: await studentCodeOf(prisma, student),
      scorePolicy: 'latest',
      reason: REASON,
      ...extra,
    });
  /** A window around now: it started five minutes ago and ends in `minutes` minutes. */
  const windowOf = (minutes = 10) => ({
    effectiveFrom: new Date(Date.now() - 5 * MINUTE).toISOString(),
    effectiveUntil: new Date(Date.now() + minutes * MINUTE).toISOString(),
  });
  const start = (student: Student, assessmentId: string) =>
    createAttempt(prisma, { enrollmentId: student.enrollment.id, assessmentId });
  const scoresOf = (student: Student, assessmentId: string) =>
    prisma.$queryRaw<{ attempt_id: string; selected_marks: unknown; policy: string }[]>`
      SELECT attempt_id, selected_marks, policy FROM v_assessment_scores
       WHERE enrollment_id = ${student.enrollment.id}::uuid AND assessment_id = ${assessmentId}::uuid`;
  /** An assessment with one attempt allowed and a submitted attempt of a new student. */
  const used = async (options: Parameters<ResultsClass['exam']['publish']>[0] = {}) => {
    const assessment = await cls.exam.publish({ maxAttempts: 1, ...options });
    const student = await cls.student('A');
    const first = await submittedWithResult(prisma, {
      assessmentId: assessment.id,
      enrollmentId: student.enrollment.id,
      marks: [2, 2, 2],
    });
    return { assessment, student, first: first.attempt };
  };

  describe('the limit of attempts', () => {
    it(
      'AC-010-US4-04 after the only attempt the database refuses a second; after the exception the second is accepted and a third is refused (limit)',
      async () => {
        const { assessment, student } = await used();
        await expect(start(student, assessment.id)).rejects.toThrow(/attempts_limit/);

        const answer = await grant(assessment.id, student);

        expect(answer.status).toBe(201);
        expect(answer.body.data).toMatchObject({
          type: 'extra_attempt',
          scorePolicy: 'latest',
          extraMinutes: null,
          effectiveFrom: null,
          effectiveUntil: null,
          attempt: null,
          reason: REASON,
        });
        const second = await start(student, assessment.id);
        expect(second.attempt_no).toBe(2);
        await expect(start(student, assessment.id)).rejects.toThrow(/attempts_limit/);
      },
      LIMIT,
    );

    it('AC-010-US4-04 the rows, the notification and the audit entry carry the type, the score rule and no minutes (rows)', async () => {
      const { assessment, student } = await used();

      const answer = await grant(assessment.id, student, { scorePolicy: 'highest' });

      expect(answer.status).toBe(201);
      const [row] = await exceptionRows(prisma, assessment.id);
      expect(row).toMatchObject({
        exception_type: 'extra_attempt',
        score_policy: 'highest',
        extra_minutes: null,
        approved_by: cls.responsible.user.id,
      });
      const events = await exceptionEvents(prisma, [row.id]);
      expect(events).toHaveLength(1);
      expect(events[0].payload).toMatchObject({
        title: assessment.title,
        classId: cls.klass.id,
        assessmentId: assessment.id,
        exceptionType: 'extra_attempt',
      });
      expect(events[0].notifications.map((n) => n.recipient_id)).toEqual([student.user.id]);
      const audit = await exceptionAudit(prisma, [row.id]);
      expect(audit).toHaveLength(1);
      expect(audit[0]).toMatchObject({
        entity_type: 'assessment_exception',
        reason: REASON,
        new_data: {
          exception_type: 'extra_attempt',
          assessment_id: assessment.id,
          enrollment_id: student.enrollment.id,
          score_policy: 'highest',
        },
      });
    });
  });

  describe('the attempt that is replaced', () => {
    it(
      'AC-010-US4-07 with attemptId the answer shows that attempt, it leaves v_assessment_scores and the second attempt is the selected score under latest (replaces)',
      async () => {
        const { assessment, student, first } = await used();
        expect(await scoresOf(student, assessment.id)).toHaveLength(1);

        const answer = await grant(assessment.id, student, { attemptId: first.id });

        expect(answer.status).toBe(201);
        expect(answer.body.data.attempt).toMatchObject({ id: first.id, attemptNo: 1 });
        await expect(scoresOf(student, assessment.id)).resolves.toEqual([]);
        const second = await start(student, assessment.id);
        await prisma.$executeRaw`
        UPDATE attempts SET status = 'submitted' WHERE id = ${second.id}::uuid`;
        await createResult(prisma, { attemptId: second.id, marksByPosition: [2, 0, 0] });
        const [selected] = await scoresOf(student, assessment.id);
        expect(selected).toMatchObject({ attempt_id: second.id, policy: 'latest' });
        expect(Number(selected.selected_marks)).toBe(2);
      },
      LIMIT,
    );

    it('AC-010-US4-07 an attempt in progress answers 409 exception_attempts_state and another student attempt answers 409 exception_attempts_match, with no exception row left (state and match)', async () => {
      const assessment = await cls.exam.publish({ maxAttempts: 3 });
      const a = await cls.student('A');
      const b = await cls.student('B');
      const running = await start(a, assessment.id);
      const foreign = await createSubmittedAttempt(prisma, {
        assessmentId: assessment.id,
        enrollmentId: b.enrollment.id,
      });

      const state = await grant(assessment.id, a, { attemptId: running.id });
      const match = await grant(assessment.id, a, { attemptId: foreign.id });

      expect(state.status).toBe(409);
      expect(codeOf(state)).toBe('exception_attempts_state');
      expect(match.status).toBe(409);
      expect(codeOf(match)).toBe('exception_attempts_match');
      await expect(writtenBy(prisma, assessment.id)).resolves.toEqual(NOTHING);
    });
  });

  describe('a closed assessment and the make-up window', () => {
    /** A published assessment with one attempt submitted by a, the window moved into the past. */
    const closed = async (options: Parameters<ResultsClass['exam']['publish']>[0] = {}) => {
      const scenario = await used(options);
      await closeAssessmentWindow(prisma, { assessmentId: scenario.assessment.id });
      return scenario;
    };

    it('AC-010-US4-06 without a window the answer is 409 makeup_window_required and nothing is written (makeup_window_required)', async () => {
      const { assessment, student } = await closed();

      const answer = await grant(assessment.id, student);

      expect(answer.status).toBe(409);
      expect(codeOf(answer)).toBe('makeup_window_required');
      await expect(writtenBy(prisma, assessment.id)).resolves.toEqual(NOTHING);
    });

    it('AC-010-US4-05 a window that has ended answers 409 makeup_window_past (makeup_window_past)', async () => {
      const { assessment, student } = await closed();

      const answer = await grant(assessment.id, student, {
        effectiveFrom: new Date(Date.now() - 60 * MINUTE).toISOString(),
        effectiveUntil: new Date(Date.now() - 30 * MINUTE).toISOString(),
      });

      expect(answer.status).toBe(409);
      expect(codeOf(answer)).toBe('makeup_window_past');
      await expect(writtenBy(prisma, assessment.id)).resolves.toEqual(NOTHING);
    });

    it('AC-010-US4-12 one instant only, or until before from, answers 400 validation_failed; a score rule missing or minutes sent answers 400 (400)', async () => {
      const { assessment, student } = await closed();
      const now = Date.now();
      const bodies: object[] = [
        { effectiveFrom: new Date(now).toISOString() },
        { effectiveUntil: new Date(now + MINUTE).toISOString() },
        {
          effectiveFrom: new Date(now + 10 * MINUTE).toISOString(),
          effectiveUntil: new Date(now + MINUTE).toISOString(),
        },
        { ...windowOf(), scorePolicy: undefined },
        { ...windowOf(), scorePolicy: 'average' },
        { ...windowOf(), extraMinutes: 10 },
        { ...windowOf(), reason: '' },
      ];
      for (const body of bodies) {
        const answer = await grant(assessment.id, student, body);
        expect({ body, status: answer.status }).toEqual({ body, status: 400 });
        expect(codeOf(answer)).toBe('validation_failed');
      }
      await expect(writtenBy(prisma, assessment.id)).resolves.toEqual(NOTHING);
    });

    it(
      'AC-010-US4-05 with a window around now a started attempt of that student ends at the end of the window, and an attempt of another student is refused with attempts_window (window)',
      async () => {
        const { assessment, student } = await closed({ durationMinutes: 30 });
        const other = await cls.student('B');
        const window = windowOf(10);

        const answer = await grant(assessment.id, student, window);

        expect(answer.status).toBe(201);
        expect(answer.body.data).toMatchObject({
          effectiveFrom: window.effectiveFrom,
          effectiveUntil: window.effectiveUntil,
        });
        const attempt = await start(student, assessment.id);
        expect(attempt.deadline_at.toISOString()).toBe(window.effectiveUntil);
        await expect(start(other, assessment.id)).rejects.toThrow(/attempts_window/);
      },
      LIMIT,
    );

    it('AC-010-US4-05 a window longer than the duration gives the deadline start + duration, the earlier of the two (duration)', async () => {
      const { assessment, student } = await closed({ durationMinutes: 5 });

      await grant(assessment.id, student, windowOf(60)).then((answer) =>
        expect(answer.status).toBe(201),
      );

      const attempt = await start(student, assessment.id);
      expect(attempt.deadline_at.getTime() - attempt.started_at.getTime()).toBe(5 * MINUTE);
    });

    it('AC-010-US4-05 the window and the score rule are in the notification payload (payload)', async () => {
      const { assessment, student } = await closed();
      const window = windowOf(10);

      const answer = await grant(assessment.id, student, window);

      expect(answer.status).toBe(201);
      const events = await exceptionEvents(prisma, [answer.body.data.id]);
      expect(events).toHaveLength(1);
      expect(events[0].payload).toMatchObject({
        exceptionType: 'extra_attempt',
        effectiveFrom: window.effectiveFrom,
        effectiveUntil: window.effectiveUntil,
      });
    });
  });

  describe('the answers are released', () => {
    /** An assessed assessment with one attempt submitted by a, the window in the past. */
    const closedAssessed = async () => {
      const scenario = await used({ kind: 'assessed' });
      await closeAssessmentWindow(prisma, { assessmentId: scenario.assessment.id });
      return scenario;
    };

    it('AC-010-US4-08 after the release an extra attempt with a window answers 409 attempts_answers_released and nothing is written (answers released)', async () => {
      const { assessment, student } = await closedAssessed();
      await prisma.$executeRaw`
        UPDATE assessments SET answers_released_at = now(), answers_released_by = ${cls.responsible.user.id}::uuid
             WHERE id = ${assessment.id}::uuid`;

      const answer = await grant(assessment.id, student, windowOf());

      expect(answer.status).toBe(409);
      expect(codeOf(answer)).toBe('attempts_answers_released');
      expect(answer.body.error.message).toBe(
        'The answers of this assessment have been released; it can no longer be taken.',
      );
      await expect(writtenBy(prisma, assessment.id)).resolves.toEqual(NOTHING);
    });

    it(
      'AC-010-US4-08 while a release has not committed, an extra attempt waits and then answers 409 attempts_answers_released with no exception row (release first)',
      async () => {
        const { assessment, student } = await closedAssessed();
        const held = await holdTransaction(
          prisma,
          (tx) =>
            tx.$executeRaw`
            UPDATE assessments SET answers_released_at = now(), answers_released_by = ${cls.responsible.user.id}::uuid
             WHERE id = ${assessment.id}::uuid`,
        );
        const granting = grant(assessment.id, student, windowOf()).then((answer) => answer);
        let answer: Awaited<typeof granting>;
        try {
          await waitForLockWaitersWhile(prisma, 1, [granting], WAIT_MS);
        } finally {
          await held.commit();
          answer = await granting;
        }

        expect(answer.status).toBe(409);
        expect(codeOf(answer)).toBe('attempts_answers_released');
        await expect(writtenBy(prisma, assessment.id)).resolves.toEqual(NOTHING);
      },
      LIMIT,
    );

    it(
      'AC-010-US4-08 while an extra attempt holds the assessment row, the release waits and is then refused with assessments_answers_sittings_open (extra attempt first)',
      async () => {
        const { assessment, student } = await closedAssessed();
        const held = await holdTransaction(prisma, async (tx) => {
          await tx.$queryRaw`SELECT id FROM assessments WHERE id = ${assessment.id}::uuid FOR SHARE`;
          await tx.assessment_exceptions.create({
            data: {
              assessment_id: assessment.id,
              enrollment_id: student.enrollment.id,
              exception_type: 'extra_attempt',
              score_policy: 'latest',
              reason: REASON,
              approved_by: cls.responsible.user.id,
              effective_from: new Date(Date.now() - 5 * MINUTE),
              effective_until: new Date(Date.now() + 30 * MINUTE),
            },
          });
        });
        const releasing = cls.responsible.session
          .post(`/api/assessments/${assessment.id}/release-answers`)
          .then((response) => response);
        let answer: Awaited<typeof releasing>;
        try {
          await waitForLockWaitersWhile(prisma, 1, [releasing], WAIT_MS);
        } finally {
          await held.commit();
          answer = await releasing;
        }

        expect(answer.status).toBe(409);
        expect(codeOf(answer)).toBe('assessments_answers_sittings_open');
      },
      LIMIT,
    );
  });

  describe('refusals', () => {
    it('AC-010-US4-12 a missing score rule, extraMinutes, and a student code that is not enrolled are refused (refusals)', async () => {
      const assessment = await cls.exam.publish();
      const a = await cls.student('A');
      const outsider = await cls.other.student();

      const missing = await grant(assessment.id, a, { scorePolicy: undefined });
      const minutes = await grant(assessment.id, a, { extraMinutes: 10 });
      const foreign = await grant(assessment.id, outsider);

      expect(missing.status).toBe(400);
      expect(minutes.status).toBe(400);
      expect(foreign.status).toBe(409);
      expect(codeOf(foreign)).toBe('student_not_in_class');
      await expect(writtenBy(prisma, assessment.id)).resolves.toEqual(NOTHING);
    });

    it('AC-010-US4-18 in a closed class an extra attempt with a valid window answers 409 class_closed and nothing is written (closed class)', async () => {
      const closing = await createResultsClass(app, prisma, admin);
      const assessment = await closing.exam.publish({ maxAttempts: 1 });
      const student = await closing.student('A');
      await createSubmittedAttempt(prisma, {
        assessmentId: assessment.id,
        enrollmentId: student.enrollment.id,
      });
      await closeAssessmentWindow(prisma, { assessmentId: assessment.id });
      await prisma.classes.update({ where: { id: closing.klass.id }, data: { status: 'closed' } });

      const answer = await grant(assessment.id, student, windowOf(), closing);

      expect(answer.status).toBe(409);
      expect(codeOf(answer)).toBe('class_closed');
      await expect(writtenBy(prisma, assessment.id)).resolves.toEqual(NOTHING);
    });
  });
});
