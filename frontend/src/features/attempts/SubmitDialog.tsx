import React from 'react';
import { AlertCircle, AlertTriangle, Clock, Loader2 } from 'lucide-react';
import { formatQuestionList } from './formatters';
import { ModalFrame } from './ModalFrame';

const MAX_JUMP_CHIPS = 10;

export interface SubmitDialogProps {
  open: boolean;
  answeredCount: number;
  totalCount: number;
  unansweredQuestionNumbers: readonly number[];
  notSavedQuestionNumbers: readonly number[];
  savingCount: number;
  remainingFormatted: string;
  isSubmitting: boolean;
  submitError: string | null;
  onClose: () => void;
  onJumpToQuestion: (orderNumber: number) => void;
  onConfirmSubmit: () => void;
}

/**
 * Confirmation dialog before manual submission (T039, T063, plan D9).
 * Lists unanswered questions (capped at 10 jump chips + "and N more") and
 * warns explicitly when any question is currently not saved.
 */
export const SubmitDialog: React.FC<SubmitDialogProps> = ({
  open,
  answeredCount,
  totalCount,
  unansweredQuestionNumbers,
  notSavedQuestionNumbers,
  savingCount,
  remainingFormatted,
  isSubmitting,
  submitError,
  onClose,
  onJumpToQuestion,
  onConfirmSubmit,
}) => {
  const unansweredCount = unansweredQuestionNumbers.length;
  const visibleChips = unansweredQuestionNumbers.slice(0, MAX_JUMP_CHIPS);
  const hiddenCount = Math.max(0, unansweredCount - MAX_JUMP_CHIPS);

  return (
    <ModalFrame
      open={open}
      onClose={onClose}
      title="Submit your attempt?"
      role="alertdialog"
      maxWidthClass="max-w-[520px]"
      locked={isSubmitting}
      footer={
        <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            data-autofocus="true"
            disabled={isSubmitting}
            onClick={onClose}
            className="inline-flex min-h-11 items-center justify-center rounded-[10px] border border-[#79152E] bg-white px-5 text-sm font-semibold text-[#79152E] hover:bg-[#FDF6F7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#79152E] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Back to questions
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onConfirmSubmit}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-[10px] bg-[#79152E] px-6 text-sm font-semibold text-white hover:bg-[#621024] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#79152E] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />}
            <span>{isSubmitting ? 'Submitting…' : 'Submit attempt'}</span>
          </button>
        </div>
      }
    >
      <p className="m-0 mb-4 text-sm leading-relaxed text-[#4B5563]">
        Once submitted, your answers are locked and cannot be changed.
      </p>

      <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#EBE8E3] bg-[#FAF9F8] p-4">
        <div>
          <div className="text-xs font-medium text-[#6B7280]">Answered</div>
          <div className="mt-0.5 text-base font-bold text-[#1F2937] tabular-nums">
            {answeredCount} of {totalCount}
          </div>
        </div>
        <div>
          <div className="text-xs font-medium text-[#6B7280]">Time remaining</div>
          <div className="mt-0.5 inline-flex items-center gap-1.5 text-base font-bold text-[#1F2937] tabular-nums">
            <Clock className="h-4 w-4 text-[#79152E]" aria-hidden="true" />
            <span>{remainingFormatted}</span>
          </div>
        </div>
      </div>

      {unansweredCount > 0 ? (
        <div className="mt-4 rounded-xl border border-[#E7C27A] bg-[#FFF8EA] p-4">
          <div className="text-sm font-semibold text-[#8A4B0B]">
            {unansweredCount === 1
              ? '1 unanswered question'
              : `${unansweredCount} unanswered questions`}
          </div>
          <p className="mt-1 mb-3 text-xs text-[#8A4B0B]">
            Jump directly to an unanswered question:
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {visibleChips.map((qNum) => (
              <button
                key={qNum}
                type="button"
                disabled={isSubmitting}
                onClick={() => onJumpToQuestion(qNum)}
                className="inline-flex min-h-11 min-w-[44px] items-center justify-center rounded-[10px] border border-[#D9A441] bg-white px-3 text-sm font-semibold text-[#8A4B0B] tabular-nums hover:bg-[#FCEBD3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#79152E] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Q{qNum}
              </button>
            ))}
            {hiddenCount > 0 && (
              <span className="px-1 text-xs font-semibold text-[#8A4B0B]">
                and {hiddenCount} more
              </span>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-4 rounded-xl bg-[#E3F3E8] px-4 py-3 text-sm font-semibold text-[#1F6B3B]">
          All {totalCount} questions are answered.
        </div>
      )}

      {savingCount > 0 && (
        <div className="mt-4 flex items-center gap-2 rounded-xl bg-[#F1F3F6] px-4 py-3 text-sm text-[#4B5563]">
          <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
          <span>
            {savingCount === 1
              ? '1 answer is still being saved. Submitting will wait briefly for it to finish.'
              : `${savingCount} answers are still being saved. Submitting will wait briefly for them to finish.`}
          </span>
        </div>
      )}

      {notSavedQuestionNumbers.length > 0 && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#D9A441] bg-[#FCEBD3] p-4 text-sm text-[#8A4B0B]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <div className="font-bold">
              Not saved:{' '}
              {notSavedQuestionNumbers.length === 1
                ? `Question ${formatQuestionList([...notSavedQuestionNumbers])}`
                : `Questions ${formatQuestionList([...notSavedQuestionNumbers])}`}
            </div>
            <p className="mt-1 mb-0 text-sm">
              These answers are not saved and will not count unless saving succeeds.
            </p>
          </div>
        </div>
      )}

      {submitError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl bg-[#FFE4E8] px-4 py-3 text-sm font-medium text-[#BE123C]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{submitError}</span>
        </div>
      )}
    </ModalFrame>
  );
};
