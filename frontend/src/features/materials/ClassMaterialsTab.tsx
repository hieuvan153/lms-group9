import React, { useMemo, useState } from 'react';
import { useOutletContext, useParams } from 'react-router-dom';
import type { ClassDetail } from '../classes/api';
import { useClass } from '../classes/api';
import { useSession } from '../../shared/api/session';
import { useRoleView } from '../../app/role-view';
import {
  Publication,
  useClassPublications,
  useHidePublication,
  useShowPublication,
} from './api';
import { formatDate, getErrorMessage } from '../../shared/ui/format';
import { Button } from '../../components/ui/button';
import {
  FileText,
  Link2,
  Eye,
  Download,
  EyeOff,
  Upload,
  ExternalLink,
  Clock,
} from 'lucide-react';

const UNIT_LABEL: Record<string, string> = {
  week: 'Week',
  chapter: 'Chapter',
};

function KindIcon({ kind }: { kind: 'file' | 'link' }) {
  return kind === 'link' ? (
    <Link2 className="w-4 h-4 text-[#79152E]" />
  ) : (
    <FileText className="w-4 h-4 text-[#79152E]" />
  );
}

function visibilityLabel(p: Publication): string {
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

function visibilityClass(v: string): string {
  switch (v) {
    case 'shown':
      return 'bg-green-50 text-green-700 border-green-200';
    case 'scheduled':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'expired':
      return 'bg-gray-100 text-gray-600 border-gray-200';
    case 'hidden':
      return 'bg-gray-100 text-gray-600 border-gray-200';
    default:
      return 'bg-amber-50 text-amber-700 border-amber-200';
  }
}

export const ClassMaterialsTab: React.FC = () => {
  const { classId = '' } = useParams<{ classId: string }>();
  const outletClass = useOutletContext<ClassDetail | undefined>();
  const { data: fetchedClass } = useClass(outletClass ? undefined : classId);
  const classDetail = outletClass ?? fetchedClass;

  const { data: user } = useSession();
  const [roleView] = useRoleView(user?.roles ?? []);
  const isStudent = roleView === 'STUDENT';

  const { data: publications, isLoading } = useClassPublications(classDetail?.id);

  const hideMutation = useHidePublication(classDetail?.id);
  const showMutation = useShowPublication(classDetail?.id);

  const [error, setError] = useState<string | null>(null);

  const grouped = useMemo(() => {
    if (!publications) return [];
    const map = new Map<string, Publication[]>();
    for (const p of publications) {
      const key = `${p.unitType}-${p.unitNo}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(p);
    }
    return Array.from(map.entries())
      .map(([key, items]) => {
        const [unitType, unitNo] = key.split('-');
        return { unitType, unitNo: Number(unitNo), items: items.sort((a, b) => a.sortOrder - b.sortOrder) };
      })
      .sort((a, b) => a.unitNo - b.unitNo);
  }, [publications]);

  // Students only see shown materials
  const visibleForStudent = useMemo(() => {
    return grouped.map((g) => ({
      ...g,
      items: g.items.filter((p) => p.visibility === 'shown'),
    })).filter((g) => g.items.length > 0);
  }, [grouped]);

  const displayGroups = isStudent ? visibleForStudent : grouped;

  if (isLoading) {
    return <div className="p-8 text-center text-xs text-gray-500">Loading materials...</div>;
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl p-4">
        {error}
      </div>
    );
  }

  if (displayGroups.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-[#EBE8E3] p-12 text-center shadow-xs">
        <div className="w-12 h-12 mx-auto rounded-full bg-[#FAEDEF] text-[#79152E] flex items-center justify-center mb-3">
          <FileText className="w-6 h-6" />
        </div>
        <h3 className="text-sm font-bold text-gray-900 mb-1">No materials yet</h3>
        <p className="text-xs text-gray-500">
          {isStudent
            ? 'The lecturer has not published any learning materials for this class yet.'
            : 'Publish learning materials to this class from the course materials library.'}
        </p>
      </div>
    );
  }

  const handleHide = async (p: Publication) => {
    try {
      setError(null);
      await hideMutation.mutateAsync(p.id);
    } catch (e) {
      setError(getErrorMessage(e));
    }
  };

  const handleShow = async (p: Publication) => {
    try {
      setError(null);
      await showMutation.mutateAsync(p.id);
    } catch (e) {
      setError(getErrorMessage(e));
    }
  };

  return (
    <div className="space-y-5">
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl p-3 flex items-center gap-2">
          {error}
        </div>
      )}

      {displayGroups.map((group) => (
        <div
          key={`${group.unitType}-${group.unitNo}`}
          className="bg-white rounded-2xl border border-[#EBE8E3] shadow-xs overflow-hidden"
        >
          <div className="px-5 py-3 bg-[#FAF7F5] border-b border-[#EBE8E3] flex items-center justify-between">
            <span className="text-xs font-bold text-[#79152E] uppercase tracking-wide">
              {UNIT_LABEL[group.unitType] ?? group.unitType} {group.unitNo}
            </span>
            <span className="text-[11px] text-gray-400">{group.items.length} item{group.items.length !== 1 ? 's' : ''}</span>
          </div>
          <div className="divide-y divide-[#F0EDE9]">
            {group.items.map((p) => (
              <div
                key={p.id}
                className="flex items-center gap-3 px-5 py-3.5 hover:bg-[#FAF7F5] transition-colors"
              >
                <div className="w-9 h-9 rounded-lg bg-[#FAEDEF] flex items-center justify-center flex-shrink-0">
                  <KindIcon kind={p.version.kind} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-gray-900 truncate">
                    {p.material.title}
                  </div>
                  <div className="text-[11px] text-gray-500 mt-0.5 flex items-center gap-2">
                    <span>{p.version.fileName ?? 'External link'}</span>
                    {p.version.sizeBytes && (
                      <>
                        <span>·</span>
                        <span>{(p.version.sizeBytes / 1024 / 1024).toFixed(1)} MB</span>
                      </>
                    )}
                    {!isStudent && p.publishedAt && (
                      <>
                        <span>·</span>
                        <span>Published {formatDate(p.publishedAt)}</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Student view: open / download */}
                {isStudent ? (
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {p.version.kind === 'link' ? (
                      <a
                        href={p.version.externalUrl ?? '#'}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 h-8 rounded-md px-3 text-xs font-medium border border-gray-300 bg-white hover:bg-gray-50 text-gray-900"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Open
                      </a>
                    ) : (
                      <>
                        <Button variant="outline" size="sm">
                          <Eye className="w-3.5 h-3.5" />
                          Open
                        </Button>
                        {p.allowDownload && (
                          <Button variant="outline" size="sm">
                            <Download className="w-3.5 h-3.5" />
                            Download
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                ) : (
                  /* Lecturer view: status badge + actions */
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${visibilityClass(p.visibility)}`}
                    >
                      {visibilityLabel(p)}
                    </span>
                    {p.visibility === 'shown' ? (
                      <Button variant="ghost" size="sm" onClick={() => handleHide(p)}>
                        <EyeOff className="w-3.5 h-3.5" />
                        Hide
                      </Button>
                    ) : p.visibility === 'hidden' || p.visibility === 'draft' ? (
                      <Button variant="ghost" size="sm" onClick={() => handleShow(p)}>
                        <Eye className="w-3.5 h-3.5" />
                        Show
                      </Button>
                    ) : p.visibility === 'scheduled' ? (
                      <span className="text-[11px] text-gray-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatDate(p.releaseAt ?? '')}
                      </span>
                    ) : null}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}

      {!isStudent && (
        <div className="flex justify-end pt-2">
          <Button variant="outline" size="sm">
            <Upload className="w-3.5 h-3.5" />
            Publish from course materials
          </Button>
        </div>
      )}
    </div>
  );
};
