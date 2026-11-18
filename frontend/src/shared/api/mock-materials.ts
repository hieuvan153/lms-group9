import { ApiError } from './http';
import type {
  HistoryEntry,
  Material,
  MaterialVersion,
  Publication,
  ReleasedMaterial,
  UnitType,
} from '../../features/materials/api';
import { isInlineFile } from '../../features/materials/api';

/**
 * In-memory mock data and handlers for BP2 (Learning materials).
 * Uses clearly invented @lms.test accounts only.
 */

/** Loose shape of a material request payload; each endpoint uses a subset. */
type MaterialsMockBody = {
  materialId?: string;
  materialVersionId?: string;
  unitType?: UnitType;
  unitNo?: number | string;
  sortOrder?: number | string;
  allowDownload?: boolean;
  releaseAt?: string | null;
  availableUntil?: string | null;
  note?: string;
  title?: string;
  category?: string;
  externalUrl?: string | null;
  changeNote?: string | null;
};

export const materialVersionsMap: Record<string, MaterialVersion[]> = {
  'mat-1': [
    {
      id: 'ver-1-2',
      versionNo: 2,
      kind: 'file',
      fileName: 'SE101-Week1-SoftwareProcess-v2.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 2411724,
      externalUrl: null,
      changeNote: 'Updated diagram in section 1.2',
      createdBy: { id: 'user-l1', fullName: 'Lecturer One' },
      createdAt: '2026-09-08T08:00:00.000Z',
    },
    {
      id: 'ver-1-1',
      versionNo: 1,
      kind: 'file',
      fileName: 'SE101-Week1-SoftwareProcess-v1.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 2201500,
      externalUrl: null,
      changeNote: 'Initial version',
      createdBy: { id: 'user-l1', fullName: 'Lecturer One' },
      createdAt: '2026-09-05T08:00:00.000Z',
    },
  ],
  'mat-2': [
    {
      id: 'ver-2-3',
      versionNo: 3,
      kind: 'file',
      fileName: 'SE101-Week2-Requirements-v3.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 3250585,
      externalUrl: null,
      changeNote: 'Added section 2.3 on user stories',
      createdBy: { id: 'user-l1', fullName: 'Lecturer One' },
      createdAt: '2026-09-14T08:00:00.000Z',
    },
    {
      id: 'ver-2-2',
      versionNo: 2,
      kind: 'file',
      fileName: 'SE101-Week2-Requirements-v2.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 3100000,
      externalUrl: null,
      changeNote: 'Fixed figure 3',
      createdBy: { id: 'user-l1', fullName: 'Lecturer One' },
      createdAt: '2026-09-10T08:00:00.000Z',
    },
    {
      id: 'ver-2-1',
      versionNo: 1,
      kind: 'file',
      fileName: 'SE101-Week2-Requirements-v1.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 2900000,
      externalUrl: null,
      changeNote: 'First version',
      createdBy: { id: 'user-l1', fullName: 'Lecturer One' },
      createdAt: '2026-09-05T08:00:00.000Z',
    },
  ],
  'mat-3': [
    {
      id: 'ver-3-1',
      versionNo: 1,
      kind: 'file',
      fileName: 'Quiz1-Preparation-Guide.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      sizeBytes: 184320,
      externalUrl: null,
      changeNote: 'Initial guide',
      createdBy: { id: 'user-l1', fullName: 'Lecturer One' },
      createdAt: '2026-09-14T10:00:00.000Z',
    },
  ],
  'mat-4': [
    {
      id: 'ver-4-1',
      versionNo: 1,
      kind: 'link',
      fileName: null,
      mimeType: null,
      sizeBytes: null,
      externalUrl: 'https://example.org/reading-list',
      changeNote: 'Recommended textbook & references',
      createdBy: { id: 'user-l1', fullName: 'Lecturer One' },
      createdAt: '2026-09-07T09:00:00.000Z',
    },
  ],
  'mat-5': [
    {
      id: 'ver-5-1',
      versionNo: 1,
      kind: 'file',
      fileName: 'Project-Template-Starter.zip',
      mimeType: 'application/zip',
      sizeBytes: 3355443,
      externalUrl: null,
      changeNote: 'Starter template for Group Project',
      createdBy: { id: 'user-l1', fullName: 'Lecturer One' },
      createdAt: '2026-09-15T10:00:00.000Z',
    },
  ],
};

