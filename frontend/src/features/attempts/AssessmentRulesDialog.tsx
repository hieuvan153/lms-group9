import React from 'react';
import { AlertCircle, Clock } from 'lucide-react';
import { formatDateTime } from '../../shared/ui/format';
import type { StudentAssessment } from './api';
import {
  formatAssessmentKind,
  formatDuration,
  SCORE_POLICY_LABELS,
} from './formatters';
import { ModalFrame } from './ModalFrame';

export interface AssessmentRulesDialogProps {
  assessment: StudentAssessment | null;
  isStarting: boolean;
  error: string | null;
  onClose: () => void;
  onConfirmStart: (assessment: StudentAssessment) => void;
}

/**
 * Computes the BR5 effective deadline if started right now: earlier of `now + duration` and `closeAt`.
 */
function computeEstimatedDueTime(assessment: StudentAssessment): string {
  const closeMs = Date.parse(assessment.closeAt);
  const endByDurationMs = Date.now() + assessment.durationMinutes * 60_000;
  if (!Number.isFinite(closeMs)) {
    return formatDateTime(new Date(endByDurationMs).toISOString());
  }
  const effectiveMs = Math.min(endByDurationMs, closeMs);
  return formatDateTime(new Date(effectiveMs).toISOString());
}

/**
 * Confirmation dialog displaying assessment rules before starting a new attempt (T045).
 * Displays only fields returned by `StudentAssessment` in `contracts/api.md`.
 */
export const AssessmentRulesDialog: React.FC<AssessmentRulesDialogProps> = ({
  assessment,
  isStarting,
  error,
  onClose,
  onConfirmStart,
}) => {
  if (!assessment) return null;

  const estimatedDue = computeEstimatedDueTime(assessment);

  return (
    <ModalFrame
      open={Boolean(assessment)}
      onClose={onClose}
      title={assessment.title}
      maxWidthClass="max-w-[540px]"
      locked={isStarting}
      header={
        <div className="px-6 pb-3 pt-6 sm:px-7 sm:pt-7">
          <div className="mb-2 flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="rounded-md bg-[#FAEDEF] px-2 py-0.5 text-[#79152E]">
              {assessment.class.classCode}
            </span>
            <span className="text-[#4B5563]">
              {formatAssessmentKind(assessment.kind, assessment.purpose)}
            </span>
          </div>
          <h2 className="m-0 text-xl font-bold leading-snug text-[#1F2937]">
            {assessment.title}
          </h2>
          <p className="mt-1 text-sm text-[#6B7280]">
            {assessment.class.courseTitle}
          </p>
        </div>
      }
      footer={
        <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            data-autofocus="true"
            disabled={isStarting}
            onClick={onClose}
            className="inline-flex min-h-11 items-center justify-center rounded-[10px] border border-[#79152E] bg-white px-5 text-sm font-semibold text-[#79152E] hover:bg-[#FDF6F7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#79152E] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isStarting}
            onClick={() => onConfirmStart(assessment)}
            className="inline-flex min-h-12 items-center justify-center rounded-[10px] bg-[#79152E] px-6 text-sm font-semibold text-white hover:bg-[#621024] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#79152E] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isStarting ? 'Starting…' : 'Start attempt'}
          </button>
        </div>
      }
    >
      <dl className="m-0 divide-y divide-[#F0EDE9] rounded-xl border border-[#EBE8E3] bg-[#FAF9F8] px-4">
        <div className="flex flex-col gap-0.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <dt className="text-xs font-medium text-[#6B7280]">Duration</dt>
          <dd className="m-0 text-sm font-semibold text-[#1F2937]">
            {formatDuration(assessment.durationMinutes)}
          </dd>
        </div>
        <div className="flex flex-col gap-0.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <dt className="text-xs font-medium text-[#6B7280]">Closes</dt>
          <dd className="m-0 text-sm font-semibold text-[#1F2937] tabular-nums">
            {formatDateTime(assessment.closeAt)}
          </dd>
        </div>
        <div className="flex flex-col gap-0.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <dt className="text-xs font-medium text-[#6B7280]">Due by (if started now)</dt>
          <dd className="m-0 text-sm font-semibold text-[#1F2937] tabular-nums">
            {estimatedDue}
          </dd>
        </div>
        <div className="flex flex-col gap-0.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <dt className="text-xs font-medium text-[#6B7280]">Attempts</dt>
          <dd className="m-0 text-sm font-semibold text-[#1F2937] tabular-nums">
            {assessment.attemptsLeft} left ({assessment.attemptsUsed} of {assessment.attemptsAllowed} used)
          </dd>
        </div>
        <div className="flex flex-col gap-0.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <dt className="text-xs font-medium text-[#6B7280]">Score rule</dt>
          <dd className="m-0 text-sm font-semibold text-[#1F2937]">
            {SCORE_POLICY_LABELS[assessment.scorePolicy]}
          </dd>
        </div>
      </dl>

      {assessment.instructions && (
        <div className="mt-4 rounded-xl border border-[#EBE8E3] bg-white p-4">
          <h3 className="m-0 mb-1.5 text-xs font-semibold uppercase tracking-wide text-[#6B7280]">
            Instructions
          </h3>
          <p className="m-0 whitespace-pre-wrap text-sm leading-relaxed text-[#1F2937]">
            {assessment.instructions}
          </p>
        </div>
      )}

      <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#D9A441] bg-[#FFF8EA] px-4 py-3 text-sm text-[#8A4B0B]">
        <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p className="m-0 font-medium">
          The time starts when you press Start and does not stop.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl bg-[#FFE4E8] px-4 py-3 text-sm font-medium text-[#BE123C]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
    </ModalFrame>
  );
};
