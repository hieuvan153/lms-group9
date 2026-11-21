import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiMeta, http } from '../../shared/api/http';
import { CurrentUser } from '../../shared/api/session';

export interface Department {
  id: string;
  code: string;
  name: string;
}

export interface Course {
  id: string;
  code: string;
  title: string;
  credits: number;
  department: Department;
  archivedAt: string | null;
  createdAt: string;
}

export interface Term {
  id: string;
  code: string;
  name: string;
  startDate: string;
  endDate: string;
}

export interface ClassSummary {
  id: string;
  classCode: string;
  status: 'draft' | 'active' | 'closed';
  course: {
    id: string;
    code: string;
    title: string;
  };
  term: {
    id: string;
    code: string;
    name: string;
  };
  myRole: 'responsible' | 'supporting' | 'student' | null;
  readOnly: boolean;
  responsibleLecturer?: { id: string; fullName: string } | null;
}

export interface AdminClassSummary extends ClassSummary {
  responsibleLecturer: { id: string; fullName: string } | null;
}

export interface ClassDetail extends ClassSummary {
  canManageRoster: boolean;
  responsibleLecturer: { id: string; fullName: string } | null;
  rosterDelegated: boolean;
}

export interface TeachingAssignment {
  id: string;
  lecturer: {
    id: string;
    fullName: string;
    staffCode: string;
    email: string;
  };
  teachingRole: 'responsible' | 'supporting';
  canManageRoster: boolean;
  assignedBy: {
    id: string;
    fullName: string;
  };
  validFrom: string;
  validTo: string | null;
  endReason: string | null;
}

export type EnrollmentStatus = 'active' | 'suspended' | 'withdrawn' | 'completed';

export interface Enrollment {
  id: string;
  classId: string;
  student: {
    id: string;
    studentCode: string;
    fullName: string;
    email: string;
  };
  status: EnrollmentStatus;
  statusSince: string;
  enrolledAt: string;
  endedAt: string | null;
}

export interface EnrollmentHistoryItem {
  status: EnrollmentStatus;
  changedBy: {
    id: string;
    fullName: string;
  };
  changedAt: string;
  reason: string | null;
}

export interface EnrollmentDetail extends Enrollment {
  history: EnrollmentHistoryItem[];
}

export interface ImportDetail {
  row: number;
  studentCode: string;
  outcome: 'skipped' | 'rejected';
  reason: string;
  message: string;
}

export interface ImportSummary {
  totalRows: number;
  enrolled: number;
  created: number;
  skipped: number;
  rejected: number;
  details: ImportDetail[];
}

export interface ClassTabRoute {
  path: string;
  label: string;
  element: React.ReactNode;
  visible?: (classDetail: ClassDetail, user: CurrentUser | null) => boolean;
}

export interface PaginatedResult<T> {
  items: T[];
  meta?: ApiMeta;
}

function buildQuery(params: Record<string, string | number | boolean | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') {
      sp.set(k, String(v));
    }
  }
  const str = sp.toString();
  return str ? `?${str}` : '';
}

// --- US1: Courses, Terms, Departments ---

export function useDepartments() {
  return useQuery<Department[]>({
    queryKey: ['departments'],
    queryFn: async () => {
      const res = await http.get<Department[]>('/departments');
      return res.data;
    },
  });
}

export function useCourses(filter: {
  search?: string;
  archived?: 'true' | 'false';
  page?: number;
  limit?: number;
} = {}) {
  return useQuery<PaginatedResult<Course>>({
    queryKey: ['courses', filter],
    queryFn: async () => {
      const qs = buildQuery(filter);
      const res = await http.get<Course[]>(`/courses${qs}`);
      return { items: res.data, meta: res.meta };
    },
  });
}

export function useCreateCourse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: {
      code: string;
      title: string;
      credits: number;
      departmentId: string;
    }) => {
      const res = await http.post<Course>('/courses', body);
      return res.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['courses'] });
    },
  });
}

