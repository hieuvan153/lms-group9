import type { PrismaService } from '../../src/prisma/prisma.service.js';
import {
  createEnrollment,
  createQuestionVersionOf,
  createUser,
  type GradingKey,
  type SubmittedAnswer,
} from '../helpers/factories.js';
import { studentCode, submittedWithResult, type ResultsClass, type Student } from './helpers.js';

type Assessment = Awaited<ReturnType<ResultsClass['exam']['publish']>>;

/** A student of the class without a session: enough for results that are read from the database. */
export async function plainStudent(prisma: PrismaService, cls: ResultsClass) {
  const user = await createUser(prisma, {
    roles: ['STUDENT'],
    grantedBy: cls.admin.user.id,
    studentCode: studentCode('R'),
  });
  const enrollment = await createEnrollment(prisma, {
    classId: cls.klass.id,
    studentId: user.id,
    approvedBy: cls.admin.user.id,
  });
  return { user, enrollment };
}

/**
 * Feature 010: a submitted attempt of a student (a new one without a session by default) with
 * its first result version, published by the responsible lecturer unless `publish` is false.
 * `marks` are by item position; the answers are by item and option position.
 */
export async function gradedAttempt(
  prisma: PrismaService,
  cls: ResultsClass,
  assessment: Assessment,
  options: {
    marks: number[];
    answers?: SubmittedAnswer[];
    publish?: boolean;
    status?: 'submitted' | 'auto_submitted' | 'cancelled';
    student?: Pick<Student, 'user' | 'enrollment'>;
  },
) {
  const student = options.student ?? (await plainStudent(prisma, cls));
  const { attempt } = await submittedWithResult(prisma, {
    assessmentId: assessment.id,
    enrollmentId: student.enrollment.id,
    marks: options.marks,
    answers: options.answers,
    status: options.status,
    publishedBy: options.publish === false ? undefined : cls.responsible.user.id,
  });
  return { student, attemptId: attempt.id };
}

/**
 * A further approved version of the question of the item at `position` (1-based), written by
 * the responsible lecturer and approved by the supporting one; the earlier version stays
 * approved.
 */
export function furtherVersion(
  prisma: PrismaService,
  cls: ResultsClass,
  assessment: Assessment,
  position: number,
  key: GradingKey,
  extra: { type?: Parameters<typeof createQuestionVersionOf>[1]['type']; options?: number } = {},
) {
  return createQuestionVersionOf(prisma, {
    questionId: assessment.assessment_items[position - 1].question_id,
    authorId: cls.responsible.user.id,
    approvedBy: cls.supporting.user.id,
    key,
    ...extra,
  });
}

/** The marks by item position of the result version `versionNo` of an attempt. */
export async function marksOf(prisma: PrismaService, attemptId: string, versionNo: number) {
  const rows = await prisma.result_item_marks.findMany({
    where: { results: { attempt_id: attemptId, version_no: versionNo } },
    orderBy: { assessment_items: { position: 'asc' } },
  });
  return rows.map((row) => row.awarded_mark.toNumber());
}

/** All result versions of an attempt, oldest first, with their item marks by position. */
export const versionsOf = (prisma: PrismaService, attemptId: string) =>
  prisma.results.findMany({
    where: { attempt_id: attemptId },
    orderBy: { version_no: 'asc' },
    include: { result_item_marks: { orderBy: { assessment_items: { position: 'asc' } } } },
  });

/** The body of a regrading. */
export const regradeBody = (
  assessmentItemId: string,
  toQuestionVersionId: string,
  reason = 'The answer key was wrong.',
) => ({
  assessmentItemId,
  toQuestionVersionId,
  reason,
});
