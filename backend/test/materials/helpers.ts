import { randomUUID, createHmac } from 'node:crypto';
import type { PrismaService } from '../../src/prisma/prisma.service.js';
import {
  createDepartment,
  createUser,
  createTerm,
  createCourse,
  createClass,
  createTeachingAssignment,
  createEnrollment,
} from '../helpers/factories.js';

export const fixtureSessionSecret = 'materials-test-fixture-only-not-a-runtime-secret';

export async function createScenario(prisma: PrismaService) {
  const department = await createDepartment(prisma);
  const admin = await createUser(prisma, { roles: ['ADMIN'] });
  const lecturer = () =>
    createUser(prisma, { roles: ['LECTURER'], departmentId: department.id, grantedBy: admin.id });
  const responsible = await lecturer();
  const supporting = await lecturer();
  const outsider = await lecturer();
  const student = await createUser(prisma, { roles: ['STUDENT'], grantedBy: admin.id });
  const stranger = await createUser(prisma, { roles: ['STUDENT'], grantedBy: admin.id });
  const term = await createTerm(prisma);
  const course = await createCourse(prisma, department.id);
  const otherCourse = await createCourse(prisma, department.id);
  const cls = await createClass(prisma, {
    courseId: course.id,
    termId: term.id,
    createdBy: admin.id,
  });
  await createTeachingAssignment(prisma, {
    classId: cls.id,
    lecturerId: responsible.id,
    assignedBy: admin.id,
    role: 'responsible',
  });
  await createTeachingAssignment(prisma, {
    classId: cls.id,
    lecturerId: supporting.id,
    assignedBy: admin.id,
  });
  await prisma.classes.update({ where: { id: cls.id }, data: { status: 'active' } });
  const enrollment = await prisma.transaction((tx) =>
    createEnrollment(tx, { classId: cls.id, studentId: student.id, approvedBy: admin.id }),
  );
  return {
    responsible,
    supporting,
    outsider,
    student,
    stranger,
    admin,
    course,
    otherCourse,
    cls,
    enrollment,
  };
}

// Test-only fixture; feature 002 owns production session creation and verification.
export async function loginAs(prisma: PrismaService, userId: string) {
  const sid = randomUUID();
  const csrf = randomUUID();
  await prisma.session.create({
    data: { sid, sess: { userId, csrfToken: csrf }, expire: new Date(Date.now() + 86_400_000) },
  });
  const signature = createHmac('sha256', fixtureSessionSecret)
    .update(sid)
    .digest('base64')
    .replace(/=+$/, '');
  return { cookie: `lms.sid=${encodeURIComponent(`s:${sid}.${signature}`)}`, csrf };
}
