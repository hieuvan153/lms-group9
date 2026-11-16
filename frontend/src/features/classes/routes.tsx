import React from 'react';
import { RouteObject } from 'react-router-dom';
import { RequireRole } from '../../app/RequireRole';
import { ClassTabRoute } from './api';
import { CoursesPage } from './CoursesPage';
import { TermsPage } from './TermsPage';
import { ClassesAdminPage } from './ClassesAdminPage';
import { TeachingAssignmentsPage } from './TeachingAssignmentsPage';
import { MyClassesPage } from './MyClassesPage';
import { RosterPage } from './RosterPage';

export const routes: RouteObject[] = [
  {
    path: 'classes',
    element: <MyClassesPage />,
  },
  {
    path: 'admin/courses',
    element: (
      <RequireRole role="ADMIN">
        <CoursesPage />
      </RequireRole>
    ),
  },
  {
    path: 'admin/terms',
    element: (
      <RequireRole role="ADMIN">
        <TermsPage />
      </RequireRole>
    ),
  },
  {
    path: 'admin/classes',
    element: (
      <RequireRole role="ADMIN">
        <ClassesAdminPage />
      </RequireRole>
    ),
  },
  {
    path: 'admin/classes/:classId/lecturers',
    element: (
      <RequireRole role="ADMIN">
        <TeachingAssignmentsPage />
      </RequireRole>
    ),
  },
];

export const classRoutes: ClassTabRoute[] = [
  {
    path: 'roster',
    label: 'Roster',
    element: <RosterPage />,
    visible: (classDetail) => classDetail.canManageRoster,
  },
];

