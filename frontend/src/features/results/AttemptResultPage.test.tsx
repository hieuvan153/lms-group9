import { screen, within } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../test/render';
import { resultSummary } from '../../test/result-fixtures';
import * as api from './api';
import { AttemptResultPage } from './AttemptResultPage';

vi.mock('./api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./api')>();
  return { ...actual, useAttemptResult: vi.fn() };
});

const mockedUseAttemptResult = vi.mocked(api.useAttemptResult);

function detail(change: Partial<api.AttemptResultDetail> = {}): api.AttemptResultDetail {
  return {
    attemptId: 'att-1',
    attemptNo: 2,
    attemptStatus: 'submitted',
    startedAt: '2026-12-08T01:00:00.000Z',
    finalizedAt: '2026-12-08T01:30:00.000Z',
    student: { id: 's1', studentCode: '20260001', fullName: 'Student One' },
    assessment: { id: 'as3', title: 'Week 2 test', classId: 'c1' },
    maxTotal: 10,
    counts: true,
    replaced: false,
    versions: [
      resultSummary({
        id: 'r2',
        versionNo: 2,
        totalMarks: 8,
        basis: 'regrade',
        changeReason: 'Accepted rubric clarification on Q3',
        createdBy: { id: 'l1', fullName: 'Lecturer One' },
      }),
      resultSummary({ id: 'r1', versionNo: 1, totalMarks: 7 }),
    ],
    items: [
      {
        assessmentItemId: 'item-1',
        position: 1,
        maxMark: 4,
        questionType: 'true_false',
        prompt: 'A product backlog is closed once the first sprint starts.',
        options: [
          { position: 1, content: 'True' },
          { position: 2, content: 'False' },
        ],
        response: { selectedPosition: 2, textAnswer: null },
        awardedMark: 4,
        correctPosition: 2,
        acceptedAnswers: [],
        feedback: null,
        markingVersionNo: 1,
      },
    ],
    ...change,
  };
}

function renderPage(value: api.AttemptResultDetail): void {
  mockedUseAttemptResult.mockReturnValue({
    data: value,
    isLoading: false,
    error: null,
  } as unknown as ReturnType<typeof api.useAttemptResult>);
  renderWithProviders(
    <Routes>
      <Route path="/classes/:classId/attempts/:attemptId/result" element={<AttemptResultPage />} />
    </Routes>,
    { route: `/classes/c1/attempts/${value.attemptId}/result` },
  );
}

describe('AttemptResultPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('AC-009-US1-06 AC-009-US1-07 shows the student, the versions newest first and the questions', () => {
    renderPage(detail());

    expect(screen.getByRole('heading', { level: 1, name: /Student One/ })).toBeInTheDocument();
    expect(screen.getByText('20260001')).toBeInTheDocument();
    const versions = screen.getByRole('table');
    const rows = within(versions).getAllByRole('row');
    expect(rows).toHaveLength(3);
    expect(within(rows[1]).getByText('Version 2')).toBeInTheDocument();
    expect(within(rows[1]).getByText('Accepted rubric clarification on Q3')).toBeInTheDocument();
    expect(within(rows[2]).getByText('Version 1')).toBeInTheDocument();
    expect(
      screen.getByText('A product backlog is closed once the first sprint starts.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'False' })).toBeChecked();
    expect(
      screen.queryByText('This attempt was cancelled. Its result does not count.'),
    ).not.toBeInTheDocument();
  });

  it('AC-009-US1-07 the current version (the newest) is marked, the earlier ones are not', () => {
    renderPage(detail());

    const rows = within(screen.getByRole('table')).getAllByRole('row');
    expect(within(rows[1]).getByText('Current')).toBeInTheDocument();
    expect(rows[1]).toHaveAttribute('aria-current', 'true');
    expect(within(rows[2]).queryByText('Current')).not.toBeInTheDocument();
    expect(rows[2]).not.toHaveAttribute('aria-current');
    expect(screen.getAllByText('Current')).toHaveLength(1);
  });

  it('AC-009-US1-06 the eyebrow leads back to the results of the assessment', () => {
    renderPage(detail());

    expect(screen.getByRole('link', { name: 'Week 2 test · Results' })).toHaveAttribute(
      'href',
      '/classes/c1/results/as3',
    );
  });

  it('AC-009-US1-04 a cancelled attempt: the notice stands above the versions table, the record stays', () => {
    renderPage(detail({ attemptStatus: 'cancelled', counts: false }));

    const notice = screen.getByText('This attempt was cancelled. Its result does not count.');
    const table = screen.getByRole('table');
    expect(notice.compareDocumentPosition(table)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(screen.queryByText('Counts')).not.toBeInTheDocument();
    expect(
      screen.getByText('A product backlog is closed once the first sprint starts.'),
    ).toBeInTheDocument();
  });
});
