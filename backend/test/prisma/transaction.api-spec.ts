import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { createClass, createDepartment, createUser } from '../helpers/factories.js';

describe('PrismaService.transaction', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app?.close();
  });

  it('rolls back a write when the callback throws', async () => {
    const department = await createDepartment(prisma);
    const code = randomUUID().slice(0, 8);

    await expect(
      prisma.transaction(async (tx) => {
        await tx.courses.create({
          data: { code, title: 'Rolled-back course', department_id: department.id },
        });
        throw new Error('Cancel the transaction');
      }),
    ).rejects.toThrow('Cancel the transaction');

    await expect(prisma.courses.count({ where: { code } })).resolves.toBe(0);
  });

  it('rejects at commit and rolls back an enrollment with no history', async () => {
    const classroom = await createClass(prisma);
    const student = await createUser(prisma, { roles: ['STUDENT'] });
    let inserted = false;

    await expect(
      prisma.transaction(async (tx) => {
        await tx.enrollments.create({
          data: {
            class_id: classroom.id,
            student_id: student.id,
            approved_by: classroom.created_by,
          },
        });
        inserted = true;
      }),
    ).rejects.toThrow();

    expect(inserted).toBe(true);
    await expect(
      prisma.enrollments.count({
        where: { class_id: classroom.id, student_id: student.id },
      }),
    ).resolves.toBe(0);
  });
});
