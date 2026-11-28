// Types of specs/005-question-bank/contracts/api.md and the data hooks of the question bank.
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiMeta, http } from '../../shared/api/http';

export type BankPermission = 'use' | 'author' | 'manage';

export type QuestionType = 'single_choice' | 'multiple_choice' | 'true_false' | 'fill_blank';

export type VersionStatus = 'draft' | 'approved' | 'retired';

export interface PersonRef {
  id: string;
  fullName: string;
}

export interface QuestionBank {
  id: string;
  name: string;
  description: string | null;
  course: { id: string; code: string; title: string };
  createdAt: string;
  myPermission: BankPermission | null;
}

export interface BankGrant {
  id: string;
  lecturer: { id: string; fullName: string; staffCode: string; email: string };
  permission: BankPermission;
  grantedBy: PersonRef;
  grantedAt: string;
  revokedBy: PersonRef | null;
  revokedAt: string | null;
}

export interface GrantCandidate {
  id: string;
  fullName: string;
  staffCode: string;
  email: string;
}

export interface QuestionOption {
  id: string;
  position: number;
  content: string;
  isCorrect: boolean;
}

export interface QuestionVersion {
  id: string;
  versionNo: number;
  status: VersionStatus;
  questionType: QuestionType;
  prompt: string;
  feedback: string | null;
  /** Ordered by position; empty for fill in the blank. */
  options: QuestionOption[];
  /** Fill in the blank only; empty otherwise. */
  acceptedAnswers: string[];
  caseSensitive: boolean;
  normalizeWhitespace: boolean;
  author: PersonRef;
  createdAt: string;
  reviewer: PersonRef | null;
  reviewedAt: string | null;
}

export interface Question {
  id: string;
  bankId: string;
  topic: string | null;
  questionType: QuestionType;
  createdAt: string;
  archivedAt: string | null;
  /** Newest first; with the permission use, approved versions only. */
  versions: QuestionVersion[];
}

export interface QuestionSummary {
  id: string;
  topic: string | null;
  questionType: QuestionType;
  archivedAt: string | null;
  versionCount: number;
  latestVersion: { id: string; versionNo: number; status: VersionStatus; promptPreview: string };
  latestApprovedVersion: { id: string; versionNo: number; promptPreview: string } | null;
}

/** The answer key of a request: exactly the fields of the question type. */
export type AnswerKeyRequest =
  | { options: Array<{ content: string; isCorrect: boolean }> }
  | { correctAnswer: boolean }
  | { acceptedAnswers: string[]; caseSensitive?: boolean; normalizeWhitespace?: boolean };

export type CreateQuestionRequest = {
  topic?: string;
  questionType: QuestionType;
  prompt: string;
  feedback?: string;
} & AnswerKeyRequest;

export type SaveQuestionVersionRequest = { prompt: string; feedback?: string } & AnswerKeyRequest;

export const PERMISSION_LABELS: Record<BankPermission, string> = {
  use: 'Use',
  author: 'Author',
  manage: 'Manage',
};

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  single_choice: 'Single choice',
  multiple_choice: 'Multiple answers',
  true_false: 'True/false',
  fill_blank: 'Fill in the blank',
};

export const VERSION_STATUS_LABELS: Record<VersionStatus, string> = {
  draft: 'Draft',
  approved: 'Approved',
  retired: 'Retired',
};

/** A course offered in "New bank" and in the course filter (GET /api/courses of feature 003). */
export interface CourseOption {
  id: string;
  code: string;
  title: string;
  archivedAt: string | null;
}

export interface PaginatedResult<T> {
  items: T[];
  meta?: ApiMeta;
}

/** Rows per page of a list (the API allows at most 100); the lists page with `meta`. */
const LIST_LIMIT = 100;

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

// --- US1: banks and grants ---

/**
 * The courses of the course filter and of "New bank" (`archived: 'false'`), first 100 only, as
 * "New class" of feature 003 does.
 */
export function useCourses(filter: { archived?: 'false' } = {}) {
  return useQuery<CourseOption[]>({
    queryKey: ['courses', 'question-banks', filter],
    queryFn: async () => {
      const qs = buildQuery({ ...filter, limit: LIST_LIMIT });
      const res = await http.get<CourseOption[]>(`/courses${qs}`);
      return res.data;
    },
  });
}

export function useQuestionBanks(filter: { courseId?: string; page?: number } = {}) {
  return useQuery<PaginatedResult<QuestionBank>>({
    queryKey: ['question-banks', filter],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const qs = buildQuery({ ...filter, limit: LIST_LIMIT });
      const res = await http.get<QuestionBank[]>(`/question-banks${qs}`);
      return { items: res.data, meta: res.meta };
    },
  });
}

