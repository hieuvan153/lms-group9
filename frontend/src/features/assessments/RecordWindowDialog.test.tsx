import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, http } from '../../shared/api/http';
import { renderWithProviders } from '../../test/render';
import type { ExamWindowRow } from './api';
import { RecordWindowDialog } from './RecordWindowDialog';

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

const row: ExamWindowRow = {
  assessmentId: 'a2',
  title: 'Midterm exam',
  purpose: 'midterm',
  status: 'approved',
  openAt: '2026-12-10T02:00:00.000Z',
  closeAt: '2026-12-10T04:00:00.000Z',
  windowStartsAt: null,
  windowEndsAt: null,
  recordedBy: null,
};

const onClose = vi.fn();
const onSaved = vi.fn();

function renderDialog(): void {
  renderWithProviders(<RecordWindowDialog row={row} onClose={onClose} onSaved={onSaved} />);
}

function fillWindow(start: string, end: string): void {
  fireEvent.change(screen.getByLabelText('Start'), { target: { value: start } });
  fireEvent.change(screen.getByLabelText('End'), { target: { value: end } });
}

describe('RecordWindowDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('AC-006-US4-01 records the window with the times and their offset', async () => {
    vi.mocked(http.put).mockResolvedValue({ data: { ...row } });
    renderDialog();
    expect(
      screen.getByText(/Opens 2026-12-10 09:00:00 · Closes 2026-12-10 11:00:00/),
    ).toBeInTheDocument();

    fillWindow('2026-12-10T08:00', '2026-12-10T12:00');
    fireEvent.click(screen.getByRole('button', { name: 'Save window' }));

    await waitFor(() =>
      expect(http.put).toHaveBeenCalledWith('/assessments/a2/exam-window', {
        startsAt: '2026-12-10T08:00:00+07:00',
        endsAt: '2026-12-10T12:00:00+07:00',
      }),
    );
    expect(onSaved).toHaveBeenCalled();
  });

  it('AC-006-US4-01 an end that is not after the start shows the message and sends nothing', async () => {
    renderDialog();

    fillWindow('2026-12-10T12:00', '2026-12-10T08:00');
    fireEvent.click(screen.getByRole('button', { name: 'Save window' }));

    expect(await screen.findByText('The end must be after the start.')).toBeInTheDocument();
    expect(screen.getByLabelText('End')).toHaveAttribute('aria-invalid', 'true');
    expect(http.put).not.toHaveBeenCalled();
  });

  it('AC-006-US4-03 shows a 409 ck_assessments_in_window answer inside the dialog', async () => {
    vi.mocked(http.put).mockRejectedValue(
      new ApiError(
        409,
        'ck_assessments_in_window',
        'The opening and closing times must lie inside the exam window.',
      ),
    );
    renderDialog();

    fillWindow('2026-12-10T09:30', '2026-12-10T12:00');
    fireEvent.click(screen.getByRole('button', { name: 'Save window' }));

    expect(
      await screen.findByText('The opening and closing times must lie inside the exam window.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Record window: Midterm exam' })).toBeInTheDocument();
    expect(onSaved).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
});
