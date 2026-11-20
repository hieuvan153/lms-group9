import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { notFound } from '../common/api-error.js';
import type { Page } from '../common/pagination.js';
import type { Prisma, user_status } from '../generated/prisma/client.js';
import { DbClock } from '../prisma/db-clock.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  type Account,
  accountSelect,
  type Actor,
  activeRoles,
  auditUser,
  cannotChangeOwnAccess,
  invalidInput,
  lastActiveAdmin,
  localPasswordNotAllowed,
  normalizeEmail,
  type RoleHistoryEntry,
  roleHistorySelect,
  toAccount,
  toRoleHistory,
  toRoles,
} from './account.js';
import type { RoleType } from './current-user.js';
import { hashPassword } from './password.js';
import { findOrCreateStudentIn, type StudentRef } from './student-accounts.js';

type Db = Prisma.TransactionClient;

/** What the guard and the sign-in need about an account; never leaves the server. */
export interface UserRecord {
  id: string;
  email: string;
  fullName: string;
  status: user_status;
  passwordHash: string | null;
  mustChangePassword: boolean;
  studentCode: string | null;
}

export interface SessionUserRecord extends UserRecord {
  roles: RoleType[];
}

export interface CreateAccountInput {
  email: string;
  fullName: string;
  roles: RoleType[];
  studentCode?: string;
  staffCode?: string;
  departmentId?: string;
  temporaryPassword?: string;
}

export interface GrantRoleInput {
  role: RoleType;
  studentCode?: string;
  staffCode?: string;
  departmentId?: string;
}

export interface AccountFilter {
  search?: string;
  role?: RoleType;
  status?: 'active' | 'suspended';
  page: number;
  limit: number;
}

const holdsAdmin = {
  user_roles_user_roles_user_idTousers: { some: { role_code: 'ADMIN', revoked_at: null } },
} satisfies Prisma.usersWhereInput;

const recordSelect = {
  id: true,
  email: true,
  full_name: true,
  status: true,
  password_hash: true,
  must_change_password: true,
  student_profiles: { select: { student_code: true } },
} satisfies Prisma.usersSelect;

function toRecord(row: Prisma.usersGetPayload<{ select: typeof recordSelect }>): UserRecord {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    status: row.status,
    passwordHash: row.password_hash,
    mustChangePassword: row.must_change_password,
    studentCode: row.student_profiles?.student_code ?? null,
  };
}

/**
 * The single writer of `users`, `user_roles`, `student_profiles` and `lecturer_profiles`
 * (plan.md D1 and D6). Uniqueness is left to the database constraints.
 */
