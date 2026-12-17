import { Injectable } from '@nestjs/common';
import { ApiError, notAllowed, notFound, ruleRefused } from '../common/api-error.js';
import type { PageQueryDto } from '../common/pagination.js';
import type {
  class_status,
  Prisma,
  teaching_assignments,
  teaching_role,
} from '../generated/prisma/client.js';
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
  ip?: string | null;
}

export interface ClassAccess {
  classRoleOf(user: ClassActor, classId: string): Promise<ClassRole | null>;
  canManageRoster(user: ClassActor, classId: string): Promise<boolean>;
}

interface LecturerRoles {
  getActiveRoles(userId: string): Promise<readonly string[]>;
}

const assignmentRelations = {
  users: { select: { id: true, full_name: true } },
  lecturer_profiles: {
    select: { staff_code: true, users: { select: { id: true, full_name: true, email: true } } },
  },
} as const;

function toAssignment(
  row: Prisma.teaching_assignmentsGetPayload<{ include: typeof assignmentRelations }>,
) {
  const lecturer = row.lecturer_profiles.users;
  return {
    id: row.id,
    lecturer: {
      id: lecturer.id,
      fullName: lecturer.full_name,
      email: lecturer.email,
      staffCode: row.lecturer_profiles.staff_code,
    },
    teachingRole: row.teaching_role,
    canManageRoster: row.can_manage_roster,
    assignedBy: { id: row.users.id, fullName: row.users.full_name },
    validFrom: row.valid_from,
    validTo: row.valid_to,
    endReason: row.end_reason,
  };
}

function assignmentData({ class_id, lecturer_id, teaching_role }: teaching_assignments) {
  return { class_id, lecturer_id, teaching_role };
}

async function lockClass(tx: Prisma.TransactionClient, classId: string) {
  const rows = await tx.$queryRaw<
    { id: string }[]
  >`SELECT id FROM classes WHERE id = ${classId}::uuid FOR NO KEY UPDATE`;
  if (!rows.length) throw notFound();
}

