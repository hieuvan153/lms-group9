import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { http } from '../../shared/api/http';
import { approval, lecturerThree } from '../../test/assessment-fixtures';
import { renderWithProviders } from '../../test/render';
import type { ApprovalRequest } from './api';
import { ExamApprovalsPage } from './ExamApprovalsPage';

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

function answerList(rows: ApprovalRequest[]): void {
  vi.mocked(http.get).mockImplementation((path: string) => {
    if (path.startsWith('/assessment-approvals')) {
      return Promise.resolve({
        data: rows,
        meta: { total: rows.length, page: 1, limit: 100 },
      }) as never;
    }
    return new Promise(() => undefined) as never;
  });
}

describe('ExamApprovalsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('AC-006-US3-01 lists the pending requests with class, course and submitter, linked to the exam', async () => {
    answerList([approval()]);
    renderWithProviders(<ExamApprovalsPage />);

    const link = await screen.findByRole('link', { name: 'Open Midterm exam' });
    expect(link).toHaveAttribute('href', '/exam-approvals/a2');
    expect(screen.getByText('SE101-A')).toBeInTheDocument();
    expect(screen.getByText('SE101 Software Engineering')).toBeInTheDocument();
    expect(screen.getByText('Lecturer Two')).toBeInTheDocument();
    expect(http.get).toHaveBeenCalledWith(expect.stringContaining('status=pending'));
  });

  it('AC-006-US3-04 says so when no exam is waiting', async () => {
    answerList([]);
    renderWithProviders(<ExamApprovalsPage />);

    expect(await screen.findByText('No exam is waiting for your approval.')).toBeInTheDocument();
  });

  it('AC-006-US3-02 lists the decided requests through the filter', async () => {
    answerList([]);
    renderWithProviders(<ExamApprovalsPage />);
    await screen.findByText('No exam is waiting for your approval.');

    answerList([
      approval({ status: 'approved', decidedBy: lecturerThree, decidedAt: '2026-11-27T03:00:00Z' }),
    ]);
    fireEvent.change(screen.getByLabelText('Requests'), { target: { value: 'approved' } });

    await waitFor(() =>
      expect(http.get).toHaveBeenCalledWith(expect.stringContaining('status=approved')),
    );
    await screen.findByRole('link', { name: 'Open Midterm exam' });
    expect(within(screen.getByRole('table')).getByText('Approved')).toBeInTheDocument();
  });
});
