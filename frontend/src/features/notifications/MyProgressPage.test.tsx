import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../test/render';
import { type ClassProgress, useMyProgress } from './api';
import { MyProgressPage } from './MyProgressPage';

vi.mock('./api', () => ({
  useMyProgress: vi.fn(),
}));

const sampleProgress: ClassProgress[] = [
  {
    class: {
      id: 'c1',
      classCode: 'SE101-A',
      course: { code: 'SE101', title: 'Software Engineering' },
    },
    publishedAssessments: 5,
    submittedAssessments: 1,
    assessments: [
      {
        id: 'as-in-progress',
        title: 'Week 3 quiz',
        kind: 'practice',
        purpose: 'weekly_quiz',
        openAt: '2026-12-06T02:00:00.000Z',
        closeAt: '2027-01-06T02:00:00.000Z',
        state: 'in_progress',
        open: true,
        publishedScore: null,
      },
      {
        id: 'as-open',
        title: 'Week 4 quiz',
        kind: 'practice',
        purpose: 'weekly_quiz',
        openAt: '2026-12-06T02:00:00.000Z',
        closeAt: '2027-01-06T02:00:00.000Z',
        state: 'upcoming',
        open: true,
        publishedScore: null,
      },
      {
        id: 'as-upcoming',
        title: 'Final exam',
        kind: 'assessed',
        purpose: 'final',
        openAt: '2020-01-01T00:00:00.000Z',
        closeAt: '2020-01-02T00:00:00.000Z',
        state: 'upcoming',
        open: false,
        publishedScore: null,
      },
      {
        id: 'as-missing',
        title: 'Week 1 quiz',
        kind: 'practice',
        purpose: 'weekly_quiz',
        openAt: '2026-11-27T02:00:00.000Z',
        closeAt: '2026-11-30T02:00:00.000Z',
        state: 'missing',
        open: true,
        publishedScore: null,
      },
      {
        id: 'as-submitted',
        title: 'Week 2 test',
        kind: 'assessed',
        purpose: 'weekly_quiz',
        openAt: '2026-12-04T02:00:00.000Z',
        closeAt: '2026-12-05T02:00:00.000Z',
        state: 'submitted',
        open: true,
        publishedScore: { marks: 7, maxTotal: 10 },
      },
    ],
  },
];

describe('MyProgressPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('AC-011-US4-01 shows class summary "1 of 3 submitted" and empty state when not enrolled', () => {
    vi.mocked(useMyProgress).mockReturnValue({
      data: [
        {
          ...sampleProgress[0],
          publishedAssessments: 3,
          submittedAssessments: 1,
          assessments: sampleProgress[0].assessments.slice(0, 3),
        },
      ],
      isLoading: false,
      error: null,
    } as never);

    const { unmount } = renderWithProviders(<MyProgressPage />);
    expect(screen.getByText('1 of 3 submitted')).toBeInTheDocument();
    expect(screen.getByText('SE101 Software Engineering')).toBeInTheDocument();
    unmount();

    vi.mocked(useMyProgress).mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    } as never);

    renderWithProviders(<MyProgressPage />);
    expect(screen.getByText('You are not enrolled in a class.')).toBeInTheDocument();
  });

  it('AC-011-US4-02 AC-011-US4-03 AC-011-US4-04 labels Submitted, In progress, Missing, Open and Upcoming strictly from server state and open flag', () => {
    vi.mocked(useMyProgress).mockReturnValue({
      data: sampleProgress,
      isLoading: false,
      error: null,
    } as never);

    renderWithProviders(<MyProgressPage />);

    const inProgressRow = screen.getByText('Week 3 quiz').closest('tr')!;
    expect(within(inProgressRow).getByText('In progress')).toBeInTheDocument();

    const openRow = screen.getByText('Week 4 quiz').closest('tr')!;
    expect(within(openRow).getByText('Open')).toBeInTheDocument();

    // Even with openAt/closeAt in the past, open: false must still render "Upcoming" (never browser clock).
    const upcomingRow = screen.getByText('Final exam').closest('tr')!;
    expect(within(upcomingRow).getByText('Upcoming')).toBeInTheDocument();

    const missingRow = screen.getByText('Week 1 quiz').closest('tr')!;
    expect(within(missingRow).getByText('Missing')).toBeInTheDocument();

    const submittedRow = screen.getByText('Week 2 test').closest('tr')!;
    expect(within(submittedRow).getByText('Submitted')).toBeInTheDocument();
  });

  it('AC-011-US4-05 score renders "7 / 10" when publishedScore exists and shows no score when null', () => {
    vi.mocked(useMyProgress).mockReturnValue({
      data: sampleProgress,
      isLoading: false,
      error: null,
    } as never);

    renderWithProviders(<MyProgressPage />);

    const submittedRow = screen.getByText('Week 2 test').closest('tr')!;
    expect(within(submittedRow).getByText('7 / 10')).toBeInTheDocument();

    const openRow = screen.getByText('Week 4 quiz').closest('tr')!;
    const cells = within(openRow).getAllByRole('cell');
    expect(cells[cells.length - 1]).toHaveTextContent('');
    expect(within(openRow).queryByText(/\//)).not.toBeInTheDocument();
  });

  it('AC-011-US4-01 shows ErrorBanner without "You are not enrolled in a class." when loading fails', () => {
    vi.mocked(useMyProgress).mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new Error('Progress failed'),
    } as never);

    renderWithProviders(<MyProgressPage />);
    expect(screen.getByRole('alert')).toHaveTextContent('Progress failed');
    expect(screen.queryByText('You are not enrolled in a class.')).not.toBeInTheDocument();
  });
});
