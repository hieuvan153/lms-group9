import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import {
  createAssessment,
  createAttempt,
  createResult,
  createSubmittedAttempt,
  finalizeAttemptRow,
} from '../helpers/factories.js';
import {
  createResultsClass,
  submittedWithResult,
  type ResultsClass,
  type Student,
} from './helpers.js';

interface OverviewEntry {
  assessment: { id: string; title: string; status: string; kind: string; purpose: string };
  maxTotal: number;
  attempts: { submitted: number; inProgress: number; cancelled: number };
  results: { published: number; unpublished: number; notGraded: number };
  figures: {
    studentsWithScore: number;
    average: number | null;
    highest: number | null;
    lowest: number | null;
  };
  responsesReleasedAt: string | null;
  answersReleasedAt: string | null;
}

describe('class results and the results of one assessment (US-5.2, feature 009)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: SignedIn;
  let cls: ResultsClass;
  let a: Student;
  let b: Student;
  let c: Student;
  let practiceId: string;
  let practiceTitle: string;
  let cancelledAttemptId: string;
  let ungradedAttemptId: string;
  let secondId: string;
  let ids: { a1: string; a2: string; b1: string; c1: string };

  const overview = async (session: SignedIn = cls.responsible.session, classId = cls.klass.id) =>
    (await session.get(`/api/classes/${classId}/results`).expect(200)).body.data as OverviewEntry[];
  const entryOf = (entries: OverviewEntry[], assessmentId: string) =>
    entries.find((entry) => entry.assessment.id === assessmentId);

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    admin = await loginAs(app, 'admin@lms.test');
    cls = await createResultsClass(app, prisma, admin);
    a = await cls.student('A');
    b = await cls.student('B');
    c = await cls.student('C');

    // Practice quiz of three items (2 marks each, maximum 6); two attempts at most, highest counts.
    const practice = await cls.exam.publish({
      maxAttempts: 2,
      scorePolicy: 'highest',
      openInSeconds: -7200,
    });
    practiceId = practice.id;
    practiceTitle = practice.title;
    const attempt = (student: Student, marks: number[]) =>
      submittedWithResult(prisma, {
        assessmentId: practiceId,
        enrollmentId: student.enrollment.id,
        marks,
      });
    const a1 = await attempt(a, [2, 1, 0]);
    const a2 = await attempt(a, [2, 2, 1]);
    const b1 = await attempt(b, [0, 0, 0]);
    const c1 = await createSubmittedAttempt(prisma, {
      assessmentId: practiceId,
      enrollmentId: c.enrollment.id,
      status: 'in_progress',
    });
    ids = { a1: a1.attempt.id, a2: a2.attempt.id, b1: b1.attempt.id, c1: c1.id };

    // A second quiz: a attempt submitted but not graded, b attempt graded and then cancelled.
    const second = await cls.exam.publish({ openInSeconds: -3600 });
    secondId = second.id;
    ungradedAttemptId = (
      await submittedWithResult(prisma, {
        assessmentId: secondId,
        enrollmentId: a.enrollment.id,
      })
    ).attempt.id;
    cancelledAttemptId = (
      await submittedWithResult(prisma, {
        assessmentId: secondId,
        enrollmentId: b.enrollment.id,
        marks: [2, 2, 2],
        status: 'cancelled',
      })
    ).attempt.id;
  }, 120_000);
  afterAll(() => app.close());

  describe('GET /api/classes/:classId/results', () => {
    it('AC-009-US1-01 AC-009-US1-05 lists the assessments with counts, figures and release times, newest opening first', async () => {
      for (const session of [cls.responsible.session, cls.supporting.session]) {
        const entries = await overview(session);
        const mine = entries.filter((entry) =>
          [practiceId, secondId].includes(entry.assessment.id),
        );
        expect(mine.map((entry) => entry.assessment.id)).toEqual([secondId, practiceId]);

        expect(entryOf(entries, practiceId)).toMatchObject({
          assessment: {
            id: practiceId,
            title: practiceTitle,
            kind: 'practice',
            purpose: 'weekly_quiz',
            status: 'published',
          },
          maxTotal: 6,
          attempts: { submitted: 3, inProgress: 1, cancelled: 0 },
          results: { published: 0, unpublished: 3, notGraded: 0 },
          figures: { studentsWithScore: 2, average: 2.5, highest: 5, lowest: 0 },
          responsesReleasedAt: null,
          answersReleasedAt: null,
        });
        expect(entryOf(entries, secondId)).toMatchObject({
          maxTotal: 6,
          attempts: { submitted: 1, inProgress: 0, cancelled: 1 },
          results: { published: 0, unpublished: 0, notGraded: 1 },
          figures: { studentsWithScore: 0, average: null, highest: null, lowest: null },
          responsesReleasedAt: null,
          answersReleasedAt: null,
        });
      }
    });

    it('AC-009-US1-01 an attempt submitted by the clock (auto_submitted) is counted as submitted and by its result, like a submitted one', async () => {
      const [byHand, byClock, ungraded] = [
        await cls.student('D'),
        await cls.student('E'),
        await cls.student('F'),
      ];
      // The assessment closes seconds after the starts, so that attempts can be auto-submitted.
      const assessment = await cls.exam.publish({ closeInSeconds: 4 });
      await submittedWithResult(prisma, {
        assessmentId: assessment.id,
        enrollmentId: byHand.enrollment.id,
        marks: [2, 2, 2],
        publishedBy: cls.responsible.user.id,
      });
      const started = [byClock, ungraded].map((student) =>
        createAttempt(prisma, { enrollmentId: student.enrollment.id, assessmentId: assessment.id }),
      );
      const [clockAttempt, ungradedAttempt] = await Promise.all(started);
      await finalizeAttemptRow(prisma, { attemptId: clockAttempt.id, status: 'auto_submitted' });
      await finalizeAttemptRow(prisma, { attemptId: ungradedAttempt.id, status: 'auto_submitted' });
      await createResult(prisma, { attemptId: clockAttempt.id, marksByPosition: [2, 0, 0] });

      const entries = await overview();

      expect(entryOf(entries, assessment.id)).toMatchObject({
        attempts: { submitted: 3, inProgress: 0, cancelled: 0 },
        results: { published: 1, unpublished: 1, notGraded: 1 },
      });
    });

    it('AC-009-US1-01 leaves a draft and an assessment cancelled as a draft out, and lists one cancelled after its publication with status cancelled', async () => {
      const draft = await createAssessment(prisma, {
        classId: cls.klass.id,
        createdBy: cls.responsible.user.id,
      });
      const cancelledDraft = await createAssessment(prisma, {
        classId: cls.klass.id,
        createdBy: cls.responsible.user.id,
      });
      await prisma.assessments.update({
        where: { id: cancelledDraft.id },
        data: { status: 'cancelled' },
      });
      const later = await cls.exam.publish({ openInSeconds: -1800 });
      await submittedWithResult(prisma, {
        assessmentId: later.id,
        enrollmentId: c.enrollment.id,
        marks: [1, 1, 1],
      });
      await cls.responsible.session
        .post(`/api/assessments/${later.id}/cancel`, { reason: 'Wrong questions' })
        .expect(200);

      const entries = await overview();
      expect(entryOf(entries, draft.id)).toBeUndefined();
      expect(entryOf(entries, cancelledDraft.id)).toBeUndefined();
      expect(entryOf(entries, later.id)).toMatchObject({
        assessment: { id: later.id, status: 'cancelled' },
        attempts: { submitted: 1 },
        results: { unpublished: 1 },
      });
    });
  });

  describe('GET /api/assessments/:assessmentId/results', () => {
    const rowsOf = async (assessmentId: string, query = '') =>
      (
        await cls.responsible.session
          .get(`/api/assessments/${assessmentId}/results${query}`)
          .expect(200)
      ).body;

    it('AC-009-US1-02 AC-009-US1-03 one row per attempt ordered by student code then attempt number; counts is true for the highest attempt only', async () => {
      const body = await rowsOf(practiceId);
      expect(body.meta).toEqual({ total: 4, page: 1, limit: 20 });
      expect(
        body.data.map(
          (row: { student: { studentCode: string }; attemptNo: number; attemptId: string }) => [
            row.attemptId,
            row.attemptNo,
          ],
        ),
      ).toEqual([
        [ids.a1, 1],
        [ids.a2, 2],
        [ids.b1, 1],
        [ids.c1, 1],
      ]);
      const codes = body.data.map(
        (row: { student: { studentCode: string } }) => row.student.studentCode,
      );
      expect(codes).toEqual([...codes].sort());
      expect(body.data[0]).toMatchObject({
        attemptId: ids.a1,
        student: { id: a.user.id, studentCode: expect.any(String), fullName: expect.any(String) },
        attemptStatus: 'submitted',
        publishedVersionNo: null,
        replaced: false,
        result: {
          versionNo: 1,
          status: 'graded',
          totalMarks: 3,
          basis: 'auto',
          changeReason: null,
          createdBy: null,
          publishedAt: null,
        },
      });
      expect(
        body.data.map((row: { counts: boolean; attemptId: string }) => [row.attemptId, row.counts]),
      ).toEqual([
        [ids.a1, false],
        [ids.a2, true],
        [ids.b1, true],
        [ids.c1, false],
      ]);
      expect(
        body.data.map((row: { result: { totalMarks: number } | null }) =>
          row.result ? row.result.totalMarks : null,
        ),
      ).toEqual([3, 5, 0, null]);
    });

    it('AC-009-US1-02 an attempt in progress has no result; the supporting lecturer reads the same list; the list is paged', async () => {
      const body = await rowsOf(practiceId);
      expect(body.data[3]).toMatchObject({
        attemptId: ids.c1,
        attemptStatus: 'in_progress',
        finalizedAt: null,
        result: null,
        publishedVersionNo: null,
        counts: false,
      });
      const viaSupporting = (
        await cls.supporting.session.get(`/api/assessments/${practiceId}/results`).expect(200)
      ).body;
      expect(viaSupporting.data).toEqual(body.data);

      const second = await rowsOf(practiceId, '?page=2&limit=2');
      expect(second.meta).toEqual({ total: 4, page: 2, limit: 2 });
      expect(second.data.map((row: { attemptId: string }) => row.attemptId)).toEqual([
        ids.b1,
        ids.c1,
      ]);
      await cls.responsible.session
        .get(`/api/assessments/${practiceId}/results?limit=0`)
        .expect(400);
    });

    it('AC-009-US1-04 zero marks, not graded and cancelled are three different lines, also when the cancelled attempt was graded before', async () => {
      const practice = await rowsOf(practiceId);
      const zero = practice.data.find((row: { attemptId: string }) => row.attemptId === ids.b1);
      expect(zero.result).toMatchObject({ totalMarks: 0 });
      expect(zero.result.totalMarks).toBe(0);
      expect(zero.attemptStatus).toBe('submitted');

      const second = await rowsOf(secondId);
      expect(second.meta.total).toBe(2);
      const byId = (id: string) =>
        second.data.find((row: { attemptId: string }) => row.attemptId === id);
      expect(byId(ungradedAttemptId)).toMatchObject({
        attemptStatus: 'submitted',
        result: null,
        publishedVersionNo: null,
        counts: false,
      });
      expect(byId(cancelledAttemptId)).toMatchObject({
        attemptStatus: 'cancelled',
        result: null,
        publishedVersionNo: null,
        counts: false,
        replaced: false,
      });
      // A result row exists for the cancelled attempt; the list does not show it as marks.
      await expect(
        prisma.results.count({ where: { attempt_id: cancelledAttemptId } }),
      ).resolves.toBe(1);
    });

    it('AC-009-US1-04 a published result of a cancelled attempt is still not shown as published or as marks', async () => {
      const student = await cls.student('D');
      const { attempt } = await submittedWithResult(prisma, {
        assessmentId: secondId,
        enrollmentId: student.enrollment.id,
        marks: [2, 0, 0],
        publishedBy: cls.responsible.user.id,
        status: 'cancelled',
      });
      const row = (await rowsOf(secondId)).data.find(
        (entry: { attemptId: string }) => entry.attemptId === attempt.id,
      );
      expect(row).toMatchObject({
        attemptStatus: 'cancelled',
        result: null,
        publishedVersionNo: null,
        counts: false,
      });
    });
  });

  describe('a closed class', () => {
    it('AC-009-US1-09 is still answered by the overview and by the list of an assessment', async () => {
      const closed = await createResultsClass(app, prisma, admin);
      const student = await closed.student();
      const assessment = await closed.exam.publish();
      await submittedWithResult(prisma, {
        assessmentId: assessment.id,
        enrollmentId: student.enrollment.id,
        marks: [2, 2, 2],
      });
      await prisma.classes.update({ where: { id: closed.klass.id }, data: { status: 'closed' } });

      for (const session of [closed.responsible.session, closed.supporting.session]) {
        const entries = await overview(session, closed.klass.id);
        expect(entryOf(entries, assessment.id)).toMatchObject({
          figures: { studentsWithScore: 1, average: 6, highest: 6, lowest: 6 },
        });
        const rows = await session.get(`/api/assessments/${assessment.id}/results`).expect(200);
        expect(rows.body.data).toHaveLength(1);
      }
    });
  });
});
