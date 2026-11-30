import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { AttemptsService } from '../../src/attempts/attempts.service.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs } from '../helpers/auth.js';
import { holdTransaction, waitForLockWaiters } from '../helpers/locks.js';
import { codeOf, createExamClass, pause, type ExamClass, type Student } from './helpers.js';

const REPEAT = 20;

describe('finalization at the same moment (US-4.4, NFR4)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let service: AttemptsService;
  let exam: ExamClass;
  let student: Student;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    service = app.get(AttemptsService);
    exam = await createExamClass(app, prisma, await loginAs(app, 'admin@lms.test'));
    student = await exam.student();
  });
  afterAll(() => app.close());

  const start = async (assessmentId: string): Promise<string> =>
    (await student.session.post(`/api/assessments/${assessmentId}/attempts`).expect(201)).body.data
      .attempt.id;
  const submit = (attemptId: string) => student.session.post(`/api/attempts/${attemptId}/submit`);
  const confirmations = (attemptId: string) =>
    prisma.notification_events.count({
      where: { entity_id: attemptId, event_type: 'submission_confirmed' },
    });
  /** Two submissions and one run of the job at once: one finalization, one confirmation. */
  const race = async (attemptId: string, status: string) => {
    const [first, second] = await Promise.all([
      submit(attemptId),
      submit(attemptId),
      service.finalizeOverdueAttempts(),
    ]);
    for (const answer of [first, second]) expect(answer.status).toBe(200);
    expect(first.body.data.attempt).toEqual(second.body.data.attempt);
    expect(first.body.data.attempt.status).toBe(status);
    const row = await prisma.attempts.findUniqueOrThrow({ where: { id: attemptId } });
    expect(row.status).toBe(status);
    expect(row.finalized_at!.toISOString()).toBe(first.body.data.attempt.finalizedAt);
    expect(await confirmations(attemptId)).toBe(1);
  };

  it('AC-007-US3-05 two submissions at once before the deadline, while a run of the job leaves the attempt alone', async () => {
    const assessment = await exam.publish({ maxAttempts: 100, singleChoiceItems: 1 });
    for (let round = 0; round < REPEAT; round += 1) {
      await race(await start(assessment.id), 'submitted');
    }
  }, 60_000);

  it('AC-007-US3-05 two submissions and the job on an overdue attempt', async () => {
    for (let round = 0; round < REPEAT; round += 1) {
      const assessment = await exam.publish({ closeInSeconds: 2, singleChoiceItems: 1 });
      const attemptId = await start(assessment.id);
      const { deadline_at } = await prisma.attempts.findUniqueOrThrow({ where: { id: attemptId } });
      await pause(Math.max(0, deadline_at.getTime() - Date.now()) + 100);
      await race(attemptId, 'auto_submitted');
    }
  }, 120_000);

  describe('cancelled assessment (plan D7)', () => {
    const cancel = (assessmentId: string) =>
      prisma.$executeRaw`UPDATE assessments SET status = 'cancelled' WHERE id = ${assessmentId}::uuid`;
    /** After the job's S5 the attempt has one final state and one finalization time. */
    const settled = async (attemptId: string) => {
      await service.cancelAttemptsOfCancelledAssessments();
      const row = await prisma.attempts.findUniqueOrThrow({ where: { id: attemptId } });
      expect(row.finalized_at).toBeInstanceOf(Date);
      return row;
    };

    it('AC-007-US3-13 a cancellation committed while submit waits for the attempt wins without a confirmation', async () => {
      const assessment = await exam.publish({ singleChoiceItems: 1 });
      const attemptId = await start(assessment.id);
      const held = await holdTransaction(
        prisma,
        (tx) => tx.$queryRaw`SELECT id FROM attempts WHERE id = ${attemptId}::uuid FOR UPDATE`,
      );
      const submitting = submit(attemptId).then((response) => response);
      try {
        await waitForLockWaiters(prisma);
        await exam.lecturer.session
          .post(`/api/assessments/${assessment.id}/cancel`, { reason: 'Cancel before submission' })
          .expect(200);
      } finally {
        await held.commit();
      }
      const answer = await submitting;
      expect(answer.status).toBe(200);
      expect(answer.body.data).toMatchObject({
        attempt: { status: 'cancelled' },
        assessment: { status: 'cancelled' },
      });
      expect((await settled(attemptId)).status).toBe('cancelled');
      expect(await confirmations(attemptId)).toBe(0);
      expect(await prisma.results.count({ where: { attempt_id: attemptId } })).toBe(0);
    });

    it('AC-007-US2-13 a save waiting for the attempt cannot write after cancellation commits', async () => {
      const assessment = await exam.publish({ singleChoiceItems: 1 });
      const attemptId = await start(assessment.id);
      const [item] = assessment.assessment_items;
      const held = await holdTransaction(
        prisma,
        (tx) => tx.$queryRaw`SELECT id FROM attempts WHERE id = ${attemptId}::uuid FOR UPDATE`,
      );
      const saving = student.session
        .put(`/api/attempts/${attemptId}/responses/${item.id}`, {
          revision: 1,
          selectedOptionId: item.question_versions.question_options[0].id,
        })
        .then((response) => response);
      try {
        await waitForLockWaiters(prisma);
        await cancel(assessment.id);
      } finally {
        await held.commit();
      }
      const answer = await saving;
      expect(answer.status).toBe(409);
      expect(codeOf(answer)).toBe('attempt_assessment_cancelled');
      expect(await prisma.responses.count({ where: { attempt_id: attemptId } })).toBe(0);
      expect((await settled(attemptId)).status).toBe('cancelled');
    });

    it('AC-007-US3-12 auto-submit observes a cancellation that commits while it waits for the assessment', async () => {
      const assessment = await exam.publish({ closeInSeconds: 2, singleChoiceItems: 1 });
      const attemptId = await start(assessment.id);
      const { deadline_at } = await prisma.attempts.findUniqueOrThrow({ where: { id: attemptId } });
      await pause(Math.max(0, deadline_at.getTime() - Date.now()) + 100);
      const held = await holdTransaction(
        prisma,
        (tx) =>
          tx.$executeRaw`UPDATE assessments SET status = 'cancelled' WHERE id = ${assessment.id}::uuid`,
      );
      const finalizing = service.finalizeOverdueAttempts();
      try {
        await waitForLockWaiters(prisma);
      } finally {
        await held.commit();
      }
      expect(await finalizing).toBe(0);
      expect((await settled(attemptId)).status).toBe('cancelled');
      expect(await confirmations(attemptId)).toBe(0);
    }, 15_000);

    it('AC-007-US2-13 cancelled assessment: a save at the moment of the cancellation is stored before it or refused', async () => {
      for (let round = 0; round < REPEAT; round += 1) {
        const assessment = await exam.publish({ singleChoiceItems: 1 });
        const attemptId = await start(assessment.id);
        const [item] = assessment.assessment_items;
        const option = item.question_versions.question_options[0].id;
        const [answer] = await Promise.all([
          student.session.put(`/api/attempts/${attemptId}/responses/${item.id}`, {
            revision: 1,
            selectedOptionId: option,
          }),
          cancel(assessment.id),
        ]);
        const stored = await prisma.responses.count({ where: { attempt_id: attemptId } });
        if (answer.status === 200) {
          expect(stored).toBe(1);
        } else {
          expect(answer.status).toBe(409);
          expect(codeOf(answer)).toBe('attempt_assessment_cancelled');
          expect(stored).toBe(0);
        }
        expect((await settled(attemptId)).status).toBe('cancelled');
        expect(await confirmations(attemptId)).toBe(0);
      }
    }, 60_000);

    it('AC-007-US3-13 cancelled assessment: a submission at the moment of the cancellation is submitted or cancelled, never both', async () => {
      for (let round = 0; round < REPEAT; round += 1) {
        const assessment = await exam.publish({ singleChoiceItems: 1 });
        const attemptId = await start(assessment.id);
        const [answer] = await Promise.all([submit(attemptId), cancel(assessment.id)]);
        expect(answer.status).toBe(200);
        const status = answer.body.data.attempt.status;
        expect(['submitted', 'cancelled']).toContain(status);
        const row = await settled(attemptId);
        expect(row.status).toBe(status);
        expect(row.finalized_at!.toISOString()).toBe(answer.body.data.attempt.finalizedAt);
        expect(await confirmations(attemptId)).toBe(status === 'submitted' ? 1 : 0);
      }
    }, 60_000);
  });
});
