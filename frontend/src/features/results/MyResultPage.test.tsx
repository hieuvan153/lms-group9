import { screen, within, type RenderResult } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { formatDateTime } from '../../shared/ui/format';
import { renderWithProviders } from '../../test/render';
import { myResultDetail } from '../../test/result-fixtures';
import * as api from './api';
import { MyResultPage } from './MyResultPage';

vi.mock('./api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./api')>();
  return { ...actual, useMyResult: vi.fn() };
});

const mockedUseMyResult = vi.mocked(api.useMyResult);

function renderPage(detail: api.MyResultDetail): RenderResult {
  mockedUseMyResult.mockReturnValue({
    data: detail,
    isLoading: false,
    error: null,
  } as unknown as ReturnType<typeof api.useMyResult>);
  return renderWithProviders(
    <Routes>
      <Route path="/my-results/:attemptId" element={<MyResultPage />} />
    </Routes>,
    { route: `/my-results/${detail.attemptId}` },
  );
}

describe('MyResultPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('AC-009-US3-06 level marks: the total, the numbered questions with their maximum and both notices; no question text', () => {
    renderPage(myResultDetail());

    expect(screen.getAllByText(/7 \/ 10/).length).toBeGreaterThan(0);
    expect(screen.getByText('Question 1 · max 4')).toBeInTheDocument();
    expect(screen.getByText('Question 2 · max 3')).toBeInTheDocument();
    expect(screen.getByText('Question 3 · max 3')).toBeInTheDocument();
    expect(screen.getByText('Your responses have not been released.')).toBeInTheDocument();
    expect(screen.getByText('The correct answers have not been released.')).toBeInTheDocument();

    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
    expect(screen.queryByText(/Correct answer/)).not.toBeInTheDocument();
    expect(screen.queryByText(/No answer/)).not.toBeInTheDocument();
    expect(screen.queryByText(/\d \/ \d marks/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Corrected/)).not.toBeInTheDocument();
  });

  it('AC-009-US3-01 the eyebrow leads back to the list "My results"', () => {
    renderPage(myResultDetail());

    expect(screen.getByRole('link', { name: 'My results' })).toHaveAttribute('href', '/my-results');
  });

  it('AC-009-US5-01 AC-009-US5-02 the notices follow the level of the release', () => {
    const { unmount } = renderPage(
      myResultDetail({
        level: 'responses',
        responsesReleasedAt: '2026-12-09T04:05:00.000Z',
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
          },
        ],
      }),
    );
    expect(
      screen.getByText('A product backlog is closed once the first sprint starts.'),
    ).toBeInTheDocument();
    expect(screen.getByText('The correct answers have not been released.')).toBeInTheDocument();
    expect(screen.queryByText('Your responses have not been released.')).not.toBeInTheDocument();
    unmount();

    renderPage(
      myResultDetail({
        level: 'answers',
        responsesReleasedAt: '2026-12-09T04:05:00.000Z',
        answersReleasedAt: '2026-12-09T04:10:00.000Z',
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
            awardedMark: 0,
            correctPosition: 1,
            acceptedAnswers: [],
            feedback: null,
          },
        ],
      }),
    );
    expect(
      screen.queryByText('The correct answers have not been released.'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Your responses have not been released.')).not.toBeInTheDocument();
    expect(screen.getByText(/0 \/ 4/)).toBeInTheDocument();
  });

  it('AC-009-US3-05 corrected: the "Corrected" notice with the history table of the published versions', () => {
    const second = '2026-12-09T05:20:00.000Z';
    const first = '2026-12-08T03:12:44.101Z';
    renderPage(
      myResultDetail({
        versionNo: 2,
        totalMarks: 8,
        corrected: true,
        history: [
          {
            versionNo: 2,
            totalMarks: 8,
            publishedAt: second,
            changeReason: 'Accepted rubric clarification on Q3',
          },
          { versionNo: 1, totalMarks: 7, publishedAt: first, changeReason: null },
        ],
      }),
    );

    expect(screen.getAllByText(/Corrected/).length).toBeGreaterThan(0);
    const history = screen.getByRole('table');
    expect(within(history).getByText('Accepted rubric clarification on Q3')).toBeInTheDocument();
    expect(within(history).getByText(formatDateTime(second))).toBeInTheDocument();
    expect(within(history).getByText(formatDateTime(first))).toBeInTheDocument();
    expect(within(history).getAllByRole('row')).toHaveLength(3);
  });

  it('does not report a correction when version 2 is the first published version', () => {
    renderPage(
      myResultDetail({
        versionNo: 2,
        totalMarks: 8,
        corrected: true,
        history: [
          {
            versionNo: 2,
            totalMarks: 8,
            publishedAt: '2026-12-09T05:20:00.000Z',
            changeReason: 'Answer key corrected',
          },
        ],
      }),
    );

    expect(screen.getByRole('heading', { name: /8 \/ 10/ })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Corrected result' })).not.toBeInTheDocument();
  });

  it('AC-009-US3-08 cancelled: "This attempt was cancelled." and no total, no history and no question', () => {
    renderPage(
      myResultDetail({
        cancelled: true,
        totalMarks: null,
        counts: false,
        corrected: false,
        history: [],
        items: [],
      }),
    );

    expect(screen.getByText('This attempt was cancelled.')).toBeInTheDocument();
    expect(screen.queryByText(/\d \/ 10/)).not.toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByText(/Question \d/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Corrected/)).not.toBeInTheDocument();
    expect(screen.queryByText('Your responses have not been released.')).not.toBeInTheDocument();
    expect(
      screen.queryByText('The correct answers have not been released.'),
    ).not.toBeInTheDocument();
  });
});