export function useMyQuestionBanks(page = 1) {
  return useQuery<PaginatedResult<QuestionBank>>({
    queryKey: ['my-question-banks', page],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const qs = buildQuery({ mine: true, page, limit: LIST_LIMIT });
      const res = await http.get<QuestionBank[]>(`/question-banks${qs}`);
      return { items: res.data, meta: res.meta };
    },
  });
}

export function useQuestionBank(bankId: string | undefined) {
  return useQuery<QuestionBank>({
    queryKey: ['question-bank', bankId],
    enabled: Boolean(bankId),
    queryFn: async () => {
      const res = await http.get<QuestionBank>(`/question-banks/${bankId}`);
      return res.data;
    },
  });
}

export function useCreateQuestionBank() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { courseId: string; name: string; description?: string }) => {
      const res = await http.post<QuestionBank>('/question-banks', body);
      return res.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['question-banks'] });
    },
  });
}

export function useBankGrants(bankId: string) {
  return useQuery<BankGrant[]>({
    queryKey: ['bank-grants', bankId],
    queryFn: async () => {
      const res = await http.get<BankGrant[]>(`/question-banks/${bankId}/grants`);
      return res.data;
    },
  });
}

/** The lecturers offered in "Grant access"; asked from 2 characters on (contracts/api.md). */
export function useGrantCandidates(bankId: string, search: string) {
  return useQuery<GrantCandidate[]>({
    queryKey: ['grant-candidates', bankId, search],
    enabled: search.length >= 2,
    queryFn: async () => {
      const res = await http.get<GrantCandidate[]>(
        `/question-banks/${bankId}/grant-candidates${buildQuery({ search })}`,
      );
      return res.data;
    },
  });
}

function invalidateGrants(qc: ReturnType<typeof useQueryClient>, bankId: string): void {
  void qc.invalidateQueries({ queryKey: ['bank-grants', bankId] });
  void qc.invalidateQueries({ queryKey: ['question-bank', bankId] });
  void qc.invalidateQueries({ queryKey: ['my-question-banks'] });
}

export function useGrantBankPermission() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      bankId,
      ...body
    }: {
      bankId: string;
      lecturerId: string;
      permission: BankPermission;
    }) => {
      const res = await http.post<BankGrant>(`/question-banks/${bankId}/grants`, body);
      return res.data;
    },
    onSuccess: (_data, variables) => invalidateGrants(qc, variables.bankId),
  });
}

export function useRevokeBankGrant() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ bankId, grantId }: { bankId: string; grantId: string }) => {
      const res = await http.post<BankGrant>(`/question-banks/${bankId}/grants/${grantId}/revoke`);
      return res.data;
    },
    onSuccess: (_data, variables) => invalidateGrants(qc, variables.bankId),
  });
}

// --- US2: questions and versions ---

export interface QuestionFilter {
  search?: string;
  type?: QuestionType;
  hasApproved?: boolean;
  page?: number;
}

export function useQuestions(bankId: string | undefined, filter: QuestionFilter = {}) {
  return useQuery<PaginatedResult<QuestionSummary>>({
    queryKey: ['questions', bankId, filter],
    enabled: Boolean(bankId),
    // A new search, filter or page keeps the rows on screen until the answer arrives.
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const qs = buildQuery({ ...filter, limit: LIST_LIMIT });
      const res = await http.get<QuestionSummary[]>(`/question-banks/${bankId}/questions${qs}`);
      return { items: res.data, meta: res.meta };
    },
  });
}

export function useQuestion(questionId: string | undefined) {
  return useQuery<Question>({
    queryKey: ['question', questionId],
    enabled: Boolean(questionId),
    queryFn: async () => {
      const res = await http.get<Question>(`/questions/${questionId}`);
      return res.data;
    },
  });
}

export function useCreateQuestion(bankId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: CreateQuestionRequest) => {
      const res = await http.post<Question>(`/question-banks/${bankId}/questions`, body);
      return res.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['questions', bankId] });
    },
  });
}

export function useAddQuestionVersion(questionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: SaveQuestionVersionRequest) => {
      const res = await http.post<QuestionVersion>(`/questions/${questionId}/versions`, body);
      return res.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['question', questionId] });
      void qc.invalidateQueries({ queryKey: ['questions'] });
    },
  });
}

// --- US3: review and approval ---

export function useApproveQuestionVersion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (versionId: string) => {
      const res = await http.post<QuestionVersion>(`/question-versions/${versionId}/approve`);
      return res.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['question'] });
      void qc.invalidateQueries({ queryKey: ['questions'] });
    },
  });
}
