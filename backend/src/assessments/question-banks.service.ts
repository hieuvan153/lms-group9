import { Injectable } from '@nestjs/common';
import { ApiError, notAllowed, notFound, ruleRefused } from '../common/api-error.js';
import type { PageQueryDto } from '../common/pagination.js';
import type { Prisma, question_bank_grants } from '../generated/prisma/client.js';
import { BankPolicy, type BankPermission } from '../policy/bank-policy.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RULE_MESSAGES } from '../prisma/rule-messages.js';
import {
  bankGrantInclude,
  grantCandidateSelect,
  questionBankInclude,
  toBankGrant,
  toGrantCandidate,
  toQuestionBank,
} from './question-views.js';

export interface BankActor {
  id: string;
  roles: readonly string[];
  ip?: string | null;
}

const isAdmin = (user: BankActor) => user.roles.includes('ADMIN');
const isLecturer = (user: BankActor) => user.roles.includes('LECTURER');

/** Who can hold a grant: an active account with an active Lecturer role and a profile. */
const grantableLecturer = {
  status: 'active',
  lecturer_profiles: { isNot: null },
  user_roles_user_roles_user_idTousers: { some: { role_code: 'LECTURER', revoked_at: null } },
} satisfies Prisma.usersWhereInput;

function grantData({ bank_id, lecturer_id, permission }: question_bank_grants) {
  return { bank_id, lecturer_id, permission };
}

function audit(
  tx: Prisma.TransactionClient,
  actor: BankActor,
  action: string,
  grantId: string,
  change: { old_data?: object; new_data?: object },
) {
  return tx.audit_logs.create({
    data: {
      actor_id: actor.id,
      action,
      entity_type: 'question_bank_grant',
      entity_id: grantId,
      ip_address: actor.ip ?? null,
      ...change,
    },
  });
}

