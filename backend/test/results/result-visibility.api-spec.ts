import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import type { question_type } from '../../src/generated/prisma/client.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import {
  createAssessment,
  createQuestionBank,
  createResult,
  publishAssessment,
} from '../helpers/factories.js';
import {
  codeOf,
  createResultsClass,
  submittedWithResult,
  type ResultsClass,
  type Student,
} from './helpers.js';

/** The keys of an item of the student's view at each level (contracts/api.md, ResultItem). */
const MARKS_KEYS = ['assessmentItemId', 'maxMark', 'position'];
const RESPONSES_KEYS = [...MARKS_KEYS, 'options', 'prompt', 'questionType', 'response'].sort();
const ANSWERS_KEYS = [
  ...RESPONSES_KEYS,
  'acceptedAnswers',
  'awardedMark',
  'correctPosition',
  'feedback',
].sort();

interface StudentItem {
  assessmentItemId: string;
  position: number;
  maxMark: number;
  questionType?: string;
  prompt?: string;
  options?: { position: number; content: string }[];
  response?: Record<string, unknown>;
  awardedMark?: number;
  correctPosition?: number | null;
  correctPositions?: number[];
  acceptedAnswers?: string[];
  feedback?: string | null;
}

interface Detail {
  attemptId: string;
  level: 'marks' | 'responses' | 'answers';
  versionNo: number;
  totalMarks: number;
  maxTotal: number;
  corrected: boolean;
  counts: boolean;
  responsesReleasedAt: string | null;
  answersReleasedAt: string | null;
  history: {
    versionNo: number;
    totalMarks: number;
    publishedAt: string;
    changeReason: string | null;
  }[];
  items: StudentItem[];
}

const keysOf = (value: object) => Object.keys(value).sort();

