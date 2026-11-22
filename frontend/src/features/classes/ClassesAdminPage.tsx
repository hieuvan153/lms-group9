import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { AdminClassSummary, useActivateClass, useClasses, useCloseClass, useTerms } from './api';
import { ApiError } from '../../shared/api/http';
import { useSession } from '../../shared/api/session';
import { useRoleView } from '../../app/role-view';
import { NotAllowedPage } from '../../app/NotAllowedPage';
import { StatusBadge } from '../../shared/ui/StatusBadge';
import { ErrorBanner } from '../../shared/ui/FormField';
import { getErrorMessage } from '../../shared/ui/format';
import { CreateClassDialog } from './CreateClassDialog';
import { ClassStatusDialog, ClassStatusTarget } from './ClassStatusDialog';

type ClassStatus = AdminClassSummary['status'];

const STATUS_OPTIONS: Array<{ value: ClassStatus; label: string }> = [
  { value: 'draft', label: 'Draft' },
  { value: 'active', label: 'Active' },
  { value: 'closed', label: 'Closed' },
];

const SELECT_CLASS =
  'appearance-none bg-white border border-gray-200 rounded-xl px-3 py-2 pr-8 text-xs font-medium text-gray-700 shadow-xs cursor-pointer focus:border-[#79152E]';
const OUTLINE_BUTTON =
  'px-2.5 py-1 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer';

/**
 * Admin class list (/admin/classes), spec 003 story 2 (T027): filter, create, activate and
 * close classes; links to the lecturers and the roster of each class.
 */
export function ClassesAdminPage() {
  const { data: user, isLoading: sessionLoading } = useSession();
  const [roleView] = useRoleView(user?.roles ?? []);

  if (roleView === 'ADMIN') {
    return <ClassesAdminContent />;
  }
  if (roleView === null && (sessionLoading || (user?.roles.length ?? 0) > 0)) {
    return <div className="p-8 text-center text-xs text-gray-500">Loading classes...</div>;
  }
  return <NotAllowedPage />;
}

function ClassesAdminContent() {
  const [termFilter, setTermFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | ClassStatus>('');
  const [search, setSearch] = useState('');
  const [pageError, setPageError] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [statusTarget, setStatusTarget] = useState<ClassStatusTarget | null>(null);

  const {
    data,
    isLoading,
    error: listError,
  } = useClasses({
    termId: termFilter || undefined,
    status: statusFilter || undefined,
    search: search.trim() || undefined,
    limit: 100,
  });
  const { data: termsData } = useTerms({ limit: 100 });
  const activateMutation = useActivateClass();
  const closeMutation = useCloseClass();

  if (listError instanceof ApiError && listError.status === 403) {
    return <NotAllowedPage />;
  }

  const classes = data?.items ?? [];
  const total = data?.meta?.total ?? classes.length;
  const terms = termsData?.items ?? [];
  const listErrorMessage = listError ? getErrorMessage(listError, 'Could not load classes.') : null;
  const statusPending = activateMutation.isPending || closeMutation.isPending;

  const handleStatusChange = async () => {
    if (!statusTarget) {
      return;
    }
    const { classSummary, action } = statusTarget;
    setPageError(null);
    setSuccessBanner(null);
    try {
      if (action === 'activate') {
        await activateMutation.mutateAsync(classSummary.id);
        setSuccessBanner(`Class ${classSummary.classCode} is active.`);
      } else {
        await closeMutation.mutateAsync(classSummary.id);
        setSuccessBanner(`Class ${classSummary.classCode} is closed.`);
      }
    } catch (err) {
      setPageError(
        getErrorMessage(
          err,
          action === 'activate' ? 'Could not activate the class.' : 'Could not close the class.',
        ),
      );
    } finally {
      setStatusTarget(null);
    }
  };

  return (
    <div data-testid="classes-admin-page" className="w-full">
      <ErrorBanner message={pageError ?? listErrorMessage} />

      {successBanner && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-[#DBF5E7] border border-[#009D57]/25 text-[#009D57] text-xs font-semibold flex items-center justify-between">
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

      <div className="bg-[#FAEDEF] border border-[#F4D9DF] rounded-2xl p-6 sm:p-7 mb-6 shadow-xs">
        <div className="text-xs font-semibold text-[#79152E] mb-1">
          Administration · Classes and enrollment
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight mb-2">
          Classes
        </h1>
        <p className="text-xs sm:text-sm text-gray-600 leading-relaxed max-w-xl">
          Create classes, activate them once they have a responsible lecturer, and close them at the
          end of the term.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3 flex-wrap flex-1">
          <div className="relative min-w-[250px] flex-1 sm:max-w-xs">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
              <Search className="w-4 h-4" />
            </div>
            <input
              type="search"
              aria-label="Search"
              placeholder="Search class or course code"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-gray-200 rounded-xl focus:border-[#79152E] shadow-xs"
            />
          </div>

          <FilterSelect label="Term" value={termFilter} onChange={setTermFilter}>
            <option value="">Term: All</option>
            {terms.map((t) => (
              <option key={t.id} value={t.id}>
                Term: {t.code}
              </option>
            ))}
          </FilterSelect>

          <FilterSelect
            label="Status"
            value={statusFilter}
            onChange={(value) => setStatusFilter(value as '' | ClassStatus)}
          >
            <option value="">Status: All</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s.value} value={s.value}>
                Status: {s.label}
              </option>
            ))}
          </FilterSelect>
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-1.5 bg-[#79152E] hover:bg-[#621024] text-white px-4 py-2 rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>New class</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-[#EBE8E3] shadow-xs overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-xs text-gray-500">Loading classes...</div>
        ) : (
          <ClassesTable
            classes={classes}
            onActivate={(c) => setStatusTarget({ classSummary: c, action: 'activate' })}
            onClose={(c) => setStatusTarget({ classSummary: c, action: 'close' })}
          />
        )}

        <div className="px-5 py-3 border-t border-[#F1ECEE] text-[11px] text-gray-400 font-medium">
          Showing {classes.length} of {total} classes
        </div>
      </div>

      <CreateClassDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(classCode) => {
          setPageError(null);
          setSuccessBanner(`Class ${classCode} created as a draft.`);
        }}
      />

      <ClassStatusDialog
        target={statusTarget}
        isPending={statusPending}
        onCancel={() => setStatusTarget(null)}
        onConfirm={() => void handleStatusChange()}
      />
    </div>
  );
}

