/*
 * The marking rules of feature 008 (plan.md D2): pure functions, no database, no framework.
 * Every question receives its full marks or 0 (BR8; decided 14 Nov 2026, C20).
 */
import { Prisma } from '../generated/prisma/client.js';

/** The answer key of the version frozen in an assessment item. */
export type FrozenKey =
  | { questionType: 'single_choice' | 'true_false'; correctOptionId: string }
  | {
      questionType: 'fill_blank';
      acceptedAnswers: string[];
      caseSensitive: boolean;
      normalizeWhitespace: boolean;
    };

/** The saved answer to an item; undefined = the attempt has no response row for it. */
export type Answer = { selectedOptionId: string | null; textAnswer: string | null } | undefined;

const ZERO = new Prisma.Decimal(0);

/**
 * The item's max mark when the answer is right, otherwise 0. A type without a rule here throws
 * before the answer is looked at, so that it never receives a mark that could not be changed.
 */
export function gradeItem(key: FrozenKey, answer: Answer, maxMark: Prisma.Decimal): Prisma.Decimal {
  return isCorrect(key, answer) ? maxMark : ZERO;
}

function isCorrect(key: FrozenKey, answer: Answer): boolean {
  switch (key.questionType) {
    case 'single_choice':
    case 'true_false': {
      const selected = answer?.selectedOptionId;
      return selected != null && selected === key.correctOptionId;
    }
    default:
      throw new Error(`Unsupported question type ${key.questionType}`);
  }
}
