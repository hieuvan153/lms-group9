import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { DbClock } from '../../src/prisma/db-clock.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { NotificationsService } from '../../src/notifications/notifications.service.js';
import { createAssessmentScenario } from '../assessments/helpers.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import {
  createAssessment,
  createAttempt,
  createClass,
  createEnrollment,
  createPublishedAssessment,
  createSubmittedAttempt,
  finalizeAttemptRow,
  setEnrollmentStatus,
} from '../helpers/factories.js';
import { notificationTestLogin } from './helpers.js';

describe('deadline reminders', () => {
  let app: INestApplication;
  let db: PrismaService;
  let now: Date;
  let admin: SignedIn;
  let lead: SignedIn;
  let student: SignedIn;
  let other: SignedIn;
  let suspendedStudent: SignedIn;
  const day = 86_400_000;

  beforeAll(async () => {
    app = await createTestApp((builder) => {
      builder.overrideProvider(DbClock).useValue({ now: () => Promise.resolve(now) });
    });
    db = app.get(PrismaService);
    const [clock] = await db.$queryRaw<{ now: Date }[]>`SELECT statement_timestamp() AS now`;
    now = new Date(clock.now.getTime() + 10 * day);
    admin = await loginAs(app, 'admin@lms.test');
    const signIn = await notificationTestLogin(app, db, admin.user.id);
    lead = await signIn('LECTURER');
    student = await signIn('STUDENT');
    other = await signIn('STUDENT');
    suspendedStudent = await signIn('STUDENT');
  });
  afterAll(() => app?.close());

  const classroom = () =>
    createClass(db, {
      status: 'active',
      createdBy: admin.user.id,
      responsibleLecturerId: lead.user.id,
    });
  const enroll = (classId: string, person: SignedIn) =>
    createEnrollment(db, {
      classId,
      studentId: person.user.id,
      approvedBy: admin.user.id,
    });
  async function assessmentAt(classId: string, closesAfterNow: number) {
    const assessment = await createPublishedAssessment(db, { classId, singleChoiceItems: 1 });
    return db.assessments.update({
      where: { id: assessment.id },
      data: { close_at: new Date(now.getTime() + closesAfterNow) },
    });
  }
  const eventsOf = (ids: string[]) =>
    db.notification_events.findMany({
      where: { event_type: 'deadline_reminder', entity_id: { in: ids } },
      include: { notifications: true },
    });

  it('AC-011-US6-01 AC-011-US6-02 AC-011-US6-04 AC-011-US6-05 AC-011-US6-07 AC-011-US6-09 AC-011-US6-10 reminds eligible students inside both boundaries once across concurrent runs', async () => {
    const klass = await classroom();
    await enroll(klass.id, student);
    const enrollment = await enroll(klass.id, other);
    const suspended = await enroll(klass.id, suspendedStudent);
    await setEnrollmentStatus(db, {
      enrollmentId: suspended.id,
      status: 'suspended',
      changedBy: admin.user.id,
    });
    const due = await assessmentAt(klass.id, day);
    const lastMoment = await assessmentAt(klass.id, 1);
    const tooEarly = await assessmentAt(klass.id, day + 1);
    const tooLate = await assessmentAt(klass.id, 0);
    await createSubmittedAttempt(db, { enrollmentId: enrollment.id, assessmentId: due.id });
    const reminders = app.get(NotificationsService);
    const runs = await Promise.all([
      reminders.createDeadlineReminders(),
      reminders.createDeadlineReminders(),
    ]);
    expect(runs.reduce((sum, count) => sum + count, 0)).toBe(2);
    expect(await reminders.createDeadlineReminders()).toBe(0);
    const events = await eventsOf([due.id, lastMoment.id, tooEarly.id, tooLate.id]);
    expect(events.map((event) => event.entity_id).sort()).toEqual([due.id, lastMoment.id].sort());
    const first = events.find((event) => event.entity_id === due.id)!;
    expect(first).toMatchObject({
      actor_id: null,
      payload: { title: due.title, classId: klass.id, closeAt: due.close_at?.toISOString() },
      notifications: [{ recipient_id: student.user.id, read_at: null }],
    });
    const unread = await student.get('/api/notifications?unread=true').expect(200);
    expect(unread.body.data).toContainEqual(
      expect.objectContaining({
        id: first.notifications[0].id,
        eventType: 'deadline_reminder',
        classCode: klass.class_code,
      }),
    );
    await student.post(`/api/notifications/${first.notifications[0].id}/read`).expect(200);
    expect(
      (await student.get('/api/notifications?unread=true').expect(200)).body.data,
    ).not.toContainEqual(expect.objectContaining({ id: first.notifications[0].id }));
  });

  it('AC-011-US6-02 skips an auto-submitted attempt while the assessment remains open', async () => {
    const klass = await classroom();
    await enroll(klass.id, student);
    const enrollment = await enroll(klass.id, other);
    const assessment = await assessmentAt(klass.id, 3_600_000);
    const attempt = await db.transaction(async (tx) => {
      // Start with a short attempt deadline, then extend the assessment window.
      await tx.$executeRaw`
        UPDATE assessments SET close_at = statement_timestamp() + interval '3 seconds'
         WHERE id = ${assessment.id}::uuid
      `;
      const started = await createAttempt(tx, {
        enrollmentId: enrollment.id,
        assessmentId: assessment.id,
      });
      await tx.assessments.update({
        where: { id: assessment.id },
        data: { close_at: assessment.close_at },
      });
      return started;
    });
    const submitted = await finalizeAttemptRow(db, {
      attemptId: attempt.id,
      status: 'auto_submitted',
    });
    expect(submitted.status).toBe('auto_submitted');
    expect(assessment.close_at!.getTime()).toBeGreaterThan(now.getTime());

    expect(await app.get(NotificationsService).createDeadlineReminders()).toBe(1);
    expect(await eventsOf([assessment.id])).toMatchObject([
      { notifications: [{ recipient_id: student.user.id }] },
    ]);
  });

  it('AC-011-US6-06 skips draft, cancelled and closed-class assessments and retries when a student enrolls', async () => {
    const klass = await classroom();
    const enrollment = await enroll(klass.id, student);
    const completed = await assessmentAt(klass.id, 3_600_000);
    await createSubmittedAttempt(db, { enrollmentId: enrollment.id, assessmentId: completed.id });
    const draft = await createAssessment(db, {
      classId: klass.id,
      createdBy: lead.user.id,
      closeAt: completed.close_at,
    });
    const cancelled = await assessmentAt(klass.id, 3_600_000);
    await lead
      .post(`/api/assessments/${cancelled.id}/cancel`, { reason: 'Test cancellation' })
      .expect(200);
    const closedClass = await classroom();
    await enroll(closedClass.id, other);
    const closedAssessment = await assessmentAt(closedClass.id, 3_600_000);
    await db.classes.update({ where: { id: closedClass.id }, data: { status: 'closed' } });

    const reminders = app.get(NotificationsService);
    const ids = [completed.id, draft.id, cancelled.id, closedAssessment.id];
    expect(await reminders.createDeadlineReminders()).toBe(0);
    expect(await eventsOf(ids)).toEqual([]);
    await enroll(klass.id, other);
    expect(await reminders.createDeadlineReminders()).toBe(1);
    expect(await eventsOf(ids)).toMatchObject([
      {
        entity_id: completed.id,
        notifications: [{ recipient_id: other.user.id }],
      },
    ]);
  });

  it('AC-011-US6-03 reminds a student whose attempt is in progress', async () => {
    const klass = await classroom();
    const enrollment = await enroll(klass.id, student);
    const assessment = await assessmentAt(klass.id, 7_200_000);
    await createSubmittedAttempt(db, {
      enrollmentId: enrollment.id,
      assessmentId: assessment.id,
      status: 'in_progress',
    });

    expect(await app.get(NotificationsService).createDeadlineReminders()).toBe(1);
    expect(await eventsOf([assessment.id])).toMatchObject([
      { notifications: [{ recipient_id: student.user.id, read_at: null }] },
    ]);
  });

  it('AC-011-US6-08 an assessment published 2 hours before it closes is announced at once and reminded at the next check', async () => {
    const scenario = await createAssessmentScenario(app, db, admin);
    const quiz = await scenario.draftWithItems(1, {
      closeAt: new Date(now.getTime() + 7_200_000),
    });
    const kindsForStudent = async () => {
      const answer = await scenario.student.session.get('/api/notifications').expect(200);
      return answer.body.data.map((row: { eventType: string }) => row.eventType);
    };

    await scenario.responsible.session.post(`/api/assessments/${quiz.id}/publish`).expect(200);
    expect(await kindsForStudent()).toEqual(['assessment_change']);
    expect(await app.get(NotificationsService).createDeadlineReminders()).toBe(1);
    expect((await kindsForStudent()).sort()).toEqual(['assessment_change', 'deadline_reminder']);
  });

  it('rechecks the database clock after selecting a reminder candidate', async () => {
    const klass = await classroom();
    await enroll(klass.id, student);
    const assessment = await assessmentAt(klass.id, 1000);
    const clock = jest
      .spyOn(app.get(DbClock), 'now')
      .mockResolvedValueOnce(now)
      .mockResolvedValue(new Date(now.getTime() + 1000));
    try {
      expect(await app.get(NotificationsService).createDeadlineReminders()).toBe(0);
      expect(clock).toHaveBeenCalledTimes(2);
      expect(await eventsOf([assessment.id])).toEqual([]);
    } finally {
      clock.mockRestore();
    }
  });
});
