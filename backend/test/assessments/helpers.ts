import type { INestApplication } from '@nestjs/common';
import { hashPassword } from '../../src/auth/password.js';
import type { bank_permission } from '../../src/generated/prisma/client.js';
import type { PrismaService } from '../../src/prisma/prisma.service.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import {
  createBankGrant,
  createCourse,
  createDepartment,
  createQuestionBank,
  createUser,
} from '../helpers/factories.js';

export const PASSWORD = 'factory-password-1';
export const codeOf = ({ body }: { body: { error: { code: string } } }) => body.error.code;

export interface Person {
  user: { id: string; email: string };
  session: SignedIn;
}

/**
 * A course of its own with one bank, a signed-in lecturer per permission level, a lecturer
 * without a grant and a student. Every row is made with the factories; no seed row changes.
 */
export async function createBankScenario(
  app: INestApplication,
  prisma: PrismaService,
  admin: SignedIn,
) {
  const passwordHash = await hashPassword(PASSWORD);
  const department = await createDepartment(prisma);
  const course = await createCourse(prisma, department.id);
  const bank = await createQuestionBank(prisma, { courseId: course.id, createdBy: admin.user.id });
  const signIn = async (user: { id: string; email: string }): Promise<Person> => ({
    user,
    session: await loginAs(app, user.email, PASSWORD),
  });
  const lecturer = async (permission?: bank_permission, bankId = bank.id) => {
    const user = await createUser(prisma, {
      roles: ['LECTURER'],
      passwordHash,
      departmentId: department.id,
      grantedBy: admin.user.id,
    });
    if (permission) {
      await createBankGrant(prisma, {
        bankId,
        lecturerId: user.id,
        permission,
        grantedBy: admin.user.id,
      });
    }
    return signIn(user);
  };
  const manage = await lecturer('manage');
  const author = await lecturer('author');
  const use = await lecturer('use');
  const outsider = await lecturer();
  const student = await signIn(
    await createUser(prisma, { roles: ['STUDENT'], passwordHash, grantedBy: admin.user.id }),
  );
  return { department, course, bank, manage, author, use, outsider, student, lecturer, signIn };
}
