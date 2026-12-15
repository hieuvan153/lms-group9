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
import { AuditLogPage } from '../features/admin/AuditLogPage';
import { BackupPage } from '../features/admin/BackupPage';
import { ClassesAdminPage } from '../features/classes/ClassesAdminPage';
import { CoursesPage } from '../features/classes/CoursesPage';
import { TeachingAssignmentsPage } from '../features/classes/TeachingAssignmentsPage';
import { TermsPage } from '../features/classes/TermsPage';
import { SyllabusPage } from '../features/materials/SyllabusPage';
import {
  classRoutes as classRoutesAssessments,
  routes as assessmentRoutes,
} from '../features/assessments/routes';
import {
  attemptAppLayoutRoutes,
  attemptStandaloneRoutes,
  classRoutes as classRoutesAttempts,
} from '../features/attempts/routes';
import {
  classRoutes as classRoutesNotifications,
  notificationRoutes,
} from '../features/notifications/routes';
import { classRoutes as classRoutesResults, resultRoutes } from '../features/results/routes';

const classRoutes = [
  ...classRoutesClasses,
  ...classRoutesMaterials,
  ...classRoutesAssessments,
  ...classRoutesNotifications,
  ...classRoutesResults,
  ...classRoutesAttempts,
];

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
          ...attemptStandaloneRoutes,
          {
            path: '/',
            element: <AppLayout />,
            children: [
              {
                index: true,
                element: <Navigate to="/classes" replace />,
              },
              ...attemptAppLayoutRoutes,
              ...resultRoutes,
              ...notificationRoutes,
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
              // Administration of feature 003 (T013, T014, T027, T039) and the syllabus of
              // feature 004 (T024); the API refuses every other role as well.
              ...[
                { path: 'admin/courses', element: <CoursesPage /> },
                { path: 'admin/courses/:courseId/syllabus', element: <SyllabusPage /> },
                { path: 'admin/terms', element: <TermsPage /> },
                { path: 'admin/classes', element: <ClassesAdminPage /> },
                { path: 'admin/classes/:classId/lecturers', element: <TeachingAssignmentsPage /> },
                { path: 'admin/audit-log', element: <AuditLogPage /> },
                { path: 'admin/backups', element: <BackupPage /> },
              ].map(({ path, element }) => ({
                path,
                element: <RequireRole role="ADMIN">{element}</RequireRole>,
              })),
              {
                path: 'admin/users',
                element: (
                  <RequireRole role="ADMIN">
                    <AccountsPage />
                  </RequireRole>
                ),
              },
              // Question banks of feature 005 (T018, T020, T031, T033, T034) and the assessment
              // pages of feature 006 (T025, T040, T041, T045).
              ...assessmentRoutes,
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
