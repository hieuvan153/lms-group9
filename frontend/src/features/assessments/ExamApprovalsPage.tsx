import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ApprovalFilter, ASSESSMENT_PURPOSE_LABELS, useApprovalRequests } from './api';
import { ApprovalStatusBadge } from './badges';
import { ListPager } from './ListPager';
import { ErrorBanner } from '../../shared/ui/FormField';
import { formatDateTime, getErrorMessage } from '../../shared/ui/format';

const FILTERS: Array<{ value: ApprovalFilter; label: string }> = [
  { value: 'pending', label: 'Waiting for approval' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'all', label: 'All' },
];

/**
 * "Exam approvals" (/exam-approvals), spec 006 story 3 (T040): the requests of the subject
 * groups the lecturer leads, pending first by default; a filter for the decided ones. The API
 * answers an empty list to a lecturer who leads no subject group (AC-006-US3-04).
 */
export function ExamApprovalsPage() {
  const [status, setStatus] = useState<ApprovalFilter>('pending');
  const [page, setPage] = useState(1);
  const query = useApprovalRequests({ status, page });
  const requests = query.data?.items ?? [];

  return (
    <div data-testid="exam-approvals-page" className="w-full">
      <ErrorBanner
        message={query.error ? getErrorMessage(query.error, 'Could not load the requests.') : null}
      />

      <div className="bg-[#FAEDEF] border border-[#F4D9DF] rounded-2xl p-6 mb-6 shadow-xs">
        <div className="text-xs font-semibold text-[#79152E] mb-1">Assessment preparation</div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight mb-2">
          Exam approvals
        </h1>
        <p className="m-0 text-xs sm:text-sm text-gray-600 leading-relaxed max-w-2xl">
          Midterm and final exams of the subject groups you lead. Read an exam with its answer keys,
          then approve it or reject it with a reason.
        </p>
      </div>

      <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
        <div className="relative">
          <select
            aria-label="Requests"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as ApprovalFilter);
              setPage(1);
            }}
            className="appearance-none bg-white border border-gray-200 rounded-xl px-3 py-2 pr-8 text-xs font-medium text-gray-700 shadow-xs cursor-pointer focus:border-[#79152E]"
          >
            {FILTERS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-gray-500 text-xs">
            ▾
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[#EBE8E3] shadow-xs overflow-hidden">
        {query.isLoading ? (
          <div className="p-8 text-center text-xs text-gray-500">Loading requests...</div>
        ) : query.error ? null : requests.length === 0 ? (
          <div className="p-8 text-center text-xs text-gray-500">
            {status === 'pending'
              ? 'No exam is waiting for your approval.'
              : 'No request matches the filter.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#F1ECEE] text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                  <th className="py-3 px-5 font-semibold">Exam</th>
                  <th className="py-3 px-3 font-semibold">Class</th>
                  <th className="py-3 px-3 font-semibold">Course</th>
                  <th className="py-3 px-3 font-semibold">Submitted by</th>
                  <th className="py-3 px-3 font-semibold">Submitted at</th>
                  <th className="py-3 px-3 font-semibold">State</th>
                  <th className="py-3 px-5 text-right font-semibold"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F6F4F0] text-xs">
                {requests.map((r) => (
                  <tr key={r.id} className="hover:bg-[#FCFBF9] transition-colors">
                    <td className="py-3 px-5 min-w-[180px] max-w-[320px]">
                      <div className="font-semibold text-gray-900 break-words">
                        {r.assessment.title}
                      </div>
                      <div className="text-[11px] text-gray-500">
                        {ASSESSMENT_PURPOSE_LABELS[r.assessment.purpose]}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-gray-700 whitespace-nowrap">
                      {r.assessment.class.classCode}
                    </td>
                    <td className="py-3 px-3 text-gray-700 min-w-[160px]">
                      {r.assessment.course.code} {r.assessment.course.title}
                    </td>
                    <td className="py-3 px-3 text-gray-700 whitespace-nowrap">
                      {r.requestedBy.fullName}
                    </td>
                    <td className="py-3 px-3 text-gray-700 whitespace-nowrap">
                      {formatDateTime(r.requestedAt)}
                    </td>
                    <td className="py-3 px-3">
                      <ApprovalStatusBadge request={r} />
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <Link
                        to={`/exam-approvals/${r.assessment.id}`}
                        aria-label={`Open ${r.assessment.title}`}
                        className="inline-flex items-center justify-center px-5 py-1.5 text-xs font-semibold text-white bg-[#79152E] hover:bg-[#621024] rounded-lg shadow-2xs transition-colors"
                      >
                        Open
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <ListPager
          meta={query.data?.meta}
          shown={requests.length}
          noun="requests"
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}
