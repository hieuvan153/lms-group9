import React from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppLayout } from './AppLayout';
import { NavigationBridge } from './NavigationBridge';
import { RequireAuth } from './RequireAuth';
import { RequireRole } from './RequireRole';
import { MyClassesPage } from '../features/classes/MyClassesPage';
import { ClassLayout } from '../features/classes/ClassLayout';
import { ClassIndexRedirect } from '../features/classes/ClassIndexRedirect';
import { classRoutes as classRoutesClasses } from '../features/classes/routes';
import { classRoutes as classRoutesMaterials } from '../features/materials/routes';
import { SignInPage } from '../features/auth/SignInPage';
import { ChangePasswordPage } from '../features/auth/ChangePasswordPage';
import { AccountsPage } from '../features/admin/AccountsPage';

const classRoutes = [...classRoutesClasses, ...classRoutesMaterials];

export const router = createBrowserRouter([
  {
    element: <NavigationBridge />,
    children: [
      {
        path: '/sign-in',
        element: <SignInPage />,
      },
      {
        element: <RequireAuth />,
        children: [
          {
            path: '/change-password',
            element: <ChangePasswordPage />,
          },
          {
            path: '/',
            element: <AppLayout />,
            children: [
              {
                index: true,
                element: <Navigate to="/classes" replace />,
              },
              {
                path: 'classes',
                element: <MyClassesPage />,
              },
              {
                path: 'classes/:classId',
                element: <ClassLayout tabs={classRoutes} />,
                children: [
                  {
                    index: true,
                    element: <ClassIndexRedirect />,
                  },
                  ...classRoutes.map((r) => ({
                    path: r.path,
                    element: r.element,
                  })),
                ],
              },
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
              {
                path: '*',
                element: <Navigate to="/classes" replace />,
              },
            ],
          },
        ],
      },
    ],
  },
]);
