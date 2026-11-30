import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import {
  addAssessmentItem,
  createAssessment,
  createClass,
  createCourse,
  createDepartment,
  createQuestionBank,
  createQuestionVersion,
  createUser,
} from '../../test/helpers/factories.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  approvalRequestInclude,
  assessmentDetailInclude,
  toApprovalRequest,
  toAssessmentDetail,
  totalsOf,
} from './assessment-views.js';

describe('assessment views', () => {
  const prisma = new PrismaService(new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }));

  beforeAll(() => prisma.$connect());
  afterAll(() => prisma.$disconnect());

  it('AC-006-US1-02 maps the seed quiz AS1 with its items in order and the totals 3 and 5', async () => {
    const row = await prisma.assessments.findFirstOrThrow({
      where: { title: 'Week 3 quiz' },
      include: assessmentDetailInclude,
    });
    const totals = await totalsOf(prisma, [row.id]);
    const detail = toAssessmentDetail(row, {
      totals: totals.get(row.id),
      approvals: [],
      myClassRole: 'responsible',
      canDecideApproval: false,
    });
    expect(detail).toMatchObject({
      title: 'Week 3 quiz',
      kind: 'practice',
      status: 'published',
      itemCount: 3,
      maxTotal: 5,
      maxAttempts: 3,
      scorePolicy: 'highest',
      examWindow: null,
      createdBy: { fullName: 'Lecturer Two' },
      publishedBy: { fullName: 'Lecturer One' },
      replacesAssessmentId: null,
      replacedByAssessmentId: null,
      approvals: [],
      myClassRole: 'responsible',
    });
    expect(
      detail.items.map((item) => [item.position, item.maxMark, item.question.questionType]),
    ).toEqual([
      [1, 2, 'single_choice'],
      [2, 1, 'true_false'],
      [3, 2, 'fill_blank'],
    ]);
    expect(detail.items[0].version.options.some((option) => option.isCorrect)).toBe(true);
  });

  it('AC-006-US1-02 totalsOf answers 0 questions and 0 marks for an assessment without items', async () => {
    const admin = await createUser(prisma, { roles: ['ADMIN'] });
    const klass = await createClass(prisma, { status: 'active', createdBy: admin.id });
    const lecturer = await prisma.teaching_assignments.findFirstOrThrow({
      where: { class_id: klass.id },
    });
    const empty = await createAssessment(prisma, {
      classId: klass.id,
      createdBy: lecturer.lecturer_id,
    });
    const totals = await totalsOf(prisma, [empty.id]);
    expect(totals.get(empty.id)).toBeUndefined();
    const row = await prisma.assessments.findUniqueOrThrow({
      where: { id: empty.id },
      include: assessmentDetailInclude,
    });
    const detail = toAssessmentDetail(row, {
      totals: totals.get(empty.id),
      approvals: [],
      myClassRole: null,
      canDecideApproval: false,
    });
    expect(detail).toMatchObject({ itemCount: 0, maxTotal: 0, items: [] });
  });

  it('AC-006-US3-10 a pending request maps to withdrawn false while the exam waits and true once it is a draft again', async () => {
    const admin = await createUser(prisma, { roles: ['ADMIN'] });
    const department = await createDepartment(prisma);
    const course = await createCourse(prisma, department.id);
    const lecturer = await createUser(prisma, {
      roles: ['LECTURER'],
      departmentId: department.id,
      grantedBy: admin.id,
    });
    const klass = await createClass(prisma, {
      courseId: course.id,
      status: 'active',
      createdBy: admin.id,
      responsibleLecturerId: lecturer.id,
    });
    const bank = await createQuestionBank(prisma, { courseId: course.id, createdBy: admin.id });
    const version = await createQuestionVersion(prisma, {
      bankId: bank.id,
      authorId: lecturer.id,
      type: 'true_false',
      approvedBy: admin.id,
    });
    const exam = await createAssessment(prisma, {
      classId: klass.id,
      createdBy: lecturer.id,
      purpose: 'midterm',
    });
    await addAssessmentItem(prisma, {
      assessmentId: exam.id,
      questionVersionId: version.id,
      maxMark: 4,
    });
    const request = await prisma.assessment_approvals.create({
      data: { assessment_id: exam.id, requested_by: lecturer.id },
    });
    await prisma.assessments.update({
      where: { id: exam.id },
      data: { status: 'pending_approval' },
    });
    const read = () =>
      prisma.assessment_approvals.findUniqueOrThrow({
        where: { id: request.id },
        include: approvalRequestInclude,
      });
    expect(toApprovalRequest(await read())).toMatchObject({
      id: request.id,
      status: 'pending',
      withdrawn: false,
      assessment: {
        id: exam.id,
        purpose: 'midterm',
        class: { id: klass.id, classCode: klass.class_code },
        course: { id: course.id, code: course.code, title: course.title },
      },
      requestedBy: { id: lecturer.id, fullName: 'Test user' },
      decidedBy: null,
      decidedAt: null,
      decisionNote: null,
    });
    await prisma.assessments.update({ where: { id: exam.id }, data: { status: 'draft' } });
    expect(toApprovalRequest(await read())).toMatchObject({ status: 'pending', withdrawn: true });
  });
});
