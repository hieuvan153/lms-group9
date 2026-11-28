import { createHash } from 'node:crypto';
import { describe, expect, it } from '@jest/globals';
import { orderItems, orderKey, orderOptions } from './attempt-order.js';

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');
const ascending = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

const ITEM_IDS = [
  '01a1f3c0-0000-7000-8000-000000000001',
  '01a1f3c0-0000-7000-8000-000000000002',
  '01a1f3c0-0000-7000-8000-000000000003',
  '01a1f3c0-0000-7000-8000-000000000004',
  '01a1f3c0-0000-7000-8000-000000000005',
  '01a1f3c0-0000-7000-8000-000000000006',
  '01a1f3c0-0000-7000-8000-000000000007',
  '01a1f3c0-0000-7000-8000-000000000008',
];
const ATTEMPT_IDS = [
  '01a1f3d0-0000-7000-8000-00000000000a',
  '01a1f3d0-0000-7000-8000-00000000000b',
  '01a1f3d0-0000-7000-8000-00000000000c',
  '01a1f3d0-0000-7000-8000-00000000000d',
  '01a1f3d0-0000-7000-8000-00000000000e',
];
const items = ITEM_IDS.map((id) => ({ id }));
const ids = (list: { id: string }[]) => list.map(({ id }) => id);

describe('the order of an attempt (plan.md D10)', () => {
  it('AC-007-US1-15 orderKey is the SHA-256 hex digest of the ids joined by a colon', () => {
    expect(orderKey('a', 'b')).toBe(sha256('a:b'));
    expect(orderKey('a', 'b')).toMatch(/^[0-9a-f]{64}$/);
  });

  it('AC-007-US1-15 orderItems sorts by the key of attempt and item, whatever the input order', () => {
    const [attemptId] = ATTEMPT_IDS;
    const expected = [...ITEM_IDS].sort((a, b) =>
      ascending(sha256(`${attemptId}:${a}`), sha256(`${attemptId}:${b}`)),
    );
    expect(ids(orderItems(attemptId, items))).toEqual(expected);
    expect(ids(orderItems(attemptId, items))).toEqual(ids(orderItems(attemptId, items)));
    expect(ids(orderItems(attemptId, [...items].reverse()))).toEqual(expected);
    expect(ids(items)).toEqual(ITEM_IDS);
  });

  it('AC-007-US1-15 every attempt has its own order of the same items', () => {
    const orders = ATTEMPT_IDS.map((attemptId) => ids(orderItems(attemptId, items)).join(','));
    for (const order of orders) expect(order.split(',').sort()).toEqual(ITEM_IDS);
    expect(new Set(orders).size).toBeGreaterThanOrEqual(2);
  });

  it('AC-007-US1-15 orderOptions keeps a true/false question in the lecturer order', () => {
    const options = [
      { id: 'z-false', position: 2 },
      { id: 'a-true', position: 1 },
    ];
    for (const attemptId of ATTEMPT_IDS) {
      expect(ids(orderOptions(attemptId, ITEM_IDS[0], 'true_false', options))).toEqual([
        'a-true',
        'z-false',
      ]);
    }
  });

  it('AC-007-US1-15 orderOptions shuffles the other types by attempt, item and option', () => {
    const [attemptId] = ATTEMPT_IDS;
    const itemId = ITEM_IDS[3];
    const options = ['o1', 'o2', 'o3', 'o4'].map((id, index) => ({ id, position: index + 1 }));
    const expected = ['o1', 'o2', 'o3', 'o4'].sort((a, b) =>
      ascending(sha256(`${attemptId}:${itemId}:${a}`), sha256(`${attemptId}:${itemId}:${b}`)),
    );
    expect(ids(orderOptions(attemptId, itemId, 'single_choice', options))).toEqual(expected);
    expect(ids(orderOptions(attemptId, itemId, 'single_choice', [...options].reverse()))).toEqual(
      expected,
    );
    expect(orderOptions(attemptId, itemId, 'fill_blank', [])).toEqual([]);
  });
});
