import React, { useState } from 'react';
import { useAccounts, useCreateAccount, useToggleAccountStatus } from './api';
import { useDepartments } from '../classes/api';
import { RoleType } from '../../shared/api/session';
import { StatusBadge } from '../../shared/ui/StatusBadge';
import { Dialog } from '../../shared/ui/Dialog';
import { DialogActions, ErrorBanner, FormField } from '../../shared/ui/FormField';
import { PageHeader } from '../../shared/ui/PageHeader';
import { getErrorMessage } from '../../shared/ui/format';

export const AccountsPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const { data: accounts = [], isLoading } = useAccounts({
    search,
    role: roleFilter,
    status: statusFilter,
  });
  const { data: departments = [] } = useDepartments();

  const createMutation = useCreateAccount();
  const toggleStatusMutation = useToggleAccountStatus();

  const [createOpen, setCreateOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [roles, setRoles] = useState<RoleType[]>(['STUDENT']);
  const [studentCode, setStudentCode] = useState('');
  const [staffCode, setStaffCode] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);

  const toggleRoleSelection = (r: RoleType) => {
    setRoles((prev) => (prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    try {
      await createMutation.mutateAsync({
        email,
        fullName,
        roles,
        ...(roles.includes('STUDENT') ? { studentCode } : {}),
        ...(roles.includes('LECTURER')
          ? { staffCode, departmentId: departmentId || departments[0]?.id }
          : {}),
        ...(temporaryPassword ? { temporaryPassword } : {}),
      });
      setCreateOpen(false);
    } catch (err) {
      setCreateError(getErrorMessage(err, 'Could not create account.'));
    }
  };

  return (
    <div>
      <PageHeader
        breadcrumb="Administration / Accounts"
        title="Accounts"
        actions={
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              setEmail('');
              setFullName('');
              setRoles(['STUDENT']);
              setStudentCode('');
              setStaffCode('');
              setTemporaryPassword('');
              setCreateError(null);
              setCreateOpen(true);
            }}
          >
            Create account
          </button>
        }
      />

      <div style={{ display: 'flex', gap: '12px', marginBottom: '16px' }}>
        <input
          type="search"
          placeholder="Search name, e-mail or code"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ width: '260px' }}
        />
        <select
          aria-label="Filter role"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
        >
          <option value="">Role: All</option>
          <option value="STUDENT">Student</option>
          <option value="LECTURER">Lecturer</option>
          <option value="ADMIN">Admin</option>
        </select>
        <select
          aria-label="Filter status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">Status: All</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      {isLoading ? (
        <p>Loading accounts...</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Full name</th>
              <th>E-mail</th>
              <th>Roles</th>
              <th>Code</th>
              <th>Sign-in</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {accounts.map((acc) => (
              <tr key={acc.id}>
                <td>{acc.fullName}</td>
                <td>{acc.email}</td>
                <td>{acc.roles.join(', ')}</td>
                <td>{acc.studentCode ?? acc.staffCode ?? '—'}</td>
                <td>{acc.signInMethod === 'local' ? 'Local' : 'Microsoft'}</td>
                <td>
                  <StatusBadge status={acc.status} />
                </td>
                <td>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() =>
                      toggleStatusMutation.mutate({
                        id: acc.id,
                        suspend: acc.status === 'active',
                      })
                    }
                  >
                    {acc.status === 'active' ? 'Suspend' : 'Reactivate'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <Dialog open={createOpen} title="Create account" onClose={() => setCreateOpen(false)}>
        <form onSubmit={handleCreate}>
          <ErrorBanner message={createError} />

          <FormField label="E-mail">
            <input
              aria-label="E-mail"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              style={{ width: '100%' }}
            />
          </FormField>

          <FormField label="Full name">
            <input
              aria-label="Full name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              style={{ width: '100%' }}
            />
          </FormField>

          <FormField label="Roles">
            <div style={{ display: 'flex', gap: '12px' }}>
              {(['STUDENT', 'LECTURER', 'ADMIN'] as RoleType[]).map((r) => (
                <label key={r} style={{ fontSize: '12px' }}>
                  <input
                    type="checkbox"
                    checked={roles.includes(r)}
                    onChange={() => toggleRoleSelection(r)}
                  />{' '}
                  {r}
                </label>
              ))}
            </div>
          </FormField>

          {roles.includes('STUDENT') && (
            <FormField label="Student code">
              <input
                aria-label="Student code"
                type="text"
                required
                value={studentCode}
                onChange={(e) => setStudentCode(e.target.value)}
                style={{ width: '100%' }}
              />
            </FormField>
          )}

          {roles.includes('LECTURER') && (
            <>
              <FormField label="Staff code">
                <input
                  aria-label="Staff code"
                  type="text"
                  required
                  value={staffCode}
                  onChange={(e) => setStaffCode(e.target.value)}
                  style={{ width: '100%' }}
                />
              </FormField>
              <FormField label="Department">
                <select
                  aria-label="Department"
                  value={departmentId || departments[0]?.id || ''}
                  onChange={(e) => setDepartmentId(e.target.value)}
                  style={{ width: '100%' }}
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </FormField>
            </>
          )}

          {roles.includes('ADMIN') && (
            <FormField label="Temporary password">
              <input
                aria-label="Temporary password"
                type="password"
                required
                minLength={10}
                value={temporaryPassword}
                onChange={(e) => setTemporaryPassword(e.target.value)}
                style={{ width: '100%' }}
              />
            </FormField>
          )}

          <DialogActions onCancel={() => setCreateOpen(false)} submitLabel="Create" />
        </form>
      </Dialog>
    </div>
  );
};

