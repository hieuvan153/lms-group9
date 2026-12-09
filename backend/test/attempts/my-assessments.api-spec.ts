import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import {
  closeAssessmentWindow,
  createApprovedExam,
  createAssessment,
  createAttempt,
  createEnrollment,
  createUser,
  publishAssessment,
  setDepartmentLeader,
  setEnrollmentStatus,
} from '../helpers/factories.js';
import { createExamClass, NOT_ALLOWED, pause, type ExamClass, type Student } from './helpers.js';

describe('my assessments (US-4.1)', () => {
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

  const listOf = async (student: Student, query = '') =>
    (await student.session.get(`/api/me/assessments${query}`).expect(200)).body;
  const idsOf = (body: { data: { id: string }[] }) => body.data.map(({ id }) => id);

  describe('the first list (story 1)', () => {
    let student: Student;
    let second: ExamClass;
    let listed: { id: string; title: string; open_at: Date | null }[];
    let hidden: string[];

    beforeAll(async () => {
      student = await exam.student();
      second = await createExamClass(app, prisma, admin);
      await createEnrollment(prisma, {
        classId: second.klass.id,
        studentId: student.user.id,
        approvedBy: admin.user.id,
      });
      const later = await exam.publish({ openInSeconds: 3600, closeInSeconds: 7200 });
      const open = await exam.publish();
      const ofSecond = await second.publish({ openInSeconds: -7200 });
      listed = [ofSecond, open, later];

      const draft = await createAssessment(prisma, {
        classId: exam.klass.id,
        createdBy: exam.lecturer.user.id,
      });
      const cancelled = await exam.publish();
      await prisma.$executeRaw`UPDATE assessments SET status = 'cancelled' WHERE id = ${cancelled.id}::uuid`;
      const other = await createExamClass(app, prisma, admin);
      const foreign = await other.publish();
      hidden = [draft.id, cancelled.id, foreign.id];
    });

    it('AC-007-US4-01 lists the published assessments of the classes with an active enrollment, by opening time', async () => {
      const body = await listOf(student);
      expect(idsOf(body)).toEqual(listed.map(({ id }) => id));
      expect(body.meta).toEqual({ total: 3, page: 1, limit: 20 });
      const [first] = body.data;
      expect(first).toMatchObject({
        id: listed[0].id,
        title: listed[0].title,
        class: { id: second.klass.id, classCode: second.klass.class_code },
        openAt: listed[0].open_at!.toISOString(),
        inProgressAttempt: null,
      });
    });

    it('AC-007-US4-03 drafts and cancelled assessments are not listed', async () => {
      const body = await listOf(student);
      for (const id of hidden.slice(0, 2)) expect(idsOf(body)).not.toContain(id);
    });

    it('AC-007-US4-04 assessments of other classes are not listed', async () => {
      expect(idsOf(await listOf(student))).not.toContain(hidden[2]);
    });

    it('AC-007-US4-02 inProgressAttempt is filled after a start', async () => {
      const open = listed[1];
      const started = await student.session
        .post(`/api/assessments/${open.id}/attempts`)
        .expect(201);
      const row = (await listOf(student)).data.find(
        (entry: { id: string }) => entry.id === open.id,
      );
      expect(row.inProgressAttempt).toEqual({
        id: started.body.data.attempt.id,
        attemptNo: 1,
        deadlineAt: started.body.data.attempt.deadlineAt,
      });
    });
  });

  describe('rules, counts and states (story 4)', () => {
    type Listed = { id: string } & Record<string, unknown>;
    const entryOf = async (student: Student, assessmentId: string): Promise<Listed> => {
      const body = await listOf(student, '?limit=100');
      const entry = body.data.find(({ id }: Listed) => id === assessmentId);
      if (!entry) throw new Error(`${assessmentId} is not listed`);
      return entry;
    };
    const setStatus = (attemptId: string, status: string) =>
      prisma.$executeRaw`UPDATE attempts SET status = ${status}::attempt_status WHERE id = ${attemptId}::uuid`;
    const extraAttempt = (assessmentId: string, enrollmentId: string) =>
      prisma.assessment_exceptions.create({
        data: {
          assessment_id: assessmentId,
          enrollment_id: enrollmentId,
          exception_type: 'extra_attempt',
          score_policy: 'highest',
          reason: 'Test fixture',
          approved_by: exam.lecturer.user.id,
        },
      });

    it('AC-007-US4-01 fields: every field of StudentAssessment', async () => {
      const student = await exam.student();
      const assessment = await exam.publish({ maxAttempts: 3, scorePolicy: 'latest' });
      const entry = await entryOf(student, assessment.id);
      expect(entry).toEqual({
        id: assessment.id,
        title: assessment.title,
        instructions: null,
        class: {
          id: exam.klass.id,
          classCode: exam.klass.class_code,
          courseTitle: 'Test course',
        },
        kind: 'practice',
        purpose: 'weekly_quiz',
        openAt: assessment.open_at!.toISOString(),
        closeAt: assessment.close_at!.toISOString(),
        durationMinutes: 20,
        scorePolicy: 'latest',
        attemptsAllowed: 3,
        attemptsUsed: 0,
        attemptsLeft: 3,
        state: 'open',
        makeupUntil: null,
        inProgressAttempt: null,
        lastAttempt: null,
      });
      const one = await student.session.get(`/api/me/assessments/${assessment.id}`).expect(200);
      expect(one.body.data).toEqual(entry);
    });

    it('AC-007-US4-02 state: upcoming, open and closed by the database time', async () => {
      const student = await exam.student();
      const upcoming = await exam.publish({ openInSeconds: 3600, closeInSeconds: 7200 });
      const open = await exam.publish();
      const closing = await exam.publish({ openInSeconds: -60, closeInSeconds: 2 });
      expect((await entryOf(student, upcoming.id)).state).toBe('upcoming');
      expect((await entryOf(student, open.id)).state).toBe('open');
      expect((await entryOf(student, closing.id)).state).toBe('open');
      await pause(2100);
      expect((await entryOf(student, closing.id)).state).toBe('closed');
    }, 30_000);

    it('AC-007-US4-05 counts: submitted, automatically submitted, cancelled and running attempts are used; left is never below 0', async () => {
      const student = await exam.student();
      const assessment = await exam.publish({ maxAttempts: 3, closeInSeconds: 3 });
      const attempt = () =>
        createAttempt(prisma, { enrollmentId: student.enrollment.id, assessmentId: assessment.id });
      const first = await attempt();
      await setStatus(first.id, 'submitted');
      const second = await attempt();
      await setStatus(second.id, 'cancelled');
      expect(await entryOf(student, assessment.id)).toMatchObject({
        attemptsAllowed: 3,
        attemptsUsed: 2,
        attemptsLeft: 1,
        lastAttempt: { id: second.id, attemptNo: 2, status: 'cancelled' },
      });
      const third = await attempt();
      expect(await entryOf(student, assessment.id)).toMatchObject({
        attemptsUsed: 3,
        attemptsLeft: 0,
        inProgressAttempt: { id: third.id, attemptNo: 3 },
      });
      await pause(3100);
      await setStatus(third.id, 'auto_submitted');
      const entry = await entryOf(student, assessment.id);
      expect(entry).toMatchObject({
        attemptsUsed: 3,
        attemptsLeft: 0,
        inProgressAttempt: null,
        lastAttempt: { id: third.id, attemptNo: 3, status: 'auto_submitted' },
      });
      await extraAttempt(assessment.id, student.enrollment.id);
      expect(await entryOf(student, assessment.id)).toMatchObject({
        attemptsAllowed: 4,
        attemptsUsed: 3,
        attemptsLeft: 1,
      });
    }, 30_000);

    it('AC-007-US4-08 exam 1 attempt, practice 5 attempts, extra attempt: the attempts allowed follow the assessment and the exceptions', async () => {
      const student = await exam.student();
      const { department_id } = await prisma.courses.findUniqueOrThrow({
        where: { id: exam.klass.course_id },
      });
      const leader = await createUser(prisma, {
        roles: ['LECTURER'],
        departmentId: department_id,
        grantedBy: admin.user.id,
      });
      await setDepartmentLeader(prisma, { departmentId: department_id, lecturerId: leader.id });
      const midterm = await createApprovedExam(prisma, {
        classId: exam.klass.id,
        lecturerId: exam.lecturer.user.id,
        leaderId: leader.id,
        window: { recordedBy: admin.user.id },
      });
      await publishAssessment(prisma, {
        assessmentId: midterm.id,
        publishedBy: exam.lecturer.user.id,
      });
      expect(await entryOf(student, midterm.id)).toMatchObject({
        kind: 'assessed',
        purpose: 'midterm',
        attemptsAllowed: 1,
        attemptsLeft: 1,
      });
      const attempt = await createAttempt(prisma, {
        enrollmentId: student.enrollment.id,
        assessmentId: midterm.id,
      });
      await setStatus(attempt.id, 'submitted');
      expect(await entryOf(student, midterm.id)).toMatchObject({
        attemptsAllowed: 1,
        attemptsUsed: 1,
        attemptsLeft: 0,
      });
      await extraAttempt(midterm.id, student.enrollment.id);
      expect(await entryOf(student, midterm.id)).toMatchObject({
        attemptsAllowed: 2,
        attemptsLeft: 1,
      });

      const practice = await exam.publish({ maxAttempts: 5 });
      expect(await entryOf(student, practice.id)).toMatchObject({
        kind: 'practice',
        attemptsAllowed: 5,
        scorePolicy: 'highest',
      });
    });

    it('AC-007-US4-07 suspended: only the assessment with an attempt in progress is listed', async () => {
      const student = await exam.student();
      const running = await exam.publish();
      const other = await exam.publish();
      await createAttempt(prisma, {
        enrollmentId: student.enrollment.id,
        assessmentId: running.id,
      });
      await setEnrollmentStatus(prisma, {
        enrollmentId: student.enrollment.id,
        status: 'suspended',
        changedBy: admin.user.id,
      });
      const body = await listOf(student, '?limit=100');
      expect(idsOf(body)).toEqual([running.id]);
      expect(body.data[0].inProgressAttempt).not.toBeNull();
      await student.session.get(`/api/me/assessments/${running.id}`).expect(200);
      await student.session.get(`/api/me/assessments/${other.id}`).expect(403);
    });

    it('AC-007-US4-01 filter classId and pagination', async () => {
      const student = await exam.student();
      const second = await createExamClass(app, prisma, admin);
      await createEnrollment(prisma, {
        classId: second.klass.id,
        studentId: student.user.id,
        approvedBy: admin.user.id,
      });
      const mine = [await second.publish(), await second.publish(), await second.publish()];
      const filtered = await listOf(student, `?classId=${second.klass.id}`);
      expect(idsOf(filtered).sort()).toEqual(mine.map(({ id }) => id).sort());
      const pages = await Promise.all(
        [1, 2].map((page) => listOf(student, `?classId=${second.klass.id}&limit=2&page=${page}`)),
      );
      expect(pages.map(({ meta }) => meta)).toEqual([
        { total: 3, page: 1, limit: 2 },
        { total: 3, page: 2, limit: 2 },
      ]);
      expect([...idsOf(pages[0]), ...idsOf(pages[1])]).toEqual(idsOf(filtered));
      const invalid = await student.session.get('/api/me/assessments?classId=x').expect(400);
      expect(invalid.body.error.code).toBe('validation_failed');
    });

    it('AC-007-US4-04 403: a draft, a foreign and a made-up id; a lecturer and an Admin', async () => {
      const student = await exam.student();
      const draft = await createAssessment(prisma, {
        classId: exam.klass.id,
        createdBy: exam.lecturer.user.id,
      });
      const foreign = await (await createExamClass(app, prisma, admin)).publish();
      for (const id of [draft.id, foreign.id, randomUUID(), 'not-a-uuid']) {
        const response = await student.session.get(`/api/me/assessments/${id}`).expect(403);
        expect(response.body).toEqual(NOT_ALLOWED);
      }
      const listed = await exam.publish();
      for (const session of [exam.lecturer.session, admin]) {
        expect((await session.get('/api/me/assessments').expect(403)).body).toEqual(NOT_ALLOWED);
        expect((await session.get(`/api/me/assessments/${listed.id}`).expect(403)).body).toEqual(
          NOT_ALLOWED,
        );
      }
    });
  });
  describe('make-up window (T065, feature 010)', () => {
    type Listed = { id: string } & Record<string, unknown>;
    const MINUTE = 60_000;
    const entryOf = async (student: Student, assessmentId: string): Promise<Listed> => {
      const body = await listOf(student, '?limit=100');
      const entry = body.data.find(({ id }: Listed) => id === assessmentId);
      if (!entry) throw new Error(`${assessmentId} is not listed`);
      return entry;
    };
    const makeup = (assessmentId: string, student: Student, from: number, until: number) =>
      prisma.assessment_exceptions.create({
        data: {
          assessment_id: assessmentId,
          enrollment_id: student.enrollment.id,
          exception_type: 'extra_attempt',
          score_policy: 'latest',
          reason: 'Test fixture',
          approved_by: exam.lecturer.user.id,
          effective_from: new Date(Date.now() + from * MINUTE),
          effective_until: new Date(Date.now() + until * MINUTE),
        },
      });

    it('AC-010-US4-05 a closed assessment is listed as open with makeupUntil and one attempt left for the student whose window contains now; for the others it is closed with makeupUntil null (make-up window)', async () => {
      const assessment = await exam.publish({ maxAttempts: 1 });
      const [inside, before, after, without] = [
        await exam.student(),
        await exam.student(),
        await exam.student(),
        await exam.student(),
      ];
      const first = await createAttempt(prisma, {
        enrollmentId: inside.enrollment.id,
        assessmentId: assessment.id,
      });
      await prisma.$executeRaw`UPDATE attempts SET status = 'submitted' WHERE id = ${first.id}::uuid`;
      await closeAssessmentWindow(prisma, { assessmentId: assessment.id });
      const window = await makeup(assessment.id, inside, -5, 30);
      await makeup(assessment.id, before, 10, 40);
      await makeup(assessment.id, after, -40, -10);

      const listed = await entryOf(inside, assessment.id);
      expect(listed).toMatchObject({
        state: 'open',
        makeupUntil: window.effective_until!.toISOString(),
        attemptsAllowed: 2,
        attemptsUsed: 1,
        attemptsLeft: 1,
      });
      for (const student of [before, after, without]) {
        expect(await entryOf(student, assessment.id)).toMatchObject({
          state: 'closed',
          makeupUntil: null,
        });
      }
    });

    it('AC-010-US4-05 the single assessment route gives the same state and makeupUntil as the list (single)', async () => {
      const assessment = await exam.publish({ maxAttempts: 1 });
      const student = await exam.student();
      await closeAssessmentWindow(prisma, { assessmentId: assessment.id });
      const window = await makeup(assessment.id, student, -5, 30);

      const { body } = await student.session
        .get(`/api/me/assessments/${assessment.id}`)
        .expect(200);

      // No attempt used: max_attempts 1 plus one extra_attempt leaves 2 (007 plan, attemptsAllowed).
      expect(body.data).toMatchObject({
        state: 'open',
        makeupUntil: window.effective_until!.toISOString(),
        attemptsLeft: 2,
      });
      expect(body.data).toMatchObject(await entryOf(student, assessment.id));
    });

    it('AC-010-US4-05 an open assessment without a window has makeupUntil null (no window)', async () => {
      const assessment = await exam.publish();
      const student = await exam.student();

      expect(await entryOf(student, assessment.id)).toMatchObject({
        state: 'open',
        makeupUntil: null,
      });
    });
  });
});
