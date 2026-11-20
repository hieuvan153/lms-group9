import React, { useMemo, useState } from 'react';
import type { ClassDetail } from '../classes/api';
import {
  formatFileSize,
  Material,
  MATERIAL_CATEGORY_LABELS,
  Publication,
  useClassPublications,
  useCourseMaterials,
  useHidePublication,
  useShowPublication,
} from './api';
import { ErrorBanner } from '../../shared/ui/FormField';
import { formatDate, formatDateTime, getErrorMessage } from '../../shared/ui/format';
import { UploadDialog } from './UploadDialog';
import { PublishDialog } from './PublishDialog';
import { PlaceDialog } from './PlaceDialog';
import { HistoryDialog } from './HistoryDialog';
import {
  FileText,
  Link2,
  Eye,
  EyeOff,
  Clock,
  Plus,
  Image as ImageIcon,
  Archive,
} from 'lucide-react';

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

function KindIcon({ kind, fileName }: { kind: 'file' | 'link'; fileName?: string | null }) {
  if (kind === 'link') {
    return <Link2 className="w-4 h-4 text-[#79152E]" />;
  }
  const ext = fileName?.split('.').pop()?.toLowerCase() ?? '';
  if (['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(ext)) {
    return <ImageIcon className="w-4 h-4 text-[#79152E]" />;
  }
  if (ext === 'zip') {
    return <Archive className="w-4 h-4 text-[#79152E]" />;
  }
  return <FileText className="w-4 h-4 text-[#79152E]" />;
}

function visibilityLabel(p: Publication | undefined): string {
  if (!p) return 'Not placed';
  switch (p.visibility) {
    case 'shown':
      return 'Shown';
    case 'scheduled':
      return 'Scheduled';
    case 'expired':
      return 'Expired';
    case 'hidden':
      return 'Hidden';
    default:
      return 'Draft';
  }
}

function visibilityBadgeClass(v: string | undefined): string {
  switch (v) {
    case 'shown':
      return 'bg-[#DBF5E7] text-[#009D57]';
    case 'scheduled':
      return 'bg-[#FEF3E2] text-[#B45309]';
    case 'expired':
      return 'bg-[#FFDCE4] text-[#BA5974]';
    case 'hidden':
      return 'bg-[#F1F3F6] text-gray-600 border border-dashed border-gray-400';
    case 'draft':
      return 'bg-[#ECEFF3] text-gray-600';
    default:
      return 'bg-gray-100 text-gray-500';
  }
}

interface PublishMaterialPageProps {
  classDetail: ClassDetail;
}

/**
 * UI 5: PublishMaterialPage (Lecturer view)
 * - Joins the course's materials with the class's publications in the browser.
 * - "New material" and "Upload version" remain available in a closed class (uploading is for the course, not publishing).
 * - "Place" / "Move" available to any lecturer of an active/draft class.
 * - "Publish" / "Hide" / "Show" / "Switch version" / "Release settings" shown only when myRole === 'responsible' and class is not closed.
 */
export const PublishMaterialPage: React.FC<PublishMaterialPageProps> = ({ classDetail }) => {
  const isResponsibleLecturer = classDetail.myRole === 'responsible';
  const isClassLecturer =
    classDetail.myRole === 'responsible' || classDetail.myRole === 'supporting';
  const isClosed = Boolean(classDetail.readOnly || classDetail.status === 'closed');
  const courseId = classDetail.course.id;

  const {
    data: publications = [],
    isLoading: pubLoading,
    error: pubError,
  } = useClassPublications(classDetail.id);
  const {
    data: courseMaterials = [],
    isLoading: matLoading,
    error: matError,
  } = useCourseMaterials(courseId);

  const hideMutation = useHidePublication(classDetail.id);
  const showMutation = useShowPublication(classDetail.id);

  const [viewMode, setViewMode] = useState<'grouped' | 'table'>('table');
  const [pageError, setPageError] = useState<string | null>(null);

  // Dialog states
  const [uploadModal, setUploadModal] = useState<{
    open: boolean;
    targetMaterial: Material | null;
  }>({ open: false, targetMaterial: null });

  const [publishTarget, setPublishTarget] = useState<{
    material: Material;
    existingPub?: Publication;
    mode: 'publish' | 'switch' | 'settings';
  } | null>(null);

  const [placeTarget, setPlaceTarget] = useState<{
    material: Material;
    existingPub?: Publication;
  } | null>(null);

  const [historyTarget, setHistoryTarget] = useState<{
    material: Material;
    publication?: Publication;
  } | null>(null);

  const grouped = useMemo(() => {
    const map = new Map<string, Publication[]>();
    for (const p of publications) {
      const key = `${p.unitType}-${p.unitNo}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(p);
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
  }, [publications]);

  const pubByMaterialId = useMemo(() => {
    const map = new Map<string, Publication>();
    for (const p of publications) {
      map.set(p.material.id, p);
    }
    return map;
  }, [publications]);

  const allCourseMaterials = useMemo<Material[]>(() => {
    if (courseMaterials.length > 0) return courseMaterials;
    return publications.map((p) => ({
      id: p.material.id,
      courseId,
      title: p.material.title,
      category: p.material.category,
      description: null,
      createdBy: p.publishedBy ?? { id: 'user-l1', fullName: 'Lecturer One' },
      createdAt: p.version.createdAt,
      latestVersion: p.version,
      versionCount: p.version.versionNo,
    }));
  }, [courseMaterials, publications, courseId]);

  if (pubLoading || matLoading) {
    return <div className="p-8 text-center text-xs text-gray-500">Loading materials...</div>;
  }

  const queryErrorMessage = pubError
    ? getErrorMessage(pubError, 'Could not load class publications.')
    : matError
      ? getErrorMessage(matError, 'Could not load course materials.')
      : null;

  const handleHide = async (p: Publication) => {
    try {
      setPageError(null);
      await hideMutation.mutateAsync(p.id);
    } catch (e) {
      setPageError(getErrorMessage(e));
    }
  };

  const handleShow = async (p: Publication) => {
    try {
      setPageError(null);
      await showMutation.mutateAsync(p.id);
    } catch (e) {
      setPageError(getErrorMessage(e));
    }
  };

  const shownCount = publications.filter((p) => p.visibility === 'shown').length;
  const scheduledCount = publications.filter((p) => p.visibility === 'scheduled').length;
  const hiddenOrDraftCount = allCourseMaterials.length - shownCount - scheduledCount;

  return (
    <div data-testid="lecturer-materials-page" className="w-full space-y-5">
      <ErrorBanner message={pageError ?? queryErrorMessage} />

      {/* 3 Metric Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#EBE8E3] rounded-2xl p-4 flex items-center gap-3.5 shadow-xs">
          <span className="text-2xl font-black text-[#79152E]">{allCourseMaterials.length}</span>
          <span className="text-xs text-gray-700 font-semibold">Course materials</span>
        </div>
        <div className="bg-white border border-[#EBE8E3] rounded-2xl p-4 flex items-center gap-3.5 shadow-xs">
          <span className="text-2xl font-black text-[#009D57]">{shownCount}</span>
          <span className="text-xs text-gray-700 font-semibold">Shown in this class</span>
        </div>
        <div className="bg-white border border-[#EBE8E3] rounded-2xl p-4 flex items-center gap-3.5 shadow-xs">
          <span className="text-2xl font-black text-[#B45309]">
            {scheduledCount} scheduled · {Math.max(0, hiddenOrDraftCount)} hidden/unpublished
          </span>
        </div>
      </div>

      {/* Toolbar: View Switcher & + New material (uploading to course is allowed even if class is closed) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="inline-flex bg-white border border-gray-200 rounded-xl p-0.5 shadow-xs">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-[#79152E] text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Course materials &amp; publication
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grouped')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                viewMode === 'grouped'
                  ? 'bg-[#79152E] text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              By teaching week
            </button>
          </div>
          <span className="text-xs text-gray-500 italic hidden md:inline">
            {isResponsibleLecturer
              ? `Materials of course ${classDetail.course.code}. You are the responsible lecturer.`
              : `Materials of course ${classDetail.course.code}. Supporting lecturers may upload versions and place drafts.`}
          </span>
        </div>

        {isClassLecturer && (
          <button
            type="button"
            onClick={() => setUploadModal({ open: true, targetMaterial: null })}
            className="inline-flex items-center gap-1.5 bg-[#79152E] hover:bg-[#621024] text-white px-4 py-2 rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>New material</span>
          </button>
        )}
      </div>

      {viewMode === 'table' ? (
        <div className="bg-white rounded-2xl border border-[#EBE8E3] shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#F1ECEE] text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                  <th className="py-3 px-4 font-semibold">Material</th>
                  <th className="py-3 px-3 font-semibold">Category</th>
                  <th className="py-3 px-3 font-semibold whitespace-nowrap">Latest version</th>
                  <th className="py-3 px-3 font-semibold">Published in this class</th>
                  <th className="py-3 px-3 font-semibold whitespace-nowrap">Visibility</th>
                  <th className="py-3 px-4 text-right font-semibold whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F6F4F0] text-xs">
                {allCourseMaterials.map((mat) => {
                  const pub = pubByMaterialId.get(mat.id);
                  const latestType = getFileTypeBadge(
                    mat.latestVersion.kind,
                    mat.latestVersion.fileName,
                  );
                  const visLabel = visibilityLabel(pub);

                  return (
                    <tr key={mat.id} className="hover:bg-[#FCFBF9] transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-[#FAEDEF] flex items-center justify-center flex-shrink-0">
                            <KindIcon
                              kind={mat.latestVersion.kind}
                              fileName={mat.latestVersion.fileName}
                            />
                          </div>
                          <div>
                            <div className="font-semibold text-gray-900">{mat.title}</div>
                            <div className="text-[11px] text-gray-500">
                              {mat.latestVersion.kind === 'link'
                                ? mat.latestVersion.externalUrl
                                : `${mat.latestVersion.fileName ?? 'File'}${
                                    mat.latestVersion.sizeBytes
                                      ? ` · ${formatFileSize(mat.latestVersion.sizeBytes)}`
                                      : ''
                                  }`}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3 text-gray-700 whitespace-nowrap">
                        {MATERIAL_CATEGORY_LABELS[mat.category] ?? mat.category}
                      </td>

                      <td className="py-3 px-3 font-mono text-gray-800 whitespace-nowrap">
                        v{mat.latestVersion.versionNo} · {latestType}
                      </td>

                      <td className="py-3 px-3 text-gray-700 whitespace-nowrap">
                        {pub && pub.status !== 'draft' ? (
                          <div>
                            <span className="font-semibold text-gray-900">
                              v{pub.version.versionNo}
                            </span>{' '}
                            · {UNIT_LABEL[pub.unitType] ?? pub.unitType} {pub.unitNo} · order{' '}
                            {pub.sortOrder}
                            {pub.releaseAt && (
                              <span className="text-[11px] text-gray-500 block">
                                from {formatDateTime(pub.releaseAt)}
                              </span>
                            )}
                            {!pub.allowDownload && (
                              <span className="ml-1.5 px-1.5 py-0.5 rounded bg-[#FAEDEF] text-[#79152E] text-[10px] font-semibold">
                                View only
                              </span>
                            )}
                          </div>
                        ) : pub && pub.status === 'draft' ? (
                          <span className="text-gray-600">
                            v{pub.version.versionNo} · {UNIT_LABEL[pub.unitType]} {pub.unitNo} ·
                            order {pub.sortOrder} (Draft)
                          </span>
                        ) : (
                          <span className="text-gray-400">Not placed</span>
                        )}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        {pub ? (
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${visibilityBadgeClass(
                              pub.visibility,
                            )}`}
                          >
                            <span className="text-[8px] leading-none">●</span>
                            <span>{visLabel}</span>
                          </span>
                        ) : (
                          <span className="text-gray-400">Not placed</span>
                        )}
                      </td>

                      {/* Row Actions (UI 5 notes 2, 3, 4) */}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 justify-end flex-nowrap">
                          {isClassLecturer && (
                            <button
                              type="button"
                              onClick={() =>
                                setUploadModal({ open: true, targetMaterial: mat })
                              }
                              className="px-2.5 py-1 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer"
                            >
                              Upload version
                            </button>
                          )}

                          {/* Place as draft or move unit/order — available to all class lecturers when not closed */}
                          {!isClosed && isClassLecturer && (
                            <button
                              type="button"
                              onClick={() =>
                                setPlaceTarget({ material: mat, existingPub: pub })
                              }
                              className="px-2.5 py-1 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer"
                            >
                              {pub ? 'Move' : 'Place'}
                            </button>
                          )}

                          {/* Publish / Hide / Show / Switch version / Release settings — Responsible lecturer only, when not closed */}
                          {!isClosed && isResponsibleLecturer && (
                            <>
                              {!pub || pub.status === 'draft' ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPublishTarget({
                                      material: mat,
                                      existingPub: pub,
                                      mode: 'publish',
                                    })
                                  }
                                  className="px-3 py-1 text-xs font-semibold text-white bg-[#79152E] hover:bg-[#621024] rounded-lg shadow-2xs transition-colors cursor-pointer"
                                >
                                  Publish
                                </button>
                              ) : pub.status === 'published' ? (
                                <>
                                  {mat.versionCount > 1 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPublishTarget({
                                          material: mat,
                                          existingPub: pub,
                                          mode: 'switch',
                                        })
                                      }
                                      className="px-2.5 py-1 text-xs font-semibold text-[#79152E] bg-[#FAEDEF] border border-[#F4D9DF] rounded-lg hover:bg-[#f5dde1] transition-colors cursor-pointer"
                                    >
                                      Change version
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPublishTarget({
                                        material: mat,
                                        existingPub: pub,
                                        mode: 'settings',
                                      })
                                    }
                                    className="px-2.5 py-1 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer"
                                  >
                                    Release settings
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleHide(pub)}
                                    className="px-2.5 py-1 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer"
                                  >
                                    Hide
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleShow(pub)}
                                  className="px-2.5 py-1 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer"
                                >
                                  Show
                                </button>
                              )}
                            </>
                          )}

                          <button
                            type="button"
                            onClick={() => setHistoryTarget({ material: mat, publication: pub })}
                            className="px-2.5 py-1 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer"
                          >
                            History
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {grouped.map((group) => (
            <div
              key={`${group.unitType}-${group.unitNo}`}
              className="bg-white rounded-2xl border border-[#EBE8E3] shadow-xs overflow-hidden"
            >
              <div className="px-5 py-3 bg-[#FAF7F5] border-b border-[#EBE8E3] flex items-center justify-between">
                <span className="text-xs font-bold text-[#79152E] uppercase tracking-wide">
                  {UNIT_LABEL[group.unitType] ?? group.unitType} {group.unitNo}
                </span>
                <span className="text-[11px] text-gray-400">
                  {group.items.length} {group.items.length === 1 ? 'item' : 'items'}
                </span>
              </div>
              <div className="divide-y divide-[#F0EDE9]">
                {group.items.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center gap-3 px-5 py-3.5 hover:bg-[#FAF7F5] transition-colors"
                  >
                    <div className="w-9 h-9 rounded-lg bg-[#FAEDEF] flex items-center justify-center flex-shrink-0">
                      <KindIcon kind={p.version.kind} fileName={p.version.fileName} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs sm:text-sm font-semibold text-gray-900 truncate">
                        {p.material.title}
                      </div>
                      <div className="text-[11px] text-gray-500 mt-0.5 flex items-center gap-2">
                        <span>v{p.version.versionNo}</span>
                        <span>·</span>
                        <span>{p.version.fileName ?? 'External link'}</span>
                        {(p.version.sizeBytes ?? 0) > 0 && (
                          <>
                            <span>·</span>
                            <span>{formatFileSize(p.version.sizeBytes)}</span>
                          </>
                        )}
                        {p.publishedAt && (
                          <>
                            <span>·</span>
                            <span>Published {formatDate(p.publishedAt)}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${visibilityBadgeClass(
                          p.visibility,
                        )}`}
                      >
                        {visibilityLabel(p)}
                      </span>
                      {!isClosed && isResponsibleLecturer && (
                        <>
                          {p.status === 'published' ? (
                            <button
                              type="button"
                              onClick={() => handleHide(p)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 cursor-pointer"
                            >
                              <EyeOff className="w-3.5 h-3.5" />
                              <span>Hide</span>
                            </button>
                          ) : p.status === 'hidden' ? (
                            <button
                              type="button"
                              onClick={() => handleShow(p)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Show</span>
                            </button>
                          ) : null}
                        </>
                      )}
                      {p.visibility === 'scheduled' && p.releaseAt && (
                        <span className="text-[11px] text-gray-400 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatDate(p.releaseAt)}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <UploadDialog
        open={uploadModal.open}
        courseId={courseId}
        classId={classDetail.id}
        targetMaterial={uploadModal.targetMaterial}
        onClose={() => setUploadModal({ open: false, targetMaterial: null })}
      />

      <PublishDialog
        classId={classDetail.id}
        classCode={classDetail.classCode}
        target={publishTarget}
        onClose={() => setPublishTarget(null)}
      />

      <PlaceDialog
        classId={classDetail.id}
        target={placeTarget}
        onClose={() => setPlaceTarget(null)}
      />

      <HistoryDialog target={historyTarget} onClose={() => setHistoryTarget(null)} />
    </div>
  );
};
