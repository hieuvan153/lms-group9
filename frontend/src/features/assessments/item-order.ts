export type MoveDirection = 'up' | 'down';

/**
 * The item ids after "Move up" or "Move down" on one item (plan 006 D10, C14): the item swaps
 * places with its neighbour. The first item up and the last item down give the same order.
 * The result is the complete list that `PUT /assessments/:id/items/order` expects.
 */
export function moveItem(
  itemIds: readonly string[],
  itemId: string,
  direction: MoveDirection,
): string[] {
  const from = itemIds.indexOf(itemId);
  const to = direction === 'up' ? from - 1 : from + 1;
  if (from < 0 || to < 0 || to >= itemIds.length) {
    return [...itemIds];
  }
  const next = [...itemIds];
  next[from] = itemIds[to];
  next[to] = itemIds[from];
  return next;
}
