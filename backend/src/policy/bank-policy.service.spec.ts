import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import type { bank_permission } from '../generated/prisma/client.js';
import {
  createBankGrant,
  createClass,
  createCourse,
  createQuestionBank,
  createUser,
} from '../../test/helpers/factories.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { BankPolicy } from './bank-policy.service.js';
import type { PolicyUser } from './class-policy.service.js';

describe('BankPolicy', () => {
  const prisma = new PrismaService(new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }));
  const policy = new BankPolicy(prisma);
  let adminId: string;
  let courseId: string;
  let bankId: string;

  beforeAll(async () => {
    await prisma.$connect();
    adminId = (await createUser(prisma, { roles: ['ADMIN'] })).id;
    courseId = (await createCourse(prisma)).id;
    bankId = (await createQuestionBank(prisma, { courseId, createdBy: adminId })).id;
  });
  afterAll(() => prisma.$disconnect());

  async function lecturerWith(permission?: bank_permission, onBank = bankId) {
    const user = await createUser(prisma, { roles: ['LECTURER'], grantedBy: adminId });
    const grant = permission
      ? await createBankGrant(prisma, {
          bankId: onBank,
          lecturerId: user.id,
          permission,
          grantedBy: adminId,
        })
      : undefined;
    return { user: { id: user.id, roles: ['LECTURER'] } as PolicyUser, grant };
  }

  it('AC-005-US1-03 permissionOf gives the permission of the current grant', async () => {
    for (const permission of ['use', 'author', 'manage'] as const) {
      const { user } = await lecturerWith(permission);
      await expect(policy.permissionOf(user, bankId)).resolves.toBe(permission);
    }
  });

  it('AC-005-US1-04 permissionOf is null without a grant, on an unknown bank and without the Lecturer role', async () => {
    const { user } = await lecturerWith();
    await expect(policy.permissionOf(user, bankId)).resolves.toBeNull();
    const granted = await lecturerWith('manage');
    await expect(policy.permissionOf(granted.user, randomUUID())).resolves.toBeNull();
    const withoutRole = { id: granted.user.id, roles: ['ADMIN'] };
    await expect(policy.permissionOf(withoutRole, bankId)).resolves.toBeNull();
  });

  it('AC-005-US1-05 permissionOf is null once the grant is revoked', async () => {
    const { user, grant } = await lecturerWith('author');
    await prisma.$executeRaw`
      UPDATE question_bank_grants SET revoked_at = now(), revoked_by = ${adminId}::uuid
       WHERE id = ${grant!.id}::uuid`;
    await expect(policy.permissionOf(user, bankId)).resolves.toBeNull();
  });

  it('AC-005-US2-08 AC-005-US3-03 require passes at and above the minimum and refuses below it', async () => {
    const order = ['use', 'author', 'manage'] as const;
    for (const held of order) {
      const { user } = await lecturerWith(held);
      for (const minimum of order) {
        const check = policy.require(user, bankId, minimum);
        if (order.indexOf(held) >= order.indexOf(minimum)) await expect(check).resolves.toBe(held);
        else await expect(check).rejects.toMatchObject({ code: 'not_allowed', status: 403 });
      }
    }
    const { user } = await lecturerWith();
    await expect(policy.require(user, bankId, 'use')).rejects.toMatchObject({
      code: 'not_allowed',
    });
    await expect(policy.require(user, randomUUID(), 'use')).rejects.toMatchObject({
      code: 'not_allowed',
    });
  });

  it('hasGrantInCourse is true only with a current grant on a bank of that course', async () => {
    const { user, grant } = await lecturerWith('use');
    await expect(policy.hasGrantInCourse(user.id, courseId)).resolves.toBe(true);
    const otherCourse = (await createClass(prisma, { createdBy: adminId })).course_id;
    await expect(policy.hasGrantInCourse(user.id, otherCourse)).resolves.toBe(false);
    await prisma.$executeRaw`
      UPDATE question_bank_grants SET revoked_at = now(), revoked_by = ${adminId}::uuid
       WHERE id = ${grant!.id}::uuid`;
    await expect(policy.hasGrantInCourse(user.id, courseId)).resolves.toBe(false);
  });
});
