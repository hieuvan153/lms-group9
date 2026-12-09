/*
 * Unit test of `result-queries.ts` (feature 009, tasks T005, plan.md D3) on a real database.
 * The test fixes the shape of the functions; every first argument is the database client:
 *
 *   attemptRows(db, assessmentId, { page, limit })  -> { rows, total }
 *       row: attempt_id, attempt_no, attempt_status, student_code, version_no (null: no result),
 *            total_marks, published_version_no (null: nothing published), replaced (boolean)
 *            ordered by student_code, then attempt_no; `total` counts attempts
 *   selectedAttemptIds(db, assessmentId)           -> iterable of the attempt ids that count
 *   figures(db, assessmentId)                      -> { students_with_score, average, highest,
 *                                                       lowest, max_total } (nulls when no score)
 *   overview(db, classId)                          -> rows: assessment_id, max_total, submitted,
 *                                                     in_progress, cancelled, published,
 *                                                     unpublished, not_graded
 *   ownPublished(db, studentId, { page, limit, classId? }) -> { rows, total }
 *       row: attempt_id, attempt_no, version_no, total_marks, max_total, published_at, counts
 *   ownPublishedOne(db, studentId, attemptId)      -> the same row or null
 *   exportRows(db, classId)                        -> { enrollments: [{ enrollment_id,
 *       student_code, full_name, email, status }], scores: [{ enrollment_id, assessment_id,
 *       selected_marks }] }
 *
 * Counts and marks may come back as bigint or Decimal; the test reads them with Number().
 */
import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import {
  createClass,
  createEnrollment,
  createPublishedAssessment,
  createResult,
  createSubmittedAttempt,
  createUser,
  finalizeAttemptRow,
  setEnrollmentStatus,
} from '../../test/helpers/factories.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  attemptRows,
  exportRows,
  figures,
  overview,
  ownPublished,
  ownPublishedOne,
  selectedAttemptIds,
} from './result-queries.js';

interface AttemptRowShape {
  attempt_id: string;
  attempt_no: unknown;
  attempt_status: string;
  student_code: string;
  version_no: unknown;
  total_marks: unknown;
  published_version_no: unknown;
  replaced: boolean;
}
interface FiguresShape {
  students_with_score: unknown;
  average: unknown;
  highest: unknown;
  lowest: unknown;
  max_total: unknown;
}
interface OverviewShape {
  assessment_id: string;
  max_total: unknown;
  submitted: unknown;
  in_progress: unknown;
  cancelled: unknown;
  published: unknown;
  unpublished: unknown;
  not_graded: unknown;
}
interface OwnRowShape {
  attempt_id: string;
  attempt_no: unknown;
  version_no: unknown;
  total_marks: unknown;
  max_total: unknown;
  published_at: unknown;
  counts: boolean;
}
interface ExportShape {
  enrollments: { enrollment_id: string; student_code: string; status: string }[];
  scores: { enrollment_id: string; assessment_id: string; selected_marks: unknown }[];
}
const newCode = (prefix: string) => prefix + randomBytes(3).toString('hex');
const orNull = (value: unknown) => (value === null ? null : Number(value));

