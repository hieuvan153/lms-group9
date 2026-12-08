import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Outlet, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../shared/api/errors';
import { formatDateTime } from '../../shared/ui/format';
import { classDetail } from '../../test/assessment-fixtures';
import { renderWithProviders } from '../../test/render';
import { attemptRow, overview, resultSummary } from '../../test/result-fixtures';
import type { ClassDetail } from '../classes/api';
import * as api from './api';
import { ClassResultsPage } from './ClassResultsPage';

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

const mockedUseClassResults = vi.mocked(api.useClassResults);
const mockedUseAssessmentResults = vi.mocked(api.useAssessmentResults);
const mockedUsePublishResults = vi.mocked(api.usePublishResults);
const mockedUseReleaseResponses = vi.mocked(api.useReleaseResponses);
const mockedUseReleaseAnswers = vi.mocked(api.useReleaseAnswers);

const publish = vi.fn();
const releaseResponses = vi.fn();
const releaseAnswers = vi.fn();

const closedClass = classDetail({ status: 'closed', readOnly: true });

/** Shows the page the way the router does: inside the class page, which gives the class by context. */
function renderPage(options: {
  cls?: ClassDetail;
  overviews?: api.AssessmentResultsOverview[];
  rows?: api.AttemptResultRow[];
}): void {
  const { cls = classDetail(), overviews = [overview()], rows = [attemptRow()] } = options;
  mockedUseClassResults.mockReturnValue({
    data: overviews,
    isLoading: false,
    error: null,
  } as unknown as ReturnType<typeof api.useClassResults>);
  mockedUseAssessmentResults.mockReturnValue({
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

function rowOf(studentCode: string): HTMLElement {
  const row = screen.getByText(new RegExp(studentCode)).closest('tr');
  if (!row) {
    throw new Error(`No table row for ${studentCode}`);
  }
  return row;
}

describe('ClassResultsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    publish.mockResolvedValue({ publishedCount: 2, publishedAt: '2026-12-09T04:00:00.000Z' });
    releaseResponses.mockResolvedValue({
      id: 'as3',
      responsesReleasedAt: '2026-12-09T04:05:00.000Z',
      answersReleasedAt: null,
    });
    releaseAnswers.mockResolvedValue({
      id: 'as3',
      responsesReleasedAt: null,
      answersReleasedAt: '2026-12-09T04:10:00.000Z',
    });
    mockedUsePublishResults.mockReturnValue({
      mutateAsync: publish,
      isPending: false,
    } as unknown as ReturnType<typeof api.usePublishResults>);
    mockedUseReleaseResponses.mockReturnValue({
      mutateAsync: releaseResponses,
      isPending: false,
    } as unknown as ReturnType<typeof api.useReleaseResponses>);
    mockedUseReleaseAnswers.mockReturnValue({
      mutateAsync: releaseAnswers,
      isPending: false,
    } as unknown as ReturnType<typeof api.useReleaseAnswers>);
  });

  describe('review (story 1)', () => {
    it('AC-009-US1-04 marks cell: "7 / 10", "0 / 10" for a total of 0, "Not graded" and "Cancelled"', () => {
      renderPage({
        rows: [
          attemptRow({ attemptId: 'a1', student: student('20260001') }),
          attemptRow({
            attemptId: 'a2',
            student: student('20260002'),
            result: resultSummary({ id: 'r2', totalMarks: 0 }),
          }),
          attemptRow({ attemptId: 'a3', student: student('20260003'), result: null }),
          attemptRow({
            attemptId: 'a4',
            student: student('20260004'),
            attemptStatus: 'cancelled',
            result: null,
          }),
        ],
      });

      expect(within(rowOf('20260001')).getByText('7 / 10')).toBeInTheDocument();
      expect(within(rowOf('20260002')).getByText('0 / 10')).toBeInTheDocument();
      expect(within(rowOf('20260003')).getByText('Not graded')).toBeInTheDocument();
      const cancelled = rowOf('20260004');
      expect(within(cancelled).getAllByText('Cancelled').length).toBeGreaterThan(0);
      expect(within(cancelled).queryByText(/\d \/ 10/)).not.toBeInTheDocument();
      expect(within(cancelled).queryByText('Not graded')).not.toBeInTheDocument();
    });

    it('AC-009-US1-03 Counts: the marks "Counts" and "Replaced" follow `counts` and `replaced`', () => {
      renderPage({
        rows: [
          attemptRow({ attemptId: 'a1', student: student('20260001'), counts: true }),
          attemptRow({ attemptId: 'a2', student: student('20260002'), replaced: true }),
          attemptRow({ attemptId: 'a3', student: student('20260003') }),
        ],
      });

      const counting = rowOf('20260001');
      expect(within(counting).getByText('Counts')).toBeInTheDocument();
      expect(within(counting).queryByText('Replaced')).not.toBeInTheDocument();
      const replaced = rowOf('20260002');
      expect(within(replaced).getByText('Replaced')).toBeInTheDocument();
      expect(within(replaced).queryByText('Counts')).not.toBeInTheDocument();
      const plain = rowOf('20260003');
      expect(within(plain).queryByText('Counts')).not.toBeInTheDocument();
      expect(within(plain).queryByText('Replaced')).not.toBeInTheDocument();
    });

    it('AC-009-US1-02 shows "Not published", "Published" with the date, and "published: version 1" when the current version is 2', () => {
      const publishedAt = '2026-12-08T03:12:44.101Z';
      renderPage({
        rows: [
          attemptRow({
            attemptId: 'a1',
            student: student('20260001'),
            result: resultSummary({ versionNo: 1, publishedAt }),
            publishedVersionNo: 1,
          }),
          attemptRow({
            attemptId: 'a2',
            student: student('20260002'),
            result: resultSummary({ id: 'r2', versionNo: 2, publishedAt: null }),
            publishedVersionNo: 1,
          }),
          attemptRow({ attemptId: 'a3', student: student('20260003') }),
        ],
      });

      const published = rowOf('20260001');
      expect(within(published).getByText('Published')).toBeInTheDocument();
      expect(within(published).getByText(formatDateTime(publishedAt))).toBeInTheDocument();
      expect(within(published).queryByText('Not published')).not.toBeInTheDocument();
      expect(within(published).queryByText(/published: version/)).not.toBeInTheDocument();

      const newer = rowOf('20260002');
      expect(within(newer).getByText('Not published')).toBeInTheDocument();
      expect(within(newer).getByText(/published: version 1/)).toBeInTheDocument();

      const unpublished = rowOf('20260003');
      expect(within(unpublished).getByText('Not published')).toBeInTheDocument();
      expect(within(unpublished).queryByText(/published: version/)).not.toBeInTheDocument();
    });
  });

  describe('links', () => {
    it('AC-009-US1-06 "Open" of an attempt goes to that attempt of this class, the eyebrow back to the results of the class', () => {
      renderPage({
        cls: classDetail({ id: 'c1', classCode: 'SE101-A' }),
        rows: [
          attemptRow({ attemptId: 'a1', student: student('20260001') }),
          attemptRow({ attemptId: 'a2', student: student('20260002') }),
        ],
      });

      expect(within(rowOf('20260001')).getByRole('link', { name: /Open/ })).toHaveAttribute(
        'href',
        '/classes/c1/attempts/a1/result',
      );
      expect(within(rowOf('20260002')).getByRole('link', { name: /Open/ })).toHaveAttribute(
        'href',
        '/classes/c1/attempts/a2/result',
      );
      expect(screen.getByRole('link', { name: 'SE101-A · Results' })).toHaveAttribute(
        'href',
        '/classes/c1/results',
      );
    });
  });

  describe('publish (story 2)', () => {
    it.each([
      ['the responsible lecturer of an open class', classDetail(), 'published', true],
      ['a supporting lecturer', classDetail({ myRole: 'supporting' }), 'published', false],
      ['the responsible lecturer of a closed class', closedClass, 'published', false],
      ['the responsible lecturer of a cancelled assessment', classDetail(), 'cancelled', false],
    ] as const)(
      'AC-009-US2-04 AC-009-US2-09 Publish results by role: %s',
      (_who, cls, status, shown) => {
        renderPage({ cls, overviews: [overview({ assessment: { status } })] });

        if (shown) {
          expect(screen.getByRole('button', { name: 'Publish results' })).toBeInTheDocument();
        } else {
          expect(screen.queryByRole('button', { name: 'Publish results' })).not.toBeInTheDocument();
        }
        // The lines stay readable in every case (AC-009-US1-09).
        expect(screen.getByText(/20260001/)).toBeInTheDocument();
      },
    );

    it('AC-009-US2-10 cancelled assessment: the notice stands above the table and no action is offered', () => {
      renderPage({ overviews: [overview({ assessment: { status: 'cancelled' } })] });

      const notice = screen.getByText(
        'This assessment was cancelled. Nothing more of it is published.',
      );
      const table = screen.getByRole('table');
      expect(notice.compareDocumentPosition(table)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      for (const name of ['Publish results', 'Release responses', 'Release answers']) {
        expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
      }
      expect(screen.getByText(/20260001/)).toBeInTheDocument();
    });

    it('AC-009-US2-10 an assessment that is published shows no cancellation notice', () => {
      renderPage({});

      expect(
        screen.queryByText('This assessment was cancelled. Nothing more of it is published.'),
      ).not.toBeInTheDocument();
    });

    it('AC-009-US2-01 the dialog names the number of unpublished results of the overview, with "Cancel" left of "Publish"', () => {
      renderPage({
        overviews: [overview({ results: { published: 1, unpublished: 3, notGraded: 0 } })],
      });

      fireEvent.click(screen.getByRole('button', { name: 'Publish results' }));

      const dialog = screen.getByRole('dialog');
      expect(
        within(dialog).getByText(
          'Students will see the marks of 3 results. This cannot be undone.',
        ),
      ).toBeInTheDocument();
      const names = within(dialog)
        .getAllByRole('button')
        .map((button) => button.textContent);
      expect(names.indexOf('Cancel')).toBeGreaterThanOrEqual(0);
      expect(names.indexOf('Cancel')).toBeLessThan(names.indexOf('Publish'));
      expect(publish).not.toHaveBeenCalled();
    });

    it('AC-009-US2-01 "Publish" in the dialog sends the publication once', async () => {
      renderPage({});

      fireEvent.click(screen.getByRole('button', { name: 'Publish results' }));
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Publish' }));

      await waitFor(() => expect(publish).toHaveBeenCalledTimes(1));
    });

    it('AC-009-US2-06 nothing new: a publication that answers publishedCount 0 shows "There was nothing new to publish."', async () => {
      publish.mockResolvedValue({ publishedCount: 0, publishedAt: null });
      renderPage({});

      expect(screen.queryByText('There was nothing new to publish.')).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Publish results' }));
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Publish' }));

      expect(await screen.findByText('There was nothing new to publish.')).toBeInTheDocument();
    });

    it('AC-009-US2-09 a 409 answer shows its message above the table', async () => {
      publish.mockRejectedValue(
        new ApiError(409, 'class_closed', 'The class is closed. It is read-only.'),
      );
      renderPage({});

      fireEvent.click(screen.getByRole('button', { name: 'Publish results' }));
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Publish' }));

      const table = screen.getByRole('table');
      await waitFor(() => {
        const aboveTable = screen
          .getAllByText('The class is closed. It is read-only.')
          .filter(
            (node) =>
              node.closest('[role="dialog"]') === null &&
              Boolean(node.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING),
          );
        expect(aboveTable.length).toBeGreaterThan(0);
      });
    });
  });

  describe('releases (story 5)', () => {
    it.each([
      ['the responsible lecturer of an open class', classDetail(), 'published', true],
      ['a supporting lecturer', classDetail({ myRole: 'supporting' }), 'published', false],
      ['the responsible lecturer of a closed class', closedClass, 'published', false],
      ['the responsible lecturer of a cancelled assessment', classDetail(), 'cancelled', false],
    ] as const)('AC-009-US5-06 release buttons by role: %s', (_who, cls, status, shown) => {
      renderPage({ cls, overviews: [overview({ assessment: { status } })] });

      for (const name of ['Release responses', 'Release answers']) {
        if (shown) {
          expect(screen.getByRole('button', { name })).toBeInTheDocument();
        } else {
          expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
        }
      }
    });

    it('AC-009-US5-07 a set release time replaces the button by "Responses released <time>" or "Answers released <time>"', () => {
      const responsesReleasedAt = '2026-12-10T11:05:00.000Z';
      renderPage({ overviews: [overview({ responsesReleasedAt })] });

      expect(
        screen.getByText(`Responses released ${formatDateTime(responsesReleasedAt)}`),
      ).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Release responses' })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Release answers' })).toBeInTheDocument();
    });

    it('AC-009-US5-07 a set answers time replaces "Release answers" and keeps "Release responses"', () => {
      const answersReleasedAt = '2026-12-10T11:10:00.000Z';
      renderPage({ overviews: [overview({ answersReleasedAt })] });

      expect(
        screen.getByText(`Answers released ${formatDateTime(answersReleasedAt)}`),
      ).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Release answers' })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Release responses' })).toBeInTheDocument();
    });

    it('AC-009-US5-02 the dialog of the answers of an assessed assessment says no new attempt can be started', () => {
      renderPage({ overviews: [overview({ assessment: { kind: 'assessed' } })] });

      fireEvent.click(screen.getByRole('button', { name: 'Release answers' }));

      const dialog = screen.getByRole('dialog');
      expect(
        within(dialog).getByText(
          'Students will see the correct answers, the marks per question and the explanations. This cannot be undone.',
        ),
      ).toBeInTheDocument();
      expect(
        within(dialog).getByText('No new attempt can be started afterwards.'),
      ).toBeInTheDocument();
    });

    it('AC-009-US5-05 the dialog of the answers of a practice assessment does not say it', () => {
      renderPage({ overviews: [overview({ assessment: { kind: 'practice' } })] });

      fireEvent.click(screen.getByRole('button', { name: 'Release answers' }));

      const dialog = screen.getByRole('dialog');
      expect(
        within(dialog).getByText(
          'Students will see the correct answers, the marks per question and the explanations. This cannot be undone.',
        ),
      ).toBeInTheDocument();
      expect(
        within(dialog).queryByText('No new attempt can be started afterwards.'),
      ).not.toBeInTheDocument();
    });

    it('AC-009-US5-01 the dialog of the responses states its consequence, and "Release" sends only the responses', async () => {
      renderPage({});

      fireEvent.click(screen.getByRole('button', { name: 'Release responses' }));

      const dialog = screen.getByRole('dialog');
      expect(
        within(dialog).getByText(
          'Students will see the questions and their own answers in their published results. This cannot be undone.',
        ),
      ).toBeInTheDocument();
      const names = within(dialog)
        .getAllByRole('button')
        .map((button) => button.textContent);
      expect(names.indexOf('Cancel')).toBeGreaterThanOrEqual(0);
      expect(names.indexOf('Cancel')).toBeLessThan(names.indexOf('Release'));
      fireEvent.click(within(dialog).getByRole('button', { name: 'Release' }));

      await waitFor(() => expect(releaseResponses).toHaveBeenCalledTimes(1));
      expect(releaseAnswers).not.toHaveBeenCalled();
    });
  });
});

function student(studentCode: string): api.AttemptResultRow['student'] {
  return { id: `id-${studentCode}`, studentCode, fullName: 'Student Name' };
}
