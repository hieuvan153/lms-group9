import React, { useState } from 'react';
import { Dialog } from '../../shared/ui/Dialog';
import { DialogActions } from '../../shared/ui/FormField';

interface PublishResultsDialogProps {
  /** The unpublished results of the overview at the moment the dialog opened. */
  count: number;
  isPending: boolean;
  /** Runs the publication; the page shows its answer or its refusal, so this never throws. */
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

/** "Publish results": states the consequence first, as plan D9 words it. */
export function PublishResultsDialog({
  count,
  isPending,
  onConfirm,
  onClose,
}: PublishResultsDialogProps) {
  const [sending, setSending] = useState(false);
  const busy = sending || isPending;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) {
      return;
    }
    setSending(true);
    try {
      await onConfirm();
    } finally {
      setSending(false);
      onClose();
    }
  };

  return (
    <Dialog open title="Publish results" onClose={onClose} isPending={busy} width={480}>
      <form onSubmit={handleSubmit}>
        <p className="m-0 text-sm text-gray-800 leading-relaxed">
          {`Students will see the marks of ${count} ${count === 1 ? 'result' : 'results'}. This cannot be undone.`}
        </p>
        <DialogActions onCancel={onClose} submitLabel="Publish" submitDisabled={busy} />
      </form>
    </Dialog>
  );
}
