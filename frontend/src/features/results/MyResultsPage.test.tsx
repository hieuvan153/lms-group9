import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../test/render';
import { myResultSummary } from '../../test/result-fixtures';
import * as api from './api';
import { MyResultsPage } from './MyResultsPage';

vi.mock('./api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./api')>();
  return { ...actual, useMyResults: vi.fn() };
});

const mockedUseMyResults = vi.mocked(api.useMyResults);

function renderPage(rows: api.MyResultSummary[]): void {
  mockedUseMyResults.mockReturnValue({
    data: { items: rows, meta: { total: rows.length, page: 1, limit: 20 } },
    isLoading: false,
    error: null,
  } as unknown as ReturnType<typeof api.useMyResults>);
  renderWithProviders(<MyResultsPage />, { route: '/my-results' });
}

function lineOf(title: string): HTMLElement {
  const row = screen.getByText(title).closest('tr');
  if (!row) {
    throw new Error(`No table row for ${title}`);
  }
  return row;
}

describe('MyResultsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('AC-009-US3-02 shows "No published results yet." for an empty list', () => {
    renderPage([]);

    expect(screen.getByText('No published results yet.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('AC-009-US3-01 AC-009-US3-04 prints the class, the marks "7 / 10" and the "Counts" mark only when counts is true', () => {
    renderPage([
      myResultSummary({
        attemptId: 'att-1',
        assessment: { id: 'as3', title: 'Week 2 test', kind: 'assessed' },
        counts: true,
      }),
      myResultSummary({
        attemptId: 'att-2',
        attemptNo: 1,
        assessment: { id: 'as1', title: 'Week 3 quiz', kind: 'practice' },
        totalMarks: 4,
        maxTotal: 5,
        counts: false,
      }),
    ]);

    const counting = lineOf('Week 2 test');
    expect(within(counting).getByText('SE101-A')).toBeInTheDocument();
    expect(within(counting).getByText('7 / 10')).toBeInTheDocument();
    expect(within(counting).getByText('Counts')).toBeInTheDocument();

    const other = lineOf('Week 3 quiz');
    expect(within(other).getByText('4 / 5')).toBeInTheDocument();
    expect(within(other).queryByText('Counts')).not.toBeInTheDocument();
  });

  it('AC-009-US3-01 "Open" goes to the attempt of that line, not to the assessment', () => {
    renderPage([
      myResultSummary({
        attemptId: 'att-9',
        assessment: { id: 'as3', title: 'Week 2 test', kind: 'assessed' },
      }),
      myResultSummary({
        attemptId: 'att-8',
        attemptNo: 2,
        assessment: { id: 'as3', title: 'Week 3 quiz', kind: 'practice' },
      }),
    ]);

    expect(within(lineOf('Week 2 test')).getByRole('link', { name: /Open/ })).toHaveAttribute(
      'href',
      '/my-results/att-9',
    );
    expect(within(lineOf('Week 3 quiz')).getByRole('link', { name: /Open/ })).toHaveAttribute(
      'href',
      '/my-results/att-8',
    );
  });

  it('AC-009-US3-08 a cancelled attempt prints "Cancelled" and no marks', () => {
    renderPage([
      myResultSummary({
        assessment: { id: 'as3', title: 'Week 2 test', kind: 'assessed' },
        cancelled: true,
        totalMarks: null,
        counts: false,
      }),
    ]);

    const line = lineOf('Week 2 test');
    expect(within(line).getByText('Cancelled')).toBeInTheDocument();
    expect(within(line).queryByText(/\d \/ \d/)).not.toBeInTheDocument();
    expect(within(line).queryByText('Counts')).not.toBeInTheDocument();
  });
});