describe('what a student sees of a published result (US-5.6, US-5.4, feature 009)', () => {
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

  const open = (session: SignedIn, attemptId: string) =>
    session.get(`/api/me/results/${attemptId}`);
  const detailOf = async (session: SignedIn, attemptId: string) =>
    (await open(session, attemptId).expect(200)).body.data as Detail;

  /** A question of the fixtures: the options are inserted in the order given. */
  interface QuestionSpec {
    type: question_type;
    prompt: string;
    feedback: string | null;
    options: { position: number; content: string; is_correct: boolean }[];
    accepted: string[];
  }
  const label = randomBytes(3).toString('hex');
  const choice = (position: number, correct: number[]) => ({
    position,
    content: `${label}-option-${position}`,
    is_correct: correct.includes(position),
  });
  /** Four items; the rows of items and options are inserted out of order (3, 1, 4, 2). */
  const questions: QuestionSpec[] = [
    {
      type: 'single_choice',
      prompt: `${label} which letter is right`,
      feedback: `${label} because the second one is right`,
      options: [3, 1, 4, 2].map((position) => choice(position, [2])),
      accepted: [],
    },
    {
      type: 'fill_blank',
      prompt: `${label} name the daily meeting`,
      feedback: null,
      options: [],
      accepted: [`${label}-scrum`, `${label}-stand-up`],
    },
    {
      type: 'true_false',
      prompt: `${label} is it true`,
      feedback: `${label} it is true`,
      options: [
        { position: 2, content: 'False', is_correct: false },
        { position: 1, content: 'True', is_correct: true },
      ],
      accepted: [],
    },
    {
      type: 'multiple_choice',
      prompt: `${label} tick the two`,
      feedback: null,
      options: [4, 2, 1, 3].map((position) => choice(position, [1, 3])),
      accepted: [],
    },
  ];
  /** The student's answers: item 1 wrong (option 4), item 2 wrong text, item 3 right, item 4 right set. */
  const typed = `${label}-sprint`;
  const MARKS = [0, 0, 2, 2];

  const makeItems = async (lecturerId: string, reviewerId: string, assessmentId: string) => {
    const bank = await createQuestionBank(prisma, {
      courseId: cls.klass.course_id,
      createdBy: lecturerId,
    });
    const positions = [3, 1, 4, 2];
    for (const position of positions) {
      const spec = questions[position - 1];
      const question = await prisma.questions.create({
        data: {
          bank_id: bank.id,
          topic: `${label} topic ${position}`,
          created_by: lecturerId,
          question_versions: {
            create: {
              version_no: 1,
              question_type: spec.type,
              prompt: spec.prompt,
              feedback: spec.feedback,
              created_by: lecturerId,
              question_options: { create: spec.options },
              question_accepted_answers: {
                create: spec.accepted.map((answer_text) => ({ answer_text })),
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
      await prisma.assessment_items.create({
        data: {
          assessment_id: assessmentId,
          question_id: question.id,
          question_version_id: version.id,
          position,
          max_mark: 2,
        },
      });
    }
  };

  /** A fresh practice assessment of the four questions, one student with a result, the releases given. */
  const fixture = async (
    releases: { responses?: boolean; answers?: boolean } = {},
    options: { publish?: boolean } = {},
  ) => {
    const lecturerId = cls.responsible.user.id;
    const draft = await createAssessment(prisma, { classId: cls.klass.id, createdBy: lecturerId });
    await makeItems(lecturerId, cls.supporting.user.id, draft.id);
    const assessment = await publishAssessment(prisma, {
      assessmentId: draft.id,
      publishedBy: lecturerId,
    });
    const student: Student = await cls.student();
    const { attempt } = await submittedWithResult(prisma, {
      assessmentId: assessment.id,
      enrollmentId: student.enrollment.id,
      answers: [
        { position: 1, optionPosition: 4 },
        { position: 2, text: typed },
        { position: 3, optionPosition: 1 },
        { position: 4, optionPositions: [3, 1] },
      ],
      marks: MARKS,
      publishedBy: options.publish === false ? undefined : lecturerId,
    });
    await prisma.assessments.update({
      where: { id: assessment.id },
      data: {
        ...(releases.responses
          ? { responses_released_by: lecturerId, responses_released_at: new Date() }
          : {}),
        ...(releases.answers
          ? { answers_released_by: lecturerId, answers_released_at: new Date() }
          : {}),
      },
    });
    const other = await cls.student();
    return { assessment, student, other, attemptId: attempt.id };
  };
  type Fixture = Awaited<ReturnType<typeof fixture>>;
  let none: Fixture;
  let responsesOnly: Fixture;
  let answersOnly: Fixture;
  let both: Fixture;
  let unpublished: Fixture;
  let beforeRelease: Fixture;

  beforeAll(async () => {
    none = await fixture();
    responsesOnly = await fixture({ responses: true });
    answersOnly = await fixture({ answers: true });
    both = await fixture({ responses: true, answers: true });
    unpublished = await fixture({ responses: true, answers: true }, { publish: false });
    beforeRelease = await fixture({}, { publish: false });
  }, 180_000);

  describe('level marks (US-5.6, decided 14 Nov 2026, D1)', () => {
    it('AC-009-US3-06 nothing released: the total, the maximum and one history entry; the items hold the id, the position and the maximum only, in position order', async () => {
      const data = await detailOf(none.student.session, none.attemptId);
      expect(data).toMatchObject({
        attemptId: none.attemptId,
        level: 'marks',
        versionNo: 1,
        totalMarks: 4,
        maxTotal: 8,
        corrected: false,
        counts: true,
        responsesReleasedAt: null,
        answersReleasedAt: null,
      });
      expect(data.history).toEqual([
        {
          versionNo: 1,
          totalMarks: 4,
          publishedAt: expect.any(String),
          changeReason: null,
        },
      ]);
      expect(data.items.map((item) => item.position)).toEqual([1, 2, 3, 4]);
      const stored = await prisma.assessment_items.findMany({
        where: { assessment_id: none.assessment.id },
        orderBy: { position: 'asc' },
      });
      expect(data.items.map((item) => item.assessmentItemId)).toEqual(stored.map(({ id }) => id));
      for (const item of data.items) {
        expect(keysOf(item)).toEqual(MARKS_KEYS);
        expect(item.maxMark).toBe(2);
      }
    });

    it('AC-009-US3-06 the serialized answer holds no question text, no option, no accepted answer, no explanation and no mark of an item', async () => {
      const response = await open(none.student.session, none.attemptId).expect(200);
      const text = JSON.stringify(response.body);
      const hidden = questions.flatMap((spec) => [
        spec.prompt,
        ...(spec.feedback ? [spec.feedback] : []),
        ...spec.options.map((option) => option.content),
        ...spec.accepted,
      ]);
      for (const value of [...hidden, typed]) expect(text).not.toContain(value);
      expect(text).not.toContain('awardedMark');
      expect(text).not.toContain('acceptedAnswers');
      expect(text).not.toContain('correctPosition');
    });

    describe('versions and corrections (AC-009-US3-05)', () => {
      let attemptId: string;
      let student: Student;
      let second: { id: string };

      beforeAll(async () => {
        const assessment = await cls.exam.publish();
        student = await cls.student();
        const first = await submittedWithResult(prisma, {
          assessmentId: assessment.id,
          enrollmentId: student.enrollment.id,
          marks: [2, 1, 0],
          publishedBy: cls.responsible.user.id,
        });
        attemptId = first.attempt.id;
        second = await createResult(prisma, {
          attemptId,
          marksByPosition: [2, 2, 0],
          createdBy: cls.responsible.user.id,
          changeReason: 'Answer key corrected',
        });
      }, 60_000);

      it('AC-009-US3-05 while version 2 is not published, version 1 is shown everywhere and the history has one entry', async () => {
        const data = await detailOf(student.session, attemptId);
        expect(data).toMatchObject({ versionNo: 1, totalMarks: 3, corrected: false });
        expect(data.history).toHaveLength(1);
        expect(data.history[0]).toMatchObject({ versionNo: 1, totalMarks: 3 });
        expect(JSON.stringify(data)).not.toContain('Answer key corrected');
      });

      it('AC-009-US3-05 once version 2 is published the answer shows version 2, corrected, and a history of both published versions, newest first, each with its reason', async () => {
        await prisma.results.update({
          where: { id: second.id },
          data: { published_by: cls.responsible.user.id },
        });
        const data = await detailOf(student.session, attemptId);
        expect(data).toMatchObject({ versionNo: 2, totalMarks: 4, corrected: true });
        expect(data.history).toEqual([
          {
            versionNo: 2,
            totalMarks: 4,
            publishedAt: expect.any(String),
            changeReason: 'Answer key corrected',
          },
          { versionNo: 1, totalMarks: 3, publishedAt: expect.any(String), changeReason: null },
        ]);
      });
    });

    it('AC-009-US3-03 AC-009-US3-02 another student of the class, an unknown id and an attempt whose result is not published all get 403 not_allowed with identical bodies', async () => {
      const foreign = await open(none.other.session, none.attemptId).expect(403);
      const unknown = await open(
        none.student.session,
        '0193a000-0000-7000-8000-000000000000',
      ).expect(403);
      const notPublished = await open(unpublished.student.session, unpublished.attemptId).expect(
        403,
      );
      expect(codeOf(foreign)).toBe('not_allowed');
      expect(foreign.body.data).toBeNull();
      expect(unknown.body).toEqual(foreign.body);
      expect(notPublished.body).toEqual(foreign.body);
    });
  });

  describe('the matrix of data-model.md section 5 (US-5.4)', () => {
    it('AC-009-US5-01 responses released: level responses, items in position order and options in option order, with the question, the options and the answer, and no mark, key or explanation', async () => {
      const data = await detailOf(responsesOnly.student.session, responsesOnly.attemptId);
      expect(data.level).toBe('responses');
      expect(data.responsesReleasedAt).toEqual(expect.any(String));
      expect(data.answersReleasedAt).toBeNull();
      expect(data.items.map((item) => item.position)).toEqual([1, 2, 3, 4]);
      expect(data.items.slice(0, 3).map(keysOf)).toEqual([
        RESPONSES_KEYS,
        RESPONSES_KEYS,
        RESPONSES_KEYS,
      ]);
      const [single, fill, trueFalse] = data.items;
      expect(single).toMatchObject({
        questionType: 'single_choice',
        prompt: questions[0].prompt,
        response: { selectedPosition: 4, textAnswer: null },
      });
      expect(single.options).toEqual(
        [1, 2, 3, 4].map((position) => ({ position, content: `${label}-option-${position}` })),
      );
      expect(fill).toMatchObject({
        questionType: 'fill_blank',
        options: [],
        response: { selectedPosition: null, textAnswer: typed },
      });
      expect(trueFalse.options).toEqual([
        { position: 1, content: 'True' },
        { position: 2, content: 'False' },
      ]);
      expect(trueFalse.response).toEqual({ selectedPosition: 1, textAnswer: null });
      for (const item of data.items) {
        for (const hidden of ['awardedMark', 'correctPosition', 'acceptedAnswers', 'feedback']) {
          expect(item).not.toHaveProperty(hidden);
        }
      }
    });

    it('AC-009-US5-01 the serialized answer does not hold an accepted answer the student did not type, nor an explanation', async () => {
      const response = await open(responsesOnly.student.session, responsesOnly.attemptId).expect(
        200,
      );
      const text = JSON.stringify(response.body);
      for (const hidden of [
        ...questions[1].accepted,
        questions[0].feedback!,
        questions[2].feedback!,
      ]) {
        expect(text).not.toContain(hidden);
      }
      expect(text).toContain(typed);
    });

    it('AC-009-US5-02 answers released as well: level answers with every field, the key as a position or as accepted answers, the mark and the explanation', async () => {
      const data = await detailOf(both.student.session, both.attemptId);
      expect(data.level).toBe('answers');
      expect(data.responsesReleasedAt).toEqual(expect.any(String));
      expect(data.answersReleasedAt).toEqual(expect.any(String));
      expect(data.items.slice(0, 3).map(keysOf)).toEqual([
        ANSWERS_KEYS,
        ANSWERS_KEYS,
        ANSWERS_KEYS,
      ]);
      const [single, fill, trueFalse] = data.items;
      expect(single).toMatchObject({
        awardedMark: 0,
        correctPosition: 2,
        acceptedAnswers: [],
        feedback: questions[0].feedback,
      });
      expect(fill).toMatchObject({
        awardedMark: 0,
        correctPosition: null,
        acceptedAnswers: [...questions[1].accepted].sort(),
        feedback: null,
      });
      expect(trueFalse).toMatchObject({
        awardedMark: 2,
        correctPosition: 1,
        acceptedAnswers: [],
        feedback: questions[2].feedback,
      });
    });

    it('AC-009-US5-02 AC-009-US5-09 answers released without responses: still level answers with all fields (a key without its question means nothing)', async () => {
      const data = await detailOf(answersOnly.student.session, answersOnly.attemptId);
      expect(data.level).toBe('answers');
      expect(data.responsesReleasedAt).toBeNull();
      expect(data.answersReleasedAt).toEqual(expect.any(String));
      expect(data.items.slice(0, 3).map(keysOf)).toEqual([
        ANSWERS_KEYS,
        ANSWERS_KEYS,
        ANSWERS_KEYS,
      ]);
      expect(data.items[0]).toMatchObject({
        prompt: questions[0].prompt,
        response: { selectedPosition: 4, textAnswer: null },
        correctPosition: 2,
      });
    });

    it('AC-009-US5-09 releases are set but the result is not published: 403 not_allowed, and it is not listed', async () => {
      const response = await open(unpublished.student.session, unpublished.attemptId).expect(403);
      expect(codeOf(response)).toBe('not_allowed');
      const list = await unpublished.student.session.get('/api/me/results').expect(200);
      expect(list.body.data).toEqual([]);
    });

    it('AC-009-US3-03 AC-009-US5-01 another student of the same class gets 403 not_allowed at every level', async () => {
      for (const target of [none, responsesOnly, answersOnly, both, unpublished]) {
        const response = await open(target.other.session, target.attemptId).expect(403);
        expect(codeOf(response)).toBe('not_allowed');
      }
    });
  });

  describe('a correction that is not published, at the level answers (AC-009-US3-05, plan.md D6)', () => {
    let target: Fixture;
    let correction: { id: string };

    beforeAll(async () => {
      target = await fixture({ responses: true, answers: true });
      // Version 2 marks the items differently from version 1 (0, 0, 2, 2) and is not published.
      correction = await createResult(prisma, {
        attemptId: target.attemptId,
        marksByPosition: [2, 2, 2, 0],
        createdBy: cls.responsible.user.id,
        changeReason: 'Answer key corrected',
      });
    }, 120_000);

    const marksOf = (data: Detail) => data.items.map((item) => item.awardedMark);

    it('AC-009-US3-05 the mark of every item and the key come from the published version 1, with the total and the history', async () => {
      const data = await detailOf(target.student.session, target.attemptId);

      expect(data).toMatchObject({
        level: 'answers',
        versionNo: 1,
        totalMarks: 4,
        corrected: false,
      });
      expect(marksOf(data)).toEqual([0, 0, 2, 2]);
      expect(data.items[0]).toMatchObject({ correctPosition: 2 });
      expect(data.history).toHaveLength(1);
      expect(JSON.stringify(data)).not.toContain('Answer key corrected');
    });

    it('AC-009-US3-05 once version 2 is published the marks of the items are those of version 2', async () => {
      await prisma.results.update({
        where: { id: correction.id },
        data: { published_by: cls.responsible.user.id },
      });
      const data = await detailOf(target.student.session, target.attemptId);

      expect(data).toMatchObject({ versionNo: 2, totalMarks: 6, corrected: true });
      expect(marksOf(data)).toEqual([2, 2, 2, 0]);
    });
  });

  describe('multiple answers (plan.md D12)', () => {
    it('AC-009-US5-10 level marks: the item has only the id, the position and the maximum', async () => {
      const data = await detailOf(none.student.session, none.attemptId);
      expect(keysOf(data.items[3])).toEqual(MARKS_KEYS);
    });

    it('AC-009-US5-10 level responses: response.selectedPositions in ascending order; no correctPositions, and nothing that tells which options are correct', async () => {
      const data = await detailOf(responsesOnly.student.session, responsesOnly.attemptId);
      const multiple = data.items[3];
      expect(multiple).toMatchObject({
        questionType: 'multiple_choice',
        prompt: questions[3].prompt,
        response: { selectedPosition: null, textAnswer: null, selectedPositions: [1, 3] },
      });
      expect(multiple.options).toEqual(
        [1, 2, 3, 4].map((position) => ({ position, content: `${label}-option-${position}` })),
      );
      expect(keysOf(multiple)).toEqual(RESPONSES_KEYS);
      expect(multiple).not.toHaveProperty('correctPositions');
      expect(multiple).not.toHaveProperty('correctPosition');
      expect(multiple).not.toHaveProperty('awardedMark');
      expect(JSON.stringify(multiple)).not.toContain('is_correct');
      expect(JSON.stringify(multiple)).not.toContain('isCorrect');
    });

    it('AC-009-US5-10 level answers: correctPositions and awardedMark appear, with the ticked positions; correctPosition is null', async () => {
      for (const target of [both, answersOnly]) {
        const data = await detailOf(target.student.session, target.attemptId);
        expect(data.items[3]).toMatchObject({
          questionType: 'multiple_choice',
          response: { selectedPosition: null, textAnswer: null, selectedPositions: [1, 3] },
          correctPosition: null,
          correctPositions: [1, 3],
          acceptedAnswers: [],
          awardedMark: 2,
          feedback: null,
        });
      }
    });

    it('AC-009-US5-10 the three single-answer types have no selectedPositions and no correctPositions', async () => {
      const data = await detailOf(both.student.session, both.attemptId);
      for (const item of data.items.slice(0, 3)) {
        expect(item).not.toHaveProperty('correctPositions');
        expect(item.response).not.toHaveProperty('selectedPositions');
      }
    });
  });

  describe('before publication (SC-001)', () => {
    it('AC-009-US2-08 the owner student is refused on the result and finds the attempt in no list; the student is refused on the three lecturer endpoints and on the export', async () => {
      const { student, attemptId, assessment } = beforeRelease;
      const own = await open(student.session, attemptId).expect(403);
      expect(codeOf(own)).toBe('not_allowed');
      const mine = await student.session.get('/api/me/results').expect(200);
      expect(mine.body.data).toEqual([]);
      for (const path of [
        `/api/classes/${cls.klass.id}/results`,
        `/api/assessments/${assessment.id}/results`,
        `/api/attempts/${attemptId}/result`,
        `/api/classes/${cls.klass.id}/results/export`,
      ]) {
        const response = await student.session.get(path).expect(403);
        expect(codeOf(response)).toBe('not_allowed');
        expect(JSON.stringify(response.body)).not.toContain(questions[0].prompt);
      }
    });
  });
});