export function useUpdateCourse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...body
    }: {
      id: string;
      code?: string;
      title?: string;
      credits?: number;
      departmentId?: string;
    }) => {
      const res = await http.patch<Course>(`/courses/${id}`, body);
      return res.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['courses'] });
    },
  });
}

export function useArchiveCourse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await http.post<Course>(`/courses/${id}/archive`);
      return res.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['courses'] });
    },
  });
}

export function useDeleteCourse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await http.delete(`/courses/${id}`);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['courses'] });
    },
  });
}

export function useTerms(filter: { page?: number; limit?: number } = {}) {
  return useQuery<PaginatedResult<Term>>({
    queryKey: ['terms', filter],
    queryFn: async () => {
      const qs = buildQuery(filter);
      const res = await http.get<Term[]>(`/terms${qs}`);
      return { items: res.data, meta: res.meta };
    },
  });
}

export function useCreateTerm() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: {
      code: string;
      name: string;
      startDate: string;
      endDate: string;
    }) => {
      const res = await http.post<Term>('/terms', body);
      return res.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['terms'] });
    },
  });
}

export function useUpdateTerm() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...body
    }: {
      id: string;
      code?: string;
      name?: string;
      startDate?: string;
      endDate?: string;
    }) => {
      const res = await http.patch<Term>(`/terms/${id}`, body);
      return res.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['terms'] });
    },
  });
}

export function useDeleteTerm() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await http.delete(`/terms/${id}`);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['terms'] });
    },
  });
}

// --- US2: Classes & My Classes ---

export function useMyClasses(enabled = true) {
  return useQuery<ClassSummary[]>({
    queryKey: ['my-classes'],
    enabled,
    queryFn: async () => {
      const res = await http.get<ClassSummary[]>('/me/classes');
      return res.data;
    },
  });
}

export function useClass(classId: string | undefined) {
  return useQuery<ClassDetail>({
    queryKey: ['class', classId],
    enabled: Boolean(classId),
    queryFn: async () => {
      const res = await http.get<ClassDetail>(`/classes/${classId}`);
      return res.data;
    },
  });
}

export function useClasses(filter: {
  termId?: string;
  status?: 'draft' | 'active' | 'closed';
  search?: string;
  page?: number;
  limit?: number;
} = {}, enabled = true) {
  return useQuery<PaginatedResult<AdminClassSummary>>({
    queryKey: ['classes', filter],
    enabled,
    queryFn: async () => {
      const qs = buildQuery(filter);
      const res = await http.get<AdminClassSummary[]>(`/classes${qs}`);
      return { items: res.data, meta: res.meta };
    },
  });
}

export function useCreateClass() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { courseId: string; termId: string; classCode: string }) => {
      const res = await http.post<ClassDetail>('/classes', body);
      return res.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['classes'] });
      void qc.invalidateQueries({ queryKey: ['my-classes'] });
    },
  });
}

export function useActivateClass() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (classId: string) => {
      const res = await http.post<ClassDetail>(`/classes/${classId}/activate`);
      return res.data;
    },
    onSuccess: (_data, classId) => {
      void qc.invalidateQueries({ queryKey: ['classes'] });
      void qc.invalidateQueries({ queryKey: ['class', classId] });
      void qc.invalidateQueries({ queryKey: ['my-classes'] });
    },
  });
}

export function useCloseClass() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (classId: string) => {
      const res = await http.post<ClassDetail>(`/classes/${classId}/close`);
      return res.data;
    },
    onSuccess: (_data, classId) => {
      void qc.invalidateQueries({ queryKey: ['classes'] });
      void qc.invalidateQueries({ queryKey: ['class', classId] });
      void qc.invalidateQueries({ queryKey: ['my-classes'] });
    },
  });
}

// --- US3: Teaching Assignments ---

export interface LecturerOption {
  id: string;
  fullName: string;
  email: string;
  staffCode: string | null;
}

export function useTeachingAssignments(classId: string | undefined) {
  return useQuery<TeachingAssignment[]>({
    queryKey: ['teaching-assignments', classId],
    enabled: Boolean(classId),
    queryFn: async () => {
      const res = await http.get<TeachingAssignment[]>(
        `/classes/${classId}/teaching-assignments`,
      );
      return res.data;
    },
  });
}

