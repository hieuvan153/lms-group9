import React, { useState } from 'react';
import { Dialog } from '../../shared/ui/Dialog';
import { DialogActions, ErrorBanner } from '../../shared/ui/FormField';
import { getErrorMessage } from '../../shared/ui/format';

interface ConfirmActionDialogProps {
  title: string;
  /** The consequence of the action, in the words of plan D10. */
  message: string;
  confirmLabel: string;
  onConfirm: () => Promise<unknown>;
  onClose: () => void;
  isPending: boolean;
}

/** A confirmation that states the consequence; a refusal of the API keeps the dialog open. */
export function ConfirmActionDialog({
  title,
  message,
  confirmLabel,
  onConfirm,
  onClose,
  isPending,
}: ConfirmActionDialogProps) {
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPending) {
      return;
    }
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'The action was refused.'));
    }
  };

  return (
    <Dialog open title={title} onClose={onClose} isPending={isPending} width={480}>
      <form onSubmit={handleSubmit}>
        <ErrorBanner message={error} />
        <p className="m-0 text-sm text-gray-800 leading-relaxed">{message}</p>
        <DialogActions onCancel={onClose} submitLabel={confirmLabel} submitDisabled={isPending} />
      </form>
    </Dialog>
  );
}
