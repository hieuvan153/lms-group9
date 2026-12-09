import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { formatDateTime } from '../../shared/ui/format';
import { renderWithProviders } from '../../test/render';
import * as api from './api';
import { MyAssessmentsPage } from './MyAssessmentsPage';

vi.mock('./api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./api')>();
  return { ...actual, useMyAssessments: vi.fn(), useStartAttempt: vi.fn() };
});

const mockedUseMyAssessments = vi.mocked(api.useMyAssessments);
const mockedUseStartAttempt = vi.mocked(api.useStartAttempt);

function assessment(change: Partial<api.StudentAssessment>): api.StudentAssessment {
  return {
    id: 'asm-1',
    title: 'Week 2 test',
    instructions: null,
    class: { id: 'class-1', classCode: 'SE101-A', courseTitle: 'Software Engineering' },
    kind: 'assessed',
    purpose: 'midterm',
    openAt: '2026-12-01T01:00:00.000Z',
    closeAt: '2026-12-10T11:00:00.000Z',
    durationMinutes: 30,
    scorePolicy: 'latest',
    attemptsAllowed: 2,
    attemptsUsed: 1,
    attemptsLeft: 1,
    state: 'open',
    makeupUntil: null,
    inProgressAttempt: null,
    lastAttempt: null,
    ...change,
  };
}

function renderRows(rows: api.StudentAssessment[]): void {
  mockedUseMyAssessments.mockReturnValue({
    data: { data: rows },
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  } as unknown as ReturnType<typeof api.useMyAssessments>);
  renderWithProviders(<MyAssessmentsPage />, { route: '/my-assessments' });
}

describe('MyAssessmentsPage make-up row (T065)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedUseStartAttempt.mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof api.useStartAttempt>);
  });

  it('AC-010-US4-05 an assessment that has closed but has a make-up window is open, shows its end and offers "Start"', () => {
    const until = '2026-12-15T16:59:00.000Z';
    renderRows([
      assessment({ title: 'Week 2 test', makeupUntil: until }),
      assessment({ id: 'asm-2', title: 'Week 1 quiz', state: 'closed', attemptsLeft: 0 }),
    ]);

    const row = screen.getByText('Week 2 test').closest('article') as HTMLElement;
    expect(
      within(row).getByText(`Make-up attempt until ${formatDateTime(until)}`),
    ).toBeInTheDocument();
    expect(within(row).getByRole('button', { name: 'Start' })).toBeInTheDocument();

    const other = screen.getByText('Week 1 quiz').closest('article') as HTMLElement;
    expect(within(other).queryByText(/Make-up attempt until/)).not.toBeInTheDocument();
    expect(within(other).queryByRole('button', { name: 'Start' })).not.toBeInTheDocument();
  });
});
