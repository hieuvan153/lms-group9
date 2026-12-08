export const REVIEW_WINDOW_DAYS = 7;

const HOUR_MS = 60 * 60 * 1000;

/**
 * The end of the review period: 7 x 24 hours after the first publication of a result of the
 * attempt (plan.md D3). Hours, not calendar days, so a change of the clock does not move it.
 */
export function reviewDeadline(firstPublishedAt: Date): Date {
  return new Date(firstPublishedAt.getTime() + REVIEW_WINDOW_DAYS * 24 * HOUR_MS);
}
