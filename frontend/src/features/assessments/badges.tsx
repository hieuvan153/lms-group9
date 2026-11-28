import React from 'react';
import { BankPermission, PERMISSION_LABELS, VERSION_STATUS_LABELS, VersionStatus } from './api';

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
