import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import {
  createAssessment,
  createClass,
  createEnrollment,
  createPublishedAssessment,
  createResult,
  createSubmittedAttempt,
  createTeachingAssignment,
  createUser,
  setEnrollmentStatus,
} from '../helpers/factories.js';
import { notificationTestLogin } from './helpers.js';

describe('class progress and participation', () => {
  let app: INestApplication;
  let db: PrismaService;
  let admin: SignedIn;
  let lead: SignedIn;
  let support: SignedIn;
  let student: SignedIn;
  let other: SignedIn;

  beforeAll(async () => {
    app = await createTestApp();
    db = app.get(PrismaService);
    admin = await loginAs(app, 'admin@lms.test');
    const signIn = await notificationTestLogin(app, db, admin.user.id);
    [lead, support, student, other] = await Promise.all([
      signIn('LECTURER'),
      signIn('LECTURER'),
      signIn('STUDENT'),
      signIn('STUDENT'),
    ]);
  });
  afterAll(() => app?.close());

  it('AC-011-US4-01 AC-011-US4-02 AC-011-US4-03 AC-011-US4-04 AC-011-US4-05 AC-011-US4-06 AC-011-US4-07 AC-011-US4-08 AC-011-US5-01 AC-011-US5-02 AC-011-US5-04 uses enrollment, attempt state and published score visibility', async () => {
    const klass = await createClass(db, {
      status: 'active',
      createdBy: admin.user.id,
      responsibleLecturerId: lead.user.id,
    });
    const supportAssignment = await createTeachingAssignment(db, {
      classId: klass.id,
      lecturerId: support.user.id,
      assignedBy: admin.user.id,
    });
    const enroll = (person: SignedIn) =>
      createEnrollment(db, {
        classId: klass.id,
        studentId: person.user.id,
        approvedBy: admin.user.id,
      });
    const [enrollment, otherEnrollment] = [await enroll(student), await enroll(other)];
    const open = await createPublishedAssessment(db, {
      classId: klass.id,
      maxAttempts: 2,
      scorePolicy: 'highest',
      singleChoiceItems: 1,
      closeInSeconds: 3600,
    });
    const upcoming = await createPublishedAssessment(db, {
      classId: klass.id,
      openInSeconds: 7_200,
      closeInSeconds: 10_800,
      singleChoiceItems: 1,
    });
    const closed = await createPublishedAssessment(db, {
      classId: klass.id,
      openInSeconds: -7_200,
      closeInSeconds: -3_600,
      singleChoiceItems: 1,
    });
    const running = await createPublishedAssessment(db, {
      classId: klass.id,
      closeInSeconds: 1_800,
      singleChoiceItems: 1,
    });
    const openWithoutSubmission = await createPublishedAssessment(db, {
      classId: klass.id,
      closeInSeconds: 5_400,
      singleChoiceItems: 1,
    });
    const draft = await createAssessment(db, { classId: klass.id, createdBy: lead.user.id });
    const cancelled = await createPublishedAssessment(db, {
      classId: klass.id,
      closeInSeconds: 5_400,
      singleChoiceItems: 1,
    });
    const attemptOn = (assessmentId: string, status: 'in_progress' | 'cancelled') =>
      createSubmittedAttempt(db, { assessmentId, enrollmentId: enrollment.id, status });
    await attemptOn(running.id, 'in_progress');
    await attemptOn(openWithoutSubmission.id, 'cancelled');
    await attemptOn(cancelled.id, 'in_progress');
    await lead
      .post(`/api/assessments/${cancelled.id}/cancel`, { reason: 'Test cancellation' })
      .expect(200);
    const first = await createSubmittedAttempt(db, {
      assessmentId: open.id,
      enrollmentId: enrollment.id,
    });
    const second = await createSubmittedAttempt(db, {
      assessmentId: open.id,
      enrollmentId: enrollment.id,
    });
    await createSubmittedAttempt(db, {
      assessmentId: open.id,
      enrollmentId: otherEnrollment.id,
      status: 'in_progress',
    });
    const pending = await createResult(db, { attemptId: second.id, marksByPosition: [2] });
    await createResult(db, {
      attemptId: first.id,
      marksByPosition: [1.5],
      publishedBy: lead.user.id,
    });
    const progress = async () => {
      const answer = await student.get('/api/me/progress').expect(200);
      return answer.body.data.find((row: { class: { id: string } }) => row.class.id === klass.id);
    };
    const initial = await progress();
    expect(initial).toMatchObject({
      publishedAssessments: 5,
      submittedAssessments: 1,
      assessments: [
        { id: running.id, state: 'in_progress', open: true, publishedScore: null },
        { id: openWithoutSubmission.id, state: 'upcoming', open: true, publishedScore: null },
        { id: upcoming.id, state: 'upcoming', open: false, publishedScore: null },
        { id: closed.id, state: 'missing', publishedScore: null },
        { id: open.id, state: 'submitted', publishedScore: { marks: 1.5, maxTotal: 2 } },
      ],
    });
    for (const assessment of initial.assessments) {
      expect(assessment).not.toHaveProperty('attemptsUsed');
      expect(assessment).not.toHaveProperty('maxAttempts');
    }
    await db.results.update({ where: { id: pending.id }, data: { published_by: lead.user.id } });
    expect((await progress()).assessments[4].publishedScore).toEqual({ marks: 2, maxTotal: 2 });
    const otherProgress = await other.get('/api/me/progress').expect(200);
    expect(otherProgress.body.data).toContainEqual(
      expect.objectContaining({
        class: expect.objectContaining({ id: klass.id }),
        assessments: expect.arrayContaining([
          expect.objectContaining({
            id: open.id,
            state: 'in_progress',
            publishedScore: null,
          }),
        ]),
      }),
    );
    await lead.get('/api/me/progress').expect(403);
    await admin.get('/api/me/progress').expect(403);
    await request(app.getHttpServer()).get('/api/me/progress').expect(401);
    const participation = `/api/classes/${klass.id}/participation`;
    const roster = `/api/assessments/${open.id}/participation/not-submitted`;
    await admin.get(participation).expect(403);
    await student.get(roster).expect(403);
    await lead.get(`/api/assessments/${randomUUID()}/participation/not-submitted`).expect(403);
    await lead.get(`/api/assessments/${draft.id}/participation/not-submitted`).expect(403);
    const stats = (await support.get(participation).expect(200)).body.data;
    expect(stats).toContainEqual(
      expect.objectContaining({
        assessment: expect.objectContaining({ id: open.id }),
        activeStudents: 2,
        submitted: 1,
        inProgress: 1,
        notSubmitted: 0,
      }),
    );
    const assessmentIds = stats.map((row: { assessment: { id: string } }) => row.assessment.id);
    expect(assessmentIds).not.toContain(draft.id);
    expect(assessmentIds).not.toContain(cancelled.id);
    expect((await lead.get(roster).expect(200)).body).toMatchObject({
      data: [{ enrollmentId: otherEnrollment.id, state: 'in_progress' }],
      meta: { total: 1, page: 1, limit: 20 },
    });
    expect((await lead.get(`${roster}?page=2&limit=1`).expect(200)).body).toMatchObject({
      data: [],
      meta: { total: 1, page: 2, limit: 1 },
    });
    await db.teaching_assignments.update({
      where: { id: supportAssignment.id },
      data: { valid_to: new Date() },
    });
    await support.get(participation).expect(403);
    await support.get(roster).expect(403);
    await setEnrollmentStatus(db, {
      enrollmentId: enrollment.id,
      status: 'withdrawn',
      changedBy: admin.user.id,
    });
    expect(await progress()).toBeUndefined();
  });

  it('AC-011-US5-03 AC-011-US5-05 leaves out students who are not active and shows no mark', async () => {
    const klass = await createClass(db, {
      status: 'active',
      createdBy: admin.user.id,
      responsibleLecturerId: lead.user.id,
    });
    const enroll = async (studentId: string) =>
      createEnrollment(db, { classId: klass.id, studentId, approvedBy: admin.user.id });
    const newStudent = async () => (await createUser(db, { roles: ['STUDENT'] })).id;
    const submitted = await enroll(student.user.id);
    const notStarted = await enroll(other.user.id);
    const inactive = [await enroll(await newStudent()), await enroll(await newStudent())];
    const assessment = await createPublishedAssessment(db, {
      classId: klass.id,
      singleChoiceItems: 1,
    });
    // One of the two inactive students submitted before the enrollment changed, the other did not.
    for (const enrollment of [submitted, inactive[0]]) {
      const attempt = await createSubmittedAttempt(db, {
        assessmentId: assessment.id,
        enrollmentId: enrollment.id,
      });
      await createResult(db, {
        attemptId: attempt.id,
        marksByPosition: [1.5],
        publishedBy: lead.user.id,
      });
    }
    for (const [index, status] of (['suspended', 'withdrawn'] as const).entries()) {
      await setEnrollmentStatus(db, {
        enrollmentId: inactive[index].id,
        status,
        changedBy: admin.user.id,
      });
    }

    const stats = await lead.get(`/api/classes/${klass.id}/participation`).expect(200);
    expect(stats.body.data).toMatchObject([
      { activeStudents: 2, submitted: 1, inProgress: 0, notSubmitted: 1 },
    ]);
    const roster = await lead
      .get(`/api/assessments/${assessment.id}/participation/not-submitted`)
      .expect(200);
    expect(roster.body).toMatchObject({
      data: [{ enrollmentId: notStarted.id, state: 'not_started' }],
      meta: { total: 1 },
    });
    // Exact keys: a mark or an answer under any name would fail here.
    expect(Object.keys(stats.body.data[0]).sort()).toEqual([
      'activeStudents',
      'assessment',
      'inProgress',
      'notSubmitted',
      'submitted',
    ]);
    expect(Object.keys(roster.body.data[0]).sort()).toEqual([
      'enrollmentId',
      'fullName',
      'state',
      'studentCode',
    ]);
  });

  it('AC-011-US5-01 returns zero participation for an empty closed class and keeps its roster readable', async () => {
    const klass = await createClass(db, {
      status: 'active',
      createdBy: admin.user.id,
      responsibleLecturerId: lead.user.id,
    });
    const assessment = await createPublishedAssessment(db, {
      classId: klass.id,
      singleChoiceItems: 1,
    });
    await db.classes.update({ where: { id: klass.id }, data: { status: 'closed' } });
    const stats = await lead.get(`/api/classes/${klass.id}/participation`).expect(200);
    expect(stats.body.data).toEqual([
      expect.objectContaining({
        assessment: expect.objectContaining({ id: assessment.id }),
        activeStudents: 0,
        submitted: 0,
        inProgress: 0,
        notSubmitted: 0,
      }),
    ]);
    const roster = await lead
      .get(`/api/assessments/${assessment.id}/participation/not-submitted`)
      .expect(200);
    expect(roster.body).toMatchObject({ data: [], meta: { total: 0 } });
  });
});