@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly clock: DbClock,
  ) {}

  private get allowTestAccounts(): boolean {
    return this.config.get<boolean>('ALLOW_TEST_ACCOUNTS') === true;
  }

  async findByEmail(email: string): Promise<UserRecord | null> {
    const row = await this.prisma.users.findUnique({
      where: { email: normalizeEmail(email) },
      select: recordSelect,
    });
    return row ? toRecord(row) : null;
  }

  async findByStudentCode(studentCode: string): Promise<UserRecord | null> {
    const profile = await this.prisma.student_profiles.findUnique({
      where: { student_code: studentCode.trim() },
      select: { users: { select: recordSelect } },
    });
    return profile ? toRecord(profile.users) : null;
  }

  async getActiveRoles(userId: string): Promise<RoleType[]> {
    return toRoles(
      await this.prisma.user_roles.findMany({
        ...activeRoles,
        where: { user_id: userId, revoked_at: null },
      }),
    );
  }

  /** The account and its active roles, read on every request by `SessionGuard`. */
  async loadSessionUser(userId: string): Promise<SessionUserRecord | null> {
    const row = await this.prisma.users.findUnique({
      where: { id: userId },
      select: { ...recordSelect, user_roles_user_roles_user_idTousers: activeRoles },
    });
    return row
      ? { ...toRecord(row), roles: toRoles(row.user_roles_user_roles_user_idTousers) }
      : null;
  }

  /** Stores a password the user chose and clears the temporary-password mark. */
  async setOwnPassword(userId: string, passwordHash: string, keepSessionId = ''): Promise<void> {
    const now = await this.clock.now();
    await this.prisma.transaction(async (tx) => {
      await tx.users.update({
        where: { id: userId },
        data: { password_hash: passwordHash, must_change_password: false, updated_at: now },
      });
      // The user's other sessions end; the one that changed the password stays.
      await tx.$executeRaw`
        DELETE FROM "session" WHERE sess->>'userId' = ${userId} AND sid <> ${keepSessionId}`;
    });
  }

  /** Used by the roster import of feature 003, inside its own row transaction. */
  findOrCreateStudent(
    studentCode: string,
    fullName: string,
    email: string,
    actor: Actor,
    tx?: Db,
  ): Promise<{ user: StudentRef; created: boolean }> {
    const run = (db: Db) => findOrCreateStudentIn(db, studentCode, fullName, email, actor);
    return tx ? run(tx) : this.prisma.transaction(run);
  }

  async createAccount(input: CreateAccountInput, actor: Actor): Promise<Account> {
    const roles = [...new Set(input.roles)];
    if (roles.length === 0) throw invalidInput('Choose at least one role.');
    const studentCode = roles.includes('STUDENT') ? input.studentCode?.trim() : undefined;
    const staffCode = roles.includes('LECTURER') ? input.staffCode?.trim() : undefined;
    const departmentId = roles.includes('LECTURER') ? input.departmentId : undefined;
    if (roles.includes('STUDENT') && !studentCode) {
      throw invalidInput('A student code is required for the Student role.');
    }
    if (roles.includes('LECTURER')) await this.requireLecturerProfileInput(staffCode, departmentId);
    if (roles.includes('ADMIN') && !input.temporaryPassword) {
      throw invalidInput('A temporary password is required for the Admin role.');
    }
    if (input.temporaryPassword && !roles.includes('ADMIN') && !this.allowTestAccounts) {
      throw localPasswordNotAllowed();
    }
    const passwordHash = input.temporaryPassword
      ? await hashPassword(input.temporaryPassword)
      : undefined;
    const email = normalizeEmail(input.email);
    const fullName = input.fullName.trim();

    return this.prisma.transaction(async (tx) => {
      const row = await tx.users.create({
        data: {
          email,
          full_name: fullName,
          password_hash: passwordHash,
          must_change_password: passwordHash !== undefined,
          user_roles_user_roles_user_idTousers: {
            create: roles.map((role_code) => ({ role_code, granted_by: actor.id })),
          },
          student_profiles: studentCode ? { create: { student_code: studentCode } } : undefined,
          lecturer_profiles:
            staffCode && departmentId
              ? { create: { staff_code: staffCode, department_id: departmentId } }
              : undefined,
        },
        select: accountSelect,
      });
      await auditUser(tx, actor, 'account.create', row.id, {
        new_data: {
          email,
          full_name: fullName,
          roles,
          sign_in: passwordHash ? 'local' : 'microsoft',
        },
      });
      return toAccount(row);
    });
  }

  async listAccounts(filter: AccountFilter): Promise<Page<Account>> {
    const search = filter.search?.trim();
    const contains = (value: string) => ({ contains: value, mode: 'insensitive' as const });
    const where: Prisma.usersWhereInput = {
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.role
        ? {
            user_roles_user_roles_user_idTousers: {
              some: { role_code: filter.role, revoked_at: null },
            },
          }
        : {}),
      ...(search
        ? {
            OR: [
              { full_name: contains(search) },
              { email: contains(search) },
              { student_profiles: { is: { student_code: contains(search) } } },
              { lecturer_profiles: { is: { staff_code: contains(search) } } },
            ],
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.users.findMany({
        where,
        select: accountSelect,
        orderBy: [{ full_name: 'asc' }, { id: 'asc' }],
        skip: (filter.page - 1) * filter.limit,
        take: filter.limit,
      }),
      this.prisma.users.count({ where }),
    ]);
    return { items: rows.map(toAccount), total, page: filter.page, limit: filter.limit };
  }

  async getAccount(userId: string): Promise<Account & { roleHistory: RoleHistoryEntry[] }> {
    const row = await this.prisma.users.findUnique({
      where: { id: userId },
      select: accountSelect,
    });
    if (!row) throw notFound();
    const history = await this.prisma.user_roles.findMany({
      where: { user_id: userId },
      select: roleHistorySelect,
      orderBy: [{ granted_at: 'desc' }, { id: 'desc' }],
    });
    return { ...toAccount(row), roleHistory: history.map(toRoleHistory) };
  }

  async setStatus(userId: string, status: 'active' | 'suspended', actor: Actor): Promise<Account> {
    if (status === 'suspended' && userId === actor.id) throw cannotChangeOwnAccess();
    const from: user_status = status === 'suspended' ? 'active' : 'suspended';
    const now = await this.clock.now();
    return this.prisma.transaction(async (tx) => {
      if (status === 'suspended') await this.keepAnActiveAdmin(tx, userId);
      const { count } = await tx.users.updateMany({
        where: { id: userId, status: from },
        data: { status, updated_at: now },
      });
      if (count > 0) {
        if (status === 'suspended') {
          await tx.$executeRaw`DELETE FROM "session" WHERE sess->>'userId' = ${userId}`;
        }
        await auditUser(
          tx,
          actor,
          status === 'suspended' ? 'account.suspend' : 'account.reactivate',
          userId,
          {
            old_data: { status: from },
            new_data: { status },
          },
        );
      }
      const row = await tx.users.findUnique({ where: { id: userId }, select: accountSelect });
      if (!row) throw notFound();
      return toAccount(row);
    });
  }

  async resetPassword(userId: string, temporaryPassword: string, actor: Actor): Promise<void> {
    const user = await this.prisma.users.findUnique({
      where: { id: userId },
      select: { id: true, user_roles_user_roles_user_idTousers: activeRoles },
    });
    if (!user) throw notFound();
    if (
      !toRoles(user.user_roles_user_roles_user_idTousers).includes('ADMIN') &&
      !this.allowTestAccounts
    ) {
      throw localPasswordNotAllowed();
    }
    const passwordHash = await hashPassword(temporaryPassword);
    const now = await this.clock.now();
    await this.prisma.transaction(async (tx) => {
      await tx.users.update({
        where: { id: userId },
        data: { password_hash: passwordHash, must_change_password: true, updated_at: now },
      });
      // A reset is often the answer to a compromised account: end its open sessions.
      await tx.$executeRaw`DELETE FROM "session" WHERE sess->>'userId' = ${userId}`;
      await auditUser(tx, actor, 'account.reset_password', userId, {
        new_data: { must_change_password: true },
      });
    });
  }

  async grantRole(userId: string, input: GrantRoleInput, actor: Actor): Promise<Account> {
    return this.prisma.transaction(async (tx) => {
      const user = await tx.users.findUnique({
        where: { id: userId },
        select: { id: true, student_profiles: true, lecturer_profiles: true },
      });
      if (!user) throw notFound();
      if (input.role === 'STUDENT' && !user.student_profiles) {
        const studentCode = input.studentCode?.trim();
        if (!studentCode) throw invalidInput('A student code is required for the Student role.');
        await tx.student_profiles.create({ data: { user_id: userId, student_code: studentCode } });
      }
      if (input.role === 'LECTURER' && !user.lecturer_profiles) {
        const staffCode = input.staffCode?.trim();
        const profile = await this.requireLecturerProfileInput(staffCode, input.departmentId, tx);
        await tx.lecturer_profiles.create({
          data: {
            user_id: userId,
            staff_code: profile.staffCode,
            department_id: profile.departmentId,
          },
        });
      }
      await tx.user_roles.create({
        data: { user_id: userId, role_code: input.role, granted_by: actor.id },
      });
      await auditUser(tx, actor, 'role.grant', userId, { new_data: { role_code: input.role } });
      return toAccount(
        await tx.users.findUniqueOrThrow({ where: { id: userId }, select: accountSelect }),
      );
    });
  }

  async revokeRole(userId: string, role: RoleType, actor: Actor): Promise<void> {
    if (role === 'ADMIN' && userId === actor.id) throw cannotChangeOwnAccess();
    await this.prisma.transaction(async (tx) => {
      const held = await tx.user_roles.findFirst({
        where: { user_id: userId, role_code: role, revoked_at: null },
        select: { id: true },
      });
      if (!held) throw notFound();
      if (role === 'ADMIN') await this.keepAnActiveAdmin(tx, userId);
      // No "revoked_at IS NULL" filter: a second simultaneous revocation must reach the
      // database rule user_roles_revoked_once (409) instead of silently doing nothing.
      await tx.$executeRaw`
        UPDATE user_roles SET revoked_at = now(), revoked_by = ${actor.id}::uuid
        WHERE id = ${held.id}::uuid
      `;
      await auditUser(tx, actor, 'role.revoke', userId, { old_data: { role_code: role } });
    });
  }

  /**
   * Refuses to suspend or demote the last active Admin (decided 19 Nov 2026: two Admins must
   * not be able to lock each other out). Changes that can remove an Admin take one lock, so two
   * of them at the same time run one after the other and the second sees the first.
   */
  private async keepAnActiveAdmin(tx: Db, userId: string): Promise<void> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('lms:active-admins'))`;
    const isActiveAdmin = await tx.users.count({
      where: { id: userId, status: 'active', ...holdsAdmin },
    });
    if (isActiveAdmin === 0) return;
    if ((await this.countOtherActiveAdmins(tx, userId)) === 0) throw lastActiveAdmin();
  }

  /** Active accounts other than `userId` that hold the Admin role. */
  protected countOtherActiveAdmins(tx: Db, userId: string): Promise<number> {
    return tx.users.count({ where: { id: { not: userId }, status: 'active', ...holdsAdmin } });
  }

  private async requireLecturerProfileInput(
    staffCode: string | undefined,
    departmentId: string | undefined,
    db: Db = this.prisma,
  ): Promise<{ staffCode: string; departmentId: string }> {
    if (!staffCode || !departmentId) {
      throw invalidInput('A staff code and a department are required for the Lecturer role.');
    }
    const department = await db.departments.findUnique({
      where: { id: departmentId },
      select: { id: true },
    });
    if (!department) throw invalidInput('The department does not exist.');
    return { staffCode, departmentId };
  }
}
