/**
 * How class page tabs (`classRoutes`) work for feature authors (004 Materials and later):
 *
 * Each feature folder (`src/features/<module>/routes.tsx`) may export a `classRoutes` array of
 * `ClassTabRoute` objects:
 *   {
 *     path: string;               // child path under /classes/:classId/<path>
 *     label: string;              // tab label shown in ClassLayout
 *     element: React.ReactNode;   // page rendered inside the class frame
 *     visible?: (classDetail, user) => boolean; // optional visibility predicate
 *   }
 *
 * `router.tsx` collects `classRoutes` from all feature modules and mounts them as child routes of
 * `/classes/:classId` (`ClassLayout`), so features add class tabs without modifying `features/classes`.
 */
import React from 'react';
import { createBrowserRouter } from 'react-router-dom';
import { RequireAuth } from './RequireAuth';
import { AppLayout } from './AppLayout';
import { HomePage } from './HomePage';
import { SignInPage } from '../features/auth/SignInPage';
import { ChangePasswordPage } from '../features/auth/ChangePasswordPage';
import { ClassLayout } from '../features/classes/ClassLayout';
import { ClassTabRoute } from '../features/classes/api';

import * as authFeature from '../features/auth/routes';
import * as adminFeature from '../features/admin/routes';
import * as classesFeature from '../features/classes/routes';
import * as materialsFeature from '../features/materials/routes';
import * as assessmentsFeature from '../features/assessments/routes';
import * as attemptsFeature from '../features/attempts/routes';
import * as resultsFeature from '../features/results/routes';
import * as notificationsFeature from '../features/notifications/routes';

const allClassRoutes: ClassTabRoute[] = [
  ...materialsFeature.classRoutes,
  ...classesFeature.classRoutes,
  ...assessmentsFeature.classRoutes,
  ...attemptsFeature.classRoutes,
  ...resultsFeature.classRoutes,
  ...notificationsFeature.classRoutes,
];

const allFeatureRoutes = [
  ...authFeature.routes,
  ...adminFeature.routes,
  ...classesFeature.routes,
  ...materialsFeature.routes,
  ...assessmentsFeature.routes,
  ...attemptsFeature.routes,
  ...resultsFeature.routes,
  ...notificationsFeature.routes,
];

export const router = createBrowserRouter([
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
            element: <HomePage />,
          },
          ...allFeatureRoutes,
          {
            path: 'classes/:classId',
            element: <ClassLayout tabs={allClassRoutes} />,
            children: allClassRoutes.map((tab) => ({
              path: tab.path,
              element: tab.element,
            })),
          },
          {
            path: '*',
            element: (
              <div>
                <h1>Not found</h1>
                <p>The requested page does not exist.</p>
              </div>
            ),
          },
        ],
      },
    ],
  },
]);

