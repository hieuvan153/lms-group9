import React from 'react';
import type { RouteObject } from 'react-router-dom';
import { RequireRole } from '../../app/RequireRole';
import type { ClassTabRoute } from '../classes/api';
import { AttemptPage } from './AttemptPage';
import { ExceptionsPage } from './ExceptionsPage';
import { MyAssessmentsPage } from './MyAssessmentsPage';

/**
 * Student routes mounted inside `AppLayout` (with global sidebar and header).
 */
export const attemptAppLayoutRoutes: RouteObject[] = [
  {
    path: 'my-assessments',
    element: (
      <RequireRole role="STUDENT">
        <MyAssessmentsPage />
      </RequireRole>
    ),
  },
];

/**
 * Standalone exam routes mounted outside `AppLayout` so the global sidebar is absent
 * while an attempt is active (plan D9, DESIGN.md).
 */
export const attemptStandaloneRoutes: RouteObject[] = [
  {
    path: '/attempts/:attemptId',
    element: (
      <RequireRole role="STUDENT">
        <AttemptPage />
      </RequireRole>
    ),
  },
];

/**
 * The page "Exceptions" of an assessment, inside the class page and not a tab (`visible: () =>
 * false`, like the lecturer pages of feature 009), plan 010 D9. The API refuses everyone who is
 * not a lecturer of the class.
 */
export const classRoutes: ClassTabRoute[] = [
  {
    path: 'assessments/:assessmentId/exceptions',
    label: 'Exceptions',
    element: <ExceptionsPage />,
    visible: () => false,
  },
];
