import { useState } from 'react';
import { ErrorBanner } from '../../shared/ui/FormField';
import { PageHeader } from '../../shared/ui/PageHeader';
import { formatDateTime, getErrorMessage } from '../../shared/ui/format';
import { useBackups, useCreateBackup } from './api';

function size(bytes: number): string {
  const megabytes = (bytes / 1_048_576).toFixed(1);
  return bytes > 0 && megabytes === '0.0' ? '<0.1 MB' : megabytes + ' MB';
}

export function BackupPage() {
  const query = useBackups();
  const backup = useCreateBackup();
  const [copyStatus, setCopyStatus] = useState('');
  const error = backup.error ?? query.error;

  async function copyCommand(name: string) {
    try {
      await navigator.clipboard.writeText('./scripts/restore.sh ' + name);
      setCopyStatus('Restore command copied.');
    } catch {
      setCopyStatus('The command could not be copied. Use the command in the Restore section.');
    }
  }

  return (
    <div>
      <PageHeader
        breadcrumb="Administration / Backups"
        title="Backups"
        actions={
          <button
            type="button"
            className="btn-primary"
            disabled={backup.isPending}
            onClick={() => backup.mutate()}
          >
            {backup.isPending ? 'Backup running…' : 'Start backup'}
          </button>
        }
      />
      <ErrorBanner message={error && getErrorMessage(error)} />
      {query.isPending && <p role="status">Loading backups…</p>}
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr>
              {['Name', 'Time', 'Started by', 'Database size', 'Files size', 'Restore command'].map(
                (label) => (
                  <th className="border-b p-3" scope="col" key={label}>
                    {label}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {query.data?.map((item) => (
              <tr className="border-b" key={item.name}>
                <td className="p-3">{item.name}</td>
                <td className="whitespace-nowrap p-3">{formatDateTime(item.createdAt)}</td>
                <td className="p-3">{item.createdBy.fullName}</td>
                <td className="whitespace-nowrap p-3">{size(item.databaseBytes)}</td>
                <td className="whitespace-nowrap p-3">{size(item.filesBytes)}</td>
                <td className="p-3">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => void copyCommand(item.name)}
                  >
                    Copy command
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {copyStatus && (
        <p role="status" className="mt-2">
          {copyStatus}
        </p>
      )}
      <section className="mt-6 rounded border p-4">
        <h2 className="mb-2 text-base font-semibold">Restore</h2>
        <p>
          A restore replaces all current data. It is run on the server machine:{' '}
          <code>{'./scripts/restore.sh <backup name>'}</code>.
        </p>
      </section>
    </div>
  );
}
