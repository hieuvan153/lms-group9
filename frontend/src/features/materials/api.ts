import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { http } from '../../shared/api/http';

// ---------- Types ----------

export type MaterialKind = 'file' | 'link';
export type MaterialCategory = 'lecture' | 'syllabus' | 'reading' | 'exercise' | 'other';

export interface MaterialVersion {
  id: string;
  versionNo: number;
  kind: MaterialKind;
  fileName: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
  externalUrl: string | null;
  changeNote: string | null;
  createdBy: { id: string; fullName: string };
  createdAt: string;
}

export interface Material {
  id: string;
  courseId: string;
  title: string;
  category: MaterialCategory;
  description: string | null;
  createdBy: { id: string; fullName: string };
  createdAt: string;
  latestVersion: MaterialVersion;
  versionCount: number;
}

export interface MaterialDetail extends Material {
  versions: MaterialVersion[];
}

export type PublicationStatus = 'draft' | 'published' | 'hidden';
export type PublicationVisibility = 'draft' | 'hidden' | 'scheduled' | 'shown' | 'expired';
export type UnitType = 'chapter' | 'week';

export interface Publication {
  id: string;
  classId: string;
  material: { id: string; title: string; category: MaterialCategory };
  version: MaterialVersion;
  unitType: UnitType;
  unitNo: number;
  sortOrder: number;
  status: PublicationStatus;
  visibility: PublicationVisibility;
  releaseAt: string | null;
  availableUntil: string | null;
  allowDownload: boolean;
  publishedBy: { id: string; fullName: string } | null;
  publishedAt: string | null;
}

export interface ReleasedMaterial {
  id: string;
  classId: string;
  title: string;
  category: MaterialCategory;
  unitType: UnitType;
  unitNo: number;
  sortOrder: number;
  kind: MaterialKind;
  fileName: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
  externalUrl: string | null;
  canOpenInBrowser: boolean;
  allowDownload: boolean;
}

export interface HistoryEntry {
  version: {
    id: string;
    versionNo: number;
    fileName: string | null;
    externalUrl: string | null;
  };
  changedBy: { id: string; fullName: string };
  changedAt: string;
  note: string | null;
}

export const MATERIAL_CATEGORY_LABELS: Record<MaterialCategory, string> = {
  lecture: 'Lecture',
  syllabus: 'Syllabus',
  reading: 'Reading',
  exercise: 'Exercise',
  other: 'Other',
};

export const ALLOWED_EXTENSIONS = [
  'pdf',
  'doc',
  'docx',
  'ppt',
  'pptx',
  'xls',
  'xlsx',
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'zip',
];

export const INLINE_EXTENSIONS = ['pdf', 'png', 'jpg', 'jpeg', 'gif', 'webp'];
export const MAX_FILE_BYTES = 52_428_800; // 50 MB

export function isInlineFile(fileName: string | null | undefined): boolean {
  if (!fileName) return false;
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
  return INLINE_EXTENSIONS.includes(ext);
}

export function formatFileSize(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function publicationFileUrl(publicationId: string, download = false): string {
  return `/api/publications/${publicationId}/file${download ? '?download=1' : ''}`;
}

export function versionFileUrl(versionId: string, download = false): string {
  return `/api/material-versions/${versionId}/file${download ? '?download=1' : ''}`;
}

// ---------- Hooks ----------

export function useClassPublications(classId: string | undefined) {
  return useQuery<Publication[]>({
    queryKey: ['publications', classId],
    queryFn: async () => {
      const { data } = await http.get<Publication[]>(`/classes/${classId}/publications`);
      return data;
    },
    enabled: Boolean(classId),
  });
}

export function useReleasedMaterials(classId: string | undefined) {
  return useQuery<ReleasedMaterial[]>({
    queryKey: ['released-materials', classId],
    queryFn: async () => {
      const { data } = await http.get<Array<ReleasedMaterial | Publication>>(
        `/classes/${classId}/publications`,
      );
      return data
        .filter((item): item is ReleasedMaterial | Publication => {
          if ('visibility' in item) {
            return item.visibility === 'shown';
          }
          return true;
        })
        .map((item): ReleasedMaterial => {
          if ('material' in item && 'version' in item) {
            return {
              id: item.id,
              classId: item.classId,
              title: item.material.title,
              category: item.material.category,
              unitType: item.unitType,
              unitNo: item.unitNo,
              sortOrder: item.sortOrder,
              kind: item.version.kind,
              fileName: item.version.fileName,
              mimeType: item.version.mimeType,
              sizeBytes: item.version.sizeBytes,
              externalUrl: item.version.externalUrl,
              canOpenInBrowser:
                item.version.kind === 'file' && isInlineFile(item.version.fileName),
              allowDownload: item.allowDownload,
            };
          }
          return item;
        });
    },
    enabled: Boolean(classId),
  });
}

export function useCourseMaterials(courseId: string | undefined) {
  return useQuery<Material[]>({
    queryKey: ['materials', courseId],
    queryFn: async () => {
      const { data } = await http.get<Material[]>(`/courses/${courseId}/materials`);
      return data;
    },
    enabled: Boolean(courseId),
  });
}

export function useMaterial(materialId: string | undefined) {
  return useQuery<MaterialDetail | null>({
    queryKey: ['material', materialId],
    queryFn: async () => {
      const { data } = await http.get<MaterialDetail | null>(`/materials/${materialId}`);
      return data;
    },
    enabled: Boolean(materialId),
  });
}

export function useCreateMaterial(courseId: string | undefined, classId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: {
      title: string;
      category: MaterialCategory;
      description?: string;
      file?: File | null;
      externalUrl?: string;
    }) => {
      const formData = new FormData();
      formData.append('title', body.title);
      formData.append('category', body.category);
      if (body.description) formData.append('description', body.description);
      if (body.externalUrl) formData.append('externalUrl', body.externalUrl);
      if (body.file) formData.append('file', body.file);
      const { data } = await http.upload<MaterialDetail>(
        `/courses/${courseId}/materials`,
        formData,
      );
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['materials', courseId] });
      if (classId) {
        void queryClient.invalidateQueries({ queryKey: ['publications', classId] });
        void queryClient.invalidateQueries({ queryKey: ['released-materials', classId] });
      }
    },
  });
}

