import { describe, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from './prisma.service.js';

describe('PrismaService', () => {
  it('connects to PostgreSQL and runs SELECT 1', async () => {
    const prisma = new PrismaService(new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }));
    try {
      await prisma.onModuleInit();
      await expect(prisma.$queryRaw`SELECT 1 AS result`).resolves.toEqual([{ result: 1 }]);
    } finally {
      await prisma.onModuleDestroy();
    }
  });
});
