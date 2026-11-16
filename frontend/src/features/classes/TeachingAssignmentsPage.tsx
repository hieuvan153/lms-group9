import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  TeachingAssignment,
  useAssignLecturer,
  useClass,
  useEndAssignment,
  useLecturerSearch,
  useReplaceResponsible,
  useTeachingAssignments,
} from './api';
import { Dialog } from '../../shared/ui/Dialog';
import { StatusBadge } from '../../shared/ui/StatusBadge';
import { DialogActions, ErrorBanner, FormField } from '../../shared/ui/FormField';
import { PageHeader } from '../../shared/ui/PageHeader';
import { formatDate, getErrorMessage } from '../../shared/ui/format';

export const TeachingAssignmentsPage: React.FC = () => {
  const { classId = '' } = useParams<{ classId: string }>();
  const { data: classDetail } = useClass(classId);
  const { data: assignments = [], isLoading } = useTeachingAssignments(classId);

  const [lecturerQuery, setLecturerQuery] = useState('');
  const { data: lecturers = [] } = useLecturerSearch(lecturerQuery);

  const assignLecturer = useAssignLecturer(classId);
  const replaceResponsible = useReplaceResponsible(classId);
  const endAssignment = useEndAssignment(classId);

  const [assignOpen, setAssignOpen] = useState(false);
  const [selectedLecturerId, setSelectedLecturerId] = useState('');
  const [teachingRole, setTeachingRole] = useState<'responsible' | 'supporting'>('supporting');
  const [assignError, setAssignError] = useState<string | null>(null);

  const [replaceOpen, setReplaceOpen] = useState(false);
  const [replaceLecturerId, setReplaceLecturerId] = useState('');
  const [replaceError, setReplaceError] = useState<string | null>(null);

  const [endingRow, setEndingRow] = useState<TeachingAssignment | null>(null);
  const [endReason, setEndReason] = useState('');
  const [endError, setEndError] = useState<string | null>(null);

  const currentAssignments = assignments.filter((a) => a.validTo === null);
  const pastAssignments = assignments.filter((a) => a.validTo !== null);

  const openAssignDialog = () => {
    setSelectedLecturerId(lecturers[0]?.id ?? '');
    setTeachingRole('supporting');
    setAssignError(null);
    setAssignOpen(true);
  };

  const openReplaceDialog = () => {
    setReplaceLecturerId(lecturers[0]?.id ?? '');
    setReplaceError(null);
    setReplaceOpen(true);
  };

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    setAssignError(null);
    try {
      await assignLecturer.mutateAsync({
        lecturerId: selectedLecturerId || lecturers[0]?.id || '',
        teachingRole,
      });
      setAssignOpen(false);
    } catch (err) {
      setAssignError(getErrorMessage(err, 'Could not assign lecturer.'));
    }
  };

  const handleReplace = async (e: React.FormEvent) => {
    e.preventDefault();
    setReplaceError(null);
    try {
      await replaceResponsible.mutateAsync({
        lecturerId: replaceLecturerId || lecturers[0]?.id || '',
      });
      setReplaceOpen(false);
    } catch (err) {
      setReplaceError(getErrorMessage(err, 'Could not replace responsible lecturer.'));
    }
  };

  const handleEnd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!endingRow) return;
    setEndError(null);
    try {
      await endAssignment.mutateAsync({
        assignmentId: endingRow.id,
        reason: endReason.trim() || undefined,
      });
      setEndingRow(null);
      setEndReason('');
    } catch (err) {
      setEndError(getErrorMessage(err, 'Could not end assignment.'));
    }
  };

  return (
    <div>
      <PageHeader
        breadcrumb={
          <>
            <Link to="/admin/classes">
              Classes
            </Link>{' '}
            / {classDetail?.classCode ?? classId} / Lecturers
          </>
        }
        title={`Teaching assignments — ${classDetail?.classCode ?? ''}`}
        badge={classDetail ? <StatusBadge status={classDetail.status} /> : undefined}
        actions={
          <>
            <button type="button" className="btn-secondary" onClick={openReplaceDialog}>
              Replace responsible lecturer
            </button>
            <button type="button" className="btn-primary" onClick={openAssignDialog}>
              Assign lecturer
            </button>
          </>
        }
      />

      {isLoading ? (
        <p>Loading assignments...</p>
      ) : (
        <>
          <h2 style={{ fontSize: '15px', marginBottom: '8px' }}>Current</h2>
          <table style={{ marginBottom: '24px' }}>
            <thead>
              <tr>
                <th>Lecturer</th>
                <th>Staff code</th>
                <th>E-mail</th>
                <th>Role</th>
                <th>Roster delegation</th>
                <th>Start</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {currentAssignments.map((a) => (
                <tr key={a.id}>
                  <td>{a.lecturer.fullName}</td>
                  <td>{a.lecturer.staffCode}</td>
                  <td>{a.lecturer.email}</td>
                  <td>
                    {a.teachingRole === 'responsible' ? 'Responsible' : 'Supporting'}
                  </td>
                  <td>{a.canManageRoster ? 'Delegated' : 'No'}</td>
                  <td>{formatDate(a.validFrom)}</td>
                  <td>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => {
                        setEndingRow(a);
                        setEndReason('');
                        setEndError(null);
                      }}
                    >
                      End
                    </button>
                  </td>
                </tr>
              ))}
              {currentAssignments.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', color: 'var(--muted)' }}>
                    No current teaching assignments.
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          <h2 style={{ fontSize: '15px', marginBottom: '8px' }}>Past</h2>
          <table>
            <thead>
              <tr>
                <th>Lecturer</th>
                <th>Staff code</th>
                <th>Role</th>
                <th>Roster delegation</th>
                <th>Start</th>
                <th>End</th>
                <th>End reason</th>
              </tr>
            </thead>
            <tbody>
              {pastAssignments.map((a) => (
                <tr key={a.id}>
                  <td>{a.lecturer.fullName}</td>
                  <td>{a.lecturer.staffCode}</td>
                  <td>
                    {a.teachingRole === 'responsible' ? 'Responsible' : 'Supporting'}
                  </td>
                  <td>{a.canManageRoster ? 'Delegated' : 'No'}</td>
                  <td>{formatDate(a.validFrom)}</td>
                  <td>{formatDate(a.validTo)}</td>
                  <td>{a.endReason ?? '—'}</td>
                </tr>
              ))}
              {pastAssignments.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', color: 'var(--muted)' }}>
                    No past assignments.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </>
      )}

      <Dialog open={assignOpen} title="Assign lecturer" onClose={() => setAssignOpen(false)}>
        <form onSubmit={handleAssign}>
          <ErrorBanner message={assignError} />

          <FormField label="Search lecturer">
            <input
              type="search"
              placeholder="Name, e-mail or staff code"
              value={lecturerQuery}
              onChange={(e) => setLecturerQuery(e.target.value)}
              style={{ width: '100%' }}
            />
          </FormField>

          <FormField label="Lecturer">
            <select
              aria-label="Lecturer"
              required
              value={selectedLecturerId || lecturers[0]?.id || ''}
              onChange={(e) => setSelectedLecturerId(e.target.value)}
              style={{ width: '100%' }}
            >
              {lecturers.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.fullName} ({l.staffCode ?? l.email})
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Role">
            <select
              aria-label="Role"
              value={teachingRole}
              onChange={(e) =>
                setTeachingRole(e.target.value as 'responsible' | 'supporting')
              }
              style={{ width: '100%' }}
            >
              <option value="responsible">Responsible</option>
              <option value="supporting">Supporting</option>
            </select>
          </FormField>

          <DialogActions onCancel={() => setAssignOpen(false)} submitLabel="Assign" />
        </form>
      </Dialog>

      <Dialog
        open={replaceOpen}
        title="Replace responsible lecturer"
        onClose={() => setReplaceOpen(false)}
      >
        <form onSubmit={handleReplace}>
          <ErrorBanner message={replaceError} />

          <FormField label="New responsible lecturer">
            <select
              aria-label="New responsible lecturer"
              required
              value={replaceLecturerId || lecturers[0]?.id || ''}
              onChange={(e) => setReplaceLecturerId(e.target.value)}
              style={{ width: '100%' }}
            >
              {lecturers.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.fullName} ({l.staffCode ?? l.email})
                </option>
              ))}
            </select>
          </FormField>

          <DialogActions onCancel={() => setReplaceOpen(false)} submitLabel="Replace" />
        </form>
      </Dialog>

      <Dialog
        open={Boolean(endingRow)}
        title="End teaching assignment"
        onClose={() => setEndingRow(null)}
      >
        <form onSubmit={handleEnd}>
          <ErrorBanner message={endError} />

          <p style={{ fontSize: '13px', marginTop: 0 }}>
            End assignment for <strong>{endingRow?.lecturer.fullName}</strong>?
          </p>

          <FormField label="Reason (optional)">
            <textarea
              aria-label="Reason"
              maxLength={500}
              rows={3}
              value={endReason}
              onChange={(e) => setEndReason(e.target.value)}
              style={{ width: '100%' }}
            />
          </FormField>

          <DialogActions
            onCancel={() => setEndingRow(null)}
            submitLabel="End assignment"
          />
        </form>
      </Dialog>
    </div>
  );
};
