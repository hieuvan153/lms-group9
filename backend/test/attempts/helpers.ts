import type { INestApplication } from '@nestjs/common';
import { hashPassword } from '../../src/auth/password.js';
import type { enrollments, users } from '../../src/generated/prisma/client.js';
import type { PrismaService } from '../../src/prisma/prisma.service.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import {
  createClass,
  createEnrollment,
  createPublishedAssessment,
  createUser,
} from '../helpers/factories.js';

export const PASSWORD = 'factory-password-1';
export const codeOf = ({ body }: { body: { error: { code: string } } }) => body.error.code;
export const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
export const NOT_ALLOWED = {
  success: false,
  data: null,
  error: { code: 'not_allowed', message: 'Not allowed' },
};

export interface Student {
  user: users;
  enrollment: enrollments;
  session: SignedIn;
}

type PublishOptions = Omit<Parameters<typeof createPublishedAssessment>[1], 'classId'>;

/**
 * An active class of its own with a signed-in responsible lecturer, and enrolled, signed-in
 * students on demand. Every row is made with the factories; no seed row changes.
 */
export async function createExamClass(
  app: INestApplication,
  prisma: PrismaService,
  admin: SignedIn,
) {
  const passwordHash = await hashPassword(PASSWORD);
  const lecturer = await createUser(prisma, {
    roles: ['LECTURER'],
    passwordHash,
    grantedBy: admin.user.id,
  });
  const klass = await createClass(prisma, {
    status: 'active',
    createdBy: admin.user.id,
    responsibleLecturerId: lecturer.id,
  });
  const student = async (classId = klass.id): Promise<Student> => {
    const user = await createUser(prisma, {
      roles: ['STUDENT'],
      passwordHash,
      grantedBy: admin.user.id,
    });
    const enrollment = await createEnrollment(prisma, {
      classId,
      studentId: user.id,
      approvedBy: admin.user.id,
    });
    return { user, enrollment, session: await loginAs(app, user.email, PASSWORD) };
  };
  return {
    klass,
    passwordHash,
    lecturer: { user: lecturer, session: await loginAs(app, lecturer.email, PASSWORD) },
    student,
    publish: (options: PublishOptions = {}) =>
      createPublishedAssessment(prisma, { classId: klass.id, ...options }),
  };
}

export type ExamClass = Awaited<ReturnType<typeof createExamClass>>;
