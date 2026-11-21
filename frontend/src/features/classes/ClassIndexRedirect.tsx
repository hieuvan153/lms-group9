import React from 'react';
import { Navigate, useOutletContext } from 'react-router-dom';
import type { ClassDetail } from './api';
import { useSession } from '../../shared/api/session';
import { useRoleView } from '../../app/role-view';

/**
 * Index route for /classes/:classId.
 * Sends the user to the first tab they are allowed to open: Roster for Admins
 * and lecturers with roster delegation, Materials for everyone else (students
 * and lecturers without delegation) so they are never dropped on a tab that
 * answers "Not allowed".
 */
export const ClassIndexRedirect: React.FC = () => {
  const classDetail = useOutletContext<ClassDetail | undefined>();
  const { data: user } = useSession();
  const [roleView] = useRoleView(user?.roles ?? []);

  // Wait for both the class detail (from the layout) and the resolved role view
  // before choosing, otherwise an unresolved role would wrongly pick Materials.
  if (!classDetail || !roleView) {
    return null;
  }

  const isAdmin = roleView === 'ADMIN';
  const isLecturer = roleView === 'LECTURER';
  const canViewRoster = isAdmin || (isLecturer && Boolean(classDetail.canManageRoster));
  const target = canViewRoster ? 'roster' : 'materials';

  return <Navigate to={`/classes/${classDetail.id}/${target}`} replace />;
};
