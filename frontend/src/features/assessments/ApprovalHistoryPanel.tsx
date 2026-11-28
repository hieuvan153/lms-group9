import React from 'react';
import { ApprovalRequest } from './api';
import { ApprovalStatusBadge } from './badges';
import { formatDateTime } from '../../shared/ui/format';

interface ApprovalHistoryPanelProps {
  /** Newest first, as the API sends them. */
  approvals: ApprovalRequest[];
}

/**
 * Every approval request of an exam (FR-022, T039, T069): who submitted it and when, the
 * decision with who decided and when, the reason of a rejection. A request of an exam that was
 * withdrawn is shown as "Withdrawn"; it is used again by the next submission (plan D6).
 */
export function ApprovalHistoryPanel({ approvals }: ApprovalHistoryPanelProps) {
  return (
    <section
      aria-labelledby="approval-history-heading"
      className="bg-white rounded-2xl border border-[#EBE8E3] shadow-xs p-5 sm:p-6"
    >
      <h2 id="approval-history-heading" className="m-0 mb-3 text-sm font-bold text-gray-900">
        Approval history
      </h2>
      {approvals.length === 0 ? (
        <p className="m-0 text-xs text-gray-500">Not submitted for approval yet.</p>
      ) : (
        <ol className="m-0 p-0 list-none divide-y divide-[#F1ECEE]">
          {approvals.map((r) => (
            <li key={r.id} className="py-3 first:pt-0 last:pb-0">
              <ApprovalStatusBadge request={r} />
              <div className="mt-1.5 text-[11px] text-gray-500">
                Submitted by {r.requestedBy.fullName} · {formatDateTime(r.requestedAt)}
              </div>
              {r.decidedBy && (
                <div className="text-[11px] text-gray-500">
                  {r.status === 'rejected' ? 'Rejected' : 'Approved'} by {r.decidedBy.fullName} ·{' '}
                  {formatDateTime(r.decidedAt)}
                </div>
              )}
              {r.decisionNote && (
                <p className="m-0 mt-1.5 px-2.5 py-1.5 rounded-lg bg-[#F8F7F5] text-xs text-gray-800 whitespace-pre-wrap break-words">
                  {r.decisionNote}
                </p>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
