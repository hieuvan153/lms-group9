// Test data of feature 010 shared by the client unit tests of features/results. The shapes are
// the objects of specs/010-review-regrade-exceptions/contracts/api.md.
import type { AttemptReviewState, ReviewRequest } from '../features/results/api';

/** An open request of Student One for the whole result of attempt 1 of "Week 2 test". */
export function reviewRequest(change: Partial<ReviewRequest> = {}): ReviewRequest {
  return {
    id: 'rr1',
    attemptId: 'att-1',
    attemptNo: 1,
    assessment: { id: 'as3', title: 'Week 2 test' },
    student: { id: 's1', studentCode: '20260001', fullName: 'Student One' },
    item: null,
    reason: 'Please check the total again.',
    status: 'open',
    submittedAt: '2026-12-11T02:15:00.000Z',
    closedAt: null,
    decidedBy: null,
    decisionNote: null,
    resultingVersionNo: null,
    ...change,
  };
}

/** The review state of an attempt whose period is open: no request yet. */
export function attemptReviewState(change: Partial<AttemptReviewState> = {}): AttemptReviewState {
  return {
    reviewDeadline: '2026-12-17T11:00:00.000Z',
    windowOpen: true,
    assessmentCancelled: false,
    requests: [],
    ...change,
  };
}
