import { describe, expect, it } from '@jest/globals';
import { toKeyRows, validateAnswerKey } from './answer-key.js';

const options = (count: number, correct: number[] = [1]) =>
  Array.from({ length: count }, (_, index) => ({
    content: `Option ${index + 1}`,
    isCorrect: correct.includes(index + 1),
  }));
const answers = (count: number) => Array.from({ length: count }, (_, index) => `answer ${index}`);

describe('validateAnswerKey', () => {
  describe('single_choice', () => {
    it('AC-005-US2-02 accepts 2 and 10 options with exactly one correct', () => {
      expect(validateAnswerKey('single_choice', { options: options(2) })).toEqual([]);
      expect(validateAnswerKey('single_choice', { options: options(10, [10]) })).toEqual([]);
      const longest = [
        { content: 'x'.repeat(5000), isCorrect: true },
        { content: 'y', isCorrect: false },
      ];
      expect(validateAnswerKey('single_choice', { options: longest })).toEqual([]);
    });

    it.each([
      ['no options', {}],
      ['1 option', { options: options(1) }],
      ['11 options', { options: options(11) }],
      ['no correct option', { options: options(4, []) }],
      ['two correct options', { options: options(4, [1, 2]) }],
      [
        'an empty option text',
        {
          options: [
            { content: '   ', isCorrect: true },
            { content: 'B', isCorrect: false },
          ],
        },
      ],
      [
        'an option text of 5,001 characters',
        {
          options: [
            { content: 'x'.repeat(5001), isCorrect: true },
            { content: 'B', isCorrect: false },
          ],
        },
      ],
      ['correctAnswer present', { options: options(2), correctAnswer: true }],
      ['acceptedAnswers present', { options: options(2), acceptedAnswers: ['a'] }],
      ['caseSensitive present', { options: options(2), caseSensitive: true }],
    ])('AC-005-US2-02 refuses %s', (_name, key) => {
      expect(validateAnswerKey('single_choice', key)).toEqual([expect.any(String)]);
    });

    it('AC-005-US2-02 names the limit in the message', () => {
      expect(validateAnswerKey('single_choice', { options: options(11) })).toEqual([
        'A single-choice question needs 2 to 10 options.',
      ]);
      const long = [
        { content: 'x'.repeat(5001), isCorrect: true },
        { content: 'B', isCorrect: false },
      ];
      expect(validateAnswerKey('single_choice', { options: long })).toEqual([
        'Option 1 is longer than 5,000 characters.',
      ]);
    });
  });

  describe('multiple_choice', () => {
    it('AC-005-US2-13 multiple_choice accepts one correct option, several, and all of them', () => {
      expect(validateAnswerKey('multiple_choice', { options: options(4, [2]) })).toEqual([]);
      expect(validateAnswerKey('multiple_choice', { options: options(4, [1, 2, 4]) })).toEqual([]);
      expect(validateAnswerKey('multiple_choice', { options: options(2, [1, 2]) })).toEqual([]);
      expect(
        validateAnswerKey('multiple_choice', { options: options(5, [1, 2, 3, 4, 5]) }),
      ).toEqual([]);
    });

    it.each([
      ['1 option', { options: options(1) }],
      ['6 options', { options: options(6) }],
      ['11 options', { options: options(11) }],
      ['no correct option', { options: options(4, []) }],
      [
        'an empty option text',
        {
          options: [
            { content: '', isCorrect: true },
            { content: 'B', isCorrect: false },
          ],
        },
      ],
      [
        'an option text of 5,001 characters',
        {
          options: [
            { content: 'x'.repeat(5001), isCorrect: true },
            { content: 'B', isCorrect: false },
          ],
        },
      ],
      ['correctAnswer present', { options: options(2), correctAnswer: false }],
      ['acceptedAnswers present', { options: options(2), acceptedAnswers: ['a'] }],
    ])('AC-005-US2-13 multiple_choice refuses %s', (_name, key) => {
      expect(validateAnswerKey('multiple_choice', key)).toEqual([expect.any(String)]);
    });

    it('AC-005-US2-13 multiple_choice names the limit of 5 options', () => {
      expect(validateAnswerKey('multiple_choice', { options: options(6) })).toEqual([
        'A multiple-answers question needs 2 to 5 options.',
      ]);
    });
  });

  describe('true_false', () => {
    it('AC-005-US2-03 needs correctAnswer and nothing else', () => {
      expect(validateAnswerKey('true_false', { correctAnswer: true })).toEqual([]);
      expect(validateAnswerKey('true_false', { correctAnswer: false })).toEqual([]);
      expect(validateAnswerKey('true_false', {})).toEqual([expect.any(String)]);
      expect(validateAnswerKey('true_false', { correctAnswer: true, options: options(2) })).toEqual(
        [expect.any(String)],
      );
    });
  });

  describe('fill_blank', () => {
    it('AC-005-US2-04 accepts 1 and 20 answers of up to 500 characters with the two rules', () => {
      expect(validateAnswerKey('fill_blank', { acceptedAnswers: ['Scrum'] })).toEqual([]);
      expect(
        validateAnswerKey('fill_blank', {
          acceptedAnswers: answers(20),
          caseSensitive: false,
          normalizeWhitespace: true,
        }),
      ).toEqual([]);
      expect(validateAnswerKey('fill_blank', { acceptedAnswers: ['x'.repeat(500)] })).toEqual([]);
      expect(
        validateAnswerKey('fill_blank', { acceptedAnswers: ['Scrum', 'SCRUM framework'] }),
      ).toEqual([]);
    });

    it.each([
      ['no accepted answer', { acceptedAnswers: [] }],
      ['acceptedAnswers missing', {}],
      ['21 answers', { acceptedAnswers: answers(21) }],
      ['an answer of 501 characters', { acceptedAnswers: ['x'.repeat(501)] }],
      ['an answer of spaces only', { acceptedAnswers: ['scrum', '   '] }],
      ['an empty answer', { acceptedAnswers: [''] }],
      ['the same answer twice', { acceptedAnswers: ['scrum', 'scrum'] }],
      ['options present', { acceptedAnswers: ['a'], options: options(2) }],
      ['correctAnswer present', { acceptedAnswers: ['a'], correctAnswer: true }],
    ])('AC-005-US2-05 refuses %s', (_name, key) => {
      expect(validateAnswerKey('fill_blank', key)).toEqual([expect.any(String)]);
    });
  });
});

