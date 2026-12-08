import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { http, type ApiMeta } from '../../shared/api/http';

export type AssessmentState = 'upcoming' | 'open' | 'closed';
export type ScorePolicy = 'highest' | 'latest';
export type QuestionType = 'single_choice' | 'true_false' | 'fill_blank' | 'multiple_choice';
export type AttemptStatus = 'in_progress' | 'submitted' | 'auto_submitted' | 'cancelled';

export interface StudentAssessmentClass {
  id: string;
  classCode: string;
  courseTitle: string;
}

export interface StudentAssessment {
  id: string;
  title: string;
  instructions: string | null;
  class: StudentAssessmentClass;
  kind: string;
  purpose: string;
  openAt: string;
  closeAt: string;
  durationMinutes: number;
  scorePolicy: ScorePolicy;
  attemptsAllowed: number;
  attemptsUsed: number;
  attemptsLeft: number;
  state: AssessmentState;
  /** The end of the caller's make-up window that contains the database time (feature 010). */
  makeupUntil?: string | null;
  inProgressAttempt: {
    id: string;
    attemptNo: number;
    deadlineAt: string;
  } | null;
  lastAttempt: {
    id: string;
    attemptNo: number;
    status: Exclude<AttemptStatus, 'in_progress'>;
    finalizedAt: string;
  } | null;
}

// --- Feature 010: assessment exceptions (specs/010-review-regrade-exceptions/contracts/api.md) ---

export type ExceptionType = 'time_extension' | 'extra_attempt' | 'cancellation';

export interface AssessmentException {
  id: string;
  type: ExceptionType;
  student: { id: string; studentCode: string; fullName: string };
  reason: string;
  extraMinutes: number | null;
  scorePolicy: ScorePolicy | null;
  effectiveFrom: string | null;
  effectiveUntil: string | null;
  /** The attempt extended, cancelled or replaced; null for a waiting extension or a plain extra attempt. */
  attempt: { id: string; attemptNo: number; status: AttemptStatus; deadlineAt: string | null } | null;
  approvedBy: { id: string; fullName: string };
  approvedAt: string;
}

/** The body of `POST /api/assessments/:assessmentId/exceptions`; a field that is not for the type is left out. */
export interface RecordExceptionBody {
  type: ExceptionType;
  reason: string;
  studentCode?: string;
  extraMinutes?: number;
  scorePolicy?: ScorePolicy;
  effectiveFrom?: string;
  effectiveUntil?: string;
  attemptId?: string;
}

export interface AttemptOption {
  id: string;
  content: string;
}

export interface AttemptItem {
  itemId: string;
  maxMark: number;
  questionType: QuestionType;
  prompt: string;
  options: AttemptOption[];
}

export interface AttemptResponse {
  itemId: string;
  selectedOptionId: string | null;
  textAnswer: string | null;
  selectedOptionIds?: string[];
  revision: number;
  savedAt: string;
}

export interface AttemptView {
  attempt: {
    id: string;
    attemptNo: number;
    status: 'in_progress';
    startedAt: string;
    deadlineAt: string;
  };
  serverNow: string;
  assessment: {
    id: string;
    title: string;
    instructions: string | null;
  };
  items: AttemptItem[];
  responses: AttemptResponse[];
}

export interface StartAttemptResponse extends AttemptView {
  resumed: boolean;
}

export interface AttemptConfirmation {
  attempt: {
    id: string;
    attemptNo: number;
    status: Exclude<AttemptStatus, 'in_progress'>;
    startedAt: string;
    deadlineAt: string;
    finalizedAt: string;
  };
  serverNow: string;
  assessment: {
    id: string;
    title: string;
    status: 'published' | 'cancelled';
  };
  answeredCount: number;
  itemCount: number;
}

export type AttemptDetail = AttemptView | AttemptConfirmation;

export interface AnswerValue {
  selectedOptionId?: string | null;
  textAnswer?: string | null;
  selectedOptionIds?: string[];
}

export interface SaveResponsePayload {
  revision: number;
  selectedOptionId?: string | null;
  textAnswer?: string | null;
  selectedOptionIds?: string[] | null;
}

export interface SaveResult {
  itemId: string;
  applied: boolean;
  revision: number;
  selectedOptionId: string | null;
  textAnswer: string | null;
  selectedOptionIds?: string[];
  savedAt: string;
  deadlineAt: string;
  serverNow: string;
}

export interface MyAssessmentsFilter {
  classId?: string;
  page?: number;
  limit?: number;
}

export const SAVE_REQUEST_TIMEOUT_MS = 10_000;
const ASSESSMENTS_PAGE_LIMIT = 100;
const MAX_ASSESSMENT_PAGES = 10;

export function normalizeTextAnswer(text: string | null | undefined): string | null {
  if (typeof text !== 'string') {
    return null;
  }
  return text.trim().length > 0 ? text : null;
}

