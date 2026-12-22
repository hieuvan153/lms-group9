import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AttemptsService } from '../../src/attempts/attempts.service.js';
import { AutoSubmitJob } from '../../src/attempts/auto-submit.job.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { createAttempt, createResponse, setEnrollmentStatus } from '../helpers/factories.js';
import { createExamClass, pause, type ExamClass } from './helpers.js';

describe('automatic submission at the deadline (US-4.4, NFR3)', () => {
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

  /** `count` attempts of new students on one assessment that closes in `closeInSeconds`. */
  const attemptsOn = async (count: number, closeInSeconds: number) => {
    const students = [];
    for (let i = 0; i < count; i += 1) students.push(await exam.student());
    const assessment = await exam.publish({ closeInSeconds });
    const sittings = [];
    for (const student of students) {
      const attempt = await createAttempt(prisma, {
        enrollmentId: student.enrollment.id,
        assessmentId: assessment.id,
      });
      sittings.push({ student, attempt });
    }
    return { assessment, sittings };
  };
  const rowOf = (attemptId: string) =>
    prisma.attempts.findUniqueOrThrow({ where: { id: attemptId } });
  const eventsOf = (attemptId: string) =>
    prisma.notification_events.findMany({
      where: { entity_id: attemptId },
      include: { notifications: true },
    });

  it('AC-007-US3-04 AC-011-US2-05 overdue: finalized as auto_submitted with the saved answers, once, with one notification', async () => {
    await service.finalizeOverdueAttempts();
    const { assessment, sittings } = await attemptsOn(1, 3);
    const [{ student, attempt }] = sittings;
    const running = await attemptsOn(1, 3600);
    const item = assessment.assessment_items[0];
    const option = item.question_versions.question_options[1].id;
    await createResponse(prisma, {
      attemptId: attempt.id,
      itemId: item.id,
      answer: { selectedOptionId: option },
      revision: 4,
    });
    await pause(3100);

    // The sweep covers the shared test database, including overdue fixtures of other suites.
    expect(await service.finalizeOverdueAttempts()).toBeGreaterThanOrEqual(1);
    const row = await rowOf(attempt.id);
    expect(row.status).toBe('auto_submitted');
    expect(row.finalized_at!.getTime()).toBeGreaterThanOrEqual(row.deadline_at.getTime());
    expect(await rowOf(running.sittings[0].attempt.id)).toMatchObject({ status: 'in_progress' });
    expect(await prisma.responses.findMany({ where: { attempt_id: attempt.id } })).toEqual([
      expect.objectContaining({ selected_option_id: option, revision: 4 }),
    ]);

    await service.finalizeOverdueAttempts();
    expect((await rowOf(attempt.id)).finalized_at).toEqual(row.finalized_at);
    const events = await eventsOf(attempt.id);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      event_type: 'submission_confirmed',
      entity_type: 'attempt',
      actor_id: null,
      payload: {
        title: assessment.title,
        classId: exam.klass.id,
        assessmentId: assessment.id,
        submittedAt: row.finalized_at!.toISOString(),
        automatic: true,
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
        payload: events[0].payload,
      }),
    );
  }, 30_000);

  it('AC-007-US3-10 enrollment inactive: finalized too, with the audit row and a notification to the responsible lecturer', async () => {
    const { assessment, sittings } = await attemptsOn(2, 3);
    const [suspended, active] = sittings;
    await setEnrollmentStatus(prisma, {
      enrollmentId: suspended.student.enrollment.id,
      status: 'suspended',
      changedBy: admin.user.id,
    });
    await pause(3100);
    await service.finalizeOverdueAttempts();

    for (const { attempt } of sittings) {
      expect((await rowOf(attempt.id)).status).toBe('auto_submitted');
    }
    const audit = await prisma.audit_logs.findMany({
      where: { entity_id: { in: sittings.map(({ attempt }) => attempt.id) } },
    });
    expect(audit).toEqual([
      expect.objectContaining({
        actor_id: null,
        action: 'attempt.finalized_enrollment_inactive',
        entity_type: 'attempt',
        entity_id: suspended.attempt.id,
        new_data: {
          enrollment_id: suspended.student.enrollment.id,
          enrollment_status: 'suspended',
          assessment_id: assessment.id,
          attempt_status: 'auto_submitted',
        },
      }),
    ]);
    const changes = await prisma.notification_events.findMany({
      where: { event_type: 'assessment_change', entity_id: suspended.attempt.id },
      include: { notifications: true },
    });
    expect(changes).toHaveLength(1);
    expect(changes[0].payload).toEqual({
      change: 'enrollment_changed_during_attempt',
      title: assessment.title,
      classId: exam.klass.id,
      assessmentId: assessment.id,
      studentId: suspended.student.user.id,
      attemptNo: 1,
      enrollmentStatus: 'suspended',
    });
    expect(changes[0].notifications.map(({ recipient_id }) => recipient_id)).toEqual([
      exam.lecturer.user.id,
    ]);
    const inbox = await exam.lecturer.session.get('/api/notifications').expect(200);
    expect(inbox.body.data).toContainEqual(
      expect.objectContaining({
        id: changes[0].notifications[0].id,
        eventType: 'assessment_change',
        payload: changes[0].payload,
      }),
    );
    expect(
      await prisma.notification_events.count({
        where: { event_type: 'assessment_change', entity_id: active.attempt.id },
      }),
    ).toBe(0);
  }, 30_000);

  it('AC-007-US3-04 overdue: five overdue attempts with a batch limit of 2 are all finalized', async () => {
    await service.finalizeOverdueAttempts();
    const other = await attemptsOn(1, 4);
    const { sittings } = await attemptsOn(5, 4);
    await pause(4100);
    expect(await service.finalizeOverdueAttempts(2)).toBeGreaterThanOrEqual(6);
    expect((await rowOf(other.sittings[0].attempt.id)).status).toBe('auto_submitted');
    for (const { attempt } of sittings) {
      expect((await rowOf(attempt.id)).status).toBe('auto_submitted');
    }
  }, 30_000);

  it('AC-007-US3-11 job runs at start: the job finalizes an overdue attempt without a direct call', async () => {
    const { sittings } = await attemptsOn(1, 2);
    await pause(2100);
    const job = new AutoSubmitJob(service, new ConfigService({ AUTO_SUBMIT_INTERVAL_MS: 1000 }));
    job.onModuleInit();
    try {
      const deadline = Date.now() + 5000;
      while ((await rowOf(sittings[0].attempt.id)).status === 'in_progress') {
        if (Date.now() > deadline) throw new Error('The job did not finalize the attempt.');
        await pause(200);
      }
    } finally {
      await job.onModuleDestroy();
    }
    expect((await rowOf(sittings[0].attempt.id)).status).toBe('auto_submitted');
  }, 30_000);
});
