import React, { useState } from 'react';
import { Link, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import type { ClassDetail } from '../classes/api';
import { ErrorBanner } from '../../shared/ui/FormField';
import { formatDateTime, getErrorMessage } from '../../shared/ui/format';
import { useExceptions, type AssessmentException, type ExceptionType } from './api';
import { RecordExceptionDialog } from './RecordExceptionDialog';

const TYPE_LABELS: Record<ExceptionType, string> = {
  time_extension: 'Time extension',
  extra_attempt: 'Extra attempt',
  cancellation: 'Cancellation',
};

const SCORE_RULE_LABELS = { highest: 'Highest', latest: 'Latest' } as const;

const TYPE_BADGE: Record<ExceptionType, string> = {
  time_extension: 'bg-[#E3ECF7] text-[#1F4B7A]',
  extra_attempt: 'bg-[#E3F3E8] text-[#1F6B3B]',
  cancellation: 'bg-[#FFE4E8] text-[#BE123C]',
};

const TH = 'py-3 px-4 text-[11px] font-semibold text-[#4B5563] uppercase tracking-wider';
const BTN_OUTLINE =
  'inline-flex items-center justify-center gap-1.5 min-h-11 bg-white border border-[#D4A4B1] text-[#79152E] hover:bg-[#FAEDEF] px-4 rounded-[10px] text-xs font-semibold shadow-xs transition-colors cursor-pointer';

/** The effect of one exception in a line: minutes, score rule and window, or the attempt. */
function effectOf(exception: AssessmentException): string {
  const attemptNo = exception.attempt ? `#${exception.attempt.attemptNo}` : null;
  if (exception.type === 'time_extension') {
    return `+${exception.extraMinutes ?? 0} minutes (${attemptNo ? `Attempt ${attemptNo}` : 'next attempt'})`;
  }
  if (exception.type === 'cancellation') {
    return `${attemptNo ? `Attempt ${attemptNo}` : 'Attempt'} cancelled`;
  }
  const parts: Array<string | null> = [exception.scorePolicy ? SCORE_RULE_LABELS[exception.scorePolicy] : null];
  if (exception.effectiveFrom && exception.effectiveUntil) {
    parts.push(
      `Window ${formatDateTime(exception.effectiveFrom)} – ${formatDateTime(exception.effectiveUntil)}`,
    );
  }
  if (attemptNo) {
    parts.push(`Replaces attempt ${attemptNo}`);
  }
  return parts.filter((part): part is string => part !== null).join(' · ');
}

/**
 * The exceptions of one assessment (/classes/:classId/assessments/:assessmentId/exceptions), spec
 * 010 story 4 and plan D9: the list, and for the responsible lecturer "Record exception". The
 * address `?cancel=<attemptId>` opens the dialog for a cancellation of that attempt. The API
 * decides every refusal.
 */
export function ExceptionsPage() {
  const classDetail = useOutletContext<ClassDetail>();
  const { assessmentId = '' } = useParams<{ assessmentId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const cancelAttemptId = searchParams.get('cancel');
  const [page, setPage] = useState(1);
  const canRecord = classDetail.myRole === 'responsible';
  const [dialogOpen, setDialogOpen] = useState(cancelAttemptId !== null && canRecord);

  const query = useExceptions(assessmentId, page);
  const rows = query.data?.items ?? [];
  const meta = query.data?.meta;
  const backToResults = `/classes/${classDetail.id}/results/${assessmentId}`;

  const closeDialog = () => {
    setDialogOpen(false);
    if (cancelAttemptId !== null) {
      const next = new URLSearchParams(searchParams);
      next.delete('cancel');
      setSearchParams(next, { replace: true });
    }
  };

  return (
    <div data-testid="exceptions-page" className="w-full">
      <div className="bg-[#FAEDEF] border border-[#F4D9DF] rounded-2xl p-6 mb-6 shadow-xs flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-[#79152E] mb-1">
            <Link to={backToResults} className="hover:underline">
              {classDetail.classCode} · Results
            </Link>
            {' / '}
            <span>Exceptions</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight mb-2">
            Assessment exceptions
          </h1>
          <p className="m-0 text-xs sm:text-sm text-gray-600">
            Record time extensions, extra make-up attempts, or attempt cancellations for individual
            students.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap md:justify-end">
          {canRecord && (
            <button type="button" className="btn-primary" onClick={() => setDialogOpen(true)}>
              Record exception
            </button>
          )}
          <Link to={backToResults} className={BTN_OUTLINE}>
            Back to results
          </Link>
        </div>
      </div>

      {classDetail.status === 'closed' && (
        <div
          role="note"
          className="bg-[#FEF3E2] border border-[#F6D9A8] text-[#8A4B0B] text-xs font-semibold px-4 py-3 rounded-xl mb-4 shadow-xs"
        >
          This class is closed. It is read-only.
        </div>
      )}

      <div className="bg-white rounded-2xl border border-[#EBE8E3] shadow-xs overflow-hidden">
        {query.isLoading ? (
          <div className="p-8 text-center text-xs text-[#4B5563]">Loading exceptions...</div>
        ) : query.error ? (
          <div className="p-4">
            <ErrorBanner message={getErrorMessage(query.error, 'Could not load the exceptions.')} />
          </div>
        ) : rows.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#4B5563]">No exceptions recorded.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#F1ECEE]">
                  <th className={`${TH} px-5`}>Type</th>
                  <th className={TH}>Student</th>
                  <th className={TH}>Effect</th>
                  <th className={TH}>Reason</th>
                  <th className={TH}>Recorded by &amp; at</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F6F4F0] text-xs">
                {rows.map((exception) => (
                  <tr key={exception.id} className="align-top hover:bg-[#FCFBF9] transition-colors">
                    <td className="py-3 px-5">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${TYPE_BADGE[exception.type]}`}
                      >
                        {TYPE_LABELS[exception.type]}
                      </span>
                    </td>
                    <td className="py-3 px-4 min-w-[150px]">
                      <div className="font-semibold text-gray-900">
                        {exception.student.fullName}
                      </div>
                      <div className="text-[#4B5563]">{exception.student.studentCode}</div>
                    </td>
                    <td className="py-3 px-4 text-gray-700">{effectOf(exception)}</td>
                    <td className="py-3 px-4 text-[#4B5563] break-words max-w-[260px]">
                      {exception.reason}
                    </td>
                    <td className="py-3 px-4 text-[#4B5563] whitespace-nowrap">
                      {`${exception.approvedBy.fullName} · ${formatDateTime(exception.approvedAt)}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <ExceptionsPager meta={meta} shown={rows.length} onPageChange={setPage} />
      </div>

      {dialogOpen && canRecord && (
        <RecordExceptionDialog
          assessmentId={assessmentId}
          classStatus={classDetail.status}
          cancelAttemptId={cancelAttemptId}
          onClose={closeDialog}
        />
      )}
    </div>
  );
}

interface ExceptionsPagerProps {
  meta: { total: number; page: number; limit: number } | undefined;
  shown: number;
  onPageChange: (page: number) => void;
}

const PAGE_BUTTON =
  'px-3 min-h-9 text-xs font-semibold text-[#79152E] bg-white border border-[#D4A4B1] rounded-lg hover:bg-[#FAEDEF] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

/** "Showing 1–20 of 45 exceptions" with "Previous" and "Next". */
function ExceptionsPager({ meta, shown, onPageChange }: ExceptionsPagerProps) {
  const total = meta?.total ?? shown;
  const page = meta?.page ?? 1;
  const limit = meta?.limit || Math.max(shown, 1);
  const pages = Math.max(1, Math.ceil(total / limit));
  const first = (page - 1) * limit + 1;
  const last = (page - 1) * limit + shown;
  return (
    <div className="px-5 py-3 border-t border-[#EBE8E3] flex items-center justify-between gap-3 flex-wrap text-xs text-[#4B5563] font-medium">
      <span>
        {pages > 1 && shown > 0
          ? `Showing ${first}–${last} of ${total} exceptions`
          : `Showing ${shown} of ${total} exceptions`}
      </span>
      {pages > 1 && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            className={PAGE_BUTTON}
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            Previous
          </button>
          <button
            type="button"
            className={PAGE_BUTTON}
            disabled={page >= pages}
            onClick={() => onPageChange(page + 1)}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
