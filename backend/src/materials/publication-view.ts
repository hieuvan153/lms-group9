import type { Prisma, material_publications } from '../generated/prisma/client.js';
import { extensionOf, isInline } from './file-types.js';
const actor = { select: { id: true, full_name: true } };
export const versionInclude = { users: actor } satisfies Prisma.material_versionsInclude;
export const materialInclude = {
  users: actor,
  material_versions: { include: versionInclude, orderBy: { version_no: 'desc' } },
} satisfies Prisma.materialsInclude;
export const publicationInclude = {
  users: actor,
  material_versions: { include: { ...versionInclude, materials: true } },
} satisfies Prisma.material_publicationsInclude;
export type VersionRow = Prisma.material_versionsGetPayload<{ include: typeof versionInclude }>;
export type MaterialRow = Prisma.materialsGetPayload<{ include: typeof materialInclude }>;
export type PublicationRow = Prisma.material_publicationsGetPayload<{
  include: typeof publicationInclude;
}>;
const person = (user: { id: string; full_name: string }) => ({
  id: user.id,
  fullName: user.full_name,
});
export function visibility(
  p: Pick<material_publications, 'status' | 'release_at' | 'available_until'>,
  now: Date,
) {
  if (p.status !== 'published') return p.status;
  if (p.release_at && p.release_at > now) return 'scheduled';
  if (p.available_until && p.available_until <= now) return 'expired';
  return 'shown';
}
export function versionView(v: VersionRow) {
  return {
    id: v.id,
    versionNo: v.version_no,
    kind: v.storage_key ? 'file' : 'link',
    fileName: v.file_name,
    mimeType: v.mime_type,
    sizeBytes: v.size_bytes,
    externalUrl: v.external_url,
    changeNote: v.change_note,
    createdBy: person(v.users),
    createdAt: v.created_at,
  };
}
export function materialView(m: MaterialRow, detail = false) {
  const base = {
    id: m.id,
    courseId: m.course_id,
    title: m.title,
    category: m.category,
    description: m.description,
    createdBy: person(m.users),
    createdAt: m.created_at,
    latestVersion: versionView(m.material_versions[0]),
    versionCount: m.material_versions.length,
  };
  return detail ? { ...base, versions: m.material_versions.map(versionView) } : base;
}
export function publicationView(p: PublicationRow, now: Date) {
  const m = p.material_versions.materials;
  return {
    id: p.id,
    classId: p.class_id,
    material: { id: m.id, title: m.title, category: m.category },
    version: versionView(p.material_versions),
    unitType: p.unit_type,
    unitNo: p.unit_no,
    sortOrder: p.sort_order,
    status: p.status,
    visibility: visibility(p, now),
    releaseAt: p.release_at,
    availableUntil: p.available_until,
    allowDownload: p.allow_download,
    publishedBy: p.users ? person(p.users) : null,
    publishedAt: p.published_at,
  };
}
export function releasedView(p: PublicationRow) {
  const v = p.material_versions;
  const m = v.materials;
  return {
    id: p.id,
    classId: p.class_id,
    title: m.title,
    category: m.category,
    unitType: p.unit_type,
    unitNo: p.unit_no,
    sortOrder: p.sort_order,
    kind: v.storage_key ? 'file' : 'link',
    fileName: v.file_name,
    mimeType: v.mime_type,
    sizeBytes: v.size_bytes,
    externalUrl: v.external_url,
    canOpenInBrowser: !!v.storage_key && isInline(extensionOf(v.file_name ?? '')),
    allowDownload: p.allow_download,
  };
}
export function historyView(row: {
  material_versions: {
    id: string;
    version_no: number;
    file_name: string | null;
    external_url: string | null;
  };
  users: { id: string; full_name: string };
  changed_at: Date;
  note: string | null;
}) {
  const v = row.material_versions;
  return {
    version: {
      id: v.id,
      versionNo: v.version_no,
      fileName: v.file_name,
      externalUrl: v.external_url,
    },
    changedBy: person(row.users),
    changedAt: row.changed_at,
    note: row.note,
  };
}
