import { screen, within } from '@testing-library/react';
import { Outlet, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { classDetail } from '../../test/assessment-fixtures';
import { renderWithProviders } from '../../test/render';
import { attemptRow, overview } from '../../test/result-fixtures';
import type { ClassDetail } from '../classes/api';
import * as api from './api';
import { ClassResultsPage } from './ClassResultsPage';

// Feature 010, tasks T036 and T050: the links "Regrade a question", "Exceptions" and "Cancel attempt".
vi.mock('./api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./api')>();
  return {
    ...actual,
    useClassResults: vi.fn(),
    useAssessmentResults: vi.fn(),
    usePublishResults: vi.fn(),
    useReleaseResponses: vi.fn(),
    useReleaseAnswers: vi.fn(),
  };
});

const idle = { mutateAsync: vi.fn(), isPending: false };

function renderPage(options: {
  cls?: ClassDetail;
  cancelled?: boolean;
  rows?: api.AttemptResultRow[];
}): void {
  const { cls = classDetail(), cancelled = false, rows = [attemptRow()] } = options;
  const base = overview();
  vi.mocked(api.useClassResults).mockReturnValue({
    data: [
      {
        ...base,
        assessment: { ...base.assessment, status: cancelled ? 'cancelled' : 'published' },
      },
    ],
    isLoading: false,
    error: null,
  } as unknown as ReturnType<typeof api.useClassResults>);
  vi.mocked(api.useAssessmentResults).mockReturnValue({
    data: { items: rows, meta: { total: rows.length, page: 1, limit: 20 } },
    isLoading: false,
    error: null,
  } as unknown as ReturnType<typeof api.useAssessmentResults>);

  function ClassContext() {
    return <Outlet context={cls} />;
  }
  renderWithProviders(
    <Routes>
      <Route element={<ClassContext />}>
        <Route path="/classes/:classId/results/:assessmentId" element={<ClassResultsPage />} />
      </Route>
    </Routes>,
    { route: `/classes/${cls.id}/results/as3` },
  );
}

describe('ClassResultsPage links of feature 010', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.usePublishResults).mockReturnValue(
      idle as unknown as ReturnType<typeof api.usePublishResults>,
    );
    vi.mocked(api.useReleaseResponses).mockReturnValue(
      idle as unknown as ReturnType<typeof api.useReleaseResponses>,
    );
    vi.mocked(api.useReleaseAnswers).mockReturnValue(
      idle as unknown as ReturnType<typeof api.useReleaseAnswers>,
    );
  });

  it('AC-010-US3-01 AC-010-US4-09 AC-010-US4-14 the responsible lecturer has the three links, each to its page', () => {
    renderPage({
      rows: [
        attemptRow({ attemptId: 'a1' }),
        attemptRow({ attemptId: 'a2', attemptStatus: 'cancelled', result: null }),
      ],
    });

    expect(screen.getByRole('link', { name: 'Regrade a question' })).toHaveAttribute(
      'href',
      '/classes/c1/results/as3/regrade',
    );
    expect(screen.getByRole('link', { name: 'Exceptions' })).toHaveAttribute(
      'href',
      '/classes/c1/assessments/as3/exceptions',
    );
    const cancelLinks = screen.getAllByRole('link', { name: /^Cancel attempt/ });
    expect(cancelLinks).toHaveLength(1);
    expect(cancelLinks[0]).toHaveAttribute(
      'href',
      '/classes/c1/assessments/as3/exceptions?cancel=a1',
    );
  });

  it('AC-010-US3-09 AC-010-US4-13 AC-010-US4-14 the supporting lecturer may read the exceptions but not regrade or cancel', () => {
    renderPage({ cls: classDetail({ myRole: 'supporting' }) });

    expect(screen.getByRole('link', { name: 'Exceptions' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Regrade a question' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^Cancel attempt/ })).not.toBeInTheDocument();
  });

  it('AC-010-US4-19 the links stay shown in a closed class', () => {
    renderPage({ cls: classDetail({ status: 'closed', readOnly: true }) });

    expect(screen.getByRole('link', { name: 'Regrade a question' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Exceptions' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /^Cancel attempt/ })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Publish results' })).not.toBeInTheDocument();
  });

  it('a cancelled assessment hides all three links (G4)', () => {
    renderPage({ cancelled: true });

    const page = screen.getByTestId('class-results-page');
    expect(
      within(page).queryByRole('link', { name: 'Regrade a question' }),
    ).not.toBeInTheDocument();
    expect(within(page).queryByRole('link', { name: 'Exceptions' })).not.toBeInTheDocument();
    expect(within(page).queryByRole('link', { name: /^Cancel attempt/ })).not.toBeInTheDocument();
  });
});
