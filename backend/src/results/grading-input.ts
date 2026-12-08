/*
 * What grading needs for one attempt (plan.md D3 step 3, D8): the items of its assessment with
 * the key of the version that marks each (the version frozen in the item, or after a regrade
 * decision the corrected version, feature 010 plan.md D6), and the attempt's answers with their
 * ticked options. The state of a version (approved or retired) is not looked at (FR-003).
 */
import type { Prisma } from '../generated/prisma/client.js';
import type { Answer, FrozenKey } from './grading.rules.js';
import { effectiveMarkingVersions, translateAnswer } from './marking-basis.js';
import { loadVersionKeys } from './version-keys.js';

export interface GradingEntry {
  itemId: string;
  maxMark: Prisma.Decimal;
  versionId: string;
  key: FrozenKey;
  answer: Answer;
}

export async function loadGradingInput(
  tx: Prisma.TransactionClient,
  attemptId: string,
): Promise<GradingEntry[]> {
  // The items of the assessment are read `FOR SHARE` in the order of `id`, before the regrade
  // decisions: a regrading holds its item `FOR NO KEY UPDATE`, so a grading either finishes
  // before it or waits and then sees the new decision (feature 010 plan.md D7 step 2).
  const [locked] = await tx.$queryRaw<{ assessment_id: string }[]>`
    SELECT i.assessment_id FROM assessment_items i
     WHERE i.assessment_id = (SELECT assessment_id FROM attempts WHERE id = ${attemptId}::uuid)
     ORDER BY i.id FOR SHARE OF i`;
  if (!locked) return [];

  const items = await tx.assessment_items.findMany({
    where: { assessment_id: locked.assessment_id },
    orderBy: { position: 'asc' },
    select: { id: true, max_mark: true, question_version_id: true },
  });
  const effective = await effectiveMarkingVersions(tx, locked.assessment_id);
  const versionOf = (itemId: string, delivered: string) => effective.get(itemId) ?? delivered;
  const keys = await loadVersionKeys(
    tx,
    items.flatMap((item) => [
      item.question_version_id,
      versionOf(item.id, item.question_version_id),
    ]),
  );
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
    const versionId = versionOf(item.id, item.question_version_id);
    const marking = keys.get(versionId)!;
    const answer = answers.get(item.id);
    return {
      itemId: item.id,
      maxMark: item.max_mark,
      versionId,
      key: marking.key,
      // The saved answer is in the option ids of the delivered version.
      answer:
        versionId === item.question_version_id
          ? answer
          : translateAnswer(answer, keys.get(item.question_version_id)!.options, marking.options),
    };
  });
}
