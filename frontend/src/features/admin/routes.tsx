import React from 'react';
import { RouteObject } from 'react-router-dom';
import { RequireRole } from '../../app/RequireRole';
import { ClassTabRoute } from '../classes/api';
import { AccountsPage } from './AccountsPage';

export const routes: RouteObject[] = [
  {
    path: 'accounts',
    element: (
      <RequireRole role="ADMIN">
        <AccountsPage />
      </RequireRole>
    ),
  },
  {
    path: 'admin/users',
    element: (
      <RequireRole role="ADMIN">
        <AccountsPage />
      </RequireRole>
    ),
  },
];

export const classRoutes: ClassTabRoute[] = [];
