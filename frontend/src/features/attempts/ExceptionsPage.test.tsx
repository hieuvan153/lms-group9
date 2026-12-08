import { fireEvent, screen, within } from '@testing-library/react';
import { Outlet, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { formatDateTime } from '../../shared/ui/format';
import { classDetail } from '../../test/assessment-fixtures';
import { renderWithProviders } from '../../test/render';
import type { ClassDetail } from '../classes/api';
import * as api from './api';
import { ExceptionsPage } from './ExceptionsPage';

// Feature 010, task T048: the page "Exceptions" of an assessment. The dialog has its own tests.
vi.mock('./api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./api')>();
  return {
    ...actual,
    useExceptions: vi.fn(),
    useAssessmentAttempts: vi.fn(),
    useRecordException: vi.fn(),
  };
});

const L1 = { id: 'u-l1', fullName: 'Lecturer One' };

function exception(change: Partial<api.AssessmentException>): api.AssessmentException {
  return {
    id: 'ex1',
    type: 'time_extension',
    student: { id: 's1', studentCode: '20260001', fullName: 'Student One' },
    reason: 'Approved accommodation.',
    extraMinutes: 15,
    scorePolicy: null,
    effectiveFrom: null,
    effectiveUntil: null,
    attempt: { id: 'att-1', attemptNo: 1, status: 'in_progress', deadlineAt: null },
    approvedBy: L1,
    approvedAt: '2026-12-10T07:00:00.000Z',
    ...change,
  };
}

const ROWS = [
  exception({}),
  exception({
    id: 'ex2',
    type: 'extra_attempt',
    student: { id: 's2', studentCode: '20260002', fullName: 'Student Two' },
    reason: 'Medical certificate.',
    extraMinutes: null,
    scorePolicy: 'latest',
    effectiveFrom: '2026-12-13T07:00:00.000Z',
    effectiveUntil: '2026-12-15T16:59:00.000Z',
    attempt: { id: 'att-2', attemptNo: 1, status: 'submitted', deadlineAt: null },
  }),
  exception({
    id: 'ex3',
    type: 'cancellation',
    student: { id: 's3', studentCode: '20260003', fullName: 'Student Three' },
    reason: 'Integrity incident.',
    extraMinutes: null,
    attempt: { id: 'att-3', attemptNo: 1, status: 'cancelled', deadlineAt: null },
  }),
];

function renderPage(
  options: { cls?: ClassDetail; rows?: api.AssessmentException[]; search?: string } = {},
): void {
  const { cls = classDetail(), rows = ROWS, search = '' } = options;
  vi.mocked(api.useExceptions).mockReturnValue({
    data: { items: rows, meta: { total: rows.length, page: 1, limit: 20 } },
    isLoading: false,
    error: null,
  } as unknown as ReturnType<typeof api.useExceptions>);
  vi.mocked(api.useAssessmentAttempts).mockReturnValue({
    data: [],
    isLoading: false,
    error: null,
  } as unknown as ReturnType<typeof api.useAssessmentAttempts>);
  vi.mocked(api.useRecordException).mockReturnValue({
    mutateAsync: vi.fn(),
    isPending: false,
  } as unknown as ReturnType<typeof api.useRecordException>);

  function ClassContext() {
    return <Outlet context={cls} />;
  }
  renderWithProviders(
    <Routes>
      <Route element={<ClassContext />}>
        <Route
          path="/classes/:classId/assessments/:assessmentId/exceptions"
          element={<ExceptionsPage />}
        />
      </Route>
    </Routes>,
    { route: `/classes/${cls.id}/assessments/as3/exceptions${search}` },
  );
}

describe('ExceptionsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('AC-010-US4-14 lists type, student, effect, reason, lecturer and time', () => {
    renderPage();

    expect(vi.mocked(api.useExceptions)).toHaveBeenCalledWith('as3', 1);
    const first = screen.getByText('Approved accommodation.').closest('tr') as HTMLElement;
    expect(within(first).getByText('Time extension')).toBeInTheDocument();
    expect(within(first).getByText('Student One')).toBeInTheDocument();
    expect(within(first).getByText('+15 minutes (Attempt #1)')).toBeInTheDocument();
    expect(
      within(first).getByText(`Lecturer One · ${formatDateTime('2026-12-10T07:00:00.000Z')}`),
    ).toBeInTheDocument();

    const second = screen.getByText('Medical certificate.').closest('tr') as HTMLElement;
    expect(within(second).getByText('Extra attempt')).toBeInTheDocument();
    expect(
      within(second).getByText(
        `Latest · Window ${formatDateTime('2026-12-13T07:00:00.000Z')} – ${formatDateTime('2026-12-15T16:59:00.000Z')} · Replaces attempt #1`,
      ),
    ).toBeInTheDocument();

    const third = screen.getByText('Integrity incident.').closest('tr') as HTMLElement;
    expect(within(third).getByText('Cancellation')).toBeInTheDocument();
    expect(within(third).getByText('Attempt #1 cancelled')).toBeInTheDocument();
  });

  it('AC-010-US4-14 an empty list says "No exceptions recorded."', () => {
    renderPage({ rows: [] });

    expect(screen.getByText('No exceptions recorded.')).toBeInTheDocument();
  });

  it('AC-010-US4-13 the supporting lecturer has no "Record exception"', () => {
    renderPage({ cls: classDetail({ myRole: 'supporting' }) });
    expect(screen.queryByRole('button', { name: 'Record exception' })).not.toBeInTheDocument();
  });

  it('AC-010-US4-01 "Record exception" opens the dialog', () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'Record exception' }));

    expect(screen.getByRole('dialog', { name: 'Record exception' })).toBeInTheDocument();
  });

  it('AC-010-US4-09 the address ?cancel=<attemptId> opens the dialog for a cancellation', () => {
    renderPage({ search: '?cancel=att-9' });

    const dialog = screen.getByRole('dialog', { name: 'Record exception' });
    expect(within(dialog).getByLabelText('Exception type')).toHaveDisplayValue('Cancellation');
  });

  it('AC-010-US4-09 the address ?cancel=<attemptId> does not open the dialog for a supporting lecturer', () => {
    renderPage({ cls: classDetail({ myRole: 'supporting' }), search: '?cancel=att-9' });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('AC-010-US4-19 a closed class says it is read-only; the dialog offers only a cancellation', () => {
    renderPage({ cls: classDetail({ status: 'closed', readOnly: true }) });

    expect(screen.getByText('This class is closed. It is read-only.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Record exception' }));
    expect(
      within(screen.getByLabelText('Exception type'))
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Cancellation']);
  });
});
