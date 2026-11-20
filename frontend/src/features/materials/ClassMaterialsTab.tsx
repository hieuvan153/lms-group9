import React from 'react';
import { useOutletContext, useParams } from 'react-router-dom';
import type { ClassDetail } from '../classes/api';
import { useClass } from '../classes/api';
import { ApiError } from '../../shared/api/http';
import { useSession } from '../../shared/api/session';
import { getErrorMessage } from '../../shared/ui/format';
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
  const { data: fetchedClass, isLoading, error } = useClass(outletClass ? undefined : classId);
  const classDetail = outletClass ?? fetchedClass;

  const { data: user } = useSession();
  const [roleView] = useRoleView(user?.roles ?? []);

  if (roleView === 'ADMIN') {
    return <NotAllowedPage />;
  }

  if (!classDetail && error) {
    if (error instanceof ApiError && error.status === 403) {
      return <NotAllowedPage />;
    }
    return (
      <div role="alert" className="p-8 text-center text-xs text-[#BA5974]">
        {getErrorMessage(error, 'Could not load the class.')}
      </div>
    );
  }

  if (isLoading || !classDetail) {
    return <div className="p-8 text-center text-xs text-gray-500">Loading class...</div>;
  }

  // The role in this class decides the page, because it decides what the server answers on
  // GET /classes/:id/publications: ReleasedMaterial[] to a student, Publication[] to a lecturer.
  if (classDetail.myRole === 'student') {
    return <ClassMaterialsPage classId={classDetail.id} />;
  }

  if (classDetail.myRole === 'responsible' || classDetail.myRole === 'supporting') {
    return <PublishMaterialPage classDetail={classDetail} />;
  }

  return <NotAllowedPage />;
};
