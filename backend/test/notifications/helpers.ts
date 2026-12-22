import type { INestApplication } from '@nestjs/common';
import { hashPassword } from '../../src/auth/password.js';
import type { PrismaService } from '../../src/prisma/prisma.service.js';
import { loginAs, seedPassword } from '../helpers/auth.js';
import { createUser } from '../helpers/factories.js';

/** Give suites their own members so class assignments and enrollments never change the seed. */
export async function notificationTestLogin(
  app: INestApplication,
  prisma: PrismaService,
  grantedBy: string,
) {
  const password = seedPassword();
  const passwordHash = await hashPassword(password);
  return async (role: 'LECTURER' | 'STUDENT') => {
    const user = await createUser(prisma, { roles: [role], passwordHash, grantedBy });
    return loginAs(app, user.email, password);
  };
}
