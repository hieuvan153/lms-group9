import React, { useMemo, useState } from 'react';
import {
  Account,
  useAccounts,
  useCreateAccount,
  useGrantRole,
  useReactivateAccount,
  useResetPassword,
  useRevokeRole,
  useSuspendAccount,
} from './api';
import { useDepartments } from '../classes/api';
import { RoleType, useSession } from '../../shared/api/session';
import { useRoleView } from '../../app/role-view';
import { NotAllowedPage } from '../../app/NotAllowedPage';
import { StatusBadge } from '../../shared/ui/StatusBadge';
import { Dialog } from '../../shared/ui/Dialog';
import { DialogActions, ErrorBanner, FormField } from '../../shared/ui/FormField';
import { formatDate, getErrorMessage, SYSTEM_ROLE_LABELS } from '../../shared/ui/format';
import { Plus, KeyRound, Search } from 'lucide-react';

function RoleBadge({ role }: { role: RoleType }) {
  const styles: Record<RoleType, string> = {
    STUDENT: 'bg-[#DBEAFE] text-[#1D4E89]',
    LECTURER: 'bg-[#EDE9FE] text-[#6D28D9]',
    ADMIN: 'bg-[#FAEDEF] text-[#79152E]',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
        styles[role] ?? 'bg-gray-100 text-gray-700'
      }`}
    >
      {SYSTEM_ROLE_LABELS[role] ?? role}
    </span>
  );
}

/**
 * UI 6: AccountsPage (/accounts)
 * Serves US-7.4 (create account, suspend/reactivate, reset temporary password, grant/revoke roles)
 * and US-7.2 (temporary password must be changed on next sign-in).
 */
export const AccountsPage: React.FC = () => {
  const { data: user } = useSession();
  const [roleView] = useRoleView(user?.roles ?? []);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'' | RoleType>('');
  const [statusFilter, setStatusFilter] = useState<'' | 'active' | 'suspended'>('');
  const [pageError, setPageError] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  const { data: accounts = [], isLoading } = useAccounts({
    search: search.trim() || undefined,
    role: roleFilter || undefined,
    status: statusFilter || undefined,
  });
  const { data: departments = [] } = useDepartments();

  const createMutation = useCreateAccount();
  const suspendMutation = useSuspendAccount();
  const reactivateMutation = useReactivateAccount();
  const resetPasswordMutation = useResetPassword();
  const grantRoleMutation = useGrantRole();
  const revokeRoleMutation = useRevokeRole();

  // Dialog 1: Create account (UI 6 note 5)
  const [createOpen, setCreateOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [roles, setRoles] = useState<RoleType[]>(['STUDENT']);
  const [studentCode, setStudentCode] = useState('');
  const [staffCode, setStaffCode] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);

  // Dialog 2: Roles management (UI 6 note 6)
  const [rolesTarget, setRolesTarget] = useState<Account | null>(null);
  const [selectedRoles, setSelectedRoles] = useState<RoleType[]>([]);
  const [roleStudentCode, setRoleStudentCode] = useState('');
  const [roleStaffCode, setRoleStaffCode] = useState('');
  const [roleDepartmentId, setRoleDepartmentId] = useState('');
  const [rolesError, setRolesError] = useState<string | null>(null);

  // Dialog 3: Reset temporary password (UI 6 note 7)
  const [resetTarget, setResetTarget] = useState<Account | null>(null);
  const [newTempPassword, setNewTempPassword] = useState('');
  const [resetError, setResetError] = useState<string | null>(null);

  // Dialog 4: Suspend confirmation (UI 6 note 8)
  const [suspendTarget, setSuspendTarget] = useState<Account | null>(null);
  const [suspendError, setSuspendError] = useState<string | null>(null);

  // Strictly enforce Admin role view
  if (roleView && roleView !== 'ADMIN') {
    return <NotAllowedPage />;
  }

  const totalCount = accounts.length;
  const activeCount = useMemo(
    () => accounts.filter((a) => a.status === 'active').length,
    [accounts],
  );
  const suspendedCount = useMemo(
    () => accounts.filter((a) => a.status === 'suspended').length,
    [accounts],
  );

  const toggleCreateRole = (r: RoleType) => {
    setRoles((prev) => (prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]));
  };

  const toggleDialogRole = (r: RoleType) => {
    setSelectedRoles((prev) =>
      prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r],
    );
  };

  const openCreateDialog = () => {
    setEmail('');
    setFullName('');
    setRoles(['STUDENT']);
    setStudentCode('');
    setStaffCode('');
    setDepartmentId(departments[0]?.id ?? '');
    setTemporaryPassword('');
    setCreateError(null);
    setCreateOpen(true);
  };

  const openRolesDialog = (acc: Account) => {
    setRolesTarget(acc);
    setSelectedRoles([...acc.roles]);
    setRoleStudentCode(acc.studentCode ?? '');
    setRoleStaffCode(acc.staffCode ?? '');
    setRoleDepartmentId(acc.department?.id ?? departments[0]?.id ?? '');
    setRolesError(null);
  };

  const openResetPasswordDialog = (acc: Account) => {
    setResetTarget(acc);
    setNewTempPassword('');
    setResetError(null);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);

    if (roles.length === 0) {
      setCreateError('Select at least one role.');
      return;
    }
    if (roles.includes('STUDENT') && !studentCode.trim()) {
      setCreateError('Student code is required for the Student role.');
      return;
    }
    if (roles.includes('LECTURER') && !staffCode.trim()) {
      setCreateError('Staff code is required for the Lecturer role.');
      return;
    }
    if (roles.includes('ADMIN') && temporaryPassword.length < 10) {
      setCreateError('Temporary password (at least 10 characters) is required for Admin.');
      return;
    }
    if (temporaryPassword && temporaryPassword.length < 10) {
      setCreateError('Temporary password must be at least 10 characters.');
      return;
    }

    try {
      await createMutation.mutateAsync({
        email: email.trim().toLowerCase(),
        fullName: fullName.trim(),
        roles,
        ...(roles.includes('STUDENT') ? { studentCode: studentCode.trim() } : {}),
        ...(roles.includes('LECTURER')
          ? {
              staffCode: staffCode.trim(),
              departmentId: departmentId || departments[0]?.id,
            }
          : {}),
        ...(temporaryPassword ? { temporaryPassword } : {}),
      });
      setCreateOpen(false);
      setSuccessBanner(`Account "${fullName.trim()}" created.`);
    } catch (err) {
      setCreateError(getErrorMessage(err, 'Could not create account.'));
    }
  };

  const handleRolesSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rolesTarget) return;
    setRolesError(null);

    const original = rolesTarget.roles;
    const toGrant = selectedRoles.filter((r) => !original.includes(r));
    const toRevoke = original.filter((r) => !selectedRoles.includes(r));

    if (
      toGrant.includes('STUDENT') &&
      !rolesTarget.studentCode &&
      !roleStudentCode.trim()
    ) {
      setRolesError('Student code is required when granting the Student role.');
      return;
    }
    if (
      toGrant.includes('LECTURER') &&
      !rolesTarget.staffCode &&
      !roleStaffCode.trim()
    ) {
      setRolesError('Staff code is required when granting the Lecturer role.');
      return;
    }

    try {
      for (const role of toGrant) {
        await grantRoleMutation.mutateAsync({
          userId: rolesTarget.id,
          role,
          studentCode: role === 'STUDENT' ? roleStudentCode.trim() : undefined,
          staffCode: role === 'LECTURER' ? roleStaffCode.trim() : undefined,
          departmentId:
            role === 'LECTURER' ? roleDepartmentId || departments[0]?.id : undefined,
        });
      }
      for (const role of toRevoke) {
        await revokeRoleMutation.mutateAsync({
          userId: rolesTarget.id,
          role,
        });
      }
      setRolesTarget(null);
      setSuccessBanner(`Roles updated for ${rolesTarget.fullName}.`);
    } catch (err) {
      setRolesError(getErrorMessage(err, 'Could not update roles.'));
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setResetError(null);

    if (newTempPassword.length < 10) {
      setResetError('Temporary password must be at least 10 characters.');
      return;
    }

    try {
      await resetPasswordMutation.mutateAsync({
        userId: resetTarget.id,
        temporaryPassword: newTempPassword,
      });
      setResetTarget(null);
      setSuccessBanner(
        `Temporary password set for ${resetTarget.fullName}. They must change it at next sign-in.`,
      );
    } catch (err) {
      setResetError(getErrorMessage(err, 'Could not reset temporary password.'));
    }
  };

  const handleConfirmSuspend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!suspendTarget) return;
    setSuspendError(null);

    try {
      await suspendMutation.mutateAsync(suspendTarget.id);
      setSuspendTarget(null);
      setSuccessBanner(`Account "${suspendTarget.fullName}" suspended.`);
    } catch (err) {
      setSuspendError(getErrorMessage(err, 'Could not suspend account.'));
    }
  };

  const handleReactivate = async (acc: Account) => {
    setPageError(null);
    try {
      await reactivateMutation.mutateAsync(acc.id);
      setSuccessBanner(`Account "${acc.fullName}" reactivated.`);
    } catch (err) {
      setPageError(getErrorMessage(err, 'Could not reactivate account.'));
    }
  };

  const getAvatarEmoji = (acc: Account, idx: number) => {
    if (acc.roles.includes('ADMIN')) return '🛡️';
    if (acc.roles.includes('LECTURER')) return '👩‍🏫';
    const studentAvatars = ['👨🏻‍🎓', '👩🏼‍🎓', '👩🏻‍💻', '👨🏽‍🎓'];
    return studentAvatars[idx % studentAvatars.length];
  };

  const getAvatarBg = (acc: Account) => {
    if (acc.roles.includes('ADMIN')) return 'bg-[#FAEDEF] border-[#F4D9DF]';
    if (acc.roles.includes('LECTURER')) return 'bg-[#EDE9FE] border-[#DDD6FE]';
    return 'bg-[#DBEAFE] border-[#BFDBFE]';
  };

  return (
    <div data-testid="accounts-page" className="w-full">
      <ErrorBanner message={pageError} />

      {successBanner && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-[#DBF5E7] border border-[#009D57]/25 text-[#009D57] text-xs font-semibold flex items-center justify-between">
          <span>● {successBanner}</span>
          <button
            type="button"
            onClick={() => setSuccessBanner(null)}
            className="text-[#009D57] hover:opacity-75 font-bold cursor-pointer"
          >
            ×
          </button>
        </div>
      )}

      {/* Hero Banner Card matching UI 2 & UI 6 */}
      <div className="bg-[#FAEDEF] border border-[#F4D9DF] rounded-2xl p-6 sm:p-7 relative overflow-hidden mb-6 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-xs">
        <div className="max-w-xl z-10">
          <div className="text-xs font-semibold text-[#79152E] mb-1">
            Administration · Identity &amp; Access Control
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight mb-2">
            User accounts
          </h1>
          <p className="text-xs sm:text-sm text-gray-600 leading-relaxed mb-4">
            Create accounts, assign or revoke system roles, reset temporary local passwords, and
            suspend or reactivate access.
          </p>

          {/* Note 2: Create account is the primary action of the page */}
          <button
            type="button"
            onClick={openCreateDialog}
            className="inline-flex items-center gap-2 bg-[#79152E] hover:bg-[#621024] text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create account</span>
          </button>
        </div>

        {/* Floating Avatar Community Illustration */}
        <div className="flex-shrink-0 flex items-center justify-end">
          <div className="bg-white/85 backdrop-blur-xs border border-white/70 rounded-2xl p-4 shadow-sm min-w-[220px]">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div>
                <div className="text-xs font-bold text-gray-900">Access control</div>
                <div className="text-[11px] text-gray-500">{totalCount} directory users</div>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-[#DBF5E7] text-[#009D57] text-[10px] font-bold">
                RBAC
              </span>
            </div>
            <div className="flex items-center gap-2 pt-3 justify-center">
              <div
                className="w-8 h-8 rounded-full bg-[#FAEDEF] border-2 border-white flex items-center justify-center text-xs shadow-xs"
                title="Admin"
              >
                🛡️
              </div>
              <div
                className="w-8 h-8 rounded-full bg-[#EDE9FE] border-2 border-white flex items-center justify-center text-xs shadow-xs"
                title="Lecturer"
              >
                👩‍🏫
              </div>
              <div
                className="w-8 h-8 rounded-full bg-[#DBEAFE] border-2 border-white flex items-center justify-center text-xs shadow-xs"
                title="Student"
              >
                👨🏻‍🎓
              </div>
              <div
                className="w-8 h-8 rounded-full bg-[#DBF5E7] border-2 border-white flex items-center justify-center text-xs shadow-xs"
                title="Student"
              >
                👩🏼‍🎓
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3 Metric Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-white border border-[#EBE8E3] rounded-2xl p-4 flex items-center gap-3.5 shadow-xs">
          <span className="text-2xl font-black text-[#79152E]">{totalCount}</span>
          <span className="text-xs text-gray-700 font-semibold">Total accounts</span>
        </div>
        <div className="bg-white border border-[#EBE8E3] rounded-2xl p-4 flex items-center gap-3.5 shadow-xs">
          <span className="text-2xl font-black text-[#009D57]">{activeCount}</span>
          <span className="text-xs text-gray-700 font-semibold">Active</span>
        </div>
        <div className="bg-white border border-[#EBE8E3] rounded-2xl p-4 flex items-center gap-3.5 shadow-xs">
          <span className="text-2xl font-black text-[#B45309]">{suspendedCount}</span>
          <span className="text-xs text-gray-700 font-semibold">Suspended</span>
        </div>
      </div>

      {/* Toolbar: Search, Role filter, Status filter, + Create account (UI 6 notes 1 & 2) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3 flex-wrap flex-1">
          {/* Search box */}
          <div className="relative min-w-[250px] flex-1 sm:max-w-xs">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
              <Search className="w-4 h-4" />
            </div>
            <input
              type="search"
              placeholder="Search name, e-mail or code"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-gray-200 rounded-xl focus:border-[#79152E] shadow-xs"
            />
          </div>

          {/* Role filter */}
          <div className="relative">
            <select
              aria-label="Role"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as '' | RoleType)}
              className="appearance-none bg-white border border-gray-200 rounded-xl px-3 py-2 pr-8 text-xs font-medium text-gray-700 shadow-xs cursor-pointer focus:border-[#79152E]"
            >
              <option value="">Role: All</option>
              <option value="STUDENT">Role: Student</option>
              <option value="LECTURER">Role: Lecturer</option>
              <option value="ADMIN">Role: Admin</option>
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-gray-500 text-xs">
              ▾
            </div>
          </div>

          {/* Status filter */}
          <div className="relative">
            <select
              aria-label="Status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as '' | 'active' | 'suspended')}
              className="appearance-none bg-white border border-gray-200 rounded-xl px-3 py-2 pr-8 text-xs font-medium text-gray-700 shadow-xs cursor-pointer focus:border-[#79152E]"
            >
              <option value="">Status: All</option>
              <option value="active">Status: Active</option>
              <option value="suspended">Status: Suspended</option>
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-gray-500 text-xs">
              ▾
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateDialog}
          className="inline-flex items-center gap-1.5 bg-[#79152E] hover:bg-[#621024] text-white px-4 py-2 rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Create account</span>
        </button>
      </div>

      {/* Users Table Card (UI 6 notes 3 & 4) */}
      <div className="bg-white rounded-2xl border border-[#EBE8E3] shadow-xs overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-xs text-gray-500">Loading accounts...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#F1ECEE] text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                  <th className="py-3 px-4 font-semibold">Full name</th>
                  <th className="py-3 px-3 font-semibold">E-mail</th>
                  <th className="py-3 px-3 font-semibold">Roles</th>
                  <th className="py-3 px-3 font-semibold">Code</th>
                  <th className="py-3 px-3 font-semibold">Sign-in</th>
                  <th className="py-3 px-3 font-semibold whitespace-nowrap">
                    Status
                  </th>
                  <th className="py-3 px-4 text-right font-semibold whitespace-nowrap">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F6F4F0] text-xs">
                {accounts.map((acc, idx) => {
                  const codeDisplay = acc.studentCode ?? acc.staffCode ?? '—';

                  return (
                    <tr key={acc.id} className="hover:bg-[#FCFBF9] transition-colors">
                      {/* Full name + Avatar */}
                      <td className="py-3 px-4 font-semibold text-gray-900 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <div
                            className={`w-7 h-7 rounded-full border flex items-center justify-center text-xs flex-shrink-0 ${getAvatarBg(
                              acc,
                            )}`}
                          >
                            {getAvatarEmoji(acc, idx)}
                          </div>
                          <div>
                            <div>{acc.fullName}</div>
                            {acc.department && acc.roles.includes('LECTURER') && (
                              <div className="text-[10px] text-gray-400 font-normal">
                                {acc.department.name}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* E-mail */}
                      <td className="py-3 px-3 text-gray-600 font-mono text-[11px] whitespace-nowrap">
                        {acc.email}
                      </td>

                      {/* Roles */}
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1 flex-wrap">
                          {acc.roles.length > 0 ? (
                            acc.roles.map((r) => <RoleBadge key={r} role={r} />)
                          ) : (
                            <span className="text-gray-400 italic">No role</span>
                          )}
                        </div>
                      </td>

                      {/* Student or Staff code */}
                      <td className="py-3 px-3 font-mono font-semibold text-gray-800 whitespace-nowrap">
                        {codeDisplay}
                      </td>

                      {/* Sign-in method (Microsoft or Local) */}
                      <td className="py-3 px-3 text-gray-700 whitespace-nowrap">
                        {acc.signInMethod === 'local' ? (
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <KeyRound className="w-3.5 h-3.5 text-[#79152E]" />
                            <span>Local</span>
                            {acc.mustChangePassword && (
                              <span
                                className="px-1.5 py-0.5 rounded bg-[#FEF3E2] text-[#B45309] text-[10px] font-semibold"
                                title="Temporary password — must change at next sign-in"
                              >
                                Temp
                              </span>
                            )}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <span
                              className="inline-grid grid-cols-2 grid-rows-2 w-3 h-3 gap-[1px]"
                              aria-hidden="true"
                            >
                              <span className="bg-[#f25022] block" />
                              <span className="bg-[#7fba00] block" />
                              <span className="bg-[#00a4ef] block" />
                              <span className="bg-[#ffb900] block" />
                            </span>
                            <span>Microsoft</span>
                          </span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <StatusBadge status={acc.status} />
                      </td>

                      {/* 3 Row Actions: Roles, Reset password, Suspend / Reactivate */}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 justify-end flex-nowrap">
                          <button
                            type="button"
                            onClick={() => openRolesDialog(acc)}
                            className="px-2.5 py-1 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer"
                          >
                            Roles
                          </button>

                          <button
                            type="button"
                            onClick={() => openResetPasswordDialog(acc)}
                            className="px-2.5 py-1 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer"
                          >
                            Reset password
                          </button>

                          {acc.status === 'active' ? (
                            <button
                              type="button"
                              onClick={() => {
                                setSuspendError(null);
                                setSuspendTarget(acc);
                              }}
                              className="px-2.5 py-1 text-xs font-semibold text-[#BA5974] bg-white border border-[#F4D9DF] rounded-lg hover:bg-[#FFDCE4]/50 transition-colors cursor-pointer"
                            >
                              Suspend
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleReactivate(acc)}
                              className="px-2.5 py-1 text-xs font-semibold text-[#009D57] bg-white border border-[#009D57]/30 rounded-lg hover:bg-[#DBF5E7]/50 transition-colors cursor-pointer"
                            >
                              Reactivate
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {accounts.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-gray-400 text-xs">
                      No accounts match the search and filter criteria.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Footer counter */}
        <div className="px-5 py-3 border-t border-[#F1ECEE] flex items-center justify-between text-[11px] text-gray-400 font-medium">
          <span>
            Showing {accounts.length} of {accounts.length} accounts
          </span>
          <span>Changes to roles or status apply on the user&apos;s next request</span>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* DIALOG 1: Create Account (UI 6 note 5)                                */}
      {/* ===================================================================== */}
      <Dialog
        open={createOpen}
        title="Create account"
        onClose={() => setCreateOpen(false)}
        width={480}
      >
        <form onSubmit={handleCreateSubmit}>
          <ErrorBanner message={createError} />

          <FormField label="E-mail">
            <input
              aria-label="E-mail"
              type="email"
              required
              placeholder="new.student@sis.hust.edu.vn"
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
              placeholder="Do Thanh Lam"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              style={{ width: '100%' }}
            />
          </FormField>

          <FormField label="Roles (one or more)">
            <div className="flex items-center gap-5 py-1 text-xs">
              {(['STUDENT', 'LECTURER', 'ADMIN'] as RoleType[]).map((r) => (
                <label
                  key={r}
                  className="inline-flex items-center gap-2 cursor-pointer font-medium text-gray-800"
                >
                  <input
                    type="checkbox"
                    checked={roles.includes(r)}
                    onChange={() => toggleCreateRole(r)}
                    className="w-4 h-4 rounded text-[#79152E]"
                  />
                  <span>{SYSTEM_ROLE_LABELS[r]}</span>
                </label>
              ))}
            </div>
          </FormField>

          <div className="grid grid-cols-2 gap-3">
            <FormField
              label={
                roles.includes('STUDENT') ? 'Student code (required)' : 'Student code'
              }
            >
              <input
                aria-label="Student code"
                type="text"
                disabled={!roles.includes('STUDENT')}
                required={roles.includes('STUDENT')}
                placeholder={roles.includes('STUDENT') ? 'e.g. 20215099' : 'Student role only'}
                value={studentCode}
                onChange={(e) => setStudentCode(e.target.value)}
                style={{ width: '100%' }}
              />
            </FormField>

            <FormField
              label={roles.includes('LECTURER') ? 'Staff code (required)' : 'Staff code'}
            >
              <input
                aria-label="Staff code"
                type="text"
                disabled={!roles.includes('LECTURER')}
                required={roles.includes('LECTURER')}
                placeholder={roles.includes('LECTURER') ? 'e.g. GV0415' : 'Lecturer role only'}
                value={staffCode}
                onChange={(e) => setStaffCode(e.target.value)}
                style={{ width: '100%' }}
              />
            </FormField>
          </div>

          {roles.includes('LECTURER') && (
            <FormField label="Department (required for Lecturer)">
              <select
                aria-label="Department"
                value={departmentId || departments[0]?.id || ''}
                onChange={(e) => setDepartmentId(e.target.value)}
                style={{ width: '100%' }}
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.code} — {d.name}
                  </option>
                ))}
              </select>
            </FormField>
          )}

          <FormField
            label={
              roles.includes('ADMIN')
                ? 'Temporary password (required for Admin)'
                : 'Temporary password (optional, for test accounts)'
            }
            hint="At least 10 characters. User must set a new password at first sign-in."
          >
            <input
              aria-label="Temporary password"
              type="password"
              required={roles.includes('ADMIN')}
              minLength={10}
              placeholder="••••••••••••"
              value={temporaryPassword}
              onChange={(e) => setTemporaryPassword(e.target.value)}
              style={{ width: '100%' }}
            />
          </FormField>

          <DialogActions
            onCancel={() => setCreateOpen(false)}
            submitLabel="Create"
            submitDisabled={createMutation.isPending}
          />
        </form>
      </Dialog>

      {/* ===================================================================== */}
      {/* DIALOG 2: Roles Dialog (UI 6 note 6)                                  */}
      {/* ===================================================================== */}
      <Dialog
        open={Boolean(rolesTarget)}
        title={rolesTarget ? `Roles — ${rolesTarget.fullName}` : 'Roles'}
        onClose={() => setRolesTarget(null)}
        width={460}
      >
        {rolesTarget && (
          <form onSubmit={handleRolesSubmit}>
            <ErrorBanner message={rolesError} />

            <div className="text-xs text-gray-500 font-mono mb-4">
              {rolesTarget.email}
            </div>

            <div className="divide-y divide-gray-100 border border-[#EBE8E3] rounded-xl overflow-hidden mb-4">
              {/* Student row */}
              <label className="px-4 py-3 flex items-center justify-between text-xs bg-white cursor-pointer hover:bg-[#FAF9F7]">
                <span className="inline-flex items-center gap-2.5 font-semibold text-gray-900">
                  <input
                    type="checkbox"
                    checked={selectedRoles.includes('STUDENT')}
                    onChange={() => toggleDialogRole('STUDENT')}
                    className="w-4 h-4 rounded text-[#79152E]"
                  />
                  <span>Student</span>
                </span>
                <span className="text-[11px] text-gray-500">
                  {rolesTarget.studentCode
                    ? `student code ${rolesTarget.studentCode}`
                    : 'needs a student code'}
                </span>
              </label>

              {/* Lecturer row */}
              <label className="px-4 py-3 flex items-center justify-between text-xs bg-white cursor-pointer hover:bg-[#FAF9F7]">
                <span className="inline-flex items-center gap-2.5 font-semibold text-gray-900">
                  <input
                    type="checkbox"
                    checked={selectedRoles.includes('LECTURER')}
                    onChange={() => toggleDialogRole('LECTURER')}
                    className="w-4 h-4 rounded text-[#79152E]"
                  />
                  <span>Lecturer</span>
                </span>
                <span className="text-[11px] text-gray-500">
                  {rolesTarget.staffCode
                    ? `staff code ${rolesTarget.staffCode}`
                    : 'needs a staff code'}
                </span>
              </label>

              {/* Admin row */}
              <label className="px-4 py-3 flex items-center justify-between text-xs bg-white cursor-pointer hover:bg-[#FAF9F7]">
                <span className="inline-flex items-center gap-2.5 font-semibold text-gray-900">
                  <input
                    type="checkbox"
                    checked={selectedRoles.includes('ADMIN')}
                    onChange={() => toggleDialogRole('ADMIN')}
                    className="w-4 h-4 rounded text-[#79152E]"
                  />
                  <span>Admin</span>
                </span>
                <span className="text-[11px] text-gray-500">
                  {rolesTarget.roles.includes('ADMIN')
                    ? `granted ${formatDate(rolesTarget.createdAt)}`
                    : 'system administration'}
                </span>
              </label>
            </div>

            {/* Conditional code fields when profile is missing */}
            {selectedRoles.includes('STUDENT') && !rolesTarget.studentCode && (
              <FormField label="Student code (when Student is ticked)">
                <input
                  aria-label="Student code for role"
                  type="text"
                  required
                  placeholder="e.g. 20215099"
                  value={roleStudentCode}
                  onChange={(e) => setRoleStudentCode(e.target.value)}
                  style={{ width: '100%' }}
                />
              </FormField>
            )}

            {selectedRoles.includes('LECTURER') && !rolesTarget.staffCode && (
              <>
                <FormField label="Staff code (when Lecturer is ticked)">
                  <input
                    aria-label="Staff code for role"
                    type="text"
                    required
                    placeholder="e.g. GV0420"
                    value={roleStaffCode}
                    onChange={(e) => setRoleStaffCode(e.target.value)}
                    style={{ width: '100%' }}
                  />
                </FormField>
                <FormField label="Department">
                  <select
                    aria-label="Department for role"
                    value={roleDepartmentId || departments[0]?.id || ''}
                    onChange={(e) => setRoleDepartmentId(e.target.value)}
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
              Tick to assign, untick to revoke. The change applies on the user&apos;s next
              request and is recorded with who and when.
            </p>

            <DialogActions
              onCancel={() => setRolesTarget(null)}
              submitLabel="Save"
              submitDisabled={
                grantRoleMutation.isPending || revokeRoleMutation.isPending
              }
            />
          </form>
        )}
      </Dialog>

      {/* ===================================================================== */}
      {/* DIALOG 3: Reset Temporary Password (UI 6 note 7)                      */}
      {/* ===================================================================== */}
      <Dialog
        open={Boolean(resetTarget)}
        title="Reset temporary password"
        onClose={() => setResetTarget(null)}
        width={440}
      >
        {resetTarget && (
          <form onSubmit={handleResetPasswordSubmit}>
            <ErrorBanner message={resetError} />

            <div className="mb-3">
              <div className="text-sm font-bold text-gray-900">
                {resetTarget.fullName} · {resetTarget.signInMethod} sign-in
              </div>
              <div className="text-xs text-gray-500 font-mono">{resetTarget.email}</div>
            </div>

            <FormField
              label="New temporary password"
              hint="The user must set a new password at next sign-in. Existing passwords are never displayed."
            >
              <input
                aria-label="New temporary password"
                type="password"
                required
                minLength={10}
                placeholder="At least 10 characters"
                value={newTempPassword}
                onChange={(e) => setNewTempPassword(e.target.value)}
                style={{ width: '100%' }}
              />
            </FormField>

            <DialogActions
              onCancel={() => setResetTarget(null)}
              submitLabel="Reset"
              submitDisabled={resetPasswordMutation.isPending}
            />
          </form>
        )}
      </Dialog>

      {/* ===================================================================== */}
      {/* DIALOG 4: Confirm Account Suspension (UI 6 note 8)                    */}
      {/* ===================================================================== */}
      <Dialog
        open={Boolean(suspendTarget)}
        title="Suspend this account?"
        onClose={() => setSuspendTarget(null)}
        width={420}
      >
        {suspendTarget && (
          <form onSubmit={handleConfirmSuspend}>
            <ErrorBanner message={suspendError} />

            <p className="text-xs sm:text-sm text-gray-700 leading-relaxed mb-2">
              <strong>{suspendTarget.fullName}</strong> ({suspendTarget.email}) cannot sign in
              and the open sessions end. You can reactivate it later.
            </p>

            <DialogActions
              onCancel={() => setSuspendTarget(null)}
              submitLabel="Suspend"
              submitDisabled={suspendMutation.isPending}
            />
          </form>
        )}
      </Dialog>
    </div>
  );
};
