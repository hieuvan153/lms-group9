import { Controller, Get, HttpStatus } from '@nestjs/common';
import { ApiError } from '../common/api-error.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async check() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new ApiError(
        HttpStatus.SERVICE_UNAVAILABLE,
        'database_unavailable',
        'The database is not reachable.',
      );
    }

    return { status: 'ok', database: 'up' };
  }
}
