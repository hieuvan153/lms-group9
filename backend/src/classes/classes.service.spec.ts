import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import {
  createClass,
  createCourse,
  createEnrollment,
  createTeachingAssignment,
  createTerm,
  createUser,
} from '../../test/helpers/factories.js';
import { DbClock } from '../prisma/db-clock.js';
import { ruleIdOf } from '../prisma/db-error.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ClassesService } from './classes.service.js';

describe('ClassesService', () => {
  const prisma = new PrismaService(new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }));
  const classes = new ClassesService(prisma, new DbClock(prisma));

  beforeAll(() => prisma.$connect());
  afterAll(() => prisma.$disconnect());

  it('creates a draft and lists it by term, status and course code', async () => {
    const admin = await createUser(prisma, { roles: ['ADMIN'] });
    const course = await createCourse(prisma);
    const term = await createTerm(prisma);
    const input = { courseId: course.id, termId: term.id, classCode: randomUUID().slice(0, 8) };
    const result = await classes.create(input, admin);
    expect(result).toMatchObject({
      status: 'draft',
      responsibleLecturer: null,
      rosterDelegated: false,
    });
    await expect(
      classes.list({ page: 1, limit: 10, termId: term.id, status: 'draft', search: course.code }),
    ).resolves.toMatchObject({ total: 1, items: [{ id: result.id }] });
    const duplicate = await classes.create(input, admin).catch((cause: unknown) => cause);
    expect(ruleIdOf(duplicate)).toBe('uq_classes_term_code');
    await expect(classes.create({ ...input, termId: randomUUID() }, admin)).rejects.toMatchObject({
      code: 'validation_failed',
    });
    await prisma.courses.update({ where: { id: course.id }, data: { archived_at: new Date() } });
    await expect(classes.create(input, admin)).rejects.toMatchObject({ code: 'course_archived' });
  });

  it('rolls back activation without a responsible lecturer and closes only an active class', async () => {
    const draft = await createClass(prisma);
    const error = await classes.activate(draft.id).catch((cause: unknown) => cause);
    expect(ruleIdOf(error)).toBe('classes_active_has_responsible');
    await expect(prisma.classes.findUnique({ where: { id: draft.id } })).resolves.toMatchObject({
      status: 'draft',
    });
    await expect(classes.close(draft.id)).rejects.toMatchObject({
      code: 'class_status_transition',
    });
    await expect(classes.activate(randomUUID())).rejects.toMatchObject({ code: 'not_found' });
    const lecturer = await createUser(prisma, { roles: ['LECTURER'] });
    await createTeachingAssignment(prisma, {
      classId: draft.id,
      lecturerId: lecturer.id,
      assignedBy: draft.created_by,
      role: 'responsible',
    });
    await expect(classes.activate(draft.id)).resolves.toMatchObject({
      status: 'active',
      responsibleLecturer: { id: lecturer.id },
    });
    await expect(classes.activate(draft.id)).rejects.toMatchObject({
      code: 'class_status_transition',
    });
    await expect(classes.close(draft.id)).resolves.toMatchObject({
      status: 'closed',
      readOnly: true,
    });
  });

  it('lists active and closed memberships by role and excludes drafts', async () => {
    const user = await createUser(prisma, { roles: ['LECTURER', 'STUDENT'] });
    const active = await createClass(prisma, { status: 'active', responsibleLecturerId: user.id });
    const closed = await createClass(prisma, { status: 'closed' });
    const draft = await createClass(prisma);
    for (const row of [closed, draft]) {
      await createEnrollment(prisma, {
        classId: row.id,
        studentId: user.id,
        approvedBy: row.created_by,
      });
    }
    expect(await classes.listForUser({ id: user.id, roles: ['LECTURER', 'STUDENT'] })).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: active.id, myRole: 'responsible', readOnly: false }),
        expect.objectContaining({ id: closed.id, myRole: 'student', readOnly: true }),
      ]),
    );
    await expect(classes.listForUser({ id: user.id, roles: ['STUDENT'] })).resolves.toMatchObject([
      { id: closed.id },
    ]);
    await expect(classes.listForUser({ id: user.id, roles: ['ADMIN'] })).resolves.toEqual([]);
  });

  it('returns class details only to an Admin or an allowed member', async () => {
    const active = await createClass(prisma, { status: 'active' });
    const draft = await createClass(prisma);
    const actor = { id: randomUUID(), roles: ['STUDENT'] };
    const member = {
      classRoleOf: async () => 'student' as const,
      canManageRoster: async () => false,
    };
    const outside = { ...member, classRoleOf: async () => null };
    await expect(classes.get(active.id, actor, member)).resolves.toMatchObject({
      id: active.id,
      myRole: 'student',
      canManageRoster: false,
    });
    await expect(classes.get(draft.id, actor, member)).rejects.toMatchObject({
      code: 'not_allowed',
    });
    await expect(classes.get(active.id, actor, outside)).rejects.toMatchObject({
      code: 'not_allowed',
    });
    await expect(classes.get(randomUUID(), actor, outside)).rejects.toMatchObject({
      code: 'not_allowed',
    });
    await expect(
      classes.get(randomUUID(), { ...actor, roles: ['ADMIN'] }, member),
    ).rejects.toMatchObject({ code: 'not_found' });
  });
});
