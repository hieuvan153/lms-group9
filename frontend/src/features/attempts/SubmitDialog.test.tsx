import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SubmitDialog } from './SubmitDialog';

describe('SubmitDialog', () => {
  it('AC-007-US3-07 shows unanswered count, not-saved question numbers, and the plan D9 warning sentence', () => {
    const onConfirm = vi.fn();
    const onJump = vi.fn();

    render(
      <SubmitDialog
        open
        answeredCount={3}
        totalCount={5}
        unansweredQuestionNumbers={[2, 5]}
        notSavedQuestionNumbers={[1, 4]}
        savingCount={0}
        remainingFormatted="12:30"
        isSubmitting={false}
        submitError={null}
        onClose={vi.fn()}
        onJumpToQuestion={onJump}
        onConfirmSubmit={onConfirm}
      />,
    );

    expect(screen.getByText('3 of 5')).toBeInTheDocument();
    expect(screen.getByText('2 unanswered questions')).toBeInTheDocument();
    expect(screen.getByText(/Questions 1 and 4/)).toBeInTheDocument();
    expect(
      screen.getByText(
        'These answers are not saved and will not count unless saving succeeds.',
      ),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Q2' }));
    expect(onJump).toHaveBeenCalledWith(2);

    fireEvent.click(screen.getByRole('button', { name: 'Submit attempt' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('AC-007-US3-01 omits the not-saved warning when all answers are saved and disables buttons while submitting', () => {
    render(
      <SubmitDialog
        open
        answeredCount={5}
        totalCount={5}
        unansweredQuestionNumbers={[]}
        notSavedQuestionNumbers={[]}
        savingCount={0}
        remainingFormatted="08:00"
        isSubmitting
        submitError={null}
        onClose={vi.fn()}
        onJumpToQuestion={vi.fn()}
        onConfirmSubmit={vi.fn()}
      />,
    );

    expect(screen.getByText('All 5 questions are answered.')).toBeInTheDocument();
    expect(
      screen.queryByText(
        'These answers are not saved and will not count unless saving succeeds.',
      ),
    ).not.toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Submitting…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Back to questions' })).toBeDisabled();
  });

  it('AC-007-US3-01 caps unanswered jump chips at 10 and displays the remaining count', () => {
    render(
      <SubmitDialog
        open
        answeredCount={0}
        totalCount={14}
        unansweredQuestionNumbers={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]}
        notSavedQuestionNumbers={[]}
        savingCount={0}
        remainingFormatted="15:00"
        isSubmitting={false}
        submitError={null}
        onClose={vi.fn()}
        onJumpToQuestion={vi.fn()}
        onConfirmSubmit={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: 'Q10' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Q11' })).not.toBeInTheDocument();
    expect(screen.getByText('and 4 more')).toBeInTheDocument();
  });
});
