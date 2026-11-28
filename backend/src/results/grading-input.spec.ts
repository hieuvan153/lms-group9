import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import { createFinalizedAttempt } from '../../test/helpers/factories.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { loadGradingInput } from './grading-input.js';

describe('loadGradingInput', () => {
  const prisma = new PrismaService(new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }));
  const load = (attemptId: string) => prisma.transaction((tx) => loadGradingInput(tx, attemptId));

  beforeAll(() => prisma.$connect());
  afterAll(() => prisma.$disconnect());

  it('AC-008-US1-05 returns one entry per item with its mark, frozen version, key and answer', async () => {
    const { attempt, assessment } = await createFinalizedAttempt(prisma, {
      items: [
        { type: 'single_choice', maxMark: 2.5, key: { correct: [2] }, answer: { option: 2 } },
        { type: 'true_false', maxMark: 0.25, answer: null },
        {
          type: 'fill_blank',
          maxMark: 2,
          key: { accepted: ['Scrum', 'stand-up'], caseSensitive: true, normalizeWhitespace: false },
          answer: { text: ' scrum ' },
        },
        { type: 'single_choice', maxMark: 1 },
      ],
    });
    const [choice, trueFalse, fill, unanswered] = assessment.items;

    const entries = await load(attempt.id);

    expect(entries.map((entry) => entry.maxMark.toFixed(2))).toEqual([
      '2.50',
      '0.25',
      '2.00',
      '1.00',
    ]);
    expect(entries.every((entry) => entry.maxMark instanceof Prisma.Decimal)).toBe(true);
    expect(entries.map((entry) => ({ ...entry, maxMark: undefined }))).toEqual([
      {
        itemId: choice.id,
        versionId: choice.versionId,
        key: { questionType: 'single_choice', correctOptionId: choice.optionIds[1] },
        answer: { selectedOptionId: choice.optionIds[1], textAnswer: null, selectedOptionIds: [] },
      },
      {
        itemId: trueFalse.id,
        versionId: trueFalse.versionId,
        key: { questionType: 'true_false', correctOptionId: trueFalse.optionIds[0] },
        answer: { selectedOptionId: null, textAnswer: null, selectedOptionIds: [] },
      },
      {
        itemId: fill.id,
        versionId: fill.versionId,
        key: {
          questionType: 'fill_blank',
          acceptedAnswers: expect.arrayContaining(['Scrum', 'stand-up']),
          caseSensitive: true,
          normalizeWhitespace: false,
        },
        answer: { selectedOptionId: null, textAnswer: ' scrum ', selectedOptionIds: [] },
      },
      {
        itemId: unanswered.id,
        versionId: unanswered.versionId,
        key: { questionType: 'single_choice', correctOptionId: unanswered.optionIds[0] },
        answer: undefined,
      },
    ]);
  });

  it('AC-008-US1-05 after version 2 is approved and version 1 retired, the entry keeps version 1 and its key', async () => {
    const { attempt, assessment } = await createFinalizedAttempt(prisma, {
      items: [
        {
          type: 'single_choice',
          maxMark: 2,
          key: { correct: [1] },
          newerKey: { correct: [2] },
          answer: { option: 1 },
        },
        {
          type: 'fill_blank',
          maxMark: 1,
          key: { accepted: ['Scrum'] },
          newerKey: { accepted: ['Kanban'], caseSensitive: true },
          answer: { text: 'scrum' },
        },
      ],
    });
    const [choice, fill] = assessment.items;

    const [choiceEntry, fillEntry] = await load(attempt.id);

    expect(choiceEntry).toMatchObject({
      versionId: choice.versionId,
      key: { questionType: 'single_choice', correctOptionId: choice.optionIds[0] },
    });
    expect(fillEntry).toMatchObject({
      versionId: fill.versionId,
      key: {
        questionType: 'fill_blank',
        acceptedAnswers: ['Scrum'],
        caseSensitive: false,
        normalizeWhitespace: true,
      },
    });
    await expect(
      prisma.question_versions.count({
        where: { id: { in: [choice.versionId, fill.versionId] }, status: 'retired' },
      }),
    ).resolves.toBe(2);
  });

  it('AC-008-US4-06 a multiple-answer item carries every correct option of the frozen version and the ticked options', async () => {
    const { attempt, assessment } = await createFinalizedAttempt(prisma, {
      items: [
        {
          type: 'multiple_choice',
          maxMark: 2,
          key: { correct: [1, 3] },
          newerKey: { correct: [2, 4] },
          answer: { options: [3, 1] },
        },
        { type: 'multiple_choice', maxMark: 1, key: { correct: [2] }, answer: { options: [] } },
        { type: 'multiple_choice', maxMark: 1 },
      ],
    });
    const [ticked, none, unanswered] = assessment.items;

    const entries = await load(attempt.id);

    expect(entries.map(({ versionId, key, answer }) => ({ versionId, key, answer }))).toEqual([
      {
        versionId: ticked.versionId,
        key: {
          questionType: 'multiple_choice',
          correctOptionIds: expect.arrayContaining([ticked.optionIds[0], ticked.optionIds[2]]),
        },
        answer: {
          selectedOptionId: null,
          textAnswer: null,
          selectedOptionIds: expect.arrayContaining([ticked.optionIds[0], ticked.optionIds[2]]),
        },
      },
      {
        versionId: none.versionId,
        key: { questionType: 'multiple_choice', correctOptionIds: [none.optionIds[1]] },
        answer: { selectedOptionId: null, textAnswer: null, selectedOptionIds: [] },
      },
      {
        versionId: unanswered.versionId,
        key: { questionType: 'multiple_choice', correctOptionIds: expect.any(Array) },
        answer: undefined,
      },
    ]);
    const [first] = entries;
    expect(first.key).toMatchObject({ correctOptionIds: { length: 2 } });
    expect(first.answer).toMatchObject({ selectedOptionIds: { length: 2 } });
  });
});
