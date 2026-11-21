import React, { useEffect, useState } from 'react';
import { Enrollment, EnrollmentStatus } from './api';
import { Dialog } from '../../shared/ui/Dialog';
import { DialogActions, ErrorBanner, FormField } from '../../shared/ui/FormField';
import {
  ENROLLMENT_STATUS_OPTIONS,
  formatDate,
  getErrorMessage,
} from '../../shared/ui/format';

interface ChangeStatusDialogProps {
  enrollment: Enrollment | null;
  onClose: () => void;
  onSave: (enrollmentId: string, status: EnrollmentStatus, reason: string) => Promise<void>;
}

/**
 * UI 4 notes 5 & 6:
 * Select of the other statuses, required reason, "Cancel" left of "Save",
 * "Save" stays disabled while the reason is empty, shows 409 server error message.
 */
export const ChangeStatusDialog: React.FC<ChangeStatusDialogProps> = ({
  enrollment,
  onClose,
  onSave,
}) => {
  const otherStatuses = ENROLLMENT_STATUS_OPTIONS.filter(
    (s) => s.value !== enrollment?.status,
  );
  const [status, setStatus] = useState<EnrollmentStatus>('suspended');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (enrollment) {
      const nextDefault =
        ENROLLMENT_STATUS_OPTIONS.find((s) => s.value !== enrollment.status)?.value ??
        'suspended';
      setStatus(nextDefault);
      setReason('');
      setError(null);
    }
  }, [enrollment]);

  if (!enrollment) {
    return null;
  }

  const trimmedReason = reason.trim();
  const canSave = trimmedReason.length > 0 && !submitting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    setError(null);
    setSubmitting(true);
    try {
      await onSave(enrollment.id, status, trimmedReason);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not change enrollment status.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={Boolean(enrollment)}
      title="Change enrollment status"
      onClose={onClose}
      isPending={submitting}
    >
      <form onSubmit={handleSubmit}>
        <ErrorBanner message={error} />

        <div style={{ marginBottom: '4px', fontWeight: 700, fontSize: '13px' }}>
          {enrollment.student.studentCode} {enrollment.student.fullName}
        </div>
        <div style={{ marginBottom: '16px', fontSize: '12px', color: 'var(--muted)' }}>
          Current status: {enrollment.status} since {formatDate(enrollment.statusSince)}
        </div>

        <FormField label="New status">
          <select
            aria-label="New status"
            value={status}
            onChange={(e) => setStatus(e.target.value as EnrollmentStatus)}
            style={{ width: '100%' }}
          >
            {otherStatuses.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </FormField>

        <FormField label="Reason">
          <textarea
            aria-label="Reason"
            rows={3}
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="State the reason for this change"
            style={{ width: '100%' }}
          />
        </FormField>

        <DialogActions onCancel={onClose} submitLabel="Save" submitDisabled={!canSave} />
      </form>
    </Dialog>
  );
};
