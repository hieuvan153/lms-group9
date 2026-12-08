import { screen, within } from '@testing-library/react';
import { Outlet, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { classDetail } from '../../test/assessment-fixtures';
import { renderWithProviders } from '../../test/render';
import { overview } from '../../test/result-fixtures';
import type { ClassDetail } from '../classes/api';
import * as api from './api';
import { ClassResultsTab } from './ClassResultsTab';

vi.mock('./api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./api')>();
  return { ...actual, useClassResults: vi.fn() };
});

const mockedUseClassResults = vi.mocked(api.useClassResults);

function renderTab(
  overviews: api.AssessmentResultsOverview[],
  cls: ClassDetail = classDetail(),
): void {
  mockedUseClassResults.mockReturnValue({
    data: overviews,
    isLoading: false,
    error: null,
  } as unknown as ReturnType<typeof api.useClassResults>);

  function ClassContext() {
    return <Outlet context={cls} />;
  }
  renderWithProviders(
    <Routes>
      <Route element={<ClassContext />}>
        <Route path="/classes/:classId/results" element={<ClassResultsTab />} />
      </Route>
    </Routes>,
    { route: `/classes/${cls.id}/results` },
  );
}

function lineOf(title: string): HTMLElement {
  const row = screen.getByText(title).closest('tr');
  if (!row) {
    throw new Error(`No table row for ${title}`);
  }
  return row;
}

describe('ClassResultsTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('AC-009-US4-04 export link by role: "Export to Excel" is a link to the export for the responsible lecturer only', () => {
    renderTab([overview()], classDetail({ id: 'c1', myRole: 'responsible' }));

    const link = screen.getByRole('link', { name: 'Export to Excel' });
    expect(link).toHaveAttribute('href', '/api/classes/c1/results/export');
  });

  it('AC-009-US4-04 export link by role: a supporting lecturer sees no "Export to Excel"', () => {
    renderTab([overview()], classDetail({ id: 'c1', myRole: 'supporting' }));

    expect(screen.queryByRole('link', { name: 'Export to Excel' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Export to Excel' })).not.toBeInTheDocument();
    expect(screen.getByText('Week 2 test')).toBeInTheDocument();
  });

  it('AC-009-US1-01 "Open" of a line goes to the results of that assessment in this class', () => {
    renderTab([
      overview({ assessment: { id: 'as3', title: 'Week 2 test' } }),
      overview({ assessment: { id: 'as4', title: 'Week 3 quiz' } }),
    ]);

    expect(within(lineOf('Week 2 test')).getByRole('link', { name: /Open/ })).toHaveAttribute(
      'href',
      '/classes/c1/results/as3',
    );
    expect(within(lineOf('Week 3 quiz')).getByRole('link', { name: /Open/ })).toHaveAttribute(
      'href',
      '/classes/c1/results/as4',
    );
  });

  it('AC-009-US1-01 shows "No assessment with attempts yet." for an overview without assessments', () => {
    renderTab([]);

    expect(screen.getByText('No assessment with attempts yet.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('AC-009-US4-02 AC-009-US1-05 figures of an assessment with studentsWithScore 0 are empty, not 0', () => {
    renderTab([
      overview({
        assessment: { id: 'as3', title: 'Week 2 test' },
        figures: { studentsWithScore: 2, average: 5, highest: 7, lowest: 3 },
      }),
      overview({
        assessment: { id: 'as1', title: 'Week 3 quiz' },
        maxTotal: 5,
        attempts: { submitted: 2, inProgress: 0, cancelled: 0 },
        results: { published: 0, unpublished: 0, notGraded: 2 },
        figures: { studentsWithScore: 0, average: null, highest: null, lowest: null },
      }),
    ]);

    const scored = lineOf('Week 2 test').textContent ?? '';
    expect(scored).toMatch(/7/);
    expect(scored).toMatch(/3/);
    expect(scored).toMatch(/10/);

    const unscored = lineOf('Week 3 quiz');
    expect(unscored.textContent).not.toMatch(/\b5\b/);
    expect(unscored.textContent).not.toMatch(/NaN|null|undefined/);
    // No figure and no "of max": the maximum of this assessment (5) is not printed.
    expect(within(unscored).queryByText(/\/ 5|of 5/)).not.toBeInTheDocument();
  });

  it('AC-009-US1-01 writes the release state in the four texts of the design', () => {
    renderTab([
      overview({ assessment: { id: 'a1', title: 'Quiz none' } }),
      overview({
        assessment: { id: 'a2', title: 'Quiz responses' },
        responsesReleasedAt: '2026-12-10T11:05:00.000Z',
      }),
      overview({
        assessment: { id: 'a3', title: 'Quiz answers' },
        answersReleasedAt: '2026-12-10T11:10:00.000Z',
      }),
      overview({
        assessment: { id: 'a4', title: 'Quiz both' },
        responsesReleasedAt: '2026-12-10T11:05:00.000Z',
        answersReleasedAt: '2026-12-10T11:10:00.000Z',
      }),
    ]);

    expect(within(lineOf('Quiz none')).getByText('Not released')).toBeInTheDocument();
    expect(within(lineOf('Quiz responses')).getByText('Responses released')).toBeInTheDocument();
    expect(within(lineOf('Quiz answers')).getByText('Answers released')).toBeInTheDocument();
    expect(
      within(lineOf('Quiz both')).getByText('Responses and answers released'),
    ).toBeInTheDocument();
  });
});
