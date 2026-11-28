/*
 * The marking rules of feature 008 (plan.md D2): pure functions, no database, no framework.
 * Every question receives its full marks or 0 (BR8; decided 14 Nov 2026, C20).
 */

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
