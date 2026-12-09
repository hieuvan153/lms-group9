/*
 * The marking basis of an item after a regrading (specs/010 plan.md D6)
 * ---------------------------------------------------------------------
 * Feature 008 owns the marking rule (`gradeItem`) and this feature calls it unchanged. A
 * corrected version has option rows of its own, so these three pieces tell which version marks
 * an item now, give its key, and carry a saved answer over to the options of that version by
 * position.
 */
import type { Prisma } from '../generated/prisma/client.js';
import type { Answer } from './grading.rules.js';
import { loadVersionKeys, type VersionKey, type VersionOption } from './version-keys.js';

/**
 * For each item of the assessment the version that marks it: the `to` version of its latest
 * regrade decision (`decided_at DESC, id DESC`), else the version delivered in the assessment.
 */
export async function effectiveMarkingVersions(
  tx: Pick<Prisma.TransactionClient, 'assessment_items' | 'regrade_decisions'>,
  assessmentId: string,
): Promise<Map<string, string>> {
  const [items, decisions] = await Promise.all([
    tx.assessment_items.findMany({
      where: { assessment_id: assessmentId },
      select: { id: true, question_version_id: true },
    }),
    tx.regrade_decisions.findMany({
      where: { assessment_items: { assessment_id: assessmentId } },
      orderBy: [{ decided_at: 'desc' }, { id: 'desc' }],
      select: { assessment_item_id: true, to_question_version_id: true },
    }),
  ]);
  const effective = new Map(items.map((item) => [item.id, item.question_version_id]));
  const seen = new Set<string>();
  for (const decision of decisions) {
    if (seen.has(decision.assessment_item_id)) continue;
    seen.add(decision.assessment_item_id);
    effective.set(decision.assessment_item_id, decision.to_question_version_id);
  }
  return effective;
}

/** The key of one version and its options with their positions (a `FrozenKey` of feature 008). */
export async function loadVersionKey(
  tx: Pick<Prisma.TransactionClient, 'question_versions'>,
  questionVersionId: string,
): Promise<VersionKey> {
  const loaded = (await loadVersionKeys(tx, [questionVersionId])).get(questionVersionId);
  if (!loaded) throw new Error(`Question version ${questionVersionId} does not exist.`);
  return loaded;
}

/**
 * The answer in the option ids of the marking version: every selected option id is replaced by
 * the id of the marking version's option at the same position. No selection stays no selection,
 * a typed answer and a missing answer are returned unchanged.
 */
export function translateAnswer(
  answer: Answer,
  deliveredOptions: readonly VersionOption[],
  markingOptions: readonly VersionOption[],
): Answer {
  if (!answer) return answer;
  const positionOf = new Map(deliveredOptions.map(({ id, position }) => [id, position]));
  const markingAt = new Map(markingOptions.map(({ id, position }) => [position, id]));
  const translate = (optionId: string): string | undefined => {
    const position = positionOf.get(optionId);
    return position === undefined ? undefined : markingAt.get(position);
  };
  return {
    selectedOptionId: answer.selectedOptionId
      ? (translate(answer.selectedOptionId) ?? null)
      : answer.selectedOptionId,
    textAnswer: answer.textAnswer,
    selectedOptionIds: answer.selectedOptionIds.flatMap((id) => translate(id) ?? []),
  };
}
