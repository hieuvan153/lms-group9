import React, { useEffect, useState } from 'react';
import {
  isInlineFile,
  Material,
  Publication,
  UnitType,
  useMaterial,
  usePublishMaterial,
  useSwitchVersion,
  useUpdatePublication,
} from './api';
import { Dialog } from '../../shared/ui/Dialog';
import { DialogActions, ErrorBanner, FormField } from '../../shared/ui/FormField';
import { getErrorMessage } from '../../shared/ui/format';

/**
 * Converts an ISO-8601 UTC string into a local `datetime-local` input value
 * (YYYY-MM-DDTHH:mm) so the user edits times in their own timezone.
 * Using `.slice(0, 16)` on the raw UTC string would shift the displayed time.
 */
function toLocalDateTimeInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

/**
 * Converts a local `datetime-local` value (YYYY-MM-DDTHH:mm, no timezone) into
 * an ISO-8601 UTC string. Builds the Date from local components so the result
 * never depends on the runtime's date-string parsing rules.
 */
function localDateTimeToIso(localStr: string): string {
  const [datePart, timePart = '00:00'] = localStr.split('T');
  const [y, m, d] = datePart.split('-').map(Number);
  const [hh, mm] = timePart.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm).toISOString();
}


interface PublishDialogProps {
  classId?: string;
  classCode?: string;
  target: {
    material: Material;
    existingPub?: Publication;
    mode: 'publish' | 'switch' | 'settings';
  } | null;
  onClose: () => void;
}

/**
 * UI 5 notes 6 & 7: Publish material, Switch published version, or Update release settings.
 * Enforces "Allow download" restriction (view-only applies only to PDF and image versions).
 */
