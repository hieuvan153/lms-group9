import React, { useMemo, useState } from 'react';
import { Account, useAccounts, useReactivateAccount } from './api';
import { RoleType, useSession } from '../../shared/api/session';
import { ApiError } from '../../shared/api/http';
import { useRoleView } from '../../app/role-view';
import { NotAllowedPage } from '../../app/NotAllowedPage';
import { StatusBadge } from '../../shared/ui/StatusBadge';
import { ErrorBanner } from '../../shared/ui/FormField';
import { getErrorMessage, SYSTEM_ROLE_LABELS } from '../../shared/ui/format';
import { CreateAccountDialog } from './CreateAccountDialog';
import { RolesDialog } from './RolesDialog';
import { ResetPasswordDialog } from './ResetPasswordDialog';
import { SuspendDialog } from './SuspendDialog';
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

  const {
    data: accounts = [],
    isLoading,
    error: listError,
  } = useAccounts({
    search: search.trim() || undefined,
    role: roleFilter || undefined,
    status: statusFilter || undefined,
  });

  const reactivateMutation = useReactivateAccount();

  const [createOpen, setCreateOpen] = useState(false);
  const [rolesTarget, setRolesTarget] = useState<Account | null>(null);
  const [resetTarget, setResetTarget] = useState<Account | null>(null);
  const [suspendTarget, setSuspendTarget] = useState<Account | null>(null);

  const totalCount = accounts.length;
  const activeCount = useMemo(
    () => accounts.filter((a) => a.status === 'active').length,
    [accounts],
  );
  const suspendedCount = useMemo(
    () => accounts.filter((a) => a.status === 'suspended').length,
    [accounts],
  );

  // Strictly enforce Admin role view (after all hooks)
  if (roleView && roleView !== 'ADMIN') {
    return <NotAllowedPage />;
  }

  if (listError instanceof ApiError && listError.status === 403) {
    return <NotAllowedPage />;
  }

  const listErrorMessage = listError
    ? getErrorMessage(listError, 'Could not load accounts.')
    : null;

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
      <ErrorBanner message={pageError ?? listErrorMessage} />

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

          <button
            type="button"
            onClick={() => setCreateOpen(true)}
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
          onClick={() => setCreateOpen(true)}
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
                  <th className="py-3 px-3 font-semibold whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 text-right font-semibold whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F6F4F0] text-xs">
                {accounts.map((acc, idx) => {
                  const codeDisplay = acc.studentCode ?? acc.staffCode ?? '—';
                  const isOwnAccount = Boolean(user?.id && acc.id === user.id);

                  return (
                    <tr key={acc.id} className="hover:bg-[#FCFBF9] transition-colors">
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

                      <td className="py-3 px-3 text-gray-600 font-mono text-[11px] whitespace-nowrap">
                        {acc.email}
                      </td>

                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1 flex-wrap">
                          {acc.roles.length > 0 ? (
                            acc.roles.map((r) => <RoleBadge key={r} role={r} />)
                          ) : (
                            <span className="text-gray-400 italic">No role</span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-3 font-mono font-semibold text-gray-800 whitespace-nowrap">
                        {codeDisplay}
                      </td>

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

                      <td className="py-3 px-3 whitespace-nowrap">
                        <StatusBadge status={acc.status} />
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 justify-end flex-nowrap">
                          <button
                            type="button"
                            onClick={() => setRolesTarget(acc)}
                            className="px-2.5 py-1 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer"
                          >
                            Roles
                          </button>

                          <button
                            type="button"
                            onClick={() => setResetTarget(acc)}
                            className="px-2.5 py-1 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer"
                          >
                            Reset password
                          </button>

                          {acc.status === 'active' ? (
                            <button
                              type="button"
                              disabled={isOwnAccount}
                              title={
                                isOwnAccount ? 'You cannot suspend your own account.' : undefined
                              }
                              onClick={() => {
                                if (!isOwnAccount) {
                                  setSuspendTarget(acc);
                                }
                              }}
                              className={`px-2.5 py-1 text-xs font-semibold rounded-lg border transition-colors ${
                                isOwnAccount
                                  ? 'text-gray-400 bg-gray-50 border-gray-200 cursor-not-allowed opacity-60'
                                  : 'text-[#BA5974] bg-white border-[#F4D9DF] hover:bg-[#FFDCE4]/50 cursor-pointer'
                              }`}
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

        <div className="px-5 py-3 border-t border-[#F1ECEE] flex items-center justify-between text-[11px] text-gray-400 font-medium">
          <span>
            Showing {accounts.length} of {accounts.length} accounts
          </span>
          <span>Changes to roles or status apply on the user&apos;s next request</span>
        </div>
      </div>

      <CreateAccountDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(name) => setSuccessBanner(`Account "${name}" created.`)}
      />

      <RolesDialog
        account={rolesTarget}
        currentUserId={user?.id}
        onClose={() => setRolesTarget(null)}
        onUpdated={(name) => setSuccessBanner(`Roles updated for ${name}.`)}
      />

      <ResetPasswordDialog
        account={resetTarget}
        onClose={() => setResetTarget(null)}
        onReset={(name) =>
          setSuccessBanner(
            `Temporary password set for ${name}. They must change it at next sign-in.`,
          )
        }
      />

      <SuspendDialog
        account={suspendTarget}
        onClose={() => setSuspendTarget(null)}
        onSuspended={(name) => setSuccessBanner(`Account "${name}" suspended.`)}
      />
    </div>
  );
};
