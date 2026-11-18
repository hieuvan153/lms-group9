import { Injectable } from '@nestjs/common';
import { notFound } from '../common/api-error.js';
import type { PageQueryDto } from '../common/pagination.js';
import type { academic_terms } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

export interface TermInput {
  code: string;
  name: string;
  startDate: string;
  endDate: string;
}

function toTerm(row: academic_terms) {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    startDate: row.start_date.toISOString().slice(0, 10),
    endDate: row.end_date.toISOString().slice(0, 10),
  };
}

@Injectable()
export class TermsService {
  constructor(private readonly prisma: PrismaService) {}

  async list({ page, limit }: PageQueryDto) {
    const [rows, total] = await Promise.all([
      this.prisma.academic_terms.findMany({
        orderBy: [{ start_date: 'desc' }, { code: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.academic_terms.count(),
    ]);
    return { items: rows.map(toTerm), total, page, limit };
  }

  async create({ code, name, startDate, endDate }: TermInput) {
    return toTerm(
      await this.prisma.academic_terms.create({
        data: { code, name, start_date: new Date(startDate), end_date: new Date(endDate) },
      }),
    );
  }

  async update(id: string, { code, name, startDate, endDate }: Partial<TermInput>) {
    const [row] = await this.prisma.academic_terms.updateManyAndReturn({
      where: { id },
      data: {
        code,
        name,
        start_date: startDate === undefined ? undefined : new Date(startDate),
        end_date: endDate === undefined ? undefined : new Date(endDate),
      },
    });
    if (!row) throw notFound();
    return toTerm(row);
  }

  async remove(id: string) {
    const { count } = await this.prisma.academic_terms.deleteMany({ where: { id } });
    if (count === 0) throw notFound();
  }
}
