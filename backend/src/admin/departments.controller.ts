import { Controller, Get } from '@nestjs/common';
import { Roles } from '../auth/decorators.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** `GET /api/departments`: the short reference list for the account and course forms. */
@Roles('ADMIN')
@Controller('departments')
export class DepartmentsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  list() {
    return this.prisma.departments.findMany({
      select: { id: true, code: true, name: true },
      orderBy: { code: 'asc' },
    });
  }
}
