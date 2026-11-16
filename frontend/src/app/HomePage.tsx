import React from 'react';
import { Navigate } from 'react-router-dom';
import { useSession } from '../shared/api/session';
import { getStoredRoleView } from './role-view';

export const HomePage: React.FC = () => {
  const { data: user } = useSession();
  const roles = user?.roles ?? [];
  const roleView = getStoredRoleView(roles);

  if (roleView === 'ADMIN') {
    return <Navigate to="/admin/users" replace />;
  }

  if (roleView === 'LECTURER' || roleView === 'STUDENT') {
    return <Navigate to="/classes" replace />;
  }

  return (
    <div>
      <p>Your account has no role. Contact your administrator.</p>
    </div>
  );
};

