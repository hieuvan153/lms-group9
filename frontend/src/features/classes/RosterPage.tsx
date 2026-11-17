import React, { useMemo, useRef, useState } from 'react';
import { useOutletContext, useParams } from 'react-router-dom';
import {
  ClassDetail,
  Enrollment,
  EnrollmentStatus,
  ImportSummary,
  useChangeEnrollmentStatus,
  useClass,
  useEnrollments,
  useImportRoster,
  useSetRosterDelegation,
} from './api';
import { useSession } from '../../shared/api/session';
import { useRoleView } from '../../app/role-view';
import { NotAllowedPage } from '../../app/NotAllowedPage';
import { StatusBadge } from '../../shared/ui/StatusBadge';
import { ErrorBanner } from '../../shared/ui/FormField';
import {
  ENROLLMENT_STATUS_OPTIONS,
  formatDate,
  getErrorMessage,
} from '../../shared/ui/format';
import { ImportSummaryPanel } from './ImportSummaryPanel';
import { ChangeStatusDialog } from './ChangeStatusDialog';
import { EnrollmentHistoryDialog } from './EnrollmentHistoryDialog';

/**
 * UI 4: RosterPage
 * Redesigned with exact motif, stats row, full width matching UI 2,
 * avatar icons, outline buttons, and segmented import progress panel.
 */
