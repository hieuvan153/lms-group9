import React, { useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import type { ClassDetail } from '../classes/api';
import { ErrorBanner } from '../../shared/ui/FormField';
import { formatDateTime, getErrorMessage } from '../../shared/ui/format';
import {
  REVIEW_STATUS_LABELS,
  reviewTargetLabel,
  useClassReviewRequests,
  type ReviewFilter,
  type ReviewRequest,
} from './api';
import { DecideReviewDialog } from './DecideReviewDialog';
import { Pill, TABLE_CARD, TH } from './result-parts';
import { ResultsPager } from './ResultsPager';

type FilterChoice = ReviewFilter | 'all';

const FILTERS: Array<{ value: FilterChoice; label: string }> = [
  { value: 'open', label: 'Open' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'all', label: 'All' },
];

const STATUS_PILL: Record<
  ReviewRequest['status'],
  'active' | 'suspended' | 'withdrawn' | 'closed'
> = { open: 'suspended', accepted: 'active', rejected: 'withdrawn', withdrawn: 'closed' };

/**
 * The tab "Review requests" of the class page (spec 010 story 2, plan D9): the requests of the
 * class by state ("Open" first), a link to the attempt and, for the responsible lecturer, "Decide".
 * The API decides who may do what; hiding a button is only a convenience.
 */
export function ReviewRequestsTab() {
  const classDetail = useOutletContext<ClassDetail>();
  const [filter, setFilter] = useState<FilterChoice>('open');
  const [page, setPage] = useState(1);
  const [deciding, setDeciding] = useState<ReviewRequest | null>(null);

  const query = useClassReviewRequests(classDetail.id, filter === 'all' ? undefined : filter, page);
  const rows = query.data?.items ?? [];
  const canDecide = classDetail.myRole === 'responsible';

  return (
    <div data-testid="review-requests-tab" className="w-full">
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <label htmlFor="review-status-filter" className="text-xs font-semibold text-[#4B5563]">
          Status
        </label>
        <select
          id="review-status-filter"
          value={filter}
          onChange={(event) => {
            setFilter(event.target.value as FilterChoice);
            setPage(1);
          }}
        >
          {FILTERS.map((entry) => (
            <option key={entry.value} value={entry.value}>
              {entry.label}
            </option>
          ))}
        </select>
      </div>

      <div className={TABLE_CARD}>
        {query.isLoading ? (
          <div className="p-8 text-center text-xs text-[#4B5563]">Loading review requests...</div>
        ) : query.error ? (
          <div className="p-4">
            <ErrorBanner
              message={getErrorMessage(query.error, 'Could not load the review requests.')}
            />
          </div>
        ) : rows.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#4B5563]">No review requests.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#F1ECEE]">
                  <th className={`${TH} px-5`}>Student</th>
                  <th className={TH}>Assessment / Target</th>
                  <th className={TH}>Reason</th>
                  <th className={TH}>Requested at</th>
                  <th className={TH}>State</th>
                  <th className={`${TH} px-5`}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F6F4F0] text-xs">
                {rows.map((request) => (
                  <RequestRow
                    key={request.id}
                    request={request}
                    classId={classDetail.id}
                    canDecide={canDecide}
                    onDecide={() => setDeciding(request)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
        <ResultsPager
          meta={query.data?.meta}
          shown={rows.length}
          noun="review requests"
          onPageChange={setPage}
        />
      </div>

      {deciding && <DecideReviewDialog request={deciding} onClose={() => setDeciding(null)} />}
    </div>
  );
}

interface RequestRowProps {
  request: ReviewRequest;
  classId: string;
  canDecide: boolean;
  onDecide: () => void;
}

function RequestRow({ request, classId, canDecide, onDecide }: RequestRowProps) {
  return (
    <tr className="hover:bg-[#FCFBF9] transition-colors align-top">
      <td className="py-3 px-5 min-w-[150px]">
        <div className="font-semibold text-gray-900">{request.student?.fullName ?? '—'}</div>
        <div className="text-[#4B5563]">{request.student?.studentCode ?? ''}</div>
      </td>
      <td className="py-3 px-4">
        <div className="font-semibold text-gray-900">{request.assessment.title}</div>
        <div className="text-[#4B5563]">{reviewTargetLabel(request.item)}</div>
      </td>
      <td className="py-3 px-4 max-w-[280px] text-gray-900 break-words">
        <div>{request.reason}</div>
        {request.decisionNote && (
          <div className="mt-1 text-[#4B5563]">
            <em>Decision:</em> {request.decisionNote}
          </div>
        )}
      </td>
      <td className="py-3 px-4 text-[#4B5563] whitespace-nowrap">
        {formatDateTime(request.submittedAt)}
      </td>
      <td className="py-3 px-4">
        <Pill label={REVIEW_STATUS_LABELS[request.status]} kind={STATUS_PILL[request.status]} />
      </td>
      <td className="py-3 px-5 text-right whitespace-nowrap">
        <Link
          to={`/classes/${classId}/attempts/${request.attemptId}/result`}
          className="inline-flex items-center justify-center px-4 min-h-9 text-xs font-semibold text-[#79152E] bg-white border border-[#D4A4B1] hover:bg-[#FAEDEF] rounded-lg transition-colors"
        >
          Open attempt
        </Link>
        {canDecide && request.status === 'open' && (
          <button type="button" className="btn-primary ml-1.5" onClick={onDecide}>
            Decide
          </button>
        )}
      </td>
    </tr>
  );
}
