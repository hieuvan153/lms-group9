import React, { useMemo, useState } from 'react';
import { Dialog } from '../../shared/ui/Dialog';
import { DialogActions, ErrorBanner, FormField } from '../../shared/ui/FormField';
import { formatDateTime, getErrorMessage } from '../../shared/ui/format';
import {
  useAssessmentAttempts,
  useRecordException,
  type AssessmentAttemptRow,
  type ExceptionType,
  type RecordExceptionBody,
  type ScorePolicy,
} from './api';
import { ATTEMPT_STATUS_LABELS } from './formatters';

interface RecordExceptionDialogProps {
  assessmentId: string;
  /** `status` of the `ClassDetail` of the class page. */
  classStatus: 'draft' | 'active' | 'closed';
  /** The `?cancel=<attemptId>` of the address, read by the page; `null` when it has none. */
  cancelAttemptId: string | null;
  onClose: () => void;
}

const TYPE_OPTIONS: Array<{ value: ExceptionType; label: string }> = [
  { value: 'time_extension', label: 'Time extension' },
  { value: 'extra_attempt', label: 'Extra attempt' },
  { value: 'cancellation', label: 'Cancellation' },
];

const MIN_EXTRA_MINUTES = 1;
const MAX_EXTRA_MINUTES = 600;
const MAX_REASON_LENGTH = 1000;
const CANCELLATION_CONFIRMATION =
  'The attempt still counts as used. A retake needs an extra attempt.';

function isMinutes(raw: string): boolean {
  const value = Number(raw);
  return (
    raw.trim() !== '' &&
    Number.isInteger(value) &&
    value >= MIN_EXTRA_MINUTES &&
    value <= MAX_EXTRA_MINUTES
  );
}

/** A local date-time of an input `datetime-local` as an instant with its offset ("Z" = UTC). */
function toInstant(local: string): string {
  return new Date(local).toISOString();
}

/** A window has both ends or none, and its end is later than its start. */
function windowIsValid(from: string, until: string): boolean {
  if (from === '' && until === '') {
    return true;
  }
  if (from === '' || until === '') {
    return false;
  }
  return Date.parse(until) > Date.parse(from);
}

/**
 * "Record exception" (spec 010 story 4, plan D9): the fields follow the type. In a closed class
 * only "Cancellation" is offered (G11); a cancellation names the attempt of the address. A refusal
 * of the API is shown inside the dialog.
 */
