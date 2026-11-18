import React, { useMemo } from 'react';
import {
  formatFileSize,
  MATERIAL_CATEGORY_LABELS,
  publicationFileUrl,
  ReleasedMaterial,
  useReleasedMaterials,
} from './api';
import { ErrorBanner } from '../../shared/ui/FormField';
import { getErrorMessage } from '../../shared/ui/format';
import { FileText, Eye, Download, ExternalLink } from 'lucide-react';

const UNIT_LABEL: Record<string, string> = {
  week: 'Week',
  chapter: 'Chapter',
};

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

interface ClassMaterialsPageProps {
  classId: string;
}

/**
 * UI 3: ClassMaterialsPage (Student view)
 * Consumes ReleasedMaterial[] from GET /api/classes/:classId/publications.
 * Groups by chapter or week in order.
 * "Open" opens publicationFileUrl(id) in a new tab; "Download" opens ?download=1.
 */
export const ClassMaterialsPage: React.FC<ClassMaterialsPageProps> = ({ classId }) => {
  const {
    data: releasedMaterials = [],
    isLoading,
    error,
  } = useReleasedMaterials(classId);

  const grouped = useMemo(() => {
    const map = new Map<string, ReleasedMaterial[]>();
    for (const item of releasedMaterials) {
      const key = `${item.unitType}-${item.unitNo}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(item);
    }
    return Array.from(map.entries())
      .map(([key, items]) => {
        const [unitType, unitNo] = key.split('-');
        return {
          unitType,
          unitNo: Number(unitNo),
          items: [...items].sort((a, b) => a.sortOrder - b.sortOrder),
        };
      })
      .sort((a, b) => a.unitNo - b.unitNo);
  }, [releasedMaterials]);

  if (isLoading) {
    return <div className="p-8 text-center text-xs text-gray-500">Loading materials...</div>;
  }

  const errorMessage = error
    ? getErrorMessage(error, 'Could not load class materials.')
    : null;

  const openMaterial = (publicationId: string) => {
    window.open(publicationFileUrl(publicationId, false), '_blank', 'noopener,noreferrer');
  };

  return (
    <div data-testid="student-materials-page" className="w-full space-y-5">
      <ErrorBanner message={errorMessage} />

      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-extrabold text-gray-900">Class materials</h2>
          <p className="text-xs text-gray-500">
            Published learning materials, grouped by teaching week or chapter.
          </p>
        </div>
        <span className="text-xs font-semibold text-gray-500">
          {releasedMaterials.length} released{' '}
          {releasedMaterials.length === 1 ? 'item' : 'items'}
        </span>
      </div>

      {grouped.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#EBE8E3] p-12 text-center shadow-xs">
          <div className="w-12 h-12 mx-auto rounded-full bg-[#FAEDEF] text-[#79152E] flex items-center justify-center mb-3">
            <FileText className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-gray-900 mb-1">
            No materials have been released yet.
          </h3>
          <p className="text-xs text-gray-500">
            The lecturer has not published any learning materials for this class yet.
          </p>
        </div>
      ) : (
        grouped.map((group) => (
          <div
            key={`${group.unitType}-${group.unitNo}`}
            className="bg-white rounded-2xl border border-[#EBE8E3] shadow-xs overflow-hidden"
          >
            <div className="px-5 py-3 bg-[#FAF7F5] border-b border-[#EBE8E3] flex items-center justify-between">
              <span className="text-xs font-bold text-[#79152E] uppercase tracking-wide">
                {UNIT_LABEL[group.unitType] ?? group.unitType} {group.unitNo}
              </span>
              <span className="text-[11px] text-gray-400 font-medium">
                {group.items.length} {group.items.length === 1 ? 'item' : 'items'}
              </span>
            </div>

            <div className="divide-y divide-[#F0EDE9]">
              {group.items.map((item) => {
                const isLink = item.kind === 'link';
                const typeBadge = getFileTypeBadge(item.kind, item.fileName);
                const sizeLabel = formatFileSize(item.sizeBytes);
                const categoryLabel =
                  MATERIAL_CATEGORY_LABELS[item.category] ?? item.category;

                return (
                  <div
                    key={item.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 hover:bg-[#FAF7F5] transition-colors"
                  >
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
                          <span>
                            {isLink ? 'External link' : (item.fileName ?? typeBadge)}
                          </span>
                          {sizeLabel && (
                            <>
                              <span>·</span>
                              <span>{sizeLabel}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Student Actions: Open / Download / Open link / View only */}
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
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold border border-gray-300 bg-white hover:bg-gray-50 text-gray-800 transition-colors"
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
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold border border-gray-300 bg-white hover:bg-gray-50 text-gray-800 transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Open</span>
                            </a>
                          )}
                          {item.allowDownload && (
                            <a
                              href={publicationFileUrl(item.id, true)}
                              download={item.fileName ?? undefined}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold border border-gray-300 bg-white hover:bg-gray-50 text-gray-800 transition-colors"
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
              })}
            </div>
          </div>
        ))
      )}
    </div>
  );
};