export function isAttemptView(detail: AttemptDetail): detail is AttemptView {
  return detail.attempt.status === 'in_progress' && 'items' in detail;
}

export function isAttemptConfirmation(detail: AttemptDetail): detail is AttemptConfirmation {
  return detail.attempt.status !== 'in_progress';
}

export function emptyAnswerFor(questionType: QuestionType): AnswerValue {
  if (questionType === 'multiple_choice') {
    return { selectedOptionId: null, textAnswer: null, selectedOptionIds: [] };
  }
  return { selectedOptionId: null, textAnswer: null };
}

export function answerFromResponse(
  questionType: QuestionType,
  response: Pick<AttemptResponse, 'selectedOptionId' | 'textAnswer' | 'selectedOptionIds'> | undefined,
): AnswerValue {
  if (!response) {
    return emptyAnswerFor(questionType);
  }
  if (questionType === 'multiple_choice') {
    return {
      selectedOptionId: null,
      textAnswer: null,
      selectedOptionIds: [...(response.selectedOptionIds ?? [])],
    };
  }
  return {
    selectedOptionId: response.selectedOptionId ?? null,
    textAnswer: response.textAnswer ?? null,
  };
}

export function isAnswerFilled(questionType: QuestionType, value: AnswerValue | undefined): boolean {
  if (!value) {
    return false;
  }
  if (questionType === 'multiple_choice') {
    return (value.selectedOptionIds?.length ?? 0) > 0;
  }
  if (questionType === 'fill_blank') {
    return normalizeTextAnswer(value.textAnswer) !== null;
  }
  return value.selectedOptionId !== null && value.selectedOptionId !== undefined;
}

/**
 * Compares two answers for equality according to the item's question type.
 * For `multiple_choice`, option ids are compared as sets regardless of order (contracts/api.md, T068).
 * For other types, `selectedOptionIds` (which the server sends as `[]`) is ignored.
 */
export function answersEqual(
  questionType: QuestionType,
  a: AnswerValue,
  b: AnswerValue,
): boolean {
  if (questionType === 'multiple_choice') {
    const setA = new Set(a.selectedOptionIds ?? []);
    const setB = new Set(b.selectedOptionIds ?? []);
    if (setA.size !== setB.size) {
      return false;
    }
    for (const id of setA) {
      if (!setB.has(id)) {
        return false;
      }
    }
    return true;
  }
  if (questionType === 'fill_blank') {
    return normalizeTextAnswer(a.textAnswer) === normalizeTextAnswer(b.textAnswer);
  }
  return (a.selectedOptionId ?? null) === (b.selectedOptionId ?? null);
}

export function buildSavePayload(
  questionType: QuestionType,
  value: AnswerValue,
  revision: number,
): SaveResponsePayload {
  if (questionType === 'multiple_choice') {
    return {
      revision,
      selectedOptionIds: [...(value.selectedOptionIds ?? [])],
    };
  }
  if (questionType === 'fill_blank') {
    return {
      revision,
      selectedOptionId: null,
      textAnswer: normalizeTextAnswer(value.textAnswer),
    };
  }
  return {
    revision,
    selectedOptionId: value.selectedOptionId ?? null,
    textAnswer: null,
  };
}

export function getTotalMarks(items: AttemptItem[]): number {
  const sum = items.reduce((acc, item) => acc + Number(item.maxMark || 0), 0);
  return Math.round(sum * 100) / 100;
}

export const attemptKeys = {
  all: ['attempts'] as const,
  myAssessments: (filter?: MyAssessmentsFilter) => ['me', 'assessments', filter ?? {}] as const,
  detail: (attemptId: string) => ['attempts', attemptId] as const,
};

export async function fetchMyAssessments(filter?: MyAssessmentsFilter) {
  const limit = filter?.limit ?? ASSESSMENTS_PAGE_LIMIT;
  const fetchPage = async (page: number) => {
    const params = new URLSearchParams();
    if (filter?.classId) params.set('classId', filter.classId);
    params.set('page', String(page));
    params.set('limit', String(limit));
    return http.get<StudentAssessment[]>(`/me/assessments?${params.toString()}`);
  };

  if (filter?.page !== undefined) {
    return fetchPage(filter.page);
  }

  const first = await fetchPage(1);
  const allItems = [...first.data];
  const total = first.meta?.total ?? allItems.length;
  let page = 2;
  let lastMeta = first.meta;

  while (allItems.length < total && page <= MAX_ASSESSMENT_PAGES) {
    const next = await fetchPage(page);
    if (next.data.length === 0) break;
    allItems.push(...next.data);
    lastMeta = next.meta ?? lastMeta;
    page += 1;
  }

  return {
    data: allItems,
    meta: lastMeta ? { ...lastMeta, page: 1, limit: Math.max(limit, allItems.length) } : undefined,
  };
}

export function useMyAssessments(filter?: MyAssessmentsFilter) {
  return useQuery({
    queryKey: attemptKeys.myAssessments(filter),
    queryFn: () => fetchMyAssessments(filter),
  });
}

