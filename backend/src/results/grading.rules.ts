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
    }
  | { questionType: 'multiple_choice'; correctOptionIds: string[] };

/**
 * The saved answer to an item; undefined = the attempt has no response row for it. The options
 * ticked in a multiple-answer item are in `selectedOptionIds` (empty for the other types).
 */
export type Answer =
  | { selectedOptionId: string | null; textAnswer: string | null; selectedOptionIds: string[] }
  | undefined;

export interface MatchingRules {
  caseSensitive: boolean;
  normalizeWhitespace: boolean;
}

/**
 * The text in one canonical accent form (FR-008), then trimmed with every run of white space
 * collapsed to one space when the rule is on (FR-006), then lower-cased when case does not
 * matter (FR-007). toLowerCase does not depend on the language settings of the server.
 */
export function normalizeAnswer(text: string, rules: MatchingRules): string {
  const canonical = text.normalize('NFC');
  const spaced = rules.normalizeWhitespace ? canonical.trim().replace(/\s+/g, ' ') : canonical;
  return rules.caseSensitive ? spaced : spaced.toLowerCase();
}

/** True when the typed text equals an accepted answer, both normalized by the same rules. */
export function matchesAccepted(
  text: string,
  key: FrozenKey & { questionType: 'fill_blank' },
): boolean {
  const typed = normalizeAnswer(text, key);
  return key.acceptedAnswers.some((accepted) => normalizeAnswer(accepted, key) === typed);
}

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
    case 'fill_blank': {
      const typed = answer?.textAnswer;
      return typed != null && matchesAccepted(typed, key);
    }
    case 'multiple_choice': {
      // All or nothing: exactly the correct options are ticked (FR-021). Both lists hold
      // distinct ids, so equal length and every correct id ticked is set equality.
      const ticked = answer?.selectedOptionIds ?? [];
      return (
        ticked.length > 0 &&
        ticked.length === key.correctOptionIds.length &&
        key.correctOptionIds.every((id) => ticked.includes(id))
      );
    }
    default:
      // Reached by a key that loadGradingInput passed on unchanged (plan.md D2).
      throw new Error(
        `Unsupported question type ${(key as { questionType: string }).questionType}`,
      );
  }
}