export function useLecturerSearch(search: string) {
  return useQuery<LecturerOption[]>({
    queryKey: ['lecturer-search', search],
    queryFn: async () => {
      const qs = buildQuery({ role: 'LECTURER', status: 'active', search, limit: 50 });
      const res = await http.get<LecturerOption[]>(`/users${qs}`);
      return res.data;
    },
  });
}

export function useAssignLecturer(classId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: {
      lecturerId: string;
      teachingRole: 'responsible' | 'supporting';
    }) => {
      const res = await http.post<TeachingAssignment>(
        `/classes/${classId}/teaching-assignments`,
        body,
      );
      return res.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['teaching-assignments', classId] });
      void qc.invalidateQueries({ queryKey: ['class', classId] });
      void qc.invalidateQueries({ queryKey: ['classes'] });
    },
  });
}

export function useReplaceResponsible(classId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { lecturerId: string }) => {
      const res = await http.put<TeachingAssignment>(
        `/classes/${classId}/responsible-lecturer`,
        body,
      );
      return res.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['teaching-assignments', classId] });
      void qc.invalidateQueries({ queryKey: ['class', classId] });
      void qc.invalidateQueries({ queryKey: ['classes'] });
    },
  });
}

export function useEndAssignment(classId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ assignmentId, reason }: { assignmentId: string; reason?: string }) => {
      const res = await http.post<TeachingAssignment>(
        `/teaching-assignments/${assignmentId}/end`,
        reason ? { reason } : {},
      );
      return res.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['teaching-assignments', classId] });
      void qc.invalidateQueries({ queryKey: ['class', classId] });
      void qc.invalidateQueries({ queryKey: ['classes'] });
    },
  });
}

// --- US4: Roster Import & Enrollments List ---

export function useEnrollments(
  classId: string | undefined,
  filter: { status?: EnrollmentStatus; search?: string; page?: number; limit?: number } = {},
  enabled = true,
) {
  return useQuery<PaginatedResult<Enrollment>>({
    queryKey: ['enrollments', classId, filter],
    enabled: Boolean(classId) && enabled,
    queryFn: async () => {
      const qs = buildQuery(filter);
      const res = await http.get<Enrollment[]>(`/classes/${classId}/enrollments${qs}`);
      return { items: res.data, meta: res.meta };
    },
  });
}

export function useImportRoster(classId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      const res = await http.upload<ImportSummary>(`/classes/${classId}/roster`, formData);
      return res.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['enrollments', classId] });
    },
  });
}

// --- US5: Enrollment Status & Roster Delegation ---

export function useEnrollment(enrollmentId: string | undefined) {
  return useQuery<EnrollmentDetail>({
    queryKey: ['enrollment', enrollmentId],
    enabled: Boolean(enrollmentId),
    queryFn: async () => {
      const res = await http.get<EnrollmentDetail>(`/enrollments/${enrollmentId}`);
      return res.data;
    },
  });
}

export function useChangeEnrollmentStatus(classId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      enrollmentId,
      status,
      reason,
    }: {
      enrollmentId: string;
      status: EnrollmentStatus;
      reason: string;
    }) => {
      const res = await http.post<EnrollmentDetail>(`/enrollments/${enrollmentId}/status`, {
        status,
        reason,
      });
      return res.data;
    },
    onSuccess: (_data, variables) => {
      void qc.invalidateQueries({ queryKey: ['enrollments', classId] });
      void qc.invalidateQueries({ queryKey: ['enrollment', variables.enrollmentId] });
    },
  });
}

export function useSetRosterDelegation(classId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (allowed: boolean) => {
      const res = await http.put<ClassDetail>(`/classes/${classId}/roster-delegation`, {
        allowed,
      });
      return res.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['class', classId] });
      void qc.invalidateQueries({ queryKey: ['teaching-assignments', classId] });
      void qc.invalidateQueries({ queryKey: ['classes'] });
    },
  });
}

