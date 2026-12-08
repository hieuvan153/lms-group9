import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import {
  createAttempt,
  createClass,
  createEnrollment,
  createPublishedAssessment,
  createUser,
  setEnrollmentStatus,
} from '../../test/helpers/factories.js';
import { holdTransaction, waitForLockWaiters } from '../../test/helpers/locks.js';
import { ApiError } from '../common/api-error.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { BankPolicy } from '../policy/bank-policy.service.js';
import { DbClock } from '../prisma/db-clock.js';
import { ruleIdOf } from '../prisma/db-error.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { insertAttempt } from './attempt-statements.js';
import { AttemptsService } from './attempts.service.js';

describe('AttemptsService', () => {
  const prisma = new PrismaService(new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }));
  const clock = new DbClock(prisma);
  const service = new AttemptsService(
    prisma,
    clock,
    new BankPolicy(prisma),
    new NotificationsService(prisma, clock),
  );
  let adminId: string;
  let classId: string;

  beforeAll(async () => {
    await prisma.$connect();
    adminId = (await createUser(prisma, { roles: ['ADMIN'] })).id;
    classId = (await createClass(prisma, { status: 'active', createdBy: adminId })).id;
  });
  afterAll(() => prisma.$disconnect());

  const student = async () => {
    const user = await createUser(prisma, { roles: ['STUDENT'], grantedBy: adminId });
    const enrollment = await createEnrollment(prisma, {
      classId,
      studentId: user.id,
      approvedBy: adminId,
    });
    return { user, enrollment };
  };
  const refusal = async (work: Promise<unknown>) => {
    try {
      await work;
    } catch (error) {
      if (error instanceof ApiError) return `${error.getStatus()} ${error.code}`;
      throw error;
    }
    return 'not refused';
  };

  describe('startOrResume', () => {
    it('AC-007-US1-01 start: a new attempt with resumed false', async () => {
      const { user } = await student();
      const assessment = await createPublishedAssessment(prisma, { classId });
      const view = await service.startOrResume(assessment.id, user);
      expect(view).toMatchObject({ resumed: false, attempt: { attemptNo: 1 } });
      expect(view.items).toHaveLength(3);
    });

    it('AC-007-US1-06 resume: the attempt in progress with resumed true', async () => {
      const { user, enrollment } = await student();
      const assessment = await createPublishedAssessment(prisma, { classId });
      const attempt = await createAttempt(prisma, {
        enrollmentId: enrollment.id,
        assessmentId: assessment.id,
      });
      await expect(service.startOrResume(assessment.id, user)).resolves.toMatchObject({
        resumed: true,
        attempt: { id: attempt.id },
      });
    });

    it('AC-007-US1-07 unique violation → resume: parallel starts all return the one attempt', async () => {
      const { user } = await student();
      for (let round = 0; round < 10; round += 1) {
        const assessment = await createPublishedAssessment(prisma, {
          classId,
          singleChoiceItems: 1,
        });
        const views = await Promise.all(
          [1, 2, 3].map(() => service.startOrResume(assessment.id, user)),
        );
        expect(new Set(views.map((view) => view.attempt.id)).size).toBe(1);
        expect(views.filter((view) => !view.resumed)).toHaveLength(1);
      }
    });

    describe('a parallel start at a forced moment (plan D3 step 5)', () => {
      it('AC-007-US1-07 unique violation → resume: S1 waits for a start that is not committed yet', async () => {
        const { user, enrollment } = await student();
        const assessment = await createPublishedAssessment(prisma, { classId, maxAttempts: 3 });
        const held = await holdTransaction(prisma, (tx) =>
          insertAttempt(tx, enrollment.id, assessment.id),
        );
        const starting = service.startOrResume(assessment.id, user);
        await waitForLockWaiters(prisma);
        await held.commit();
        await expect(starting).resolves.toMatchObject({
          resumed: true,
          attempt: { id: held.value.id, attemptNo: 1 },
        });
      });

      it('AC-007-US1-07 attempt_start_conflict: the parallel start was finalized in the same instant', async () => {
        const { user, enrollment } = await student();
        const assessment = await createPublishedAssessment(prisma, { classId, maxAttempts: 3 });
        const held = await holdTransaction(prisma, async (tx) => {
          const attempt = await insertAttempt(tx, enrollment.id, assessment.id);
          await tx.$executeRaw`UPDATE attempts SET status = 'submitted' WHERE id = ${attempt.id}::uuid`;
          return attempt;
        });
        const starting = refusal(service.startOrResume(assessment.id, user));
        await waitForLockWaiters(prisma);
        await held.commit();
        expect(await starting).toBe('409 attempt_start_conflict');
      });

      it('AC-007-US1-07 attempts_limit → resume: the parallel start committed between the resume check and S1', async () => {
        const { user, enrollment } = await student();
        const assessment = await createPublishedAssessment(prisma, { classId, maxAttempts: 1 });
        // The BR17 check of the start reads question_bank_grants: holding that table stops the
        // start after its resume check, while the parallel start commits.
        const held = await holdTransaction(
          prisma,
          (tx) => tx.$executeRaw`LOCK TABLE question_bank_grants IN ACCESS EXCLUSIVE MODE`,
        );
        const starting = service.startOrResume(assessment.id, user);
        await waitForLockWaiters(prisma);
        const parallel = await createAttempt(prisma, {
          enrollmentId: enrollment.id,
          assessmentId: assessment.id,
        });
        await held.commit();
        await expect(starting).resolves.toMatchObject({
          resumed: true,
          attempt: { id: parallel.id },
        });
      });
    });

    it('AC-007-US1-04 a rule refusal of the start is left to the error filter', async () => {
      const { user, enrollment } = await student();
      const assessment = await createPublishedAssessment(prisma, { classId, maxAttempts: 1 });
      const attempt = await createAttempt(prisma, {
        enrollmentId: enrollment.id,
        assessmentId: assessment.id,
      });
      await prisma.$executeRaw`UPDATE attempts SET status = 'submitted' WHERE id = ${attempt.id}::uuid`;
      const error = await service.startOrResume(assessment.id, user).catch((caught) => caught);
      expect(ruleIdOf(error)).toBe('attempts_limit');
    });
  });

  describe('get', () => {
    it('AC-007-US1-08 own: the view of the attempt in progress', async () => {
      const { user, enrollment } = await student();
      const assessment = await createPublishedAssessment(prisma, { classId });
      const attempt = await createAttempt(prisma, {
        enrollmentId: enrollment.id,
        assessmentId: assessment.id,
      });
      const view = await service.get(attempt.id, user);
      expect(view).toMatchObject({ attempt: { id: attempt.id, status: 'in_progress' } });
      expect(view).toHaveProperty('items');
    });

    it('AC-007-US1-11 foreign: another student gets 403', async () => {
      const owner = await student();
      const other = await student();
      const assessment = await createPublishedAssessment(prisma, { classId });
      const attempt = await createAttempt(prisma, {
        enrollmentId: owner.enrollment.id,
        assessmentId: assessment.id,
      });
      expect(await refusal(service.get(attempt.id, other.user))).toBe('403 not_allowed');
    });

    it('AC-007-US3-08 finalized: the confirmation without items', async () => {
      const { user, enrollment } = await student();
      const assessment = await createPublishedAssessment(prisma, { classId });
      const attempt = await createAttempt(prisma, {
        enrollmentId: enrollment.id,
        assessmentId: assessment.id,
      });
      await prisma.$executeRaw`UPDATE attempts SET status = 'submitted' WHERE id = ${attempt.id}::uuid`;
      const confirmation = await service.get(attempt.id, user);
      expect(confirmation).toMatchObject({ attempt: { status: 'submitted' }, itemCount: 3 });
      expect(confirmation).not.toHaveProperty('items');
    });
  });

  describe('listMyAssessments', () => {
    it('AC-007-US4-01 list: the published assessments of the class with the counts, by opening time', async () => {
      const { user, enrollment } = await student();
      const later = await createPublishedAssessment(prisma, {
        classId,
        openInSeconds: 60,
        closeInSeconds: 120,
      });
      const open = await createPublishedAssessment(prisma, { classId, openInSeconds: -60 });
      await createAttempt(prisma, { enrollmentId: enrollment.id, assessmentId: open.id });
      const page = await service.listMyAssessments(user, { page: 1, limit: 100 });
      const mine = page.items.filter(({ id }) => [later.id, open.id].includes(id));
      expect(mine.map(({ id, state, attemptsUsed }) => ({ id, state, attemptsUsed }))).toEqual([
        { id: open.id, state: 'open', attemptsUsed: 1 },
        { id: later.id, state: 'upcoming', attemptsUsed: 0 },
      ]);
      expect(page).toMatchObject({ page: 1, limit: 100, total: page.items.length });
    });
  });

  describe('getMyAssessment', () => {
    it('AC-007-US4-04 a listed assessment, and 403 for an assessment of another class', async () => {
      const { user } = await student();
      const listed = await createPublishedAssessment(prisma, { classId });
      const otherClass = await createClass(prisma, { status: 'active', createdBy: adminId });
      const foreign = await createPublishedAssessment(prisma, { classId: otherClass.id });
      await expect(service.getMyAssessment(listed.id, user)).resolves.toMatchObject({
        id: listed.id,
        attemptsAllowed: 1,
        state: 'open',
      });
      expect(await refusal(service.getMyAssessment(foreign.id, user))).toBe('403 not_allowed');
    });
  });

  describe('saveResponse', () => {
    const sitting = async () => {
      const { user, enrollment } = await student();
      const assessment = await createPublishedAssessment(prisma, { classId });
      const attempt = await createAttempt(prisma, {
        enrollmentId: enrollment.id,
        assessmentId: assessment.id,
      });
      const [item] = assessment.assessment_items;
      const options = item.question_versions.question_options.map(({ id }) => id);
      const save = (revision: number, selectedOptionId: string) =>
        service.saveResponse(attempt.id, item.id, { revision, selectedOptionId }, user);
      return { attempt, item, options, save };
    };

    it('AC-007-US2-01 applied: the stored answer with its revision, the deadline and the server time', async () => {
      const { attempt, item, options, save } = await sitting();
      await expect(save(1, options[0])).resolves.toEqual({
        itemId: item.id,
        applied: true,
        revision: 1,
        selectedOptionId: options[0],
        textAnswer: null,
        selectedOptionIds: [],
        savedAt: expect.any(Date),
        deadlineAt: attempt.deadline_at,
        serverNow: expect.any(Date),
      });
    });

    it('AC-007-US2-10 ignored: an older revision answers the stored answer', async () => {
      const { options, save } = await sitting();
      await save(4, options[1]);
      await expect(save(2, options[0])).resolves.toMatchObject({
        applied: false,
        revision: 4,
        selectedOptionId: options[1],
      });
    });

    it('AC-007-US2-04 attempt closed: the rule of the database is left to the error filter', async () => {
      const { attempt, options, save } = await sitting();
      await prisma.$executeRaw`UPDATE attempts SET status = 'submitted' WHERE id = ${attempt.id}::uuid`;
      const error = await save(1, options[0]).catch((caught) => caught);
      expect(ruleIdOf(error)).toBe('responses_attempt_open');
    });
  });

  describe('submit and afterFinalize', () => {
    const sitting = async (options: { classId?: string } = {}) => {
      const target = options.classId ?? classId;
      const user = await createUser(prisma, { roles: ['STUDENT'], grantedBy: adminId });
      const enrollment = await createEnrollment(prisma, {
        classId: target,
        studentId: user.id,
        approvedBy: adminId,
      });
      const assessment = await createPublishedAssessment(prisma, { classId: target });
      const attempt = await createAttempt(prisma, {
        enrollmentId: enrollment.id,
        assessmentId: assessment.id,
      });
      return { user, enrollment, assessment, attempt };
    };
    const recordsOf = async (attemptId: string) => ({
      confirmations: await prisma.notification_events.count({
        where: { entity_id: attemptId, event_type: 'submission_confirmed' },
      }),
      changes: await prisma.notification_events.count({
        where: { entity_id: attemptId, event_type: 'assessment_change' },
      }),
      audit: await prisma.audit_logs.count({ where: { entity_id: attemptId } }),
    });

    it('AC-007-US3-02 notification once: one confirmation however often the attempt is submitted', async () => {
      const { user, attempt } = await sitting();
      const first = await service.submit(attempt.id, user);
      const again = await service.submit(attempt.id, user);
      expect(again.attempt).toEqual(first.attempt);
      expect(await recordsOf(attempt.id)).toEqual({ confirmations: 1, changes: 0, audit: 0 });
    });

    it('AC-007-US1-09 enrollment inactive: the audit row and the notification to the responsible lecturer', async () => {
      const { user, enrollment, attempt } = await sitting();
      await setEnrollmentStatus(prisma, {
        enrollmentId: enrollment.id,
        status: 'withdrawn',
        changedBy: adminId,
      });
      await service.submit(attempt.id, user);
      expect(await recordsOf(attempt.id)).toEqual({ confirmations: 1, changes: 1, audit: 1 });
      const [row] = await prisma.audit_logs.findMany({ where: { entity_id: attempt.id } });
      expect(row.new_data).toMatchObject({
        enrollment_status: 'withdrawn',
        attempt_status: 'submitted',
      });
    });

    it('AC-007-US1-09 no responsible lecturer → audit only', async () => {
      const lonely = await createClass(prisma, { status: 'active', createdBy: adminId });
      const { user, enrollment, attempt } = await sitting({ classId: lonely.id });
      await setEnrollmentStatus(prisma, {
        enrollmentId: enrollment.id,
        status: 'suspended',
        changedBy: adminId,
      });
      await prisma.$transaction([
        prisma.$executeRaw`UPDATE teaching_assignments SET valid_to = statement_timestamp(), end_reason = 'Test fixture' WHERE class_id = ${lonely.id}::uuid AND valid_to IS NULL`,
        prisma.$executeRaw`UPDATE classes SET status = 'closed' WHERE id = ${lonely.id}::uuid`,
      ]);
      await service.submit(attempt.id, user);
      expect(await recordsOf(attempt.id)).toEqual({ confirmations: 1, changes: 0, audit: 1 });
    });
  });

  describe('cancelled assessment (plan D11)', () => {
    const cancelledSitting = async () => {
      const { user, enrollment } = await student();
      const assessment = await createPublishedAssessment(prisma, { classId });
      const attempt = await createAttempt(prisma, {
        enrollmentId: enrollment.id,
        assessmentId: assessment.id,
      });
      await prisma.$executeRaw`UPDATE assessments SET status = 'cancelled' WHERE id = ${assessment.id}::uuid`;
      return { user, assessment, attempt };
    };
    const statusOf = async (attemptId: string) =>
      (await prisma.attempts.findUniqueOrThrow({ where: { id: attemptId } })).status;

    it('AC-007-US1-17 get: cancels the attempt and answers its confirmation', async () => {
      const { user, attempt } = await cancelledSitting();
      await expect(service.get(attempt.id, user)).resolves.toMatchObject({
        attempt: { status: 'cancelled' },
        assessment: { status: 'cancelled' },
      });
      expect(await statusOf(attempt.id)).toBe('cancelled');
    });

    it('AC-007-US2-13 save: 409 attempt_assessment_cancelled', async () => {
      const { user, assessment, attempt } = await cancelledSitting();
      const [item] = assessment.assessment_items;
      const save = service.saveResponse(
        attempt.id,
        item.id,
        { revision: 1, selectedOptionId: item.question_versions.question_options[0].id },
        user,
      );
      expect(await refusal(save)).toBe('409 attempt_assessment_cancelled');
      expect(await prisma.responses.count({ where: { attempt_id: attempt.id } })).toBe(0);
    });

    it('AC-007-US3-13 submit: nothing is submitted and no notification is written', async () => {
      const { user, attempt } = await cancelledSitting();
      await expect(service.submit(attempt.id, user)).resolves.toMatchObject({
        attempt: { status: 'cancelled' },
      });
      expect(await prisma.notification_events.count({ where: { entity_id: attempt.id } })).toBe(0);
    });
  });
});
