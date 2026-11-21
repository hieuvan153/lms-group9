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

export async function createScenario(
  prisma: PrismaService,
  options: { passwordHash?: string } = {},
) {
  const department = await createDepartment(prisma);
  const admin = await createUser(prisma, { ...options, roles: ['ADMIN'] });
  const lecturer = () =>
    createUser(prisma, {
      ...options,
      roles: ['LECTURER'],
      departmentId: department.id,
      grantedBy: admin.id,
    });
  const responsible = await lecturer();
  const supporting = await lecturer();
  const outsider = await lecturer();
  const student = await createUser(prisma, { ...options, roles: ['STUDENT'], grantedBy: admin.id });
  const stranger = await createUser(prisma, {
    ...options,
    roles: ['STUDENT'],
    grantedBy: admin.id,
  });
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
