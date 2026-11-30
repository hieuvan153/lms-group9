import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../shared/api/errors';
import { renderWithProviders } from '../../test/render';
import * as api from './api';
import { MyAssessmentsPage } from './MyAssessmentsPage';

vi.mock('./api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./api')>();
  return {
    ...actual,
    useMyAssessments: vi.fn(),
    useStartAttempt: vi.fn(),
  };
});

const mockedUseMyAssessments = vi.mocked(api.useMyAssessments);
const mockedUseStartAttempt = vi.mocked(api.useStartAttempt);

function makeAssessment(overrides: Partial<api.StudentAssessment> = {}): api.StudentAssessment {
  return {
    id: 'asm-1',
    title: 'Week 3 Quiz',
    instructions: 'Read carefully.',
    class: {
      id: 'class-1',
      classCode: 'SE101-A',
      courseTitle: 'Software Engineering',
    },
    kind: 'practice',
    purpose: 'weekly_quiz',
    openAt: '2026-11-28T08:00:00.000Z',
    closeAt: '2026-11-29T18:00:00.000Z',
    durationMinutes: 20,
    scorePolicy: 'highest',
    attemptsAllowed: 5,
    attemptsUsed: 1,
    attemptsLeft: 4,
    state: 'open',
    inProgressAttempt: null,
    lastAttempt: null,
    ...overrides,
  };
}

describe('MyAssessmentsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedUseStartAttempt.mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof api.useStartAttempt>);
  });

  it('AC-007-US4-06 shows the exact empty state message when no assessment is available', () => {
    mockedUseMyAssessments.mockReturnValue({
      data: { data: [] },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof api.useMyAssessments>);

    renderWithProviders(<MyAssessmentsPage />, { route: '/my-assessments' });

    expect(screen.getByText('No assessment is available yet.')).toBeInTheDocument();
  });

  it('AC-007-US4-01 AC-007-US4-02 AC-007-US4-05 AC-007-US4-08 renders Upcoming/Open/Closed labels, attempt counts, score rules, Start only when open with attempts left, and Resume even when closed', () => {
    const items: api.StudentAssessment[] = [
      makeAssessment({
        id: 'asm-open',
        title: 'Practice Quiz Open',
        state: 'open',
        attemptsAllowed: 5,
        attemptsUsed: 1,
        attemptsLeft: 4,
        scorePolicy: 'highest',
      }),
      makeAssessment({
        id: 'asm-no-left',
        title: 'Midterm No Attempts Left',
        kind: 'assessed',
        purpose: 'midterm',
        state: 'open',
        attemptsAllowed: 1,
        attemptsUsed: 1,
        attemptsLeft: 0,
        scorePolicy: 'latest',
      }),
      makeAssessment({
        id: 'asm-upcoming',
        title: 'Final Exam Upcoming',
        kind: 'assessed',
        purpose: 'final',
        state: 'upcoming',
        attemptsAllowed: 1,
        attemptsUsed: 0,
        attemptsLeft: 1,
        scorePolicy: 'latest',
      }),
      makeAssessment({
        id: 'asm-closed-resume',
        title: 'Closed Assessment With Active Attempt',
        state: 'closed',
        attemptsAllowed: 2,
        attemptsUsed: 1,
        attemptsLeft: 1,
        inProgressAttempt: {
          id: 'att-closed-running',
          attemptNo: 1,
          deadlineAt: '2026-11-28T11:00:00.000Z',
        },
      }),
      makeAssessment({
        id: 'asm-closed',
        title: 'Old Closed Quiz',
        state: 'closed',
        attemptsAllowed: 3,
        attemptsUsed: 2,
        attemptsLeft: 1,
      }),
    ];

    mockedUseMyAssessments.mockReturnValue({
      data: { data: items },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof api.useMyAssessments>);

    renderWithProviders(<MyAssessmentsPage />, { route: '/my-assessments' });

    const cards = screen.getAllByRole('article');
    const cardByTitle = (title: string) =>
      cards.find((c) => within(c).queryByRole('heading', { name: title }))!;

    // Open with attempts left -> Start button, attempts allowed/used/left, Highest score counts
    const openCard = cardByTitle('Practice Quiz Open');
    expect(within(openCard).getByText('Open')).toBeInTheDocument();
    expect(within(openCard).getByText('5 allowed · 1 used · 4 left', { exact: false })).toBeInTheDocument();
    expect(within(openCard).getByText('Highest score counts')).toBeInTheDocument();
    expect(within(openCard).getByRole('button', { name: 'Start' })).toBeInTheDocument();

    // Open with 0 attempts left -> NO Start button, Latest attempt counts
    const exhaustedCard = cardByTitle('Midterm No Attempts Left');
    expect(within(exhaustedCard).getByText('Open')).toBeInTheDocument();
    expect(within(exhaustedCard).getByText('1 allowed · 1 used · 0 left', { exact: false })).toBeInTheDocument();
    expect(within(exhaustedCard).getByText('Latest attempt counts')).toBeInTheDocument();
    expect(within(exhaustedCard).queryByRole('button', { name: 'Start' })).not.toBeInTheDocument();

    // Upcoming -> Upcoming label, NO Start button
    const upcomingCard = cardByTitle('Final Exam Upcoming');
    expect(within(upcomingCard).getByText('Upcoming')).toBeInTheDocument();
    expect(within(upcomingCard).queryByRole('button', { name: 'Start' })).not.toBeInTheDocument();

    // Closed WITH inProgressAttempt -> Closed label AND Resume button
    const closedResumeCard = cardByTitle('Closed Assessment With Active Attempt');
    expect(within(closedResumeCard).getByText('Closed')).toBeInTheDocument();
    expect(within(closedResumeCard).getByRole('button', { name: 'Resume' })).toBeInTheDocument();

    // Closed without attempt -> Closed label, NO Start or Resume button
    const closedCard = cardByTitle('Old Closed Quiz');
    expect(within(closedCard).getByText('Closed')).toBeInTheDocument();
    expect(within(closedCard).queryByRole('button', { name: 'Start' })).not.toBeInTheDocument();
    expect(within(closedCard).queryByRole('button', { name: 'Resume' })).not.toBeInTheDocument();
  });

  it('AC-007-US4-02 opens the rules dialog on Start and displays a 409 error message next to the row', async () => {
    const mutateAsync = vi
      .fn()
      .mockRejectedValue(
        new ApiError(409, 'attempts_limit', 'You have used all attempts for this assessment.'),
      );
    mockedUseStartAttempt.mockReturnValue({
      mutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof api.useStartAttempt>);

    mockedUseMyAssessments.mockReturnValue({
      data: { data: [makeAssessment({ id: 'asm-err', title: 'Refused Quiz' })] },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof api.useMyAssessments>);

    renderWithProviders(<MyAssessmentsPage />, { route: '/my-assessments' });

    fireEvent.click(screen.getByRole('button', { name: 'Start' }));

    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog).getByText('The time starts when you press Start and does not stop.'),
    ).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Start attempt' }));

    await waitFor(() => {
      expect(
        within(dialog).getByText('You have used all attempts for this assessment.'),
      ).toBeInTheDocument();
    });

    // Close the dialog and verify the error message remains visible next to the row.
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(
      screen.getByText('You have used all attempts for this assessment.'),
    ).toBeInTheDocument();
  });
});
