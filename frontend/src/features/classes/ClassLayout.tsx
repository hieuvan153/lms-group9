import React from 'react';
import { Link, NavLink, Outlet, useParams } from 'react-router-dom';
import { ClassDetail, ClassTabRoute, useClass } from './api';
import { ApiError } from '../../shared/api/http';
import { useSession } from '../../shared/api/session';
import { useRoleView } from '../../app/role-view';
import { NotAllowedPage } from '../../app/NotAllowedPage';
import { StatusBadge } from '../../shared/ui/StatusBadge';

interface ClassLayoutProps {
  tabs: ClassTabRoute[];
}

export const ClassLayout: React.FC<ClassLayoutProps> = ({ tabs }) => {
  const { classId } = useParams<{ classId: string }>();
  const { data: user } = useSession();
  const [roleView] = useRoleView(user?.roles ?? []);
  const { data: classDetail, isLoading, error } = useClass(classId);

  const isAdmin = roleView === 'ADMIN';
  const isLecturer = roleView === 'LECTURER';

  // Roster is strictly hidden from Student. Visible to Admin and Lecturer with delegation (only when roleView is resolved).
  const canViewRoster = roleView !== null && (isAdmin || (isLecturer && Boolean(classDetail?.canManageRoster)));
  // Materials are visible to Lecturer and Student, not Admin (BR12)
  const canViewMaterials = roleView !== null && !isAdmin;

  if (isLoading) {
    return <div className="p-8 text-center text-xs text-gray-500">Loading class...</div>;
  }

  if (error || !classDetail) {
    const status = error instanceof ApiError ? error.status : undefined;
    if (status === 404 && user?.roles.includes('ADMIN')) {
      return (
        <div className="bg-white rounded-2xl p-8 border border-[#EBE8E3] shadow-xs">
          <h1 className="text-xl font-bold text-gray-900 mb-2">Class Not Found</h1>
          <p className="text-xs text-gray-500">The requested class could not be found.</p>
        </div>
      );
    }
    return <NotAllowedPage />;
  }

  const visibleTabs = tabs.filter((t) =>
    t.visible ? t.visible(classDetail, user ?? null) : true,
  );

  return (
    <div className="w-full">
      {/* Hero Banner Card for UI 4 */}
      <div className="bg-[#FAEDEF] border border-[#F4D9DF] rounded-2xl p-6 sm:p-7 relative overflow-hidden mb-6 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-xs">
        <div className="max-w-xl z-10">
          {/* Breadcrumb back to the list the class is reached from (Admin: Administration / Classes) */}
          <nav aria-label="Class breadcrumb" className="text-xs font-semibold text-[#79152E] mb-1">
            <Link
              to={isAdmin ? '/admin/classes' : '/classes'}
              className="hover:underline"
            >
              {isAdmin ? 'Classes' : 'My classes'}
            </Link>
            <span className="text-gray-400"> / </span>
            <span aria-current="page">{classDetail.classCode}</span>
          </nav>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight leading-tight">
            {classDetail.course.code} {classDetail.course.title}
          </h1>

          <div className="my-2.5">
            <StatusBadge status={classDetail.status} />
          </div>

          <div className="text-xs text-gray-600 font-medium">
            Class {classDetail.classCode} · Term {classDetail.term.code}
            {classDetail.responsibleLecturer
              ? ` · Responsible lecturer: ${classDetail.responsibleLecturer.fullName}`
              : ' · No responsible lecturer'}
          </div>
        </div>

        {/* Floating Card with Student Avatars Illustration (Screenshot exact) */}
        <div className="flex-shrink-0 flex items-center justify-end">
          <div className="bg-white/85 backdrop-blur-xs border border-white/70 rounded-2xl p-4 shadow-sm min-w-[210px]">
            {/* Top row of floating card: Class Code, code icon, plus icon */}
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-gray-100">
              <div>
                <div className="text-xs font-bold text-gray-900">{classDetail.classCode}</div>
                <div className="w-12 h-1.5 bg-[#FAEDEF] rounded-full mt-1"></div>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-600 text-[11px] font-mono font-bold">
                  &lt;/&gt;
                </div>
                <div className="w-5 h-5 rounded-md bg-[#FAEDEF] text-[#79152E] flex items-center justify-center font-bold text-xs">
                  +
                </div>
              </div>
            </div>

            {/* Bottom row: Cute student avatar bubbles */}
            <div className="flex items-center gap-2 pt-3 justify-center">
              <div className="w-8 h-8 rounded-full bg-[#FFDCE4] border-2 border-white flex items-center justify-center text-xs shadow-xs" title="Student 1">
                👩🏻
              </div>
              <div className="w-8 h-8 rounded-full bg-[#DBEAFE] border-2 border-white flex items-center justify-center text-xs shadow-xs" title="Student 2">
                👦🏽
              </div>
              <div className="w-8 h-8 rounded-full bg-[#DBF5E7] border-2 border-white flex items-center justify-center text-xs shadow-xs" title="Student 3">
                👧🏼
              </div>
              <div className="w-8 h-8 rounded-full bg-[#FEF3E2] border-2 border-white flex items-center justify-center text-xs shadow-xs" title="Student 4">
                👩🏾
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Closed / Read-only notice */}
      {classDetail.readOnly && (
        <div className="bg-[#FEF3E2] border border-[#F6D9A8] text-[#B45309] text-xs font-semibold px-4 py-3 rounded-xl mb-6 flex items-center gap-2 shadow-xs">
          <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <span>This class is closed (read-only). You can still open and download published materials; nothing new will be published.</span>
        </div>
      )}

      {/* Navigation Tabs - Dynamically built from feature routes */}
      <div className="flex items-center gap-6 border-b border-[#EBE8E3] mb-6 overflow-x-auto">
        {visibleTabs.map((tab) => {
          const isRoster = tab.path === 'roster';
          const isMaterials = tab.path === 'materials';
          if (isRoster && !canViewRoster) return null;
          if (isMaterials && !canViewMaterials) return null;
          return (
            <NavLink
              key={tab.path}
              to={`/classes/${classDetail.id}/${tab.path}`}
              className={({ isActive }) =>
                `pb-2.5 text-xs font-bold border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'border-[#79152E] text-[#79152E]'
                    : 'border-transparent text-gray-500 hover:text-gray-800'
                }`
              }
            >
              {tab.label}
            </NavLink>
          );
        })}
      </div>

      <Outlet context={classDetail satisfies ClassDetail} />
    </div>
  );
};
