import React from 'react';
import { Link, NavLink, Outlet, useParams } from 'react-router-dom';
import { ClassDetail, ClassTabRoute, useClass } from './api';
import { useSession } from '../../shared/api/session';
import { NotAllowedPage } from '../../app/NotAllowedPage';
import { StatusBadge } from '../../shared/ui/StatusBadge';
import { PageHeader } from '../../shared/ui/PageHeader';

interface ClassLayoutProps {
  tabs: ClassTabRoute[];
}

export const ClassLayout: React.FC<ClassLayoutProps> = ({ tabs }) => {
  const { classId } = useParams<{ classId: string }>();
  const { data: user } = useSession();
  const { data: classDetail, isLoading, error } = useClass(classId);

  if (isLoading) {
    return <div>Loading class...</div>;
  }

  if (error || !classDetail) {
    const status = (error as any)?.status;
    if (status === 404 && user?.roles.includes('ADMIN')) {
      return (
        <div>
          <h1>Not found</h1>
          <p>Class not found.</p>
        </div>
      );
    }
    return <NotAllowedPage />;
  }

  const visibleTabs = user
    ? tabs.filter((tab) => (tab.visible ? tab.visible(classDetail, user) : true))
    : [];

  return (
    <div>
      <PageHeader
        breadcrumb={
          <>
            <Link to="/classes">My classes</Link> / {classDetail.classCode}
          </>
        }
        title={`${classDetail.course.code} ${classDetail.course.title}`}
        badge={<StatusBadge status={classDetail.status} />}
      />

      <div style={{ fontSize: '13px', color: 'var(--muted)', margin: '-12px 0 18px' }}>
        Class {classDetail.classCode} · Term {classDetail.term.code}
        {classDetail.responsibleLecturer
          ? ` · Lecturer: ${classDetail.responsibleLecturer.fullName}`
          : ''}
      </div>

      {classDetail.readOnly && (
        <div className="readonly-banner" role="status">
          This class is closed. It is read-only.
        </div>
      )}

      <div role="tablist" className="tabs">
        {visibleTabs.map((tab) => (
          <NavLink
            key={tab.path}
            to={`/classes/${classDetail.id}/${tab.path}`}
            role="tab"
            className={({ isActive }) => `tab${isActive ? ' active' : ''}`}
          >
            {tab.label}
          </NavLink>
        ))}
      </div>

      <Outlet context={classDetail satisfies ClassDetail} />
    </div>
  );
};
