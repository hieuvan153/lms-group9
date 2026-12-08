import { describe, expect, it } from '@jest/globals';
import { REVIEW_WINDOW_DAYS, reviewDeadline } from './review-window.js';

const DAY_MS = 24 * 60 * 60 * 1000;

describe('review-window (feature 010, T005)', () => {
  it('AC-010-US1-04 the period is 7 days', () => {
    expect(REVIEW_WINDOW_DAYS).toBe(7);
  });

  it('AC-010-US1-04 the deadline is the first publication plus 7 x 24 hours', () => {
    const firstPublishedAt = new Date('2026-12-01T08:30:15.250Z');
    expect(reviewDeadline(firstPublishedAt)).toEqual(new Date('2026-12-08T08:30:15.250Z'));
    expect(reviewDeadline(firstPublishedAt).getTime() - firstPublishedAt.getTime()).toBe(
      7 * DAY_MS,
    );
  });

  it('AC-010-US1-04 counts hours, not calendar days: a day with 25 hours does not move the end', () => {
    // 2026-10-25 is the end of daylight saving time in many zones; the result must not depend on it.
    const firstPublishedAt = new Date('2026-10-24T22:00:00.000Z');
    expect(reviewDeadline(firstPublishedAt).toISOString()).toBe('2026-10-31T22:00:00.000Z');
  });

  it('AC-010-US1-04 does not change its argument', () => {
    const firstPublishedAt = new Date('2026-12-01T00:00:00.000Z');
    reviewDeadline(firstPublishedAt);
    expect(firstPublishedAt.toISOString()).toBe('2026-12-01T00:00:00.000Z');
  });
});
