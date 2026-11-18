import React, { useEffect } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { registerNavigator } from '../shared/api/navigation';

/**
 * Pathless layout route that registers the router's `navigate` with the shared
 * navigation bridge, so non-React modules (`shared/api/http.ts`) can redirect
 * (e.g. on 401/403) without a full page reload.
 */
export const NavigationBridge: React.FC = () => {
  const navigate = useNavigate();

  useEffect(() => {
    registerNavigator((to, options) => navigate(to, { replace: options?.replace }));
  }, [navigate]);

  return <Outlet />;
};
