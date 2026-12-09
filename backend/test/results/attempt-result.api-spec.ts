import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { GradingService } from '../../src/results/grading.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import {
  addAssessmentItem,
  createAssessment,
  createQuestionBank,
  createQuestionVersion,
  createResult,
  createSubmittedAttempt,
  publishAssessment,
  type SubmittedAnswer,
} from '../helpers/factories.js';
import { createResultsClass, submittedWithResult, type ResultsClass } from './helpers.js';

/** The keys of an item of the lecturer's view for the three single-answer types. */
const ITEM_KEYS = [
  'acceptedAnswers',
  'assessmentItemId',
  'awardedMark',
  'correctPosition',
  'feedback',
  'markingVersionNo',
  'maxMark',
  'options',
  'position',
  'prompt',
  'questionType',
  'response',
].sort();

interface Item {
  assessmentItemId: string;
  position: number;
  maxMark: number;
  questionType: string;
  prompt: string;
  options: { position: number; content: string }[];
  response: Record<string, unknown>;
  awardedMark: number | null;
  correctPosition: number | null;
  correctPositions?: number[];
  acceptedAnswers: string[];
  feedback: string | null;
  markingVersionNo: number;
}

describe('the result of one attempt for a lecturer (US-5.2, feature 009)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: SignedIn;
  let cls: ResultsClass;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    admin = await loginAs(app, 'admin@lms.test');
    cls = await createResultsClass(app, prisma, admin);
  }, 60_000);
  afterAll(() => app.close());

  const detail = async (attemptId: string, session: SignedIn = cls.responsible.session) =>
    (await session.get(`/api/attempts/${attemptId}/result`).expect(200)).body.data;

  /** Three items of 2 marks: single choice, true/false, fill in the blank. */
  const threeItems = (options: { maxAttempts?: number } = {}) =>
    cls.exam.publish({ maxAttempts: options.maxAttempts ?? 2, scorePolicy: 'highest' });
  const allAnswered: SubmittedAnswer[] = [
    { position: 1, optionPosition: 2 },
    { position: 2, optionPosition: 1 },
    { position: 3, text: 'answer' },
  ];

  it('AC-009-US1-06 the maximum of items of 0.10 and 0.20 marks is 0.3, not a float sum', async () => {
    const authorId = cls.responsible.user.id;
    const bank = await createQuestionBank(prisma, {
      courseId: cls.klass.course_id,
      createdBy: authorId,
    });
    const assessment = await createAssessment(prisma, {
      classId: cls.klass.id,
      createdBy: authorId,
    });
    for (const maxMark of [0.1, 0.2]) {
      const version = await createQuestionVersion(prisma, {
        bankId: bank.id,
        authorId,
        type: 'single_choice',
        approvedBy: cls.supporting.user.id,
      });
      await addAssessmentItem(prisma, {
        assessmentId: assessment.id,
        questionVersionId: version.id,
        maxMark,
      });
    }
    await publishAssessment(prisma, { assessmentId: assessment.id, publishedBy: authorId });
    const student = await cls.student();
    const { attempt } = await submittedWithResult(prisma, {
      assessmentId: assessment.id,
      enrollmentId: student.enrollment.id,
      marks: [0.1, 0.1],
    });

    expect((await detail(attempt.id)).maxTotal).toBe(0.3);
  });

  describe('items, versions and the attempt that counts', () => {
    let assessment: Awaited<ReturnType<typeof threeItems>>;
    let attemptId: string;
    let secondAttemptId: string;
    let studentId: string;

    beforeAll(async () => {
      assessment = await threeItems();
      const student = await cls.student();
      studentId = student.user.id;
      const first = await submittedWithResult(prisma, {
        assessmentId: assessment.id,
        enrollmentId: student.enrollment.id,
        answers: allAnswered,
        marks: [0, 2, 2],
      });
      attemptId = first.attempt.id;
      await createResult(prisma, {
        attemptId,
        marksByPosition: [2, 2, 2],
        createdBy: cls.responsible.user.id,
        changeReason: 'Answer key corrected',
      });
      // A second attempt answers the first item only.
      secondAttemptId = (
        await submittedWithResult(prisma, {
          assessmentId: assessment.id,
          enrollmentId: student.enrollment.id,
          answers: [{ position: 1, optionPosition: 1 }],
          marks: [2, 0, 0],
        })
      ).attempt.id;
    }, 60_000);

    it('AC-009-US1-06 returns the student, the attempt, the maximum and the items of the current version in position order', async () => {
      for (const session of [cls.responsible.session, cls.supporting.session]) {
        const data = await detail(attemptId, session);
        expect(data).toMatchObject({
          attemptId,
          attemptNo: 1,
          attemptStatus: 'submitted',
          student: { id: studentId, studentCode: expect.any(String), fullName: expect.any(String) },
          assessment: { id: assessment.id, title: assessment.title, classId: cls.klass.id },
          maxTotal: 6,
          counts: true,
          replaced: false,
          startedAt: expect.any(String),
          finalizedAt: expect.any(String),
        });
        expect(data.items.map((item: Item) => item.position)).toEqual([1, 2, 3]);
        expect(data.items.map((item: Item) => item.assessmentItemId)).toEqual(
          assessment.assessment_items.map((item) => item.id),
        );
        for (const item of data.items as Item[]) {
          expect(Object.keys(item).sort()).toEqual(ITEM_KEYS);
        }
      }
    });

    it('AC-009-US1-06 each item carries prompt, type, options, the answer, the key, the mark of the current version and the explanation', async () => {
      const { items } = (await detail(attemptId)) as { items: Item[] };
      const stored = assessment.assessment_items.map((item) => item.question_versions);
      const optionsOf = (index: number) =>
        stored[index].question_options.map(({ position, content }) => ({ position, content }));

      expect(items[0]).toMatchObject({
        maxMark: 2,
        questionType: 'single_choice',
        prompt: stored[0].prompt,
        options: optionsOf(0),
        response: { selectedPosition: 2, textAnswer: null },
        awardedMark: 2,
        correctPosition: 1,
        acceptedAnswers: [],
        feedback: null,
        markingVersionNo: 1,
      });
      expect(items[0].response).toEqual({ selectedPosition: 2, textAnswer: null });
      expect(items[1]).toMatchObject({
        questionType: 'true_false',
        options: [
          { position: 1, content: 'True' },
          { position: 2, content: 'False' },
        ],
        response: { selectedPosition: 1, textAnswer: null },
        awardedMark: 2,
        correctPosition: 1,
        acceptedAnswers: [],
      });
      expect(items[2]).toMatchObject({
        questionType: 'fill_blank',
        prompt: stored[2].prompt,
        options: [],
        response: { selectedPosition: null, textAnswer: 'answer' },
        awardedMark: 2,
        correctPosition: null,
        acceptedAnswers: ['answer'],
      });
    });

    it('AC-009-US1-07 lists every version, newest first, with its cause, reason, author and publication', async () => {
      const { versions } = await detail(attemptId);
      expect(versions).toHaveLength(2);
      expect(versions[0]).toMatchObject({
        versionNo: 2,
        status: 'graded',
        totalMarks: 6,
        basis: 'manual',
        changeReason: 'Answer key corrected',
        createdBy: { id: cls.responsible.user.id, fullName: expect.any(String) },
        createdAt: expect.any(String),
        publishedAt: null,
      });
      expect(versions[1]).toMatchObject({
        versionNo: 1,
        totalMarks: 4,
        basis: 'auto',
        changeReason: null,
        createdBy: null,
        publishedAt: null,
      });
      expect(versions[0].id).toEqual(expect.any(String));
    });

    it('AC-009-US1-06 an unanswered item shows no answer (both fields null) and its mark of 0', async () => {
      const data = await detail(secondAttemptId);
      expect(data).toMatchObject({ attemptNo: 2, counts: false, replaced: false });
      expect(data.items[0].response).toEqual({ selectedPosition: 1, textAnswer: null });
      for (const item of [data.items[1], data.items[2]] as Item[]) {
        expect(item.response).toEqual({ selectedPosition: null, textAnswer: null });
        expect(item.awardedMark).toBe(0);
      }
    });
  });

  it('AC-009-US1-02 AC-009-US1-06 an attempt in progress has no version and no mark', async () => {
    const assessment = await threeItems();
    const student = await cls.student();
    const attempt = await createSubmittedAttempt(prisma, {
      assessmentId: assessment.id,
      enrollmentId: student.enrollment.id,
      answers: [{ position: 1, optionPosition: 1 }],
      status: 'in_progress',
    });
    const data = await detail(attempt.id);
    expect(data).toMatchObject({
      attemptStatus: 'in_progress',
      finalizedAt: null,
      counts: false,
      replaced: false,
      versions: [],
    });
    expect(data.items).toHaveLength(3);
    for (const item of data.items as Item[]) expect(item.awardedMark).toBeNull();
    expect(data.items[0].response).toEqual({ selectedPosition: 1, textAnswer: null });
    expect(data.items[1].response).toEqual({ selectedPosition: null, textAnswer: null });
  });

  it('AC-009-US1-03 an attempt linked to an extra-attempt exception is replaced and does not count', async () => {
    const assessment = await threeItems();
    const student = await cls.student();
    const { attempt } = await submittedWithResult(prisma, {
      assessmentId: assessment.id,
      enrollmentId: student.enrollment.id,
      marks: [2, 2, 2],
    });
    const exception = await prisma.assessment_exceptions.create({
      data: {
        assessment_id: assessment.id,
        enrollment_id: student.enrollment.id,
        exception_type: 'extra_attempt',
        reason: 'Network failure',
        score_policy: 'latest',
        approved_by: cls.responsible.user.id,
      },
    });
    await prisma.exception_attempts.create({
      data: { exception_id: exception.id, attempt_id: attempt.id },
    });

    const data = await detail(attempt.id);
    expect(data).toMatchObject({ replaced: true, counts: false, attemptStatus: 'submitted' });
    expect(data.versions).toHaveLength(1);
  });

  it('AC-009-US1-04 AC-009-US1-06 a cancelled attempt is still opened as a record: its versions and items, counts false', async () => {
    const assessment = await threeItems();
    const student = await cls.student();
    const { attempt } = await submittedWithResult(prisma, {
      assessmentId: assessment.id,
      enrollmentId: student.enrollment.id,
      answers: allAnswered,
      marks: [0, 2, 2],
      status: 'cancelled',
    });
    const data = await detail(attempt.id);
    expect(data).toMatchObject({ attemptStatus: 'cancelled', counts: false, replaced: false });
    expect(data.versions).toHaveLength(1);
    expect(data.versions[0]).toMatchObject({ versionNo: 1, totalMarks: 4 });
    expect(data.items).toHaveLength(3);
    expect(data.items.map((item: Item) => item.awardedMark)).toEqual([0, 2, 2]);
    expect(data.items[0].response).toEqual({ selectedPosition: 2, textAnswer: null });
  });

  it('AC-009-US1-06 items are ordered by assessment position and options by option position, not by insertion order', async () => {
    const lecturerId = cls.responsible.user.id;
    const reviewerId = cls.supporting.user.id;
    const bank = await createQuestionBank(prisma, {
      courseId: cls.klass.course_id,
      createdBy: lecturerId,
    });
    const letters = ['A', 'B', 'C', 'D'];
    /** A single-choice version whose option rows are inserted in the order 3, 1, 4, 2. */
    const scrambledVersion = async (label: string) => {
      const question = await prisma.questions.create({
        data: {
          bank_id: bank.id,
          topic: label,
          created_by: lecturerId,
          question_versions: {
            create: {
              version_no: 1,
              question_type: 'single_choice',
              prompt: `Prompt ${label}`,
              created_by: lecturerId,
              question_options: {
                create: [3, 1, 4, 2].map((position) => ({
                  position,
                  content: `${label}-${letters[position - 1]}`,
                  is_correct: position === 2,
                })),
              },
            },
          },
        },
        include: { question_versions: true },
      });
      const [version] = question.question_versions;
      await prisma.$executeRaw`
        UPDATE question_versions
           SET status = 'approved', reviewed_by = ${reviewerId}::uuid,
               reviewed_at = statement_timestamp()
         WHERE id = ${version.id}::uuid`;
      return version;
    };
    const draft = await createAssessment(prisma, { classId: cls.klass.id, createdBy: lecturerId });
    // Items inserted at positions 2, 3, 1.
    for (const position of [2, 3, 1]) {
      const version = await scrambledVersion(`Q${position}`);
      await prisma.assessment_items.create({
        data: {
          assessment_id: draft.id,
          question_id: version.question_id,
          question_version_id: version.id,
          position,
          max_mark: 1,
        },
      });
    }
    await publishAssessment(prisma, { assessmentId: draft.id, publishedBy: lecturerId });
    const student = await cls.student();
    const { attempt } = await submittedWithResult(prisma, {
      assessmentId: draft.id,
      enrollmentId: student.enrollment.id,
      answers: [
        { position: 1, optionPosition: 2 },
        { position: 3, optionPosition: 4 },
      ],
      marks: [1, 0, 0],
    });

    const { items } = (await detail(attempt.id)) as { items: Item[] };
    expect(items.map((item) => item.position)).toEqual([1, 2, 3]);
    expect(items.map((item) => item.prompt)).toEqual(['Prompt Q1', 'Prompt Q2', 'Prompt Q3']);
    for (const item of items) {
      expect(item.options.map((option) => option.position)).toEqual([1, 2, 3, 4]);
      expect(item.options.map((option) => option.content)).toEqual(
        letters.map((letter) => `${item.prompt.replace('Prompt ', '')}-${letter}`),
      );
      expect(item.correctPosition).toBe(2);
    }
    expect(items[0].response).toEqual({ selectedPosition: 2, textAnswer: null });
    expect(items[2].response).toEqual({ selectedPosition: 4, textAnswer: null });
  });

  describe('multiple answers (plan.md D12)', () => {
    let assessment: Awaited<ReturnType<typeof cls.exam.publish>>;
    let grading: GradingService;

    beforeAll(() => {
      grading = app.get(GradingService);
    });

    const sit = async (answers: SubmittedAnswer[]) => {
      const student = await cls.student();
      const attempt = await createSubmittedAttempt(prisma, {
        assessmentId: assessment.id,
        enrollmentId: student.enrollment.id,
        answers,
      });
      await expect(grading.grade(attempt.id)).resolves.toBe('graded');
      return (await detail(attempt.id)) as { items: Item[] };
    };

    beforeAll(async () => {
      assessment = await cls.exam.publish({ multipleChoiceItem: true });
    });

    it('AC-009-US1-10 returns the ticked positions in ascending order, the correct positions, and the full mark when the two sets are equal', async () => {
      // The ticked options are stored in the order 3, 1; the correct ones of the item are 1 and 3.
      const { items } = await sit([{ position: 4, optionPositions: [3, 1] }]);
      const multiple = items[3];
      expect(items.map((item) => item.position)).toEqual([1, 2, 3, 4]);
      expect(multiple).toMatchObject({
        questionType: 'multiple_choice',
        maxMark: 2,
        response: { selectedPosition: null, textAnswer: null, selectedPositions: [1, 3] },
        correctPosition: null,
        correctPositions: [1, 3],
        acceptedAnswers: [],
        awardedMark: 2,
      });
      expect(multiple.options.map((option) => option.position)).toEqual([1, 2, 3, 4]);
      expect(multiple.awardedMark).toBe(multiple.maxMark);
      // The other three types keep their keys: no selectedPositions, no correctPositions.
      for (const item of items.slice(0, 3)) {
        expect(Object.keys(item).sort()).toEqual(ITEM_KEYS);
        expect(Object.keys(item.response).sort()).toEqual(['selectedPosition', 'textAnswer']);
      }
    });

    it('AC-009-US1-10 a different set of ticked options is marked 0', async () => {
      const { items } = await sit([{ position: 4, optionPositions: [1, 2] }]);
      expect(items[3]).toMatchObject({
        response: { selectedPositions: [1, 2] },
        correctPositions: [1, 3],
        awardedMark: 0,
      });
      const { items: partial } = await sit([{ position: 4, optionPositions: [1] }]);
      expect(partial[3]).toMatchObject({
        response: { selectedPositions: [1] },
        awardedMark: 0,
      });
    });

    it('AC-009-US1-10 an item without a ticked option returns an empty selection and the mark 0', async () => {
      const { items } = await sit([]);
      expect(items[3]).toMatchObject({
        questionType: 'multiple_choice',
        response: { selectedPosition: null, textAnswer: null, selectedPositions: [] },
        correctPositions: [1, 3],
        awardedMark: 0,
      });
    });
  });
});
