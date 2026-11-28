import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import {
  addAssessmentItem,
  createApprovedExam,
  createAssessment,
  createAttempt,
  createBankGrant,
  createClass,
  createEnrollment,
  createPublishedAssessment,
  createQuestionBank,
  createQuestionVersion,
  createUser,
  setDepartmentLeader,
  setEnrollmentStatus,
} from '../helpers/factories.js';
import {
  codeOf,
  createExamClass,
  NOT_ALLOWED,
  PASSWORD,
  pause,
  type ExamClass,
} from './helpers.js';

const MINUTE = 60_000;
const KEY_FIELDS = /"(isCorrect|is_correct|acceptedAnswers|feedback|caseSensitive|position)"/;

describe('start or resume an attempt (US-4.2)', () => {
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

  const start = (session: SignedIn, assessmentId: string) =>
    session.post(`/api/assessments/${assessmentId}/attempts`);
  const attemptsOf = (enrollmentId: string, assessmentId: string) =>
    prisma.attempts.findMany({
      where: { enrollment_id: enrollmentId, assessment_id: assessmentId },
    });
  const span = (attempt: { startedAt: string; deadlineAt: string }) =>
    new Date(attempt.deadlineAt).getTime() - new Date(attempt.startedAt).getTime();
  const cancel = (assessmentId: string) =>
    prisma.$executeRaw`UPDATE assessments SET status = 'cancelled' WHERE id = ${assessmentId}::uuid`;

  it('AC-007-US1-01 start: attempt 1 in progress, the deadline is start plus duration, no answer key', async () => {
    const student = await exam.student();
    const assessment = await exam.publish();
    const response = await start(student.session, assessment.id).expect(201);
    const view = response.body.data;
    expect(view).toMatchObject({
      resumed: false,
      attempt: { attemptNo: 1, status: 'in_progress' },
      assessment: { id: assessment.id, title: assessment.title, instructions: null },
      responses: [],
    });
    expect(span(view.attempt)).toBe(20 * MINUTE);
    expect(
      Math.abs(new Date(view.serverNow).getTime() - new Date(view.attempt.startedAt).getTime()),
    ).toBeLessThan(5000);
    expect(view.items).toHaveLength(3);
    expect(view.items.map((item: { questionType: string }) => item.questionType).sort()).toEqual([
      'fill_blank',
      'single_choice',
      'true_false',
    ]);
    expect(JSON.stringify(response.body)).not.toMatch(KEY_FIELDS);
    const [row] = await attemptsOf(student.enrollment.id, assessment.id);
    expect(row).toMatchObject({ id: view.attempt.id, attempt_no: 1, status: 'in_progress' });
  });

  it('AC-007-US1-02 the deadline is the closing time when the assessment closes before the duration ends', async () => {
    const student = await exam.student();
    const assessment = await exam.publish({ closeInSeconds: 600 });
    const { body } = await start(student.session, assessment.id).expect(201);
    expect(new Date(body.data.attempt.deadlineAt)).toEqual(assessment.close_at);
  });

  it('AC-007-US1-06 resumed: a second start opens the same attempt with its deadline', async () => {
    const student = await exam.student();
    const assessment = await exam.publish();
    const first = (await start(student.session, assessment.id).expect(201)).body.data;
    const second = (await start(student.session, assessment.id).expect(200)).body.data;
    expect(second).toMatchObject({
      resumed: true,
      attempt: { id: first.attempt.id, deadlineAt: first.attempt.deadlineAt },
    });
    expect(second.items).toEqual(first.items);
    expect(await attemptsOf(student.enrollment.id, assessment.id)).toHaveLength(1);
  });

  it('AC-007-US1-03 attempts_window: not yet open and already closed, and no attempt is created', async () => {
    const student = await exam.student();
    const upcoming = await exam.publish({ openInSeconds: 3600, closeInSeconds: 7200 });
    const closed = await exam.publish({ openInSeconds: -7200, closeInSeconds: -3600 });
    for (const assessment of [upcoming, closed]) {
      const response = await start(student.session, assessment.id).expect(409);
      expect(response.body.error).toEqual({
        code: 'attempts_window',
        message: 'This assessment is not open now.',
      });
      expect(await attemptsOf(student.enrollment.id, assessment.id)).toHaveLength(0);
    }
  });

  it('AC-007-US1-04 attempts_limit: submitted, automatically submitted and cancelled attempts all count', async () => {
    const student = await exam.student();
    const assessment = await exam.publish({ maxAttempts: 3, closeInSeconds: 3 });
    const attempt = () =>
      createAttempt(prisma, { enrollmentId: student.enrollment.id, assessmentId: assessment.id });
    const finalize = (id: string, status: string) =>
      prisma.$executeRaw`UPDATE attempts SET status = ${status}::attempt_status WHERE id = ${id}::uuid`;
    await finalize((await attempt()).id, 'submitted');
    await finalize((await attempt()).id, 'cancelled');
    const third = await attempt();
    await pause(3100);
    await finalize(third.id, 'auto_submitted');

    const response = await start(student.session, assessment.id).expect(409);
    expect(response.body.error).toEqual({
      code: 'attempts_limit',
      message: 'You have no attempts left for this assessment.',
    });
    expect(await attemptsOf(student.enrollment.id, assessment.id)).toHaveLength(3);
  }, 30_000);

  it('AC-007-US1-05 attempts_active_enrollment: suspended, withdrawn or completed without an attempt in progress', async () => {
    const assessment = await exam.publish();
    for (const status of ['suspended', 'withdrawn', 'completed'] as const) {
      const student = await exam.student();
      await setEnrollmentStatus(prisma, {
        enrollmentId: student.enrollment.id,
        status,
        changedBy: admin.user.id,
      });
      const response = await start(student.session, assessment.id).expect(409);
      expect(codeOf(response)).toBe('attempts_active_enrollment');
    }
  });

  it('AC-007-US1-09 suspended with an attempt in progress: the start resumes it', async () => {
    const student = await exam.student();
    const assessment = await exam.publish();
    const first = (await start(student.session, assessment.id).expect(201)).body.data;
    await setEnrollmentStatus(prisma, {
      enrollmentId: student.enrollment.id,
      status: 'suspended',
      changedBy: admin.user.id,
    });
    const again = await start(student.session, assessment.id).expect(200);
    expect(again.body.data).toMatchObject({ resumed: true, attempt: { id: first.attempt.id } });
  });

  it('AC-007-US1-10 attempts_published_assessment: a cancelled assessment, also with an attempt in progress on it', async () => {
    const fresh = await exam.student();
    const running = await exam.student();
    const assessment = await exam.publish();
    await start(running.session, assessment.id).expect(201);
    await cancel(assessment.id);
    for (const student of [fresh, running]) {
      const response = await start(student.session, assessment.id).expect(409);
      expect(response.body.error).toEqual({
        code: 'attempts_published_assessment',
        message: 'This assessment is no longer available.',
      });
    }
  });

  it('AC-007-US1-10 attempts_class_active: the class is closed', async () => {
    const closing = await createExamClass(app, prisma, admin);
    const student = await closing.student();
    const assessment = await closing.publish();
    await prisma.classes.update({ where: { id: closing.klass.id }, data: { status: 'closed' } });
    const response = await start(student.session, assessment.id).expect(409);
    expect(response.body.error).toEqual({
      code: 'attempts_class_active',
      message: 'This class is not active.',
    });
  });

  it('AC-007-US1-01 a time extension granted before the start is in the deadline of the answer', async () => {
    const student = await exam.student();
    const assessment = await exam.publish();
    await prisma.assessment_exceptions.create({
      data: {
        assessment_id: assessment.id,
        enrollment_id: student.enrollment.id,
        exception_type: 'time_extension',
        extra_minutes: 10,
        reason: 'Test fixture',
        approved_by: exam.lecturer.user.id,
      },
    });
    const { body } = await start(student.session, assessment.id).expect(201);
    expect(span(body.data.attempt)).toBe(30 * MINUTE);
  });

  describe('what the student may not know about', () => {
    let student: SignedIn;
    const ids: Record<string, string> = {};

    beforeAll(async () => {
      student = (await exam.student()).session;
      const { course_id } = exam.klass;
      const { department_id } = await prisma.courses.findUniqueOrThrow({
        where: { id: course_id },
      });
      const leader = await createUser(prisma, {
        roles: ['LECTURER'],
        departmentId: department_id,
        grantedBy: admin.user.id,
      });
      await setDepartmentLeader(prisma, { departmentId: department_id, lecturerId: leader.id });
      const lecturerId = exam.lecturer.user.id;
      const bank = await createQuestionBank(prisma, { courseId: course_id, createdBy: lecturerId });
      const version = await createQuestionVersion(prisma, {
        bankId: bank.id,
        authorId: lecturerId,
        type: 'single_choice',
        approvedBy: leader.id,
      });
      const draft = await createAssessment(prisma, {
        classId: exam.klass.id,
        createdBy: lecturerId,
      });
      ids.draft = draft.id;
      const pending = await createAssessment(prisma, {
        classId: exam.klass.id,
        createdBy: lecturerId,
        purpose: 'midterm',
      });
      await addAssessmentItem(prisma, {
        assessmentId: pending.id,
        questionVersionId: version.id,
        maxMark: 10,
      });
      await prisma.assessment_approvals.create({
        data: { assessment_id: pending.id, requested_by: lecturerId },
      });
      await prisma.assessments.update({
        where: { id: pending.id },
        data: { status: 'pending_approval' },
      });
      ids.pending = pending.id;
      const exams = [0, 1].map(() =>
        createApprovedExam(prisma, {
          classId: exam.klass.id,
          lecturerId,
          leaderId: leader.id,
          window: { recordedBy: admin.user.id },
        }),
      );
      ids.approved = (await exams[0]).id;
      ids.approvedCancelled = (await exams[1]).id;
      await cancel(ids.approvedCancelled);
      const cancelledDraft = await createAssessment(prisma, {
        classId: exam.klass.id,
        createdBy: lecturerId,
      });
      await cancel(cancelledDraft.id);
      ids.draftCancelled = cancelledDraft.id;
      const other = await createClass(prisma, { status: 'active', createdBy: admin.user.id });
      ids.foreign = (await createPublishedAssessment(prisma, { classId: other.id })).id;
      ids.madeUp = randomUUID();
    });

    it.each([
      'draft',
      'pending',
      'approved',
      'approvedCancelled',
      'draftCancelled',
      'foreign',
      'madeUp',
    ])('AC-007-US1-11 403 with the body of a draft for a %s assessment', async (name) => {
      const response = await start(student, ids[name]).expect(403);
      expect(response.body).toEqual(NOT_ALLOWED);
    });

    it('AC-007-US1-11 an id that is not a UUID answers 403 too', async () => {
      expect((await start(student, 'not-a-uuid').expect(403)).body).toEqual(NOT_ALLOWED);
    });
  });

  it('AC-007-US1-12 attempt_conflict_of_interest: the caller holds a permission on a bank of the course', async () => {
    const user = await createUser(prisma, {
      roles: ['STUDENT', 'LECTURER'],
      passwordHash: exam.passwordHash,
      grantedBy: admin.user.id,
    });
    await createEnrollment(prisma, {
      classId: exam.klass.id,
      studentId: user.id,
      approvedBy: admin.user.id,
    });
    const bank = await createQuestionBank(prisma, {
      courseId: exam.klass.course_id,
      createdBy: exam.lecturer.user.id,
    });
    await createBankGrant(prisma, {
      bankId: bank.id,
      lecturerId: user.id,
      permission: 'use',
      grantedBy: admin.user.id,
    });
    const session = await loginAs(app, user.email, PASSWORD);
    const assessment = await exam.publish();
    const response = await start(session, assessment.id).expect(409);
    expect(codeOf(response)).toBe('attempt_conflict_of_interest');
    expect(await prisma.attempts.count({ where: { assessment_id: assessment.id } })).toBe(0);
  });

  it('AC-007-US1-13 a lecturer and an Admin cannot start an attempt', async () => {
    const assessment = await exam.publish();
    for (const session of [exam.lecturer.session, admin]) {
      expect((await start(session, assessment.id).expect(403)).body).toEqual(NOT_ALLOWED);
    }
  });

  describe('GET /api/attempts/:attemptId', () => {
    it('AC-007-US1-08 the owner gets the same attempt with its saved answers and deadline', async () => {
      const student = await exam.student();
      const assessment = await exam.publish();
      const started = (await start(student.session, assessment.id).expect(201)).body.data;
      const { body } = await student.session.get(`/api/attempts/${started.attempt.id}`).expect(200);
      const { attempt, assessment: shown, items, responses } = started;
      expect(body.data).toMatchObject({ attempt, assessment: shown, items, responses });
      expect(body.data).not.toHaveProperty('resumed');
      expect(new Date(body.data.serverNow).getTime()).toBeGreaterThanOrEqual(
        new Date(started.serverNow).getTime(),
      );
    });

    it('AC-007-US1-11 another student and a made-up id get the same 403', async () => {
      const owner = await exam.student();
      const other = await exam.student();
      const assessment = await exam.publish();
      const started = (await start(owner.session, assessment.id).expect(201)).body.data;
      for (const id of [started.attempt.id, randomUUID(), 'not-a-uuid']) {
        expect((await other.session.get(`/api/attempts/${id}`).expect(403)).body).toEqual(
          NOT_ALLOWED,
        );
      }
    });

    it('AC-007-US1-08 a finalized attempt answers the confirmation without items', async () => {
      const student = await exam.student();
      const assessment = await exam.publish();
      const started = (await start(student.session, assessment.id).expect(201)).body.data;
      await prisma.$executeRaw`UPDATE attempts SET status = 'submitted' WHERE id = ${started.attempt.id}::uuid`;
      const { body } = await student.session.get(`/api/attempts/${started.attempt.id}`).expect(200);
      expect(body.data).toEqual({
        attempt: {
          id: started.attempt.id,
          attemptNo: 1,
          status: 'submitted',
          startedAt: started.attempt.startedAt,
          deadlineAt: started.attempt.deadlineAt,
          finalizedAt: expect.any(String),
        },
        serverNow: expect.any(String),
        assessment: { id: assessment.id, title: assessment.title, status: 'published' },
        answeredCount: 0,
        itemCount: 3,
      });
    });
  });
});
