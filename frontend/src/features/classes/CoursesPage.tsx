import React, { useState } from 'react';
import {
  Course,
  useArchiveCourse,
  useCourses,
  useCreateCourse,
  useDeleteCourse,
  useDepartments,
  useUpdateCourse,
} from './api';
import { Dialog } from '../../shared/ui/Dialog';
import { StatusBadge } from '../../shared/ui/StatusBadge';
import { DialogActions, ErrorBanner, FormField } from '../../shared/ui/FormField';
import { PageHeader } from '../../shared/ui/PageHeader';
import { getErrorMessage } from '../../shared/ui/format';

export const CoursesPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [archivedFilter, setArchivedFilter] = useState<'' | 'true' | 'false'>('');
  const { data, isLoading } = useCourses({
    search: search || undefined,
    archived: archivedFilter || undefined,
    limit: 100,
  });
  const { data: departments = [] } = useDepartments();

  const createCourse = useCreateCourse();
  const updateCourse = useUpdateCourse();
  const archiveCourse = useArchiveCourse();
  const deleteCourse = useDeleteCourse();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [credits, setCredits] = useState(3);
  const [departmentId, setDepartmentId] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  const openNewDialog = () => {
    setEditingCourse(null);
    setCode('');
    setTitle('');
    setCredits(3);
    setDepartmentId(departments[0]?.id ?? '');
    setFormError(null);
    setDialogOpen(true);
  };

  const openEditDialog = (course: Course) => {
    setEditingCourse(course);
    setCode(course.code);
    setTitle(course.title);
    setCredits(course.credits);
    setDepartmentId(course.department.id);
    setFormError(null);
    setDialogOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const chosenDept = departmentId || departments[0]?.id || '';
    try {
      if (editingCourse) {
        await updateCourse.mutateAsync({
          id: editingCourse.id,
          code: code.trim(),
          title: title.trim(),
          credits: Number(credits),
          departmentId: chosenDept,
        });
      } else {
        await createCourse.mutateAsync({
          code: code.trim(),
          title: title.trim(),
          credits: Number(credits),
          departmentId: chosenDept,
        });
      }
      setDialogOpen(false);
    } catch (err) {
      setFormError(getErrorMessage(err, 'Could not save the course.'));
    }
  };

  const handleArchive = async (course: Course) => {
    setPageError(null);
    try {
      await archiveCourse.mutateAsync(course.id);
    } catch (err) {
      setPageError(getErrorMessage(err, 'Could not archive the course.'));
    }
  };

  const handleDelete = async (course: Course) => {
    setPageError(null);
    try {
      await deleteCourse.mutateAsync(course.id);
    } catch (err) {
      setPageError(getErrorMessage(err, 'Could not delete the course.'));
    }
  };

  const courses = data?.items ?? [];

  return (
    <div>
      <PageHeader
        breadcrumb="Administration / Courses"
        title="Courses"
        actions={
          <button type="button" className="btn-primary" onClick={openNewDialog}>
            New course
          </button>
        }
      />

      <ErrorBanner message={pageError} />

      <div style={{ display: 'flex', gap: '12px', marginBottom: '16px' }}>
        <input
          type="search"
          placeholder="Search by course code or title"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ width: '280px' }}
        />
        <select
          aria-label="Filter archived"
          value={archivedFilter}
          onChange={(e) => setArchivedFilter(e.target.value as '' | 'true' | 'false')}
        >
          <option value="">Status: All</option>
          <option value="false">Active only</option>
          <option value="true">Archived only</option>
        </select>
      </div>

      {isLoading ? (
        <p>Loading courses...</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Code</th>
              <th>Title</th>
              <th>Credits</th>
              <th>Department</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {courses.map((course) => (
              <tr key={course.id}>
                <td>{course.code}</td>
                <td>{course.title}</td>
                <td>{course.credits}</td>
                <td>{course.department.name}</td>
                <td>
                  <StatusBadge status={course.archivedAt ? 'archived' : 'active'} />
                </td>
                <td style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => openEditDialog(course)}
                  >
                    Edit
                  </button>
                  {!course.archivedAt && (
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => handleArchive(course)}
                    >
                      Archive
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => handleDelete(course)}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {courses.length === 0 && (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', color: 'var(--muted)' }}>
                  No courses found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      )}

      <Dialog
        open={dialogOpen}
        title={editingCourse ? 'Edit course' : 'New course'}
        onClose={() => setDialogOpen(false)}
      >
        <form onSubmit={handleSave}>
          <ErrorBanner message={formError} />

          <FormField label="Course code">
            <input
              aria-label="Course code"
              type="text"
              required
              maxLength={20}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              style={{ width: '100%' }}
            />
          </FormField>

          <FormField label="Title">
            <input
              aria-label="Title"
              type="text"
              required
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              style={{ width: '100%' }}
            />
          </FormField>

          <FormField label="Credits">
            <input
              aria-label="Credits"
              type="number"
              required
              min={1}
              max={20}
              value={credits}
              onChange={(e) => setCredits(Number(e.target.value))}
              style={{ width: '100%' }}
            />
          </FormField>

          <FormField label="Department">
            <select
              aria-label="Department"
              required
              value={departmentId || departments[0]?.id || ''}
              onChange={(e) => setDepartmentId(e.target.value)}
              style={{ width: '100%' }}
            >
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.code})
                </option>
              ))}
            </select>
          </FormField>

          <DialogActions onCancel={() => setDialogOpen(false)} submitLabel="Save" />
        </form>
      </Dialog>
    </div>
  );
};
