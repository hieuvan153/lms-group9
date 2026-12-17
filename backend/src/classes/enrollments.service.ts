import { Injectable } from '@nestjs/common';
import { ApiError, notAllowed, notFound, ruleRefused } from '../common/api-error.js';
import type { PageQueryDto } from '../common/pagination.js';
import type { enrollment_status, Prisma } from '../generated/prisma/client.js';
import { DbClock } from '../prisma/db-clock.js';
import { ruleIdOf } from '../prisma/db-error.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ClassAccess, ClassActor } from './classes.service.js';
import type { EnrollResult } from './roster-row.js';

export type RosterAccess = Pick<ClassAccess, 'canManageRoster'>;

const profile = {
  select: { student_code: true, users: { select: { id: true, email: true, full_name: true } } },
} as const;
const history = {
  orderBy: [{ changed_at: 'desc' }, { id: 'desc' }],
  include: { users: { select: { id: true, full_name: true } } },
} satisfies Prisma.enrollment_status_historyFindManyArgs;
const detailRelations = { student_profiles: profile, enrollment_status_history: history } as const;
const listRelations = {
  student_profiles: profile,
  enrollment_status_history: { ...history, take: 1 },
} as const;
type EnrollmentRow = Prisma.enrollmentsGetPayload<{ include: typeof detailRelations }>;

function toEnrollment(row: EnrollmentRow) {
  const student = row.student_profiles;
  return {
    id: row.id,
    classId: row.class_id,
    student: {
      id: student.users.id,
      studentCode: student.student_code,
      fullName: student.users.full_name,
      email: student.users.email,
    },
    status: row.status,
    statusSince: row.enrollment_status_history[0].changed_at,
    enrolledAt: row.enrolled_at,
    endedAt: row.ended_at,
  };
}

function toDetail(row: EnrollmentRow) {
  return {
    ...toEnrollment(row),
    history: row.enrollment_status_history.map((event) => ({
      status: event.status,
      changedBy: { id: event.users.id, fullName: event.users.full_name },
      changedAt: event.changed_at,
      reason: event.reason,
    })),
  };
}

@Injectable()
export class EnrollmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: DbClock,
  ) {}

  enroll(
    classId: string,
    studentId: string,
    actor: { id: string; ip?: string | null },
    tx?: Prisma.TransactionClient,
  ): Promise<EnrollResult> {
    const write = async (db: Prisma.TransactionClient): Promise<EnrollResult> => {
      const where = { class_id: classId, student_id: studentId };
      const existing = await db.enrollments.findUnique({ where: { class_id_student_id: where } });
      if (existing?.status === 'active') return { outcome: 'skipped', reason: 'already_enrolled' };
      if (existing) {
        return { outcome: 'skipped', reason: 'enrollment_not_active', status: existing.status };
      }
      const row = await db.enrollments.create({
        data: {
          ...where,
          approved_by: actor.id,
          enrollment_status_history: {
            create: { status: 'active', changed_by: actor.id, reason: 'Roster import' },
          },
        },
      });
      await db.audit_logs.create({
        data: {
          action: 'enrollment.create',
          ip_address: actor.ip ?? null,
          entity_type: 'enrollment',
          entity_id: row.id,
          actor_id: actor.id,
          new_data: { ...where, status: 'active' },
          reason: 'Roster import',
        },
      });
      return { outcome: 'enrolled', enrollmentId: row.id };
    };
    if (tx) return write(tx);
    return this.prisma.transaction(write).catch((error: unknown): EnrollResult => {
      const rule = ruleIdOf(error);
      if (rule === 'membership_exclusive') return { outcome: 'rejected', reason: 'teaches_class' };
      if (rule === 'uq_enrollments_class_student') {
        return { outcome: 'skipped', reason: 'already_enrolled' };
      }
      throw error;
    });
  }

  findActive(classId: string, userId: string) {
    return this.prisma.enrollments.findFirst({
      where: { class_id: classId, student_id: userId, status: 'active' },
    });
  }

  async listForClass(
    classId: string,
    { page, limit, search, status }: PageQueryDto & { search?: string; status?: enrollment_status },
    actor: ClassActor,
    access: RosterAccess,
  ) {
    await this.checkRosterAccess(classId, actor, access);
    const where: Prisma.enrollmentsWhereInput = { class_id: classId, status };
    if (search) {
      where.OR = [
        { student_profiles: { student_code: { contains: search, mode: 'insensitive' } } },
        { student_profiles: { users: { full_name: { contains: search, mode: 'insensitive' } } } },
        { student_profiles: { users: { email: { contains: search, mode: 'insensitive' } } } },
      ];
    }
    const [rows, total] = await Promise.all([
      this.prisma.enrollments.findMany({
        where,
        orderBy: { student_profiles: { student_code: 'asc' } },
        include: listRelations,
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.enrollments.count({ where }),
    ]);
    return { items: rows.map(toEnrollment), total, page, limit };
  }

  async get(enrollmentId: string, actor: ClassActor, access: RosterAccess) {
    const row = await this.prisma.enrollments.findUnique({
      where: { id: enrollmentId },
      include: detailRelations,
    });
    if (!row) throw actor.roles.includes('ADMIN') ? notFound() : notAllowed();
    await this.checkRosterAccess(row.class_id, actor, access);
    return toDetail(row);
  }

  changeStatus(
    enrollmentId: string,
    status: enrollment_status,
    reason: string,
    actor: ClassActor,
    access: RosterAccess,
  ) {
    return this.prisma.transaction(async (tx) => {
      const [before] = await tx.$queryRaw<{ class_id: string; status: enrollment_status }[]>`
        SELECT class_id, status FROM enrollments WHERE id = ${enrollmentId}::uuid FOR NO KEY UPDATE
      `;
      if (!before) throw actor.roles.includes('ADMIN') ? notFound() : notAllowed();
      await this.checkRosterAccess(before.class_id, actor, access);
      const trimmedReason = reason.trim();
      if (trimmedReason.length === 0 || trimmedReason.length > 500) {
        throw new ApiError(
          400,
          'validation_failed',
          'The reason must contain 1 to 500 characters.',
        );
      }
      if (before.status === status) {
        throw ruleRefused('enrollment_status_unchanged', 'The enrollment already has this status.');
      }
      const endedAt =
        status === 'withdrawn' || status === 'completed' ? await this.clock.now() : null;
      const row = await tx.enrollments.update({
        where: { id: enrollmentId },
        data: {
          status,
          ended_at: endedAt,
          enrollment_status_history: {
            create: { status, changed_by: actor.id, reason: trimmedReason },
          },
        },
        include: detailRelations,
      });
      await tx.audit_logs.create({
        data: {
          action: 'enrollment.status_change',
          ip_address: actor.ip ?? null,
          entity_type: 'enrollment',
          entity_id: enrollmentId,
          actor_id: actor.id,
          old_data: { status: before.status },
          new_data: { status },
          reason: trimmedReason,
        },
      });
      return toDetail(row);
    });
  }

  private async checkRosterAccess(classId: string, actor: ClassActor, access: RosterAccess) {
    if (!(await access.canManageRoster(actor, classId))) throw notAllowed();
  }
}
