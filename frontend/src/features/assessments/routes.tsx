import React from 'react';
import { RouteObject } from 'react-router-dom';
import { RequireRole } from '../../app/RequireRole';
import { MyQuestionBanksPage } from './MyQuestionBanksPage';
import { QuestionBankPage } from './QuestionBankPage';
import { QuestionBanksAdminPage } from './QuestionBanksAdminPage';
import { QuestionEditorPage } from './QuestionEditorPage';
import { QuestionPage } from './QuestionPage';

/** The lecturer pages; an Admin without the Lecturer role never reads questions (BR12). */
const lecturerPages: Array<{ path: string; element: React.ReactNode }> = [
  { path: 'question-banks', element: <MyQuestionBanksPage /> },
  { path: 'question-banks/:bankId', element: <QuestionBankPage /> },
  { path: 'question-banks/:bankId/questions/new', element: <QuestionEditorPage /> },
  { path: 'questions/:questionId', element: <QuestionPage /> },
  { path: 'questions/:questionId/edit', element: <QuestionEditorPage /> },
];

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
  ...lecturerPages.map(({ path, element }) => ({
    path,
    element: <RequireRole role="LECTURER">{element}</RequireRole>,
  })),
];
