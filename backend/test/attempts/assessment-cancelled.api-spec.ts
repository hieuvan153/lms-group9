import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AttemptsService } from '../../src/attempts/attempts.service.js';
import { AutoSubmitJob } from '../../src/attempts/auto-submit.job.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { setEnrollmentStatus } from '../helpers/factories.js';
import { codeOf, createExamClass, NOT_ALLOWED, pause, type ExamClass } from './helpers.js';

describe('attempts of a cancelled assessment (decision C9)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let service: AttemptsService;
  let admin: SignedIn;
  let exam: ExamClass;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    service = app.get(AttemptsService);
    admin = await loginAs(app, 'admin@lms.test');
    exam = await createExamClass(app, prisma, admin);
  });
  afterAll(() => app.close());

  type Assessment = Awaited<ReturnType<ExamClass['publish']>>;
  const cancel = (assessmentId: string) =>
    prisma.$executeRaw`UPDATE assessments SET status = 'cancelled' WHERE id = ${assessmentId}::uuid`;
  /** A new student with an attempt in progress and one saved answer (Q1, revision 1). */
  const sitting = async (assessment: Assessment) => {
    const student = await exam.student();
    const view = (
      await student.session.post(`/api/assessments/${assessment.id}/attempts`).expect(201)
    ).body.data;
    const attemptId: string = view.attempt.id;
    const [single] = assessment.assessment_items;
    const [a, b] = single.question_versions.question_options.map(({ id }) => id);
    await student.session
      .put(`/api/attempts/${attemptId}/responses/${single.id}`, {
        revision: 1,
        selectedOptionId: a,
      })
      .expect(200);
    const saveAgain = () =>
      student.session.put(`/api/attempts/${attemptId}/responses/${single.id}`, {
        revision: 2,
        selectedOptionId: b,
      });
    return { student, attemptId, single, saved: a, saveAgain };
  };
  const rowOf = (attemptId: string) =>
    prisma.attempts.findUniqueOrThrow({ where: { id: attemptId } });
  /** No submission confirmation and no audit row for any of these attempts. */
  const expectNoRecord = async (attemptIds: string[]) => {
    expect(
      await prisma.notification_events.count({ where: { entity_id: { in: attemptIds } } }),
    ).toBe(0);
    expect(await prisma.audit_logs.count({ where: { entity_id: { in: attemptIds } } })).toBe(0);
  };

  describe('at the next request of the student', () => {
    let assessment: Assessment;
    let current: Awaited<ReturnType<typeof sitting>>;

    beforeAll(async () => {
      assessment = await exam.publish();
      current = await sitting(assessment);
      await cancel(assessment.id);
    });

    it('AC-007-US2-13 save: refused with attempt_assessment_cancelled and nothing is stored', async () => {
      const response = await current.saveAgain().expect(409);
      expect(response.body.error).toEqual({
        code: 'attempt_assessment_cancelled',
        message: 'This assessment was cancelled.',
      });
      const stored = await prisma.responses.findMany({ where: { attempt_id: current.attemptId } });
      expect(stored).toEqual([
        expect.objectContaining({ selected_option_id: current.saved, revision: 1 }),
      ]);
    });

    it('AC-007-US1-17 get: the confirmation of the cancelled attempt, and the attempt row is cancelled', async () => {
      const { body } = await current.student.session
        .get(`/api/attempts/${current.attemptId}`)
        .expect(200);
      expect(body.data).toMatchObject({
        attempt: { id: current.attemptId, status: 'cancelled', finalizedAt: expect.any(String) },
        assessment: { id: assessment.id, status: 'cancelled' },
        answeredCount: 1,
        itemCount: 3,
      });
      expect(body.data).not.toHaveProperty('items');
      const row = await rowOf(current.attemptId);
      expect(row.status).toBe('cancelled');
      expect(row.finalized_at!.toISOString()).toBe(body.data.attempt.finalizedAt);
    });

    it('AC-007-US3-13 submit: the same confirmation, nothing is submitted', async () => {
      const { body } = await current.student.session
        .post(`/api/attempts/${current.attemptId}/submit`)
        .expect(200);
      expect(body.data).toMatchObject({
        attempt: { status: 'cancelled' },
        assessment: { status: 'cancelled' },
      });
      expect((await rowOf(current.attemptId)).status).toBe('cancelled');
      await expectNoRecord([current.attemptId]);
    });

    it('AC-007-US1-17 new start: refused with attempts_published_assessment', async () => {
      const response = await current.student.session
        .post(`/api/assessments/${assessment.id}/attempts`)
        .expect(409);
      expect(codeOf(response)).toBe('attempts_published_assessment');
    });

    it('AC-007-US4-03 absent from the list: not listed, and its address answers 403', async () => {
      const list = await current.student.session.get('/api/me/assessments').expect(200);
      expect(list.body.data.map(({ id }: { id: string }) => id)).not.toContain(assessment.id);
      const one = await current.student.session
        .get(`/api/me/assessments/${assessment.id}`)
        .expect(403);
      expect(one.body).toEqual(NOT_ALLOWED);
    });

    it('AC-007-US1-17 keeps attempt_no: the cancelled attempt counts as used', async () => {
      expect(await rowOf(current.attemptId)).toMatchObject({ attempt_no: 1, status: 'cancelled' });
    });
  });

  it('AC-007-US3-14 a save into an attempt submitted before the cancellation answers responses_attempt_open', async () => {
    const assessment = await exam.publish();
    const submitted = await sitting(assessment);
    await submitted.student.session.post(`/api/attempts/${submitted.attemptId}/submit`).expect(200);
    await cancel(assessment.id);
    const response = await submitted.saveAgain().expect(409);
    expect(codeOf(response)).toBe('responses_attempt_open');
    expect((await rowOf(submitted.attemptId)).status).toBe('submitted');
  });

  describe('by the job, for students who are not on the page', () => {
    it('AC-007-US3-12 returns 2: both attempts are cancelled with their answers kept, and a second call returns 0', async () => {
      await service.cancelAttemptsOfCancelledAssessments();
      const assessment = await exam.publish();
      const [one, two] = [await sitting(assessment), await sitting(assessment)];
      const submitted = await sitting(assessment);
      await submitted.student.session
        .post(`/api/attempts/${submitted.attemptId}/submit`)
        .expect(200);
      const before = await rowOf(submitted.attemptId);
      await setEnrollmentStatus(prisma, {
        enrollmentId: two.student.enrollment.id,
        status: 'suspended',
        changedBy: admin.user.id,
      });
      await cancel(assessment.id);

      expect(await service.cancelAttemptsOfCancelledAssessments()).toBe(2);
      for (const { attemptId } of [one, two]) {
        const row = await rowOf(attemptId);
        expect(row).toMatchObject({ status: 'cancelled', attempt_no: 1 });
        expect(row.finalized_at).toBeInstanceOf(Date);
        expect(await prisma.responses.count({ where: { attempt_id: attemptId } })).toBe(1);
      }
      expect(await service.cancelAttemptsOfCancelledAssessments()).toBe(0);
      await expectNoRecord([one.attemptId, two.attemptId]);
      expect(await rowOf(submitted.attemptId)).toEqual(before);
    });

    it('AC-007-US3-12 overdue attempt: cancelled, not auto_submitted, by the service calls and by one tick', async () => {
      const forCalls = await exam.publish({ closeInSeconds: 3 });
      const forTick = await exam.publish({ closeInSeconds: 3 });
      const [byCalls, byTick] = [await sitting(forCalls), await sitting(forTick)];
      await pause(3100);
      await cancel(forCalls.id);
      await cancel(forTick.id);

      await service.finalizeOverdueAttempts();
      expect((await rowOf(byCalls.attemptId)).status).toBe('in_progress');
      await service.cancelAttemptsOfCancelledAssessments();
      expect((await rowOf(byCalls.attemptId)).status).toBe('cancelled');

      const job = new AutoSubmitJob(service, new ConfigService({ AUTO_SUBMIT_INTERVAL_MS: 0 }));
      await job.tick();
      expect((await rowOf(byTick.attemptId)).status).toBe('cancelled');
      await expectNoRecord([byCalls.attemptId, byTick.attemptId]);
    }, 30_000);
  });
});
