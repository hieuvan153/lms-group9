import React, { useId, useState } from 'react';
import {
  BankGrant,
  BankPermission,
  GrantCandidate,
  PERMISSION_LABELS,
  QuestionBank,
  useBankGrants,
  useGrantBankPermission,
  useGrantCandidates,
  useRevokeBankGrant,
} from './api';
import { PermissionBadge } from './badges';
import { Dialog } from '../../shared/ui/Dialog';
import { DialogActions, ErrorBanner, FormField } from '../../shared/ui/FormField';
import { formatDateTime, getErrorMessage } from '../../shared/ui/format';

const PERMISSIONS: BankPermission[] = ['use', 'author', 'manage'];

/** One line per level; each level includes the lower ones (spec FR-003). */
const PERMISSION_LINES: Record<BankPermission, string> = {
  use: 'Read approved questions and select them into assessments.',
  author: 'Use, plus read every version and write questions.',
  manage: 'Author, plus approve versions and grant or revoke access to this bank.',
};

interface BankGrantsDialogProps {
  bank: QuestionBank;
  onClose: () => void;
}

/**
 * "Access" of a bank (T019): grant a permission, the current and the past grants, and
 * "Revoke" behind a confirmation. Opened by the Admin and by a lecturer with manage (T050);
 * the API decides who may do what, and its 409 messages are shown here.
 */
export function BankGrantsDialog({ bank, onClose }: BankGrantsDialogProps) {
  const grantsQuery = useBankGrants(bank.id);
  const revokeMutation = useRevokeBankGrant();
  const [revokeTarget, setRevokeTarget] = useState<BankGrant | null>(null);
  const [revokeError, setRevokeError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const grants = grantsQuery.data ?? [];
  const current = grants.filter((g) => g.revokedAt === null);
  const past = grants.filter((g) => g.revokedAt !== null);

  const startRevoke = (grant: BankGrant) => {
    setNotice(null);
    setRevokeError(null);
    setRevokeTarget(grant);
  };

  const handleRevoke = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revokeTarget || revokeMutation.isPending) {
      return;
    }
    setRevokeError(null);
    try {
      await revokeMutation.mutateAsync({ bankId: bank.id, grantId: revokeTarget.id });
      setNotice(`${revokeTarget.lecturer.fullName} no longer has access to this bank.`);
      setRevokeTarget(null);
    } catch (err) {
      setRevokeError(getErrorMessage(err, 'Could not revoke the permission.'));
    }
  };

  return (
    <Dialog
      open
      title={`Access to ${bank.name}`}
      onClose={onClose}
      width={640}
      isPending={revokeMutation.isPending}
    >
      {revokeTarget ? (
        <form onSubmit={handleRevoke}>
          <ErrorBanner message={revokeError} />
          <p className="text-sm font-semibold text-gray-900 mb-1">
            {`${revokeTarget.lecturer.fullName} will lose access to this bank at once.`}
          </p>
          <p className="text-xs text-gray-600 leading-relaxed">
            The permission {PERMISSION_LABELS[revokeTarget.permission]} moves to the past grants,
            with your name and the time.
          </p>
          <DialogActions
            onCancel={() => setRevokeTarget(null)}
            submitLabel="Revoke access"
            submitDisabled={revokeMutation.isPending}
          />
        </form>
      ) : (
        <>
          <p className="text-xs text-gray-600 mb-4">
            {bank.course.code} {bank.course.title}
          </p>
          {notice && (
            <div
              role="status"
              className="mb-4 px-3 py-2 rounded-xl bg-[#DBF5E7] text-[#009D57] text-xs font-semibold"
            >
              ● {notice}
            </div>
          )}

          <GrantForm bankId={bank.id} onGranted={setNotice} />

          <ErrorBanner
            message={
              grantsQuery.error
                ? getErrorMessage(grantsQuery.error, 'Could not load the permissions.')
                : null
            }
          />
          {grantsQuery.isLoading ? (
            <p className="py-4 text-center text-xs text-gray-500">Loading permissions...</p>
          ) : (
            <>
              <GrantList title="Current" grants={current} onRevoke={startRevoke} />
              <GrantList title="Past" grants={past} />
            </>
          )}

          <div className="flex justify-end mt-2">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Close
            </button>
          </div>
        </>
      )}
    </Dialog>
  );
}

interface GrantFormProps {
  bankId: string;
  onGranted: (message: string) => void;
}

function candidateLabel(lecturer: GrantCandidate): string {
  return `${lecturer.fullName} (${lecturer.staffCode})`;
}

