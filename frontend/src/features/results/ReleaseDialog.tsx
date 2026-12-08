import React, { useState } from 'react';
import { Dialog } from '../../shared/ui/Dialog';
import { DialogActions } from '../../shared/ui/FormField';
import type { AssessmentKind } from './api';

export type ReleaseKind = 'responses' | 'answers';

interface ReleaseDialogProps {
  release: ReleaseKind;
  assessmentKind: AssessmentKind;
  isPending: boolean;
  /** Runs the release; the page shows its refusal, so this never throws. */
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

const TITLES: Record<ReleaseKind, string> = {
  responses: 'Release responses',
  answers: 'Release answers',
};

const CONSEQUENCES: Record<ReleaseKind, string> = {
  responses:
    'Students will see the questions and their own answers in their published results. This cannot be undone.',
  answers:
    'Students will see the correct answers, the marks per question and the explanations. This cannot be undone.',
};

/** The release of the responses or of the answers, with its consequence (plan D8, D9). */
export function ReleaseDialog({
  release,
  assessmentKind,
  isPending,
  onConfirm,
  onClose,
}: ReleaseDialogProps) {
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
    <Dialog open title={TITLES[release]} onClose={onClose} isPending={busy} width={480}>
      <form onSubmit={handleSubmit}>
        <p className="m-0 text-sm text-gray-800 leading-relaxed">{CONSEQUENCES[release]}</p>
        {release === 'answers' && assessmentKind === 'assessed' && (
          <p className="m-0 mt-2 text-sm text-gray-800 leading-relaxed">
            No new attempt can be started afterwards.
          </p>
        )}
        <DialogActions onCancel={onClose} submitLabel="Release" submitDisabled={busy} />
      </form>
    </Dialog>
  );
}
