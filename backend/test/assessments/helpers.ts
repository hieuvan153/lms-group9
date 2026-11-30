import type { INestApplication } from '@nestjs/common';
import { hashPassword } from '../../src/auth/password.js';
import type {
  assessment_status,
  bank_permission,
  question_type,
} from '../../src/generated/prisma/client.js';
import type { PrismaService } from '../../src/prisma/prisma.service.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import {
  addAssessmentItem,
  createApprovedExam,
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
  publishAssessment,
  setDepartmentLeader,
  type AssessmentOptions,
} from '../helpers/factories.js';

export const PASSWORD = 'factory-password-1';
export const codeOf = ({ body }: { body: { error: { code: string } } }) => body.error.code;

export interface Person {
  user: { id: string; email: string };
  session: SignedIn;
}

/**
 * A course of its own with one bank, a signed-in lecturer per permission level, a lecturer
 * without a grant and a student. Every row is made with the factories; no seed row changes.
 */
export async function createBankScenario(
  app: INestApplication,
  prisma: PrismaService,
  admin: SignedIn,
) {
  const passwordHash = await hashPassword(PASSWORD);
  const department = await createDepartment(prisma);
  const course = await createCourse(prisma, department.id);
  const bank = await createQuestionBank(prisma, { courseId: course.id, createdBy: admin.user.id });
  const signIn = async (user: { id: string; email: string }): Promise<Person> => ({
    user,
    session: await loginAs(app, user.email, PASSWORD),
  });
  const lecturer = async (permission?: bank_permission, bankId = bank.id) => {
    const user = await createUser(prisma, {
      roles: ['LECTURER'],
      passwordHash,
      departmentId: department.id,
      grantedBy: admin.user.id,
    });
    if (permission) {
      await createBankGrant(prisma, {
        bankId,
        lecturerId: user.id,
        permission,
        grantedBy: admin.user.id,
      });
    }
    return signIn(user);
  };
  const manage = await lecturer('manage');
  const author = await lecturer('author');
  const use = await lecturer('use');
  const outsider = await lecturer();
  const student = await signIn(
    await createUser(prisma, { roles: ['STUDENT'], passwordHash, grantedBy: admin.user.id }),
  );
  return { department, course, bank, manage, author, use, outsider, student, lecturer, signIn };
}

/**
 * Feature 006: a subject group with a lead lecturer (no assignment, no bank grant), a course
 * with an active class (responsible and supporting lecturer, one active student), a second
 * class of the course with its own lecturer, a bank with grants for the three class lecturers
 * (manage, author, use), and the leader of another subject group. Factory rows only.
 */
export async function createAssessmentScenario(
  app: INestApplication,
  prisma: PrismaService,
  admin: SignedIn,
) {
  const passwordHash = await hashPassword(PASSWORD);
  const signIn = async (user: { id: string; email: string }): Promise<Person> => ({
    user,
    session: await loginAs(app, user.email, PASSWORD),
  });
  const department = await createDepartment(prisma);
  const course = await createCourse(prisma, department.id);
  const newLecturer = async (departmentId = department.id) =>
    signIn(
      await createUser(prisma, {
        roles: ['LECTURER'],
        passwordHash,
        departmentId,
        grantedBy: admin.user.id,
      }),
    );
  const newStudent = async () =>
    signIn(
      await createUser(prisma, { roles: ['STUDENT'], passwordHash, grantedBy: admin.user.id }),
    );
  const responsible = await newLecturer();
  const supporting = await newLecturer();
  const lead = await newLecturer();
  await setDepartmentLeader(prisma, { departmentId: department.id, lecturerId: lead.user.id });
  const otherDepartment = await createDepartment(prisma);
  const otherLead = await newLecturer(otherDepartment.id);
  await setDepartmentLeader(prisma, {
    departmentId: otherDepartment.id,
    lecturerId: otherLead.user.id,
  });
  const newClass = async (responsibleLecturerId: string) =>
    createClass(prisma, {
      courseId: course.id,
      status: 'active',
      createdBy: admin.user.id,
      responsibleLecturerId,
    });
  const klass = await newClass(responsible.user.id);
  await createTeachingAssignment(prisma, {
    classId: klass.id,
    lecturerId: supporting.user.id,
    assignedBy: admin.user.id,
  });
  const outsider = await newLecturer();
  const otherClass = await newClass(outsider.user.id);
  const student = await newStudent();
  await createEnrollment(prisma, {
    classId: klass.id,
    studentId: student.user.id,
    approvedBy: admin.user.id,
  });
  const bank = await createQuestionBank(prisma, { courseId: course.id, createdBy: admin.user.id });
  const grants: [Person, bank_permission][] = [
    [responsible, 'manage'],
    [supporting, 'author'],
    [outsider, 'use'],
  ];
  for (const [person, permission] of grants) {
    await createBankGrant(prisma, {
      bankId: bank.id,
      lecturerId: person.user.id,
      permission,
      grantedBy: admin.user.id,
    });
  }

  const approvedVersion = (type: question_type = 'single_choice', bankId = bank.id) =>
    createQuestionVersion(prisma, {
      bankId,
      authorId: supporting.user.id,
      type,
      approvedBy: responsible.user.id,
    });
  const draft = (options: AssessmentOptions & { classId?: string } = {}) =>
    createAssessment(prisma, { classId: klass.id, createdBy: supporting.user.id, ...options });
  /** A draft with `count` items of 1 mark each, of new approved single-choice versions. */
  const draftWithItems = async (
    count = 1,
    options: AssessmentOptions & { classId?: string } = {},
  ) => {
    const assessment = await draft(options);
    for (let index = 0; index < count; index += 1) {
      const version = await approvedVersion();
      await addAssessmentItem(prisma, {
        assessmentId: assessment.id,
        questionVersionId: version.id,
        maxMark: 1,
      });
    }
    return assessment;
  };
  /** An assessment of the class in the given state: a weekly quiz, or a midterm for the approval states. */
  const assessmentIn = async (status: assessment_status, options: AssessmentOptions = {}) => {
    if (status === 'approved') {
      return createApprovedExam(prisma, {
        classId: klass.id,
        lecturerId: supporting.user.id,
        leaderId: lead.user.id,
        ...options,
      });
    }
    if (status === 'pending_approval') {
      const exam = await draftWithItems(1, { purpose: 'midterm', ...options });
      await prisma.assessment_approvals.create({
        data: { assessment_id: exam.id, requested_by: supporting.user.id },
      });
      return prisma.assessments.update({ where: { id: exam.id }, data: { status } });
    }
    const assessment = await draftWithItems(1, options);
    if (status === 'published') {
      return publishAssessment(prisma, {
        assessmentId: assessment.id,
        publishedBy: responsible.user.id,
      });
    }
    if (status === 'cancelled') {
      return prisma.assessments.update({ where: { id: assessment.id }, data: { status } });
    }
    return assessment;
  };

  return {
    department,
    otherDepartment,
    course,
    klass,
    otherClass,
    bank,
    responsible,
    supporting,
    lead,
    otherLead,
    outsider,
    student,
    newLecturer,
    newStudent,
    newClass,
    approvedVersion,
    draft,
    draftWithItems,
    assessmentIn,
  };
}