export let materials: Material[] = [
  {
    id: 'mat-1',
    courseId: 'course-se101',
    title: 'Lecture 01 — Software process',
    category: 'lecture',
    description: null,
    createdBy: { id: 'user-l1', fullName: 'Lecturer One' },
    createdAt: '2026-09-05T08:00:00.000Z',
    latestVersion: materialVersionsMap['mat-1'][0],
    versionCount: 2,
  },
  {
    id: 'mat-2',
    courseId: 'course-se101',
    title: 'Lecture 02 — Requirements engineering',
    category: 'lecture',
    description: null,
    createdBy: { id: 'user-l1', fullName: 'Lecturer One' },
    createdAt: '2026-09-05T08:00:00.000Z',
    latestVersion: materialVersionsMap['mat-2'][0],
    versionCount: 3,
  },
  {
    id: 'mat-3',
    courseId: 'course-se101',
    title: 'Quiz 1 preparation guide',
    category: 'exercise',
    description: null,
    createdBy: { id: 'user-l1', fullName: 'Lecturer One' },
    createdAt: '2026-09-14T10:00:00.000Z',
    latestVersion: materialVersionsMap['mat-3'][0],
    versionCount: 1,
  },
  {
    id: 'mat-4',
    courseId: 'course-se101',
    title: 'Reading list',
    category: 'reading',
    description: null,
    createdBy: { id: 'user-l1', fullName: 'Lecturer One' },
    createdAt: '2026-09-07T09:00:00.000Z',
    latestVersion: materialVersionsMap['mat-4'][0],
    versionCount: 1,
  },
  {
    id: 'mat-5',
    courseId: 'course-se101',
    title: 'Project template',
    category: 'other',
    description: null,
    createdBy: { id: 'user-l1', fullName: 'Lecturer One' },
    createdAt: '2026-09-15T10:00:00.000Z',
    latestVersion: materialVersionsMap['mat-5'][0],
    versionCount: 1,
  },
];

export let publications: Publication[] = [
  {
    id: 'pub-1',
    classId: 'class-se101-a',
    material: { id: 'mat-1', title: 'Lecture 01 — Software process', category: 'lecture' },
    version: materialVersionsMap['mat-1'][0],
    unitType: 'week',
    unitNo: 1,
    sortOrder: 1,
    status: 'published',
    visibility: 'shown',
    releaseAt: null,
    availableUntil: null,
    allowDownload: true,
    publishedBy: { id: 'user-l1', fullName: 'Lecturer One' },
    publishedAt: '2026-09-08T10:00:00.000Z',
  },
  {
    id: 'pub-2',
    classId: 'class-se101-a',
    material: {
      id: 'mat-2',
      title: 'Lecture 02 — Requirements engineering',
      category: 'lecture',
    },
    version: materialVersionsMap['mat-2'][1],
    unitType: 'week',
    unitNo: 2,
    sortOrder: 1,
    status: 'published',
    visibility: 'shown',
    releaseAt: null,
    availableUntil: null,
    allowDownload: false,
    publishedBy: { id: 'user-l1', fullName: 'Lecturer One' },
    publishedAt: '2026-09-14T10:00:00.000Z',
  },
  {
    id: 'pub-3',
    classId: 'class-se101-a',
    material: { id: 'mat-3', title: 'Quiz 1 preparation guide', category: 'exercise' },
    version: materialVersionsMap['mat-3'][0],
    unitType: 'week',
    unitNo: 2,
    sortOrder: 2,
    status: 'published',
    visibility: 'scheduled',
    releaseAt: '2026-12-21T08:00:00.000Z',
    availableUntil: null,
    allowDownload: true,
    publishedBy: { id: 'user-l1', fullName: 'Lecturer One' },
    publishedAt: '2026-09-14T10:05:00.000Z',
  },
  {
    id: 'pub-4',
    classId: 'class-se101-a',
    material: { id: 'mat-4', title: 'Reading list', category: 'reading' },
    version: materialVersionsMap['mat-4'][0],
    unitType: 'week',
    unitNo: 1,
    sortOrder: 2,
    status: 'published',
    visibility: 'shown',
    releaseAt: null,
    availableUntil: null,
    allowDownload: true,
    publishedBy: { id: 'user-l1', fullName: 'Lecturer One' },
    publishedAt: '2026-09-08T11:00:00.000Z',
  },
];

