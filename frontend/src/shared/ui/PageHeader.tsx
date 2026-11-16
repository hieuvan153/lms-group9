import React from 'react';

interface PageHeaderProps {
  breadcrumb: React.ReactNode;
  title: React.ReactNode;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  breadcrumb,
  title,
  badge,
  actions,
}) => {
  return (
    <div style={{ marginBottom: '20px' }}>
      <div style={{ fontSize: '12px', color: 'var(--muted)', marginBottom: '6px' }}>
        {breadcrumb}
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <h1 style={{ margin: 0 }}>{title}</h1>
          {badge}
        </div>
        {actions && <div style={{ display: 'flex', gap: '8px' }}>{actions}</div>}
      </div>
    </div>
  );
};
