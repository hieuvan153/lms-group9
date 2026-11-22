import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { NotAllowedPage } from '../../app/NotAllowedPage';
import { useRoleView } from '../../app/role-view';
import { ApiError } from '../../shared/api/http';
import { useSession } from '../../shared/api/session';
import { ErrorBanner } from '../../shared/ui/FormField';
import { formatDate, getErrorMessage } from '../../shared/ui/format';
import {
  type Material,
  type MaterialVersion,
  useCourseMaterials,
  useMaterial,
  versionFileUrl,
} from './api';
import { UploadDialog } from './UploadDialog';

const versionLabel = (version: MaterialVersion) =>
  `v${version.versionNo} · ${version.kind === 'link' ? 'External link' : (version.fileName ?? 'File')}`;

/** The versions of one syllabus, newest first, each with a link to its file or address. */
const SyllabusVersions: React.FC<{ materialId: string }> = ({ materialId }) => {
  const { data, isLoading, error } = useMaterial(materialId);
  if (isLoading)
    return <div className="px-4 py-2 text-[11px] text-gray-500">Loading versions...</div>;
  if (error || !data) {
    return <ErrorBanner message={getErrorMessage(error, 'Could not load the versions.')} />;
  }
  return (
    <ul className="px-4 py-2 space-y-1.5">
      {data.versions.map((version) => (
        <li
          key={version.id}
          className="text-[11px] text-gray-600 flex flex-wrap items-center gap-2"
        >
          <a
            href={
              version.kind === 'link' ? (version.externalUrl ?? '#') : versionFileUrl(version.id)
            }
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[#79152E] hover:underline"
          >
            {versionLabel(version)}
          </a>
          <span>·</span>
          <span>{formatDate(version.createdAt)}</span>
          <span>·</span>
          <span>{version.createdBy.fullName}</span>
          {version.changeNote && (
            <>
              <span>·</span>
              <span className="italic">{version.changeNote}</span>
            </>
          )}
        </li>
      ))}
    </ul>
  );
};

/**
 * Spec 004 T024: the Admin keeps the syllabus of a course (`/admin/courses/:courseId/syllabus`).
 * The Admin may create only `syllabus` materials and add versions to them (contracts/api.md).
 */
export const SyllabusPage: React.FC = () => {
  const { courseId = '' } = useParams<{ courseId: string }>();
  const { data: user } = useSession();
  const [roleView] = useRoleView(user?.roles ?? []);
  const { data: materials = [], isLoading, error } = useCourseMaterials(courseId);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [versionTarget, setVersionTarget] = useState<Material | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  if (roleView && roleView !== 'ADMIN') return <NotAllowedPage />;
  if (error instanceof ApiError && error.status === 403) return <NotAllowedPage />;

  const syllabi = materials.filter((material) => material.category === 'syllabus');

  return (
    <div data-testid="syllabus-page" className="w-full">
      <div className="mb-2 text-xs">
        <Link to="/admin/courses" className="text-[#79152E] font-semibold hover:underline">
          ← Courses
        </Link>
      </div>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight">Course syllabus</h1>
          <p className="text-xs text-gray-600 mt-1">
            Upload the syllabus of the course and new versions of it. Lecturers of the course
            publish it to their classes.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setUploadOpen(true)}
          className="px-4 py-2 text-xs font-semibold text-white bg-[#79152E] hover:bg-[#621024] rounded-lg cursor-pointer"
        >
          Upload syllabus
        </button>
      </div>

      <ErrorBanner
        message={error ? getErrorMessage(error, 'Could not load the syllabus.') : null}
      />

      <div className="bg-white border border-[#EBE8E3] rounded-2xl overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-xs text-gray-500">Loading syllabus...</div>
        ) : syllabi.length === 0 ? (
          <div className="p-8 text-center text-xs text-gray-500">
            No syllabus has been uploaded for this course yet.
          </div>
        ) : (
          <ul className="divide-y divide-[#F0EDE9]">
            {syllabi.map((material) => (
              <li key={material.id}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-gray-900 truncate">
                      {material.title}
                    </div>
                    <div className="text-[11px] text-gray-500 mt-0.5">
                      {versionLabel(material.latestVersion)} · updated{' '}
                      {formatDate(material.latestVersion.createdAt)} · {material.versionCount}{' '}
                      {material.versionCount === 1 ? 'version' : 'versions'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      type="button"
                      aria-expanded={expanded === material.id}
                      onClick={() => setExpanded(expanded === material.id ? null : material.id)}
                      className="px-2.5 py-1 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 cursor-pointer"
                    >
                      Versions
                    </button>
                    <button
                      type="button"
                      onClick={() => setVersionTarget(material)}
                      className="px-2.5 py-1 text-xs font-semibold text-[#79152E] bg-[#FAEDEF] border border-[#F4D9DF] rounded-lg hover:bg-[#f5dde1] cursor-pointer"
                    >
                      New version
                    </button>
                  </div>
                </div>
                {expanded === material.id && <SyllabusVersions materialId={material.id} />}
              </li>
            ))}
          </ul>
        )}
      </div>

      <UploadDialog
        open={uploadOpen || versionTarget !== null}
        courseId={courseId}
        targetMaterial={versionTarget}
        fixedCategory="syllabus"
        onClose={() => {
          setUploadOpen(false);
          setVersionTarget(null);
        }}
      />
    </div>
  );
};