/** `QuestionBanksService` of plan.md D1 and D4 (US-3.1). */
@Injectable()
export class QuestionBanksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly policy: BankPolicy,
  ) {}

  async list(
    user: BankActor,
    query: PageQueryDto & { mine?: 'true' | 'false'; courseId?: string },
  ) {
    const { mine, courseId, page, limit } = query;
    const own = mine === 'true';
    if (own ? !isLecturer(user) : !isAdmin(user)) throw notAllowed();
    const where: Prisma.question_banksWhereInput = { course_id: courseId };
    if (own) where.question_bank_grants = { some: { lecturer_id: user.id, revoked_at: null } };
    const [rows, total] = await Promise.all([
      this.prisma.question_banks.findMany({
        where,
        include: {
          ...questionBankInclude,
          question_bank_grants: {
            where: { lecturer_id: user.id, revoked_at: null },
            select: { permission: true },
          },
        },
        orderBy: [{ courses: { code: 'asc' } }, { name: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.question_banks.count({ where }),
    ]);
    const items = rows.map((row) =>
      toQuestionBank(
        row,
        isLecturer(user) ? (row.question_bank_grants[0]?.permission ?? null) : null,
      ),
    );
    return { items, total, page, limit };
  }

  create(input: { courseId: string; name: string; description?: string }, actor: BankActor) {
    return this.prisma.transaction(async (tx) => {
      const [course] = await tx.$queryRaw<{ archived_at: Date | null }[]>`
        SELECT archived_at FROM courses WHERE id = ${input.courseId}::uuid FOR SHARE
      `;
      if (!course) throw new ApiError(400, 'validation_failed', 'Unknown course.');
      if (course.archived_at) throw ruleRefused('course_archived', 'This course is archived.');
      const row = await tx.question_banks.create({
        data: {
          course_id: input.courseId,
          name: input.name,
          description: input.description || null,
          created_by: actor.id,
        },
        include: questionBankInclude,
      });
      return toQuestionBank(row, null);
    });
  }

  /** The Admin sees every bank (404 when unknown); a lecturer only a bank with a grant. */
  async get(bankId: string, user: BankActor) {
    const permission = await this.policy.permissionOf(user, bankId);
    if (!permission && !isAdmin(user)) throw notAllowed();
    const row = await this.prisma.question_banks.findUnique({
      where: { id: bankId },
      include: questionBankInclude,
    });
    if (!row) throw notFound();
    return toQuestionBank(row, permission);
  }

  async listGrants(bankId: string, user: BankActor) {
    await this.authorizeGrants(bankId, user);
    const rows = await this.prisma.question_bank_grants.findMany({
      where: { bank_id: bankId },
      include: bankGrantInclude,
      orderBy: [
        { revoked_at: { sort: 'desc', nulls: 'first' } },
        { granted_at: 'desc' },
        { id: 'asc' },
      ],
    });
    return rows.map(toBankGrant);
  }

  async searchGrantCandidates(bankId: string, search: string, user: BankActor) {
    await this.authorizeGrants(bankId, user);
    const contains = { contains: search, mode: 'insensitive' } as const;
    const rows = await this.prisma.users.findMany({
      where: {
        ...grantableLecturer,
        OR: [
          { full_name: contains },
          { email: contains },
          { lecturer_profiles: { is: { staff_code: contains } } },
        ],
      },
      select: grantCandidateSelect,
      orderBy: [{ full_name: 'asc' }, { email: 'asc' }],
      take: 20,
    });
    return rows.map(toGrantCandidate);
  }

  async grantAccess(
    bankId: string,
    lecturerId: string,
    permission: BankPermission,
    actor: BankActor,
  ) {
    const bank = await this.authorizeGrants(bankId, actor);
    return this.prisma.transaction(async (tx) => {
      const lecturer = await tx.users.findFirst({
        where: { id: lecturerId, ...grantableLecturer },
        select: { id: true },
      });
      if (!lecturer) {
        throw ruleRefused('lecturer_role_required', 'The user must hold the Lecturer role.');
      }
      const enrolled = await tx.enrollments.findFirst({
        where: { student_id: lecturerId, status: 'active', classes: { course_id: bank.course_id } },
        select: { id: true },
      });
      if (enrolled) {
        throw ruleRefused(
          'grant_conflict_of_interest',
          'This lecturer is an active student of the course and cannot get a permission on its question bank.',
        );
      }
      const row = await tx.question_bank_grants.create({
        data: { bank_id: bankId, lecturer_id: lecturerId, permission, granted_by: actor.id },
        include: bankGrantInclude,
      });
      await audit(tx, actor, 'question_bank.grant', row.id, { new_data: grantData(row) });
      return toBankGrant(row);
    });
  }

  async revokeGrant(bankId: string, grantId: string, actor: BankActor) {
    await this.authorizeGrants(bankId, actor);
    return this.prisma.transaction(async (tx) => {
      const grant = await tx.question_bank_grants.findFirst({
        where: { id: grantId, bank_id: bankId },
      });
      if (!grant) throw notFound();
      if (!isAdmin(actor) && grant.lecturer_id === actor.id) {
        throw ruleRefused(
          'own_grant',
          'You cannot revoke your own permission. Ask an administrator to change it.',
        );
      }
      const revoked = await tx.$executeRaw`
        UPDATE question_bank_grants
           SET revoked_at = statement_timestamp(), revoked_by = ${actor.id}::uuid
         WHERE id = ${grantId}::uuid AND revoked_at IS NULL
      `;
      if (revoked === 0) {
        throw ruleRefused(
          'question_bank_grants_revoked_once',
          RULE_MESSAGES.question_bank_grants_revoked_once,
        );
      }
      await audit(tx, actor, 'question_bank.revoke', grantId, { old_data: grantData(grant) });
      const row = await tx.question_bank_grants.findUniqueOrThrow({
        where: { id: grantId },
        include: bankGrantInclude,
      });
      return toBankGrant(row);
    });
  }

  /** The grant endpoints: the Admin (404 for an unknown bank) or manage on the bank (A6). */
  private async authorizeGrants(bankId: string, user: BankActor) {
    if (!isAdmin(user)) await this.policy.require(user, bankId, 'manage');
    const bank = await this.prisma.question_banks.findUnique({
      where: { id: bankId },
      select: { course_id: true },
    });
    if (!bank) throw notFound();
    return bank;
  }
}
