import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '../../test/render';
import type { AttemptConfirmation as AttemptConfirmationData } from './api';
import { AttemptConfirmation } from './AttemptConfirmation';

function buildConfirmation(
  overrides: Partial<AttemptConfirmationData> = {},
): AttemptConfirmationData {
  return {
    attempt: {
      id: 'att-1',
      attemptNo: 1,
      status: 'submitted',
      startedAt: '2026-11-28T10:00:00.000Z',
      deadlineAt: '2026-11-28T10:30:00.000Z',
      finalizedAt: '2026-11-28T10:20:00.000Z',
    },
    serverNow: '2026-11-28T10:20:01.000Z',
    assessment: {
      id: 'asm-1',
      title: 'Week 3 Quiz',
      status: 'published',
    },
    answeredCount: 4,
    itemCount: 5,
    ...overrides,
  };
}

describe('AttemptConfirmation', () => {
  it('AC-007-US3-01 AC-007-US3-08 renders Submitted, answered count, link back, and no cancellation notice for published assessments', () => {
    renderWithProviders(<AttemptConfirmation confirmation={buildConfirmation()} />);

    expect(screen.getByRole('heading', { name: 'Submitted' })).toBeInTheDocument();
    expect(screen.getByText('4 of 5 answered')).toBeInTheDocument();
    expect(screen.queryByText('This assessment was cancelled.')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to assessments' })).toHaveAttribute(
      'href',
      '/my-assessments',
    );
  });

  it('AC-007-US3-03 renders Submitted automatically for auto_submitted attempts', () => {
    renderWithProviders(
      <AttemptConfirmation
        confirmation={buildConfirmation({
          attempt: {
            id: 'att-2',
            attemptNo: 1,
            status: 'auto_submitted',
            startedAt: '2026-11-28T10:00:00.000Z',
            deadlineAt: '2026-11-28T10:30:00.000Z',
            finalizedAt: '2026-11-28T10:30:00.000Z',
          },
        })}
      />,
    );

    expect(
      screen.getByRole('heading', { name: 'Submitted automatically' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('This assessment was cancelled.')).not.toBeInTheDocument();
  });

  it('AC-007-US1-17 renders Cancelled and "This assessment was cancelled." only when assessment.status is cancelled', () => {
    renderWithProviders(
      <AttemptConfirmation
        confirmation={buildConfirmation({
          attempt: {
            id: 'att-3',
            attemptNo: 1,
            status: 'cancelled',
            startedAt: '2026-11-28T10:00:00.000Z',
            deadlineAt: '2026-11-28T10:30:00.000Z',
            finalizedAt: '2026-11-28T10:12:00.000Z',
          },
          assessment: {
            id: 'asm-1',
            title: 'Week 3 Quiz',
            status: 'cancelled',
          },
        })}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Cancelled' })).toBeInTheDocument();
    expect(screen.getByText('This assessment was cancelled.')).toBeInTheDocument();
  });
});
