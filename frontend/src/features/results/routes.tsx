import React from 'react';
import type { RouteObject } from 'react-router-dom';
import { RequireRole } from '../../app/RequireRole';
import type { ClassTabRoute } from '../classes/api';
import { AttemptResultPage } from './AttemptResultPage';
import { ClassResultsPage } from './ClassResultsPage';
import { ClassResultsTab } from './ClassResultsTab';
import { MyResultPage } from './MyResultPage';
import { MyResultsPage } from './MyResultsPage';
import { RegradePage } from './RegradePage';
import { ReviewRequestsTab } from './ReviewRequestsTab';

/**
 * The tabs "Results" and "Review requests" of the class page and three pages inside it that
 * are not tabs (`visible: () => false`, like `materials/:publicationId` of feature 004), plan 009
 * D9 and 010 D9.
 * The API refuses everyone who is not a lecturer of the class.
 */
export const classRoutes: ClassTabRoute[] = [
  {
    path: 'results',
    label: 'Results',
    element: <ClassResultsTab />,
    visible: (classDetail) =>
      classDetail.myRole === 'responsible' || classDetail.myRole === 'supporting',
  },
  {
    path: 'review-requests',
    label: 'Review requests',
    element: <ReviewRequestsTab />,
    visible: (classDetail) =>
      classDetail.myRole === 'responsible' || classDetail.myRole === 'supporting',
  },
  {
    path: 'results/:assessmentId',
    label: 'Results of an assessment',
    element: <ClassResultsPage />,
    visible: () => false,
  },
  {
    path: 'results/:assessmentId/regrade',
    label: 'Regrade a question',
    element: <RegradePage />,
    visible: () => false,
  },
  {
    path: 'attempts/:attemptId/result',
    label: 'Result of an attempt',
    element: <AttemptResultPage />,
    visible: () => false,
  },
];

/** The two pages of the student, inside `AppLayout` beside `attemptAppLayoutRoutes`. */
export const resultRoutes: RouteObject[] = [
  {
    path: 'my-results',
    element: (
      <RequireRole role="STUDENT">
        <MyResultsPage />
      </RequireRole>
    ),
  },
  {
    path: 'my-results/:attemptId',
    element: (
      <RequireRole role="STUDENT">
        <MyResultPage />
      </RequireRole>
    ),
  },
];
