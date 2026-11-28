import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import { Logger, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { ruleIdOf } from '../../src/prisma/db-error.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import {
  createClass,
  createCourse,
  createTeachingAssignment,
  createUser,
} from '../helpers/factories.js';
import { RuleProbeController } from '../helpers/rule-probe.controller.js';

const cases = [
  {
    rule: 'membership_exclusive',
    async run(prisma: PrismaService) {
      const classroom = await createClass(prisma);
      const user = await createUser(prisma, { roles: ['LECTURER', 'STUDENT'] });
      await createTeachingAssignment(prisma, {
        classId: classroom.id,
        lecturerId: user.id,
        assignedBy: classroom.created_by,
      });
      return prisma.enrollments.create({
        data: { class_id: classroom.id, student_id: user.id, approved_by: classroom.created_by },
      });
    },
  },
  {
    rule: 'uq_users_email',
    async run(prisma: PrismaService) {
      const { email } = await createUser(prisma);
      return prisma.users.create({ data: { email, full_name: 'Duplicate test user' } });
    },
  },
  {
    rule: 'ck_academic_terms_dates',
    run(prisma: PrismaService) {
      const date = new Date('2026-01-01');
      return prisma.academic_terms.create({
        data: {
          code: randomUUID().slice(0, 8),
          name: 'Invalid term',
          start_date: date,
          end_date: date,
        },
      });
    },
  },
  {
    rule: 'classes_course_id_fkey',
    async run(prisma: PrismaService) {
      const course = await createCourse(prisma);
      await createClass(prisma, { courseId: course.id });
      return prisma.courses.delete({ where: { id: course.id } });
    },
  },
  {
    rule: 'enrollments_history_in_sync',
    async run(prisma: PrismaService) {
      const classroom = await createClass(prisma);
      const student = await createUser(prisma, { roles: ['STUDENT'] });
      return prisma.$transaction(async (tx) => {
        await tx.enrollments.create({
          data: {
            class_id: classroom.id,
            student_id: student.id,
            approved_by: classroom.created_by,
          },
        });
      });
    },
  },
];

describe('PostgreSQL business rule errors', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp(undefined, [RuleProbeController]);
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app?.close();
  });

  it.each(cases)('extracts $rule', async ({ rule, run }) => {
    const error: unknown = await run(prisma).catch((failure: unknown) => failure);
    expect(error).toBeInstanceOf(Error);
    expect(ruleIdOf(error)).toBe(rule);
  });

  it('returns 400 validation_failed, not 500, for a text with the NUL character', async () => {
    await request(app.getHttpServer())
      .post('/api/test/duplicate-user')
      .send({ email: `nul\u0000${randomUUID()}@example.test` })
      .expect(400, {
        success: false,
        data: null,
        error: { code: 'validation_failed', message: 'A text cannot contain the NUL character.' },
      });
  });

  it('returns 409 with the original rule id and a clear message', async () => {
    const { email } = await createUser(prisma);
    const log = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    try {
      await request(app.getHttpServer())
        .post('/api/test/duplicate-user')
        .send({ email })
        .expect(409, {
          success: false,
          data: null,
          error: { code: 'uq_users_email', message: 'This email address is already in use.' },
        });
    } finally {
      log.mockRestore();
    }
  });
});
