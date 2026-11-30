import React, { useState } from 'react';
import { ExamWindowRow, useRecordExamWindow } from './api';
import { localInputTime, localInputToIso, toLocalInput } from './date-time';
import { FieldError, INVALID_FIELD_CLASS } from './FieldError';
import { Dialog } from '../../shared/ui/Dialog';
import { DialogActions, ErrorBanner, FormField } from '../../shared/ui/FormField';
import { formatDateTime, getErrorMessage } from '../../shared/ui/format';

interface WindowErrors {
  startsAt?: string;
  endsAt?: string;
}

function validateWindow(startsAt: string, endsAt: string): WindowErrors {
  const errors: WindowErrors = {};
  if (!startsAt) {
    errors.startsAt = 'Enter the start of the window.';
  }
  if (!endsAt) {
    errors.endsAt = 'Enter the end of the window.';
  } else if (startsAt && localInputTime(endsAt) <= localInputTime(startsAt)) {
    errors.endsAt = 'The end must be after the start.';
  }
  return errors;
}

interface RecordWindowDialogProps {
  row: ExamWindowRow;
  onClose: () => void;
  onSaved: (message: string) => void;
}

/**
 * "Record window" of the Admin (T045): start and end in the browser's time zone, sent with the
 * offset. A refusal (times outside the window, a published exam) stays inside the dialog.
 */
export function RecordWindowDialog({ row, onClose, onSaved }: RecordWindowDialogProps) {
  const recordMutation = useRecordExamWindow();
  const [startsAt, setStartsAt] = useState(toLocalInput(row.windowStartsAt));
  const [endsAt, setEndsAt] = useState(toLocalInput(row.windowEndsAt));
  const [errors, setErrors] = useState<WindowErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (recordMutation.isPending) {
      return;
    }
    setServerError(null);
    const found = validateWindow(startsAt, endsAt);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      return;
    }
    try {
      await recordMutation.mutateAsync({
        assessmentId: row.assessmentId,
        startsAt: localInputToIso(startsAt),
        endsAt: localInputToIso(endsAt),
      });
      onSaved(`Exam window of "${row.title}" saved.`);
      onClose();
    } catch (err) {
      setServerError(getErrorMessage(err, 'Could not save the exam window.'));
    }
  };

  return (
    <Dialog
      open
      title={`Record window: ${row.title}`}
      onClose={onClose}
      isPending={recordMutation.isPending}
      width={520}
    >
      <form onSubmit={handleSubmit} noValidate>
        <ErrorBanner message={serverError} />
        <p className="m-0 mb-4 text-xs text-gray-600">
          Opens {formatDateTime(row.openAt)} · Closes {formatDateTime(row.closeAt)}. The opening and
          closing times of the exam must lie inside the window.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
          <FormField label="Start" htmlFor="window-start">
            <input
              id="window-start"
              type="datetime-local"
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
              aria-invalid={Boolean(errors.startsAt)}
              aria-describedby={errors.startsAt ? 'window-start-error' : undefined}
              className={INVALID_FIELD_CLASS}
            />
            <FieldError id="window-start-error" message={errors.startsAt} />
          </FormField>
          <FormField label="End" htmlFor="window-end">
            <input
              id="window-end"
              type="datetime-local"
              value={endsAt}
              onChange={(e) => setEndsAt(e.target.value)}
              aria-invalid={Boolean(errors.endsAt)}
              aria-describedby={errors.endsAt ? 'window-end-error' : undefined}
              className={INVALID_FIELD_CLASS}
            />
            <FieldError id="window-end-error" message={errors.endsAt} />
          </FormField>
        </div>
        <DialogActions
          onCancel={onClose}
          submitLabel="Save window"
          submitDisabled={recordMutation.isPending}
        />
      </form>
    </Dialog>
  );
}