export const PublishDialog: React.FC<PublishDialogProps> = ({
  classId,
  classCode,
  target,
  onClose,
}) => {
  const publishMutation = usePublishMaterial(classId);
  const switchVersionMutation = useSwitchVersion(classId);
  const updatePublicationMutation = useUpdatePublication(classId);

  const { data: materialDetail } = useMaterial(target?.material.id);

  const [versionId, setVersionId] = useState('');
  const [unitType, setUnitType] = useState<UnitType>('week');
  const [unitNo, setUnitNo] = useState<number>(1);
  const [sortOrder, setSortOrder] = useState<number>(1);
  const [releaseAt, setReleaseAt] = useState('');
  const [availableUntil, setAvailableUntil] = useState('');
  const [allowDownload, setAllowDownload] = useState(true);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (target) {
      const { material, existingPub, mode } = target;
      // Release settings edit the version already published; publishing or
      // switching starts from the newest version.
      const initialVersion =
        mode === 'settings' && existingPub ? existingPub.version : material.latestVersion;
      setVersionId(initialVersion.id);
      setUnitType(existingPub?.unitType ?? 'week');
      setUnitNo(existingPub?.unitNo ?? 2);
      setSortOrder(existingPub ? existingPub.sortOrder : 1);
      setReleaseAt(existingPub?.releaseAt ? toLocalDateTimeInput(existingPub.releaseAt) : '');
      setAvailableUntil(
        existingPub?.availableUntil ? toLocalDateTimeInput(existingPub.availableUntil) : '',
      );
      const canDisable =
        initialVersion.kind === 'file' && isInlineFile(initialVersion.fileName);
      setAllowDownload(canDisable ? (existingPub?.allowDownload ?? true) : true);
      setNote('');
      setError(null);
    }
  }, [target]);

  if (!target) {
    return null;
  }

  const { material, existingPub, mode } = target;
  // Before the detail query resolves, fall back to the version the dialog was
  // opened for so a settings change can never be judged against the wrong file.
  const fallbackVersion =
    mode === 'settings' && existingPub ? existingPub.version : material.latestVersion;
  const availableVersions = materialDetail?.versions ?? [fallbackVersion];
  const selectedVersionObj =
    availableVersions.find((v) => v.id === versionId) ?? fallbackVersion;
  const canToggleAllowDownload =
    selectedVersionObj.kind === 'file' && isInlineFile(selectedVersionObj.fileName);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode !== 'switch' && releaseAt && availableUntil) {
      if (new Date(availableUntil) <= new Date(releaseAt)) {
        setError('The end time must be after the release time.');
        return;
      }
    }

    try {
      if (mode === 'switch' && existingPub) {
        await switchVersionMutation.mutateAsync({
          publicationId: existingPub.id,
          materialVersionId: versionId || material.latestVersion.id,
          note: note.trim() || undefined,
        });
      } else if (mode === 'settings' && existingPub) {
        await updatePublicationMutation.mutateAsync({
          publicationId: existingPub.id,
          unitType,
          unitNo: Number(unitNo),
          sortOrder: Number(sortOrder),
          releaseAt: releaseAt ? localDateTimeToIso(releaseAt) : null,
          availableUntil: availableUntil ? localDateTimeToIso(availableUntil) : null,
          allowDownload: canToggleAllowDownload ? allowDownload : true,
        });
      } else {
        await publishMutation.mutateAsync({
          materialId: material.id,
          materialVersionId: versionId || material.latestVersion.id,
          unitType,
          unitNo: Number(unitNo),
          sortOrder: Number(sortOrder),
          releaseAt: releaseAt ? localDateTimeToIso(releaseAt) : null,
          availableUntil: availableUntil ? localDateTimeToIso(availableUntil) : null,
          allowDownload: canToggleAllowDownload ? allowDownload : true,
        });
      }
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not save publication changes.'));
    }
  };

  const dialogTitle =
    mode === 'switch'
      ? 'Switch published version'
      : mode === 'settings'
        ? 'Release settings'
        : `Publish to class ${classCode ?? ''}`;

  const submitLabel =
    mode === 'switch'
      ? 'Switch version'
      : mode === 'settings'
        ? 'Save settings'
        : 'Publish';

  return (
    <Dialog open={Boolean(target)} title={dialogTitle} onClose={onClose} width={480}>
      <form onSubmit={handleSubmit}>
        <ErrorBanner message={error} />

        <div className="mb-4 pb-3 border-b border-gray-100">
          <div className="text-sm font-bold text-gray-900">{material.title}</div>
          <div className="text-xs text-gray-500 mt-0.5">
            Students see it from the release time to the end time. One publication per material
            in a class.
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {mode !== 'settings' && (
            <FormField label="Version">
              <select
                aria-label="Version"
                value={versionId}
                onChange={(e) => setVersionId(e.target.value)}
                style={{ width: '100%' }}
              >
                {availableVersions.map((v) => (
                  <option key={v.id} value={v.id}>
                    v{v.versionNo}
                    {v.id === material.latestVersion.id ? ' (latest)' : ''}
                  </option>
                ))}
              </select>
            </FormField>
          )}

          {mode !== 'switch' && (
            <FormField label="Chapter / week">
              <div className="flex gap-1.5">
                <select
                  aria-label="Unit type"
                  value={unitType}
                  onChange={(e) => setUnitType(e.target.value as UnitType)}
                  style={{ width: '58%' }}
                >
                  <option value="week">Week</option>
                  <option value="chapter">Chapter</option>
                </select>
                <input
                  aria-label="Unit number"
                  type="number"
                  min={1}
                  max={99}
                  value={unitNo}
                  onChange={(e) => setUnitNo(Number(e.target.value))}
                  style={{ width: '42%' }}
                />
              </div>
            </FormField>
          )}
        </div>

        {mode === 'switch' ? (
          <FormField label="Note for version switch (optional)">
            <input
              aria-label="Switch note"
              type="text"
              maxLength={500}
              placeholder="e.g. Switched to updated slides"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              style={{ width: '100%' }}
            />
          </FormField>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 items-center">
              <FormField label="Order in the week">
                <input
                  aria-label="Order in the week"
                  type="number"
                  min={0}
                  max={999}
                  value={sortOrder}
                  onChange={(e) => setSortOrder(Number(e.target.value))}
                  style={{ width: '100%' }}
                />
              </FormField>

              <div className="pt-2">
                <label
                  className={`inline-flex items-center gap-2 text-xs font-semibold ${
                    canToggleAllowDownload
                      ? 'cursor-pointer text-gray-800'
                      : 'cursor-not-allowed opacity-55 text-gray-400'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={canToggleAllowDownload ? allowDownload : true}
                    disabled={!canToggleAllowDownload}
                    onChange={(e) => setAllowDownload(e.target.checked)}
                    className="w-4 h-4 rounded text-[#79152E]"
                  />
                  <span>Allow download</span>
                </label>
                {!canToggleAllowDownload && (
                  <div className="text-[10px] text-gray-400 mt-0.5">
                    View-only applies to PDF &amp; images only.
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FormField label="Release time (optional)">
                <input
                  aria-label="Release time"
                  type="datetime-local"
                  value={releaseAt}
                  onChange={(e) => setReleaseAt(e.target.value)}
                  className="w-full text-xs border border-gray-200 rounded-xl px-2.5 py-2"
                />
              </FormField>

              <FormField label="End time (optional)">
                <input
                  aria-label="End time"
                  type="datetime-local"
                  value={availableUntil}
                  onChange={(e) => setAvailableUntil(e.target.value)}
                  className="w-full text-xs border border-gray-200 rounded-xl px-2.5 py-2"
                />
              </FormField>
            </div>
          </>
        )}

        <DialogActions
          onCancel={onClose}
          submitLabel={submitLabel}
          submitDisabled={
            publishMutation.isPending ||
            switchVersionMutation.isPending ||
            updatePublicationMutation.isPending
          }
        />
      </form>
    </Dialog>
  );
};
