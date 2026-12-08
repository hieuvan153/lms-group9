import { randomBytes } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import type { PrismaService } from '../../src/prisma/prisma.service.js';
import { createExamClass, PASSWORD, type ExamClass, type Student } from '../attempts/helpers.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import {
  createEnrollment,
  createResult,
  createSubmittedAttempt,
  createTeachingAssignment,
  createUser,
  finalizeAttemptRow,
  type SubmittedAnswer,
} from '../helpers/factories.js';

export { codeOf, NOT_ALLOWED, PASSWORD } from '../attempts/helpers.js';
export type { Student } from '../attempts/helpers.js';

/** A student code that sorts by `prefix` first and is unique in the database. */
export const studentCode = (prefix: string) => `${prefix}${randomBytes(3).toString('hex')}`;

export interface Lecturer {
  user: { id: string; email: string };
  session: SignedIn;
}

/**
 * Feature 009: an active class of its own with its responsible lecturer (`exam.lecturer`), a
 * supporting lecturer, a lecturer whose supporting assignment has ended, and a lecturer of
 * another class (`other`), all signed in. Students are made on demand with a code that sorts by
 * the given prefix. Every row is made with the factories; no seed row changes.
 */
export async function createResultsClass(
  app: INestApplication,
  prisma: PrismaService,
  admin: SignedIn,
) {
  const exam: ExamClass = await createExamClass(app, prisma, admin);
  const lecturer = async (): Promise<Lecturer> => {
    const user = await createUser(prisma, {
      roles: ['LECTURER'],
      passwordHash: exam.passwordHash,
      grantedBy: admin.user.id,
    });
    return { user, session: await loginAs(app, user.email, PASSWORD) };
  };
  const supporting = await lecturer();
  await createTeachingAssignment(prisma, {
    classId: exam.klass.id,
    lecturerId: supporting.user.id,
    assignedBy: admin.user.id,
  });
  const ended = await lecturer();
  await createTeachingAssignment(prisma, {
    classId: exam.klass.id,
    lecturerId: ended.user.id,
    assignedBy: admin.user.id,
  });
  await prisma.$executeRaw`
    UPDATE teaching_assignments SET valid_to = statement_timestamp()
     WHERE class_id = ${exam.klass.id}::uuid AND lecturer_id = ${ended.user.id}::uuid`;
  const other = await createExamClass(app, prisma, admin);

  /** A new active student of the class; `prefix` decides the order by student code. */
  const student = async (prefix = 'S'): Promise<Student> => {
    const user = await createUser(prisma, {
      roles: ['STUDENT'],
      passwordHash: exam.passwordHash,
      grantedBy: admin.user.id,
      studentCode: studentCode(prefix),
    });
    const enrollment = await createEnrollment(prisma, {
      classId: exam.klass.id,
      studentId: user.id,
      approvedBy: admin.user.id,
    });
    return { user, enrollment, session: await loginAs(app, user.email, PASSWORD) };
  };

  return {
    exam,
    klass: exam.klass,
    responsible: exam.lecturer,
    supporting,
    ended,
    other,
    admin,
    student,
  };
}

export type ResultsClass = Awaited<ReturnType<typeof createResultsClass>>;

/**
 * A submitted attempt of the student with its first result version (marks by item position),
 * or without a result when `marks` is omitted. With `status` `cancelled` the attempt is
 * submitted, graded and then cancelled, the order of a real cancellation.
 */
export async function submittedWithResult(
  prisma: PrismaService,
  options: {
    assessmentId: string;
    enrollmentId: string;
    marks?: number[];
    answers?: SubmittedAnswer[];
    status?: 'submitted' | 'auto_submitted' | 'cancelled';
    publishedBy?: string;
  },
) {
  const attempt = await createSubmittedAttempt(prisma, {
    assessmentId: options.assessmentId,
    enrollmentId: options.enrollmentId,
    answers: options.answers,
    status: options.status === 'cancelled' ? 'submitted' : options.status,
  });
  const result = options.marks
    ? await createResult(prisma, {
        attemptId: attempt.id,
        marksByPosition: options.marks,
        publishedBy: options.publishedBy,
      })
    : null;
  const final =
    options.status === 'cancelled'
      ? await finalizeAttemptRow(prisma, { attemptId: attempt.id, status: 'cancelled' })
      : attempt;
  return { attempt: final, result };
}
