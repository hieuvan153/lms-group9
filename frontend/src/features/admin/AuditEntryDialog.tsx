import { Dialog } from '../../shared/ui/Dialog';
import type { AuditEntry } from './api';

export function AuditEntryDialog({ entry, onClose }: { entry: AuditEntry; onClose: () => void }) {
  return (
    <Dialog open title="Audit entry details" onClose={onClose} width={760}>
      <dl className="mb-4 grid gap-3 break-words">
        <div>
          <dt className="font-semibold">Identifier</dt>
          <dd>{entry.entityId ?? '—'}</dd>
        </div>
        <div>
          <dt className="font-semibold">Network address</dt>
          <dd>{entry.ipAddress ?? '—'}</dd>
        </div>
        <div>
          <dt className="font-semibold">Reason</dt>
          <dd>{entry.reason ?? '—'}</dd>
        </div>
      </dl>
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        {(['Old values', 'New values'] as const).map((label, index) => (
          <section key={label} className="min-w-0">
            <h3 className="mb-1 font-semibold">{label}</h3>
            <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap break-all rounded bg-slate-50 p-3">
              {JSON.stringify(index === 0 ? entry.oldData : entry.newData, null, 2)}
            </pre>
          </section>
        ))}
      </div>
    </Dialog>
  );
}
