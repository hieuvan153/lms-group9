import React from 'react';
import { useOutletContext, useParams } from 'react-router-dom';
import type { ClassDetail } from '../classes/api';
import { useClass } from '../classes/api';
import { useSession } from '../../shared/api/session';
import { useRoleView } from '../../app/role-view';
import { NotAllowedPage } from '../../app/NotAllowedPage';
import { ClassMaterialsPage } from './ClassMaterialsPage';
import { PublishMaterialPage } from './PublishMaterialPage';

/**
 * ClassMaterialsTab (/classes/:classId/materials)
 * - Student view (UI 3): ClassMaterialsPage
 * - Lecturer view (UI 5): PublishMaterialPage
 * - Admin view (BR12): NotAllowedPage
 */
export const ClassMaterialsTab: React.FC = () => {
  const { classId = '' } = useParams<{ classId: string }>();
  const outletClass = useOutletContext<ClassDetail | undefined>();
  const { data: fetchedClass, isLoading } = useClass(outletClass ? undefined : classId);
  const classDetail = outletClass ?? fetchedClass;

  const { data: user } = useSession();
  const [roleView] = useRoleView(user?.roles ?? []);

  if (roleView === 'ADMIN') {
    return <NotAllowedPage />;
  }

  if (isLoading || !classDetail) {
    return <div className="p-8 text-center text-xs text-gray-500">Loading class...</div>;
  }

  const isStudent = roleView === 'STUDENT' || classDetail.myRole === 'student';

  if (isStudent) {
    return <ClassMaterialsPage classId={classDetail.id} />;
  }

  if (classDetail.myRole === 'responsible' || classDetail.myRole === 'supporting') {
    return <PublishMaterialPage classDetail={classDetail} />;
  }

  return <NotAllowedPage />;
};
