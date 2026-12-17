// Types of specs/005-question-bank/contracts/api.md and the data hooks of the question bank.
import {
  keepPreviousData,
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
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
  archived?: boolean;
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

// --- US4: retire an approved version (Sprint 3, T042) ---

export function useRetireQuestionVersion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (versionId: string) => {
      const res = await http.post<QuestionVersion>(`/question-versions/${versionId}/retire`);
      return res.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['question'] });
      void qc.invalidateQueries({ queryKey: ['questions'] });
    },
  });
}

// --- US5: archive a question (Sprint 3, T060) ---

export function useArchiveQuestion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (questionId: string) => {
      const res = await http.post<Question>(`/questions/${questionId}/archive`);
      return res.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['question'] });
      void qc.invalidateQueries({ queryKey: ['questions'] });
    },
  });
}

// --- Feature 006: assessments (specs/006-assessment-setup/contracts/api.md) ---

export type AssessmentKind = 'practice' | 'assessed';

export type AssessmentPurpose = 'weekly_quiz' | 'midterm' | 'final' | 'other';

export type AssessmentStatus =
  'draft' | 'pending_approval' | 'approved' | 'published' | 'cancelled';

export type ScorePolicy = 'highest' | 'latest';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface AssessmentSummary {
  id: string;
  classId: string;
  title: string;
  kind: AssessmentKind;
  purpose: AssessmentPurpose;
  status: AssessmentStatus;
  openAt: string | null;
  closeAt: string | null;
  durationMinutes: number | null;
  maxAttempts: number;
  scorePolicy: ScorePolicy;
  itemCount: number;
  maxTotal: number;
  replacesAssessmentId: string | null;
  replacedByAssessmentId: string | null;
  publishedAt: string | null;
}

export interface ExamWindow {
  startsAt: string;
  endsAt: string;
  recordedBy: PersonRef;
}

export interface AssessmentItem {
  id: string;
  position: number;
  maxMark: number;
  question: { id: string; topic: string | null; questionType: QuestionType };
  version: QuestionVersion;
}

export interface ApprovalRequest {
  id: string;
  assessment: {
    id: string;
    title: string;
    purpose: AssessmentPurpose;
    class: { id: string; classCode: string };
    course: { id: string; code: string; title: string };
  };
  requestedBy: PersonRef;
  requestedAt: string;
  status: ApprovalStatus;
  /** The request is pending but the exam was withdrawn from approval (plan D6). */
  withdrawn: boolean;
  decidedBy: PersonRef | null;
  decidedAt: string | null;
  decisionNote: string | null;
}

export interface AssessmentDetail extends AssessmentSummary {
  instructions: string | null;
  examWindow: ExamWindow | null;
  createdBy: PersonRef;
  publishedBy: PersonRef | null;
  createdAt: string;
  updatedAt: string;
  /** In the lecturer's order (`position`). */
  items: AssessmentItem[];
  /** Newest first; empty unless midterm or final. */
  approvals: ApprovalRequest[];
  /** Null for the lead lecturer without a teaching assignment in the class. */
  myClassRole: 'responsible' | 'supporting' | null;
  canDecideApproval: boolean;
}

export interface ExamWindowRow {
  assessmentId: string;
  title: string;
  purpose: 'midterm' | 'final';
  status: AssessmentStatus;
  openAt: string | null;
  closeAt: string | null;
  windowStartsAt: string | null;
  windowEndsAt: string | null;
  recordedBy: PersonRef | null;
}

/** The settings of a create (title, kind and purpose required) or of a change (any of them). */
export interface AssessmentSettingsRequest {
  title: string;
  instructions?: string | null;
  kind: AssessmentKind;
  purpose: AssessmentPurpose;
  openAt?: string | null;
  closeAt?: string | null;
  durationMinutes?: number | null;
  maxAttempts?: number;
  scorePolicy?: ScorePolicy;
}

export const ASSESSMENT_KIND_LABELS: Record<AssessmentKind, string> = {
  practice: 'Practice',
  assessed: 'Assessed',
};

export const ASSESSMENT_PURPOSE_LABELS: Record<AssessmentPurpose, string> = {
  weekly_quiz: 'Weekly quiz',
  midterm: 'Midterm',
  final: 'Final',
  other: 'Other',
};

export const ASSESSMENT_STATUS_LABELS: Record<AssessmentStatus, string> = {
  draft: 'Draft',
  pending_approval: 'Pending approval',
  approved: 'Approved',
  published: 'Published',
  cancelled: 'Cancelled',
};

export const SCORE_POLICY_LABELS: Record<ScorePolicy, string> = {
  highest: 'Highest',
  latest: 'Latest',
};

/** Midterm and final exams are approved by the lead lecturer and need an exam window (BR21, BR4). */
export function isExam(purpose: AssessmentPurpose): boolean {
  return purpose === 'midterm' || purpose === 'final';
}

