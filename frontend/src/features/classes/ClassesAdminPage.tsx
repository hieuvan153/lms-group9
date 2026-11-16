import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  useActivateClass,
  useClasses,
  useCloseClass,
  useCourses,
  useCreateClass,
  useTerms,
} from './api';
import { Dialog } from '../../shared/ui/Dialog';
import { StatusBadge } from '../../shared/ui/StatusBadge';
import { DialogActions, ErrorBanner, FormField } from '../../shared/ui/FormField';
import { PageHeader } from '../../shared/ui/PageHeader';
import { getErrorMessage } from '../../shared/ui/format';

export const ClassesAdminPage: React.FC = () => {
  const [termFilter, setTermFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | 'draft' | 'active' | 'closed'>('');
  const [search, setSearch] = useState('');

  const { data: classesData, isLoading } = useClasses({
    termId: termFilter || undefined,
    status: statusFilter || undefined,
    search: search || undefined,
    limit: 100,
  });
  const { data: coursesData } = useCourses({ archived: 'false', limit: 100 });
  const { data: termsData } = useTerms({ limit: 100 });

  const createClass = useCreateClass();
  const activateClass = useActivateClass();
  const closeClass = useCloseClass();

  const [newDialogOpen, setNewDialogOpen] = useState(false);
  const [courseId, setCourseId] = useState('');
  const [termId, setTermId] = useState('');
  const [classCode, setClassCode] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  const activeCourses = coursesData?.items ?? [];
  const terms = termsData?.items ?? [];
  const classes = classesData?.items ?? [];

  const openNewDialog = () => {
    setCourseId(activeCourses[0]?.id ?? '');
    setTermId(terms[0]?.id ?? '');
    setClassCode('');
    setFormError(null);
    setNewDialogOpen(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    try {
      await createClass.mutateAsync({
        courseId: courseId || activeCourses[0]?.id || '',
        termId: termId || terms[0]?.id || '',
        classCode: classCode.trim(),
      });
      setNewDialogOpen(false);
    } catch (err) {
      setFormError(getErrorMessage(err, 'Could not create the class.'));
    }
  };

  const handleActivate = async (id: string) => {
    setPageError(null);
    try {
      await activateClass.mutateAsync(id);
    } catch (err) {
      setPageError(getErrorMessage(err, 'Could not activate the class.'));
    }
  };

  const handleClose = async (id: string) => {
    setPageError(null);
    try {
      await closeClass.mutateAsync(id);
    } catch (err) {
      setPageError(getErrorMessage(err, 'Could not close the class.'));
    }
  };

  return (
    <div>
      <PageHeader
        breadcrumb="Administration / Classes"
        title="Classes"
        actions={
          <button type="button" className="btn-primary" onClick={openNewDialog}>
            New class
          </button>
        }
      />

      <ErrorBanner message={pageError} />

      <div style={{ display: 'flex', gap: '12px', marginBottom: '16px', flexWrap: 'wrap' }}>
        <select
          aria-label="Filter by term"
          value={termFilter}
          onChange={(e) => setTermFilter(e.target.value)}
        >
          <option value="">Term: All terms</option>
          {terms.map((t) => (
            <option key={t.id} value={t.id}>
              {t.code} ({t.name})
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as '' | 'draft' | 'active' | 'closed')}
        >
          <option value="">Status: All</option>
          <option value="draft">Draft</option>
          <option value="active">Active</option>
          <option value="closed">Closed</option>
        </select>

        <input
          type="search"
          placeholder="Search by class or course code"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ width: '280px' }}
        />
      </div>

      {isLoading ? (
        <p>Loading classes...</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Class</th>
              <th>Course</th>
              <th>Term</th>
              <th>Status</th>
              <th>Responsible lecturer</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {classes.map((cls) => (
              <tr key={cls.id}>
                <td>{cls.classCode}</td>
                <td>
                  {cls.course.code} {cls.course.title}
                </td>
                <td>{cls.term.code}</td>
                <td>
                  <StatusBadge status={cls.status} />
                </td>
                <td>{cls.responsibleLecturer?.fullName ?? 'None'}</td>
                <td style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                  {cls.status === 'draft' && (
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => handleActivate(cls.id)}
                    >
                      Activate
                    </button>
                  )}
                  {cls.status === 'active' && (
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => handleClose(cls.id)}
                    >
                      Close
                    </button>
                  )}
                  <Link to={`/admin/classes/${cls.id}/lecturers`}>Lecturers</Link>
                  <Link to={`/classes/${cls.id}/roster`}>Roster</Link>
                </td>
              </tr>
            ))}
            {classes.length === 0 && (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', color: 'var(--muted)' }}>
                  No classes found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      )}

      <Dialog
        open={newDialogOpen}
        title="New class"
        onClose={() => setNewDialogOpen(false)}
      >
        <form onSubmit={handleCreate}>
          <ErrorBanner message={formError} />

          <FormField label="Course">
            <select
              aria-label="Course"
              required
              value={courseId || activeCourses[0]?.id || ''}
              onChange={(e) => setCourseId(e.target.value)}
              style={{ width: '100%' }}
            >
              {activeCourses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.title}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Term">
            <select
              aria-label="Term"
              required
              value={termId || terms[0]?.id || ''}
              onChange={(e) => setTermId(e.target.value)}
              style={{ width: '100%' }}
            >
              {terms.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.code} — {t.name}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Class code">
            <input
              aria-label="Class code"
              type="text"
              required
              maxLength={20}
              value={classCode}
              onChange={(e) => setClassCode(e.target.value)}
              style={{ width: '100%' }}
            />
          </FormField>

          <DialogActions onCancel={() => setNewDialogOpen(false)} submitLabel="Create" />
        </form>
      </Dialog>
    </div>
  );
};
