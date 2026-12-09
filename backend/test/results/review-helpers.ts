import type { PrismaService } from '../../src/prisma/prisma.service.js';
import { createResult } from '../helpers/factories.js';
import { submittedWithResult, type ResultsClass, type Student } from './helpers.js';

export const DAY_MS = 24 * 60 * 60 * 1000;
export const REVIEW_PERIOD_MS = 7 * DAY_MS;

type Assessment = Awaited<ReturnType<ResultsClass['exam']['publish']>>;

/**
 * Feature 010: a student's submitted attempt with its first result version published by the
 * responsible lecturer. By default a new assessment of three items (2 marks each) and a new
 * student; `marks` is the first version by item position.
 */
export async function publishedAttemptOf(
  prisma: PrismaService,
  cls: ResultsClass,
  options: {
    student?: Student;
    assessment?: Assessment;
    marks?: number[];
    publish?: boolean;
    status?: 'submitted' | 'auto_submitted' | 'cancelled';
  } = {},
) {
  const student = options.student ?? (await cls.student());
  const assessment = options.assessment ?? (await cls.exam.publish());
  const { attempt } = await submittedWithResult(prisma, {
    assessmentId: assessment.id,
    enrollmentId: student.enrollment.id,
    marks: options.marks ?? [2, 0, 0],
    publishedBy: options.publish === false ? undefined : cls.responsible.user.id,
    status: options.status,
  });
  return {
    student,
    assessment,
    attemptId: attempt.id,
    itemIds: assessment.assessment_items.map((item) => item.id),
  };
}

/** A later result version of the attempt, published at once (a correction of the lecturer). */
export function publishedCorrection(
  prisma: PrismaService,
  cls: ResultsClass,
  attemptId: string,
  marksByPosition: number[],
) {
  return createResult(prisma, {
    attemptId,
    marksByPosition,
    createdBy: cls.responsible.user.id,
    changeReason: 'Corrected by the lecturer',
    publishedBy: cls.responsible.user.id,
  });
}

/** The first publication time of the attempt: the start of the review period. */
export async function firstPublishedAt(prisma: PrismaService, attemptId: string): Promise<Date> {
  const { _min } = await prisma.results.aggregate({
    where: { attempt_id: attemptId, published_at: { not: null } },
    _min: { published_at: true },
  });
  if (!_min.published_at) throw new Error('The attempt has no published result.');
  return _min.published_at;
}

/** `reviewDeadline` as the contract computes it. */
export const deadlineOf = (publishedAt: Date) => new Date(publishedAt.getTime() + REVIEW_PERIOD_MS);
