// The answer key while it is edited, and the checks of `validateAnswerKey` of the API
// (plan 005 D5) repeated in the client so that a wrong key is refused before any request.
// The server decides; these messages only save a round trip.
import { AnswerKeyRequest, QuestionType, QuestionVersion } from './api';

export interface OptionRow {
  content: string;
  isCorrect: boolean;
}

/** Holds the fields of every type, so that changing the type of a new question loses nothing. */
export interface AnswerKeyValue {
  options: OptionRow[];
  /** True/false: null until one of the two answers is chosen. */
  correctAnswer: boolean | null;
  acceptedAnswers: string[];
  caseSensitive: boolean;
  normalizeWhitespace: boolean;
}

export interface AnswerKeyErrors {
  /** A message about the key as a whole (number of options, correct marks, …). */
  key?: string;
  /** Messages per option row or accepted-answer row, by index. */
  rows?: Record<number, string>;
}

/** The two types whose key is a list of options with correct marks. */
export type ChoiceType = 'single_choice' | 'multiple_choice';

/** 2 to 10 options for single choice, 2 to 5 for multiple answers (decided 22 Nov 2026, F4). */
export const MAX_OPTIONS: Record<ChoiceType, number> = { single_choice: 10, multiple_choice: 5 };
export const MAX_ANSWERS = 20;
export const OPTION_TEXT_MAX = 5000;
export const ANSWER_MAX = 500;

export function emptyAnswerKey(): AnswerKeyValue {
  return {
    options: [
      { content: '', isCorrect: false },
      { content: '', isCorrect: false },
    ],
    correctAnswer: null,
    acceptedAnswers: [''],
    caseSensitive: false,
    normalizeWhitespace: true,
  };
}

/** The key of a saved version, as the start of a new version (T033). */
export function answerKeyOf(version: QuestionVersion): AnswerKeyValue {
  const base = emptyAnswerKey();
  switch (version.questionType) {
    case 'single_choice':
    case 'multiple_choice':
      return {
        ...base,
        options: version.options.map((o) => ({ content: o.content, isCorrect: o.isCorrect })),
      };
    case 'true_false': {
      const correct = version.options.find((o) => o.isCorrect);
      return { ...base, correctAnswer: correct ? correct.content === 'True' : null };
    }
    case 'fill_blank':
      return {
        ...base,
        acceptedAnswers: version.acceptedAnswers.length > 0 ? [...version.acceptedAnswers] : [''],
        caseSensitive: version.caseSensitive,
        normalizeWhitespace: version.normalizeWhitespace,
      };
  }
}

function hasErrors(errors: AnswerKeyErrors): boolean {
  return Boolean(errors.key) || Object.keys(errors.rows ?? {}).length > 0;
}

function validateOptions(type: ChoiceType, options: OptionRow[]): AnswerKeyErrors {
  const rows: Record<number, string> = {};
  options.forEach((o, i) => {
    const text = o.content.trim();
    if (!text) {
      rows[i] = 'Enter the text of the option.';
    } else if (text.length > OPTION_TEXT_MAX) {
      rows[i] = 'Use at most 5,000 characters.';
    }
  });
  const correct = options.filter((o) => o.isCorrect).length;
  let key: string | undefined;
  if (options.length < 2) {
    key = 'Add at least two options.';
  } else if (options.length > MAX_OPTIONS[type]) {
    key = `Use at most ${MAX_OPTIONS[type]} options.`;
  } else if (type === 'single_choice' && correct !== 1) {
    key = 'Mark exactly one option as correct.';
  } else if (type === 'multiple_choice' && correct === 0) {
    key = 'Mark at least one option as correct.';
  }
  return { key, rows };
}

function validateAcceptedAnswers(answers: string[]): AnswerKeyErrors {
  if (answers.every((a) => a.trim() === '')) {
    return { key: 'Add at least one accepted answer.' };
  }
  const rows: Record<number, string> = {};
  answers.forEach((a, i) => {
    if (a.trim() === '') {
      rows[i] = 'Enter the accepted answer.';
    } else if (a.length > ANSWER_MAX) {
      rows[i] = 'Use at most 500 characters.';
    } else if (answers.indexOf(a) < i) {
      rows[i] = 'This answer is already in the list.';
    }
  });
  const key =
    answers.length > MAX_ANSWERS ? `Use at most ${MAX_ANSWERS} accepted answers.` : undefined;
  return { key, rows };
}

/** Returns the messages of an invalid key, or null when the key may be sent. */
export function validateAnswerKey(
  type: QuestionType,
  value: AnswerKeyValue,
): AnswerKeyErrors | null {
  let errors: AnswerKeyErrors;
  switch (type) {
    case 'single_choice':
    case 'multiple_choice':
      errors = validateOptions(type, value.options);
      break;
    case 'true_false':
      errors = value.correctAnswer === null ? { key: 'Choose the correct answer.' } : {};
      break;
    case 'fill_blank':
      errors = validateAcceptedAnswers(value.acceptedAnswers);
      break;
  }
  return hasErrors(errors) ? errors : null;
}

/**
 * The key kept when the type of a new question changes: single choice keeps no second correct
 * mark of multiple answers, so that its radio buttons show what will be sent.
 */
export function keyForType(type: QuestionType, value: AnswerKeyValue): AnswerKeyValue {
  const correct = value.options.filter((o) => o.isCorrect).length;
  if (type === 'single_choice' && correct > 1) {
    return { ...value, options: value.options.map((o) => ({ ...o, isCorrect: false })) };
  }
  return value;
}

/** Exactly the key fields of the type (contracts/api.md: any other key field is refused). */
export function toAnswerKeyRequest(type: QuestionType, value: AnswerKeyValue): AnswerKeyRequest {
  switch (type) {
    case 'single_choice':
    case 'multiple_choice':
      return {
        options: value.options.map((o) => ({ content: o.content.trim(), isCorrect: o.isCorrect })),
      };
    case 'true_false':
      return { correctAnswer: value.correctAnswer === true };
    case 'fill_blank':
      // Sent as typed: the matching rules are applied when the attempt is marked (feature 008).
      return {
        acceptedAnswers: value.acceptedAnswers,
        caseSensitive: value.caseSensitive,
        normalizeWhitespace: value.normalizeWhitespace,
      };
  }
}
