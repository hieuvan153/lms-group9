import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import { createClass, createTeachingAssignment, createUser } from '../../test/helpers/factories.js';
import { DbClock } from '../prisma/db-clock.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { EnrollmentsService } from './enrollments.service.js';

describe('EnrollmentsService', () => {
  const prisma = new PrismaService(new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }));
  const enrollments = new EnrollmentsService(prisma, new DbClock(prisma));
  const allowed = { canManageRoster: () => Promise.resolve(true) };
  const refused = { canManageRoster: () => Promise.resolve(false) };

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
    await expect(enrollments.get(active.id, actor, allowed)).resolves.toMatchObject({
      status: 'active',
      history: [{ status: 'active', reason: 'Roster import' }],
    });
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

  it('changes status with a reason and preserves timestamps, history and audit', async () => {
    const classroom = await createClass(prisma);
    const student = await createUser(prisma, { roles: ['STUDENT'] });
    const actor = { id: classroom.created_by, roles: ['ADMIN'] };
    await enrollments.enroll(classroom.id, student.id, actor);
    const enrollment = await enrollments.findActive(classroom.id, student.id);
    if (!enrollment) throw new Error('missing active enrollment');
    await expect(
      enrollments.changeStatus(enrollment.id, 'withdrawn', 'Left the class', actor, allowed),
    ).resolves.toMatchObject({
      status: 'withdrawn',
      endedAt: expect.any(Date),
      history: [{ status: 'withdrawn', reason: 'Left the class' }, { status: 'active' }],
    });
    await expect(enrollments.findActive(classroom.id, student.id)).resolves.toBeNull();
    await expect(enrollments.enroll(classroom.id, student.id, actor)).resolves.toMatchObject({
      outcome: 'skipped',
      reason: 'enrollment_not_active',
      status: 'withdrawn',
    });
    await expect(
      enrollments.changeStatus(enrollment.id, 'withdrawn', 'No change', actor, allowed),
    ).rejects.toMatchObject({ code: 'enrollment_status_unchanged' });
    await expect(
      enrollments.changeStatus(enrollment.id, 'suspended', 'On leave', actor, allowed),
    ).resolves.toMatchObject({ status: 'suspended', endedAt: null });
    await expect(
      prisma.audit_logs.findFirst({
        where: { entity_id: enrollment.id, action: 'enrollment.status_change', reason: 'On leave' },
      }),
    ).resolves.toMatchObject({
      old_data: { status: 'withdrawn' },
      new_data: { status: 'suspended' },
    });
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

  it('uses the same denial for a foreign and an unknown enrollment for a non-Admin', async () => {
    const classroom = await createClass(prisma);
    const student = await createUser(prisma, { roles: ['STUDENT'] });
    const admin = { id: classroom.created_by, roles: ['ADMIN'] };
    const result = await enrollments.enroll(classroom.id, student.id, admin);
    if (result.outcome !== 'enrolled') throw new Error('fixture was not enrolled');
    const actor = { id: student.id, roles: ['STUDENT'] };
    for (const id of [result.enrollmentId, randomUUID()]) {
      await expect(enrollments.get(id, actor, refused)).rejects.toMatchObject({
        code: 'not_allowed',
      });
    }
    await expect(enrollments.get(randomUUID(), admin, allowed)).rejects.toMatchObject({
      code: 'not_found',
    });
    await expect(
      enrollments.listForClass(classroom.id, { page: 1, limit: 10 }, actor, refused),
    ).rejects.toMatchObject({ code: 'not_allowed' });
  });
});
