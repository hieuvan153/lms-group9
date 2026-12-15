import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { http } from '../../shared/api/http';
import { renderWithProviders } from '../../test/render';
import { AUDIT_AREAS, type AuditEntry } from './api';
import { AuditLogPage } from './AuditLogPage';

vi.mock('../../shared/api/http', () => ({ http: { get: vi.fn() } }));

describe('AuditLogPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(http.get).mockResolvedValue({ data: [], meta: { page: 1, limit: 20, total: 0 } });
  });

  it('uses local day boundaries and avoids requests for a backwards range', async () => {
    renderWithProviders(<AuditLogPage />);
    await screen.findByText('No entries yet.');
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-12-14' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-12-14' } });
    const range = new URLSearchParams({
      page: '1',
      from: new Date(2026, 11, 14).toISOString(),
      to: new Date(2026, 11, 15).toISOString(),
    });
    await waitFor(() =>
      expect(http.get).toHaveBeenCalledWith('/audit-logs?' + range, expect.anything()),
    );
    await screen.findByText('No entries match.');
    vi.mocked(http.get).mockClear();
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-12-15' } });
    expect(screen.getByRole('alert')).toHaveTextContent('From must be on or before To.');
    expect(http.get).not.toHaveBeenCalled();
  });

  it('sends the Results actions as repeated action parameters and clears them with All', async () => {
    renderWithProviders(<AuditLogPage />);
    await screen.findByText('No entries yet.');
    fireEvent.change(screen.getByLabelText('Kind of change'), { target: { value: 'Results' } });
    const expected = new URLSearchParams({ page: '1' });
    ['result.publish', 'result.correct', 'review_request.decide', 'regrade.decide'].forEach(
      (action) => expected.append('action', action),
    );
    await waitFor(() =>
      expect(http.get).toHaveBeenLastCalledWith('/audit-logs?' + expected, expect.anything()),
    );
    await screen.findByText('No entries match.');
    fireEvent.change(screen.getByLabelText('Kind of change'), { target: { value: '' } });
    await screen.findByText('No entries yet.');
    const areas = Object.values(AUDIT_AREAS);
    expect(areas).toHaveLength(7);
    expect(new Set(areas.flat()).size).toBe(41);
    expect(areas.flat()).toHaveLength(41);
  });

  it('shows System and opens the stored values in a dialog', async () => {
    const entry: AuditEntry = {
      id: 'restore-entry',
      actor: null,
      occurredAt: '2026-12-14T03:00:00Z',
      action: 'backup.restore',
      entityType: 'backup',
      entityId: null,
      oldData: null,
      newData: { name: '20261214-030000' },
      reason: null,
      ipAddress: null,
    };
    vi.mocked(http.get).mockResolvedValue({ data: [entry] });
    renderWithProviders(<AuditLogPage />);
    await screen.findByText('System');
    expect(screen.getByText('Backup', { exact: true })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Details' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('20261214-030000');
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
