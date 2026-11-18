import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import {
  createClass,
  createEnrollment,
  createTeachingAssignment,
  createUser,
} from '../../test/helpers/factories.js';
import { DbClock } from '../prisma/db-clock.js';
import { ruleIdOf } from '../prisma/db-error.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ClassesService } from './classes.service.js';

describe('teaching assignments', () => {
  const prisma = new PrismaService(new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }));
  const classes = new ClassesService(prisma, new DbClock(prisma));
  const users = {
    async getActiveRoles(userId: string) {
      const roles = await prisma.user_roles.findMany({
        where: { user_id: userId, revoked_at: null },
      });
      return roles.map((role) => role.role_code);
    },
  };

  beforeAll(() => prisma.$connect());
  afterAll(() => prisma.$disconnect());

  it('promotes a supporting lecturer in one transaction and records both ended assignments', async () => {
    const former = await createUser(prisma, { roles: ['LECTURER'] });
    const next = await createUser(prisma, { roles: ['LECTURER'] });
    const classroom = await createClass(prisma, {
      status: 'active',
      responsibleLecturerId: former.id,
    });
    const actor = { id: classroom.created_by };
    await classes.assignLecturer(classroom.id, next.id, 'supporting', actor, users);
    const promoted = await classes.replaceResponsible(classroom.id, next.id, actor, users);
    expect(promoted).toMatchObject({
      lecturer: { id: next.id },
      teachingRole: 'responsible',
      canManageRoster: false,
      validTo: null,
    });
    const history = await classes.listAssignments(classroom.id);
    expect(history).toHaveLength(3);
    expect(history[0].id).toBe(promoted.id);
    expect(history.slice(1)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          endReason: 'Replaced as responsible lecturer',
          validTo: promoted.validFrom,
        }),
        expect.objectContaining({
          endReason: 'Became responsible lecturer',
          validTo: promoted.validFrom,
        }),
      ]),
    );
    await expect(
      classes.replaceResponsible(classroom.id, next.id, actor, users),
    ).rejects.toMatchObject({
      code: 'already_responsible',
    });
    await expect(
      prisma.audit_logs.findFirst({
        where: { entity_id: promoted.id, action: 'teaching_assignment.replace_responsible' },
      }),
    ).resolves.toMatchObject({ actor_id: actor.id });
  });

  it('refuses non-lecturers and active students and lets the database protect the responsible role', async () => {
    const classroom = await createClass(prisma, { status: 'active' });
    const actor = { id: classroom.created_by };
    const student = await createUser(prisma, { roles: ['STUDENT'] });
    await expect(
      classes.assignLecturer(classroom.id, student.id, 'supporting', actor, users),
    ).rejects.toMatchObject({ code: 'lecturer_role_required' });
    const teacherStudent = await createUser(prisma, { roles: ['LECTURER', 'STUDENT'] });
    await createEnrollment(prisma, {
      classId: classroom.id,
      studentId: teacherStudent.id,
      approvedBy: actor.id,
    });
    const rejection = await classes
      .assignLecturer(classroom.id, teacherStudent.id, 'supporting', actor, users)
      .catch((cause: unknown) => cause);
    expect(ruleIdOf(rejection)).toBe('membership_exclusive');
    const lecturer = await createUser(prisma, { roles: ['LECTURER'] });
    const duplicate = await classes
      .assignLecturer(classroom.id, lecturer.id, 'responsible', actor, users)
      .catch((cause: unknown) => cause);
    expect(ruleIdOf(duplicate)).toBe('uq_teaching_assignments_responsible');
    const [responsible] = await classes.listAssignments(classroom.id);
    const end = await classes
      .endAssignment(responsible.id, 'End', actor)
      .catch((cause: unknown) => cause);
    expect(ruleIdOf(end)).toBe('classes_active_has_responsible');
    await expect(classes.listAssignments(classroom.id)).resolves.toMatchObject([
      { id: responsible.id, validTo: null },
    ]);
  });

  it('ends an assignment once and keeps the reason in history', async () => {
    const classroom = await createClass(prisma);
    const lecturer = await createUser(prisma, { roles: ['LECTURER'] });
    const actor = { id: classroom.created_by };
    const assignment = await createTeachingAssignment(prisma, {
      classId: classroom.id,
      lecturerId: lecturer.id,
      assignedBy: actor.id,
    });
    await expect(
      classes.endAssignment(assignment.id, 'Schedule change', actor),
    ).resolves.toMatchObject({
      validTo: expect.any(Date),
      endReason: 'Schedule change',
    });
    await expect(classes.endAssignment(assignment.id, undefined, actor)).rejects.toMatchObject({
      code: 'teaching_assignments_period',
    });
  });

  it('grants and removes delegation without rewriting the old assignment', async () => {
    const classroom = await createClass(prisma, { status: 'active' });
    const actor = { id: classroom.created_by };
    await expect(classes.setRosterDelegation(classroom.id, true, actor)).resolves.toMatchObject({
      status: 'active',
      rosterDelegated: true,
    });
    await classes.setRosterDelegation(classroom.id, true, actor);
    await expect(classes.listAssignments(classroom.id)).resolves.toHaveLength(2);
    await expect(classes.setRosterDelegation(classroom.id, false, actor)).resolves.toMatchObject({
      rosterDelegated: false,
    });
    const history = await classes.listAssignments(classroom.id);
    expect(history).toHaveLength(3);
    expect(history[0]).toMatchObject({ canManageRoster: false, validTo: null });
    expect(history.slice(1)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ endReason: 'Roster delegation granted', canManageRoster: false }),
        expect.objectContaining({ endReason: 'Roster delegation removed', canManageRoster: true }),
      ]),
    );
    const draft = await createClass(prisma);
    await expect(classes.setRosterDelegation(draft.id, true, actor)).rejects.toMatchObject({
      code: 'no_responsible_lecturer',
    });
  });
});
