import React from 'react';
import { RouteObject } from 'react-router-dom';
import { RequireRole } from '../../app/RequireRole';
import type { ClassTabRoute } from '../classes/api';
import { AssessmentEditorPage } from './AssessmentEditorPage';
import { ClassAssessmentsPage } from './ClassAssessmentsPage';
import { ExamApprovalsPage } from './ExamApprovalsPage';
import { ExamReviewPage } from './ExamReviewPage';
import { ExamWindowsPage } from './ExamWindowsPage';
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
  // Feature 006 (plan D10): the editor is for the lecturers of the class; the API answers 403
  // to everyone else, shown as "Not allowed".
  { path: 'assessments/:assessmentId/edit', element: <AssessmentEditorPage /> },
  // Lead lecturers: the API lists the requests of the subject groups they lead (plan D10).
  { path: 'exam-approvals', element: <ExamApprovalsPage /> },
  { path: 'exam-approvals/:assessmentId', element: <ExamReviewPage /> },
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
  // The exam windows of feature 006 (T045): the Admin sees times and windows, never questions.
  {
    path: 'admin/exam-windows',
    element: (
      <RequireRole role="ADMIN">
        <ExamWindowsPage />
      </RequireRole>
    ),
  },
  ...lecturerPages.map(({ path, element }) => ({
    path,
    element: <RequireRole role="LECTURER">{element}</RequireRole>,
  })),
];

/** The class tab "Assessments" (plan 006 D10): for the lecturers of the class only. */
export const classRoutes: ClassTabRoute[] = [
  {
    path: 'assessments',
    label: 'Assessments',
    element: <ClassAssessmentsPage />,
    visible: (classDetail) =>
      classDetail.myRole === 'responsible' || classDetail.myRole === 'supporting',
  },
];
