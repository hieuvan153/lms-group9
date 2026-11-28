import React, { useState } from 'react';
import { AssessmentDetail, useCancelAssessment } from './api';
import { FieldError, INVALID_FIELD_CLASS } from './FieldError';
import { Dialog } from '../../shared/ui/Dialog';
import { DialogActions, ErrorBanner, FormField } from '../../shared/ui/FormField';
import { getErrorMessage } from '../../shared/ui/format';

const REASON_MAX = 500;

interface CancelAssessmentDialogProps {
  assessment: AssessmentDetail;
  onClose: () => void;
}

/**
 * "Cancel assessment" of the responsible lecturer (T054): a reason of 1 to 500 characters and
 * the consequence of plan D10. For a published assessment the attempts in progress are
 * cancelled (C9, carried out by feature 007); a cancelled replacement blocks a second one.
 */
export function CancelAssessmentDialog({ assessment, onClose }: CancelAssessmentDialogProps) {
  const cancelMutation = useCancelAssessment();
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | undefined>();
  const [serverError, setServerError] = useState<string | null>(null);
  const published = assessment.status === 'published';
  const replacementDraft =
    assessment.status === 'draft' && assessment.replacesAssessmentId !== null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cancelMutation.isPending) {
      return;
    }
    setServerError(null);
    const text = reason.trim();
    const found = !text
      ? 'Enter the reason for the cancellation.'
      : text.length > REASON_MAX
        ? `Use at most ${REASON_MAX} characters.`
        : undefined;
    setReasonError(found);
    if (found) {
      return;
    }
    try {
      await cancelMutation.mutateAsync({ assessmentId: assessment.id, reason: text });
      onClose();
    } catch (err) {
      setServerError(getErrorMessage(err, 'Could not cancel the assessment.'));
    }
  };

  return (
    <Dialog
      open
      title="Cancel assessment"
      onClose={onClose}
      isPending={cancelMutation.isPending}
      width={500}
    >
      <form onSubmit={handleSubmit} noValidate>
        <ErrorBanner message={serverError} />
        <p className="m-0 mb-2 text-sm font-semibold text-gray-900 break-words">
          {`"${assessment.title}" will be cancelled. Cancellation is final; nothing is deleted.`}
        </p>
        {published && (
          <p className="m-0 mb-2 text-xs text-gray-700 leading-relaxed">
            Students can no longer start this assessment. Attempts in progress are cancelled:
            students who are taking it now are stopped and get no result. Submitted attempts are
            kept.
          </p>
        )}
        {replacementDraft && (
          <p className="m-0 mb-2 text-xs font-semibold text-[#B45309]">
            The original cannot be replaced a second time.
          </p>
        )}
        <FormField
          label="Reason"
          htmlFor="cancel-reason"
          hint="Recorded in the audit trail with your name and the time."
        >
          <textarea
            id="cancel-reason"
            rows={3}
            maxLength={REASON_MAX}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            aria-invalid={Boolean(reasonError)}
            aria-describedby={reasonError ? 'cancel-reason-error' : undefined}
            className={INVALID_FIELD_CLASS}
          />
          <FieldError id="cancel-reason-error" message={reasonError} />
        </FormField>
        <DialogActions
          onCancel={onClose}
          cancelLabel="Keep it"
          submitLabel="Cancel assessment"
          submitDisabled={cancelMutation.isPending}
        />
      </form>
    </Dialog>
  );
}
