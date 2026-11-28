import { describe, expect, it } from '@jest/globals';
import { Prisma } from '../generated/prisma/client.js';
import { gradeItem, type Answer, type FrozenKey } from './grading.rules.js';

const mark = (value: string) => new Prisma.Decimal(value);
const answer = (selectedOptionId: string | null, textAnswer: string | null = null): Answer => ({
  selectedOptionId,
  textAnswer,
});

describe('gradeItem: single choice and true/false', () => {
  const key = (questionType: 'single_choice' | 'true_false'): FrozenKey => ({
    questionType,
    correctOptionId: 'correct',
  });

  it.each([
    ['AC-008-US1-01', 'single_choice', 'the correct option', answer('correct'), '2.00'],
    ['AC-008-US1-01', 'single_choice', 'another option', answer('other'), '0.00'],
    ['AC-008-US1-03', 'single_choice', 'no response', undefined, '0.00'],
    ['AC-008-US1-03', 'single_choice', 'a response with both fields null', answer(null), '0.00'],
    ['AC-008-US1-01', 'true_false', 'the correct option', answer('correct'), '2.00'],
    ['AC-008-US1-01', 'true_false', 'the other option', answer('other'), '0.00'],
    ['AC-008-US1-03', 'true_false', 'no response', undefined, '0.00'],
    ['AC-008-US1-03', 'true_false', 'a response with both fields null', answer(null), '0.00'],
  ] as const)('%s %s, %s, gets %s', (_id, type, _case, given, expected) => {
    expect(gradeItem(key(type), given, mark('2.00')).toFixed(2)).toBe(expected);
  });

  it.each(['2.50', '0.25'])(
    'AC-008-US1-04 returns the max mark %s itself as a Decimal, without rounding',
    (value) => {
      const maxMark = mark(value);
      const awarded = gradeItem(key('single_choice'), answer('correct'), maxMark);
      expect(awarded).toBe(maxMark);
      expect(awarded.toFixed(2)).toBe(value);
    },
  );
});

describe('gradeItem: a question type the rules do not know', () => {
  const unknown = { questionType: 'essay', correctOptionId: 'correct' } as unknown as FrozenKey;

  it.each([
    ['a response', answer('correct', 'text')],
    ['a response with both fields null', answer(null)],
    ['no response', undefined],
  ] as const)('plan D2: throws Unsupported question type for %s', (_case, given) => {
    expect(() => gradeItem(unknown, given, mark('1.00'))).toThrow(
      new Error('Unsupported question type essay'),
    );
  });
});
