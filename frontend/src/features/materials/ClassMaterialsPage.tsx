import React, { useMemo } from 'react';
import { ReleasedMaterial, useReleasedMaterials } from './api';
import { ReleasedMaterialRow } from './ReleasedMaterialRow';
import { ErrorBanner } from '../../shared/ui/FormField';
import { getErrorMessage } from '../../shared/ui/format';
import { FileText } from 'lucide-react';

const UNIT_LABEL: Record<string, string> = {
  week: 'Week',
  chapter: 'Chapter',
};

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
  const { data: releasedMaterials = [], isLoading, error } = useReleasedMaterials(classId);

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

  const errorMessage = error ? getErrorMessage(error, 'Could not load class materials.') : null;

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
          {releasedMaterials.length} released {releasedMaterials.length === 1 ? 'item' : 'items'}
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
              {group.items.map((item) => (
                <ReleasedMaterialRow key={item.id} item={item} />
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
};
