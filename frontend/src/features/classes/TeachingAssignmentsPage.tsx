import React, { useId, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Plus, Repeat } from 'lucide-react';
import { TeachingAssignment, useClass, useTeachingAssignments } from './api';
import { ApiError } from '../../shared/api/http';
import { useSession } from '../../shared/api/session';
import { useRoleView } from '../../app/role-view';
import { NotAllowedPage } from '../../app/NotAllowedPage';
import { StatusBadge } from '../../shared/ui/StatusBadge';
import { ErrorBanner } from '../../shared/ui/FormField';
import { CLASS_ROLE_LABELS, formatDate, getErrorMessage } from '../../shared/ui/format';
import { AssignLecturerDialog } from './AssignLecturerDialog';
import { ReplaceResponsibleDialog } from './ReplaceResponsibleDialog';
import { EndAssignmentDialog } from './EndAssignmentDialog';

const TH = 'py-3 px-3 font-semibold';
const TD = 'py-3 px-3 text-gray-700 whitespace-nowrap';

/**
 * Teaching assignments of one class (/admin/classes/:classId/lecturers), spec 003 story 3 (T039):
 * current and past assignments, assign a lecturer, replace the responsible lecturer, end one.
 */
export function TeachingAssignmentsPage() {
  const { classId = '' } = useParams<{ classId: string }>();
  const { data: user, isLoading: sessionLoading } = useSession();
  const [roleView] = useRoleView(user?.roles ?? []);

  if (roleView === 'ADMIN') {
    return <TeachingAssignmentsContent classId={classId} />;
  }
  if (roleView === null && (sessionLoading || (user?.roles.length ?? 0) > 0)) {
    return <div className="p-8 text-center text-xs text-gray-500">Loading lecturers...</div>;
  }
  return <NotAllowedPage />;
}

function isForbidden(error: unknown): boolean {
  return error instanceof ApiError && error.status === 403;
}

