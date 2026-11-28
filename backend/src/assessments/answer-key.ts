/*
 * The answer key of a version, checked when the version is saved (plan.md D5). The database
 * checks the key again only at approval (rule question_versions_answer_key).
 */
import type { question_type } from '../generated/prisma/client.js';

export interface AnswerKeyInput {
  options?: readonly { content: string; isCorrect: boolean }[];
  correctAnswer?: boolean;
  acceptedAnswers?: readonly string[];
  caseSensitive?: boolean;
  normalizeWhitespace?: boolean;
}

export interface KeyRows {
  options: { position: number; content: string; is_correct: boolean }[];
  acceptedAnswers: { answer_text: string }[];
  caseSensitive: boolean;
  normalizeWhitespace: boolean;
}

const LABEL: Readonly<Record<question_type, string>> = {
  single_choice: 'single-choice',
  multiple_choice: 'multiple-answers',
  true_false: 'true/false',
  fill_blank: 'fill-in-the-blank',
};
const FIELDS: Readonly<Record<question_type, readonly (keyof AnswerKeyInput)[]>> = {
  single_choice: ['options'],
  multiple_choice: ['options'],
  true_false: ['correctAnswer'],
  fill_blank: ['acceptedAnswers', 'caseSensitive', 'normalizeWhitespace'],
};
const KEY_FIELDS = [
  'options',
  'correctAnswer',
  'acceptedAnswers',
  'caseSensitive',
  'normalizeWhitespace',
] as const;
const MAX_OPTIONS: Readonly<Record<'single_choice' | 'multiple_choice', number>> = {
  single_choice: 10,
  multiple_choice: 5,
};
const MAX_OPTION_LENGTH = 5000;
const MAX_ANSWERS = 20;
const MAX_ANSWER_LENGTH = 500;

/** Length in characters as PostgreSQL counts them (code points, not UTF-16 units). */
const lengthOf = (text: string) => [...text].length;

function optionMessages(
  type: 'single_choice' | 'multiple_choice',
  options: AnswerKeyInput['options'],
): string[] {
  const max = MAX_OPTIONS[type];
  if (!options || options.length < 2 || options.length > max) {
    return [`A ${LABEL[type]} question needs 2 to ${max} options.`];
  }
  const messages = options.flatMap(({ content }, index) => {
    const length = lengthOf(content.trim());
    if (length === 0) return [`Option ${index + 1} needs a text.`];
    if (length > MAX_OPTION_LENGTH) return [`Option ${index + 1} is longer than 5,000 characters.`];
    return [];
  });
  const correct = options.filter((option) => option.isCorrect).length;
  if (type === 'single_choice' && correct !== 1) {
    messages.push('Mark exactly one option as correct.');
  }
  if (type === 'multiple_choice' && correct < 1) {
    messages.push('Mark at least one option as correct.');
  }
  return messages;
}

function answerMessages(answers: AnswerKeyInput['acceptedAnswers']): string[] {
  if (!answers || answers.length < 1 || answers.length > MAX_ANSWERS) {
    return ['Give 1 to 20 accepted answers.'];
  }
  const messages = answers.flatMap((answer, index) => {
    if (answer.trim() === '')
      return [`Accepted answer ${index + 1} cannot be empty or only spaces.`];
    if (lengthOf(answer) > MAX_ANSWER_LENGTH) {
      return [`Accepted answer ${index + 1} is longer than 500 characters.`];
    }
    return [];
  });
  const repeated = answers.filter((answer, index) => answers.indexOf(answer) !== index);
  for (const answer of new Set(repeated)) {
    messages.push(`The accepted answer "${answer}" is listed twice.`);
  }
  return messages;
}

/** The reasons the key does not fit the type; an empty list means it is valid. */
export function validateAnswerKey(type: question_type, key: AnswerKeyInput): string[] {
  const foreign = KEY_FIELDS.filter(
    (field) => key[field] !== undefined && !FIELDS[type].includes(field),
  ).map((field) => `The field ${field} does not belong to a ${LABEL[type]} question.`);
  switch (type) {
    case 'single_choice':
    case 'multiple_choice':
      return [...foreign, ...optionMessages(type, key.options)];
    case 'true_false':
      return typeof key.correctAnswer === 'boolean'
        ? foreign
        : [...foreign, 'Choose whether the statement is true or false.'];
    case 'fill_blank':
      return [...foreign, ...answerMessages(key.acceptedAnswers)];
  }
}

/** The rows to insert for a key that `validateAnswerKey` accepted. */
export function toKeyRows(type: question_type, key: AnswerKeyInput): KeyRows {
  const options =
    type === 'true_false'
      ? [
          { content: 'True', isCorrect: key.correctAnswer === true },
          { content: 'False', isCorrect: key.correctAnswer === false },
        ]
      : type === 'fill_blank'
        ? []
        : (key.options ?? []);
  return {
    options: options.map((option, index) => ({
      position: index + 1,
      content: option.content.trim(),
      is_correct: option.isCorrect,
    })),
    // Stored as typed: the matching rules are applied when answers are marked (feature 008).
    acceptedAnswers:
      type === 'fill_blank'
        ? (key.acceptedAnswers ?? []).map((answer_text) => ({ answer_text }))
        : [],
    caseSensitive: type === 'fill_blank' ? (key.caseSensitive ?? false) : false,
    normalizeWhitespace: type === 'fill_blank' ? (key.normalizeWhitespace ?? true) : true,
  };
}
