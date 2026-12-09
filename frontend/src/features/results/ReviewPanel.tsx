import React, { useState } from 'react';
import { ApiError } from '../../shared/api/http';
import { formatDateTime, getErrorMessage } from '../../shared/ui/format';
import {
  REVIEW_STATUS_LABELS,
  reviewTargetLabel,
  useAttemptReviewState,
  type AttemptReviewState,
  type ReviewRequest,
} from './api';
import { Pill, BTN_PRIMARY } from './result-parts';
import { RequestReviewDialog, type ReviewQuestion } from './RequestReviewDialog';

interface ReviewPanelProps {
  attemptId: string;
  /** The numbered questions of the result. */
  questions: ReviewQuestion[];
  /** The attempt is cancelled: no review can be requested for it. */
  cancelled: boolean;
}

const NOTICE_ENDED =
  'bg-[#F1F3F6] border border-[#D4CFCB] text-[#4B5563] text-xs font-medium px-3.5 py-2.5 rounded-xl mb-3';
const NOTICE_REFUSED =
  'bg-[#FFE4E8] border border-[#F4B4C2] text-[#BE123C] text-xs font-semibold px-3.5 py-2.5 rounded-xl mb-3';

const STATUS_PILL: Record<
  ReviewRequest['status'],
  'active' | 'suspended' | 'withdrawn' | 'closed'
> = { open: 'suspended', accepted: 'active', rejected: 'withdrawn', withdrawn: 'closed' };

/**
 * The panel "Review" of a published result (spec 010 story 1, plan D9): until when a review can be
 * requested, the student's requests and "Request a review". The API refuses an attempt without a
 * published result with 403; the panel is then left out instead of breaking the page.
 */
export function ReviewPanel({ attemptId, questions, cancelled }: ReviewPanelProps) {
  const query = useAttemptReviewState(attemptId);
  const [dialogOpen, setDialogOpen] = useState(false);
  const state = query.data;

  if (query.error instanceof ApiError && query.error.status === 403) {
    return null;
  }
  if (!state) {
    if (query.isLoading) {
      return null;
    }
    return (
      <p role="status" className="mt-5 text-xs text-[#4B5563]">
        {getErrorMessage(query.error, 'Could not load the review requests.')}
      </p>
    );
  }

  const canRequest = !cancelled && !state.assessmentCancelled && state.windowOpen;

  return (
    <section
      aria-label="Review panel"
      className="bg-white rounded-2xl border border-[#EBE8E3] shadow-xs p-5 mt-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <h2 className="m-0 text-base font-bold text-gray-900">Review</h2>
        {canRequest && (
          <button type="button" className={BTN_PRIMARY} onClick={() => setDialogOpen(true)}>
            Request a review
          </button>
        )}
      </div>

      <PanelNotice state={state} cancelled={cancelled} />

      {state.requests.length > 0 && (
        <ul className="m-0 p-0 list-none space-y-3">
          {state.requests.map((request) => (
            <RequestCard key={request.id} request={request} />
          ))}
        </ul>
      )}

      {dialogOpen && (
        <RequestReviewDialog
          attemptId={attemptId}
          questions={questions}
          onClose={() => setDialogOpen(false)}
        />
      )}
    </section>
  );
}

function PanelNotice({ state, cancelled }: { state: AttemptReviewState; cancelled: boolean }) {
  if (cancelled) {
    return (
      <div className={NOTICE_REFUSED}>
        A review can be requested only for a submitted attempt whose result is published.
      </div>
    );
  }
  if (state.assessmentCancelled) {
    return (
      <div className={NOTICE_REFUSED}>
        This assessment was cancelled. A review cannot be requested.
      </div>
    );
  }
  if (!state.windowOpen) {
    return <div className={NOTICE_ENDED}>The review period has ended.</div>;
  }
  return (
    <p className="mt-0 mb-3 text-xs text-[#4B5563]">
      {`You can request a review until ${formatDateTime(state.reviewDeadline)}.`}
    </p>
  );
}

function RequestCard({ request }: { request: ReviewRequest }) {
  const decided = request.status !== 'open';
  return (
    <li
      className={`p-4 rounded-xl border text-xs space-y-1.5 ${
        request.status === 'accepted'
          ? 'border-[#C6E6D0] bg-[#E3F3E8]/40'
          : 'border-[#EBE8E3] bg-[#FAF9F7]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-gray-900">
          {`${reviewTargetLabel(request.item)} · Requested ${formatDateTime(request.submittedAt)}`}
        </span>
        <Pill label={REVIEW_STATUS_LABELS[request.status]} kind={STATUS_PILL[request.status]} />
      </div>
      <div className="text-[#4B5563]">
        <strong>Your reason:</strong> {request.reason}
      </div>
      {decided && request.decisionNote && (
        <div className={request.status === 'accepted' ? 'text-[#1F6B3B]' : 'text-[#4B5563]'}>
          <strong>{`Decision note (${formatDateTime(request.closedAt)}):`}</strong>{' '}
          {request.decisionNote}
        </div>
      )}
    </li>
  );
}