function TeachingAssignmentsContent({ classId }: { classId: string }) {
  const classQuery = useClass(classId);
  const assignmentsQuery = useTeachingAssignments(classId);
  const [assignOpen, setAssignOpen] = useState(false);
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [endTarget, setEndTarget] = useState<TeachingAssignment | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  if (isForbidden(classQuery.error) || isForbidden(assignmentsQuery.error)) {
    return <NotAllowedPage />;
  }

  const classDetail = classQuery.data;
  const assignments = assignmentsQuery.data ?? [];
  const current = assignments.filter((a) => a.validTo === null);
  const past = assignments.filter((a) => a.validTo !== null);
  const currentResponsible =
    current.find((a) => a.teachingRole === 'responsible')?.lecturer.fullName ??
    classDetail?.responsibleLecturer?.fullName ??
    null;
  const loadError = classQuery.error ?? assignmentsQuery.error;
  const loadErrorMessage = loadError
    ? getErrorMessage(loadError, 'Could not load the teaching assignments.')
    : null;

  return (
    <div data-testid="teaching-assignments-page" className="w-full">
      <ErrorBanner message={loadErrorMessage} />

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

      <div className="bg-[#FAEDEF] border border-[#F4D9DF] rounded-2xl p-6 sm:p-7 mb-6 shadow-xs flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <nav aria-label="Breadcrumb" className="text-xs font-semibold text-[#79152E] mb-1">
            <Link to="/admin/classes" className="hover:underline">
              Classes
            </Link>
            <span className="text-gray-400"> / {classDetail?.classCode ?? '…'} / Lecturers</span>
          </nav>
          <div className="flex items-center gap-3 flex-wrap mb-1">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
              Lecturers of {classDetail?.classCode ?? 'the class'}
            </h1>
            {classDetail && <StatusBadge status={classDetail.status} />}
          </div>
          {classDetail && (
            <p className="text-xs sm:text-sm text-gray-600">
              {classDetail.course.code} {classDetail.course.title} · Term {classDetail.term.code}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setReplaceOpen(true)}
            className="inline-flex items-center gap-1.5 bg-white border border-[#79152E]/40 text-[#79152E] hover:bg-[#FAEDEF] px-4 py-2 rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer"
          >
            <Repeat className="w-4 h-4" />
            <span>Replace responsible lecturer</span>
          </button>
          <button
            type="button"
            onClick={() => setAssignOpen(true)}
            className="inline-flex items-center gap-1.5 bg-[#79152E] hover:bg-[#621024] text-white px-4 py-2 rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Assign lecturer</span>
          </button>
        </div>
      </div>

      {assignmentsQuery.isLoading ? (
        <div className="bg-white rounded-2xl border border-[#EBE8E3] p-8 text-center text-xs text-gray-500">
          Loading lecturers...
        </div>
      ) : (
        <>
          <AssignmentsSection title="Current" assignments={current} onEnd={setEndTarget} />
          <AssignmentsSection title="Past" assignments={past} />
        </>
      )}

      <AssignLecturerDialog
        classId={classId}
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        onAssigned={setSuccessBanner}
      />
      <ReplaceResponsibleDialog
        classId={classId}
        open={replaceOpen}
        currentResponsible={currentResponsible}
        onClose={() => setReplaceOpen(false)}
        onReplaced={setSuccessBanner}
      />
      <EndAssignmentDialog
        classId={classId}
        assignment={endTarget}
        onClose={() => setEndTarget(null)}
        onEnded={setSuccessBanner}
      />
    </div>
  );
}

interface AssignmentsSectionProps {
  title: 'Current' | 'Past';
  assignments: TeachingAssignment[];
  /** Given for the current assignments only: past ones cannot be ended again. */
  onEnd?: (assignment: TeachingAssignment) => void;
}

function delegationLabel(a: TeachingAssignment): string {
  if (a.teachingRole !== 'responsible') {
    return '—';
  }
  return a.canManageRoster ? 'Delegated' : 'Not delegated';
}

function AssignmentsSection({ title, assignments, onEnd }: AssignmentsSectionProps) {
  const headingId = useId();
  const isPast = title === 'Past';
  const columnCount = isPast ? 6 : 5;

  return (
    <section
      aria-labelledby={headingId}
      className="bg-white rounded-2xl border border-[#EBE8E3] shadow-xs overflow-hidden mb-6"
    >
      <h2 id={headingId} className="px-5 pt-4 pb-2 text-sm font-bold text-gray-900">
        {title}
      </h2>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#F1ECEE] text-[11px] font-bold text-gray-400 uppercase tracking-wider">
              <th className="py-3 px-5 font-semibold">Lecturer</th>
              <th className={TH}>Role</th>
              <th className={TH}>Roster delegation</th>
              <th className={TH}>Start</th>
              {isPast && <th className={TH}>End</th>}
              {isPast && <th className={TH}>End reason</th>}
              {!isPast && <th className="py-3 px-5 text-right font-semibold">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F6F4F0] text-xs">
            {assignments.map((a) => (
              <tr key={a.id} className="hover:bg-[#FCFBF9] transition-colors">
                <td className="py-3 px-5 whitespace-nowrap">
                  <div className="font-semibold text-gray-900">{a.lecturer.fullName}</div>
                  <div className="text-[10px] text-gray-400">
                    {a.lecturer.staffCode ?? a.lecturer.email}
                  </div>
                </td>
                <td className={TD}>{CLASS_ROLE_LABELS[a.teachingRole]}</td>
                <td className={TD}>{delegationLabel(a)}</td>
                <td className={TD}>{formatDate(a.validFrom)}</td>
                {isPast && <td className={TD}>{formatDate(a.validTo)}</td>}
                {isPast && <td className="py-3 px-3 text-gray-700">{a.endReason ?? '—'}</td>}
                {onEnd && (
                  <td className="py-3 px-5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onEnd(a)}
                      className="px-2.5 py-1 text-xs font-semibold text-[#BA5974] bg-white border border-[#F4D9DF] rounded-lg hover:bg-[#FFDCE4]/50 transition-colors cursor-pointer"
                    >
                      End
                    </button>
                  </td>
                )}
              </tr>
            ))}

            {assignments.length === 0 && (
              <tr>
                <td colSpan={columnCount} className="py-6 text-center text-gray-400 text-xs">
                  {isPast ? 'No past assignments.' : 'No lecturer is assigned.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
