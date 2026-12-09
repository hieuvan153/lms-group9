import React, { useState } from 'react';
import { Dialog } from '../../shared/ui/Dialog';
import { DialogActions, ErrorBanner, FormField } from '../../shared/ui/FormField';
import { getErrorMessage } from '../../shared/ui/format';
import { useRequestReview } from './api';

export interface ReviewQuestion {
  assessmentItemId: string;
  position: number;
}

interface RequestReviewDialogProps {
  attemptId: string;
  /** The numbered questions of the result. */
  questions: ReviewQuestion[];
  onClose: () => void;
}

const MAX_REASON_LENGTH = 2000;
const WHOLE_RESULT = '';

/**
 * "Request a review" (spec 010 story 1, plan D9): the target is the whole result or one numbered
 * question, the reason is required (counter to 2,000). A refusal of the API is shown inside.
 */
export function RequestReviewDialog({ attemptId, questions, onClose }: RequestReviewDialogProps) {
  const [target, setTarget] = useState(WHOLE_RESULT);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const requestReview = useRequestReview(attemptId);

  const trimmed = reason.trim();
  const busy = requestReview.isPending;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy || trimmed.length === 0) {
      return;
    }
    setError(null);
    try {
      await requestReview.mutateAsync({
        reason: trimmed,
        ...(target === WHOLE_RESULT ? {} : { assessmentItemId: target }),
      });
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not send the review request.'));
    }
  };

  return (
    <Dialog open title="Request a review" onClose={onClose} isPending={busy} width={520}>
      <form onSubmit={(event) => void handleSubmit(event)}>
        <ErrorBanner message={error} />

        <FormField label="Target">
          <select
            value={target}
            onChange={(event) => setTarget(event.target.value)}
            className="w-full"
          >
            <option value={WHOLE_RESULT}>The whole result</option>
            {questions.map((question) => (
              <option key={question.assessmentItemId} value={question.assessmentItemId}>
                {`Question ${question.position}`}
              </option>
            ))}
          </select>
        </FormField>

        <FormField label="Reason" hint={`${reason.length.toLocaleString('en-US')} / 2,000`}>
          <textarea
            rows={4}
            maxLength={MAX_REASON_LENGTH}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Explain clearly why this result or question should be reviewed."
            className="w-full"
          />
        </FormField>

        <DialogActions
          onCancel={onClose}
          submitLabel={busy ? 'Sending…' : 'Send request'}
          submitDisabled={busy || trimmed.length === 0}
        />
      </form>
    </Dialog>
  );
}