export function RecordExceptionDialog({
  assessmentId,
  classStatus,
  cancelAttemptId,
  onClose,
}: RecordExceptionDialogProps) {
  const closedClass = classStatus === 'closed';
  const typeOptions = closedClass
    ? TYPE_OPTIONS.filter((option) => option.value === 'cancellation')
    : TYPE_OPTIONS;
  const attempts = useAssessmentAttempts(assessmentId);
  const record = useRecordException(assessmentId);

  const [type, setType] = useState<ExceptionType>(
    closedClass || cancelAttemptId ? 'cancellation' : 'time_extension',
  );
  const [studentCode, setStudentCode] = useState('');
  const [extraMinutes, setExtraMinutes] = useState('');
  const [scorePolicy, setScorePolicy] = useState<ScorePolicy | ''>('');
  const [effectiveFrom, setEffectiveFrom] = useState('');
  const [effectiveUntil, setEffectiveUntil] = useState('');
  const [replacedId, setReplacedId] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const rows = attempts.data;
  const code = studentCode.trim();
  const replaceable = useMemo(
    () =>
      (rows ?? []).filter(
        (row) =>
          row.student.studentCode === code &&
          (row.attemptStatus === 'submitted' || row.attemptStatus === 'auto_submitted'),
      ),
    [rows, code],
  );
  // A student code that is typed anew can leave the chosen attempt behind: it is then dropped.
  const replaced = replaceable.find((row) => row.attemptId === replacedId);
  const cancelRow = rows?.find((row) => row.attemptId === cancelAttemptId);
  const busy = record.isPending;

  const filled = {
    time_extension: code !== '' && isMinutes(extraMinutes),
    extra_attempt:
      code !== '' && scorePolicy !== '' && windowIsValid(effectiveFrom, effectiveUntil),
    cancellation: cancelAttemptId !== null && !(rows !== undefined && cancelRow === undefined),
  }[type];
  const canSubmit = filled && reason.trim().length > 0 && !busy;

  const body = (): RecordExceptionBody => {
    const base = { type, reason: reason.trim() };
    if (type === 'time_extension') {
      return { ...base, studentCode: code, extraMinutes: Number(extraMinutes) };
    }
    if (type === 'extra_attempt') {
      return {
        ...base,
        studentCode: code,
        ...(scorePolicy === '' ? {} : { scorePolicy }),
        ...(effectiveFrom === ''
          ? {}
          : {
              effectiveFrom: toInstant(effectiveFrom),
              effectiveUntil: toInstant(effectiveUntil),
            }),
        ...(replaced ? { attemptId: replaced.attemptId } : {}),
      };
    }
    return { ...base, attemptId: cancelAttemptId ?? undefined };
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit) {
      return;
    }
    setError(null);
    try {
      await record.mutateAsync(body());
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not record the exception.'));
    }
  };

  return (
    <Dialog open title="Record exception" onClose={onClose} isPending={busy} width={540}>
      <form onSubmit={(event) => void handleSubmit(event)}>
        <ErrorBanner message={error} />

        <FormField label="Exception type">
          <select
            value={type}
            onChange={(event) => {
              setType(event.target.value as ExceptionType);
              setError(null);
            }}
            className="w-full"
          >
            {typeOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </FormField>

        {type !== 'cancellation' && (
          <FormField label="Student code">
            <input
              type="text"
              value={studentCode}
              onChange={(event) => setStudentCode(event.target.value)}
              maxLength={20}
              className="w-full"
            />
          </FormField>
        )}

        {type === 'time_extension' && (
          <FormField label="Extra minutes (1–600)">
            <input
              type="number"
              min={MIN_EXTRA_MINUTES}
              max={MAX_EXTRA_MINUTES}
              value={extraMinutes}
              onChange={(event) => setExtraMinutes(event.target.value)}
              className="w-36"
            />
          </FormField>
        )}

        {type === 'extra_attempt' && (
          <>
            <FormField label="Score rule">
              <select
                value={scorePolicy}
                onChange={(event) => setScorePolicy(event.target.value as ScorePolicy | '')}
                className="w-full"
              >
                <option value="">Choose a rule</option>
                <option value="highest">Highest</option>
                <option value="latest">Latest</option>
              </select>
            </FormField>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3">
              <FormField label="Effective from (optional)">
                <input
                  type="datetime-local"
                  value={effectiveFrom}
                  onChange={(event) => setEffectiveFrom(event.target.value)}
                  className="w-full"
                />
              </FormField>
              <FormField label="Effective until (optional)">
                <input
                  type="datetime-local"
                  value={effectiveUntil}
                  onChange={(event) => setEffectiveUntil(event.target.value)}
                  className="w-full"
                />
              </FormField>
            </div>
            <FormField label="Replaces attempt (optional)">
              <select
                value={replaced?.attemptId ?? ''}
                onChange={(event) => setReplacedId(event.target.value)}
                className="w-full"
              >
                <option value="">None (keep earlier attempts)</option>
                {replaceable.map((row) => (
                  <option key={row.attemptId} value={row.attemptId}>
                    {attemptOptionLabel(row)}
                  </option>
                ))}
              </select>
            </FormField>
          </>
        )}

        {type === 'cancellation' && (
          <CancellationTarget
            cancelAttemptId={cancelAttemptId}
            row={cancelRow}
            loading={attempts.isLoading}
          />
        )}

        <FormField label="Reason (required)">
          <textarea
            rows={3}
            maxLength={MAX_REASON_LENGTH}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Document the official reason for this exception."
            className="w-full"
          />
        </FormField>

        <DialogActions
          onCancel={onClose}
          submitLabel={busy ? 'Recording…' : 'Record exception'}
          submitDisabled={!canSubmit}
        />
      </form>
    </Dialog>
  );
}

function attemptOptionLabel(row: AssessmentAttemptRow): string {
  const status = ATTEMPT_STATUS_LABELS[row.attemptStatus as keyof typeof ATTEMPT_STATUS_LABELS];
  return `Attempt #${row.attemptNo} · ${status ?? row.attemptStatus} ${formatDateTime(row.finalizedAt)}`;
}

interface CancellationTargetProps {
  cancelAttemptId: string | null;
  row: AssessmentAttemptRow | undefined;
  loading: boolean;
}

/** The attempt to cancel comes from the address; the dialog only shows whose it is. */
function CancellationTarget({ cancelAttemptId, row, loading }: CancellationTargetProps) {
  return (
    <>
      <div className="p-3 mb-3.5 rounded-xl bg-[#FAF9F7] border border-[#EBE8E3] text-xs">
        <div className="font-semibold text-gray-900">Attempt to cancel</div>
        <div className="text-[#4B5563] mt-0.5">
          {row
            ? `${row.student.fullName} (${row.student.studentCode}) · Attempt #${row.attemptNo}`
            : cancelAttemptId === null
              ? 'Choose "Cancel attempt" on a row of the results of the assessment.'
              : loading
                ? 'Loading the attempt...'
                : 'This attempt is not in the results of the assessment.'}
        </div>
      </div>
      <div className="mb-3.5 bg-[#FFE4E8] border border-[#F4B4C2] text-[#BE123C] text-xs font-semibold px-3.5 py-2.5 rounded-xl">
        {CANCELLATION_CONFIRMATION}
      </div>
    </>
  );
}
