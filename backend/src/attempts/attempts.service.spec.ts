import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import {
  createAttempt,
  createClass,
  createEnrollment,
  createPublishedAssessment,
  createUser,
} from '../../test/helpers/factories.js';
import { ApiError } from '../common/api-error.js';
import { BankPolicy } from '../policy/bank-policy.service.js';
import { DbClock } from '../prisma/db-clock.js';
import { ruleIdOf } from '../prisma/db-error.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AttemptsService } from './attempts.service.js';

describe('AttemptsService', () => {
  const prisma = new PrismaService(new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }));
  const service = new AttemptsService(prisma, new DbClock(prisma), new BankPolicy(prisma));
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
});
