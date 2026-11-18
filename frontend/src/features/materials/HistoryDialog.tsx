import React from 'react';
import {
  Material,
  Publication,
  useMaterial,
  usePublicationHistory,
  versionFileUrl,
} from './api';
import { Dialog } from '../../shared/ui/Dialog';
import { formatDate, formatDateTime } from '../../shared/ui/format';

const UNIT_LABEL: Record<string, string> = {
  week: 'Week',
  chapter: 'Chapter',
};

interface HistoryDialogProps {
  target: {
    material: Material;
    publication?: Publication;
  } | null;
  onClose: () => void;
}

/**
 * UI 5 note 8: Version history & publication changes dialog.
 * Earlier versions are kept, cannot be edited, and can be opened by lecturers.
 */
export const HistoryDialog: React.FC<HistoryDialogProps> = ({ target, onClose }) => {
  const { data: materialDetail } = useMaterial(target?.material.id);
  const { data: pubHistory = [] } = usePublicationHistory(target?.publication?.id);

  if (!target) {
    return null;
  }

  const { material, publication } = target;
  const versions = materialDetail?.versions ?? [material.latestVersion];

  return (
    <Dialog open={Boolean(target)} title="Version history" onClose={onClose} width={540}>
      <div className="space-y-4">
        <div>
          <div className="text-sm font-bold text-gray-900">{material.title}</div>
          <div className="text-xs text-gray-500">
            Earlier versions are kept and cannot be edited.
          </div>
        </div>

        <div className="divide-y divide-gray-100 border border-[#EBE8E3] rounded-xl overflow-hidden">
          {versions.map((ver) => {
            const isLatest = ver.id === material.latestVersion.id;
            const isPublishedVer =
              publication?.version.id === ver.id && publication?.status === 'published';
            const openHref =
              ver.kind === 'link' ? (ver.externalUrl ?? '#') : versionFileUrl(ver.id, false);

            return (
              <div
                key={ver.id}
                className="px-4 py-3 flex items-center justify-between gap-3 text-xs bg-white"
              >
                <div className="min-w-0">
                  <span className="font-bold font-mono text-gray-900 mr-2">
                    v{ver.versionNo}
                  </span>
                  <span className="text-gray-500 mr-2">{formatDate(ver.createdAt)}</span>
                  <span className="text-gray-800">
                    {ver.changeNote ?? ver.fileName ?? ver.externalUrl ?? 'Initial upload'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {isLatest && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 text-gray-700 border border-gray-300">
                      latest
                    </span>
                  )}
                  {isPublishedVer && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#79152E] text-white">
                      published
                    </span>
                  )}
                  <a
                    href={openHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2 py-0.5 rounded text-[11px] font-semibold text-[#79152E] hover:underline"
                  >
                    Open
                  </a>
                </div>
              </div>
            );
          })}
        </div>

        {publication && (
          <div>
            <div className="text-xs font-bold text-gray-900 mb-2">
              Publication changes in this class
            </div>
            {pubHistory.length === 0 ? (
              <div className="text-xs text-gray-500">
                {publication.publishedAt
                  ? `${formatDateTime(publication.publishedAt)} — published v${publication.version.versionNo} in ${UNIT_LABEL[publication.unitType]} ${publication.unitNo}`
                  : `Placed as draft in ${UNIT_LABEL[publication.unitType]} ${publication.unitNo}`}
              </div>
            ) : (
              <div className="space-y-1.5 text-xs text-gray-600">
                {pubHistory.map((h, idx) => (
                  <div key={`${h.changedAt}-${idx}`} className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-gray-500">
                      {formatDateTime(h.changedAt)}
                    </span>
                    <span className="font-semibold text-gray-800">v{h.version.versionNo}</span>
                    <span>by {h.changedBy.fullName}</span>
                    {h.note && <span className="text-gray-500">({h.note})</span>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end pt-2">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </Dialog>
  );
};
