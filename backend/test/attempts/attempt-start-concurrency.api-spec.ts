import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import type request from 'supertest';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { setEnrollmentStatus } from '../helpers/factories.js';
import { codeOf, createExamClass, type ExamClass, type Student } from './helpers.js';

const REPEAT = 20;

describe('starts at the same moment (US-4.2, BR6)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: SignedIn;
  let exam: ExamClass;
  let student: Student;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    admin = await loginAs(app, 'admin@lms.test');
    exam = await createExamClass(app, prisma, admin);
    student = await exam.student();
  });
  afterAll(() => app.close());

  const start = (assessmentId: string) =>
    student.session.post(`/api/assessments/${assessmentId}/attempts`);
  const attemptsOf = (assessmentId: string) =>
    prisma.attempts.findMany({
      where: { enrollment_id: student.enrollment.id, assessment_id: assessmentId },
    });
  const finalize = (assessmentId: string) =>
    prisma.$executeRaw`
      UPDATE attempts SET status = 'submitted'
       WHERE assessment_id = ${assessmentId}::uuid AND status = 'in_progress'`;
  /** Both answers show the same attempt in progress, and it is the only one in progress. */
  const expectOneAttempt = async (answers: request.Response[], assessmentId: string) => {
    for (const answer of answers) expect([200, 201]).toContain(answer.status);
    expect(answers.map((answer) => answer.status).sort()).toEqual([200, 201]);
    const [a, b] = answers.map((answer) => answer.body.data.attempt.id);
    expect(a).toBe(b);
    const running = (await attemptsOf(assessmentId)).filter((row) => row.status === 'in_progress');
    expect(running.map((row) => row.id)).toEqual([a]);
  };

  it('AC-007-US1-07 two starts: one attempt, and both answers show it', async () => {
    const assessment = await exam.publish({ maxAttempts: 100, singleChoiceItems: 1 });
    for (let round = 1; round <= REPEAT; round += 1) {
      const answers = await Promise.all([start(assessment.id), start(assessment.id)]);
      await expectOneAttempt(answers, assessment.id);
      expect(answers[0].body.data.attempt.attemptNo).toBe(round);
      await finalize(assessment.id);
    }
    expect(await attemptsOf(assessment.id)).toHaveLength(REPEAT);
  }, 60_000);

  it('AC-007-US1-07 two starts with one attempt left after a finalized one: never two new attempts', async () => {
    for (let round = 0; round < REPEAT; round += 1) {
      const assessment = await exam.publish({ maxAttempts: 2, singleChoiceItems: 1 });
      await start(assessment.id).expect(201);
      await finalize(assessment.id);
      const answers = await Promise.all([start(assessment.id), start(assessment.id)]);
      await expectOneAttempt(answers, assessment.id);
      expect(await attemptsOf(assessment.id)).toHaveLength(2);
    }
  }, 60_000);

  it('AC-007-US1-07 with a limit of 1 a second start resumes, and two starts never answer attempts_limit', async () => {
    const single = await exam.publish({ maxAttempts: 1, singleChoiceItems: 1 });
    const first = await start(single.id).expect(201);
    const second = await start(single.id).expect(200);
    expect(second.body.data.attempt.id).toBe(first.body.data.attempt.id);

    for (let round = 0; round < REPEAT; round += 1) {
      const assessment = await exam.publish({ maxAttempts: 1, singleChoiceItems: 1 });
      const answers = await Promise.all([start(assessment.id), start(assessment.id)]);
      await expectOneAttempt(answers, assessment.id);
    }
  }, 60_000);

  it('AC-007-US1-07 a start at the moment of a suspension: started before it, or refused', async () => {
    for (let round = 0; round < REPEAT; round += 1) {
      const assessment = await exam.publish({ singleChoiceItems: 1 });
      const [answer] = await Promise.all([
        start(assessment.id),
        setEnrollmentStatus(prisma, {
          enrollmentId: student.enrollment.id,
          status: 'suspended',
          changedBy: admin.user.id,
        }),
      ]);
      const attempts = await attemptsOf(assessment.id);
      if (answer.status === 201) {
        expect(attempts).toHaveLength(1);
        expect(attempts[0].status).toBe('in_progress');
      } else {
        expect(answer.status).toBe(409);
        expect(codeOf(answer)).toBe('attempts_active_enrollment');
        expect(attempts).toHaveLength(0);
      }
      await setEnrollmentStatus(prisma, {
        enrollmentId: student.enrollment.id,
        status: 'active',
        changedBy: admin.user.id,
      });
    }
  }, 60_000);
});
