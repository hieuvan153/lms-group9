import React from 'react';
import {
  ApprovalRequest,
  ASSESSMENT_STATUS_LABELS,
  AssessmentStatus,
  BankPermission,
  PERMISSION_LABELS,
  VERSION_STATUS_LABELS,
  VersionStatus,
} from './api';

/** The permission of a lecturer on a bank: Use, Author or Manage. */
export function PermissionBadge({ permission }: { permission: BankPermission }) {
  return (
    <span className="badge bg-white text-[#79152E] border border-[#F4D9DF]">
      {PERMISSION_LABELS[permission]}
    </span>
  );
}

/** Colours of the existing status badges (`index.css`): draft grey, approved green, retired muted. */
const STATUS_CLASS: Record<VersionStatus, string> = {
  draft: 'badge-draft',
  approved: 'badge-active',
  retired: 'badge-closed',
};

/** The state of a question version, drawn like `StatusBadge` of `shared/ui`. */
export function VersionStatusBadge({ status }: { status: VersionStatus }) {
  return (
    <span className={`badge ${STATUS_CLASS[status]} whitespace-nowrap`}>
      <span className="text-[9px] leading-none" aria-hidden="true">
        ●
      </span>
      <span>{VERSION_STATUS_LABELS[status]}</span>
    </span>
  );
}

/**
 * The state of an assessment (feature 006): the `.badge-*` classes where Sprint 1 has one (draft,
 * pending, published); approved and cancelled take the Info and Error / Cancelled tokens of
 * `DESIGN.md`.
 */
const ASSESSMENT_STATUS_CLASS: Record<AssessmentStatus, string> = {
  draft: 'badge-draft',
  pending_approval: 'badge-suspended',
  approved: 'bg-[#E3ECF7] text-[#1F4B7A]',
  published: 'badge-active',
  cancelled: 'bg-[#FFE4E8] text-[#BE123C]',
};

export function AssessmentStatusBadge({ status }: { status: AssessmentStatus }) {
  return (
    <span className={`badge ${ASSESSMENT_STATUS_CLASS[status]} whitespace-nowrap`}>
      <span className="text-[9px] leading-none" aria-hidden="true">
        ●
      </span>
      <span>{ASSESSMENT_STATUS_LABELS[status]}</span>
    </span>
  );
}

type ApprovalLabel = 'Pending' | 'Withdrawn' | 'Approved' | 'Rejected';

const APPROVAL_CLASS: Record<ApprovalLabel, string> = {
  Pending: 'badge-suspended',
  Withdrawn: 'badge-closed',
  Approved: 'badge-active',
  Rejected: 'bg-[#FFE4E8] text-[#BE123C]',
};

/** The label of an approval request: a pending request of a withdrawn exam is "Withdrawn" (D10). */
function approvalLabel(request: Pick<ApprovalRequest, 'status' | 'withdrawn'>): ApprovalLabel {
  if (request.status === 'approved') {
    return 'Approved';
  }
  if (request.status === 'rejected') {
    return 'Rejected';
  }
  return request.withdrawn ? 'Withdrawn' : 'Pending';
}

export function ApprovalStatusBadge({
  request,
}: {
  request: Pick<ApprovalRequest, 'status' | 'withdrawn'>;
}) {
  const label = approvalLabel(request);
  return (
    <span className={`badge ${APPROVAL_CLASS[label]} whitespace-nowrap`}>
      <span className="text-[9px] leading-none" aria-hidden="true">
        ●
      </span>
      <span>{label}</span>
    </span>
  );
}
