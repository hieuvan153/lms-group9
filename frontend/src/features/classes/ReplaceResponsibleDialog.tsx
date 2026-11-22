import React, { useState } from 'react';
import { LecturerOption, useReplaceResponsible } from './api';
import { Dialog } from '../../shared/ui/Dialog';
import { DialogActions, ErrorBanner } from '../../shared/ui/FormField';
import { getErrorMessage } from '../../shared/ui/format';
import { LecturerPicker } from './LecturerPicker';

interface ReplaceResponsibleDialogProps {
  classId: string;
  open: boolean;
  currentResponsible: string | null;
  onClose: () => void;
  onReplaced: (message: string) => void;
}

/**
 * "Replace responsible lecturer": the server ends the current responsible assignment and the
 * new lecturer's earlier assignment in this class in the same step. A 409 keeps it open.
 */
export function ReplaceResponsibleDialog({
  classId,
  open,
  currentResponsible,
  onClose,
  onReplaced,
}: ReplaceResponsibleDialogProps) {
  if (!open) {
    return null;
  }
  return (
    <ReplaceResponsibleForm
      classId={classId}
      currentResponsible={currentResponsible}
      onClose={onClose}
      onReplaced={onReplaced}
    />
  );
}

function ReplaceResponsibleForm({
  classId,
  currentResponsible,
  onClose,
  onReplaced,
}: Omit<ReplaceResponsibleDialogProps, 'open'>) {
  const replaceMutation = useReplaceResponsible(classId);
  const [lecturer, setLecturer] = useState<LecturerOption | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = lecturer !== null && !replaceMutation.isPending;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || !lecturer) {
      return;
    }
    setError(null);
    try {
      await replaceMutation.mutateAsync({ lecturerId: lecturer.id });
      onReplaced(`${lecturer.fullName} is now the responsible lecturer.`);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not replace the responsible lecturer.'));
    }
  };

  return (
    <Dialog
      open
      title="Replace responsible lecturer"
      onClose={onClose}
      isPending={replaceMutation.isPending}
    >
      <form onSubmit={handleSubmit}>
        <ErrorBanner message={error} />

        <p className="text-xs text-gray-700 leading-relaxed mb-3">
          Current responsible lecturer: <strong>{currentResponsible ?? 'none'}</strong>. That
          assignment ends, and so does any earlier assignment of the new lecturer in this class.
        </p>

        <LecturerPicker selected={lecturer} onSelect={setLecturer} />

        <DialogActions onCancel={onClose} submitLabel="Replace" submitDisabled={!canSubmit} />
      </form>
    </Dialog>
  );
}
