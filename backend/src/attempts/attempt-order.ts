/*
 * The order of an attempt (plan.md D10, decision C18 of 14 Nov 2026)
 * ------------------------------------------------------------------
 * Questions, and the options of every type except true/false, are sorted by a SHA-256 digest
 * of ids that never change, so each attempt has its own order, the same on every read, and
 * nothing is stored. The lecturer's `position` is used only to keep the two options of a
 * true/false question in place; it is never sent.
 */
import { createHash } from 'node:crypto';
import type { question_type } from '../generated/prisma/client.js';

/** The key of one element: SHA-256 over the ids joined by ':', as 64 lower-case hex characters. */
export function orderKey(...ids: string[]): string {
  return createHash('sha256').update(ids.join(':')).digest('hex');
}

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

function sortByKey<T extends { id: string }>(list: readonly T[], keyOf: (id: string) => string) {
  return list
    .map((element) => ({ element, key: keyOf(element.id) }))
    .sort((a, b) => compare(a.key, b.key) || compare(a.element.id, b.element.id))
    .map(({ element }) => element);
}

/** The questions of an attempt, ascending by `orderKey(attemptId, itemId)`. */
export function orderItems<T extends { id: string }>(attemptId: string, items: readonly T[]): T[] {
  return sortByKey(items, (itemId) => orderKey(attemptId, itemId));
}

/** The options of one question: true/false by `position`, every other type shuffled. */
export function orderOptions<T extends { id: string; position: number }>(
  attemptId: string,
  itemId: string,
  questionType: question_type,
  options: readonly T[],
): T[] {
  if (questionType === 'true_false') {
    return [...options].sort((a, b) => a.position - b.position);
  }
  return sortByKey(options, (optionId) => orderKey(attemptId, itemId, optionId));
}
