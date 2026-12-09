import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { createTestApp } from '../../test/helpers/app.js';
import {
  createGradingAssessment,
  createQuestionVersionOf,
  createUser,
  type GradingKey,
} from '../../test/helpers/factories.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { gradeItem, type Answer } from './grading.rules.js';
import { effectiveMarkingVersions, loadVersionKey, translateAnswer } from './marking-basis.js';

const MAX = new Prisma.Decimal(2);

/** `translateAnswer` and `loadVersionKey` of feature 010 (T025, T063; plan.md D6). */
describe('marking basis of a regrading (feature 010)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  }, 60_000);
  afterAll(() => app.close());

  /**
   * An assessment of single choice (key: position 1), true/false (1), fill in the blank
   * ("answer") and multiple answers (positions 1 and 2), each with its delivered version 1.
   */
  const build = async () => {
    const assessment = await createGradingAssessment(prisma, {
      items: [
        { type: 'single_choice', maxMark: 2, key: { correct: [1] } },
        { type: 'true_false', maxMark: 2, key: { correct: [1] } },
        {
          type: 'fill_blank',
          maxMark: 2,
          key: { accepted: ['answer'], caseSensitive: false, normalizeWhitespace: true },
        },
        { type: 'multiple_choice', maxMark: 2, key: { correct: [1, 2] } },
      ],
    });
    const author = await createUser(prisma, {
      roles: ['LECTURER'],
      grantedBy: assessment.adminId,
    });
    const reviewer = await createUser(prisma, {
      roles: ['LECTURER'],
      grantedBy: assessment.adminId,
    });
    const [single, , fill, multiple] = assessment.items;
    /** A further approved version of the question of the item at `index`. */
    const further = async (index: number, key: GradingKey) => {
      const { question_id } = await prisma.question_versions.findUniqueOrThrow({
        where: { id: assessment.items[index].versionId },
      });
      return createQuestionVersionOf(prisma, {
        questionId: question_id,
        authorId: author.id,
        approvedBy: reviewer.id,
        key,
      });
    };
    /** A regrade decision as the database sees it (the service writes the same row). */
    const decide = (index: number, from: string, to: string) =>
      prisma.regrade_decisions.create({
        data: {
          assessment_item_id: assessment.items[index].id,
          from_question_version_id: from,
          to_question_version_id: to,
          reason: 'The answer key was wrong.',
          decided_by: author.id,
        },
      });
    return { assessment, single, fill, multiple, further, decide };
  };

  const optionsOf = (versionId: string) =>
    prisma.question_options.findMany({
      where: { question_version_id: versionId },
      orderBy: { position: 'asc' },
      select: { id: true, position: true },
    });
  const byPosition = (options: { id: string; position: number }[]) =>
    [...options].sort((a, b) => a.position - b.position);
  const answer = (part: Partial<NonNullable<Answer>> = {}): Answer => ({
    selectedOptionId: null,
    textAnswer: null,
    selectedOptionIds: [],
    ...part,
  });

  describe('effectiveMarkingVersions', () => {
    it('AC-010-US3-08 without a decision every item maps to its delivered version (no decision)', async () => {
      const f = await build();
      const map = await prisma.$transaction((tx) => effectiveMarkingVersions(tx, f.assessment.id));
      expect(map.size).toBe(4);
      for (const item of f.assessment.items) expect(map.get(item.id)).toBe(item.versionId);
    });

    it('AC-010-US3-08 after one decision the item maps to its to version and the others stay (one decision)', async () => {
      const f = await build();
      const v2 = await f.further(2, { accepted: ['answer', 'stand up'] });
      await f.decide(2, f.fill.versionId, v2.id);

      const map = await prisma.$transaction((tx) => effectiveMarkingVersions(tx, f.assessment.id));

      expect(map.get(f.fill.id)).toBe(v2.id);
      for (const item of f.assessment.items.filter(({ id }) => id !== f.fill.id)) {
        expect(map.get(item.id)).toBe(item.versionId);
      }
    });

    it('AC-010-US3-08 after a second decision v2 to v3 the item maps to v3 (chain)', async () => {
      const f = await build();
      const v2 = await f.further(2, { accepted: ['answer', 'stand up'] });
      const v3 = await f.further(2, { accepted: ['answer', 'stand up', 'standup'] });
      await f.decide(2, f.fill.versionId, v2.id);
      await f.decide(2, v2.id, v3.id);

      const map = await prisma.$transaction((tx) => effectiveMarkingVersions(tx, f.assessment.id));

      expect(map.get(f.fill.id)).toBe(v3.id);
    });
  });

  describe('loadVersionKey', () => {
    it('AC-010-US3-08 a single-choice version gives the correct option and its options with positions (single choice)', async () => {
      const f = await build();
      const v2 = await f.further(0, { correct: [3] });
      const options = await optionsOf(v2.id);

      const loaded = await prisma.$transaction((tx) => loadVersionKey(tx, v2.id));

      expect(loaded.key).toEqual({
        questionType: 'single_choice',
        correctOptionId: options[2].id,
      });
      expect(byPosition(loaded.options)).toEqual(options);
    });

    it('AC-010-US3-08 a fill-in version gives the accepted answers and the two matching flags and no options (fill in)', async () => {
      const f = await build();
      const v2 = await f.further(2, {
        accepted: ['stand up', 'Standup'],
        caseSensitive: true,
        normalizeWhitespace: false,
      });

      const loaded = await prisma.$transaction((tx) => loadVersionKey(tx, v2.id));

      expect(loaded.key).toMatchObject({
        questionType: 'fill_blank',
        caseSensitive: true,
        normalizeWhitespace: false,
      });
      expect([...(loaded.key as { acceptedAnswers: string[] }).acceptedAnswers].sort()).toEqual([
        'Standup',
        'stand up',
      ]);
      expect(loaded.options).toEqual([]);
    });

    it('AC-010-US3-12 a multiple-answer version gives the set of correct option ids and the options (multiple answers)', async () => {
      const f = await build();
      const v2 = await f.further(3, { correct: [1, 3] });
      const options = await optionsOf(v2.id);

      const loaded = await prisma.$transaction((tx) => loadVersionKey(tx, v2.id));

      expect(loaded.key.questionType).toBe('multiple_choice');
      expect([...(loaded.key as { correctOptionIds: string[] }).correctOptionIds].sort()).toEqual(
        [options[0].id, options[2].id].sort(),
      );
      expect(byPosition(loaded.options)).toEqual(options);
    });
  });

  describe('translateAnswer', () => {
    const delivered = [1, 2, 3, 4].map((position) => ({ id: `delivered-${position}`, position }));
    const marking = [1, 2, 3, 4].map((position) => ({ id: `marking-${position}`, position }));

    it('AC-010-US3-04 a choice answer at position 2 of the delivered options becomes the option at position 2 of the marking version (choice)', () => {
      const translated = translateAnswer(
        answer({ selectedOptionId: 'delivered-2' }),
        delivered,
        marking,
      );
      expect(translated).toEqual(answer({ selectedOptionId: 'marking-2' }));
    });

    it('AC-010-US3-04 no selection stays no selection (null)', () => {
      expect(translateAnswer(answer(), delivered, marking)).toEqual(answer());
    });

    it('AC-010-US3-04 a fill-in answer is returned unchanged and a missing answer stays missing (fill in)', () => {
      const typed = answer({ textAnswer: 'stand up' });
      expect(translateAnswer(typed, [], [])).toEqual(typed);
      expect(translateAnswer(undefined, delivered, marking)).toBeUndefined();
    });

    it('AC-010-US3-12 the ticked options at positions 1 and 3 become the options at positions 1 and 3; an empty selection stays empty (multiple answers)', () => {
      const translated = translateAnswer(
        answer({ selectedOptionIds: ['delivered-1', 'delivered-3'] }),
        delivered,
        marking,
      );
      expect([...(translated?.selectedOptionIds ?? [])].sort()).toEqual(['marking-1', 'marking-3']);
      expect(translateAnswer(answer(), delivered, marking)?.selectedOptionIds).toEqual([]);
    });
  });

  describe('through gradeItem of feature 008', () => {
    it('AC-010-US3-04 an answer that is wrong under version 1 is right under a version whose correct option is at another position (choice)', async () => {
      const f = await build();
      const v2 = await f.further(0, { correct: [2] });
      const deliveredOptions = await optionsOf(f.single.versionId);
      const markingOptions = await optionsOf(v2.id);
      const typed = answer({ selectedOptionId: deliveredOptions[1].id });
      const underV1 = await prisma.$transaction((tx) => loadVersionKey(tx, f.single.versionId));
      const underV2 = await prisma.$transaction((tx) => loadVersionKey(tx, v2.id));

      expect(gradeItem(underV1.key, typed, MAX).toFixed(2)).toBe('0.00');
      const translated = translateAnswer(typed, deliveredOptions, markingOptions);
      expect(gradeItem(underV2.key, translated, MAX).toFixed(2)).toBe('2.00');
    });

    it('AC-010-US3-04 a typed answer that only the corrected version accepts gets the full mark (fill in)', async () => {
      const f = await build();
      const v2 = await f.further(2, { accepted: ['answer', 'stand up'] });
      const typed = answer({ textAnswer: 'Stand  up' });
      const underV1 = await prisma.$transaction((tx) => loadVersionKey(tx, f.fill.versionId));
      const underV2 = await prisma.$transaction((tx) => loadVersionKey(tx, v2.id));

      expect(gradeItem(underV1.key, typed, MAX).toFixed(2)).toBe('0.00');
      expect(gradeItem(underV2.key, typed, MAX).toFixed(2)).toBe('2.00');
    });

    it('AC-010-US3-12 a translated selection scores the full mark only when it equals the correct set of the corrected version (multiple answers)', async () => {
      const f = await build();
      const v2 = await f.further(3, { correct: [1, 3] });
      const deliveredOptions = await optionsOf(f.multiple.versionId);
      const markingOptions = await optionsOf(v2.id);
      const underV2 = await prisma.$transaction((tx) => loadVersionKey(tx, v2.id));
      const marked = (positions: number[]) =>
        gradeItem(
          underV2.key,
          translateAnswer(
            answer({
              selectedOptionIds: positions.map((position) => deliveredOptions[position - 1].id),
            }),
            deliveredOptions,
            markingOptions,
          ),
          MAX,
        ).toFixed(2);

      expect(marked([1, 3])).toBe('2.00'); // exact set
      expect(marked([1])).toBe('0.00'); // a subset
      expect(marked([1, 2, 3])).toBe('0.00'); // a superset
      expect(marked([1, 2])).toBe('0.00'); // the set of version 1
      expect(marked([])).toBe('0.00'); // empty
    });
  });
});
