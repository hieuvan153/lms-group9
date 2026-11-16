import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useSession } from '../shared/api/session';

export const RequireAuth: React.FC = () => {
  const { data: user, isLoading } = useSession();
  const location = useLocation();

  if (isLoading) {
    return <div style={{ padding: '24px' }}>Loading...</div>;
  }

  if (!user) {
    return <Navigate to="/sign-in" state={{ from: location }} replace />;
  }

  if (user.mustChangePassword && location.pathname !== '/change-password') {
    return <Navigate to="/change-password" replace />;
  }

  return <Outlet />;
};

