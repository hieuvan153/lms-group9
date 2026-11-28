import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import {
  createClass,
  createCourse,
  createDepartment,
  createUser,
  setDepartmentLeader,
} from '../../test/helpers/factories.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AssessmentPolicy } from './assessment-policy.service.js';
import type { PolicyUser } from './class-policy.service.js';

describe('AssessmentPolicy', () => {
  const prisma = new PrismaService(new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }));
  const policy = new AssessmentPolicy(prisma);
  let adminId: string;
  let departmentId: string;
  let classId: string;
  let leader: PolicyUser;

  async function lecturerOf(department: string): Promise<PolicyUser> {
    const user = await createUser(prisma, {
      roles: ['LECTURER'],
      departmentId: department,
      grantedBy: adminId,
    });
    return { id: user.id, roles: ['LECTURER'] };
  }

  beforeAll(async () => {
    await prisma.$connect();
    adminId = (await createUser(prisma, { roles: ['ADMIN'] })).id;
    departmentId = (await createDepartment(prisma)).id;
    leader = await lecturerOf(departmentId);
    await setDepartmentLeader(prisma, { departmentId, lecturerId: leader.id });
    const course = await createCourse(prisma, departmentId);
    classId = (await createClass(prisma, { courseId: course.id, createdBy: adminId })).id;
  });
  afterAll(() => prisma.$disconnect());

  it('AC-006-US3-04 isLeadLecturerOfClass is true for the leader of the subject group of the course', async () => {
    await expect(policy.isLeadLecturerOfClass(leader, classId)).resolves.toBe(true);
  });

  it('AC-006-US3-04 isLeadLecturerOfClass is false for another lecturer, the leader of another group, a revoked role and an unknown class', async () => {
    await expect(
      policy.isLeadLecturerOfClass(await lecturerOf(departmentId), classId),
    ).resolves.toBe(false);
    const otherDepartment = (await createDepartment(prisma)).id;
    const otherLeader = await lecturerOf(otherDepartment);
    await setDepartmentLeader(prisma, {
      departmentId: otherDepartment,
      lecturerId: otherLeader.id,
    });
    await expect(policy.isLeadLecturerOfClass(otherLeader, classId)).resolves.toBe(false);
    await expect(policy.isLeadLecturerOfClass({ id: leader.id, roles: [] }, classId)).resolves.toBe(
      false,
    );
    await expect(policy.isLeadLecturerOfClass(leader, randomUUID())).resolves.toBe(false);
  });

  it('AC-006-US3-04 ledDepartmentIds lists the led subject groups, or none', async () => {
    await expect(policy.ledDepartmentIds(leader)).resolves.toEqual([departmentId]);
    await expect(policy.ledDepartmentIds(await lecturerOf(departmentId))).resolves.toEqual([]);
    await expect(policy.ledDepartmentIds({ id: leader.id, roles: ['ADMIN'] })).resolves.toEqual([]);
  });
});
