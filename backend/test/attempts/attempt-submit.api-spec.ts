import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { createExamClass, NOT_ALLOWED, pause, type ExamClass } from './helpers.js';

describe('submit an attempt (US-4.4)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: SignedIn;
  let exam: ExamClass;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    admin = await loginAs(app, 'admin@lms.test');
    exam = await createExamClass(app, prisma, admin);
  });
  afterAll(() => app.close());

  const sitting = async (options: Parameters<ExamClass['publish']>[0] = {}) => {
    const student = await exam.student();
    const assessment = await exam.publish(options);
    const start = () => student.session.post(`/api/assessments/${assessment.id}/attempts`);
    const view = (await start().expect(201)).body.data;
    const attemptId: string = view.attempt.id;
    const submit = (session = student.session) => session.post(`/api/attempts/${attemptId}/submit`);
    return { student, assessment, view, attemptId, start, submit };
  };
  const eventsOf = (attemptId: string) =>
    prisma.notification_events.findMany({
      where: { entity_id: attemptId, event_type: 'submission_confirmed' },
      include: { notifications: true },
    });

  it('AC-007-US3-01 submit: the confirmation with the server time and the number of answered questions', async () => {
    const { student, assessment, view, attemptId, submit } = await sitting();
    const [single] = assessment.assessment_items;
    await student.session
      .put(`/api/attempts/${attemptId}/responses/${single.id}`, {
        revision: 1,
        selectedOptionId: single.question_versions.question_options[0].id,
      })
      .expect(200);
    const [{ now }] = await prisma.$queryRaw<{ now: Date }[]>`SELECT now()`;
    const { body } = await submit().expect(200);
    expect(body.data).toEqual({
      attempt: {
        id: attemptId,
        attemptNo: 1,
        status: 'submitted',
        startedAt: view.attempt.startedAt,
        deadlineAt: view.attempt.deadlineAt,
        finalizedAt: expect.any(String),
      },
      serverNow: expect.any(String),
      assessment: { id: assessment.id, title: assessment.title, status: 'published' },
      answeredCount: 1,
      itemCount: 3,
    });
    expect(
      Math.abs(new Date(body.data.attempt.finalizedAt).getTime() - now.getTime()),
    ).toBeLessThan(5000);
    const row = await prisma.attempts.findUniqueOrThrow({ where: { id: attemptId } });
    expect(row.status).toBe('submitted');
    expect(row.finalized_at!.toISOString()).toBe(body.data.attempt.finalizedAt);
  });

  it('AC-007-US3-02 AC-011-US2-05 second submit: the same confirmation, the same time, and one notification', async () => {
    const { student, assessment, attemptId, submit } = await sitting();
    const first = (await submit().expect(200)).body.data;
    for (let round = 0; round < 2; round += 1) {
      const again = (await submit().expect(200)).body.data;
      expect(again.attempt).toEqual(first.attempt);
    }
    const events = await eventsOf(attemptId);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      entity_type: 'attempt',
      actor_id: student.user.id,
      payload: {
        title: assessment.title,
        classId: exam.klass.id,
        assessmentId: assessment.id,
        submittedAt: first.attempt.finalizedAt,
        automatic: false,
      },
    });
    expect(events[0].notifications.map(({ recipient_id }) => recipient_id)).toEqual([
      student.user.id,
    ]);
    const inbox = await student.session.get('/api/notifications').expect(200);
    expect(inbox.body.data).toContainEqual(
      expect.objectContaining({
        id: events[0].notifications[0].id,
        eventType: 'submission_confirmed',
        entityId: attemptId,
        title: assessment.title,
      }),
    );
  });

  it('AC-007-US3-01 answeredCount: a text that is not null counts as an answer, also an empty or blank one', async () => {
    const { student, assessment, attemptId, submit } = await sitting();
    const [, , fillBlank] = assessment.assessment_items;
    for (const [revision, textAnswer] of [
      [1, ''],
      [2, '   '],
    ] as const) {
      const { body } = await student.session
        .put(`/api/attempts/${attemptId}/responses/${fillBlank.id}`, { revision, textAnswer })
        .expect(200);
      expect(body.data).toMatchObject({ applied: true, textAnswer });
    }
    expect((await submit().expect(200)).body.data).toMatchObject({
      answeredCount: 1,
      itemCount: 3,
    });
  });

  it('AC-007-US3-08 confirmation without items: a GET after the submission shows no question', async () => {
    const { student, attemptId, submit } = await sitting();
    const confirmation = (await submit().expect(200)).body.data;
    const { body } = await student.session.get(`/api/attempts/${attemptId}`).expect(200);
    expect(body.data).toEqual({ ...confirmation, serverNow: expect.any(String) });
    expect(body.data).not.toHaveProperty('items');
    expect(body.data).not.toHaveProperty('responses');
  });

  it('AC-007-US3-03 after the deadline: a submission before the job runs is auto_submitted', async () => {
    const { attemptId, submit } = await sitting({ closeInSeconds: 3 });
    await pause(3100);
    const { body } = await submit().expect(200);
    expect(body.data.attempt.status).toBe('auto_submitted');
    const [event] = await eventsOf(attemptId);
    expect(event.payload).toMatchObject({ automatic: true });
  }, 30_000);

  it('AC-007-US3-09 403: another student, a lecturer and an Admin cannot submit the attempt', async () => {
    const { attemptId, submit } = await sitting();
    const other = await exam.student();
    for (const session of [other.session, exam.lecturer.session, admin]) {
      expect((await submit(session).expect(403)).body).toEqual(NOT_ALLOWED);
    }
    const row = await prisma.attempts.findUniqueOrThrow({ where: { id: attemptId } });
    expect(row.status).toBe('in_progress');
    expect(await eventsOf(attemptId)).toHaveLength(0);
  });

  it('AC-007-US3-01 a finalized attempt is not resumed: the next start creates attempt 2', async () => {
    const { attemptId, start, submit } = await sitting({ maxAttempts: 2 });
    await submit().expect(200);
    const next = (await start().expect(201)).body.data;
    expect(next).toMatchObject({ resumed: false, attempt: { attemptNo: 2 } });
    expect(next.attempt.id).not.toBe(attemptId);
  });
});
