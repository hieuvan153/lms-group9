import { describe, expect, it } from '@jest/globals';
import { Prisma } from '../generated/prisma/client.js';
import {
  gradeItem,
  matchesAccepted,
  normalizeAnswer,
  type Answer,
  type FrozenKey,
} from './grading.rules.js';

const mark = (value: string) => new Prisma.Decimal(value);
const answer = (
  selectedOptionId: string | null,
  textAnswer: string | null = null,
  selectedOptionIds: string[] = [],
): Answer => ({ selectedOptionId, textAnswer, selectedOptionIds });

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

interface Rules {
  caseSensitive: boolean;
  normalizeWhitespace: boolean;
}
/** The four combinations of the two rules, in this order in every row below. */
const RULES: Rules[] = [
  { caseSensitive: false, normalizeWhitespace: true },
  { caseSensitive: true, normalizeWhitespace: true },
  { caseSensitive: false, normalizeWhitespace: false },
  { caseSensitive: true, normalizeWhitespace: false },
];
const label = (rules: Rules) =>
  `match case ${rules.caseSensitive ? 'on' : 'off'}, ignore extra spaces ${rules.normalizeWhitespace ? 'on' : 'off'}`;

/** The same visible text, precomposed and with combining marks (two keyboards). */
const HANOI_NFC = 'H\u00e0 N\u1ed9i';
const HANOI_NFD = HANOI_NFC.normalize('NFD');

/** One case per combination of the rules: [criterion, typed text, match under RULES[0..3]]. */
const matrix = (accepted: string[], rows: [string, string, boolean[]][]) =>
  rows.flatMap(([id, typed, matches]) =>
    RULES.map((rules, index) => ({
      id,
      accepted,
      typed,
      shown: JSON.stringify(typed),
      rules,
      label: label(rules),
      expected: matches[index],
    })),
  );

describe('matchesAccepted', () => {
  it.each([
    ...matrix(
      ['Scrum'],
      [
        ['AC-008-US2-02', 'Scrum', [true, true, true, true]],
        ['AC-008-US2-02', 'scrum', [true, false, true, false]],
        ['AC-008-US2-02', 'SCRUM', [true, false, true, false]],
        ['AC-008-US2-03', ' Scrum', [true, true, false, false]],
        ['AC-008-US2-03', 'Scrum ', [true, true, false, false]],
        ['AC-008-US2-01', '  scrum  ', [true, false, false, false]],
        ['AC-008-US2-05', 'Scrum master', [false, false, false, false]],
        ['AC-008-US2-06', '', [false, false, false, false]],
        ['AC-008-US2-06', '   ', [false, false, false, false]],
      ],
    ),
    ...matrix(
      ['daily scrum'],
      [
        ['AC-008-US2-03', 'daily scrum', [true, true, true, true]],
        ['AC-008-US2-03', 'daily    scrum', [true, true, false, false]],
        ['AC-008-US2-03', ' daily scrum', [true, true, false, false]],
        ['AC-008-US2-03', 'daily\tscrum', [true, true, false, false]],
        ['AC-008-US2-03', 'daily\nscrum', [true, true, false, false]],
        ['AC-008-US2-03', 'dailyscrum', [false, false, false, false]],
      ],
    ),
    ...matrix(
      ['stand-up', 'standup'],
      [
        ['AC-008-US2-04', 'stand-up', [true, true, true, true]],
        ['AC-008-US2-04', 'Standup', [true, false, true, false]],
        ['AC-008-US2-04', 'stand up', [false, false, false, false]],
      ],
    ),
    ...matrix(
      [HANOI_NFC],
      [
        ['AC-008-US2-07', HANOI_NFC, [true, true, true, true]],
        ['AC-008-US2-07', HANOI_NFD, [true, true, true, true]],
        ['AC-008-US2-07', 'Ha Noi', [false, false, false, false]],
      ],
    ),
    ...matrix(
      [HANOI_NFD],
      [['AC-008-US2-07', HANOI_NFC.toLowerCase(), [true, false, true, false]]],
    ),
  ])('$id $shown for $accepted, $label: $expected', ({ typed, accepted, rules, expected }) => {
    expect(
      matchesAccepted(typed, { questionType: 'fill_blank', acceptedAnswers: accepted, ...rules }),
    ).toBe(expected);
  });
});

