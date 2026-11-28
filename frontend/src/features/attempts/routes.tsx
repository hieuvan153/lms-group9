import React from 'react';
import type { RouteObject } from 'react-router-dom';
import { RequireRole } from '../../app/RequireRole';
import { AttemptPage } from './AttemptPage';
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
