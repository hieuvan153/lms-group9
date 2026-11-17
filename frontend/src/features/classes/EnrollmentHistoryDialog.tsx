import React from 'react';
import { useEnrollment } from './api';
import { Dialog } from '../../shared/ui/Dialog';
import { StatusBadge } from '../../shared/ui/StatusBadge';
import { formatDateTime } from '../../shared/ui/format';

interface EnrollmentHistoryDialogProps {
  enrollmentId: string | null;
  onClose: () => void;
}

export const EnrollmentHistoryDialog: React.FC<EnrollmentHistoryDialogProps> = ({
  enrollmentId,
  onClose,
}) => {
  const { data: detail, isLoading } = useEnrollment(enrollmentId ?? undefined);

  return (
    <Dialog
      open={Boolean(enrollmentId)}
      title="Enrollment status history"
      onClose={onClose}
      width={560}
    >
      {isLoading || !detail ? (
        <p>Loading history...</p>
      ) : (
        <>
          <div style={{ marginBottom: '12px', fontSize: '13px' }}>
            <strong>
              {detail.student.studentCode} — {detail.student.fullName}
            </strong>{' '}
            ({detail.student.email})
          </div>

          <table>
            <thead>
              <tr>
                <th>Status</th>
                <th>Changed by</th>
                <th>When</th>
                <th>Reason</th>
              </tr>
            </thead>
            <tbody>
              {detail.history.map((item, idx) => (
                <tr key={`${item.changedAt}-${idx}`}>
                  <td>
                    <StatusBadge status={item.status} />
                  </td>
                  <td>{item.changedBy.fullName}</td>
                  <td>{formatDateTime(item.changedAt)}</td>
                  <td>{item.reason ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '14px' }}>
            <button type="button" className="btn-primary" onClick={onClose}>
              Close
            </button>
          </div>
        </>
      )}
    </Dialog>
  );
};
