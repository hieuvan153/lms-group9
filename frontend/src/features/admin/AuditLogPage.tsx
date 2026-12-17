import { useState } from 'react';
import { ErrorBanner, FormField } from '../../shared/ui/FormField';
import { PageHeader } from '../../shared/ui/PageHeader';
import { formatDateTime, getErrorMessage } from '../../shared/ui/format';
import { AuditEntryDialog } from './AuditEntryDialog';
import { AUDIT_AREAS, ENTITY_TYPE_LABELS, useAuditLog, type AuditEntry } from './api';

function localBoundary(date: string, nextDay = false): string | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return undefined;
  const boundary = new Date(date + 'T00:00:00');
  if (!Number.isFinite(boundary.getTime())) return undefined;
  if (nextDay) boundary.setDate(boundary.getDate() + 1);
  if (boundary.getFullYear() > 9999) return undefined;
  return boundary.toISOString();
}

export function AuditLogPage() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [actor, setActor] = useState('');
  const [area, setArea] = useState<keyof typeof AUDIT_AREAS | ''>('');
  const [page, setPage] = useState(1);
  const [entry, setEntry] = useState<AuditEntry | null>(null);
  const fromBoundary = localBoundary(from);
  const toBoundary = localBoundary(to, true);
  const invalidDate = (from && !fromBoundary) || (to && !toBoundary);
  const dateError = invalidDate
    ? 'Enter a valid date.'
    : from && to && from > to
      ? 'From must be on or before To.'
      : undefined;
  const filter = dateError
    ? { actions: [] }
    : {
        from: fromBoundary,
        to: toBoundary,
        actor: actor.trim() || undefined,
        actions: area ? AUDIT_AREAS[area] : [],
      };
  const query = useAuditLog(filter, page, !dateError);
  const items = query.data?.data ?? [];
  const meta = query.data?.meta;
  const filtered = from || to || actor.trim() || area;

  return (
    <div>
      <PageHeader breadcrumb="Administration / Audit log" title="Audit log" />
      <div className="grid gap-x-4 sm:grid-cols-2 lg:grid-cols-4">
        <FormField label="From">
          <input
            className="w-full"
            type="date"
            value={from}
            aria-invalid={Boolean(dateError)}
            onChange={(event) => {
              setFrom(event.target.value);
              setPage(1);
            }}
          />
        </FormField>
        <FormField label="To">
          <input
            className="w-full"
            type="date"
            value={to}
            aria-invalid={Boolean(dateError)}
            onChange={(event) => {
              setTo(event.target.value);
              setPage(1);
            }}
          />
        </FormField>
        <FormField label="Actor">
          <input
            className="w-full"
            value={actor}
            maxLength={100}
            onChange={(event) => {
              setActor(event.target.value);
              setPage(1);
            }}
          />
        </FormField>
        <FormField label="Kind of change">
          <select
            className="w-full"
            value={area}
            onChange={(event) => {
              setArea(event.target.value as typeof area);
              setPage(1);
            }}
          >
            <option value="">All</option>
            {Object.keys(AUDIT_AREAS).map((label) => (
              <option key={label}>{label}</option>
            ))}
          </select>
        </FormField>
      </div>
      {dateError ? (
        <ErrorBanner message={dateError} />
      ) : (
        <>
          <ErrorBanner message={query.error && getErrorMessage(query.error)} />
          {query.isPending && <p role="status">Loading audit log…</p>}
          {query.data && items.length === 0 && (
            <p>{filtered ? 'No entries match.' : 'No entries yet.'}</p>
          )}
          {items.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr>
                    {['Time', 'Actor', 'Action', 'Kind', 'Reason', 'Details'].map((label) => (
                      <th className="border-b p-3" scope="col" key={label}>
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr className="border-b align-top" key={item.id}>
                      <td className="whitespace-nowrap p-3">{formatDateTime(item.occurredAt)}</td>
                      <td className="break-words p-3">
                        {item.actor
                          ? item.actor.fullName + ' (' + item.actor.email + ')'
                          : 'System'}
                      </td>
                      <td className="p-3">{item.action}</td>
                      <td className="p-3">
                        {ENTITY_TYPE_LABELS[item.entityType] ?? item.entityType}
                      </td>
                      <td className="max-w-56 break-words p-3">{item.reason ?? '—'}</td>
                      <td className="p-3">
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={() => setEntry(item)}
                        >
                          Details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {meta && (meta.total > meta.limit || page > 1) && (
            <nav aria-label="Audit log pages" className="mt-4 flex items-center gap-3">
              <button
                type="button"
                className="btn-secondary"
                disabled={page === 1}
                onClick={() => setPage(page - 1)}
              >
                Previous
              </button>
              <span>Page {page}</span>
              <button
                type="button"
                className="btn-secondary"
                disabled={page * meta.limit >= meta.total}
                onClick={() => setPage(page + 1)}
              >
                Next
              </button>
            </nav>
          )}
        </>
      )}
      {entry && <AuditEntryDialog entry={entry} onClose={() => setEntry(null)} />}
    </div>
  );
}
