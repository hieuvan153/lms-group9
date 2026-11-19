import { Injectable } from '@nestjs/common';
import { ApiError, notFound } from '../common/api-error.js';
import type { PageQueryDto } from '../common/pagination.js';
import type { Prisma } from '../generated/prisma/client.js';
import { DbClock } from '../prisma/db-clock.js';
import { PrismaService } from '../prisma/prisma.service.js';

const courseRelations = { departments: { select: { id: true, code: true, name: true } } } as const;
type CourseRow = Prisma.coursesGetPayload<{ include: typeof courseRelations }>;

export interface CourseInput {
  code: string;
  title: string;
  credits: number;
  departmentId: string;
}

function toCourse(row: CourseRow) {
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    credits: row.credits,
    department: row.departments,
    archivedAt: row.archived_at,
    createdAt: row.created_at,
  };
}

@Injectable()
export class CoursesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: DbClock,
  ) {}

  async list(filter: PageQueryDto & { search?: string; archived?: 'true' | 'false' }) {
    const { search, archived, page, limit } = filter;
    const where: Prisma.coursesWhereInput = {};
    if (archived !== undefined) where.archived_at = archived === 'true' ? { not: null } : null;
    if (search) {
      where.OR = [
        { code: { contains: search, mode: 'insensitive' } },
        { title: { contains: search, mode: 'insensitive' } },
      ];
    }
    const [rows, total] = await Promise.all([
      this.prisma.courses.findMany({
        where,
        include: courseRelations,
        orderBy: { code: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.courses.count({ where }),
    ]);
    return { items: rows.map(toCourse), total, page, limit };
  }

  async create(input: CourseInput) {
    const { departmentId, ...fields } = input;
    await this.checkDepartment(departmentId);
    const row = await this.prisma.courses.create({
      data: { ...fields, department_id: departmentId },
      include: courseRelations,
    });
    return toCourse(row);
  }

  async update(id: string, input: Partial<CourseInput>) {
    const { departmentId, ...fields } = input;
    if (departmentId !== undefined) await this.checkDepartment(departmentId);
    const [row] = await this.prisma.courses.updateManyAndReturn({
      where: { id },
      data: { ...fields, department_id: departmentId },
      include: courseRelations,
    });
    if (!row) throw notFound();
    return toCourse(row);
  }

  async archive(id: string) {
    const where = { id };
    const current = await this.prisma.courses.findUnique({ where, include: courseRelations });
    if (!current) throw notFound();
    if (current.archived_at) return toCourse(current);
    const [updated] = await this.prisma.courses.updateManyAndReturn({
      where: { ...where, archived_at: null },
      data: { archived_at: await this.clock.now() },
      include: courseRelations,
    });
    const row =
      updated ?? (await this.prisma.courses.findUnique({ where, include: courseRelations }));
    if (!row) throw notFound();
    return toCourse(row);
  }

  async remove(id: string) {
    const { count } = await this.prisma.courses.deleteMany({ where: { id } });
    if (count === 0) throw notFound();
  }

  private async checkDepartment(id: string) {
    const department = await this.prisma.departments.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!department) throw new ApiError(400, 'validation_failed', 'Unknown department.');
  }
}