describe('result queries on the score views', () => {
  const prisma = new PrismaService(new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }));
  beforeAll(() => prisma.$connect());
  afterAll(() => prisma.$disconnect());

  /** An active class with its responsible lecturer; students are enrolled on demand. */
  async function classroom() {
    const admin = await createUser(prisma, { roles: ['ADMIN'] });
    const lecturer = await createUser(prisma, { roles: ['LECTURER'], grantedBy: admin.id });
    const klass = await createClass(prisma, {
      status: 'active',
      createdBy: admin.id,
      responsibleLecturerId: lecturer.id,
    });
    const student = async (studentCode?: string) => {
      const user = await createUser(prisma, {
        roles: ['STUDENT'],
        grantedBy: admin.id,
        studentCode,
      });
      const enrollment = await createEnrollment(prisma, {
        classId: klass.id,
        studentId: user.id,
        approvedBy: admin.id,
      });
      return { user, enrollment };
    };
    /** Five single-choice items of 2 marks: maximum 10. */
    const assessment = (options: { maxAttempts?: number } = {}) =>
      createPublishedAssessment(prisma, {
        classId: klass.id,
        singleChoiceItems: 5,
        maxAttempts: options.maxAttempts ?? 3,
        scorePolicy: 'highest',
      });
    return { admin, lecturer, klass, student, assessment };
  }
  type Classroom = Awaited<ReturnType<typeof classroom>>;

  /** A submitted attempt with a first result version of the given marks (item 1 to 5). */
  const attemptOf = async (
    assessmentId: string,
    student: { enrollment: { id: string } },
    marks: number[],
    status: 'submitted' | 'cancelled' = 'submitted',
  ) => {
    const attempt = await createSubmittedAttempt(prisma, {
      assessmentId,
      enrollmentId: student.enrollment.id,
    });
    await createResult(prisma, { attemptId: attempt.id, marksByPosition: marks });
    if (status === 'cancelled') {
      await finalizeAttemptRow(prisma, { attemptId: attempt.id, status: 'cancelled' });
    }
    return attempt.id;
  };
  const selected = async (assessmentId: string) => [
    ...((await selectedAttemptIds(prisma, assessmentId)) as Iterable<string>),
  ];
  const rowsOf = async (assessmentId: string, page = 1, limit = 100) =>
    (await attemptRows(prisma, assessmentId, { page, limit })) as {
      rows: AttemptRowShape[];
      total: unknown;
    };
  const figuresOf = async (assessmentId: string) =>
    (await figures(prisma, assessmentId)) as FiguresShape;

  describe('which attempt counts and the figures', () => {
    let room: Classroom;
    let assessmentId: string;
    const ids: Record<string, string> = {};

    beforeAll(async () => {
      room = await classroom();
      assessmentId = (await room.assessment()).id;
      const [s1, s2, s3, s4] = [
        await room.student(),
        await room.student(),
        await room.student(),
        await room.student(),
      ];
      // highest of two attempts
      ids.s1a = await attemptOf(assessmentId, s1, [2, 1, 0, 0, 0]);
      ids.s1b = await attemptOf(assessmentId, s1, [2, 2, 1, 0, 0]);
      // equal totals: the later attempt
      ids.s2a = await attemptOf(assessmentId, s2, [2, 2, 0, 0, 0]);
      ids.s2b = await attemptOf(assessmentId, s2, [0, 2, 2, 0, 0]);
      // a cancelled attempt with the highest total is not selected
      ids.s3a = await attemptOf(assessmentId, s3, [2, 2, 2, 2, 2], 'cancelled');
      ids.s3b = await attemptOf(assessmentId, s3, [1, 0, 0, 0, 0]);
      // a student whose only attempt is cancelled has no selected score
      ids.s4a = await attemptOf(assessmentId, s4, [2, 2, 1, 0, 0], 'cancelled');
    }, 60_000);

    it('AC-009-US1-03 under highest the attempt with the highest total counts', async () => {
      expect(await selected(assessmentId)).toContain(ids.s1b);
      expect(await selected(assessmentId)).not.toContain(ids.s1a);
    });

    it('AC-009-US1-03 between equal totals the later attempt counts', async () => {
      expect(await selected(assessmentId)).toContain(ids.s2b);
      expect(await selected(assessmentId)).not.toContain(ids.s2a);
    });

    it('AC-009-US1-04 a cancelled attempt never counts, also with the highest total or as the only attempt', async () => {
      const chosen = await selected(assessmentId);
      expect(chosen).toContain(ids.s3b);
      expect(chosen).not.toContain(ids.s3a);
      expect(chosen).not.toContain(ids.s4a);
      expect([...chosen].sort()).toEqual([ids.s1b, ids.s2b, ids.s3b].sort());
    });

    it('AC-009-US1-05 the figures leave out cancelled attempts: three students with 5, 4 and 1 of 10', async () => {
      const result = await figuresOf(assessmentId);
      expect({
        studentsWithScore: Number(result.students_with_score),
        average: Number(result.average),
        highest: Number(result.highest),
        lowest: Number(result.lowest),
        maxTotal: Number(result.max_total),
      }).toEqual({ studentsWithScore: 3, average: 3.33, highest: 5, lowest: 1, maxTotal: 10 });
    });

    it('AC-009-US1-05 figures of the marks 7 and 3: count 2, average 5, highest 7, lowest 3', async () => {
      const assessment = await room.assessment({ maxAttempts: 1 });
      await attemptOf(assessment.id, await room.student(), [2, 2, 2, 1, 0]);
      await attemptOf(assessment.id, await room.student(), [1, 1, 1, 0, 0]);
      const result = await figuresOf(assessment.id);
      expect([
        Number(result.students_with_score),
        Number(result.average),
        Number(result.highest),
        Number(result.lowest),
      ]).toEqual([2, 5, 7, 3]);
    });

    it('AC-009-US1-05 figures of an assessment without a score: count 0 and null figures', async () => {
      const assessment = await room.assessment({ maxAttempts: 1 });
      await attemptOf(assessment.id, await room.student(), [2, 2, 2, 2, 2], 'cancelled');
      const result = await figuresOf(assessment.id);
      expect(Number(result.students_with_score)).toBe(0);
      expect([result.average, result.highest, result.lowest]).toEqual([null, null, null]);
      expect(Number(result.max_total)).toBe(10);
    });

    it('AC-009-US1-02 attemptRows: one row per attempt ordered by student code then attempt number, with the version and marks of the current result', async () => {
      const room2 = await classroom();
      const assessment = await room2.assessment({ maxAttempts: 2 });
      const b = await room2.student(newCode('B'));
      const a = await room2.student(newCode('A'));
      const b1 = await attemptOf(assessment.id, b, [2, 0, 0, 0, 0]);
      const a1 = await attemptOf(assessment.id, a, [2, 2, 0, 0, 0]);
      const a2 = await attemptOf(assessment.id, a, [2, 2, 2, 0, 0]);
      await createResult(prisma, {
        attemptId: a1,
        marksByPosition: [2, 2, 2, 2, 0],
        createdBy: room2.lecturer.id,
        changeReason: 'Corrected',
        publishedBy: room2.lecturer.id,
      });

      const { rows, total } = await rowsOf(assessment.id);
      expect(Number(total)).toBe(3);
      expect(rows.map((row) => row.attempt_id)).toEqual([a1, a2, b1]);
      expect(rows.map((row) => Number(row.attempt_no))).toEqual([1, 2, 1]);
      expect(rows.map((row) => Number(row.version_no))).toEqual([2, 1, 1]);
      expect(rows.map((row) => Number(row.total_marks))).toEqual([8, 6, 2]);
      expect(rows.map((row) => orNull(row.published_version_no))).toEqual([2, null, null]);
      const paged = await rowsOf(assessment.id, 2, 2);
      expect(Number(paged.total)).toBe(3);
      expect(paged.rows.map((row) => row.attempt_id)).toEqual([b1]);
    });

    it('AC-009-US1-02 attemptRows: an attempt in progress and a submitted one without a result have no version and no marks', async () => {
      const room2 = await classroom();
      const assessment = await room2.assessment({ maxAttempts: 1 });
      const [a, b] = [await room2.student(newCode('A')), await room2.student(newCode('B'))];
      const open = await createSubmittedAttempt(prisma, {
        assessmentId: assessment.id,
        enrollmentId: a.enrollment.id,
        status: 'in_progress',
      });
      const ungraded = await createSubmittedAttempt(prisma, {
        assessmentId: assessment.id,
        enrollmentId: b.enrollment.id,
      });
      const { rows } = await rowsOf(assessment.id);
      expect(rows.map((row) => [row.attempt_id, row.attempt_status, row.version_no])).toEqual([
        [open.id, 'in_progress', null],
        [ungraded.id, 'submitted', null],
      ]);
      expect(rows.map((row) => row.total_marks)).toEqual([null, null]);
    });
  });

  describe('exceptions', () => {
    let room: Classroom;
    let assessmentId: string;
    const ids: Record<string, string> = {};

    const exception = (
      studentEnrollmentId: string,
      options: { type: 'extra_attempt' | 'time_extension'; attemptId?: string },
    ) =>
      prisma.assessment_exceptions
        .create({
          data: {
            assessment_id: assessmentId,
            enrollment_id: studentEnrollmentId,
            exception_type: options.type,
            reason: 'Test exception',
            ...(options.type === 'extra_attempt'
              ? { score_policy: 'latest' as const }
              : { extra_minutes: 10 }),
            approved_by: room.lecturer.id,
          },
        })
        .then(async (row) => {
          if (options.attemptId) {
            await prisma.exception_attempts.create({
              data: { exception_id: row.id, attempt_id: options.attemptId },
            });
          }
          return row;
        });

    beforeAll(async () => {
      room = await classroom();
      assessmentId = (await room.assessment({ maxAttempts: 2 })).id;
      const [s5, s6] = [await room.student(newCode('A')), await room.student(newCode('B'))];
      // An extra-attempt exception with the policy `latest` that is not linked to an attempt:
      // the later attempt counts although its total is lower.
      ids.s5a = await attemptOf(assessmentId, s5, [2, 2, 2, 2, 2]);
      ids.s5b = await attemptOf(assessmentId, s5, [1, 0, 0, 0, 0]);
      await exception(s5.enrollment.id, { type: 'extra_attempt' });
      // A time extension of the student is applied to the attempt that starts next (trigger
      // attempts_apply_extensions), so the replaced attempt below has two exception links.
      await exception(s6.enrollment.id, { type: 'time_extension' });
      // The higher attempt is linked to an extra-attempt exception: it is replaced and not selected.
      ids.s6a = await attemptOf(assessmentId, s6, [2, 2, 2, 0, 0]);
      ids.s6b = await attemptOf(assessmentId, s6, [1, 1, 0, 0, 0]);
      await exception(s6.enrollment.id, { type: 'extra_attempt', attemptId: ids.s6a });
    }, 60_000);

    it('AC-009-US1-03 under an extra-attempt exception of policy latest the later attempt counts although its total is lower', async () => {
      const chosen = await selected(assessmentId);
      expect(chosen).toContain(ids.s5b);
      expect(chosen).not.toContain(ids.s5a);
    });

    it('AC-009-US1-03 an attempt linked to an extra-attempt exception is not selected', async () => {
      const chosen = await selected(assessmentId);
      expect(chosen).toContain(ids.s6b);
      expect(chosen).not.toContain(ids.s6a);
    });

    it('AC-009-US1-02 attemptRows marks the replaced attempt, and an attempt with two exception links is one row', async () => {
      const { rows, total } = await rowsOf(assessmentId);
      expect(Number(total)).toBe(4);
      expect(rows).toHaveLength(4);
      const replaced = Object.fromEntries(rows.map((row) => [row.attempt_id, row.replaced]));
      expect(replaced).toEqual({
        [ids.s5a]: false,
        [ids.s5b]: false,
        [ids.s6a]: true,
        [ids.s6b]: false,
      });
    });
  });

  describe('overview of a class', () => {
    it('AC-009-US1-01 counts attempts by state and results by publication', async () => {
      const room = await classroom();
      const assessment = await room.assessment({ maxAttempts: 2 });
      const [a, b, c, d] = [
        await room.student(),
        await room.student(),
        await room.student(),
        await room.student(),
      ];
      const published = await attemptOf(assessment.id, a, [2, 2, 2, 0, 0]);
      await prisma.results.updateMany({
        where: { attempt_id: published },
        data: { published_by: room.lecturer.id },
      });
      await attemptOf(assessment.id, b, [1, 0, 0, 0, 0]);
      await createSubmittedAttempt(prisma, {
        assessmentId: assessment.id,
        enrollmentId: c.enrollment.id,
      });
      await attemptOf(assessment.id, d, [2, 0, 0, 0, 0], 'cancelled');
      await createSubmittedAttempt(prisma, {
        assessmentId: assessment.id,
        enrollmentId: a.enrollment.id,
        status: 'in_progress',
      });

      const rows = (await overview(prisma, room.klass.id)) as OverviewShape[];
      const row = rows.find((entry) => entry.assessment_id === assessment.id)!;
      expect({
        maxTotal: Number(row.max_total),
        submitted: Number(row.submitted),
        inProgress: Number(row.in_progress),
        cancelled: Number(row.cancelled),
        published: Number(row.published),
        unpublished: Number(row.unpublished),
        notGraded: Number(row.not_graded),
      }).toEqual({
        maxTotal: 10,
        submitted: 3,
        inProgress: 1,
        cancelled: 1,
        published: 1,
        unpublished: 1,
        notGraded: 1,
      });
    });
  });

  describe('what a student sees', () => {
    let room: Classroom;
    let assessmentId: string;
    let p: Awaited<ReturnType<Classroom['student']>>;
    let q: Awaited<ReturnType<Classroom['student']>>;
    const ids: Record<string, string> = {};
    const own = async (studentId: string) =>
      (await ownPublished(prisma, studentId, { page: 1, limit: 20 })) as {
        rows: OwnRowShape[];
        total: unknown;
      };

    beforeAll(async () => {
      room = await classroom();
      assessmentId = (await room.assessment({ maxAttempts: 2 })).id;
      p = await room.student();
      q = await room.student();
      // p: attempt 1 (3 marks) published, then a published correction to 4 that is not
      // published... the correction is a second version without publication; attempt 2 (5) unpublished.
      ids.p1 = await attemptOf(assessmentId, p, [2, 1, 0, 0, 0]);
      await prisma.results.updateMany({
        where: { attempt_id: ids.p1 },
        data: { published_by: room.lecturer.id },
      });
      await createResult(prisma, {
        attemptId: ids.p1,
        marksByPosition: [2, 2, 0, 0, 0],
        createdBy: room.lecturer.id,
        changeReason: 'Corrected',
      });
      ids.p2 = await attemptOf(assessmentId, p, [2, 2, 1, 0, 0]);
      ids.q1 = await attemptOf(assessmentId, q, [2, 2, 2, 2, 0], 'submitted');
      await prisma.results.updateMany({
        where: { attempt_id: ids.q1 },
        data: { published_by: room.lecturer.id },
      });
    }, 60_000);

    it('AC-009-US3-01 AC-009-US3-02 ownPublished lists the own attempts with a published result only, in the published version', async () => {
      const { rows, total } = await own(p.user.id);
      expect(Number(total)).toBe(1);
      expect(rows.map((row) => row.attempt_id)).toEqual([ids.p1]);
      expect(Number(rows[0].version_no)).toBe(1);
      expect(Number(rows[0].total_marks)).toBe(3);
      expect(Number(rows[0].max_total)).toBe(10);
      expect(rows[0].published_at).toBeInstanceOf(Date);
    });

    it('AC-009-US3-04 counts uses published results only: the published lower attempt counts while the higher one is unpublished', async () => {
      const { rows } = await own(p.user.id);
      expect(rows[0].counts).toBe(true);
    });

    it('AC-009-US3-03 ownPublishedOne finds an own published attempt and nothing for an unpublished or a foreign one', async () => {
      const mine = (await ownPublishedOne(prisma, p.user.id, ids.p1)) as OwnRowShape | null;
      expect(mine).not.toBeNull();
      expect(mine!.attempt_id).toBe(ids.p1);
      expect(Number(mine!.version_no)).toBe(1);
      expect(await ownPublishedOne(prisma, p.user.id, ids.p2)).toBeNull();
      expect(await ownPublishedOne(prisma, p.user.id, ids.q1)).toBeNull();
      expect(await ownPublishedOne(prisma, q.user.id, ids.p1)).toBeNull();
    });

    it('AC-009-US3-07 a withdrawn enrollment still lists its published results', async () => {
      await setEnrollmentStatus(prisma, {
        enrollmentId: q.enrollment.id,
        status: 'withdrawn',
        changedBy: room.admin.id,
      });
      const { rows } = await own(q.user.id);
      expect(rows.map((row) => row.attempt_id)).toEqual([ids.q1]);
    });

    it('AC-009-US4-01 AC-009-US4-03 exportRows returns every enrollment and the published selected scores only', async () => {
      const { enrollments, scores } = (await exportRows(prisma, room.klass.id)) as ExportShape;
      expect(enrollments.map((row) => row.enrollment_id).sort()).toEqual(
        [p.enrollment.id, q.enrollment.id].sort(),
      );
      const byEnrollment = Object.fromEntries(
        scores.map((row) => [row.enrollment_id, Number(row.selected_marks)]),
      );
      expect(byEnrollment).toEqual({ [p.enrollment.id]: 3, [q.enrollment.id]: 8 });
      expect(new Set(scores.map((row) => row.assessment_id))).toEqual(new Set([assessmentId]));
    });
  });
});
