/*
 * Bank permissions (feature 005, plan.md D2)
 * ------------------------------------------
 * The levels are cumulative: use < author < manage. Only a holder of the LECTURER role has a
 * permission; an Admin without it has none (BR12). Nothing is cached, so a revoked grant
 * gives no access from the next request on. An unknown bank answers like a bank without a
 * grant, so that `require` refuses both with the same 403.
 */
import { Injectable } from '@nestjs/common';
import { notAllowed } from '../common/api-error.js';
import type { bank_permission } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { PolicyUser } from './class-policy.service.js';

export type BankPermission = bank_permission;

const LEVEL: Readonly<Record<BankPermission, number>> = { use: 1, author: 2, manage: 3 };

/** The bank permission check of plan.md D2, shared by features 005, 006 and 007. */
@Injectable()
export class BankPolicy {
  constructor(private readonly prisma: PrismaService) {}

  async permissionOf(user: PolicyUser, bankId: string): Promise<BankPermission | null> {
    if (!user.roles.includes('LECTURER')) return null;
    const grant = await this.prisma.question_bank_grants.findFirst({
      where: { bank_id: bankId, lecturer_id: user.id, revoked_at: null },
      select: { permission: true },
    });
    return grant?.permission ?? null;
  }

  /** The caller's permission when it is at least `minimum`; otherwise 403 `not_allowed`. */
  async require(
    user: PolicyUser,
    bankId: string,
    minimum: BankPermission,
  ): Promise<BankPermission> {
    const permission = await this.permissionOf(user, bankId);
    if (!permission || LEVEL[permission] < LEVEL[minimum]) throw notAllowed();
    return permission;
  }

  /** A current grant on any bank of the course (BR17; checked by feature 007 at attempt start). */
  async hasGrantInCourse(userId: string, courseId: string): Promise<boolean> {
    const grant = await this.prisma.question_bank_grants.findFirst({
      where: { lecturer_id: userId, revoked_at: null, question_banks: { course_id: courseId } },
      select: { id: true },
    });
    return grant !== null;
  }
}
