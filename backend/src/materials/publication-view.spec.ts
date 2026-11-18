import { describe, expect, it } from '@jest/globals';
import { visibility } from './publication-view.js';

describe('publication visibility', () => {
  const now = new Date('2026-11-19T10:00:00Z');
  it.each([
    ['draft', null, null, 'draft'],
    ['hidden', null, null, 'hidden'],
    ['published', new Date(now.getTime() + 1000), null, 'scheduled'],
    ['published', now, null, 'shown'],
    ['published', null, null, 'shown'],
    ['published', null, now, 'expired'],
    ['published', null, new Date(now.getTime() + 1000), 'shown'],
  ] as const)(
    '%s at its time boundary becomes %s',
    (status, release_at, available_until, expected) => {
      expect(visibility({ status, release_at, available_until }, now)).toBe(expected);
    },
  );
});
