import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { createAssessment, createEnrollment } from '../helpers/factories.js';
import { createExamClass, type ExamClass, type Student } from './helpers.js';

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
});
