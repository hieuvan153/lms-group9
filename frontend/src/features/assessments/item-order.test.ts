import { describe, expect, it } from 'vitest';
import { moveItem } from './item-order';

const ids = ['q1', 'q2', 'q3'];

describe('moveItem', () => {
  it('AC-006-US1-13 "Move up" swaps an item with the one above it', () => {
    expect(moveItem(ids, 'q3', 'up')).toEqual(['q1', 'q3', 'q2']);
    expect(moveItem(moveItem(ids, 'q3', 'up'), 'q3', 'up')).toEqual(['q3', 'q1', 'q2']);
  });

  it('AC-006-US1-13 "Move down" swaps an item with the one below it', () => {
    expect(moveItem(ids, 'q1', 'down')).toEqual(['q2', 'q1', 'q3']);
  });

  it('AC-006-US1-13 the first item up and the last item down return the same order', () => {
    expect(moveItem(ids, 'q1', 'up')).toEqual(ids);
    expect(moveItem(ids, 'q3', 'down')).toEqual(ids);
  });

  it('AC-006-US1-13 leaves the given list unchanged', () => {
    const before = [...ids];
    moveItem(ids, 'q2', 'up');
    expect(ids).toEqual(before);
  });
});
