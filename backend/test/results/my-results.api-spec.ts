import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { createEnrollment, createResult, setEnrollmentStatus } from '../helpers/factories.js';
import {
  codeOf,
  createResultsClass,
  submittedWithResult,
  type ResultsClass,
  type Student,
} from './helpers.js';

interface Line {
  attemptId: string;
  attemptNo: number;
  cancelled: boolean;
  class: { id: string; classCode: string };
  assessment: { id: string; title: string; kind: string };
  versionNo: number;
  totalMarks: number | null;
  maxTotal: number;
  publishedAt: string;
  corrected: boolean;
  counts: boolean;
}

const LINE_KEYS = [
  'assessment',
  'attemptId',
  'attemptNo',
  'cancelled',
  'class',
  'corrected',
  'counts',
  'maxTotal',
  'publishedAt',
  'totalMarks',
  'versionNo',
].sort();

describe('the own results of a student (US-5.6, feature 009)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: SignedIn;
  let first: ResultsClass;
  let second: ResultsClass;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    admin = await loginAs(app, 'admin@lms.test');
    first = await createResultsClass(app, prisma, admin);
    second = await createResultsClass(app, prisma, admin);
  }, 120_000);
  afterAll(() => app.close());

  /** A new student of the first class, also enrolled in the second class when `both`. */
  const newStudent = async (both = false): Promise<Student & { secondEnrollmentId?: string }> => {
    const student = await first.student();
    if (!both) return student;
    const enrollment = await createEnrollment(prisma, {
      classId: second.klass.id,
      studentId: student.user.id,
      approvedBy: admin.user.id,
    });
    return { ...student, secondEnrollmentId: enrollment.id };
  };
  /** A practice assessment (3 items of 2 marks; maximum 6) of the class, `attempts` attempts allowed. */
  const quiz = (cls: ResultsClass, maxAttempts = 1) =>
    cls.exam.publish({ maxAttempts, scorePolicy: 'highest' });
  /** An attempt with a result; published by the responsible lecturer of the class when `publish`. */
  const attemptOf = (
    cls: ResultsClass,
    assessmentId: string,
    enrollmentId: string,
    marks: number[],
    options: { publish?: boolean; status?: 'submitted' | 'cancelled' } = {},
  ) =>
    submittedWithResult(prisma, {
      assessmentId,
      enrollmentId,
      marks,
      status: options.status,
      publishedBy: options.publish === false ? undefined : cls.responsible.user.id,
    });
  const list = async (session: SignedIn, query = '') =>
    (await session.get(`/api/me/results${query}`).expect(200)).body as {
      data: Line[];
      meta: { total: number; page: number; limit: number };
    };
  const open = async (session: SignedIn, attemptId: string) =>
    (await session.get(`/api/me/results/${attemptId}`).expect(200)).body.data;

  describe('the list: GET /api/me/results', () => {
    it('AC-009-US3-01 AC-009-US3-02 AC-009-US3-03 lists only the published results of the caller, newest publication first, with the fields of the contract', async () => {
      const x = await newStudent(true);
      const y = await newStudent();
      const inFirst = await quiz(first);
      const unpublished = await quiz(first);
      const inSecond = await quiz(second);
      const a = await attemptOf(first, inFirst.id, x.enrollment.id, [2, 1, 0]);
      await attemptOf(first, unpublished.id, x.enrollment.id, [2, 2, 2], { publish: false });
      const c = await attemptOf(second, inSecond.id, x.secondEnrollmentId!, [1, 1, 1]);
      await attemptOf(first, inFirst.id, y.enrollment.id, [2, 2, 2]);

      const { data, meta } = await list(x.session);
      expect(meta).toEqual({ total: 2, page: 1, limit: 20 });
      expect(data.map((line) => line.attemptId)).toEqual([c.attempt.id, a.attempt.id]);
      expect(data.every((line) => Object.keys(line).sort().join() === LINE_KEYS.join())).toBe(true);
      expect(data[1]).toMatchObject({
        attemptId: a.attempt.id,
        attemptNo: 1,
        cancelled: false,
        class: { id: first.klass.id, classCode: first.klass.class_code },
        assessment: { id: inFirst.id, title: inFirst.title, kind: 'practice' },
        versionNo: 1,
        totalMarks: 3,
        maxTotal: 6,
        corrected: false,
        counts: true,
      });
      expect(Number.isNaN(Date.parse(data[1].publishedAt))).toBe(false);
      expect(new Date(data[0].publishedAt).getTime()).toBeGreaterThan(
        new Date(data[1].publishedAt).getTime(),
      );
      expect(data[0]).toMatchObject({ class: { id: second.klass.id }, totalMarks: 3 });

      // y sees the own result only; the unpublished result of x cannot be opened by x.
      const mine = await list(y.session);
      expect(mine.data.map((line) => line.assessment.id)).toEqual([inFirst.id]);
      expect(mine.data[0].attemptId).not.toBe(a.attempt.id);
      const yAttempt = (await list(y.session)).data[0].attemptId;
      await x.session.get(`/api/me/results/${yAttempt}`).expect(403);
    });

    it('AC-009-US3-02 a result that is not published is not listed and cannot be opened, and a student without any published result gets an empty list', async () => {
      const x = await newStudent();
      const assessment = await quiz(first);
      const { attempt } = await attemptOf(first, assessment.id, x.enrollment.id, [2, 2, 2], {
        publish: false,
      });
      const { data, meta } = await list(x.session);
      expect(data).toEqual([]);
      expect(meta).toEqual({ total: 0, page: 1, limit: 20 });
      const response = await x.session.get(`/api/me/results/${attempt.id}`).expect(403);
      expect(codeOf(response)).toBe('not_allowed');
    });

    it('AC-009-US3-05 a correction that is not published is not visible: the list shows the published version only; a published correction replaces it and is marked corrected', async () => {
      const x = await newStudent();
      const assessment = await quiz(first);
      const { attempt } = await attemptOf(first, assessment.id, x.enrollment.id, [1, 1, 0]);
      await createResult(prisma, {
        attemptId: attempt.id,
        marksByPosition: [2, 2, 0],
        createdBy: first.responsible.user.id,
        changeReason: 'Answer key corrected',
      });
      let line = (await list(x.session)).data[0];
      expect(line).toMatchObject({ versionNo: 1, totalMarks: 2, corrected: false });

      await createResult(prisma, {
        attemptId: attempt.id,
        marksByPosition: [2, 2, 2],
        createdBy: first.responsible.user.id,
        changeReason: 'Second correction',
        publishedBy: first.responsible.user.id,
      });
      line = (await list(x.session)).data[0];
      expect(line).toMatchObject({ versionNo: 3, totalMarks: 6, corrected: true });
    });

    it('AC-009-US3-01 classId keeps the results of one class; paging gives the meta of the filter, and a limit of 0 is refused with 400', async () => {
      const x = await newStudent(true);
      for (const [cls, enrollmentId] of [
        [first, x.enrollment.id],
        [first, x.enrollment.id],
        [second, x.secondEnrollmentId!],
      ] as const) {
        const assessment = await quiz(cls);
        await attemptOf(cls, assessment.id, enrollmentId, [1, 0, 0]);
      }
      const all = await list(x.session);
      expect(all.meta.total).toBe(3);
      const onlyFirst = await list(x.session, `?classId=${first.klass.id}`);
      expect(onlyFirst.meta.total).toBe(2);
      expect(onlyFirst.data.every((line) => line.class.id === first.klass.id)).toBe(true);
      const onlySecond = await list(x.session, `?classId=${second.klass.id}`);
      expect(onlySecond.data.map((line) => line.class.id)).toEqual([second.klass.id]);

      const page = await list(x.session, '?page=2&limit=2');
      expect(page.meta).toEqual({ total: 3, page: 2, limit: 2 });
      expect(page.data.map((line) => line.attemptId)).toEqual([all.data[2].attemptId]);
      await x.session.get('/api/me/results?limit=0').expect(400);
      await x.session.get('/api/me/results?classId=not-a-uuid').expect(400);
    });
  });

  describe('which attempt counts (BR6)', () => {
    it('AC-009-US3-04 of two published attempts of a practice assessment the higher one counts', async () => {
      const x = await newStudent();
      const assessment = await quiz(first, 2);
      const low = await attemptOf(first, assessment.id, x.enrollment.id, [0, 0, 2]);
      const high = await attemptOf(first, assessment.id, x.enrollment.id, [2, 2, 0]);
      const { data } = await list(x.session);
      const byId = (id: string) => data.find((line) => line.attemptId === id);
      expect(data).toHaveLength(2);
      expect(byId(high.attempt.id)).toMatchObject({ attemptNo: 2, totalMarks: 4, counts: true });
      expect(byId(low.attempt.id)).toMatchObject({ attemptNo: 1, totalMarks: 2, counts: false });
    });

    it('AC-009-US3-04 when the higher attempt is not published, the published lower one counts (published results only)', async () => {
      const x = await newStudent();
      const assessment = await quiz(first, 2);
      const low = await attemptOf(first, assessment.id, x.enrollment.id, [0, 0, 2]);
      await attemptOf(first, assessment.id, x.enrollment.id, [2, 2, 2], { publish: false });
      const { data } = await list(x.session);
      expect(data).toHaveLength(1);
      expect(data[0]).toMatchObject({ attemptId: low.attempt.id, totalMarks: 2, counts: true });
    });
  });

  describe('what does not change a published result', () => {
    it('AC-009-US3-07 after the enrollment is withdrawn, and after the class is closed, the list and the detail are unchanged', async () => {
      const own = await createResultsClass(app, prisma, admin);
      const x = await own.student();
      const assessment = await quiz(own);
      const { attempt } = await attemptOf(own, assessment.id, x.enrollment.id, [2, 1, 0]);
      const before = (await list(x.session)).data;
      const detailBefore = await open(x.session, attempt.id);
      expect(before).toHaveLength(1);

      await setEnrollmentStatus(prisma, {
        enrollmentId: x.enrollment.id,
        status: 'withdrawn',
        changedBy: admin.user.id,
      });
      expect((await list(x.session)).data).toEqual(before);
      expect(await open(x.session, attempt.id)).toEqual(detailBefore);

      await prisma.classes.update({ where: { id: own.klass.id }, data: { status: 'closed' } });
      expect((await list(x.session)).data).toEqual(before);
      expect(await open(x.session, attempt.id)).toEqual(detailBefore);
    });

    it('AC-009-US3-08 an attempt cancelled after publication is listed as cancelled without marks and does not count; the other published attempt counts instead', async () => {
      const x = await newStudent();
      const assessment = await quiz(first, 2);
      const low = await attemptOf(first, assessment.id, x.enrollment.id, [1, 0, 0]);
      const high = await attemptOf(first, assessment.id, x.enrollment.id, [2, 2, 2], {
        status: 'cancelled',
      });
      const { data } = await list(x.session);
      const byId = (id: string) => data.find((line) => line.attemptId === id);
      expect(data).toHaveLength(2);
      expect(byId(high.attempt.id)).toMatchObject({
        cancelled: true,
        totalMarks: null,
        counts: false,
        maxTotal: 6,
      });
      expect(byId(low.attempt.id)).toMatchObject({ cancelled: false, totalMarks: 1, counts: true });

      const detail = await open(x.session, high.attempt.id);
      expect(detail).toMatchObject({
        attemptId: high.attempt.id,
        cancelled: true,
        totalMarks: null,
        counts: false,
        history: [],
        items: [],
      });
    });

    it('AC-009-US3-08 an attempt cancelled before its result was published is not listed and cannot be opened', async () => {
      const x = await newStudent();
      const assessment = await quiz(first);
      const { attempt } = await submittedWithResult(prisma, {
        assessmentId: assessment.id,
        enrollmentId: x.enrollment.id,
        marks: [2, 2, 2],
        status: 'cancelled',
      });
      expect((await list(x.session)).data).toEqual([]);
      await x.session.get(`/api/me/results/${attempt.id}`).expect(403);
    });

    it('AC-009-US3-10 a result published before its assessment was cancelled (US-3.8 or by hand) is still listed with its marks and opens as before; a result not published before is never shown', async () => {
      const x = await newStudent();
      const y = await newStudent();
      const assessment = await quiz(first);
      const mine = await attemptOf(first, assessment.id, x.enrollment.id, [2, 1, 0]);
      const notPublished = await attemptOf(first, assessment.id, y.enrollment.id, [2, 2, 2], {
        publish: false,
      });
      const before = await open(x.session, mine.attempt.id);
      const listed = (await list(x.session)).data;

      await first.responsible.session
        .post(`/api/assessments/${assessment.id}/cancel`, { reason: 'Wrong questions' })
        .expect(200);

      expect((await list(x.session)).data).toEqual(listed);
      expect(listed[0]).toMatchObject({ cancelled: false, totalMarks: 3, counts: true });
      expect(await open(x.session, mine.attempt.id)).toEqual(before);
      expect(before.items).toHaveLength(3);
      expect((await list(y.session)).data).toEqual([]);
      await y.session.get(`/api/me/results/${notPublished.attempt.id}`).expect(403);
    });
  });

  describe('who may ask', () => {
    it('AC-009-US3-09 a lecturer and an Admin without the Student role get 403 not_allowed on both endpoints; without a session the answer is 401', async () => {
      const x = await newStudent();
      const assessment = await quiz(first);
      const { attempt } = await attemptOf(first, assessment.id, x.enrollment.id, [2, 2, 2]);
      const paths = ['/api/me/results', `/api/me/results/${attempt.id}`];
      for (const session of [first.responsible.session, first.supporting.session, admin]) {
        for (const path of paths) {
          const response = await session.get(path).expect(403);
          expect(codeOf(response)).toBe('not_allowed');
          expect(response.body.data).toBeNull();
        }
      }
      for (const path of paths) {
        await request(app.getHttpServer()).get(path).expect(401);
      }
    });

    it('AC-009-US3-03 another student, an unknown attempt and an id that is not a UUID get the same 403 not_allowed body', async () => {
      const x = await newStudent();
      const y = await newStudent();
      const assessment = await quiz(first);
      const { attempt } = await attemptOf(first, assessment.id, x.enrollment.id, [2, 2, 2]);
      const foreign = await y.session.get(`/api/me/results/${attempt.id}`).expect(403);
      const unknown = await y.session
        .get('/api/me/results/0193a000-0000-7000-8000-000000000000')
        .expect(403);
      const notUuid = await y.session.get('/api/me/results/not-a-uuid').expect(403);
      expect(codeOf(foreign)).toBe('not_allowed');
      expect(unknown.body).toEqual(foreign.body);
      expect(notUuid.body).toEqual(foreign.body);
    });
  });
});
