import React, { useEffect, useState } from 'react';
import { Account, useGrantRole, useRevokeRole } from './api';
import { useDepartments } from '../classes/api';
import { RoleType } from '../../shared/api/session';
import { Dialog } from '../../shared/ui/Dialog';
import { DialogActions, ErrorBanner, FormField } from '../../shared/ui/FormField';
import { formatDate, getErrorMessage } from '../../shared/ui/format';

interface RolesDialogProps {
  account: Account | null;
  currentUserId?: string;
  onClose: () => void;
  onUpdated: (fullName: string) => void;
}

/**
 * UI 6 note 6: Roles dialog
 * Tick to grant, untick to revoke; code fields shown only when the profile is missing.
 * Disables revoking the signed-in Admin's own ADMIN role (FR-028).
 */
export const RolesDialog: React.FC<RolesDialogProps> = ({
  account,
  currentUserId,
  onClose,
  onUpdated,
}) => {
  const { data: departments = [] } = useDepartments();
  const grantRoleMutation = useGrantRole();
  const revokeRoleMutation = useRevokeRole();

  const [selectedRoles, setSelectedRoles] = useState<RoleType[]>([]);
  // The roles currently on the server for this account. It advances as grants or
  // revokes succeed, so a retry after a partial failure only sends what is left.
  const [baselineRoles, setBaselineRoles] = useState<RoleType[]>([]);
  const [studentCode, setStudentCode] = useState('');
  const [staffCode, setStaffCode] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Reset only when the account changes. The department default is resolved from
  // `departments[0]` at render/submit time, so the empty `[]` fallback (a new
  // array on every render) must not be a dependency here.
  useEffect(() => {
    if (account) {
      setSelectedRoles([...account.roles]);
      setBaselineRoles([...account.roles]);
      setStudentCode(account.studentCode ?? '');
      setStaffCode(account.staffCode ?? '');
      setDepartmentId(account.department?.id ?? '');
      setError(null);
    }
  }, [account]);

  if (!account) {
    return null;
  }

  const isOwnAccount = Boolean(currentUserId && account.id === currentUserId);
  const isOwnAdminLocked = isOwnAccount && account.roles.includes('ADMIN');
  // Real date the Admin role was granted, not the account creation date.
  const adminGrant = account.roleHistory?.find((h) => h.role === 'ADMIN' && !h.revokedAt);

  const toggleRole = (r: RoleType) => {
    if (r === 'ADMIN' && isOwnAdminLocked) {
      return;
    }
    setSelectedRoles((prev) =>
      prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const toGrant = selectedRoles.filter((r) => !baselineRoles.includes(r));
    const toRevoke = baselineRoles.filter((r) => !selectedRoles.includes(r));

    if (toGrant.includes('STUDENT') && !account.studentCode && !studentCode.trim()) {
      setError('Student code is required when granting the Student role.');
      return;
    }
    if (toGrant.includes('LECTURER') && !account.staffCode && !staffCode.trim()) {
      setError('Staff code is required when granting the Lecturer role.');
      return;
    }

    // Advance the baseline as each call succeeds so that, after a partial
    // failure, pressing Save again resends only the roles still outstanding
    // instead of repeating grants that already went through (which would 409).
    let applied = [...baselineRoles];
    try {
      for (const role of toGrant) {
        await grantRoleMutation.mutateAsync({
          userId: account.id,
          role,
          studentCode: role === 'STUDENT' ? studentCode.trim() : undefined,
          staffCode: role === 'LECTURER' ? staffCode.trim() : undefined,
          departmentId:
            role === 'LECTURER' ? departmentId || departments[0]?.id : undefined,
        });
        applied = [...applied, role];
      }
      for (const role of toRevoke) {
        await revokeRoleMutation.mutateAsync({
          userId: account.id,
          role,
        });
        applied = applied.filter((r) => r !== role);
      }
      setBaselineRoles(applied);
      onUpdated(account.fullName);
      onClose();
    } catch (err) {
      setBaselineRoles(applied);
      setError(getErrorMessage(err, 'Could not update roles.'));
    }
  };

  return (
    <Dialog
      open={Boolean(account)}
      title={`Roles — ${account.fullName}`}
      onClose={onClose}
      width={460}
    >
      <form onSubmit={handleSubmit}>
        <ErrorBanner message={error} />

        <div className="text-xs text-gray-500 font-mono mb-4">{account.email}</div>

        <div className="divide-y divide-gray-100 border border-[#EBE8E3] rounded-xl overflow-hidden mb-4">
          {/* Student row */}
          <label className="px-4 py-3 flex items-center justify-between text-xs bg-white cursor-pointer hover:bg-[#FAF9F7]">
            <span className="inline-flex items-center gap-2.5 font-semibold text-gray-900">
              <input
                type="checkbox"
                checked={selectedRoles.includes('STUDENT')}
                onChange={() => toggleRole('STUDENT')}
                className="w-4 h-4 rounded text-[#79152E]"
              />
              <span>Student</span>
            </span>
            <span className="text-[11px] text-gray-500">
              {account.studentCode
                ? `student code ${account.studentCode}`
                : 'needs a student code'}
            </span>
          </label>

          {/* Lecturer row */}
          <label className="px-4 py-3 flex items-center justify-between text-xs bg-white cursor-pointer hover:bg-[#FAF9F7]">
            <span className="inline-flex items-center gap-2.5 font-semibold text-gray-900">
              <input
                type="checkbox"
                checked={selectedRoles.includes('LECTURER')}
                onChange={() => toggleRole('LECTURER')}
                className="w-4 h-4 rounded text-[#79152E]"
              />
              <span>Lecturer</span>
            </span>
            <span className="text-[11px] text-gray-500">
              {account.staffCode ? `staff code ${account.staffCode}` : 'needs a staff code'}
            </span>
          </label>

          {/* Admin row */}
          <label
            className={`px-4 py-3 flex items-center justify-between text-xs bg-white ${
              isOwnAdminLocked
                ? 'cursor-not-allowed opacity-60'
                : 'cursor-pointer hover:bg-[#FAF9F7]'
            }`}
            title={
              isOwnAdminLocked
                ? 'You cannot revoke your own Admin role.'
                : undefined
            }
          >
            <span className="inline-flex items-center gap-2.5 font-semibold text-gray-900">
              <input
                type="checkbox"
                checked={selectedRoles.includes('ADMIN')}
                disabled={isOwnAdminLocked}
                onChange={() => toggleRole('ADMIN')}
                className="w-4 h-4 rounded text-[#79152E]"
              />
              <span>Admin</span>
            </span>
            <span className="text-[11px] text-gray-500">
              {isOwnAdminLocked
                ? 'own Admin role (cannot revoke)'
                : account.roles.includes('ADMIN')
                  ? adminGrant
                    ? `granted ${formatDate(adminGrant.grantedAt)}`
                    : 'granted'
                  : 'system administration'}
            </span>
          </label>
        </div>

        {/* Conditional code fields when profile is missing */}
        {selectedRoles.includes('STUDENT') && !account.studentCode && (
          <FormField label="Student code (when Student is ticked)">
            <input
              aria-label="Student code for role"
              type="text"
              maxLength={20}
              required
              placeholder="e.g. 20260005"
              value={studentCode}
              onChange={(e) => setStudentCode(e.target.value)}
              style={{ width: '100%' }}
            />
          </FormField>
        )}

        {selectedRoles.includes('LECTURER') && !account.staffCode && (
          <>
            <FormField label="Staff code (when Lecturer is ticked)">
              <input
                aria-label="Staff code for role"
                type="text"
                maxLength={20}
                required
                placeholder="e.g. GV004"
                value={staffCode}
                onChange={(e) => setStaffCode(e.target.value)}
                style={{ width: '100%' }}
              />
            </FormField>
            <FormField label="Department">
              <select
                aria-label="Department for role"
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

        <p className="text-[11px] text-gray-500 italic leading-relaxed">
          Tick to assign, untick to revoke. The change takes effect on the user&apos;s next
          request and is recorded with who and when.
        </p>

        <DialogActions
          onCancel={onClose}
          submitLabel="Save"
          submitDisabled={grantRoleMutation.isPending || revokeRoleMutation.isPending}
        />
      </form>
    </Dialog>
  );
};
