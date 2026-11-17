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
    <span className={`badge badge-${key}`}>
      <span className="text-[10px] leading-none">●</span>
      <span>{label}</span>
    </span>
  );
};
