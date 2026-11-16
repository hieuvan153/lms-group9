import React from 'react';

export const NotAllowedPage: React.FC = () => {
  return (
    <div style={{ padding: '32px 24px' }}>
      <h1 style={{ fontSize: '20px', marginBottom: '8px' }}>Not allowed</h1>
      <p style={{ color: 'var(--muted)' }}>You do not have permission to view this page.</p>
    </div>
  );
};

