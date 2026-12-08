import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../shared/api/errors';
import { renderWithProviders } from '../../test/render';
import * as api from './api';
import { RequestReviewDialog } from './RequestReviewDialog';

// The interface these tests fix (plan D9, tasks T012):
//   <RequestReviewDialog attemptId questions onClose />
//   `questions` = [{ assessmentItemId, position }] (the numbered questions of the result)
// The dialog sends `useRequestReview(attemptId).mutateAsync({ reason, assessmentItemId? })`,
// closes itself with `onClose` after success and shows the message of a refusal inside.
vi.mock('./api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./api')>();
  return { ...actual, useRequestReview: vi.fn() };
});

const mockedUseRequestReview = vi.mocked(api.useRequestReview);
const mutateAsync = vi.fn();
const onClose = vi.fn();

const QUESTIONS = [
  { assessmentItemId: 'item-1', position: 1 },
  { assessmentItemId: 'item-2', position: 2 },
  { assessmentItemId: 'item-3', position: 3 },
];

function renderDialog(): void {
  renderWithProviders(
    <RequestReviewDialog attemptId="att-1" questions={QUESTIONS} onClose={onClose} />,
  );
}

function sendButton(): HTMLElement {
  return screen.getByRole('button', { name: 'Send request' });
}

function typeReason(text: string): void {
  fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: text } });
}

/** The body of the first call of `mutateAsync`. */
function sentBody(): { reason: string; assessmentItemId?: string } {
  return mutateAsync.mock.calls[0][0] as { reason: string; assessmentItemId?: string };
}

describe('RequestReviewDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mutateAsync.mockResolvedValue({});
    mockedUseRequestReview.mockReturnValue({
      mutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof api.useRequestReview>);
  });

  it('AC-010-US1-01 the target offers "The whole result" and the numbered questions without marks', () => {
    renderDialog();

    expect(screen.getByRole('dialog', { name: 'Request a review' })).toBeInTheDocument();
    const target = screen.getByLabelText('Target');
    const names = within(target)
      .getAllByRole('option')
      .map((option) => option.textContent);
    expect(names).toEqual(['The whole result', 'Question 1', 'Question 2', 'Question 3']);
    expect(screen.getByLabelText('Target')).toHaveDisplayValue('The whole result');
  });

  it('AC-010-US1-05 "Send request" stays disabled while the reason is empty or only spaces', () => {
    renderDialog();

    expect(sendButton()).toBeDisabled();
    typeReason('   ');
    expect(sendButton()).toBeDisabled();
    typeReason('The total looks too low.');
    expect(sendButton()).toBeEnabled();
    typeReason('');
    expect(sendButton()).toBeDisabled();
  });

  it('AC-010-US1-05 the counter counts the characters to 2,000', () => {
    renderDialog();

    expect(screen.getByText('0 / 2,000')).toBeInTheDocument();
    typeReason('abcde');
    expect(screen.getByText('5 / 2,000')).toBeInTheDocument();
    expect(screen.getByLabelText(/Reason/)).toHaveAttribute('maxlength', '2000');
  });

  it('AC-010-US1-01 for the whole result the body has the reason and no assessmentItemId', async () => {
    renderDialog();

    typeReason('The total looks too low.');
    fireEvent.click(sendButton());

    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
    expect(sentBody().reason).toBe('The total looks too low.');
    expect(sentBody().assessmentItemId).toBeUndefined();
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('AC-010-US1-02 for "Question 2" the body carries the assessmentItemId of that question', async () => {
    renderDialog();

    await userEvent.selectOptions(screen.getByLabelText('Target'), 'Question 2');
    typeReason('The second answer is right.');
    fireEvent.click(sendButton());

    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
    expect(sentBody().reason).toBe('The second answer is right.');
    expect(sentBody().assessmentItemId).toBe('item-2');
  });

  it('AC-010-US1-03 a 409 answer is shown inside the dialog, which stays open', async () => {
    mutateAsync.mockRejectedValue(
      new ApiError(
        409,
        'uq_review_requests_open',
        'A review request for this result or question is already open.',
      ),
    );
    renderDialog();

    typeReason('Again, please.');
    fireEvent.click(sendButton());

    expect(
      await screen.findByText('A review request for this result or question is already open.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Request a review' })).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('AC-010-US1-01 "Cancel" stands left of "Send request" and closes the dialog without sending', () => {
    renderDialog();

    const cancel = screen.getByRole('button', { name: 'Cancel' });
    expect(
      cancel.compareDocumentPosition(sendButton()) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    fireEvent.click(cancel);

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(mutateAsync).not.toHaveBeenCalled();
  });
});
