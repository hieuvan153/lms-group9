import type { Prisma } from '../../src/generated/prisma/client.js';
import {
  addAssessmentItem,
  createAssessment,
  createBankGrant,
  createClass,
  createCourse,
  createDepartment,
  createEnrollment,
  createQuestionBank,
  createQuestionVersion,
  createTeachingAssignment,
  createUser,
  setDepartmentLeader,
  type AssessmentOptions,
} from '../helpers/factories.js';

type Db = Prisma.TransactionClient;
const actor = (id: string, roles: string[]) => ({ id, roles, ip: null });

/**
 * Feature 006 unit tests: a subject group with a lead lecturer, an active class with a
 * responsible and a supporting lecturer and one student, a lecturer of another class, and a
 * bank of the course with grants for the class lecturers. Users are policy users, no sessions.
 */
export async function createAssessmentFixture(db: Db) {
  const admin = actor((await createUser(db, { roles: ['ADMIN'] })).id, ['ADMIN']);
  const department = await createDepartment(db);
  const course = await createCourse(db, department.id);
  const lecturer = async (departmentId = department.id) =>
    actor((await createUser(db, { roles: ['LECTURER'], departmentId, grantedBy: admin.id })).id, [
      'LECTURER',
    ]);
  const responsible = await lecturer();
  const supporting = await lecturer();
  const lead = await lecturer();
  await setDepartmentLeader(db, { departmentId: department.id, lecturerId: lead.id });
  const outsider = await lecturer();
  const klass = await createClass(db, {
    courseId: course.id,
    status: 'active',
    createdBy: admin.id,
    responsibleLecturerId: responsible.id,
  });
  await createTeachingAssignment(db, {
    classId: klass.id,
    lecturerId: supporting.id,
    assignedBy: admin.id,
  });
  const otherClass = await createClass(db, {
    courseId: course.id,
    status: 'active',
    createdBy: admin.id,
    responsibleLecturerId: outsider.id,
  });
  const student = actor((await createUser(db, { roles: ['STUDENT'], grantedBy: admin.id })).id, [
    'STUDENT',
  ]);
  await createEnrollment(db, { classId: klass.id, studentId: student.id, approvedBy: admin.id });
  const bank = await createQuestionBank(db, { courseId: course.id, createdBy: admin.id });
  await createBankGrant(db, {
    bankId: bank.id,
    lecturerId: responsible.id,
    permission: 'manage',
    grantedBy: admin.id,
  });
  await createBankGrant(db, {
    bankId: bank.id,
    lecturerId: supporting.id,
    permission: 'use',
    grantedBy: admin.id,
  });
  const approvedVersion = () =>
    createQuestionVersion(db, {
      bankId: bank.id,
      authorId: supporting.id,
      type: 'single_choice',
      approvedBy: responsible.id,
    });
  const draft = async (items = 0, options: AssessmentOptions = {}) => {
    const assessment = await createAssessment(db, {
      classId: klass.id,
      createdBy: supporting.id,
      ...options,
    });
    for (let index = 0; index < items; index += 1) {
      const version = await approvedVersion();
      await addAssessmentItem(db, {
        assessmentId: assessment.id,
        questionVersionId: version.id,
        maxMark: 1,
      });
    }
    return assessment;
  };
  return {
    admin,
    department,
    course,
    klass,
    otherClass,
    bank,
    responsible,
    supporting,
    lead,
    outsider,
    student,
    lecturer,
    approvedVersion,
    draft,
  };
}
