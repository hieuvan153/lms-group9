import React from 'react';
import { RouteObject } from 'react-router-dom';
import { RequireRole } from '../../app/RequireRole';
import { ClassTabRoute } from '../classes/api';
import { AccountsPage } from './AccountsPage';
import { AuditLogPage } from './AuditLogPage';
import { BackupPage } from './BackupPage';

export const routes: RouteObject[] = [
  ...[
    { path: 'admin/audit-log', element: <AuditLogPage /> },
    { path: 'admin/backups', element: <BackupPage /> },
  ].map(({ path, element }) => ({
    path,
    element: <RequireRole role="ADMIN">{element}</RequireRole>,
  })),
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