export const publicationHistoryMap: Record<string, HistoryEntry[]> = {
  'pub-1': [
    {
      version: {
        id: 'ver-1-2',
        versionNo: 2,
        fileName: 'SE101-Week1-SoftwareProcess-v2.pdf',
        externalUrl: null,
      },
      changedBy: { id: 'user-l1', fullName: 'Lecturer One' },
      changedAt: '2026-09-08T10:00:00.000Z',
      note: 'Published v2 in Week 1',
    },
  ],
  'pub-2': [
    {
      version: {
        id: 'ver-2-2',
        versionNo: 2,
        fileName: 'SE101-Week2-Requirements-v2.pdf',
        externalUrl: null,
      },
      changedBy: { id: 'user-l1', fullName: 'Lecturer One' },
      changedAt: '2026-09-11T14:30:00.000Z',
      note: 'Switched v1 to v2',
    },
    {
      version: {
        id: 'ver-2-1',
        versionNo: 1,
        fileName: 'SE101-Week2-Requirements-v1.pdf',
        externalUrl: null,
      },
      changedBy: { id: 'user-l1', fullName: 'Lecturer One' },
      changedAt: '2026-09-10T09:12:00.000Z',
      note: 'Published v1 in Week 2',
    },
  ],
};

function toReleasedMaterial(p: Publication): ReleasedMaterial {
  return {
    id: p.id,
    classId: p.classId,
    title: p.material.title,
    category: p.material.category,
    unitType: p.unitType,
    unitNo: p.unitNo,
    sortOrder: p.sortOrder,
    kind: p.version.kind,
    fileName: p.version.fileName,
    mimeType: p.version.mimeType,
    sizeBytes: p.version.sizeBytes,
    externalUrl: p.version.externalUrl,
    canOpenInBrowser: p.version.kind === 'file' && isInlineFile(p.version.fileName),
    allowDownload: p.allowDownload,
  };
}

