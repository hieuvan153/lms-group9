import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import {
  createClass,
  createEnrollment,
  createTeachingAssignment,
  createUser,
} from '../../test/helpers/factories.js';
import type { DbClock } from '../prisma/db-clock.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ClassPolicy, type PolicyUser, type PublicationWindow } from './class-policy.service.js';

const NOW = new Date('2026-11-19T10:00:00.000Z');
const fixedClock = { now: () => Promise.resolve(NOW) } as DbClock;

describe('ClassPolicy', () => {
  const prisma = new PrismaService(new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }));
  const policy = new ClassPolicy(prisma, fixedClock);
  const seed: Record<string, PolicyUser> = {};
  let classA: string;
  let classB: string;
  let courseSE101: string;
  let courseDB101: string;

  beforeAll(async () => {
    await prisma.$connect();
    const users = await prisma.users.findMany({
      where: { email: { endsWith: '@lms.test' } },
      select: {
        id: true,
        email: true,
        user_roles_user_roles_user_idTousers: { where: { revoked_at: null } },
      },
    });
    for (const user of users) {
      seed[user.email.split('@')[0]] = {
        id: user.id,
        roles: user.user_roles_user_roles_user_idTousers.map((row) => row.role_code),
      };
    }
    const classes = await prisma.classes.findMany({ select: { id: true, class_code: true } });
    classA = classes.find((row) => row.class_code === 'SE101-A')!.id;
    classB = classes.find((row) => row.class_code === 'SE101-B')!.id;
    const courses = await prisma.courses.findMany({ select: { id: true, code: true } });
    courseSE101 = courses.find((row) => row.code === 'SE101')!.id;
    courseDB101 = courses.find((row) => row.code === 'DB101')!.id;
  });
  afterAll(() => prisma.$disconnect());

  it('AC-002-US2-07 isTeaching: a current assignment only', async () => {
    await expect(policy.isTeaching(seed.l1.id, classA)).resolves.toBe(true);
    await expect(policy.isTeaching(seed.l3.id, classA)).resolves.toBe(false);
    const admin = await createUser(prisma, { roles: ['ADMIN'] });
    const lecturer = await createUser(prisma, { roles: ['LECTURER'], grantedBy: admin.id });
    const classroom = await createClass(prisma, { createdBy: admin.id });
    const assignment = await createTeachingAssignment(prisma, {
      classId: classroom.id,
      lecturerId: lecturer.id,
      assignedBy: admin.id,
    });
    await expect(policy.isTeaching(lecturer.id, classroom.id)).resolves.toBe(true);
    await prisma.$executeRaw`
      UPDATE teaching_assignments SET valid_to = now() WHERE id = ${assignment.id}::uuid`;
    await expect(policy.isTeaching(lecturer.id, classroom.id)).resolves.toBe(false);
  });

  it('AC-002-US2-06 hasActiveEnrollment: only an active enrollment', async () => {
    await expect(policy.hasActiveEnrollment(seed.s1.id, classA)).resolves.toBe(true);
    await expect(policy.hasActiveEnrollment(seed.s3.id, classA)).resolves.toBe(false);
    const admin = await createUser(prisma, { roles: ['ADMIN'] });
    const classroom = await createClass(prisma, { createdBy: admin.id });
    for (const status of ['suspended', 'withdrawn'] as const) {
      const student = await createUser(prisma, { roles: ['STUDENT'], grantedBy: admin.id });
      const enrollment = await createEnrollment(prisma, {
        classId: classroom.id,
        studentId: student.id,
        approvedBy: admin.id,
      });
      await prisma.$transaction([
        prisma.enrollments.update({
          where: { id: enrollment.id },
          data: { status, ended_at: status === 'withdrawn' ? new Date() : null },
        }),
        prisma.enrollment_status_history.create({
          data: { enrollment_id: enrollment.id, status, changed_by: admin.id, reason: 'Test' },
        }),
      ]);
      await expect(policy.hasActiveEnrollment(student.id, classroom.id)).resolves.toBe(false);
    }
  });

  it('AC-002-US2-03 AC-002-US2-04 AC-002-US2-05 AC-002-US2-09 classRoleOf: teaching role, student, or nothing', async () => {
    await expect(policy.classRoleOf(seed.l1, classA)).resolves.toBe('responsible');
    await expect(policy.classRoleOf(seed.l2, classA)).resolves.toBe('supporting');
    await expect(policy.classRoleOf(seed.s1, classA)).resolves.toBe('student');
    await expect(policy.classRoleOf(seed.s3, classA)).resolves.toBeNull();
    await expect(policy.classRoleOf(seed.admin, classA)).resolves.toBeNull();
    await expect(policy.classRoleOf(seed.l2, classB)).resolves.toBeNull();
    // The assignment still exists, but the LECTURER role is gone.
    await expect(policy.classRoleOf({ id: seed.l1.id, roles: [] }, classA)).resolves.toBeNull();
  });

  it('AC-002-US2-08 isResponsibleLecturer and canManageRoster', async () => {
    await expect(policy.isResponsibleLecturer(seed.l1, classA)).resolves.toBe(true);
    await expect(policy.isResponsibleLecturer(seed.l2, classA)).resolves.toBe(false);
    await expect(policy.isResponsibleLecturer(seed.admin, classA)).resolves.toBe(false);

    await expect(policy.canManageRoster(seed.admin, classA)).resolves.toBe(true);
    await expect(policy.canManageRoster(seed.l1, classA)).resolves.toBe(false);
    await expect(policy.canManageRoster(seed.l2, classA)).resolves.toBe(false);
    await expect(policy.canManageRoster(seed.s1, classA)).resolves.toBe(false);

    // can_manage_roster is fixed when the assignment is created (teaching_assignments_immutable).
    const admin = await createUser(prisma, { roles: ['ADMIN'] });
    const classroom = await createClass(prisma, { createdBy: admin.id });
    const delegated = await createUser(prisma, { roles: ['LECTURER'], grantedBy: admin.id });
    await prisma.teaching_assignments.create({
      data: {
        class_id: classroom.id,
        lecturer_id: delegated.id,
        teaching_role: 'responsible',
        can_manage_roster: true,
        assigned_by: admin.id,
      },
    });
    const supporting = await createUser(prisma, { roles: ['LECTURER'], grantedBy: admin.id });
    await createTeachingAssignment(prisma, {
      classId: classroom.id,
      lecturerId: supporting.id,
      assignedBy: admin.id,
    });
    await expect(
      policy.canManageRoster({ id: delegated.id, roles: ['LECTURER'] }, classroom.id),
    ).resolves.toBe(true);
    await expect(
      policy.canManageRoster({ id: supporting.id, roles: ['LECTURER'] }, classroom.id),
    ).resolves.toBe(false);
    // The delegation counts only while the user holds the LECTURER role.
    await expect(
      policy.canManageRoster({ id: delegated.id, roles: [] }, classroom.id),
    ).resolves.toBe(false);
  });

  it('isTeachingCourse: a current assignment in the course, while the user holds LECTURER', async () => {
    await expect(policy.isTeachingCourse(seed.l1, courseSE101)).resolves.toBe(true);
    await expect(policy.isTeachingCourse(seed.l1, courseDB101)).resolves.toBe(false);
    // A revoked Lecturer role ends the access, although the assignment stays in the data.
    await expect(
      policy.isTeachingCourse({ id: seed.l1.id, roles: ['STUDENT'] }, courseSE101),
    ).resolves.toBe(false);
  });

  describe('canViewMaterial (now = 2026-11-19T10:00:00Z)', () => {
    const at = (offsetMs: number) => new Date(NOW.getTime() + offsetMs);
    const window = (change: Partial<PublicationWindow> = {}): PublicationWindow => ({
      class_id: classA,
      status: 'published',
      release_at: null,
      available_until: null,
      ...change,
    });

    it('AC-002-US2-09 AC-002-US2-10 published without a window: enrolled students and class lecturers', async () => {
      await expect(policy.canViewMaterial(seed.s1, window())).resolves.toBe(true);
      await expect(policy.canViewMaterial(seed.s3, window())).resolves.toBe(false);
      await expect(policy.canViewMaterial(seed.admin, window())).resolves.toBe(false);
      await expect(policy.canViewMaterial(seed.l2, window())).resolves.toBe(true);
      await expect(policy.canViewMaterial(seed.l3, window())).resolves.toBe(false);
    });

    it('AC-002-US2-10 hidden and draft entries: lecturers only', async () => {
      await expect(policy.canViewMaterial(seed.s1, window({ status: 'hidden' }))).resolves.toBe(
        false,
      );
      await expect(policy.canViewMaterial(seed.l2, window({ status: 'hidden' }))).resolves.toBe(
        true,
      );
      await expect(policy.canViewMaterial(seed.s1, window({ status: 'draft' }))).resolves.toBe(
        false,
      );
    });

    it('AC-002-US2-10 release time inclusive, end time exclusive', async () => {
      const s1 = seed.s1;
      await expect(policy.canViewMaterial(s1, window({ release_at: at(0) }))).resolves.toBe(true);
      await expect(policy.canViewMaterial(s1, window({ release_at: at(1000) }))).resolves.toBe(
        false,
      );
      await expect(
        policy.canViewMaterial(s1, window({ available_until: at(-3_600_000) })),
      ).resolves.toBe(false);
      await expect(policy.canViewMaterial(s1, window({ available_until: at(0) }))).resolves.toBe(
        false,
      );
      await expect(policy.canViewMaterial(s1, window({ available_until: at(1000) }))).resolves.toBe(
        true,
      );
    });
  });
});
