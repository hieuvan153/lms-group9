import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { formatDateTime } from '../../shared/ui/format';
import { renderWithProviders } from '../../test/render';
import { attemptReviewState, reviewRequest } from '../../test/review-fixtures';
import * as api from './api';
import { ReviewPanel } from './ReviewPanel';

// The interface these tests fix (plan D9, tasks T012 and T013):
//   <ReviewPanel attemptId questions cancelled />
//   `questions` = the numbered questions of the result: [{ assessmentItemId, position }]
//   `cancelled` = the attempt is cancelled (`cancelled` of the student's result)
// The panel reads `useAttemptReviewState(attemptId)`; its dialog uses `useRequestReview(attemptId)`.
vi.mock('./api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./api')>();
  return { ...actual, useAttemptReviewState: vi.fn(), useRequestReview: vi.fn() };
});

const mockedUseAttemptReviewState = vi.mocked(api.useAttemptReviewState);
const mockedUseRequestReview = vi.mocked(api.useRequestReview);

const QUESTIONS = [
  { assessmentItemId: 'item-1', position: 1 },
  { assessmentItemId: 'item-2', position: 2 },
  { assessmentItemId: 'item-3', position: 3 },
];

function renderPanel(
  state: api.AttemptReviewState,
  options: { cancelled?: boolean } = {},
): void {
  mockedUseAttemptReviewState.mockReturnValue({
    data: state,
    isLoading: false,
    error: null,
  } as unknown as ReturnType<typeof api.useAttemptReviewState>);
  renderWithProviders(
    <ReviewPanel attemptId="att-1" questions={QUESTIONS} cancelled={options.cancelled ?? false} />,
  );
}

describe('ReviewPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedUseRequestReview.mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof api.useRequestReview>);
  });

  it('AC-010-US1-09 period open: the date of reviewDeadline and the button "Request a review"', () => {
    const state = attemptReviewState({ reviewDeadline: '2026-12-17T11:00:00.000Z' });
    renderPanel(state);

    expect(screen.getByRole('heading', { name: 'Review' })).toBeInTheDocument();
    expect(
      screen.getByText(`You can request a review until ${formatDateTime(state.reviewDeadline)}.`),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Request a review' })).toBeInTheDocument();
    expect(screen.queryByText('The review period has ended.')).not.toBeInTheDocument();
    expect(mockedUseAttemptReviewState).toHaveBeenCalledWith('att-1');
  });

  it('AC-010-US1-09 the button opens the dialog "Request a review"', () => {
    renderPanel(attemptReviewState());

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Request a review' }));

    expect(screen.getByRole('dialog', { name: 'Request a review' })).toBeInTheDocument();
  });

  it('AC-010-US1-11 period ended: "The review period has ended." and no button', () => {
    renderPanel(attemptReviewState({ windowOpen: false }));

    expect(screen.getByText('The review period has ended.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Request a review' })).not.toBeInTheDocument();
    expect(screen.queryByText(/You can request a review until/)).not.toBeInTheDocument();
  });

  it('AC-010-US1-06 cancelled attempt: no button', () => {
    renderPanel(attemptReviewState({ windowOpen: true }), { cancelled: true });

    expect(screen.getByRole('heading', { name: 'Review' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Request a review' })).not.toBeInTheDocument();
  });

  it('AC-010-US1-12 assessment cancelled: the notice, no button, and the requests still listed', () => {
    renderPanel(
      attemptReviewState({
        windowOpen: true,
        assessmentCancelled: true,
        requests: [
          reviewRequest({
            id: 'rr1',
            item: { assessmentItemId: 'item-2', position: 2 },
            reason: 'The second answer should earn the mark.',
          }),
        ],
      }),
    );

    expect(
      screen.getByText('This assessment was cancelled. A review cannot be requested.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Request a review' })).not.toBeInTheDocument();
    expect(screen.getByText(/The second answer should earn the mark\./)).toBeInTheDocument();
    expect(screen.getAllByText(/Question 2/).length).toBeGreaterThan(0);
  });

  it('AC-010-US1-08 a request shows its target, reason, state label and time', () => {
    renderPanel(
      attemptReviewState({
        requests: [
          reviewRequest({
            id: 'rr-whole',
            item: null,
            reason: 'The total looks too low.',
            submittedAt: '2026-12-12T03:05:00.000Z',
          }),
          reviewRequest({
            id: 'rr-item',
            item: { assessmentItemId: 'item-3', position: 3 },
            reason: 'Partial credit for the third question.',
            submittedAt: '2026-12-11T02:15:00.000Z',
          }),
        ],
      }),
    );

    expect(screen.getByText(/The total looks too low\./)).toBeInTheDocument();
    expect(screen.getAllByText(/The whole result/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Partial credit for the third question\./)).toBeInTheDocument();
    expect(screen.getAllByText(/Question 3/).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Open')).toHaveLength(2);
    expect(
      screen.getAllByText(new RegExp(formatDateTime('2026-12-12T03:05:00.000Z'))).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(new RegExp(formatDateTime('2026-12-11T02:15:00.000Z'))).length,
    ).toBeGreaterThan(0);
  });

  it('AC-010-US1-08 a decided request shows its state label and decision note; the button stays while the period is open', () => {
    renderPanel(
      attemptReviewState({
        windowOpen: true,
        requests: [
          reviewRequest({
            id: 'rr-accepted',
            item: { assessmentItemId: 'item-1', position: 1 },
            status: 'accepted',
            closedAt: '2026-12-13T04:20:00.000Z',
            decidedBy: { id: 'u-l1', fullName: 'Lecturer One' },
            decisionNote: 'The rubric allows a partial mark.',
            resultingVersionNo: 2,
          }),
          reviewRequest({
            id: 'rr-rejected',
            item: { assessmentItemId: 'item-2', position: 2 },
            status: 'rejected',
            submittedAt: '2026-12-10T02:00:00.000Z',
            closedAt: '2026-12-10T08:00:00.000Z',
            decidedBy: { id: 'u-l1', fullName: 'Lecturer One' },
            decisionNote: 'The key matches the textbook.',
          }),
        ],
      }),
    );

    expect(screen.getByText('Accepted')).toBeInTheDocument();
    expect(screen.getByText(/The rubric allows a partial mark\./)).toBeInTheDocument();
    expect(screen.getByText('Rejected')).toBeInTheDocument();
    expect(screen.getByText(/The key matches the textbook\./)).toBeInTheDocument();
    expect(
      screen.getAllByText(new RegExp(formatDateTime('2026-12-13T04:20:00.000Z'))).length,
    ).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Request a review' })).toBeInTheDocument();
  });
});