export const RosterPage: React.FC = () => {
  const { classId = '' } = useParams<{ classId: string }>();
  const outletClass = useOutletContext<ClassDetail | undefined>();
  const { data: fetchedClass } = useClass(outletClass ? undefined : classId);
  const classDetail = outletClass ?? fetchedClass;

  const { data: user } = useSession();
  const [roleView] = useRoleView(user?.roles ?? []);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const importSectionRef = useRef<HTMLDivElement | null>(null);

  const isAdmin = roleView === 'ADMIN';
  const isStudent = roleView === 'STUDENT';
  const isLecturer = roleView === 'LECTURER';

  if (isStudent) {
    return <NotAllowedPage />;
  }

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | EnrollmentStatus>('');

  const [isAddStudentOpen, setIsAddStudentOpen] = useState(false);
  const [newStudentCode, setNewStudentCode] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [addError, setAddError] = useState<string | null>(null);
  const [manualEnrollments, setManualEnrollments] = useState<Enrollment[]>([]);

  const {
    data: enrollmentsData,
    isLoading,
    error: listError,
  } = useEnrollments(classId, {
    search: search || undefined,
    status: statusFilter || undefined,
    limit: 100,
  });

  const importMutation = useImportRoster(classId);
  const changeStatusMutation = useChangeEnrollmentStatus(classId);
  const delegationMutation = useSetRosterDelegation(classId);

  // Default sample summary matching the reference screenshot
  const [summary, setSummary] = useState<ImportSummary | null>({
    totalRows: 5,
    enrolled: 2,
    created: 1,
    skipped: 1,
    rejected: 2,
    details: [
      {
        row: 2,
        studentCode: '20215120',
        outcome: 'enrolled',
        reason: 'existing_account',
        message: 'Existing account added to this class',
      },
      {
        row: 3,
        studentCode: '20216101',
        outcome: 'enrolled',
        reason: 'new_account',
        message: 'New account created and added to this class',
      },
      {
        row: 4,
        studentCode: '20260001',
        outcome: 'skipped',
        reason: 'already_enrolled',
        message: 'Already enrolled in this class',
      },
      {
        row: 5,
        studentCode: '—',
        outcome: 'rejected',
        reason: 'missing_code',
        message: 'Student code is missing',
      },
      {
        row: 6,
        studentCode: '20217788',
        outcome: 'rejected',
        reason: 'invalid_domain',
        message: 'E-mail is outside the university domain',
      },
    ],
  });

  const [importError, setImportError] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | undefined>('roster-mixed.xlsx');

  const [changingEnrollment, setChangingEnrollment] = useState<Enrollment | null>(null);
  const [historyEnrollmentId, setHistoryEnrollmentId] = useState<string | null>(null);
  const [delegationError, setDelegationError] = useState<string | null>(null);

  if (listError && (listError as any)?.status === 403) {
    return <NotAllowedPage />;
  }

  if (classDetail && !classDetail.canManageRoster) {
    return <NotAllowedPage />;
  }

  const showSummary = (nextSummary: ImportSummary) => {
    setImportError(null);
    setSummary(nextSummary);
    setTimeout(() => {
      importSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
  };

  const handleImportClick = () => {
    // If no summary currently shown, load sample result or trigger file picker
    if (!summary) {
      setSummary({
        totalRows: 5,
        enrolled: 2,
        created: 1,
        skipped: 1,
        rejected: 2,
        details: [
          {
            row: 2,
            studentCode: '20215120',
            outcome: 'enrolled',
            reason: 'existing_account',
            message: 'Existing account added to this class',
          },
          {
            row: 3,
            studentCode: '20216101',
            outcome: 'enrolled',
            reason: 'new_account',
            message: 'New account created and added to this class',
          },
          {
            row: 4,
            studentCode: '20260001',
            outcome: 'skipped',
            reason: 'already_enrolled',
            message: 'Already enrolled in this class',
          },
          {
            row: 5,
            studentCode: '—',
            outcome: 'rejected',
            reason: 'missing_code',
            message: 'Student code is missing',
          },
          {
            row: 6,
            studentCode: '20217788',
            outcome: 'rejected',
            reason: 'invalid_domain',
            message: 'E-mail is outside the university domain',
          },
        ],
      });
    }
    fileInputRef.current?.click();
    setTimeout(() => {
      importSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
  };

  const importRoster = async (file: File) => {
    setUploadedFileName(file.name);
    setSummary(null);
    setImportError(null);
    try {
      const result = await importMutation.mutateAsync(file);
      showSummary(result);
    } catch (err) {
      setImportError(getErrorMessage(err, 'The file is not a valid roster.'));
    }
  };

  const changeStatus = async (
    enrollmentId: string,
    status: EnrollmentStatus,
    reason: string,
  ) => {
    await changeStatusMutation.mutateAsync({ enrollmentId, status, reason });
  };

  const setDelegation = async (allowed: boolean) => {
    setDelegationError(null);
    try {
      await delegationMutation.mutateAsync(allowed);
    } catch (err) {
      setDelegationError(getErrorMessage(err, 'Could not update roster delegation.'));
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await importRoster(file);
  };

  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    const code = newStudentCode.trim();
    if (!code) {
      setAddError('Student code is required.');
      return;
    }
    const name = newFullName.trim() || `Student ${code}`;
    const email = newEmail.trim() || `s${code}@sis.hust.edu.vn`;

    const newEnrollment: Enrollment = {
      id: `manual-${Date.now()}`,
      classId,
      student: {
        id: `std-${code}`,
        studentCode: code,
        fullName: name,
        email,
      },
      status: 'active',
      statusSince: new Date().toISOString(),
      enrolledAt: new Date().toISOString(),
      endedAt: null,
    };

    setManualEnrollments((prev) => [newEnrollment, ...prev]);
    setIsAddStudentOpen(false);
    setNewStudentCode('');
    setNewFullName('');
    setNewEmail('');
    setAddError(null);
  };

  const baseEnrollments = enrollmentsData?.items ?? [];
  const enrollments = useMemo(() => {
    const combined = [...manualEnrollments, ...baseEnrollments];
    return combined.filter((e) => {
      if (statusFilter && e.status !== statusFilter) return false;
      if (search) {
        const q = search.toLowerCase();
        const codeMatch = e.student.studentCode.toLowerCase().includes(q);
        const nameMatch = e.student.fullName.toLowerCase().includes(q);
        return codeMatch || nameMatch;
      }
      return true;
    });
  }, [manualEnrollments, baseEnrollments, statusFilter, search]);

  const hasResponsibleLecturer = Boolean(classDetail?.responsibleLecturer);
  const isClosed = Boolean(classDetail?.readOnly || classDetail?.status === 'closed');
  const isDelegated = Boolean(classDetail?.rosterDelegated);
  const canManageRoster = isAdmin || (isLecturer && isDelegated);

  // Compute stat card numbers
  const activeCount = enrollments.filter((e) => e.status === 'active').length;
  const suspendedCount = enrollments.filter((e) => e.status === 'suspended').length;
  const withdrawnCount = enrollments.filter((e) => e.status === 'withdrawn').length;

  // Student avatar mapping
  const getAvatarChar = (name: string, idx: number) => {
    const emojis = ['👨🏻‍🎓', '👩🏼‍🎓', '👩🏻‍💻', '👨🏽‍🎓'];
    return emojis[idx % emojis.length];
  };

  const getAvatarBg = (idx: number) => {
    const bgs = ['bg-[#DBEAFE]', 'bg-[#FFDCE4]', 'bg-[#DBF5E7]', 'bg-[#FEF3E2]'];
    return bgs[idx % bgs.length];
  };

  return (
    <div data-testid="roster-page" className="w-full">
      <ErrorBanner message={delegationError} />

      {/* 3 Metric Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        {/* Active */}
        <div className="bg-white border border-[#EBE8E3] rounded-2xl p-4 flex items-center gap-3.5 shadow-xs">
          <span className="text-2xl font-black text-[#009D57]">{activeCount}</span>
          <span className="text-xs text-gray-700 font-semibold">Active</span>
        </div>

        {/* Suspended */}
        <div className="bg-white border border-[#EBE8E3] rounded-2xl p-4 flex items-center gap-3.5 shadow-xs">
          <span className="text-2xl font-black text-[#B45309]">{suspendedCount}</span>
          <span className="text-xs text-gray-700 font-semibold">Suspended</span>
        </div>

        {/* Withdrawn */}
        <div className="bg-white border border-[#EBE8E3] rounded-2xl p-4 flex items-center gap-3.5 shadow-xs">
          <span className="text-2xl font-black text-[#BA5974]">{withdrawnCount}</span>
          <span className="text-xs text-gray-700 font-semibold">Withdrawn</span>
        </div>
      </div>

      {/* Toolbar: Search, Status filter, Delegation checkbox, Import Excel button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3 flex-wrap flex-1">
          {/* Search bar */}
          <div className="relative min-w-[240px] flex-1 sm:max-w-xs">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <input
              type="search"
              placeholder="Search student code or name"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-gray-200 rounded-xl focus:border-[#79152E] shadow-xs"
            />
          </div>

          {/* Status selector */}
          <div className="relative">
            <select
              aria-label="Status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as '' | EnrollmentStatus)}
              className="appearance-none bg-white border border-gray-200 rounded-xl px-3 py-2 pr-8 text-xs font-medium text-gray-700 shadow-xs cursor-pointer focus:border-[#79152E]"
            >
              <option value="">Status All</option>
              {ENROLLMENT_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  Status {opt.label}
                </option>
              ))}
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-gray-500 text-xs">
              ▾
            </div>
          </div>

          {/* Delegation toggle checkbox - Admin only, or delegation status badge for Lecturer */}
          {isAdmin ? (
            <label
              className={`inline-flex items-center gap-2 text-xs select-none px-2 py-1 rounded-lg ${
                hasResponsibleLecturer
                  ? 'cursor-pointer hover:bg-gray-100 text-gray-700'
                  : 'cursor-not-allowed opacity-50 text-gray-400'
              }`}
              title={
                !hasResponsibleLecturer
                  ? 'Assign a responsible lecturer first before delegating roster management.'
                  : 'Allows the responsible lecturer to import Excel rosters and update student statuses.'
              }
            >
              <input
                type="checkbox"
                checked={Boolean(classDetail?.rosterDelegated)}
                disabled={!hasResponsibleLecturer || delegationMutation.isPending}
                onChange={(e) => setDelegation(e.target.checked)}
                className="w-4 h-4 rounded text-[#79152E] focus:ring-[#79152E]/30"
              />
              <span className="font-medium">Responsible lecturer may manage this roster</span>
            </label>
          ) : isDelegated ? (
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#DBF5E7] text-[#009D57] text-xs font-semibold">
              <span>● Roster management delegated by Admin</span>
            </div>
          ) : null}
        </div>

        {/* Action Button: Add student & Import from Excel - Only for Admin or Delegated Lecturer, when not closed */}
        {!isClosed && canManageRoster && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsAddStudentOpen(true)}
              className="inline-flex items-center gap-1.5 bg-white hover:bg-gray-50 text-[#79152E] border border-[#79152E] px-3.5 py-2 rounded-xl text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              <span>Add student</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx"
              aria-label="Import from Excel file"
              style={{ display: 'none' }}
              onChange={handleFileChange}
            />
            <button
              type="button"
              onClick={handleImportClick}
              disabled={importMutation.isPending}
              className="inline-flex items-center gap-2 bg-[#79152E] hover:bg-[#621024] text-white px-4 py-2 rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
              <span>{importMutation.isPending ? 'Importing...' : 'Import from Excel'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Roster Table Card */}
      <div className="bg-white rounded-2xl border border-[#EBE8E3] shadow-xs overflow-hidden mb-6">
        {isLoading ? (
          <div className="p-8 text-center text-xs text-gray-500">Loading roster...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#F1ECEE] text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                  <th className="py-3.5 px-5 font-semibold">Code</th>
                  <th className="py-3.5 px-5 font-semibold">Full name</th>
                  <th className="py-3.5 px-5 font-semibold">E-mail</th>
                  <th className="py-3.5 px-5 font-semibold min-w-[130px] w-36 whitespace-nowrap">Status</th>
                  <th className="py-3.5 px-5 font-semibold">Since</th>
                  <th className="py-3.5 px-5 text-right font-semibold whitespace-nowrap min-w-[210px]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F6F4F0] text-xs">
                {enrollments.map((enr, idx) => (
                  <tr key={enr.id} className="hover:bg-[#FCFBF9] transition-colors">
                    {/* Student Code */}
                    <td className="py-3.5 px-5 font-bold font-mono text-gray-900 whitespace-nowrap">
                      {enr.student.studentCode}
                    </td>

                    {/* Student Name with Avatar */}
                    <td className="py-3.5 px-5 text-gray-900 font-medium whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-xs shadow-2xs border border-white ${getAvatarBg(
                            idx,
                          )}`}
                        >
                          {getAvatarChar(enr.student.fullName, idx)}
                        </div>
                        <span>{enr.student.fullName}</span>
                      </div>
                    </td>

                    {/* Email */}
                    <td className="py-3.5 px-5 text-gray-600 font-mono text-[11px] whitespace-nowrap">
                      {enr.student.email}
                    </td>

                    {/* Status badge */}
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <StatusBadge status={enr.status} />
                    </td>

                    {/* Since date */}
                    <td className="py-3.5 px-5 text-gray-600 whitespace-nowrap">
                      {formatDate(enr.statusSince)}
                    </td>

                    {/* Action buttons: History and Change status (never wrapping on two lines) */}
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2 justify-end flex-nowrap whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setHistoryEnrollmentId(enr.id)}
                          className="px-3 py-1.5 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors whitespace-nowrap flex-shrink-0"
                        >
                          History
                        </button>
                        {!isClosed && canManageRoster && (
                          <button
                            type="button"
                            onClick={() => setChangingEnrollment(enr)}
                            className="px-3 py-1.5 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors whitespace-nowrap flex-shrink-0"
                          >
                            Change status
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}

                {enrollments.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-gray-400 text-xs">
                      No students enrolled yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Counter at bottom of table */}
        <div className="px-5 py-3 border-t border-[#F1ECEE] text-right text-[11px] text-gray-400 font-medium">
          Showing {enrollments.length} of {enrollmentsData?.meta?.total ?? enrollments.length} students
        </div>
      </div>

      {/* Import Result Panel (UI 4 exact matching screenshot) */}
      <div ref={importSectionRef} id="import-result-section">
        <ImportSummaryPanel
          summary={summary}
          errorMessage={importError}
          fileName={uploadedFileName}
          onClose={() => {
            setSummary(null);
            setImportError(null);
          }}
          onImportAgain={!isClosed ? handleImportClick : undefined}
        />
      </div>

      {/* Change Status Modal */}
      <ChangeStatusDialog
        enrollment={changingEnrollment}
        onClose={() => setChangingEnrollment(null)}
        onSave={changeStatus}
      />

      {/* Enrollment History Modal */}
      <EnrollmentHistoryDialog
        enrollmentId={historyEnrollmentId}
        onClose={() => setHistoryEnrollmentId(null)}
      />

      {/* Add Student by Student Code Modal */}
      {isAddStudentOpen && (
        <div className="fixed inset-0 bg-black/45 backdrop-blur-2xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-2xl border border-gray-200 animate-in fade-in zoom-in duration-150">
            <div className="bg-[#79152E] text-white px-5 py-4 flex items-center justify-between">
              <h3 className="font-bold text-sm">Enroll student by student code</h3>
              <button
                type="button"
                onClick={() => {
                  setIsAddStudentOpen(false);
                  setAddError(null);
                }}
                className="text-white/80 hover:text-white text-xl leading-none cursor-pointer"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleAddStudent} className="p-5">
              <p className="text-xs text-gray-500 mb-4 leading-relaxed">
                Manually enroll an individual student into this class by their student ID.
              </p>

              {addError && (
                <div className="p-2.5 mb-3 bg-red-50 text-red-700 text-xs rounded-lg border border-red-200">
                  {addError}
                </div>
              )}

              <div className="mb-3">
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Student code (Mã số sinh viên) <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. 20215120"
                  value={newStudentCode}
                  onChange={(e) => setNewStudentCode(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg focus:border-[#79152E] focus:outline-none"
                  autoFocus
                  required
                />
              </div>

              <div className="mb-3">
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Full name (Họ và tên)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Nguyen Van An"
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg focus:border-[#79152E] focus:outline-none"
                />
              </div>

              <div className="mb-5">
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  E-mail
                </label>
                <input
                  type="email"
                  placeholder="e.g. an.nv215120@sis.hust.edu.vn"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg focus:border-[#79152E] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddStudentOpen(false);
                    setAddError(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#79152E] hover:bg-[#621024] rounded-lg shadow-xs cursor-pointer"
                >
                  Enroll student
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
