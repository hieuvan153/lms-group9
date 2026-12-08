/*
 * The answer key of a question version (feature 008 plan.md D3 step 3; feature 010 plan.md D6)
 * -------------------------------------------------------------------------------------------
 * One place builds a `FrozenKey`, for the first grading (`grading-input.ts`) and for a
 * regrading (`marking-basis.ts`), so there is no second copy of how a key is read from the
 * rows of a version. The state of a version (approved or retired) is not looked at.
 */
import type { Prisma, question_type } from '../generated/prisma/client.js';
import type { FrozenKey } from './grading.rules.js';

export interface VersionOption {
  id: string;
  position: number;
}

export interface VersionKey {
  key: FrozenKey;
  /** The options of the version in the order of their positions (empty for fill in the blank). */
  options: VersionOption[];
}

interface VersionRules {
  question_type: question_type;
  case_sensitive: boolean;
  normalize_whitespace: boolean;
}

export function frozenKey(
  version: VersionRules,
  correctOptionIds: string[],
  acceptedAnswers: string[],
): FrozenKey {
  const questionType = version.question_type;
  switch (questionType) {
    case 'single_choice':
    case 'true_false':
      return { questionType, correctOptionId: correctOptionIds[0] };
    case 'fill_blank':
      return {
        questionType,
        acceptedAnswers,
        caseSensitive: version.case_sensitive,
        normalizeWhitespace: version.normalize_whitespace,
      };
    case 'multiple_choice':
      return { questionType, correctOptionIds };
    default:
      // A type the rules do not know yet is passed on unchanged: gradeItem refuses it (plan.md D2).
      return { questionType } as unknown as FrozenKey;
  }
}

/** The key and the options of each of the given versions, by version id. */
export async function loadVersionKeys(
  db: Pick<Prisma.TransactionClient, 'question_versions'>,
  versionIds: readonly string[],
): Promise<Map<string, VersionKey>> {
  const versions = await db.question_versions.findMany({
    where: { id: { in: [...new Set(versionIds)] } },
    select: {
      id: true,
      question_type: true,
      case_sensitive: true,
      normalize_whitespace: true,
      question_options: {
        select: { id: true, position: true, is_correct: true },
        orderBy: { position: 'asc' },
      },
      question_accepted_answers: { select: { answer_text: true } },
    },
  });
  return new Map(
    versions.map((version) => [
      version.id,
      {
        key: frozenKey(
          version,
          version.question_options.filter((option) => option.is_correct).map(({ id }) => id),
          version.question_accepted_answers.map(({ answer_text }) => answer_text),
        ),
        options: version.question_options.map(({ id, position }) => ({ id, position })),
      },
    ]),
  );
}
