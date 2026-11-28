import React from 'react';
import { RouteObject } from 'react-router-dom';
import { RequireRole } from '../../app/RequireRole';
import { MyQuestionBanksPage } from './MyQuestionBanksPage';
import { QuestionBanksAdminPage } from './QuestionBanksAdminPage';

/**
 * Routes of the module assessments, added by hand to `app/router.tsx` (plan 005 D7). Feature 006
 * adds its own entries here. The API checks the role and the bank permission of every request.
 */
export const routes: RouteObject[] = [
  {
    path: 'admin/question-banks',
    element: (
      <RequireRole role="ADMIN">
        <QuestionBanksAdminPage />
      </RequireRole>
    ),
  },
  {
    path: 'question-banks',
    element: (
      <RequireRole role="LECTURER">
        <MyQuestionBanksPage />
      </RequireRole>
    ),
  },
];