interface FilterSelectProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: React.ReactNode;
}

function FilterSelect({ label, value, onChange, children }: FilterSelectProps) {
  return (
    <div className="relative">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={SELECT_CLASS}
      >
        {children}
      </select>
      <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-gray-500 text-xs">
        ▾
      </div>
    </div>
  );
}

interface ClassesTableProps {
  classes: AdminClassSummary[];
  onActivate: (classSummary: AdminClassSummary) => void;
  onClose: (classSummary: AdminClassSummary) => void;
}

function ClassesTable({ classes, onActivate, onClose }: ClassesTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-[#F1ECEE] text-[11px] font-bold text-gray-400 uppercase tracking-wider">
            <th className="py-3 px-4 font-semibold">Class code</th>
            <th className="py-3 px-3 font-semibold">Course</th>
            <th className="py-3 px-3 font-semibold">Term</th>
            <th className="py-3 px-3 font-semibold whitespace-nowrap">Status</th>
            <th className="py-3 px-3 font-semibold">Responsible lecturer</th>
            <th className="py-3 px-4 text-right font-semibold whitespace-nowrap">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#F6F4F0] text-xs">
          {classes.map((c) => (
            <tr key={c.id} className="hover:bg-[#FCFBF9] transition-colors">
              <td className="py-3 px-4 font-semibold text-gray-900 whitespace-nowrap">
                {c.classCode}
              </td>
              <td className="py-3 px-3 text-gray-800 font-medium">
                {c.course.code} {c.course.title}
              </td>
              <td className="py-3 px-3 text-gray-600 whitespace-nowrap">{c.term.code}</td>
              <td className="py-3 px-3 whitespace-nowrap">
                <StatusBadge status={c.status} />
              </td>
              <td className="py-3 px-3 text-gray-700 whitespace-nowrap">
                {c.responsibleLecturer?.fullName ?? '—'}
              </td>
              <td className="py-3 px-4 text-right whitespace-nowrap">
                <div className="inline-flex items-center gap-1.5 justify-end flex-nowrap">
                  {c.status === 'draft' && (
                    <button
                      type="button"
                      onClick={() => onActivate(c)}
                      className="px-2.5 py-1 text-xs font-semibold text-[#009D57] bg-white border border-[#009D57]/30 rounded-lg hover:bg-[#DBF5E7]/50 transition-colors cursor-pointer"
                    >
                      Activate
                    </button>
                  )}
                  {c.status === 'active' && (
                    <button
                      type="button"
                      onClick={() => onClose(c)}
                      className="px-2.5 py-1 text-xs font-semibold text-[#BA5974] bg-white border border-[#F4D9DF] rounded-lg hover:bg-[#FFDCE4]/50 transition-colors cursor-pointer"
                    >
                      Close
                    </button>
                  )}
                  <Link to={`/admin/classes/${c.id}/lecturers`} className={OUTLINE_BUTTON}>
                    Lecturers
                  </Link>
                  <Link to={`/classes/${c.id}/roster`} className={OUTLINE_BUTTON}>
                    Roster
                  </Link>
                </div>
              </td>
            </tr>
          ))}

          {classes.length === 0 && (
            <tr>
              <td colSpan={6} className="py-8 text-center text-gray-400 text-xs">
                No classes match the search and filters.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
