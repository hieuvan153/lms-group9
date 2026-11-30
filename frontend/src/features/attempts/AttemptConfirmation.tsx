import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import { formatDateTime } from '../../shared/ui/format';
import type { AttemptConfirmation as AttemptConfirmationData } from './api';
import { ATTEMPT_STATUS_LABELS } from './formatters';

export interface AttemptConfirmationProps {
  confirmation: AttemptConfirmationData;
}

/**
 * Finalized attempt receipt rendered for `submitted`, `auto_submitted`, and `cancelled` attempts
 * (T040, T063, AC-007-US1-17, AC-007-US3-01, AC-007-US3-03, AC-007-US3-08).
 */
export const AttemptConfirmation: React.FC<AttemptConfirmationProps> = ({ confirmation }) => {
  const { attempt, assessment, answeredCount, itemCount } = confirmation;
  const statusLabel = ATTEMPT_STATUS_LABELS[attempt.status];
  const isAssessmentCancelled = assessment.status === 'cancelled';

  const statusVisual =
    attempt.status === 'cancelled'
      ? {
          icon: <XCircle className="h-7 w-7 text-[#BE123C]" aria-hidden="true" />,
          circleBg: 'bg-[#FFE4E8]',
          badgeBg: 'bg-[#FFE4E8] text-[#BE123C]',
        }
      : attempt.status === 'auto_submitted'
        ? {
            icon: <Clock className="h-7 w-7 text-[#1F4B7A]" aria-hidden="true" />,
            circleBg: 'bg-[#E3ECF7]',
            badgeBg: 'bg-[#E3ECF7] text-[#1F4B7A]',
          }
        : {
            icon: <CheckCircle2 className="h-7 w-7 text-[#1F6B3B]" aria-hidden="true" />,
            circleBg: 'bg-[#E3F3E8]',
            badgeBg: 'bg-[#E3F3E8] text-[#1F6B3B]',
          };

  return (
    <div className="min-h-screen bg-canvas-dots flex flex-col">
      <header className="sticky top-0 z-20 border-b border-[#EBE8E3] bg-white">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#79152E] text-xs font-extrabold tracking-tight text-white">
              LMS
            </span>
            <span className="truncate text-sm font-semibold text-[#1F2937]">
              {assessment.title}
            </span>
          </div>
          <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${statusVisual.badgeBg}`}>
            {statusLabel}
          </span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[560px] flex-1 items-center justify-center px-4 py-10 sm:py-16">
        <section
          aria-labelledby="confirmation-heading"
          className="w-full rounded-2xl border border-[#EBE8E3] bg-white p-6 sm:p-8"
        >
          <div className="flex flex-col items-center text-center">
            <div
              className={`mb-4 inline-flex h-14 w-14 items-center justify-center rounded-full ${statusVisual.circleBg}`}
            >
              {statusVisual.icon}
            </div>
            <h1
              id="confirmation-heading"
              className="m-0 text-2xl font-bold text-[#1F2937]"
            >
              {statusLabel}
            </h1>
            <p className="mt-1.5 mb-0 text-base font-medium text-[#4B5563]">
              {assessment.title}
            </p>
          </div>

          {isAssessmentCancelled && (
            <div
              role="alert"
              className="mt-5 rounded-xl bg-[#FFE4E8] px-4 py-3 text-center text-sm font-semibold text-[#BE123C]"
            >
              This assessment was cancelled.
            </div>
          )}

          <dl className="mt-6 mb-0 divide-y divide-[#F0EDE9] rounded-xl border border-[#EBE8E3] bg-[#FAF9F8] px-4">
            <div className="flex flex-col gap-0.5 py-3 sm:flex-row sm:items-center sm:justify-between">
              <dt className="text-xs font-medium text-[#6B7280]">Attempt</dt>
              <dd className="m-0 text-sm font-semibold text-[#1F2937] tabular-nums">
                Attempt #{attempt.attemptNo}
              </dd>
            </div>
            <div className="flex flex-col gap-0.5 py-3 sm:flex-row sm:items-center sm:justify-between">
              <dt className="text-xs font-medium text-[#6B7280]">Finalized at</dt>
              <dd className="m-0 text-sm font-semibold text-[#1F2937] tabular-nums">
                {formatDateTime(attempt.finalizedAt)}
              </dd>
            </div>
            <div className="flex flex-col gap-0.5 py-3 sm:flex-row sm:items-center sm:justify-between">
              <dt className="text-xs font-medium text-[#6B7280]">Responses recorded</dt>
              <dd className="m-0 text-sm font-semibold text-[#1F2937] tabular-nums">
                {answeredCount} of {itemCount} answered
              </dd>
            </div>
          </dl>

          {!isAssessmentCancelled && (
            <p className="mt-5 mb-0 text-center text-sm leading-relaxed text-[#6B7280]">
              Your saved answers have been recorded. Results will appear once published by your lecturer.
            </p>
          )}

          <div className="mt-6 flex justify-center">
            <Link
              to="/my-assessments"
              className="inline-flex min-h-12 w-full items-center justify-center rounded-[10px] bg-[#79152E] px-6 text-sm font-semibold text-white no-underline hover:bg-[#621024] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#79152E] sm:w-auto"
            >
              Back to assessments
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
};
