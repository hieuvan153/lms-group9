import React from 'react';
import { Download, ExternalLink, Eye } from 'lucide-react';
import {
  formatFileSize,
  MATERIAL_CATEGORY_LABELS,
  publicationFileUrl,
  type ReleasedMaterial,
} from './api';

function getFileTypeBadge(kind: 'file' | 'link', fileName: string | null): string {
  if (kind === 'link') return 'LINK';
  if (!fileName) return 'FILE';
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'pdf') return 'PDF';
  if (['doc', 'docx'].includes(ext)) return 'DOCX';
  if (['ppt', 'pptx'].includes(ext)) return 'PPT';
  if (['xls', 'xlsx'].includes(ext)) return 'XLS';
  if (['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(ext)) return 'IMG';
  if (ext === 'zip') return 'ZIP';
  return ext.toUpperCase() || 'FILE';
}

const openMaterial = (publicationId: string) => {
  window.open(publicationFileUrl(publicationId, false), '_blank', 'noopener,noreferrer');
};

const actionClass =
  'inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold border border-gray-300 bg-white hover:bg-gray-50 text-gray-800 transition-colors';

/** One released entry with the student actions Open / Download / Open link / View only (UI 3). */
export const ReleasedMaterialRow: React.FC<{ item: ReleasedMaterial }> = ({ item }) => {
  const isLink = item.kind === 'link';
  const typeBadge = getFileTypeBadge(item.kind, item.fileName);
  const sizeLabel = formatFileSize(item.sizeBytes);
  const categoryLabel = MATERIAL_CATEGORY_LABELS[item.category] ?? item.category;

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 hover:bg-[#FAF7F5] transition-colors">
      <div className="flex items-center gap-3.5 min-w-0">
        <div className="w-10 h-9 rounded-lg bg-[#FAEDEF] border border-[#F4D9DF] flex flex-col items-center justify-center flex-shrink-0 text-[#79152E]">
          <span className="text-[10px] font-extrabold tracking-tight leading-none">
            {typeBadge}
          </span>
        </div>
        <div className="min-w-0">
          <div className="text-xs sm:text-sm font-semibold text-gray-900 truncate">
            {item.title}
          </div>
          <div className="text-[11px] text-gray-500 mt-0.5 flex items-center gap-2 flex-wrap">
            <span>{categoryLabel}</span>
            <span>·</span>
            <span>{isLink ? 'External link' : (item.fileName ?? typeBadge)}</span>
            {sizeLabel && (
              <>
                <span>·</span>
                <span>{sizeLabel}</span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 flex-shrink-0 self-end sm:self-center">
        {!isLink && !item.allowDownload && (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FAEDEF] text-[#79152E] border border-[#F4D9DF]">
            View only
          </span>
        )}

        {isLink ? (
          <a
            href={item.externalUrl ?? '#'}
            target="_blank"
            rel="noopener noreferrer"
            className={actionClass}
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Open link</span>
          </a>
        ) : (
          <>
            {item.canOpenInBrowser && (
              <a
                href={publicationFileUrl(item.id, false)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => {
                  e.preventDefault();
                  openMaterial(item.id);
                }}
                className={actionClass}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Open</span>
              </a>
            )}
            {item.allowDownload && (
              <a
                href={publicationFileUrl(item.id, true)}
                download={item.fileName ?? undefined}
                className={actionClass}
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </a>
            )}
          </>
        )}
      </div>
    </div>
  );
};