describe('normalizeAnswer', () => {
  it.each([
    ['AC-008-US2-03', '  Daily\t\n Scrum ', RULES[0], 'daily scrum'],
    ['AC-008-US2-03', '  Daily\t\n Scrum ', RULES[3], '  Daily\t\n Scrum '],
    ['AC-008-US2-02', 'SCRUM', RULES[2], 'scrum'],
    ['AC-008-US2-07', HANOI_NFD, RULES[3], HANOI_NFC],
  ] as const)('%s %j with %j gives %j', (_id, text, rules, expected) => {
    expect(normalizeAnswer(text, rules)).toBe(expected);
  });
});

describe('gradeItem: fill in the blank', () => {
  const key: FrozenKey = {
    questionType: 'fill_blank',
    acceptedAnswers: ['Scrum'],
    caseSensitive: false,
    normalizeWhitespace: true,
  };

  it.each([
    ['AC-008-US2-01', 'a matching text', answer(null, '  scrum '), '2.50'],
    [
      'AC-008-US2-05',
      'a text that matches no accepted answer',
      answer(null, 'Scrum master'),
      '0.00',
    ],
    ['AC-008-US2-06', 'a text of spaces only', answer(null, '   '), '0.00'],
    ['AC-008-US1-03', 'a response without text', answer(null), '0.00'],
    ['AC-008-US1-03', 'no response', undefined, '0.00'],
  ] as const)('%s %s gets %s', (_id, _case, given, expected) => {
    expect(gradeItem(key, given, mark('2.50')).toFixed(2)).toBe(expected);
  });
});

describe('gradeItem: multiple answers, all or nothing', () => {
  const key = (...correctOptionIds: string[]): FrozenKey => ({
    questionType: 'multiple_choice',
    correctOptionIds,
  });
  const ticked = (...ids: string[]) => answer(null, null, ids);

  it.each([
    ['AC-008-US4-01', '{A, C}', '2.00', key('A', 'C'), ticked('A', 'C')],
    ['AC-008-US4-01', '{C, A}', '2.00', key('A', 'C'), ticked('C', 'A')],
    ['AC-008-US4-02', '{A}', '0.00', key('A', 'C'), ticked('A')],
    ['AC-008-US4-03', '{A, C, D}', '0.00', key('A', 'C'), ticked('A', 'C', 'D')],
    ['AC-008-US4-03', '{B, D}', '0.00', key('A', 'C'), ticked('B', 'D')],
    ['AC-008-US4-03', 'every option', '0.00', key('A', 'C'), ticked('A', 'B', 'C', 'D')],
    ['AC-008-US4-04', 'nothing ticked', '0.00', key('A', 'C'), ticked()],
    ['AC-008-US4-04', 'no response', '0.00', key('A', 'C'), undefined],
    ['AC-008-US4-05', 'one correct option {A}', '2.00', key('A'), ticked('A')],
    ['AC-008-US4-05', 'one correct option, {A, B}', '0.00', key('A'), ticked('A', 'B')],
  ] as const)('%s %s gets %s', (_id, _case, expected, frozen, given) => {
    expect(gradeItem(frozen, given, mark('2.00')).toFixed(2)).toBe(expected);
  });

  it('AC-008-US4-01 returns the max mark 2.50 itself as a Decimal', () => {
    const maxMark = mark('2.50');
    expect(gradeItem(key('A', 'C'), ticked('C', 'A'), maxMark)).toBe(maxMark);
  });
});
