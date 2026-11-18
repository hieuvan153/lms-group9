import { readdir } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { seed } from '../../scripts/seed.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';

describe('seed guards', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const options = {
    seedDir: process.env.SEED_DIR!,
    filesDir: process.env.FILES_DIR!,
    seedPassword: process.env.SEED_PASSWORD!,
    seedTempPassword: process.env.SEED_TEMP_PASSWORD!,
  };

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app?.close();
  });

  async function snapshot() {
    const [users, departments, materials, files] = await Promise.all([
      prisma.users.count(),
      prisma.departments.count(),
      prisma.materials.count(),
      readdir(options.filesDir, { recursive: true }),
    ]);
    return { users, departments, materials, files: files.sort() };
  }

  it.each([
    ['missing seed password', { seedPassword: undefined }, 'SEED_PASSWORD'],
    ['short seed password', { seedPassword: '123456789' }, 'SEED_PASSWORD'],
    ['missing temporary password', { seedTempPassword: undefined }, 'SEED_TEMP_PASSWORD'],
    ['short temporary password', { seedTempPassword: '123456789' }, 'SEED_TEMP_PASSWORD'],
    ['identical passwords', { seedTempPassword: options.seedPassword }, 'SEED_TEMP_PASSWORD'],
    ['occupied database', {}, 'reset first'],
  ])('rejects %s without writing rows or files', async (_, override, message) => {
    const before = await snapshot();
    await expect(seed(prisma, { ...options, ...override })).rejects.toThrow(message);
    expect(await snapshot()).toEqual(before);
  });
});
