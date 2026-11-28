import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import type { bank_permission } from '../generated/prisma/client.js';
import {
  createBankGrant,
  createCourse,
  createQuestionBank,
  createQuestionVersion,
  createUser,
} from '../../test/helpers/factories.js';
import { BankPolicy } from '../policy/bank-policy.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { QuestionsService } from './questions.service.js';

describe('QuestionsService', () => {
  const prisma = new PrismaService(new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }));
  const questions = new QuestionsService(prisma, new BankPolicy(prisma));
  const page = { page: 1, limit: 20 };
  let adminId: string;
  let bankId: string;
  const people: Record<bank_permission, { id: string; roles: string[] }> = {} as never;

  beforeAll(async () => {
    await prisma.$connect();
    adminId = (await createUser(prisma, { roles: ['ADMIN'] })).id;
    const courseId = (await createCourse(prisma)).id;
    bankId = (await createQuestionBank(prisma, { courseId, createdBy: adminId })).id;
    for (const permission of ['use', 'author', 'manage'] as const) {
      const user = await createUser(prisma, { roles: ['LECTURER'], grantedBy: adminId });
      await createBankGrant(prisma, {
        bankId,
        lecturerId: user.id,
        permission,
        grantedBy: adminId,
      });
      people[permission] = { id: user.id, roles: ['LECTURER'] };
    }
  });
  afterAll(() => prisma.$disconnect());

  it('AC-005-US2-01 AC-005-US2-03 AC-005-US2-04 create stores version 1 of each type as a draft', async () => {
    const author = people.author;
    const single = await questions.create(
      bankId,
      {
        questionType: 'single_choice',
        topic: '',
        prompt: 'Pick one',
        feedback: '',
        options: [
          { content: 'A', isCorrect: true },
          { content: 'B', isCorrect: false },
        ],
      },
      author,
    );
    expect(single).toMatchObject({
      topic: null,
      questionType: 'single_choice',
      versions: [{ versionNo: 1, status: 'draft', feedback: null, author: { id: author.id } }],
    });
    const trueFalse = await questions.create(
      bankId,
      { questionType: 'true_false', prompt: 'True?', correctAnswer: false },
      author,
    );
    expect(trueFalse.versions[0].options.map((option) => option.isCorrect)).toEqual([false, true]);
    const blank = await questions.create(
      bankId,
      { questionType: 'fill_blank', prompt: 'A ____', acceptedAnswers: ['b'], caseSensitive: true },
      author,
    );
    expect(blank.versions[0]).toMatchObject({
      acceptedAnswers: ['b'],
      caseSensitive: true,
      normalizeWhitespace: true,
    });
    await expect(
      questions.create(
        bankId,
        { questionType: 'fill_blank', prompt: 'A', acceptedAnswers: [] },
        author,
      ),
    ).rejects.toMatchObject({ code: 'validation_failed', status: 400 });
    await expect(
      questions.create(
        bankId,
        { questionType: 'true_false', prompt: 'A', correctAnswer: true },
        people.use,
      ),
    ).rejects.toMatchObject({ code: 'not_allowed' });
  });

  it('AC-005-US2-06 AC-005-US2-07 new version: the next number, approved version untouched', async () => {
    const approved = await createQuestionVersion(prisma, {
      bankId,
      authorId: people.author.id,
      type: 'single_choice',
      approvedBy: people.manage.id,
    });
    const before = await questions.get(approved.question_id, people.author);
    const added = await questions.addVersion(
      approved.question_id,
      {
        prompt: 'Changed',
        options: [
          { content: 'C', isCorrect: false },
          { content: 'D', isCorrect: true },
        ],
      },
      people.manage,
    );
    expect(added).toMatchObject({
      versionNo: 2,
      status: 'draft',
      author: { id: people.manage.id },
    });
    const after = await questions.get(approved.question_id, people.author);
    expect(after.versions[1]).toEqual(before.versions[0]);
    await expect(
      questions.addVersion(
        approved.question_id,
        { prompt: 'x', correctAnswer: true },
        people.author,
      ),
    ).rejects.toMatchObject({ code: 'validation_failed' });
    await expect(
      questions.addVersion(approved.question_id, { prompt: 'x', options: [] }, people.use),
    ).rejects.toMatchObject({ code: 'not_allowed' });
    await expect(
      questions.addVersion(randomUUID(), { prompt: 'x', correctAnswer: true }, people.author),
    ).rejects.toMatchObject({ code: 'not_allowed' });
  });

  it('AC-005-US2-09 listForBank and get: use sees approved versions only, author and manage all', async () => {
    const approved = await createQuestionVersion(prisma, {
      bankId,
      authorId: people.author.id,
      type: 'true_false',
      approvedBy: people.manage.id,
    });
    const draft = await createQuestionVersion(prisma, {
      bankId,
      authorId: people.author.id,
      type: 'fill_blank',
    });
    const listedForUse = await questions.listForBank(bankId, people.use, page);
    const useIds = listedForUse.items.map((item) => item.id);
    expect(useIds).toContain(approved.question_id);
    expect(useIds).not.toContain(draft.question_id);
    for (const permission of ['author', 'manage'] as const) {
      const listed = await questions.listForBank(bankId, people[permission], page);
      expect(listed.items.map((item) => item.id)).toEqual(
        expect.arrayContaining([approved.question_id, draft.question_id]),
      );
      await expect(questions.get(draft.question_id, people[permission])).resolves.toMatchObject({
        versions: [{ status: 'draft' }],
      });
    }
    await expect(questions.get(draft.question_id, people.use)).rejects.toMatchObject({
      code: 'not_allowed',
    });
    await expect(questions.get(randomUUID(), people.manage)).rejects.toMatchObject({
      code: 'not_allowed',
    });
    const searched = await questions.listForBank(bankId, people.use, {
      ...page,
      search: approved.prompt.toUpperCase(),
      type: 'true_false',
      hasApproved: 'true',
    });
    expect(searched.items.map((item) => item.id)).toEqual([approved.question_id]);
  });
  it('AC-005-US3-01 AC-005-US3-02 AC-005-US3-04 approve, author refused, not a draft', async () => {
    const draft = await createQuestionVersion(prisma, {
      bankId,
      authorId: people.author.id,
      type: 'single_choice',
    });
    const approved = await questions.approve(draft.id, people.manage);
    expect(approved).toMatchObject({ status: 'approved', reviewer: { id: people.manage.id } });
    expect(approved.reviewedAt).toBeInstanceOf(Date);
    await expect(questions.approve(draft.id, people.manage)).rejects.toMatchObject({
      code: 'question_versions_status_transition',
    });

    const own = await createQuestionVersion(prisma, {
      bankId,
      authorId: people.manage.id,
      type: 'true_false',
    });
    await expect(questions.approve(own.id, people.manage)).rejects.toMatchObject({
      code: 'ck_question_versions_reviewer_not_author',
    });
    const ownApproved = await createQuestionVersion(prisma, {
      bankId,
      authorId: people.manage.id,
      type: 'true_false',
      approvedBy: people.author.id,
    });
    await expect(questions.approve(ownApproved.id, people.manage)).rejects.toMatchObject({
      code: 'question_versions_status_transition',
    });
    await expect(questions.approve(own.id, people.author)).rejects.toMatchObject({
      code: 'not_allowed',
    });
    await expect(questions.approve(randomUUID(), people.manage)).rejects.toMatchObject({
      code: 'not_allowed',
    });
  });
});
