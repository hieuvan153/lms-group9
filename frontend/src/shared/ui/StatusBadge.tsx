import React from 'react';

interface StatusBadgeProps {
  status: string;
}

const LABELS: Record<string, string> = {
  active: 'Active',
  draft: 'Draft',
  closed: 'Closed',
  suspended: 'Suspended',
  withdrawn: 'Withdrawn',
  completed: 'Completed',
  archived: 'Archived',
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const key = status.toLowerCase();
  const label = LABELS[key] ?? status;

  return (
    <span className={`badge badge-${key} whitespace-nowrap inline-flex items-center gap-1.5 flex-nowrap flex-shrink-0 select-none`}>
      <span className="text-[9px] leading-none flex-shrink-0">●</span>
      <span className="whitespace-nowrap flex-shrink-0">{label}</span>
    </span>
  );
};
