import React, { useRef, useState } from 'react';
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
 * Operations of Class Diagram 4b:
 * - importRoster(file)
 * - changeStatus(enrollmentId, status, reason)
 * - showSummary(summary)
 * - setDelegation(allowed)
 */
export const RosterPage: React.FC = () => {
  const { classId = '' } = useParams<{ classId: string }>();
  const outletClass = useOutletContext<ClassDetail | undefined>();
  const { data: fetchedClass } = useClass(outletClass ? undefined : classId);
  const classDetail = outletClass ?? fetchedClass;

  const { data: user } = useSession();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | EnrollmentStatus>('');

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

  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | undefined>(undefined);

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

  const enrollments = enrollmentsData?.items ?? [];
  const isAdmin = Boolean(user?.roles.includes('ADMIN'));
  const hasResponsibleLecturer = Boolean(classDetail?.responsibleLecturer);
  const isClosed = Boolean(classDetail?.readOnly || classDetail?.status === 'closed');

  return (
    <div data-testid="roster-page">
      <ErrorBanner message={delegationError} />

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '16px',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <input
            type="search"
            placeholder="Search student code or name"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: '240px' }}
          />

          <select
            aria-label="Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as '' | EnrollmentStatus)}
          >
            <option value="">Status: All</option>
            {ENROLLMENT_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {isAdmin && (
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '12px',
                cursor: hasResponsibleLecturer ? 'pointer' : 'not-allowed',
              }}
              title={!hasResponsibleLecturer ? 'No responsible lecturer' : undefined}
            >
              <input
                type="checkbox"
                checked={Boolean(classDetail?.rosterDelegated)}
                disabled={!hasResponsibleLecturer || delegationMutation.isPending}
                onChange={(e) => setDelegation(e.target.checked)}
              />
              <span>Responsible lecturer may manage this roster</span>
            </label>
          )}
        </div>

        {!isClosed && (
          <div>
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
              className="btn-primary"
              onClick={() => fileInputRef.current?.click()}
              disabled={importMutation.isPending}
            >
              {importMutation.isPending ? 'Importing...' : 'Import from Excel'}
            </button>
          </div>
        )}
      </div>

      {isLoading ? (
        <p>Loading roster...</p>
      ) : (
        <>
          <table>
            <thead>
              <tr>
                <th>Student code</th>
                <th>Full name</th>
                <th>E-mail</th>
                <th>Status</th>
                <th>Since</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {enrollments.map((enr) => (
                <tr key={enr.id}>
                  <td>{enr.student.studentCode}</td>
                  <td>{enr.student.fullName}</td>
                  <td>{enr.student.email}</td>
                  <td>
                    <StatusBadge status={enr.status} />
                  </td>
                  <td>
                    <button
                      type="button"
                      className="link-btn"
                      onClick={() => setHistoryEnrollmentId(enr.id)}
                    >
                      {formatDate(enr.statusSince)}
                    </button>
                  </td>
                  <td
                    style={{
                      textAlign: 'right',
                      display: 'flex',
                      gap: '8px',
                      justifyContent: 'flex-end',
                    }}
                  >
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => setHistoryEnrollmentId(enr.id)}
                    >
                      History
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => setChangingEnrollment(enr)}
                    >
                      Change status
                    </button>
                  </td>
                </tr>
              ))}
              {enrollments.length === 0 && (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', color: 'var(--muted)' }}>
                    No students enrolled yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          <div
            style={{
              textAlign: 'right',
              fontSize: '11px',
              color: 'var(--muted)',
              marginTop: '8px',
            }}
          >
            Showing {enrollments.length} of {enrollmentsData?.meta?.total ?? enrollments.length}{' '}
            students
          </div>
        </>
      )}

      <ImportSummaryPanel
        summary={summary}
        errorMessage={importError}
        fileName={uploadedFileName}
        onClose={() => {
          setSummary(null);
          setImportError(null);
        }}
        onImportAgain={!isClosed ? () => fileInputRef.current?.click() : undefined}
      />

      <ChangeStatusDialog
        enrollment={changingEnrollment}
        onClose={() => setChangingEnrollment(null)}
        onSave={changeStatus}
      />

      <EnrollmentHistoryDialog
        enrollmentId={historyEnrollmentId}
        onClose={() => setHistoryEnrollmentId(null)}
      />
    </div>
  );
};
