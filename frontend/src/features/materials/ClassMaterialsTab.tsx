import React, { useMemo, useRef, useState } from 'react';
import { useOutletContext, useParams } from 'react-router-dom';
import type { ClassDetail } from '../classes/api';
import { useClass } from '../classes/api';
import { useSession } from '../../shared/api/session';
import { useRoleView } from '../../app/role-view';
import { NotAllowedPage } from '../../app/NotAllowedPage';
import {
  ALLOWED_EXTENSIONS,
  formatFileSize,
  isInlineFile,
  Material,
  MATERIAL_CATEGORY_LABELS,
  MaterialCategory,
  MAX_FILE_BYTES,
  Publication,
  publicationFileUrl,
  UnitType,
  useClassPublications,
  useCourseMaterials,
  useCreateMaterial,
  useHidePublication,
  useMaterial,
  usePublicationHistory,
  usePublishMaterial,
  useShowPublication,
  useSwitchVersion,
  useUploadVersion,
} from './api';
import { Dialog } from '../../shared/ui/Dialog';
import { DialogActions, ErrorBanner, FormField } from '../../shared/ui/FormField';
import { formatDate, formatDateTime, getErrorMessage } from '../../shared/ui/format';
import {
  FileText,
  Link2,
  Eye,
  Download,
  EyeOff,
  Upload,
  ExternalLink,
  Clock,
  Plus,
  History,
  Image as ImageIcon,
  Archive,
  Send,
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
  if (!p) return 'Not published';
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

export const ClassMaterialsTab: React.FC = () => {
  const { classId = '' } = useParams<{ classId: string }>();
  const outletClass = useOutletContext<ClassDetail | undefined>();
  const { data: fetchedClass } = useClass(outletClass ? undefined : classId);
  const classDetail = outletClass ?? fetchedClass;

  const { data: user } = useSession();
  const [roleView] = useRoleView(user?.roles ?? []);

  const isAdmin = roleView === 'ADMIN';
  const isStudent = roleView === 'STUDENT';
  const isLecturer = roleView === 'LECTURER';
  const isResponsibleLecturer =
    isLecturer && (classDetail?.myRole === 'responsible' || !classDetail?.myRole);
  const isClosed = Boolean(classDetail?.readOnly || classDetail?.status === 'closed');

  const courseId = classDetail?.course.id;
  const { data: publications = [], isLoading: pubLoading } = useClassPublications(classDetail?.id);
  const { data: courseMaterials = [], isLoading: matLoading } = useCourseMaterials(courseId);

  const createMaterialMutation = useCreateMaterial(courseId, classDetail?.id);
  const uploadVersionMutation = useUploadVersion(courseId, classDetail?.id);
  const publishMutation = usePublishMaterial(classDetail?.id);
  const switchVersionMutation = useSwitchVersion(classDetail?.id);
  const hideMutation = useHidePublication(classDetail?.id);
  const showMutation = useShowPublication(classDetail?.id);

  const [viewMode, setViewMode] = useState<'grouped' | 'table'>('table');
  const [pageError, setPageError] = useState<string | null>(null);
  const [previewPub, setPreviewPub] = useState<Publication | null>(null);

  // Dialog states
  const [newMaterialOpen, setNewMaterialOpen] = useState(false);
  const [uploadTarget, setUploadTarget] = useState<Material | null>(null);
  const [publishTarget, setPublishTarget] = useState<{
    material: Material;
    existingPub?: Publication;
  } | null>(null);
  const [historyTarget, setHistoryTarget] = useState<{
    material: Material;
    publication?: Publication;
  } | null>(null);

  // Form states for Create / Upload version
  const [matTitle, setMatTitle] = useState('');
  const [matCategory, setMatCategory] = useState<MaterialCategory>('lecture');
  const [matDescription, setMatDescription] = useState('');
  const [sourceKind, setSourceKind] = useState<'file' | 'link'>('file');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [externalUrl, setExternalUrl] = useState('');
  const [changeNote, setChangeNote] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Form states for Publish dialog
  const [pubVersionId, setPubVersionId] = useState('');
  const [pubUnitType, setPubUnitType] = useState<UnitType>('week');
  const [pubUnitNo, setPubUnitNo] = useState<number>(1);
  const [pubSortOrder, setPubSortOrder] = useState<number>(1);
  const [pubReleaseAt, setPubReleaseAt] = useState('');
  const [pubAvailableUntil, setPubAvailableUntil] = useState('');
  const [pubAllowDownload, setPubAllowDownload] = useState(true);
  const [pubNote, setPubNote] = useState('');
  const [pubError, setPubError] = useState<string | null>(null);

  const activeMaterialIdForDetail =
    publishTarget?.material.id ?? historyTarget?.material.id ?? undefined;
  const { data: materialDetail } = useMaterial(activeMaterialIdForDetail);
  const { data: pubHistory = [] } = usePublicationHistory(historyTarget?.publication?.id);

  // Group publications by week / chapter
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

  // Students only see shown materials
  const visibleForStudent = useMemo(() => {
    return grouped
      .map((g) => ({
        ...g,
        items: g.items.filter((p) => p.visibility === 'shown'),
      }))
      .filter((g) => g.items.length > 0);
  }, [grouped]);

  // Map publications by materialId for the Lecturer table (UI 5)
  const pubByMaterialId = useMemo(() => {
    const map = new Map<string, Publication>();
    for (const p of publications) {
      map.set(p.material.id, p);
    }
    return map;
  }, [publications]);

  // Combined course materials list (fallback to publications if courseMaterials is empty)
  const allCourseMaterials = useMemo<Material[]>(() => {
    if (courseMaterials.length > 0) return courseMaterials;
    return publications.map((p) => ({
      id: p.material.id,
      courseId: courseId ?? 'course-se101',
      title: p.material.title,
      category: p.material.category,
      description: null,
      createdBy: p.publishedBy ?? { id: 'user-l1', fullName: 'Lecturer One' },
      createdAt: p.version.createdAt,
      latestVersion: p.version,
      versionCount: p.version.versionNo,
    }));
  }, [courseMaterials, publications, courseId]);

  // Admin role alone does not open class materials (BR12 / Decision of 13 Nov 2026)
  if (isAdmin) {
    return <NotAllowedPage />;
  }

  if (pubLoading || matLoading) {
    return <div className="p-8 text-center text-xs text-gray-500">Loading materials...</div>;
  }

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

  const resetUploadForm = () => {
    setMatTitle('');
    setMatCategory('lecture');
    setMatDescription('');
    setSourceKind('file');
    setSelectedFile(null);
    setExternalUrl('');
    setChangeNote('');
    setUploadError(null);
  };

  const openNewMaterialDialog = () => {
    resetUploadForm();
    setNewMaterialOpen(true);
  };

  const openUploadVersionDialog = (mat: Material) => {
    resetUploadForm();
    setSourceKind(mat.latestVersion.kind);
    setUploadTarget(mat);
  };

  const openPublishModal = (mat: Material, existingPub?: Publication) => {
    setPubError(null);
    setPubVersionId(mat.latestVersion.id);
    setPubUnitType(existingPub?.unitType ?? 'week');
    setPubUnitNo(existingPub?.unitNo ?? 2);
    setPubSortOrder(existingPub ? existingPub.sortOrder : 1);
    setPubReleaseAt(existingPub?.releaseAt ? existingPub.releaseAt.slice(0, 16) : '');
    setPubAvailableUntil(
      existingPub?.availableUntil ? existingPub.availableUntil.slice(0, 16) : '',
    );
    const canDisableDownload =
      mat.latestVersion.kind === 'file' && isInlineFile(mat.latestVersion.fileName);
    setPubAllowDownload(canDisableDownload ? (existingPub?.allowDownload ?? true) : true);
    setPubNote('');
    setPublishTarget({ material: mat, existingPub });
  };

  const validateFileSelection = (file: File | null): string | null => {
    if (!file) return 'Please select a file to upload.';
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return `File type ".${ext}" is not allowed. Allowed types: PDF, Word, PowerPoint, Excel, image, zip.`;
    }
    if (file.size > MAX_FILE_BYTES) {
      return 'File is larger than 50 MB — not uploaded.';
    }
    return null;
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setUploadError(null);
    if (file) {
      const err = validateFileSelection(file);
      if (err) {
        setUploadError(err);
        setSelectedFile(null);
        return;
      }
    }
    setSelectedFile(file);
  };

  const handleCreateOrUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);

    if (newMaterialOpen && !matTitle.trim()) {
      setUploadError('Title is required.');
      return;
    }

    if (sourceKind === 'file') {
      const fileErr = validateFileSelection(selectedFile);
      if (fileErr) {
        setUploadError(fileErr);
        return;
      }
    } else {
      const trimmedUrl = externalUrl.trim();
      if (!trimmedUrl || !/^https?:\/\/.+/i.test(trimmedUrl)) {
        setUploadError('Please enter a valid web link starting with http:// or https://');
        return;
      }
    }

    try {
      if (newMaterialOpen) {
        await createMaterialMutation.mutateAsync({
          title: matTitle.trim(),
          category: matCategory,
          description: matDescription.trim() || undefined,
          file: sourceKind === 'file' ? selectedFile : null,
          externalUrl: sourceKind === 'link' ? externalUrl.trim() : undefined,
        });
        setNewMaterialOpen(false);
      } else if (uploadTarget) {
        await uploadVersionMutation.mutateAsync({
          materialId: uploadTarget.id,
          changeNote: changeNote.trim() || undefined,
          file: sourceKind === 'file' ? selectedFile : null,
          externalUrl: sourceKind === 'link' ? externalUrl.trim() : undefined,
        });
        setUploadTarget(null);
      }
    } catch (err) {
      setUploadError(getErrorMessage(err, 'Could not upload material version.'));
    }
  };

  const handlePublishSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!publishTarget) return;
    setPubError(null);

    if (pubReleaseAt && pubAvailableUntil) {
      if (new Date(pubAvailableUntil) <= new Date(pubReleaseAt)) {
        setPubError('The end time must be after the release time.');
        return;
      }
    }

    const { material, existingPub } = publishTarget;
    const chosenVersionId = pubVersionId || material.latestVersion.id;

    try {
      if (existingPub && existingPub.status === 'published') {
        // Switch published version
        await switchVersionMutation.mutateAsync({
          publicationId: existingPub.id,
          materialVersionId: chosenVersionId,
          note: pubNote.trim() || undefined,
        });
      } else {
        await publishMutation.mutateAsync({
          materialId: material.id,
          materialVersionId: chosenVersionId,
          unitType: pubUnitType,
          unitNo: Number(pubUnitNo),
          sortOrder: Number(pubSortOrder),
          releaseAt: pubReleaseAt ? new Date(pubReleaseAt).toISOString() : null,
          availableUntil: pubAvailableUntil ? new Date(pubAvailableUntil).toISOString() : null,
          allowDownload: pubAllowDownload,
        });
      }
      setPublishTarget(null);
    } catch (err) {
      setPubError(getErrorMessage(err, 'Could not publish material.'));
    }
  };

  const handleStudentOpen = (p: Publication) => {
    if (p.version.kind === 'link' && p.version.externalUrl) {
      window.open(p.version.externalUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    setPreviewPub(p);
  };

  const handleStudentDownload = (p: Publication) => {
    const link = document.createElement('a');
    link.href = publicationFileUrl(p.id, true);
    link.download = p.version.fileName ?? `${p.material.title}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const availableVersions = materialDetail?.versions ?? (publishTarget ? [publishTarget.material.latestVersion] : []);
  const selectedVersionObj =
    availableVersions.find((v) => v.id === pubVersionId) ?? publishTarget?.material.latestVersion;
  const canToggleAllowDownload =
    selectedVersionObj?.kind === 'file' && isInlineFile(selectedVersionObj.fileName);

  // ============================================================================
  // STUDENT VIEW (UI 3: Class materials grouped by chapter or week)
  // ============================================================================
  if (isStudent) {
    return (
      <div data-testid="student-materials-page" className="w-full space-y-5">
        <ErrorBanner message={pageError} />

        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-extrabold text-gray-900">Class materials</h2>
            <p className="text-xs text-gray-500">
              Published learning materials, grouped by teaching week or chapter.
            </p>
          </div>
          <span className="text-xs font-semibold text-gray-500">
            {visibleForStudent.reduce((acc, g) => acc + g.items.length, 0)} released items
          </span>
        </div>

        {visibleForStudent.length === 0 ? (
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
          visibleForStudent.map((group) => (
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
                {group.items.map((p) => {
                  const isLink = p.version.kind === 'link';
                  const canOpenInline = !isLink && isInlineFile(p.version.fileName);
                  const typeBadge = getFileTypeBadge(p.version.kind, p.version.fileName);
                  const sizeLabel = formatFileSize(p.version.sizeBytes);

                  return (
                    <div
                      key={p.id}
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
                            {p.material.title}
                          </div>
                          <div className="text-[11px] text-gray-500 mt-0.5 flex items-center gap-2 flex-wrap">
                            <span>
                              {isLink
                                ? 'External link'
                                : (p.version.fileName ?? MATERIAL_CATEGORY_LABELS[p.material.category])}
                            </span>
                            {sizeLabel && (
                              <>
                                <span>·</span>
                                <span>{sizeLabel}</span>
                              </>
                            )}
                            {p.publishedAt && (
                              <>
                                <span>·</span>
                                <span>Released {formatDate(p.publishedAt)}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Student Actions: Open / Download / Open link / View only */}
                      <div className="flex items-center gap-2 flex-shrink-0 self-end sm:self-center">
                        {!isLink && !p.allowDownload && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FAEDEF] text-[#79152E] border border-[#F4D9DF]">
                            View only
                          </span>
                        )}

                        {isLink ? (
                          <a
                            href={p.version.externalUrl ?? '#'}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold border border-gray-300 bg-white hover:bg-gray-50 text-gray-800 transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Open link</span>
                          </a>
                        ) : (
                          <>
                            {canOpenInline && (
                              <button
                                type="button"
                                onClick={() => handleStudentOpen(p)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold border border-gray-300 bg-white hover:bg-gray-50 text-gray-800 transition-colors cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Open</span>
                              </button>
                            )}
                            {p.allowDownload && (
                              <button
                                type="button"
                                onClick={() => handleStudentDownload(p)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold border border-gray-300 bg-white hover:bg-gray-50 text-gray-800 transition-colors cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>Download</span>
                              </button>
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

        {/* Inline Browser Preview Modal for PDF / Images */}
        <Dialog
          open={Boolean(previewPub)}
          title={previewPub ? `${previewPub.material.title} — Browser Viewer` : 'Preview'}
          onClose={() => setPreviewPub(null)}
          width={640}
        >
          {previewPub && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-gray-600 bg-[#FAF9F7] p-3 rounded-xl border border-[#EBE8E3]">
                <div>
                  <span className="font-bold text-gray-900">
                    {previewPub.version.fileName ?? previewPub.material.title}
                  </span>{' '}
                  · {formatFileSize(previewPub.version.sizeBytes)}
                </div>
                {!previewPub.allowDownload && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FAEDEF] text-[#79152E]">
                    View only (Download disabled)
                  </span>
                )}
              </div>

              <div className="bg-gray-50 border border-gray-200 rounded-xl p-8 text-center space-y-2">
                <div className="w-12 h-12 rounded-xl bg-[#FAEDEF] text-[#79152E] flex items-center justify-center mx-auto font-bold">
                  {getFileTypeBadge(previewPub.version.kind, previewPub.version.fileName)}
                </div>
                <div className="text-sm font-bold text-gray-900">
                  {previewPub.material.title}
                </div>
                <p className="text-xs text-gray-500 max-w-md mx-auto">
                  Inline browser viewer for{' '}
                  <code className="text-[#79152E] font-mono">
                    {publicationFileUrl(previewPub.id, false)}
                  </code>
                  . Content-Disposition: inline; X-Content-Type-Options: nosniff.
                </p>
              </div>

              <div className="flex justify-end gap-2">
                {previewPub.allowDownload && (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => handleStudentDownload(previewPub)}
                  >
                    Download file
                  </button>
                )}
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => setPreviewPub(null)}
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </Dialog>
      </div>
    );
  }

  // ============================================================================
  // LECTURER VIEW (UI 5: Publish materials + Weekly grouped preview)
  // ============================================================================
  const shownCount = publications.filter((p) => p.visibility === 'shown').length;
  const scheduledCount = publications.filter((p) => p.visibility === 'scheduled').length;
  const hiddenOrDraftCount =
    allCourseMaterials.length - shownCount - scheduledCount;

  return (
    <div data-testid="lecturer-materials-page" className="w-full space-y-5">
      <ErrorBanner message={pageError} />

      {/* 3 Metric Stat Cards matching UI 2 & UI 4 */}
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

      {/* Toolbar: View Switcher & + New material */}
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
              ? `Materials of course ${classDetail?.course.code}. You are the responsible lecturer.`
              : `Materials of course ${classDetail?.course.code}. Supporting lecturers can upload versions and view history.`}
          </span>
        </div>

        {!isClosed && (
          <button
            type="button"
            onClick={openNewMaterialDialog}
            className="inline-flex items-center gap-1.5 bg-[#79152E] hover:bg-[#621024] text-white px-4 py-2 rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>New material</span>
          </button>
        )}
      </div>

      {viewMode === 'table' ? (
        /* UI 5 Table: Material, Category, Latest version, Published in this class, Visibility, Actions */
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
                      {/* Material Title & subtext */}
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

                      {/* Category */}
                      <td className="py-3 px-3 text-gray-700 whitespace-nowrap">
                        {MATERIAL_CATEGORY_LABELS[mat.category] ?? mat.category}
                      </td>

                      {/* Latest version */}
                      <td className="py-3 px-3 font-mono text-gray-800 whitespace-nowrap">
                        v{mat.latestVersion.versionNo} · {latestType}
                      </td>

                      {/* Published in this class */}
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
                          <span className="text-gray-500">
                            Placed in {UNIT_LABEL[pub.unitType]} {pub.unitNo} (Draft)
                          </span>
                        ) : (
                          <span className="text-gray-400">Not published</span>
                        )}
                      </td>

                      {/* Visibility badge */}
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
                          <span className="text-gray-400">—</span>
                        )}
                      </td>

                      {/* Row Actions (UI 5 notes 2, 3, 4) */}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 justify-end flex-nowrap">
                          {!isClosed && (
                            <button
                              type="button"
                              onClick={() => openUploadVersionDialog(mat)}
                              className="px-2.5 py-1 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer"
                            >
                              Upload version
                            </button>
                          )}

                          {/* Middle button changes by state — Responsible lecturer only */}
                          {!isClosed && isResponsibleLecturer && (
                            <>
                              {!pub || pub.status === 'draft' ? (
                                <button
                                  type="button"
                                  onClick={() => openPublishModal(mat, pub)}
                                  className="px-3 py-1 text-xs font-semibold text-white bg-[#79152E] hover:bg-[#621024] rounded-lg shadow-2xs transition-colors cursor-pointer"
                                >
                                  Publish
                                </button>
                              ) : pub.status === 'published' ? (
                                <>
                                  {mat.latestVersion.id !== pub.version.id && (
                                    <button
                                      type="button"
                                      onClick={() => openPublishModal(mat, pub)}
                                      className="px-2.5 py-1 text-xs font-semibold text-[#79152E] bg-[#FAEDEF] border border-[#F4D9DF] rounded-lg hover:bg-[#f5dde1] transition-colors cursor-pointer"
                                    >
                                      Switch to v{mat.latestVersion.versionNo}
                                    </button>
                                  )}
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
        /* Grouped by Week / Chapter view for Lecturer */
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
                        {p.version.sizeBytes && (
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
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleShow(p)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Show</span>
                            </button>
                          )}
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

      {/* ===================================================================== */}
      {/* DIALOG 1: New Material / Upload New Version (UI 5 note 5)             */}
      {/* ===================================================================== */}
      <Dialog
        open={newMaterialOpen || Boolean(uploadTarget)}
        title={newMaterialOpen ? 'New learning material' : 'Upload new version'}
        onClose={() => {
          setNewMaterialOpen(false);
          setUploadTarget(null);
          setUploadError(null);
        }}
        width={480}
      >
        <form onSubmit={handleCreateOrUploadSubmit}>
          <ErrorBanner message={uploadError} />

          {uploadTarget && (
            <div className="mb-4 pb-3 border-b border-gray-100">
              <div className="text-sm font-bold text-gray-900">{uploadTarget.title}</div>
              <div className="text-xs text-gray-500 mt-0.5">
                Latest version: v{uploadTarget.latestVersion.versionNo}. The new one becomes v
                {uploadTarget.latestVersion.versionNo + 1}.
              </div>
            </div>
          )}

          {newMaterialOpen && (
            <>
              <FormField label="Title">
                <input
                  aria-label="Title"
                  type="text"
                  required
                  maxLength={200}
                  placeholder="e.g. Lecture 03 — Domain modeling"
                  value={matTitle}
                  onChange={(e) => setMatTitle(e.target.value)}
                  style={{ width: '100%' }}
                />
              </FormField>

              <FormField label="Category">
                <select
                  aria-label="Category"
                  value={matCategory}
                  onChange={(e) => setMatCategory(e.target.value as MaterialCategory)}
                  style={{ width: '100%' }}
                >
                  <option value="lecture">Lecture</option>
                  <option value="syllabus">Syllabus</option>
                  <option value="reading">Reading</option>
                  <option value="exercise">Exercise</option>
                  <option value="other">Other</option>
                </select>
              </FormField>
            </>
          )}

          <FormField label="Content source">
            <div className="flex items-center gap-5 py-1 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
                <input
                  type="radio"
                  name="sourceKind"
                  checked={sourceKind === 'file'}
                  onChange={() => {
                    setSourceKind('file');
                    setUploadError(null);
                  }}
                />
                <span>File</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
                <input
                  type="radio"
                  name="sourceKind"
                  checked={sourceKind === 'link'}
                  onChange={() => {
                    setSourceKind('link');
                    setUploadError(null);
                  }}
                />
                <span>External link</span>
              </label>
            </div>
          </FormField>

          {sourceKind === 'file' ? (
            <FormField
              label="File"
              hint="PDF, Word, PowerPoint, Excel, image, zip · max 50 MB"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.png,.jpg,.jpeg,.gif,.webp,.zip"
                onChange={handleFileChange}
                className="w-full text-xs border border-dashed border-gray-300 rounded-xl p-3 bg-[#FAF9F7] cursor-pointer"
              />
              {selectedFile && (
                <div className="text-[11px] text-[#009D57] font-semibold mt-1">
                  Selected: {selectedFile.name} ({formatFileSize(selectedFile.size)})
                </div>
              )}
            </FormField>
          ) : (
            <FormField label="External link URL" hint="Must start with http:// or https://">
              <input
                aria-label="External link URL"
                type="url"
                placeholder="https://example.org/reading"
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                style={{ width: '100%' }}
              />
            </FormField>
          )}

          <FormField label="Change note (optional)">
            <input
              aria-label="Change note"
              type="text"
              maxLength={500}
              placeholder="e.g. Added section 2.4 on user stories"
              value={changeNote}
              onChange={(e) => setChangeNote(e.target.value)}
              style={{ width: '100%' }}
            />
          </FormField>

          <DialogActions
            onCancel={() => {
              setNewMaterialOpen(false);
              setUploadTarget(null);
              setUploadError(null);
            }}
            submitLabel="Upload"
            submitDisabled={
              createMaterialMutation.isPending || uploadVersionMutation.isPending
            }
          />
        </form>
      </Dialog>

      {/* ===================================================================== */}
      {/* DIALOG 2: Publish to Class / Switch Version (UI 5 notes 6 & 7)        */}
      {/* ===================================================================== */}
      <Dialog
        open={Boolean(publishTarget)}
        title={
          publishTarget?.existingPub?.status === 'published'
            ? 'Switch published version'
            : `Publish to class ${classDetail?.classCode ?? ''}`
        }
        onClose={() => setPublishTarget(null)}
        width={480}
      >
        {publishTarget && (
          <form onSubmit={handlePublishSubmit}>
            <ErrorBanner message={pubError} />

            <div className="mb-4 pb-3 border-b border-gray-100">
              <div className="text-sm font-bold text-gray-900">
                {publishTarget.material.title}
              </div>
              <div className="text-xs text-gray-500 mt-0.5">
                Students see it from the release time to the end time. One publication per
                material in a class.
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FormField label="Version">
                <select
                  aria-label="Version"
                  value={pubVersionId}
                  onChange={(e) => setPubVersionId(e.target.value)}
                  style={{ width: '100%' }}
                >
                  {availableVersions.map((v) => (
                    <option key={v.id} value={v.id}>
                      v{v.versionNo}
                      {v.id === publishTarget.material.latestVersion.id ? ' (latest)' : ''}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Chapter / week">
                <div className="flex gap-1.5">
                  <select
                    aria-label="Unit type"
                    value={pubUnitType}
                    onChange={(e) => setPubUnitType(e.target.value as UnitType)}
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
                    value={pubUnitNo}
                    onChange={(e) => setPubUnitNo(Number(e.target.value))}
                    style={{ width: '42%' }}
                  />
                </div>
              </FormField>
            </div>

            {publishTarget.existingPub?.status === 'published' ? (
              <FormField label="Note for version switch (optional)">
                <input
                  aria-label="Switch note"
                  type="text"
                  placeholder="e.g. Switched to updated slides"
                  value={pubNote}
                  onChange={(e) => setPubNote(e.target.value)}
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
                      value={pubSortOrder}
                      onChange={(e) => setPubSortOrder(Number(e.target.value))}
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
                        checked={canToggleAllowDownload ? pubAllowDownload : true}
                        disabled={!canToggleAllowDownload}
                        onChange={(e) => setPubAllowDownload(e.target.checked)}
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
                      value={pubReleaseAt}
                      onChange={(e) => setPubReleaseAt(e.target.value)}
                      className="w-full text-xs border border-gray-200 rounded-xl px-2.5 py-2"
                    />
                  </FormField>

                  <FormField label="End time (optional)">
                    <input
                      aria-label="End time"
                      type="datetime-local"
                      value={pubAvailableUntil}
                      onChange={(e) => setPubAvailableUntil(e.target.value)}
                      className="w-full text-xs border border-gray-200 rounded-xl px-2.5 py-2"
                    />
                  </FormField>
                </div>
              </>
            )}

            <DialogActions
              onCancel={() => setPublishTarget(null)}
              submitLabel={
                publishTarget.existingPub?.status === 'published'
                  ? 'Switch version'
                  : 'Publish'
              }
              submitDisabled={publishMutation.isPending || switchVersionMutation.isPending}
            />
          </form>
        )}
      </Dialog>

      {/* ===================================================================== */}
      {/* DIALOG 3: Version History & Publication Changes (UI 5 note 8)         */}
      {/* ===================================================================== */}
      <Dialog
        open={Boolean(historyTarget)}
        title="Version history"
        onClose={() => setHistoryTarget(null)}
        width={520}
      >
        {historyTarget && (
          <div className="space-y-4">
            <div>
              <div className="text-sm font-bold text-gray-900">
                {historyTarget.material.title}
              </div>
              <div className="text-xs text-gray-500">
                Earlier versions are kept and cannot be edited.
              </div>
            </div>

            <div className="divide-y divide-gray-100 border border-[#EBE8E3] rounded-xl overflow-hidden">
              {(materialDetail?.versions ?? [historyTarget.material.latestVersion]).map(
                (ver) => {
                  const isLatest =
                    ver.id === historyTarget.material.latestVersion.id;
                  const isPublishedVer =
                    historyTarget.publication?.version.id === ver.id &&
                    historyTarget.publication?.status === 'published';

                  return (
                    <div
                      key={ver.id}
                      className="px-4 py-3 flex items-center justify-between gap-3 text-xs bg-white"
                    >
                      <div>
                        <span className="font-bold font-mono text-gray-900 mr-2">
                          v{ver.versionNo}
                        </span>
                        <span className="text-gray-500 mr-2">
                          {formatDate(ver.createdAt)}
                        </span>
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
                      </div>
                    </div>
                  );
                },
              )}
            </div>

            {historyTarget.publication && (
              <div>
                <div className="text-xs font-bold text-gray-900 mb-2">
                  Publication changes in this class
                </div>
                {pubHistory.length === 0 ? (
                  <div className="text-xs text-gray-500">
                    {historyTarget.publication.publishedAt
                      ? `${formatDateTime(historyTarget.publication.publishedAt)} — published v${historyTarget.publication.version.versionNo} in ${UNIT_LABEL[historyTarget.publication.unitType]} ${historyTarget.publication.unitNo}`
                      : 'Placed as draft'}
                  </div>
                ) : (
                  <div className="space-y-1.5 text-xs text-gray-600">
                    {pubHistory.map((h, idx) => (
                      <div key={`${h.changedAt}-${idx}`} className="flex items-center gap-2">
                        <span className="font-mono text-[11px] text-gray-500">
                          {formatDateTime(h.changedAt)}
                        </span>
                        <span className="font-semibold text-gray-800">
                          v{h.version.versionNo}
                        </span>
                        <span>by {h.changedBy.fullName}</span>
                        {h.note && <span className="text-gray-500">({h.note})</span>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setHistoryTarget(null)}
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
};