// --- Feature 006 US1: drafts, items and their order ---

function setAssessment(qc: ReturnType<typeof useQueryClient>, assessment: AssessmentDetail): void {
  qc.setQueryData(['assessment', assessment.id], assessment);
  void qc.invalidateQueries({ queryKey: ['class-assessments', assessment.classId] });
}

/** After a change of the items: the detail (items and totals) and the list of the class. */
async function invalidateAssessment(qc: ReturnType<typeof useQueryClient>, assessmentId: string) {
  await Promise.all([
    qc.invalidateQueries({ queryKey: ['assessment', assessmentId] }, { throwOnError: true }),
    qc.invalidateQueries({ queryKey: ['class-assessments'] }),
  ]);
}

const ITEM_CHANGE_KEY = ['assessment-item-change'];

/** Includes refreshing the confirmed items and totals after the write. */
export function usePendingAssessmentItemChanges(assessmentId: string): boolean {
  return (
    useIsMutating({
      mutationKey: ITEM_CHANGE_KEY,
      predicate: (mutation) =>
        (mutation.state.variables as { assessmentId?: string } | undefined)?.assessmentId ===
        assessmentId,
    }) > 0
  );
}

export function useClassAssessments(classId: string | undefined, page = 1) {
  return useQuery<PaginatedResult<AssessmentSummary>>({
    queryKey: ['class-assessments', classId, page],
    enabled: Boolean(classId),
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const qs = buildQuery({ page, limit: LIST_LIMIT });
      const res = await http.get<AssessmentSummary[]>(`/classes/${classId}/assessments${qs}`);
      return { items: res.data, meta: res.meta };
    },
  });
}

export function useAssessment(assessmentId: string | undefined) {
  return useQuery<AssessmentDetail>({
    queryKey: ['assessment', assessmentId],
    enabled: Boolean(assessmentId),
    queryFn: async () => {
      const res = await http.get<AssessmentDetail>(`/assessments/${assessmentId}`);
      return res.data;
    },
  });
}

export function useCreateAssessment(classId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: AssessmentSettingsRequest) => {
      const res = await http.post<AssessmentDetail>(`/classes/${classId}/assessments`, body);
      return res.data;
    },
    onSuccess: (data) => setAssessment(qc, data),
  });
}

export function useUpdateAssessment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      assessmentId,
      ...body
    }: AssessmentSettingsRequest & { assessmentId: string }) => {
      const res = await http.patch<AssessmentDetail>(`/assessments/${assessmentId}`, body);
      return res.data;
    },
    onSuccess: (data) => setAssessment(qc, data),
  });
}

export function useAddAssessmentItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: ITEM_CHANGE_KEY,
    mutationFn: async ({
      assessmentId,
      ...body
    }: {
      assessmentId: string;
      questionVersionId: string;
      maxMark: number;
    }) => {
      const res = await http.post<AssessmentItem>(`/assessments/${assessmentId}/items`, body);
      return res.data;
    },
    onSuccess: (_data, variables) => invalidateAssessment(qc, variables.assessmentId),
  });
}

export function useUpdateAssessmentItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: ITEM_CHANGE_KEY,
    mutationFn: async ({
      assessmentId,
      itemId,
      maxMark,
    }: {
      assessmentId: string;
      itemId: string;
      maxMark: number;
    }) => {
      const res = await http.patch<AssessmentItem>(`/assessments/${assessmentId}/items/${itemId}`, {
        maxMark,
      });
      return res.data;
    },
    onSuccess: (_data, variables) => invalidateAssessment(qc, variables.assessmentId),
  });
}

export function useRemoveAssessmentItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: ITEM_CHANGE_KEY,
    mutationFn: async ({ assessmentId, itemId }: { assessmentId: string; itemId: string }) => {
      await http.delete(`/assessments/${assessmentId}/items/${itemId}`);
    },
    onSuccess: (_data, variables) => invalidateAssessment(qc, variables.assessmentId),
  });
}

/** Sends the complete new order; a 409 means the items changed, so the caller reloads them. */
export function useReorderAssessmentItems() {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: ITEM_CHANGE_KEY,
    mutationFn: async ({ assessmentId, itemIds }: { assessmentId: string; itemIds: string[] }) => {
      const res = await http.put<AssessmentItem[]>(`/assessments/${assessmentId}/items/order`, {
        itemIds,
      });
      return res.data;
    },
    onSettled: (_data, _error, variables) => invalidateAssessment(qc, variables.assessmentId),
  });
}

// --- Feature 006 US2: publication ---

export function usePublishAssessment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (assessmentId: string) => {
      const res = await http.post<AssessmentDetail>(`/assessments/${assessmentId}/publish`);
      return res.data;
    },
    onSuccess: (data) => setAssessment(qc, data),
  });
}

