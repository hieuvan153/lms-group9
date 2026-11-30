import { fireEvent, screen, waitFor } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, http } from '../../shared/api/http';
import { approval, lecturerThree, midterm } from '../../test/assessment-fixtures';
import { renderWithProviders } from '../../test/render';
import type { AssessmentDetail } from './api';
import { ExamReviewPage } from './ExamReviewPage';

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

/** The exam as the lead lecturer reads it: no teaching assignment, a pending request. */
const pendingExam = midterm({
  status: 'pending_approval',
  myClassRole: null,
  canDecideApproval: true,
  approvals: [approval()],
});

function renderReview(answer: () => Promise<unknown>): void {
  vi.mocked(http.get).mockImplementation((path: string) => {
    if (path === '/assessments/a2') {
      return answer() as never;
    }
    return new Promise(() => undefined) as never;
  });
  renderWithProviders(
    <Routes>
      <Route path="/exam-approvals/:assessmentId" element={<ExamReviewPage />} />
    </Routes>,
    { route: '/exam-approvals/a2' },
  );
}

function renderExam(detail: AssessmentDetail): void {
  renderReview(() => Promise.resolve({ data: detail }));
}

async function pageLoaded(): Promise<void> {
  await screen.findByRole('heading', { level: 1, name: 'Midterm exam' });
}

describe('ExamReviewPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('AC-006-US3-14 shows the exam read-only with its questions and answer keys', async () => {
    renderExam(pendingExam);
    await pageLoaded();

    expect(screen.getByText('Prompt of question 1?')).toBeInTheDocument();
    expect(screen.getByText('Prompt of question 2?')).toBeInTheDocument();
    expect(screen.getAllByText('Correct')).toHaveLength(2);
    expect(screen.getByText('SE101-A · SE101 Software Engineering')).toBeInTheDocument();
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Approve' })).toBeInTheDocument();
  });

  it('AC-006-US3-03 "Reject" with an empty reason sends nothing and shows the message', async () => {
    renderExam(pendingExam);
    await pageLoaded();

    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));

    expect(await screen.findByText('Enter the reason for the rejection.')).toBeInTheDocument();
    expect(screen.getByLabelText('Reason')).toHaveAttribute('aria-invalid', 'true');
    expect(http.post).not.toHaveBeenCalled();
  });

  it('AC-006-US3-03 rejects the pending request with the reason', async () => {
    renderExam(pendingExam);
    vi.mocked(http.post).mockResolvedValue({ data: approval({ status: 'rejected' }) });
    await pageLoaded();

    fireEvent.change(screen.getByLabelText('Reason'), {
      target: { value: '  Add a question on Scrum events.  ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));

    await waitFor(() =>
      expect(http.post).toHaveBeenCalledWith('/assessment-approvals/ap1/decision', {
        decision: 'rejected',
        note: 'Add a question on Scrum events.',
      }),
    );
  });

  it('AC-006-US3-02 approves the pending request', async () => {
    renderExam(pendingExam);
    vi.mocked(http.post).mockResolvedValue({ data: approval({ status: 'approved' }) });
    await pageLoaded();

    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));

    await waitFor(() =>
      expect(http.post).toHaveBeenCalledWith('/assessment-approvals/ap1/decision', {
        decision: 'approved',
      }),
    );
  });

  it('AC-006-US3-12 shows no action and the notice for a withdrawn exam', async () => {
    renderExam(
      midterm({
        status: 'draft',
        myClassRole: null,
        canDecideApproval: false,
        approvals: [approval({ withdrawn: true })],
      }),
    );
    await pageLoaded();

    expect(screen.getByText('The lecturer withdrew this exam from approval.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reject' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Reason')).not.toBeInTheDocument();
  });

  it('AC-006-US3-09 shows no action once the request is decided', async () => {
    renderExam(
      midterm({
        status: 'approved',
        myClassRole: null,
        canDecideApproval: false,
        approvals: [
          approval({
            status: 'approved',
            decidedBy: lecturerThree,
            decidedAt: '2026-11-27T03:00:00.000Z',
          }),
        ],
      }),
    );
    await pageLoaded();

    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reject' })).not.toBeInTheDocument();
    expect(
      screen.queryByText('The lecturer withdrew this exam from approval.'),
    ).not.toBeInTheDocument();
  });

  it('AC-006-US3-04 shows "Not allowed" when the API refuses the exam', async () => {
    renderReview(() => Promise.reject(new ApiError(403, 'not_allowed', 'Not allowed')));

    expect(await screen.findByText('Access Denied (403)')).toBeInTheDocument();
  });
});
