import { Injectable } from '@nestjs/common';
import { ApiError, notAllowed, notFound, ruleRefused } from '../common/api-error.js';
import type { PageQueryDto } from '../common/pagination.js';
import type { class_status, Prisma, teaching_role } from '../generated/prisma/client.js';
import { DbClock } from '../prisma/db-clock.js';
import { PrismaService } from '../prisma/prisma.service.js';

const classRelations = {
  courses: { select: { id: true, code: true, title: true } },
  academic_terms: { select: { id: true, code: true, name: true } },
} as const;
const classOrder = [{ academic_terms: { start_date: 'desc' } }, { class_code: 'asc' }] as const;
type ClassRow = Prisma.classesGetPayload<{ include: typeof classRelations }>;
export type ClassRole = teaching_role | 'student';
export interface ClassActor {
  id: string;
  roles: readonly string[];
}

export interface ClassAccess {
  classRoleOf(user: ClassActor, classId: string): Promise<ClassRole | null>;
  canManageRoster(user: ClassActor, classId: string): Promise<boolean>;
}

function toClass(row: ClassRow, myRole: ClassRole | null) {
  return {
    id: row.id,
    classCode: row.class_code,
    status: row.status,
    course: row.courses,
    term: row.academic_terms,
    myRole,
    readOnly: row.status === 'closed',
  };
}

async function currentResponsible(tx: Prisma.TransactionClient, classIds: string[]) {
  return tx.teaching_assignments.findMany({
    where: { class_id: { in: classIds }, valid_to: null, teaching_role: 'responsible' },
    select: {
      class_id: true,
      can_manage_roster: true,
      lecturer_profiles: { select: { users: { select: { id: true, full_name: true } } } },
    },
  });
}

function toLecturer(row: Awaited<ReturnType<typeof currentResponsible>>[number] | undefined) {
  const lecturer = row?.lecturer_profiles.users;
  return lecturer ? { id: lecturer.id, fullName: lecturer.full_name } : null;
}

@Injectable()
export class ClassesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: DbClock,
  ) {}

  async create(
    input: { courseId: string; termId: string; classCode: string },
    actor: { id: string },
  ) {
    const { courseId, termId, classCode } = input;
    return this.prisma.transaction(async (tx) => {
      const [course] = await tx.$queryRaw<{ archived_at: Date | null }[]>`
        SELECT archived_at FROM courses WHERE id = ${courseId}::uuid FOR SHARE
      `;
      const term = await tx.academic_terms.findUnique({
        where: { id: termId },
        select: { id: true },
      });
      if (!course || !term) throw new ApiError(400, 'validation_failed', 'Unknown course or term.');
      if (course.archived_at) throw ruleRefused('course_archived', 'This course is archived.');

      const row = await tx.classes.create({
        data: { course_id: courseId, term_id: termId, class_code: classCode, created_by: actor.id },
        include: classRelations,
      });
      return {
        ...toClass(row, null),
        responsibleLecturer: null,
        rosterDelegated: false,
        canManageRoster: true,
      };
    });
  }

  async list(filter: PageQueryDto & { termId?: string; status?: class_status; search?: string }) {
    const { termId, status, search, page, limit } = filter;
    const where: Prisma.classesWhereInput = { term_id: termId, status };
    if (search) {
      where.OR = [
        { class_code: { contains: search, mode: 'insensitive' } },
        { courses: { code: { contains: search, mode: 'insensitive' } } },
      ];
    }
    const [rows, total] = await Promise.all([
      this.prisma.classes.findMany({
        where,
        include: classRelations,
        orderBy: [...classOrder],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.classes.count({ where }),
    ]);
    const responsible = await currentResponsible(
      this.prisma,
      rows.map(({ id }) => id),
    );
    const byClass = new Map(responsible.map((row) => [row.class_id, row]));
    const items = rows.map((row) => ({
      ...toClass(row, null),
      responsibleLecturer: toLecturer(byClass.get(row.id)),
    }));
    return { items, total, page, limit };
  }

  activate(classId: string) {
    return this.changeStatus(classId, 'draft', 'active');
  }

  close(classId: string) {
    return this.changeStatus(classId, 'active', 'closed');
  }

  async listForUser(user: ClassActor) {
    const [assignments, enrollments] = await Promise.all([
      user.roles.includes('LECTURER')
        ? this.prisma.teaching_assignments.findMany({
            where: { lecturer_id: user.id, valid_to: null },
            select: { class_id: true, teaching_role: true },
          })
        : [],
      user.roles.includes('STUDENT')
        ? this.prisma.enrollments.findMany({
            where: { student_id: user.id, status: 'active' },
            select: { class_id: true },
          })
        : [],
    ]);
    const roles = new Map<string, ClassRole>();
    for (const row of enrollments) roles.set(row.class_id, 'student');
    for (const row of assignments) roles.set(row.class_id, row.teaching_role);
    if (roles.size === 0) return [];

    const rows = await this.prisma.classes.findMany({
      where: { id: { in: [...roles.keys()] }, status: { in: ['active', 'closed'] } },
      include: classRelations,
      orderBy: [...classOrder],
    });
    return rows.map((row) => toClass(row, roles.get(row.id) ?? null));
  }

  async get(classId: string, user: ClassActor, access: ClassAccess) {
    const admin = user.roles.includes('ADMIN');
    const row = await this.prisma.classes.findUnique({
      where: { id: classId },
      include: classRelations,
    });
    if (!row) throw admin ? notFound() : notAllowed();
    if (!admin && row.status === 'draft') throw notAllowed();
    const myRole = admin ? null : await access.classRoleOf(user, classId);
    if (!admin && !myRole) throw notAllowed();
    const canManageRoster = await access.canManageRoster(user, classId);
    return this.toDetail(this.prisma, row, myRole, canManageRoster);
  }

  private changeStatus(classId: string, from: class_status, to: class_status) {
    return this.prisma.transaction(async (tx) => {
      const [row] = await tx.classes.updateManyAndReturn({
        where: { id: classId, status: from },
        data: { status: to, updated_at: await this.clock.now() },
        include: classRelations,
      });
      if (!row) {
        const existing = await tx.classes.findUnique({
          where: { id: classId },
          select: { id: true },
        });
        if (!existing) throw notFound();
        throw ruleRefused('class_status_transition', `Only a ${from} class can become ${to}.`);
      }
      return this.toDetail(tx, row, null, true);
    });
  }

  private async toDetail(
    tx: Prisma.TransactionClient,
    row: ClassRow,
    role: ClassRole | null,
    canManageRoster: boolean,
  ) {
    const [responsible] = await currentResponsible(tx, [row.id]);
    return {
      ...toClass(row, role),
      responsibleLecturer: toLecturer(responsible),
      rosterDelegated: responsible?.can_manage_roster ?? false,
      canManageRoster,
    };
  }
}
