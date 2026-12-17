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

  it('AC-012-US1-02 AC-012-US1-05 uses local day boundaries and avoids requests for a backwards range', async () => {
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

  it.each(['From', 'To'])(
    'AC-012-US1-02 rejects an invalid year in %s and recovers after correction',
    async (label) => {
      renderWithProviders(<AuditLogPage />);
      await screen.findByText('No entries yet.');
      vi.mocked(http.get).mockClear();
      const input = screen.getByLabelText(label);
      fireEvent.change(input, { target: { value: '20266-01-01' } });
      expect(screen.getByRole('alert')).toHaveTextContent('Enter a valid date.');
      expect(input).toHaveAttribute('aria-invalid', 'true');
      expect(http.get).not.toHaveBeenCalled();
      fireEvent.change(input, { target: { value: '2026-12-14' } });
      await screen.findByText('No entries match.');
      expect(input).toHaveAttribute('aria-invalid', 'false');
      expect(http.get).toHaveBeenCalled();
    },
  );

  it('AC-012-US1-04 AC-012-US1-10 sends the Results actions as repeated action parameters and clears them with All', async () => {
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
  });

  it('AC-012-US1-04 AC-012-US1-10 assigns every action to its specified area', () => {
    // Spec 012, data-model.md section 2. Keep this expectation independent of the client mapping.
    const expected = {
      'Accounts and roles': [
        'account.create',
        'account.suspend',
        'account.reactivate',
        'account.reset_password',
        'role.grant',
        'role.revoke',
      ],
      'Enrollment and teaching': [
        'enrollment.create',
        'enrollment.status_change',
        'teaching_assignment.assign',
        'teaching_assignment.replace_responsible',
        'teaching_assignment.end',
        'roster_delegation.grant',
        'roster_delegation.remove',
      ],
      'Publication of materials': [
        'publication.publish',
        'publication.update',
        'publication.switch_version',
        'publication.hide',
        'publication.show',
      ],
      'Question banks': [
        'question_bank.grant',
        'question_bank.revoke',
        'question_version.retire',
        'question.archive',
      ],
      Assessments: [
        'assessment.publish',
        'assessment.cancel',
        'assessment.replace',
        'assessment.submit_for_approval',
        'assessment.withdraw_from_approval',
        'assessment.approve',
        'assessment.reject',
        'assessment.return_to_draft',
        'assessment.exam_window',
        'assessment_exception.record',
        'attempt.finalized_enrollment_inactive',
        'assessment.release_responses',
        'assessment.release_answers',
      ],
      Results: ['result.publish', 'result.correct', 'review_request.decide', 'regrade.decide'],
      Operations: ['backup.create', 'backup.restore'],
    };
    expect(Object.keys(AUDIT_AREAS)).toEqual(Object.keys(expected));
    for (const area of Object.keys(expected) as (keyof typeof expected)[]) {
      expect([...AUDIT_AREAS[area]].sort()).toEqual([...expected[area]].sort());
    }
  });

  it('AC-012-US1-01 AC-012-US1-07 shows System and opens the stored values in a dialog', async () => {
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
    vi.mocked(http.get).mockResolvedValue({
      data: [
        entry,
        {
          ...entry,
          id: 'exception-entry',
          entityType: 'assessment_exception',
          actor: { id: 'admin', fullName: 'Admin One', email: 'admin@lms.test' },
          action: 'assessment_exception.record',
        },
      ],
    });
    renderWithProviders(<AuditLogPage />);
    await screen.findByText('System');
    expect(screen.getByText('Backup', { exact: true })).toBeInTheDocument();
    expect(screen.getByText('Assessment exception', { exact: true })).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Details' })[0]);
    expect(screen.getByRole('dialog')).toHaveTextContent('20261214-030000');
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