/** "Grant access": lecturer search, permission with one explaining line per level. */
function GrantForm({ bankId, onGranted }: GrantFormProps) {
  const ids = useId();
  const [search, setSearch] = useState('');
  const term = search.trim();
  const candidatesQuery = useGrantCandidates(bankId, term);
  const grantMutation = useGrantBankPermission();
  const [lecturer, setLecturer] = useState<GrantCandidate | null>(null);
  const [permission, setPermission] = useState<BankPermission | ''>('');
  const [error, setError] = useState<string | null>(null);

  const results = term.length >= 2 ? (candidatesQuery.data ?? []) : [];
  // The chosen lecturer stays in the list while another search is typed.
  const options =
    lecturer && !results.some((l) => l.id === lecturer.id) ? [lecturer, ...results] : results;
  const canSubmit = lecturer !== null && permission !== '' && !grantMutation.isPending;

  const placeholder =
    term.length < 2
      ? 'Type at least 2 characters to search'
      : candidatesQuery.isLoading
        ? 'Loading lecturers...'
        : 'Choose a lecturer';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || !lecturer || !permission) {
      return;
    }
    setError(null);
    try {
      await grantMutation.mutateAsync({ bankId, lecturerId: lecturer.id, permission });
      onGranted(`${lecturer.fullName} now has the permission ${PERMISSION_LABELS[permission]}.`);
      setLecturer(null);
      setPermission('');
      setSearch('');
    } catch (err) {
      setError(getErrorMessage(err, 'Could not grant the permission.'));
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      aria-labelledby={`${ids}-title`}
      className="border border-[#EBE8E3] rounded-xl p-4 mb-5"
    >
      <h3 id={`${ids}-title`} className="m-0 mb-3 text-sm font-bold text-gray-900">
        Grant access
      </h3>
      <ErrorBanner message={error} />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3">
        <FormField
          label="Search lecturer"
          htmlFor={`${ids}-search`}
          hint="Name, e-mail or staff code."
        >
          <input
            id={`${ids}-search`}
            type="search"
            autoComplete="off"
            maxLength={100}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="e.g. Lecturer Three"
            className="w-full"
          />
        </FormField>
        <FormField
          label="Lecturer"
          htmlFor={`${ids}-lecturer`}
          hint={
            candidatesQuery.error
              ? getErrorMessage(candidatesQuery.error, 'Could not load lecturers.')
              : term.length >= 2 && !candidatesQuery.isLoading && options.length === 0
                ? 'No lecturer matches the search.'
                : undefined
          }
        >
          <select
            id={`${ids}-lecturer`}
            value={lecturer?.id ?? ''}
            onChange={(e) => setLecturer(options.find((l) => l.id === e.target.value) ?? null)}
            className="w-full"
          >
            <option value="">{placeholder}</option>
            {options.map((l) => (
              <option key={l.id} value={l.id}>
                {candidateLabel(l)}
              </option>
            ))}
          </select>
        </FormField>
      </div>

      <div id={`${ids}-permission`} className="text-xs font-semibold text-[#621024] mb-1.5">
        Permission
      </div>
      <div
        role="radiogroup"
        aria-labelledby={`${ids}-permission`}
        className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-4"
      >
        {PERMISSIONS.map((p) => (
          <label
            key={p}
            className={`flex items-start gap-2 rounded-xl border p-3 cursor-pointer transition-colors ${
              permission === p
                ? 'border-[#79152E] bg-[#FAEDEF]/60'
                : 'border-[#EBE8E3] hover:border-gray-300'
            }`}
          >
            <input
              type="radio"
              name={`${ids}-permission`}
              value={p}
              checked={permission === p}
              onChange={() => setPermission(p)}
              aria-labelledby={`${ids}-${p}-label`}
              aria-describedby={`${ids}-${p}-line`}
              className="mt-0.5 accent-[#79152E]"
            />
            <span>
              <span id={`${ids}-${p}-label`} className="block text-xs font-bold text-gray-900">
                {PERMISSION_LABELS[p]}
              </span>
              <span id={`${ids}-${p}-line`} className="block text-[11px] text-gray-600 mt-0.5">
                {PERMISSION_LINES[p]}
              </span>
            </span>
          </label>
        ))}
      </div>

      <div className="flex justify-end">
        <button type="submit" className="btn-primary" disabled={!canSubmit}>
          Grant access
        </button>
      </div>
    </form>
  );
}

interface GrantListProps {
  title: 'Current' | 'Past';
  grants: BankGrant[];
  /** Given for the current grants only: a revoked grant cannot be revoked again. */
  onRevoke?: (grant: BankGrant) => void;
}

function GrantList({ title, grants, onRevoke }: GrantListProps) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="mb-4">
      <h3 id={headingId} className="m-0 mb-1 text-sm font-bold text-gray-900">
        {title}
      </h3>
      {grants.length === 0 ? (
        <p className="py-3 text-xs text-gray-400">
          {onRevoke ? 'No lecturer has access yet.' : 'No past permissions.'}
        </p>
      ) : (
        <ul className="m-0 p-0 list-none divide-y divide-[#F1ECEE]">
          {grants.map((g) => (
            <li key={g.id} className="py-3 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-semibold text-gray-900">{g.lecturer.fullName}</span>
                  <PermissionBadge permission={g.permission} />
                </div>
                <div className="text-[11px] text-gray-500 break-all">
                  {g.lecturer.staffCode} · {g.lecturer.email}
                </div>
                <div className="text-[11px] text-gray-500 mt-0.5">
                  Granted by {g.grantedBy.fullName} · {formatDateTime(g.grantedAt)}
                </div>
                {g.revokedAt && (
                  <div className="text-[11px] text-gray-500">
                    Revoked by {g.revokedBy?.fullName ?? '—'} · {formatDateTime(g.revokedAt)}
                  </div>
                )}
              </div>
              {onRevoke && (
                <button
                  type="button"
                  onClick={() => onRevoke(g)}
                  className="flex-shrink-0 px-2.5 py-1 text-xs font-semibold text-[#BA5974] bg-white border border-[#F4D9DF] rounded-lg hover:bg-[#FFDCE4]/50 transition-colors cursor-pointer"
                >
                  Revoke
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