export function handleMockMaterialsRequest(
  upperMethod: string,
  pathname: string,
  rawBody: unknown,
  classesList: Array<{ id: string; status: string }>,
  isStudentCaller: boolean,
): { matched: true; data: unknown } | { matched: false } {
  const body = (rawBody ?? {}) as MaterialsMockBody;
  const classPublicationsMatch = pathname.match(/^\/classes\/([^/]+)\/publications$/);
  if (classPublicationsMatch && upperMethod === 'GET') {
    const rawClassId = classPublicationsMatch[1];
    const classId = rawClassId.replace(/-stu$/, '');
    const list = publications.filter((p) => p.classId === classId);
    if (isStudentCaller || rawClassId.endsWith('-stu')) {
      const released = list
        .filter((p) => p.visibility === 'shown')
        .map((p) => toReleasedMaterial(p));
      return { matched: true, data: released };
    }
    return { matched: true, data: list };
  }

  const classPlacementsMatch = pathname.match(/^\/classes\/([^/]+)\/placements$/);
  if (classPlacementsMatch && upperMethod === 'POST') {
    const classId = classPlacementsMatch[1].replace(/-stu$/, '');
    const cls = classesList.find((c) => c.id === classId);
    if (cls?.status === 'closed') {
      throw new ApiError(409, 'class_closed', 'The class is closed.');
    }
    const mat = materials.find((m) => m.id === body?.materialId);
    if (!mat) throw new ApiError(400, 'validation_failed', 'Material not found.');
    if (publications.some((p) => p.classId === classId && p.material.id === mat.id)) {
      throw new ApiError(
        409,
        'uq_material_publications_class_material',
        'This material already has an entry in the class.',
      );
    }
    const nowIso = new Date().toISOString();
    const createdDraft: Publication = {
      id: `pub-${Date.now()}`,
      classId,
      material: { id: mat.id, title: mat.title, category: mat.category },
      version: mat.latestVersion,
      unitType: body?.unitType ?? 'week',
      unitNo: Number(body?.unitNo ?? 1),
      sortOrder: Number(body?.sortOrder ?? 0),
      status: 'draft',
      visibility: 'draft',
      releaseAt: null,
      availableUntil: null,
      allowDownload: true,
      publishedBy: null,
      publishedAt: null,
    };
    publications = [...publications, createdDraft];
    publicationHistoryMap[createdDraft.id] = [
      {
        version: {
          id: mat.latestVersion.id,
          versionNo: mat.latestVersion.versionNo,
          fileName: mat.latestVersion.fileName,
          externalUrl: mat.latestVersion.externalUrl,
        },
        changedBy: { id: 'user-l1', fullName: 'Lecturer One' },
        changedAt: nowIso,
        note: 'Placed',
      },
    ];
    return { matched: true, data: createdDraft };
  }

  if (classPublicationsMatch && upperMethod === 'POST') {
    const classId = classPublicationsMatch[1].replace(/-stu$/, '');
    const cls = classesList.find((c) => c.id === classId);
    if (cls?.status === 'closed') {
      throw new ApiError(
        409,
        'material_publications_class_closed',
        'The class is closed. Nothing new can be published.',
      );
    }
    const mat = materials.find((m) => m.id === body?.materialId);
    if (!mat) throw new ApiError(400, 'validation_failed', 'Material not found.');
    const versions = materialVersionsMap[mat.id] ?? [mat.latestVersion];
    const ver =
      versions.find((v) => v.id === body?.materialVersionId) ?? mat.latestVersion;
    const allowDownload = body?.allowDownload ?? true;
    if (!allowDownload && (ver.kind !== 'file' || !isInlineFile(ver.fileName))) {
      throw new ApiError(
        409,
        'download_required',
        'Download can be disabled only for PDF and image files.',
      );
    }

    const nowIso = new Date().toISOString();
    const releaseAt: string | null = body?.releaseAt ?? null;
    const availableUntil: string | null = body?.availableUntil ?? null;
    const isScheduled = Boolean(releaseAt && new Date(releaseAt) > new Date());
    const visibility = isScheduled ? ('scheduled' as const) : ('shown' as const);

    const existing = publications.find(
      (p) => p.classId === classId && p.material.id === mat.id,
    );

    if (existing) {
      if (existing.status === 'published') {
        throw new ApiError(
          409,
          'already_published',
          'This material is already published in the class.',
        );
      }
      const updated: Publication = {
        ...existing,
        version: ver,
        unitType: body?.unitType ?? existing.unitType,
        unitNo: Number(body?.unitNo ?? existing.unitNo),
        sortOrder: Number(body?.sortOrder ?? existing.sortOrder),
        status: 'published',
        visibility,
        releaseAt,
        availableUntil,
        allowDownload,
        publishedBy: { id: 'user-l1', fullName: 'Lecturer One' },
        publishedAt: nowIso,
      };
      publications = publications.map((p) => (p.id === existing.id ? updated : p));
      publicationHistoryMap[existing.id] = [
        {
          version: {
            id: ver.id,
            versionNo: ver.versionNo,
            fileName: ver.fileName,
            externalUrl: ver.externalUrl,
          },
          changedBy: { id: 'user-l1', fullName: 'Lecturer One' },
          changedAt: nowIso,
          note: 'Published',
        },
        ...(publicationHistoryMap[existing.id] ?? []),
      ];
      return { matched: true, data: updated };
    }

    const createdPub: Publication = {
      id: `pub-${Date.now()}`,
      classId,
      material: { id: mat.id, title: mat.title, category: mat.category },
      version: ver,
      unitType: body?.unitType ?? 'week',
      unitNo: Number(body?.unitNo ?? 1),
      sortOrder: Number(body?.sortOrder ?? 1),
      status: 'published',
      visibility,
      releaseAt,
      availableUntil,
      allowDownload,
      publishedBy: { id: 'user-l1', fullName: 'Lecturer One' },
      publishedAt: nowIso,
    };
    publications = [...publications, createdPub];
    publicationHistoryMap[createdPub.id] = [
      {
        version: {
          id: ver.id,
          versionNo: ver.versionNo,
          fileName: ver.fileName,
          externalUrl: ver.externalUrl,
        },
        changedBy: { id: 'user-l1', fullName: 'Lecturer One' },
        changedAt: nowIso,
        note: `Published v${ver.versionNo} in Week ${createdPub.unitNo}`,
      },
    ];
    return { matched: true, data: createdPub };
  }

  const pubItemMatch = pathname.match(/^\/publications\/([^/]+)$/);
  if (pubItemMatch && upperMethod === 'PATCH') {
    const pubId = pubItemMatch[1];
    const pub = publications.find((p) => p.id === pubId);
    if (!pub) throw new ApiError(404, 'not_found', 'Publication not found.');
    const cls = classesList.find((c) => c.id === pub.classId);
    if (cls?.status === 'closed') {
      throw new ApiError(409, 'class_closed', 'The class is closed.');
    }
    const nextAllowDownload =
      body?.allowDownload !== undefined ? Boolean(body.allowDownload) : pub.allowDownload;
    if (
      !nextAllowDownload &&
      (pub.version.kind !== 'file' || !isInlineFile(pub.version.fileName))
    ) {
      throw new ApiError(
        409,
        'download_required',
        'Download can be disabled only for PDF and image files.',
      );
    }
    const nextReleaseAt =
      body?.releaseAt !== undefined ? body.releaseAt : pub.releaseAt;
    const nextAvailableUntil =
      body?.availableUntil !== undefined ? body.availableUntil : pub.availableUntil;
    const isSched = Boolean(nextReleaseAt && new Date(nextReleaseAt) > new Date());
    const updated: Publication = {
      ...pub,
      unitType: body?.unitType ?? pub.unitType,
      unitNo: body?.unitNo !== undefined ? Number(body.unitNo) : pub.unitNo,
      sortOrder: body?.sortOrder !== undefined ? Number(body.sortOrder) : pub.sortOrder,
      releaseAt: nextReleaseAt,
      availableUntil: nextAvailableUntil,
      allowDownload: nextAllowDownload,
      visibility:
        pub.status === 'published'
          ? isSched
            ? 'scheduled'
            : 'shown'
          : pub.visibility,
    };
    publications = publications.map((p) => (p.id === pubId ? updated : p));
    return { matched: true, data: updated };
  }

  const pubSwitchVerMatch = pathname.match(/^\/publications\/([^/]+)\/version$/);
  if (pubSwitchVerMatch && upperMethod === 'PUT') {
    const pubId = pubSwitchVerMatch[1];
    const pub = publications.find((p) => p.id === pubId);
    if (!pub) throw new ApiError(404, 'not_found', 'Publication not found.');
    const cls = classesList.find((c) => c.id === pub.classId);
    if (cls?.status === 'closed') {
      throw new ApiError(409, 'class_closed', 'The class is closed.');
    }
    const versions = materialVersionsMap[pub.material.id] ?? [pub.version];
    const nextVer =
      versions.find((v) => v.id === body?.materialVersionId) ?? versions[0];
    if (nextVer.id === pub.version.id) {
      throw new ApiError(
        409,
        'version_unchanged',
        'This version is already published.',
      );
    }
    const nowIso = new Date().toISOString();
    const updated: Publication = { ...pub, version: nextVer };
    publications = publications.map((p) => (p.id === pubId ? updated : p));
    publicationHistoryMap[pubId] = [
      {
        version: {
          id: nextVer.id,
          versionNo: nextVer.versionNo,
          fileName: nextVer.fileName,
          externalUrl: nextVer.externalUrl,
        },
        changedBy: { id: 'user-l1', fullName: 'Lecturer One' },
        changedAt: nowIso,
        note: body?.note || `Switched v${pub.version.versionNo} to v${nextVer.versionNo}`,
      },
      ...(publicationHistoryMap[pubId] ?? []),
    ];
    return { matched: true, data: updated };
  }

  const pubHideMatch = pathname.match(/^\/publications\/([^/]+)\/hide$/);
  if (pubHideMatch && upperMethod === 'POST') {
    const id = pubHideMatch[1];
    publications = publications.map((p) =>
      p.id === id
        ? { ...p, status: 'hidden' as const, visibility: 'hidden' as const }
        : p,
    );
    return { matched: true, data: publications.find((p) => p.id === id) };
  }

  const pubShowMatch = pathname.match(/^\/publications\/([^/]+)\/show$/);
  if (pubShowMatch && upperMethod === 'POST') {
    const id = pubShowMatch[1];
    publications = publications.map((p) => {
      if (p.id !== id) return p;
      const isSched = Boolean(p.releaseAt && new Date(p.releaseAt) > new Date());
      return {
        ...p,
        status: 'published' as const,
        visibility: isSched ? ('scheduled' as const) : ('shown' as const),
        publishedAt: p.publishedAt ?? new Date().toISOString(),
        publishedBy: p.publishedBy ?? { id: 'user-l1', fullName: 'Lecturer One' },
      };
    });
    return { matched: true, data: publications.find((p) => p.id === id) };
  }

  const pubHistoryMatch = pathname.match(/^\/publications\/([^/]+)\/history$/);
  if (pubHistoryMatch && upperMethod === 'GET') {
    const id = pubHistoryMatch[1];
    return { matched: true, data: publicationHistoryMap[id] ?? [] };
  }

  const courseMaterialsMatch = pathname.match(/^\/courses\/([^/]+)\/materials$/);
  if (courseMaterialsMatch && upperMethod === 'GET') {
    const courseId = courseMaterialsMatch[1];
    return {
      matched: true,
      data: materials.filter((m) => m.courseId === courseId),
    };
  }

  if (courseMaterialsMatch && upperMethod === 'POST') {
    const courseId = courseMaterialsMatch[1];
    const fd = rawBody instanceof FormData ? rawBody : null;
    const title = fd
      ? String(fd.get('title') ?? 'New Material')
      : String(body?.title ?? 'New Material');
    const category = (
      fd ? String(fd.get('category') ?? 'lecture') : String(body?.category ?? 'lecture')
    ) as Material['category'];
    const externalUrl = fd
      ? fd.get('externalUrl')
        ? String(fd.get('externalUrl'))
        : null
      : (body?.externalUrl ?? null);
    const uploadedFile = fd ? (fd.get('file') as File | null) : null;

    const newMatId = `mat-${Date.now()}`;
    const ver1: MaterialVersion = {
      id: `ver-${Date.now()}`,
      versionNo: 1,
      kind: externalUrl ? 'link' : 'file',
      fileName: externalUrl ? null : (uploadedFile?.name ?? 'Uploaded-Document.pdf'),
      mimeType: externalUrl ? null : (uploadedFile?.type || 'application/pdf'),
      sizeBytes: externalUrl ? null : (uploadedFile?.size ?? 1048576),
      externalUrl,
      changeNote: 'Initial version',
      createdBy: { id: 'user-l1', fullName: 'Lecturer One' },
      createdAt: new Date().toISOString(),
    };

    materialVersionsMap[newMatId] = [ver1];
    const createdMat: Material = {
      id: newMatId,
      courseId,
      title,
      category,
      description: null,
      createdBy: { id: 'user-l1', fullName: 'Lecturer One' },
      createdAt: ver1.createdAt,
      latestVersion: ver1,
      versionCount: 1,
    };
    materials = [...materials, createdMat];
    return { matched: true, data: { ...createdMat, versions: [ver1] } };
  }

  const materialVersionsUploadMatch = pathname.match(/^\/materials\/([^/]+)\/versions$/);
  if (materialVersionsUploadMatch && upperMethod === 'POST') {
    const matId = materialVersionsUploadMatch[1];
    const mat = materials.find((m) => m.id === matId);
    if (!mat) throw new ApiError(404, 'not_found', 'Material not found.');

    const fd = rawBody instanceof FormData ? rawBody : null;
    const changeNote = fd
      ? fd.get('changeNote')
        ? String(fd.get('changeNote'))
        : null
      : (body?.changeNote ?? null);
    const externalUrl = fd
      ? fd.get('externalUrl')
        ? String(fd.get('externalUrl'))
        : null
      : (body?.externalUrl ?? null);
    const uploadedFile = fd ? (fd.get('file') as File | null) : null;

    const existingVers = materialVersionsMap[matId] ?? [mat.latestVersion];
    const nextNo = (existingVers[0]?.versionNo ?? mat.versionCount) + 1;

    const newVer: MaterialVersion = {
      id: `ver-${Date.now()}`,
      versionNo: nextNo,
      kind: externalUrl ? 'link' : 'file',
      fileName: externalUrl
        ? null
        : (uploadedFile?.name ?? `${mat.title.replace(/\s+/g, '-')}-v${nextNo}.pdf`),
      mimeType: externalUrl ? null : (uploadedFile?.type || 'application/pdf'),
      sizeBytes: externalUrl ? null : (uploadedFile?.size ?? 1572864),
      externalUrl,
      changeNote: changeNote ?? `Version ${nextNo}`,
      createdBy: { id: 'user-l1', fullName: 'Lecturer One' },
      createdAt: new Date().toISOString(),
    };

    materialVersionsMap[matId] = [newVer, ...existingVers];
    materials = materials.map((m) =>
      m.id === matId
        ? { ...m, latestVersion: newVer, versionCount: nextNo }
        : m,
    );
    return { matched: true, data: newVer };
  }

  const materialMatch = pathname.match(/^\/materials\/([^/]+)$/);
  if (materialMatch && upperMethod === 'GET') {
    const id = materialMatch[1];
    const mat = materials.find((m) => m.id === id);
    if (!mat) return { matched: true, data: null };
    const versions = materialVersionsMap[id] ?? [mat.latestVersion];
    return { matched: true, data: { ...mat, versions } };
  }

  return { matched: false };
}
