import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { http } from '../../shared/api/http';
import { assessment } from '../../test/assessment-fixtures';
import { renderWithProviders } from '../../test/render';
import type { AssessmentDetail } from './api';
import { CancelAssessmentDialog } from './CancelAssessmentDialog';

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

const PUBLISHED_TEXT =
  'Students can no longer start this assessment. Attempts in progress are cancelled: students who are taking it now are stopped and get no result. Submitted attempts are kept.';
const REPLACEMENT_TEXT = 'The original cannot be replaced a second time.';

const onClose = vi.fn();

function renderDialog(detail: AssessmentDetail): void {
  renderWithProviders(<CancelAssessmentDialog assessment={detail} onClose={onClose} />);
}

describe('CancelAssessmentDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('AC-006-US6-05 an empty reason sends nothing and shows the message', async () => {
    renderDialog(assessment({ status: 'published' }));

    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel assessment' }));

    expect(await screen.findByText('Enter the reason for the cancellation.')).toBeInTheDocument();
    expect(screen.getByLabelText('Reason')).toHaveAttribute('aria-invalid', 'true');
    expect(http.post).not.toHaveBeenCalled();
  });

  it('AC-006-US6-01 cancels with the reason', async () => {
    const published = assessment({ status: 'published' });
    vi.mocked(http.post).mockResolvedValue({ data: { ...published, status: 'cancelled' } });
    renderDialog(published);

    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: '  Withdrawn  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel assessment' }));

    await waitFor(() =>
      expect(http.post).toHaveBeenCalledWith('/assessments/a1/cancel', { reason: 'Withdrawn' }),
    );
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it('AC-006-US6-06 says for a published assessment that attempts in progress are cancelled and submitted ones kept', () => {
    renderDialog(assessment({ status: 'published' }));

    expect(screen.getByText(PUBLISHED_TEXT)).toBeInTheDocument();
    expect(screen.queryByText(REPLACEMENT_TEXT)).not.toBeInTheDocument();
  });

  it('AC-006-US6-02 warns for a replacement draft that the original cannot be replaced again', () => {
    renderDialog(assessment({ replacesAssessmentId: 'a0' }));

    expect(screen.getByText(REPLACEMENT_TEXT)).toBeInTheDocument();
    expect(screen.queryByText(PUBLISHED_TEXT)).not.toBeInTheDocument();
  });

  it('AC-006-US6-02 shows neither text for a draft', () => {
    renderDialog(assessment());

    expect(screen.queryByText(PUBLISHED_TEXT)).not.toBeInTheDocument();
    expect(screen.queryByText(REPLACEMENT_TEXT)).not.toBeInTheDocument();
  });
});
