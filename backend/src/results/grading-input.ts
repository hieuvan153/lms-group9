/*
 * What grading needs for one attempt (plan.md D3 step 3, D8): the items of its assessment with
 * the key of the version frozen in each item, and the attempt's answers with their ticked
 * options. The state of a version (approved or retired) is not looked at (FR-003).
 */
import type { Prisma, question_type } from '../generated/prisma/client.js';
import type { Answer, FrozenKey } from './grading.rules.js';

export interface GradingEntry {
  itemId: string;
  maxMark: Prisma.Decimal;
  versionId: string;
  key: FrozenKey;
  answer: Answer;
}

interface VersionRules {
  question_type: question_type;
  case_sensitive: boolean;
  normalize_whitespace: boolean;
}

export async function loadGradingInput(
  tx: Prisma.TransactionClient,
  attemptId: string,
): Promise<GradingEntry[]> {
  const items = await tx.assessment_items.findMany({
    where: { assessments: { attempts: { some: { id: attemptId } } } },
    orderBy: { position: 'asc' },
    select: {
      id: true,
      max_mark: true,
      question_version_id: true,
      question_versions: {
        select: { question_type: true, case_sensitive: true, normalize_whitespace: true },
      },
    },
  });
  const versionIds = items.map((item) => item.question_version_id);
  const correctOptions = await tx.question_options.findMany({
    where: { question_version_id: { in: versionIds }, is_correct: true },
    select: { id: true, question_version_id: true },
  });
  const acceptedAnswers = await tx.question_accepted_answers.findMany({
    where: { question_version_id: { in: versionIds } },
    select: { question_version_id: true, answer_text: true },
  });
  const responses = await tx.responses.findMany({
    where: { attempt_id: attemptId },
    select: { assessment_item_id: true, selected_option_id: true, text_answer: true },
  });
  const ticks = await tx.response_options.findMany({
    where: { attempt_id: attemptId },
    select: { assessment_item_id: true, option_id: true },
  });
  const answers = new Map(
    responses.map((row) => [
      row.assessment_item_id,
      {
        selectedOptionId: row.selected_option_id,
        textAnswer: row.text_answer,
        selectedOptionIds: ticks
          .filter((tick) => tick.assessment_item_id === row.assessment_item_id)
          .map((tick) => tick.option_id),
      },
    ]),
  );

  return items.map((item) => {
    const versionId = item.question_version_id;
    return {
      itemId: item.id,
      maxMark: item.max_mark,
      versionId,
      key: frozenKey(
        item.question_versions,
        correctOptions.filter((row) => row.question_version_id === versionId).map((row) => row.id),
        acceptedAnswers
          .filter((row) => row.question_version_id === versionId)
          .map((row) => row.answer_text),
      ),
      answer: answers.get(item.id),
    };
  });
}

function frozenKey(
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
