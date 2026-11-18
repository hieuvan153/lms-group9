import { Injectable } from '@nestjs/common';
import { notAllowed } from '../common/api-error.js';
import type { PageQueryDto } from '../common/pagination.js';
import type { enrollment_status, Prisma } from '../generated/prisma/client.js';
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
const listRelations = {
  student_profiles: profile,
  enrollment_status_history: { ...history, take: 1 },
} as const;
type EnrollmentRow = Prisma.enrollmentsGetPayload<{ include: typeof listRelations }>;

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

@Injectable()
export class EnrollmentsService {
  constructor(private readonly prisma: PrismaService) {}

  enroll(
    classId: string,
    studentId: string,
    actor: { id: string },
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

  private async checkRosterAccess(classId: string, actor: ClassActor, access: RosterAccess) {
    if (!(await access.canManageRoster(actor, classId))) throw notAllowed();
  }
}