function findResponsible(tx: Prisma.TransactionClient, classId: string) {
  return tx.teaching_assignments.findFirst({
    where: { class_id: classId, valid_to: null, teaching_role: 'responsible' },
  });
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
    const myRole = await access.classRoleOf(user, classId);
    if (!admin && !myRole) throw notAllowed();
    const canManageRoster = await access.canManageRoster(user, classId);
    return this.toDetail(this.prisma, row, myRole, canManageRoster);
  }

  async listAssignments(classId: string) {
    const classroom = await this.prisma.classes.findUnique({
      where: { id: classId },
      select: { id: true },
    });
    if (!classroom) throw notFound();
    const rows = await this.prisma.teaching_assignments.findMany({
      where: { class_id: classId },
      orderBy: [
        { valid_to: { sort: 'desc', nulls: 'first' } },
        { valid_from: 'desc' },
        { id: 'asc' },
      ],
      include: assignmentRelations,
    });
    return rows.map(toAssignment);
  }

  assignLecturer(
    classId: string,
    lecturerId: string,
    role: teaching_role,
    actor: { id: string; ip?: string | null },
    users: LecturerRoles,
  ) {
    return this.prisma.transaction(async (tx) => {
      await lockClass(tx, classId);
      await this.checkLecturer(tx, lecturerId, users);
      const row = await tx.teaching_assignments.create({
        data: {
          class_id: classId,
          lecturer_id: lecturerId,
          teaching_role: role,
          assigned_by: actor.id,
          valid_from: await this.clock.now(),
        },
        include: assignmentRelations,
      });
      await tx.audit_logs.create({
        data: {
          actor_id: actor.id,
          action: 'teaching_assignment.assign',
          ip_address: actor.ip ?? null,
          entity_type: 'teaching_assignment',
          entity_id: row.id,
          new_data: assignmentData(row),
        },
      });
      return toAssignment(row);
    });
  }

  replaceResponsible(
    classId: string,
    lecturerId: string,
    actor: { id: string; ip?: string | null },
    users: LecturerRoles,
  ) {
    return this.prisma.transaction(async (tx) => {
      await lockClass(tx, classId);
      await this.checkLecturer(tx, lecturerId, users);
      const responsible = await findResponsible(tx, classId);
      if (responsible?.lecturer_id === lecturerId) {
        throw ruleRefused('already_responsible', 'This lecturer is already responsible.');
      }
      const now = await this.clock.now();
      if (responsible) {
        await tx.teaching_assignments.update({
          where: { id: responsible.id },
          data: { valid_to: now, end_reason: 'Replaced as responsible lecturer' },
        });
      }
      await tx.teaching_assignments.updateMany({
        where: { class_id: classId, lecturer_id: lecturerId, valid_to: null },
        data: { valid_to: now, end_reason: 'Became responsible lecturer' },
      });
      const row = await tx.teaching_assignments.create({
        data: {
          class_id: classId,
          lecturer_id: lecturerId,
          teaching_role: 'responsible',
          assigned_by: actor.id,
          valid_from: now,
        },
        include: assignmentRelations,
      });
      await tx.audit_logs.create({
        data: {
          actor_id: actor.id,
          action: 'teaching_assignment.replace_responsible',
          ip_address: actor.ip ?? null,
          entity_type: 'teaching_assignment',
          entity_id: row.id,
          old_data: responsible ? assignmentData(responsible) : undefined,
          new_data: assignmentData(row),
        },
      });
      return toAssignment(row);
    });
  }

  endAssignment(
    assignmentId: string,
    reason: string | undefined,
    actor: { id: string; ip?: string | null },
  ) {
    return this.prisma.transaction(async (tx) => {
      const assignment = await tx.teaching_assignments.findUnique({ where: { id: assignmentId } });
      if (!assignment) throw notFound();
      await lockClass(tx, assignment.class_id);
      const [row] = await tx.teaching_assignments.updateManyAndReturn({
        where: { id: assignmentId, valid_to: null },
        data: { valid_to: await this.clock.now(), end_reason: reason },
        include: assignmentRelations,
      });
      if (!row)
        throw ruleRefused('teaching_assignments_period', 'This assignment has already ended.');
      await tx.audit_logs.create({
        data: {
          actor_id: actor.id,
          action: 'teaching_assignment.end',
          ip_address: actor.ip ?? null,
          entity_type: 'teaching_assignment',
          entity_id: row.id,
          old_data: assignmentData(assignment),
          reason,
        },
      });
      return toAssignment(row);
    });
  }

  setRosterDelegation(
    classId: string,
    allowed: boolean,
    actor: { id: string; ip?: string | null },
  ) {
    return this.prisma.transaction(async (tx) => {
      await lockClass(tx, classId);
      const responsible = await findResponsible(tx, classId);
      if (!responsible)
        throw ruleRefused('no_responsible_lecturer', 'The class has no responsible lecturer.');
      if (responsible.can_manage_roster !== allowed) {
        const now = await this.clock.now();
        await tx.teaching_assignments.update({
          where: { id: responsible.id },
          data: {
            valid_to: now,
            end_reason: allowed ? 'Roster delegation granted' : 'Roster delegation removed',
          },
        });
        const row = await tx.teaching_assignments.create({
          data: {
            ...assignmentData(responsible),
            valid_from: now,
            can_manage_roster: allowed,
            assigned_by: actor.id,
          },
        });
        await tx.audit_logs.create({
          data: {
            actor_id: actor.id,
            action: allowed ? 'roster_delegation.grant' : 'roster_delegation.remove',
            ip_address: actor.ip ?? null,
            entity_type: 'teaching_assignment',
            entity_id: row.id,
            old_data: { can_manage_roster: responsible.can_manage_roster },
            new_data: { can_manage_roster: allowed },
          },
        });
      }
      const row = await tx.classes.findUniqueOrThrow({
        where: { id: classId },
        include: classRelations,
      });
      return this.toDetail(tx, row, null, true);
    });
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

  private async checkLecturer(tx: Prisma.TransactionClient, id: string, users: LecturerRoles) {
    const user = await tx.users.findUnique({
      where: { id },
      select: { lecturer_profiles: { select: { user_id: true } } },
    });
    if (!user) throw new ApiError(400, 'validation_failed', 'Unknown lecturer.');
    if (!user.lecturer_profiles || !(await users.getActiveRoles(id)).includes('LECTURER')) {
      throw ruleRefused('lecturer_role_required', 'The user must hold the Lecturer role.');
    }
  }
}