// --- Feature 006 US3: approval of midterm and final exams ---

export type ApprovalFilter = ApprovalStatus | 'all';

function invalidateApprovals(qc: ReturnType<typeof useQueryClient>, assessmentId: string): void {
  void qc.invalidateQueries({ queryKey: ['assessment', assessmentId] });
  void qc.invalidateQueries({ queryKey: ['class-assessments'] });
  void qc.invalidateQueries({ queryKey: ['assessment-approvals'] });
}

export function useSubmitForApproval() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (assessmentId: string) => {
      const res = await http.post<ApprovalRequest>(
        `/assessments/${assessmentId}/approval-requests`,
      );
      return res.data;
    },
    onSuccess: (_data, assessmentId) => invalidateApprovals(qc, assessmentId),
  });
}

export function useWithdrawFromApproval() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (assessmentId: string) => {
      const res = await http.post<AssessmentDetail>(
        `/assessments/${assessmentId}/withdraw-from-approval`,
      );
      return res.data;
    },
    onSuccess: (data) => {
      setAssessment(qc, data);
      void qc.invalidateQueries({ queryKey: ['assessment-approvals'] });
    },
  });
}

export function useReturnToDraft() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (assessmentId: string) => {
      const res = await http.post<AssessmentDetail>(`/assessments/${assessmentId}/return-to-draft`);
      return res.data;
    },
    onSuccess: (data) => setAssessment(qc, data),
  });
}

/** The requests of the subject groups the caller leads; empty for every other lecturer. */
export function useApprovalRequests(filter: { status: ApprovalFilter; page?: number }) {
  return useQuery<PaginatedResult<ApprovalRequest>>({
    queryKey: ['assessment-approvals', filter],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const qs = buildQuery({ ...filter, limit: LIST_LIMIT });
      const res = await http.get<ApprovalRequest[]>(`/assessment-approvals${qs}`);
      return { items: res.data, meta: res.meta };
    },
  });
}

export function useDecideApproval() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      approvalId,
      ...body
    }: {
      approvalId: string;
      decision: 'approved' | 'rejected';
      note?: string;
    }) => {
      const res = await http.post<ApprovalRequest>(
        `/assessment-approvals/${approvalId}/decision`,
        body,
      );
      return res.data;
    },
    onSuccess: (data) => invalidateApprovals(qc, data.assessment.id),
  });
}

// --- Feature 006 US4: exam window (Admin) ---

/** The midterm and final exams of a class that are not cancelled; no item, no question. */
export function useExamWindows(classId: string | undefined) {
  return useQuery<ExamWindowRow[]>({
    queryKey: ['exam-windows', classId],
    enabled: Boolean(classId),
    queryFn: async () => {
      const res = await http.get<ExamWindowRow[]>(`/classes/${classId}/exam-windows`);
      return res.data;
    },
  });
}

export function useRecordExamWindow() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      assessmentId,
      ...body
    }: {
      assessmentId: string;
      startsAt: string;
      endsAt: string;
    }) => {
      const res = await http.put<ExamWindowRow>(`/assessments/${assessmentId}/exam-window`, body);
      return res.data;
    },
    onSuccess: (_data, variables) => {
      void qc.invalidateQueries({ queryKey: ['exam-windows'] });
      void qc.invalidateQueries({ queryKey: ['assessment', variables.assessmentId] });
    },
  });
}

// --- Feature 006 US6: cancellation ---

export function useCancelAssessment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ assessmentId, reason }: { assessmentId: string; reason: string }) => {
      const res = await http.post<AssessmentDetail>(`/assessments/${assessmentId}/cancel`, {
        reason,
      });
      return res.data;
    },
    onSuccess: (data) => setAssessment(qc, data),
  });
}

// --- Feature 006 US5: replacement of a published assessment (Sprint 3) ---

/** A question of the original that was not copied: its version is no longer approved. */
export interface SkippedItem {
  position: number;
  topic: string | null;
  versionNo: number;
}

export interface ReplacementResult {
  assessment: AssessmentDetail;
  skippedItems: SkippedItem[];
}

/**
 * `POST /api/assessments/:assessmentId/replacement` without a body: a new draft with the same
 * settings and the questions that are still approved. The original now has
 * `replacedByAssessmentId`, so its detail and the lists of the class are read again.
 */
export function useReplaceAssessment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (assessmentId: string) => {
      const res = await http.post<ReplacementResult>(`/assessments/${assessmentId}/replacement`);
      return res.data;
    },
    onSuccess: (data, assessmentId) => {
      qc.setQueryData(['assessment', data.assessment.id], data.assessment);
      void qc.invalidateQueries({ queryKey: ['assessment', assessmentId] });
      void qc.invalidateQueries({ queryKey: ['class-assessments'] });
    },
  });
}
