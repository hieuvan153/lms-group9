import React, { useState } from 'react';
import { TeachingAssignment, useEndAssignment } from './api';
import { Dialog } from '../../shared/ui/Dialog';
import { DialogActions, ErrorBanner, FormField } from '../../shared/ui/FormField';
import { CLASS_ROLE_LABELS, getErrorMessage } from '../../shared/ui/format';

interface EndAssignmentDialogProps {
  classId: string;
  assignment: TeachingAssignment | null;
  onClose: () => void;
  onEnded: (message: string) => void;
}

/** Confirmation of "End" with an optional reason (at most 500 characters); a 409 keeps it open. */
export function EndAssignmentDialog({
  classId,
  assignment,
  onClose,
  onEnded,
}: EndAssignmentDialogProps) {
  if (!assignment) {
    return null;
  }
  return (
    <EndAssignmentForm
      key={assignment.id}
      classId={classId}
      assignment={assignment}
      onClose={onClose}
      onEnded={onEnded}
    />
  );
}

interface EndAssignmentFormProps extends Omit<EndAssignmentDialogProps, 'assignment'> {
  assignment: TeachingAssignment;
}

function EndAssignmentForm({ classId, assignment, onClose, onEnded }: EndAssignmentFormProps) {
  const endMutation = useEndAssignment(classId);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (endMutation.isPending) {
      return;
    }
    setError(null);
    const trimmed = reason.trim();
    try {
      await endMutation.mutateAsync({
        assignmentId: assignment.id,
        reason: trimmed || undefined,
      });
      onEnded(`The assignment of ${assignment.lecturer.fullName} has ended.`);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not end the assignment.'));
    }
  };

  return (
    <Dialog
      open
      title="End this assignment?"
      onClose={onClose}
      width={440}
      isPending={endMutation.isPending}
    >
      <form onSubmit={handleSubmit}>
        <ErrorBanner message={error} />

        <p className="text-xs text-gray-700 leading-relaxed mb-3">
          <strong>{assignment.lecturer.fullName}</strong> (
          {CLASS_ROLE_LABELS[assignment.teachingRole]}) stops teaching this class. The assignment
          stays in the history.
        </p>

        <FormField label="Reason (optional)">
          <textarea
            aria-label="Reason (optional)"
            rows={3}
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            style={{ width: '100%' }}
          />
        </FormField>

        <DialogActions
          onCancel={onClose}
          submitLabel="End assignment"
          submitDisabled={endMutation.isPending}
        />
      </form>
    </Dialog>
  );
}
