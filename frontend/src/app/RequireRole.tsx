import React from 'react';
import { RoleType, useSession } from '../shared/api/session';
import { NotAllowedPage } from './NotAllowedPage';

interface RequireRoleProps {
  role: RoleType;
  children: React.ReactNode;
}

export const RequireRole: React.FC<RequireRoleProps> = ({ role, children }) => {
  const { data: user, isLoading } = useSession();

  if (isLoading) {
    return <div style={{ padding: '24px' }}>Loading...</div>;
  }

  if (!user || !user.roles.includes(role)) {
    return <NotAllowedPage />;
  }

  return <>{children}</>;
};