describe('toKeyRows', () => {
  it('AC-005-US2-01 numbers the options 1..n in the order given', () => {
    const rows = toKeyRows('single_choice', {
      options: [
        { content: ' Waterfall ', isCorrect: false },
        { content: 'Incremental development', isCorrect: true },
      ],
    });
    expect(rows).toEqual({
      options: [
        { position: 1, content: 'Waterfall', is_correct: false },
        { position: 2, content: 'Incremental development', is_correct: true },
      ],
      acceptedAnswers: [],
      caseSensitive: false,
      normalizeWhitespace: true,
    });
  });

  it('AC-005-US2-12 multiple_choice keeps every ticked option', () => {
    expect(toKeyRows('multiple_choice', { options: options(4, [1, 2, 4]) }).options).toEqual([
      { position: 1, content: 'Option 1', is_correct: true },
      { position: 2, content: 'Option 2', is_correct: true },
      { position: 3, content: 'Option 3', is_correct: false },
      { position: 4, content: 'Option 4', is_correct: true },
    ]);
  });

  it('AC-005-US2-03 true_false gives the options "True" and "False"', () => {
    expect(toKeyRows('true_false', { correctAnswer: false }).options).toEqual([
      { position: 1, content: 'True', is_correct: false },
      { position: 2, content: 'False', is_correct: true },
    ]);
    expect(toKeyRows('true_false', { correctAnswer: true }).options[0].is_correct).toBe(true);
  });

  it('AC-005-US2-04 fill_blank keeps the answers unchanged and the matching rules', () => {
    expect(
      toKeyRows('fill_blank', {
        acceptedAnswers: [' Scrum', 'SCRUM framework'],
        caseSensitive: true,
        normalizeWhitespace: false,
      }),
    ).toEqual({
      options: [],
      acceptedAnswers: [{ answer_text: ' Scrum' }, { answer_text: 'SCRUM framework' }],
      caseSensitive: true,
      normalizeWhitespace: false,
    });
    expect(toKeyRows('fill_blank', { acceptedAnswers: ['a'] })).toMatchObject({
      caseSensitive: false,
      normalizeWhitespace: true,
    });
  });
});
