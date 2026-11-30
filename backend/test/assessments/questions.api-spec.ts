import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { createQuestionBank, createQuestionVersion } from '../helpers/factories.js';
import { codeOf, createBankScenario } from './helpers.js';

type Scenario = Awaited<ReturnType<typeof createBankScenario>>;
interface OptionBody {
  position: number;
  content: string;
  isCorrect: boolean;
}
interface VersionBody {
  id: string;
  versionNo: number;
  status: string;
  prompt: string;
  options: OptionBody[];
}
interface SummaryBody {
  id: string;
  versionCount: number;
  latestVersion: { id: string; versionNo: number; status: string; promptPreview: string };
  latestApprovedVersion: { id: string } | null;
}

const singleChoice = {
  topic: 'Process models',
  questionType: 'single_choice',
  prompt: 'Which process model delivers the system in a series of increments?',
  options: [
    { content: 'Waterfall', isCorrect: false },
    { content: 'Incremental development', isCorrect: true },
    { content: 'Big-bang integration', isCorrect: false },
    { content: 'Code-and-fix', isCorrect: false },
  ],
};

describe('questions and versions (US-3.2, feature 005)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: SignedIn;
  let scenario: Scenario;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    admin = await loginAs(app, 'admin@lms.test');
    scenario = await createBankScenario(app, prisma, admin);
  });
  afterAll(() => app.close());

  const questionsOf = (bankId: string) => `/api/question-banks/${bankId}/questions`;
  const createAs = (session: SignedIn, body: object, bankId = scenario.bank.id) =>
    session.post(questionsOf(bankId), body);
  const versionCount = (questionId: string) =>
    prisma.question_versions.count({ where: { question_id: questionId } });
  const newBank = () =>
    createQuestionBank(prisma, { courseId: scenario.course.id, createdBy: admin.user.id });

  it('AC-005-US2-02 malformed option elements are validation errors on create and add-version, with no writes', async () => {
    const { session } = scenario.author;
    const created = await createAs(session, singleChoice).expect(201);
    const questionId = created.body.data.id as string;
    const before = await prisma.questions.count({ where: { bank_id: scenario.bank.id } });
    for (const options of [
      [[], []],
      [singleChoice.options[0], []],
      [null, []],
    ]) {
      const create = await createAs(session, { ...singleChoice, options }).expect(400);
      expect(codeOf(create)).toBe('validation_failed');
      const version = await session
        .post(`/api/questions/${questionId}/versions`, { prompt: 'Changed', options })
        .expect(400);
      expect(codeOf(version)).toBe('validation_failed');
    }
    expect(await prisma.questions.count({ where: { bank_id: scenario.bank.id } })).toBe(before);
    expect(await versionCount(questionId)).toBe(1);
  });

  describe('create', () => {
    it('AC-005-US2-01 single_choice: version 1 is a draft written by the lecturer', async () => {
      const { author } = scenario;
      const created = await createAs(author.session, singleChoice).expect(201);
      expect(created.body.data).toMatchObject({
        bankId: scenario.bank.id,
        topic: 'Process models',
        questionType: 'single_choice',
        archivedAt: null,
        versions: [
          {
            versionNo: 1,
            status: 'draft',
            questionType: 'single_choice',
            prompt: singleChoice.prompt,
            feedback: null,
            acceptedAnswers: [],
            author: { id: author.user.id, fullName: 'Test user' },
            reviewer: null,
            reviewedAt: null,
          },
        ],
      });
      const [version] = created.body.data.versions as VersionBody[];
      expect(version.options).toEqual(
        singleChoice.options.map((option, index) => ({
          id: expect.any(String),
          position: index + 1,
          ...option,
        })),
      );
    });

    it('AC-005-US2-03 true_false: the options "True" and "False" with "True" correct', async () => {
      const created = await createAs(scenario.author.session, {
        questionType: 'true_false',
        prompt: 'In Scrum, the Product Owner orders the product backlog.',
        correctAnswer: true,
      }).expect(201);
      const [version] = created.body.data.versions as VersionBody[];
      expect(version.options.map(({ content, isCorrect }) => [content, isCorrect])).toEqual([
        ['True', true],
        ['False', false],
      ]);
      expect(created.body.data.topic).toBeNull();
    });

    it('AC-005-US2-04 fill_blank: both accepted answers and both rules are stored', async () => {
      const created = await createAs(scenario.manage.session, {
        topic: 'Scrum',
        questionType: 'fill_blank',
        prompt: 'The Scrum event held every working day is the daily ____.',
        feedback: 'Also called the stand-up.',
        acceptedAnswers: ['Scrum', 'SCRUM framework'],
        caseSensitive: false,
        normalizeWhitespace: true,
      }).expect(201);
      expect(created.body.data.versions[0]).toMatchObject({
        options: [],
        acceptedAnswers: ['Scrum', 'SCRUM framework'],
        caseSensitive: false,
        normalizeWhitespace: true,
        feedback: 'Also called the stand-up.',
      });
    });

    it('AC-005-US2-12 multiple_choice: version 1 is a draft with four options and two correct marks', async () => {
      const created = await createAs(scenario.author.session, {
        topic: 'Scrum',
        questionType: 'multiple_choice',
        prompt: 'Which of these are Scrum events?',
        options: [
          { content: 'Sprint planning', isCorrect: true },
          { content: 'Code freeze', isCorrect: false },
          { content: 'Sprint review', isCorrect: true },
          { content: 'Release party', isCorrect: false },
        ],
      }).expect(201);
      expect(created.body.data).toMatchObject({
        questionType: 'multiple_choice',
        versions: [{ versionNo: 1, status: 'draft', questionType: 'multiple_choice' }],
      });
      const [version] = created.body.data.versions as VersionBody[];
      expect(version.options.map(({ content, isCorrect }) => [content, isCorrect])).toEqual([
        ['Sprint planning', true],
        ['Code freeze', false],
        ['Sprint review', true],
        ['Release party', false],
      ]);
    });

    it('AC-005-US2-02 AC-005-US2-05 400: an invalid key is refused with the reason and nothing is stored', async () => {
      const bank = await newBank();
      const author = await scenario.lecturer('author', bank.id);
      const invalid = [
        { ...singleChoice, options: singleChoice.options.slice(0, 1) },
        { ...singleChoice, options: singleChoice.options.map((o) => ({ ...o, isCorrect: false })) },
        { ...singleChoice, options: singleChoice.options.map((o) => ({ ...o, isCorrect: true })) },
        { questionType: 'fill_blank', prompt: 'Blank ____', acceptedAnswers: [] },
        { questionType: 'fill_blank', prompt: 'Blank ____', acceptedAnswers: ['a', 'a'] },
        { questionType: 'fill_blank', prompt: 'Blank ____', acceptedAnswers: ['  '] },
        { questionType: 'true_false', prompt: 'True?' },
        { questionType: 'true_false', prompt: 'True?', correctAnswer: true, options: [] },
      ];
      for (const body of invalid) {
        const refused = await createAs(author.session, body, bank.id).expect(400);
        expect(refused.body.error.code).toBe('validation_failed');
        expect(refused.body.error.message).not.toBe('');
      }
      const twoCorrect = await createAs(
        author.session,
        { ...singleChoice, options: singleChoice.options.map((o) => ({ ...o, isCorrect: true })) },
        bank.id,
      );
      expect(twoCorrect.body.error.message).toBe('Mark exactly one option as correct.');
      expect(await prisma.questions.count({ where: { bank_id: bank.id } })).toBe(0);
    });

    it('AC-005-US2-13 multiple_choice 400: fewer than two options, more than five or no correct option; nothing is stored', async () => {
      const bank = await newBank();
      const author = await scenario.lecturer('author', bank.id);
      const option = (index: number, isCorrect: boolean) => ({ content: `O${index}`, isCorrect });
      for (const options of [
        [option(1, true)],
        [1, 2, 3, 4, 5, 6].map((index) => option(index, true)),
        [option(1, false), option(2, false), option(3, false)],
      ]) {
        const refused = await createAs(
          author.session,
          { questionType: 'multiple_choice', prompt: 'Pick', options },
          bank.id,
        ).expect(400);
        expect(codeOf(refused)).toBe('validation_failed');
      }
      expect(await prisma.questions.count({ where: { bank_id: bank.id } })).toBe(0);
      for (const options of [
        [option(1, true), option(2, false)],
        [1, 2, 3, 4, 5].map((index) => option(index, true)),
      ]) {
        await createAs(
          author.session,
          { questionType: 'multiple_choice', prompt: 'Pick', options },
          bank.id,
        ).expect(201);
      }
    });

    it('refuses an unknown type, fields that are not allowed and texts over the limits', async () => {
      const { session } = scenario.author;
      for (const body of [
        { ...singleChoice, questionType: 'essay' },
        { ...singleChoice, unexpected: true },
        {
          ...singleChoice,
          options: [{ content: 'A', isCorrect: true, extra: 1 }, singleChoice.options[0]],
        },
        { ...singleChoice, prompt: '   ' },
        { ...singleChoice, prompt: 'x'.repeat(5001) },
        { ...singleChoice, feedback: 'x'.repeat(5001) },
        { ...singleChoice, topic: 'x'.repeat(151) },
        { ...singleChoice, prompt: 'a\u0000b' },
      ]) {
        expect(codeOf(await createAs(session, body).expect(400))).toBe('validation_failed');
      }
      await createAs(session, {
        ...singleChoice,
        topic: 'x'.repeat(150),
        prompt: 'x'.repeat(5000),
        feedback: 'y'.repeat(5000),
      }).expect(201);
    });
  });

  describe('versions', () => {
    it('AC-005-US2-06 new version: version 2 is a draft with the new content and version 1 is unchanged', async () => {
      const created = await createAs(scenario.author.session, singleChoice).expect(201);
      const questionId = created.body.data.id as string;
      const changed = {
        prompt: 'Which process model delivers the system in small increments?',
        options: singleChoice.options.map((option, index) =>
          index === 3 ? { ...option, content: 'Spiral model' } : option,
        ),
      };
      const saved = await scenario.manage.session
        .post(`/api/questions/${questionId}/versions`, changed)
        .expect(201);
      expect(saved.body.data).toMatchObject({
        versionNo: 2,
        status: 'draft',
        questionType: 'single_choice',
        prompt: changed.prompt,
        author: { id: scenario.manage.user.id },
      });
      const question = await scenario.author.session
        .get(`/api/questions/${questionId}`)
        .expect(200);
      const [second, first] = question.body.data.versions as VersionBody[];
      expect(second.versionNo).toBe(2);
      expect(first).toEqual(created.body.data.versions[0]);
    });

    it('AC-005-US2-07 approved untouched: a new version of an approved question leaves version 1 approved', async () => {
      const approved = await createQuestionVersion(prisma, {
        bankId: scenario.bank.id,
        authorId: scenario.author.user.id,
        type: 'single_choice',
        approvedBy: scenario.manage.user.id,
      });
      const before = await scenario.author.session
        .get(`/api/questions/${approved.question_id}`)
        .expect(200);
      await scenario.author.session
        .post(`/api/questions/${approved.question_id}/versions`, {
          prompt: 'Edited prompt',
          options: [
            { content: 'A', isCorrect: true },
            { content: 'B', isCorrect: false },
          ],
        })
        .expect(201)
        .expect(({ body }) => expect(body.data).toMatchObject({ versionNo: 2, status: 'draft' }));
      const after = await scenario.author.session
        .get(`/api/questions/${approved.question_id}`)
        .expect(200);
      expect(after.body.data.versions[1]).toEqual(before.body.data.versions[0]);
      expect(after.body.data.versions[1]).toMatchObject({ status: 'approved' });
    });

    it('AC-005-US2-11 AC-005-US2-14 type of new version: the type of version 1 is kept and cannot be sent', async () => {
      const created = await createAs(scenario.author.session, {
        questionType: 'true_false',
        prompt: 'A sprint can be extended.',
        correctAnswer: false,
      }).expect(201);
      const id = created.body.data.id as string;
      const path = `/api/questions/${id}/versions`;
      const withType = await scenario.author.session
        .post(path, { prompt: 'Changed', questionType: 'single_choice', correctAnswer: true })
        .expect(400);
      expect(codeOf(withType)).toBe('validation_failed');
      // The key of another type is checked against the type of version 1.
      await scenario.author.session
        .post(path, { prompt: 'Changed', options: singleChoice.options })
        .expect(400);
      const saved = await scenario.author.session
        .post(path, { prompt: 'Changed', correctAnswer: true })
        .expect(201);
      expect(saved.body.data).toMatchObject({ versionNo: 2, questionType: 'true_false' });
      expect(await versionCount(id)).toBe(2);
    });

    it('AC-005-US2-11 multiple_choice: a new version keeps the type', async () => {
      const version = await createQuestionVersion(prisma, {
        bankId: scenario.bank.id,
        authorId: scenario.author.user.id,
        type: 'multiple_choice',
      });
      const saved = await scenario.author.session
        .post(`/api/questions/${version.question_id}/versions`, {
          prompt: 'Which are Scrum events?',
          options: [
            { content: 'Sprint planning', isCorrect: true },
            { content: 'Release freeze', isCorrect: false },
            { content: 'Daily Scrum', isCorrect: true },
          ],
        })
        .expect(201);
      expect(saved.body.data).toMatchObject({ versionNo: 2, questionType: 'multiple_choice' });
      expect((saved.body.data as VersionBody).options.filter((o) => o.isCorrect)).toHaveLength(2);
    });

    it('AC-005-US2-10 uq_question_versions_no: of two saves at the same moment one is stored, the other is told to reload', async () => {
      const version = await createQuestionVersion(prisma, {
        bankId: scenario.bank.id,
        authorId: scenario.author.user.id,
        type: 'single_choice',
      });
      const body = { prompt: 'Saved twice', options: singleChoice.options };
      const path = `/api/questions/${version.question_id}/versions`;
      // Holding the option table makes both saves read "highest version 1" before either commits.
      const results = await prisma.$transaction(
        async (tx) => {
          await tx.$executeRaw`LOCK TABLE question_options IN ACCESS EXCLUSIVE MODE`;
          const saves = Promise.all([
            scenario.author.session.post(path, body),
            scenario.manage.session.post(path, body),
          ]);
          await waitForBlockedStatements(prisma, 2);
          return { saves };
        },
        { timeout: 15000 },
      );
      const responses = await results.saves;
      expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
      const refused = responses.find((response) => response.status === 409)!;
      expect(refused.body.error).toEqual({
        code: 'uq_question_versions_no',
        message: 'Another version of this question was just saved. Reload and try again.',
      });
      expect(await versionCount(version.question_id)).toBe(2);
    });
  });

  describe('who may write and read', () => {
    it('AC-005-US2-08 use 403: a lecturer with use, without a grant or a student cannot create or save a version', async () => {
      const version = await createQuestionVersion(prisma, {
        bankId: scenario.bank.id,
        authorId: scenario.author.user.id,
        type: 'single_choice',
        approvedBy: scenario.manage.user.id,
      });
      for (const person of [scenario.use, scenario.outsider, scenario.student]) {
        expect(codeOf(await createAs(person.session, singleChoice).expect(403))).toBe(
          'not_allowed',
        );
        await person.session
          .post(`/api/questions/${version.question_id}/versions`, {
            prompt: 'Changed',
            options: singleChoice.options,
          })
          .expect(403);
      }
      expect(await versionCount(version.question_id)).toBe(1);
      await createAs(scenario.author.session, singleChoice, randomUUID()).expect(403);
      await scenario.author.session
        .post(`/api/questions/${randomUUID()}/versions`, { prompt: 'x', correctAnswer: true })
        .expect(403);
    });

    it('AC-005-US2-09 use visibility: only questions with an approved version and only their approved versions', async () => {
      const bank = await newBank();
      const [author, manage, use] = [
        await scenario.lecturer('author', bank.id),
        await scenario.lecturer('manage', bank.id),
        await scenario.lecturer('use', bank.id),
      ];
      const approved = await createQuestionVersion(prisma, {
        bankId: bank.id,
        authorId: author.user.id,
        type: 'true_false',
        approvedBy: manage.user.id,
      });
      await author.session
        .post(`/api/questions/${approved.question_id}/versions`, {
          prompt: 'Draft of version 2',
          correctAnswer: false,
        })
        .expect(201);
      const draftOnly = await createQuestionVersion(prisma, {
        bankId: bank.id,
        authorId: author.user.id,
        type: 'fill_blank',
      });

      const forUse = await use.session.get(questionsOf(bank.id)).expect(200);
      expect(forUse.body.meta).toEqual({ total: 1, page: 1, limit: 20 });
      expect(forUse.body.data).toEqual([
        {
          id: approved.question_id,
          topic: approved.questions.topic,
          questionType: 'true_false',
          archivedAt: null,
          versionCount: 1,
          latestVersion: {
            id: approved.id,
            versionNo: 1,
            status: 'approved',
            promptPreview: approved.prompt,
          },
          latestApprovedVersion: {
            id: approved.id,
            versionNo: 1,
            promptPreview: approved.prompt,
          },
        },
      ]);
      const read = await use.session.get(`/api/questions/${approved.question_id}`).expect(200);
      expect((read.body.data.versions as VersionBody[]).map((v) => v.versionNo)).toEqual([1]);
      expect(read.body.data.versions[0].options).toHaveLength(2);
      await use.session.get(`/api/questions/${draftOnly.question_id}`).expect(403);

      const forAuthor = await author.session.get(questionsOf(bank.id)).expect(200);
      const rows = forAuthor.body.data as SummaryBody[];
      expect(rows.map((row) => row.id)).toEqual([draftOnly.question_id, approved.question_id]);
      expect(rows[1]).toMatchObject({
        versionCount: 2,
        latestVersion: { versionNo: 2, status: 'draft', promptPreview: 'Draft of version 2' },
        latestApprovedVersion: { id: approved.id },
      });
      expect(rows[0].latestApprovedVersion).toBeNull();
      const full = await author.session.get(`/api/questions/${approved.question_id}`).expect(200);
      expect((full.body.data.versions as VersionBody[]).map((v) => v.versionNo)).toEqual([2, 1]);
    });

    it('AC-005-US1-04 AC-005-US1-09 403: no grant, a student, an Admin and an unknown id get the same answer', async () => {
      const version = await createQuestionVersion(prisma, {
        bankId: scenario.bank.id,
        authorId: scenario.author.user.id,
        type: 'single_choice',
        approvedBy: scenario.manage.user.id,
      });
      const unknown = await scenario.outsider.session.get(`/api/questions/${randomUUID()}`);
      for (const session of [scenario.outsider.session, scenario.student.session, admin]) {
        const list = await session.get(questionsOf(scenario.bank.id)).expect(403);
        const question = await session.get(`/api/questions/${version.question_id}`).expect(403);
        expect(list.body).toEqual(unknown.body);
        expect(question.body).toEqual(unknown.body);
      }
      await scenario.outsider.session.get(questionsOf(randomUUID())).expect(403);
      await scenario.author.session.get('/api/questions/not-a-uuid').expect(403);
    });
  });

  describe('filters', () => {
    it('filters search (topic and newest prompt), type and hasApproved', async () => {
      const bank = await newBank();
      const [author, manage] = [
        await scenario.lecturer('author', bank.id),
        await scenario.lecturer('manage', bank.id),
      ];
      const make = (body: object) => createAs(author.session, body, bank.id).expect(201);
      const uml = await make({ ...singleChoice, topic: 'UML diagrams', prompt: 'Pick one 50%' });
      const blank = await make({
        topic: 'Testing',
        questionType: 'fill_blank',
        prompt: 'A unit ____ checks one function.',
        acceptedAnswers: ['test'],
      });
      const choice = await make({
        topic: 'Scrum',
        questionType: 'multiple_choice',
        prompt: 'Which events?',
        options: [
          { content: 'A', isCorrect: true },
          { content: 'B', isCorrect: true },
        ],
      });
      await author.session
        .post(`/api/questions/${choice.body.data.id}/versions`, {
          prompt: 'Which Scrum events exist?',
          options: [
            { content: 'A', isCorrect: true },
            { content: 'B', isCorrect: false },
          ],
        })
        .expect(201);
      await prisma.$executeRaw`
        UPDATE question_versions
           SET status = 'approved', reviewed_by = ${manage.user.id}::uuid, reviewed_at = now()
         WHERE id = ${uml.body.data.versions[0].id}::uuid`;

      const ids = async (query: string) =>
        (
          (await author.session.get(`${questionsOf(bank.id)}?${query}`).expect(200)).body
            .data as SummaryBody[]
        ).map((row) => row.id);
      expect(await ids('search=uml')).toEqual([uml.body.data.id]);
      expect(await ids('search=UNIT')).toEqual([blank.body.data.id]);
      expect(await ids('search=scrum%20events')).toEqual([choice.body.data.id]);
      expect(await ids('search=which%20events')).toEqual([]);
      expect(await ids('search=50%25')).toEqual([uml.body.data.id]);
      expect(await ids('search=%25')).toEqual([uml.body.data.id]);
      expect(await ids('type=fill_blank')).toEqual([blank.body.data.id]);
      expect(await ids('type=multiple_choice')).toEqual([choice.body.data.id]);
      expect(await ids('hasApproved=true')).toEqual([uml.body.data.id]);
      expect(await ids('hasApproved=false')).toEqual([choice.body.data.id, blank.body.data.id]);
      expect(await ids('limit=1&page=2')).toEqual([blank.body.data.id]);
      const farPage = await author.session.get(`${questionsOf(bank.id)}?page=99999999999`);
      expect(farPage.status).toBe(200);
      expect(farPage.body).toMatchObject({ data: [], meta: { total: 3, page: 99999999999 } });
      expect(
        codeOf(await author.session.get(`${questionsOf(bank.id)}?search=a%00b`).expect(400)),
      ).toBe('validation_failed');
      for (const query of ['type=essay', 'hasApproved=yes', 'archived=maybe', 'limit=101']) {
        await author.session.get(`${questionsOf(bank.id)}?${query}`).expect(400);
      }
    });
  });
});

/** Waits until `count` statements of the test database wait for a lock. */
async function waitForBlockedStatements(prisma: PrismaService, count: number) {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const [{ blocked }] = await prisma.$queryRaw<{ blocked: number }[]>`
      SELECT count(*)::int AS blocked FROM pg_stat_activity
       WHERE datname = current_database() AND wait_event_type = 'Lock'`;
    if (blocked >= count) return;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error(`Expected ${count} blocked statements.`);
}
