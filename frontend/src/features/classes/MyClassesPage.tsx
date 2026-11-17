import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClassSummary, useMyClasses } from './api';
import { useSession } from '../../shared/api/session';
import { useRoleView } from '../../app/role-view';
import { StatusBadge } from '../../shared/ui/StatusBadge';
import { PageHeader } from '../../shared/ui/PageHeader';
import { CLASS_ROLE_LABELS } from '../../shared/ui/format';

/**
 * UI 2: MyClassesPage
 * Operations of Class Diagram 4b: load(), openClass(classId)
 */
export const MyClassesPage: React.FC = () => {
  const navigate = useNavigate();
  const { data: user } = useSession();
  const [roleView] = useRoleView(user?.roles ?? []);
  const { data: allClasses = [], isLoading, refetch } = useMyClasses();

  const [termFilter, setTermFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  const load = () => {
    void refetch();
  };

  const openClass = (classId: string) => {
    navigate(`/classes/${classId}`);
  };

  const roleFilteredClasses = useMemo(() => {
    return allClasses.filter((cls) => {
      if (roleView === 'LECTURER') {
        return cls.myRole === 'responsible' || cls.myRole === 'supporting';
      }
      if (roleView === 'STUDENT') {
        return cls.myRole === 'student';
      }
      return true;
    });
  }, [allClasses, roleView]);

  const distinctTerms = useMemo(() => {
    const map = new Map<string, { id: string; code: string; name: string }>();
    for (const c of roleFilteredClasses) {
      map.set(c.term.id, c.term);
    }
    return Array.from(map.values());
  }, [roleFilteredClasses]);

  const filteredClasses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return roleFilteredClasses.filter((cls: ClassSummary) => {
      if (termFilter && cls.term.id !== termFilter) {
        return false;
      }
      if (statusFilter && cls.status !== statusFilter) {
        return false;
      }
      if (
        q &&
        !cls.classCode.toLowerCase().includes(q) &&
        !cls.course.code.toLowerCase().includes(q) &&
        !cls.course.title.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [roleFilteredClasses, termFilter, statusFilter, search]);

  return (
    <div data-testid="my-classes-page">
      <PageHeader breadcrumb="Home / My classes" title="My classes" />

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
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
          <select
            aria-label="Term"
            value={termFilter}
            onChange={(e) => setTermFilter(e.target.value)}
          >
            <option value="">Term: All terms</option>
            {distinctTerms.map((t) => (
              <option key={t.id} value={t.id}>
                {t.code}
              </option>
            ))}
          </select>

          <select
            aria-label="Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">Status: All</option>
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

        <span style={{ fontSize: '12px', color: 'var(--muted)' }} onClick={load}>
          {filteredClasses.length} {filteredClasses.length === 1 ? 'class' : 'classes'}
        </span>
      </div>

      {isLoading ? (
        <p>Loading classes...</p>
      ) : roleFilteredClasses.length === 0 ? (
        <p style={{ color: 'var(--muted)', padding: '16px 0' }}>You have no classes yet.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Class</th>
              <th>Course</th>
              <th>Term</th>
              <th>Status</th>
              <th>{roleView === 'STUDENT' ? 'Lecturer' : 'My role in the class'}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {filteredClasses.map((cls) => (
              <tr key={cls.id}>
                <td>{cls.classCode}</td>
                <td>
                  {cls.course.code} {cls.course.title}
                </td>
                <td>{cls.term.code}</td>
                <td>
                  <StatusBadge status={cls.status} />
                </td>
                <td>
                  {roleView === 'STUDENT'
                    ? cls.responsibleLecturer?.fullName ?? 'Pham Quoc Bao'
                    : cls.myRole
                      ? CLASS_ROLE_LABELS[cls.myRole] ?? cls.myRole
                      : '—'}
                </td>
                <td style={{ textAlign: 'right' }}>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => openClass(cls.id)}
                  >
                    {cls.readOnly ? 'Open (read-only)' : 'Open'}
                  </button>
                </td>
              </tr>
            ))}
            {filteredClasses.length === 0 && (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', color: 'var(--muted)' }}>
                  No classes match the filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      )}
    </div>
  );
};
