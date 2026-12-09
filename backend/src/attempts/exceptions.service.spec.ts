import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { createTestApp } from '../../test/helpers/app.js';
import { loginAs, type SignedIn } from '../../test/helpers/auth.js';
import { closeAssessmentWindow, createSubmittedAttempt } from '../../test/helpers/factories.js';
import { createResultsClass, type ResultsClass, type Student } from '../../test/results/helpers.js';
import type { CurrentUser } from '../auth/current-user.js';
import { ApiError } from '../common/api-error.js';
import { DbClock } from '../prisma/db-clock.js';
import { ruleIdOf } from '../prisma/db-error.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ExceptionsService } from './exceptions.service.js';

type Dto = Parameters<ExceptionsService['record']>[1];

/** The rule id of a refusal: the code of an ApiError of the service, or the rule of the database. */
const ruleOf = (error: unknown) => {
  const rule = error instanceof ApiError ? error.code : ruleIdOf(error);
  if (!rule) throw error; // not a refusal: a missing method or a bug must fail the test
  return rule;
};
const REASON = 'The student could not finish the test.';

describe('ExceptionsService.record (feature 010, T042)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: SignedIn;
  let service: ExceptionsService;
  let cls: ResultsClass;
  // The clock of the service: the tests move it to the instant they want to check.
  let now = new Date();
  const clock = { now: async () => now };

  beforeAll(async () => {
    app = await createTestApp((builder) => builder.overrideProvider(DbClock).useValue(clock));
    prisma = app.get(PrismaService);
    service = app.get(ExceptionsService);
    admin = await loginAs(app, 'admin@lms.test');
    cls = await createResultsClass(app, prisma, admin);
  }, 60_000);
  afterAll(() => app.close());

  const actorOf = (target: ResultsClass = cls): CurrentUser => ({
    id: target.responsible.user.id,
    email: target.responsible.user.email,
    fullName: 'Test lecturer',
    roles: ['LECTURER'],
    mustChangePassword: false,
    hasLocalPassword: false,
    ip: null,
  });
  const codeOfStudent = async (student: Student) =>
    (await prisma.student_profiles.findUniqueOrThrow({ where: { user_id: student.user.id } }))
      .student_code;
  const record = async (assessmentId: string, student: Student, extra: object, target = cls) =>
    service.record(
      assessmentId,
      {
        type: 'extra_attempt',
        studentCode: await codeOfStudent(student),
        scorePolicy: 'latest',
        reason: REASON,
        ...extra,
      } as unknown as Dto,
      actorOf(target),
    );
  /** The rule id of the refusal, or `null` when the call went through. */
  const refusal = async (work: Promise<unknown>) => {
    try {
      await work;
      return null;
    } catch (error) {
      return ruleOf(error);
    }
  };
  const rows = (assessmentId: string) =>
    prisma.assessment_exceptions.count({ where: { assessment_id: assessmentId } });

  describe('the make-up window', () => {
    it('AC-010-US4-06 an extra attempt without a window is refused with makeup_window_required exactly at close_at and not one millisecond before', async () => {
      const assessment = await cls.exam.publish({ maxAttempts: 1 });
      const student = await cls.student('A');
      const closeAt = assessment.close_at!;

      now = new Date(closeAt.getTime() - 1);
      expect(await refusal(record(assessment.id, student, {}))).toBeNull();
      now = new Date(closeAt.getTime());
      expect(await refusal(record(assessment.id, student, {}))).toBe('makeup_window_required');
      expect(await rows(assessment.id)).toBe(1);
    });

    it('AC-010-US4-05 a window is refused with makeup_window_past exactly at effectiveUntil and not one millisecond before', async () => {
      const assessment = await cls.exam.publish({ maxAttempts: 1 });
      const student = await cls.student('A');
      const until = new Date(Date.now() + 3_600_000);
      const window = {
        effectiveFrom: new Date(until.getTime() - 7_200_000).toISOString(),
        effectiveUntil: until.toISOString(),
      };

      now = new Date(until.getTime() - 1);
      expect(await refusal(record(assessment.id, student, window))).toBeNull();
      now = new Date(until.getTime());
      expect(await refusal(record(assessment.id, student, window))).toBe('makeup_window_past');
      expect(await rows(assessment.id)).toBe(1);
    });
  });

  describe('answers released', () => {
    const release = (assessmentId: string) =>
      prisma.$executeRaw`
        UPDATE assessments
           SET answers_released_at = now(), answers_released_by = ${cls.responsible.user.id}::uuid
         WHERE id = ${assessmentId}::uuid`;

    it('AC-010-US4-08 an extra attempt is refused with attempts_answers_released for an assessed assessment whose answers are released', async () => {
      const assessment = await cls.exam.publish({ kind: 'assessed', maxAttempts: 1 });
      const student = await cls.student('A');
      await closeAssessmentWindow(prisma, { assessmentId: assessment.id });
      await release(assessment.id);
      now = new Date();

      const rule = await refusal(
        record(assessment.id, student, {
          effectiveFrom: new Date(now.getTime() - 60_000).toISOString(),
          effectiveUntil: new Date(now.getTime() + 3_600_000).toISOString(),
        }),
      );

      expect(rule).toBe('attempts_answers_released');
      expect(await rows(assessment.id)).toBe(0);
    });

    it('AC-010-US4-08 the same release does not refuse an extra attempt for a practice assessment', async () => {
      const assessment = await cls.exam.publish({ kind: 'practice', maxAttempts: 1 });
      const student = await cls.student('A');
      await release(assessment.id);
      now = new Date();

      expect(await refusal(record(assessment.id, student, {}))).toBeNull();
      expect(await rows(assessment.id)).toBe(1);
    });
  });

  describe('a closed class', () => {
    /** A class of its own with a submitted attempt, closed after the assessment was published. */
    const closedClass = async () => {
      const closing = await createResultsClass(app, prisma, admin);
      const assessment = await closing.exam.publish({ maxAttempts: 1, durationMinutes: 30 });
      const student = await closing.student('A');
      const attempt = await createSubmittedAttempt(prisma, {
        assessmentId: assessment.id,
        enrollmentId: student.enrollment.id,
      });
      await prisma.classes.update({ where: { id: closing.klass.id }, data: { status: 'closed' } });
      now = new Date();
      return { closing, assessment, student, attempt };
    };

    it('AC-010-US4-18 a time extension and an extra attempt are refused with class_closed', async () => {
      const f = await closedClass();

      const extension = await refusal(
        record(
          f.assessment.id,
          f.student,
          { type: 'time_extension', extraMinutes: 10, scorePolicy: undefined },
          f.closing,
        ),
      );
      const extra = await refusal(record(f.assessment.id, f.student, {}, f.closing));

      expect(extension).toBe('class_closed');
      expect(extra).toBe('class_closed');
      expect(await rows(f.assessment.id)).toBe(0);
    });

    it('AC-010-US4-19 a cancellation is recorded in a closed class', async () => {
      const f = await closedClass();

      const rule = await refusal(
        service.record(
          f.assessment.id,
          { type: 'cancellation', attemptId: f.attempt.id, reason: REASON } as unknown as Dto,
          actorOf(f.closing),
        ),
      );

      expect(rule).toBeNull();
      expect(await rows(f.assessment.id)).toBe(1);
      expect(
        (await prisma.attempts.findUniqueOrThrow({ where: { id: f.attempt.id } })).status,
      ).toBe('cancelled');
    });
  });

  describe('a refusal of the database', () => {
    it('AC-010-US4-11 a refused link rolls the exception row back: cancelling a cancelled attempt leaves one row, not two', async () => {
      const assessment = await cls.exam.publish({ maxAttempts: 1 });
      const student = await cls.student('A');
      const attempt = await createSubmittedAttempt(prisma, {
        assessmentId: assessment.id,
        enrollmentId: student.enrollment.id,
      });
      now = new Date();
      const cancel = () =>
        service.record(
          assessment.id,
          { type: 'cancellation', attemptId: attempt.id, reason: REASON } as unknown as Dto,
          actorOf(),
        );
      expect(await refusal(cancel())).toBeNull();

      const rule = await refusal(cancel());

      expect(rule).toBe('exception_attempts_state');
      expect(await rows(assessment.id)).toBe(1);
      const exceptions = await prisma.assessment_exceptions.findMany({
        where: { assessment_id: assessment.id },
      });
      expect(
        await prisma.notification_events.count({
          where: {
            event_type: 'exception_decision',
            entity_id: { in: exceptions.map((e) => e.id) },
          },
        }),
      ).toBe(1);
    });
  });
});
