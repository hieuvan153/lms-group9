import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { http } from '../../shared/api/http';
import type { ClassTabRoute } from '../classes/api';

// ---------- Types ----------

export type MaterialKind = 'file' | 'link';
export type MaterialCategory = 'lecture' | 'syllabus' | 'exercise' | 'other';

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
  version: { id: string; versionNo: number; fileName: string | null; externalUrl: string | null };
  changedBy: { id: string; fullName: string };
  changedAt: string;
  note: string | null;
}

// ---------- Hooks ----------

export function useClassPublications(classId: string | undefined) {
  return useQuery({
    queryKey: ['publications', classId],
    queryFn: async () => {
      const { data } = await http.get<Publication[]>(`/classes/${classId}/publications`);
      return data;
    },
    enabled: Boolean(classId),
  });
}

export function useCourseMaterials(courseId: string | undefined) {
  return useQuery({
    queryKey: ['materials', courseId],
    queryFn: async () => {
      const { data } = await http.get<Material[]>(`/courses/${courseId}/materials`);
      return data;
    },
    enabled: Boolean(courseId),
  });
}

export function useMaterial(materialId: string | undefined) {
  return useQuery({
    queryKey: ['material', materialId],
    queryFn: async () => {
      const { data } = await http.get<MaterialDetail>(`/materials/${materialId}`);
      return data;
    },
    enabled: Boolean(materialId),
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
      releaseAt?: string;
      availableUntil?: string;
      allowDownload?: boolean;
    }) => {
      const { data } = await http.post<Publication>(`/classes/${classId}/publications`, body);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['publications', classId] });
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
      queryClient.invalidateQueries({ queryKey: ['publications', classId] });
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
      queryClient.invalidateQueries({ queryKey: ['publications', classId] });
    },
  });
}

export function useMaterialVersionHistory(materialId: string | undefined) {
  return useQuery({
    queryKey: ['material-history', materialId],
    queryFn: async () => {
      const { data } = await http.get<HistoryEntry[]>(`/materials/${materialId}/history`);
      return data;
    },
    enabled: Boolean(materialId),
  });
}
