import { fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, http } from '../../shared/api/http';
import { classDetail } from '../../test/assessment-fixtures';
import { renderWithProviders } from '../../test/render';
import type { ExamWindowRow } from './api';
import { ExamWindowsPage } from './ExamWindowsPage';

vi.mock('../../shared/api/http', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../shared/api/http')>();
  return {
    ...actual,
    http: {
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
      upload: vi.fn(),
    },
  };
});

const published: ExamWindowRow = {
  assessmentId: 'a2',
  title: 'Midterm exam',
  purpose: 'midterm',
  status: 'published',
  openAt: '2026-12-10T02:00:00.000Z',
  closeAt: '2026-12-10T04:00:00.000Z',
  windowStartsAt: '2026-12-10T01:00:00.000Z',
  windowEndsAt: '2026-12-10T05:00:00.000Z',
  recordedBy: { id: 'user-a1', fullName: 'Admin One' },
};

const draftFinal: ExamWindowRow = {
  assessmentId: 'a3',
  title: 'Final exam',
  purpose: 'final',
  status: 'draft',
  openAt: null,
  closeAt: null,
  windowStartsAt: null,
  windowEndsAt: null,
  recordedBy: null,
};

function answerGet(): void {
  vi.mocked(http.get).mockImplementation((path: string) => {
    if (path.startsWith('/classes?')) {
      return Promise.resolve({
        data: [classDetail()],
        meta: { total: 1, page: 1, limit: 100 },
      }) as never;
    }
    if (path === '/classes/c1/exam-windows') {
      return Promise.resolve({ data: [published, draftFinal] }) as never;
    }
    return new Promise(() => undefined) as never;
  });
}

async function chooseClass(): Promise<HTMLElement> {
  const select = await screen.findByLabelText('Class');
  await screen.findByRole('option', { name: 'SE101-A · SE101 Software Engineering' });
  fireEvent.change(select, { target: { value: 'c1' } });
  return screen.findByRole('table');
}

describe('ExamWindowsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('AC-006-US4-06 lists title, purpose, state, times, window and recorder, and nothing of the questions', async () => {
    answerGet();
    renderWithProviders(<ExamWindowsPage />);

    const table = await chooseClass();

    const heads = within(table)
      .getAllByRole('columnheader')
      .map((h) => h.textContent);
    expect(heads).toEqual([
      'Exam',
      'Purpose',
      'State',
      'Opens',
      'Closes',
      'Window',
      'Recorded by',
      'Actions',
    ]);
    const [, first, second] = within(table).getAllByRole('row');
    expect(within(first).getByText('Midterm exam')).toBeInTheDocument();
    expect(within(first).getByText('Published')).toBeInTheDocument();
    expect(
      within(first).getByText('2026-12-10 08:00:00 – 2026-12-10 12:00:00'),
    ).toBeInTheDocument();
    expect(within(first).getByText('Admin One')).toBeInTheDocument();
    expect(within(second).getByText('Final')).toBeInTheDocument();
    expect(within(second).getByText('Not recorded')).toBeInTheDocument();
    expect(http.get).not.toHaveBeenCalledWith(expect.stringContaining('/assessments/'));
  });

  it('AC-006-US4-08 shows a 409 exam_window_locked answer for a published exam', async () => {
    answerGet();
    vi.mocked(http.put).mockRejectedValue(
      new ApiError(409, 'exam_window_locked', 'The exam window of a published exam cannot change.'),
    );
    renderWithProviders(<ExamWindowsPage />);
    const table = await chooseClass();

    fireEvent.click(within(table).getByRole('button', { name: 'Change window: Midterm exam' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Save window' }));

    expect(
      await screen.findByText('The exam window of a published exam cannot change.'),
    ).toBeInTheDocument();
  });
});