export function useStartAttempt() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (assessmentId: string) => {
      const res = await http.post<StartAttemptResponse>(`/assessments/${assessmentId}/attempts`);
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(attemptKeys.detail(data.attempt.id), data);
      void queryClient.invalidateQueries({ queryKey: ['me', 'assessments'] });
    },
  });
}

export function useAttempt(attemptId: string | undefined) {
  return useQuery<AttemptDetail>({
    queryKey: attemptKeys.detail(attemptId ?? ''),
    enabled: Boolean(attemptId),
    refetchOnWindowFocus: true,
    refetchOnReconnect: false,
    queryFn: async () => {
      const res = await http.get<AttemptDetail>(`/attempts/${attemptId}`);
      return res.data;
    },
  });
}

export async function saveResponseRequest(
  attemptId: string,
  itemId: string,
  payload: SaveResponsePayload,
): Promise<SaveResult> {
  const res = await http.put<SaveResult>(`/attempts/${attemptId}/responses/${itemId}`, payload, {
    timeoutMs: SAVE_REQUEST_TIMEOUT_MS,
  });
  return res.data;
}

export interface SubmitAttemptArgs {
  attemptId: string;
  /** `true` only when the exam screen submits because its timer reached zero (feature 010, T069). */
  automatic?: boolean;
}

export function useSubmitAttempt() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ attemptId, automatic }: SubmitAttemptArgs) => {
      const res = automatic
        ? await http.post<AttemptConfirmation>(`/attempts/${attemptId}/submit`, {
            automatic: true,
          })
        : await http.post<AttemptConfirmation>(`/attempts/${attemptId}/submit`);
      return res.data;
    },
    onSuccess: (confirmation) => {
      queryClient.setQueryData(attemptKeys.detail(confirmation.attempt.id), confirmation);
      void queryClient.invalidateQueries({ queryKey: ['me', 'assessments'] });
    },
  });
}

// --- Feature 010: assessment exceptions ---

const EXCEPTIONS_PAGE_LIMIT = 20;
const ATTEMPT_ROWS_PAGE_LIMIT = 100;
const MAX_ATTEMPT_ROW_PAGES = 50;

export interface ExceptionList {
  items: AssessmentException[];
  meta: ApiMeta;
}

/** A row of `GET /api/assessments/:assessmentId/results` (feature 009), as far as the dialog reads it. */
export interface AssessmentAttemptRow {
  attemptId: string;
  attemptNo: number;
  attemptStatus: AttemptStatus;
  finalizedAt: string | null;
  student: { id: string; studentCode: string; fullName: string };
}

export function useExceptions(assessmentId: string | undefined, page = 1) {
  return useQuery<ExceptionList>({
    queryKey: ['assessment-exceptions', assessmentId, page],
    enabled: Boolean(assessmentId),
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const res = await http.get<AssessmentException[]>(
        `/assessments/${assessmentId}/exceptions?page=${page}&limit=${EXCEPTIONS_PAGE_LIMIT}`,
      );
      return {
        items: res.data,
        meta: res.meta ?? { total: res.data.length, page, limit: EXCEPTIONS_PAGE_LIMIT },
      };
    },
  });
}

/**
 * All attempts of an assessment (every page of the results list of feature 009, `limit=100`):
 * the dialog "Record exception" takes `attemptId` from them. A folder imports only `shared`, so
 * the hook of feature 009 is not used here.
 */
export function useAssessmentAttempts(assessmentId: string | undefined) {
  return useQuery<AssessmentAttemptRow[]>({
    queryKey: ['assessment-attempts', assessmentId],
    enabled: Boolean(assessmentId),
    queryFn: async () => {
      const rows: AssessmentAttemptRow[] = [];
      for (let page = 1; page <= MAX_ATTEMPT_ROW_PAGES; page += 1) {
        const res = await http.get<AssessmentAttemptRow[]>(
          `/assessments/${assessmentId}/results?page=${page}&limit=${ATTEMPT_ROWS_PAGE_LIMIT}`,
        );
        rows.push(...res.data);
        const total = res.meta?.total ?? rows.length;
        if (res.data.length === 0 || rows.length >= total) {
          break;
        }
      }
      return rows;
    },
  });
}

export function useRecordException(assessmentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: RecordExceptionBody) => {
      const res = await http.post<AssessmentException>(
        `/assessments/${assessmentId}/exceptions`,
        body,
      );
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['assessment-exceptions', assessmentId] });
      void queryClient.invalidateQueries({ queryKey: ['assessment-attempts', assessmentId] });
      // A cancellation changes the lines and the result of the attempt (feature 009).
      void queryClient.invalidateQueries({ queryKey: ['assessment-results'] });
      void queryClient.invalidateQueries({ queryKey: ['class-results'] });
      void queryClient.invalidateQueries({ queryKey: ['attempt-result'] });
    },
  });
}
