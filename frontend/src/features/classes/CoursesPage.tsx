import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { Course, useCourses } from './api';
import { CourseAction, CourseActionDialog, CourseDialog } from './CourseDialog';
import { useSession } from '../../shared/api/session';
import { ApiError } from '../../shared/api/http';
import { useRoleView } from '../../app/role-view';
import { NotAllowedPage } from '../../app/NotAllowedPage';
import { ErrorBanner } from '../../shared/ui/FormField';
import { getErrorMessage } from '../../shared/ui/format';

const PAGE_LIMIT = 100;

const ROW_BUTTON =
  'px-2.5 py-1 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer';
const ROW_BUTTON_DANGER =
  'px-2.5 py-1 text-xs font-semibold text-[#BA5974] bg-white border border-[#F4D9DF] rounded-lg hover:bg-[#FFDCE4]/50 transition-colors cursor-pointer';

type EditTarget = Course | 'new' | null;

interface PendingAction {
  action: CourseAction;
  course: Course;
}

/**
 * Courses (/admin/courses), US-1.1 / UC-17: list, search, create, edit, archive and delete
 * courses. Each row links to the syllabus page of feature 004.
 */
export const CoursesPage: React.FC = () => {
  const { data: user } = useSession();
  const [roleView] = useRoleView(user?.roles ?? []);

  const [search, setSearch] = useState('');
  const [editTarget, setEditTarget] = useState<EditTarget>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  const {
    data,
    isLoading,
    error: listError,
  } = useCourses({ search: search.trim() || undefined, limit: PAGE_LIMIT });
  const courses = data?.items ?? [];
  const total = data?.meta?.total ?? courses.length;

  if (roleView && roleView !== 'ADMIN') {
    return <NotAllowedPage />;
  }
  if (listError instanceof ApiError && listError.status === 403) {
    return <NotAllowedPage />;
  }

  const listErrorMessage = listError ? getErrorMessage(listError, 'Could not load courses.') : null;

  return (
    <div data-testid="courses-page" className="w-full">
      <ErrorBanner message={listErrorMessage} />

      {successBanner && (
        <div
          role="status"
          className="mb-4 px-4 py-3 rounded-xl bg-[#DBF5E7] border border-[#009D57]/25 text-[#009D57] text-xs font-semibold flex items-center justify-between"
        >
          <span>● {successBanner}</span>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => setSuccessBanner(null)}
            className="text-[#009D57] hover:opacity-75 font-bold cursor-pointer"
          >
            ×
          </button>
        </div>
      )}

      <div className="bg-[#FAEDEF] border border-[#F4D9DF] rounded-2xl p-6 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div className="max-w-xl">
          <div className="text-xs font-semibold text-[#79152E] mb-1">
            Administration · Classes and enrollment
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight mb-2">
            Courses
          </h1>
          <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
            Keep the course catalog. An archived course keeps its classes but is not offered for new
            classes.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditTarget('new')}
          className="inline-flex items-center gap-2 bg-[#79152E] hover:bg-[#621024] text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>New course</span>
        </button>
      </div>

      <div className="relative max-w-xs mb-4">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
          <Search className="w-4 h-4" />
        </div>
        <input
          type="search"
          aria-label="Search courses"
          placeholder="Search code or title"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-gray-200 rounded-xl focus:border-[#79152E] shadow-xs"
        />
      </div>

      <div className="bg-white rounded-2xl border border-[#EBE8E3] shadow-xs overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-xs text-gray-500">Loading courses...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#F1ECEE] text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                  <th className="py-3 px-4 font-semibold">Code</th>
                  <th className="py-3 px-3 font-semibold">Title</th>
                  <th className="py-3 px-3 font-semibold">Credits</th>
                  <th className="py-3 px-3 font-semibold">Department</th>
                  <th className="py-3 px-4 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F6F4F0] text-xs">
                {courses.map((c) => (
                  <tr key={c.id} className="hover:bg-[#FCFBF9] transition-colors">
                    <td className="py-3 px-4 font-mono font-semibold text-gray-900 whitespace-nowrap">
                      {c.code}
                    </td>
                    <td className="py-3 px-3 text-gray-800">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span>{c.title}</span>
                        {c.archivedAt && <span className="badge badge-closed">Archived</span>}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-gray-700">{c.credits}</td>
                    <td className="py-3 px-3 text-gray-700">{c.department.name}</td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5 justify-end">
                        <Link
                          to={`/admin/courses/${c.id}/syllabus`}
                          className="px-2 py-1 text-xs font-semibold text-[#79152E] hover:underline"
                        >
                          Syllabus
                        </Link>
                        <button
                          type="button"
                          onClick={() => setEditTarget(c)}
                          className={ROW_BUTTON}
                        >
                          Edit
                        </button>
                        {!c.archivedAt && (
                          <button
                            type="button"
                            onClick={() => setPendingAction({ action: 'archive', course: c })}
                            className={ROW_BUTTON}
                          >
                            Archive
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setPendingAction({ action: 'delete', course: c })}
                          className={ROW_BUTTON_DANGER}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                {courses.length === 0 && !listError && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-gray-400 text-xs">
                      {search.trim() ? 'No course matches the search.' : 'No courses yet.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        <div className="px-5 py-3 border-t border-[#F1ECEE] text-[11px] text-gray-400 font-medium">
          Showing {courses.length} of {total} courses
        </div>
      </div>

      {editTarget && (
        <CourseDialog
          key={editTarget === 'new' ? 'new' : editTarget.id}
          course={editTarget === 'new' ? null : editTarget}
          onClose={() => setEditTarget(null)}
          onSaved={setSuccessBanner}
        />
      )}

      {pendingAction && (
        <CourseActionDialog
          key={`${pendingAction.action}-${pendingAction.course.id}`}
          action={pendingAction.action}
          course={pendingAction.course}
          onClose={() => setPendingAction(null)}
          onDone={setSuccessBanner}
        />
      )}
    </div>
  );
};