export function useUploadVersion(courseId?: string, classId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: {
      materialId: string;
      changeNote?: string;
      file?: File | null;
      externalUrl?: string;
    }) => {
      const formData = new FormData();
      if (body.changeNote) formData.append('changeNote', body.changeNote);
      if (body.externalUrl) formData.append('externalUrl', body.externalUrl);
      if (body.file) formData.append('file', body.file);
      const { data } = await http.upload<MaterialVersion>(
        `/materials/${body.materialId}/versions`,
        formData,
      );
      return data;
    },
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['material', variables.materialId] });
      if (courseId) {
        void queryClient.invalidateQueries({ queryKey: ['materials', courseId] });
      }
      if (classId) {
        void queryClient.invalidateQueries({ queryKey: ['publications', classId] });
        void queryClient.invalidateQueries({ queryKey: ['released-materials', classId] });
      }
    },
  });
}

export function usePublishMaterial(classId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: {
      materialId: string;
      materialVersionId: string;
      unitType: UnitType;
      unitNo: number;
      sortOrder?: number;
      releaseAt?: string | null;
      availableUntil?: string | null;
      allowDownload?: boolean;
    }) => {
      const { data } = await http.post<Publication>(`/classes/${classId}/publications`, body);
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['publications', classId] });
      void queryClient.invalidateQueries({ queryKey: ['released-materials', classId] });
    },
  });
}

export function usePlaceMaterial(classId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: {
      materialId: string;
      unitType: UnitType;
      unitNo: number;
      sortOrder?: number;
    }) => {
      const { data } = await http.post<Publication>(`/classes/${classId}/placements`, body);
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['publications', classId] });
      void queryClient.invalidateQueries({ queryKey: ['released-materials', classId] });
    },
  });
}

export function useSwitchVersion(classId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: {
      publicationId: string;
      materialVersionId: string;
      note?: string;
    }) => {
      const { data } = await http.put<Publication>(
        `/publications/${body.publicationId}/version`,
        {
          materialVersionId: body.materialVersionId,
          note: body.note,
        },
      );
      return data;
    },
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['publications', classId] });
      void queryClient.invalidateQueries({ queryKey: ['released-materials', classId] });
      void queryClient.invalidateQueries({
        queryKey: ['publication-history', variables.publicationId],
      });
    },
  });
}

export function useUpdatePublication(classId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      publicationId,
      ...body
    }: {
      publicationId: string;
      unitType?: UnitType;
      unitNo?: number;
      sortOrder?: number;
      releaseAt?: string | null;
      availableUntil?: string | null;
      allowDownload?: boolean;
    }) => {
      const { data } = await http.patch<Publication>(`/publications/${publicationId}`, body);
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['publications', classId] });
      void queryClient.invalidateQueries({ queryKey: ['released-materials', classId] });
    },
  });
}

export function useHidePublication(classId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (publicationId: string) => {
      const { data } = await http.post<Publication>(`/publications/${publicationId}/hide`);
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['publications', classId] });
      void queryClient.invalidateQueries({ queryKey: ['released-materials', classId] });
    },
  });
}

export function useShowPublication(classId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (publicationId: string) => {
      const { data } = await http.post<Publication>(`/publications/${publicationId}/show`);
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['publications', classId] });
      void queryClient.invalidateQueries({ queryKey: ['released-materials', classId] });
    },
  });
}

export function usePublicationHistory(publicationId: string | undefined) {
  return useQuery<HistoryEntry[]>({
    queryKey: ['publication-history', publicationId],
    queryFn: async () => {
      const { data } = await http.get<HistoryEntry[]>(`/publications/${publicationId}/history`);
      return data;
    },
    enabled: Boolean(publicationId),
  });
}
