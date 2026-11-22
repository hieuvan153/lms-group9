import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { NotAllowedPage } from '../../app/NotAllowedPage';
import { ApiError } from '../../shared/api/http';
import { ErrorBanner } from '../../shared/ui/FormField';
import { getErrorMessage } from '../../shared/ui/format';
import { isInlineFile, type Publication, type ReleasedMaterial, usePublication } from './api';
import { ReleasedMaterialRow } from './ReleasedMaterialRow';

const UNIT_LABEL: Record<string, string> = { week: 'Week', chapter: 'Chapter' };

/** A lecturer receives the Publication; show it with the same row as a student's entry. */
function toEntry(data: Publication | ReleasedMaterial): ReleasedMaterial {
  if (!('material' in data)) return data;
  const { version } = data;
  return {
    id: data.id,
    classId: data.classId,
    title: data.material.title,
    category: data.material.category,
    unitType: data.unitType,
    unitNo: data.unitNo,
    sortOrder: data.sortOrder,
    kind: version.kind,
    fileName: version.fileName,
    mimeType: version.mimeType,
    sizeBytes: version.sizeBytes,
    externalUrl: version.externalUrl,
    canOpenInBrowser: version.kind === 'file' && isInlineFile(version.fileName),
    allowDownload: data.allowDownload,
  };
}

/**
 * Spec 004 T055: the address of one entry, `/classes/:classId/materials/:publicationId`, so a
 * link to a material can be shared; "Not allowed" on 403 (hidden, not released, other class).
 */
export const MaterialLinkPage: React.FC = () => {
  const { classId = '', publicationId } = useParams<{ classId: string; publicationId: string }>();
  const { data, isLoading, error } = usePublication(publicationId);

  if (error instanceof ApiError && error.status === 403) return <NotAllowedPage />;

  return (
    <div data-testid="material-link-page" className="w-full space-y-4">
      <Link
        to={`/classes/${classId}/materials`}
        className="text-xs font-semibold text-[#79152E] hover:underline"
      >
        ← All materials of the class
      </Link>
      <ErrorBanner
        message={error ? getErrorMessage(error, 'Could not load the material.') : null}
      />
      {isLoading && (
        <div className="p-8 text-center text-xs text-gray-500">Loading material...</div>
      )}
      {data && (
        <div className="bg-white rounded-2xl border border-[#EBE8E3] shadow-xs overflow-hidden">
          <div className="px-5 py-3 bg-[#FAF7F5] border-b border-[#EBE8E3]">
            <span className="text-xs font-bold text-[#79152E] uppercase tracking-wide">
              {UNIT_LABEL[data.unitType] ?? data.unitType} {data.unitNo}
            </span>
          </div>
          <ReleasedMaterialRow item={toEntry(data)} />
        </div>
      )}
    </div>
  );
};
