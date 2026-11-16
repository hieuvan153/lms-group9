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
  return <span className={`badge badge-${key}`}>{LABELS[key] ?? status}</span>;
};
