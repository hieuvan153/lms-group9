import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import { createClass, createTeachingAssignment, createUser } from '../../test/helpers/factories.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { EnrollmentsService } from './enrollments.service.js';

describe('EnrollmentsService', () => {
  const prisma = new PrismaService(new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }));
  const enrollments = new EnrollmentsService(prisma);
  const allowed = { canManageRoster: () => Promise.resolve(true) };

  beforeAll(() => prisma.$connect());
  afterAll(() => prisma.$disconnect());

  it('creates an active enrollment, history and audit together and skips duplicates', async () => {
    const classroom = await createClass(prisma);
    const student = await createUser(prisma, { roles: ['STUDENT'] });
    const actor = { id: classroom.created_by, roles: ['ADMIN'] };
    const result = await enrollments.enroll(classroom.id, student.id, actor);
    expect(result).toMatchObject({ outcome: 'enrolled' });
    await expect(enrollments.enroll(classroom.id, student.id, actor)).resolves.toEqual({
      outcome: 'skipped',
      reason: 'already_enrolled',
    });
    const active = await enrollments.findActive(classroom.id, student.id);
    expect(active).toMatchObject({ class_id: classroom.id, student_id: student.id });
    if (!active) throw new Error('missing active enrollment');
    await expect(
      enrollments.listForClass(
        classroom.id,
        { page: 1, limit: 10, status: 'active', search: student.email },
        actor,
        allowed,
      ),
    ).resolves.toMatchObject({
      total: 1,
      items: [{ id: active.id, statusSince: expect.any(Date) }],
    });
    await expect(
      prisma.audit_logs.findFirst({ where: { entity_id: active.id, action: 'enrollment.create' } }),
    ).resolves.toMatchObject({ actor_id: actor.id });
  });

  it('rejects a teacher and respects a caller rollback', async () => {
    const classroom = await createClass(prisma);
    const actor = { id: classroom.created_by, roles: ['ADMIN'] };
    const teacher = await createUser(prisma, { roles: ['LECTURER', 'STUDENT'] });
    await createTeachingAssignment(prisma, {
      classId: classroom.id,
      lecturerId: teacher.id,
      assignedBy: actor.id,
    });
    await expect(enrollments.enroll(classroom.id, teacher.id, actor)).resolves.toEqual({
      outcome: 'rejected',
      reason: 'teaches_class',
    });
    const student = await createUser(prisma, { roles: ['STUDENT'] });
    await expect(
      prisma.transaction(async (tx) => {
        await expect(
          enrollments.enroll(classroom.id, student.id, actor, tx),
        ).resolves.toMatchObject({
          outcome: 'enrolled',
        });
        throw new Error('Abort import');
      }),
    ).rejects.toThrow('Abort import');
    await expect(enrollments.findActive(classroom.id, student.id)).resolves.toBeNull();
  });
});
