// Types of specs/009-result-publishing/contracts/api.md and the data hooks of the results.
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { http, type ApiMeta } from '../../shared/api/http';

export type AssessmentKind = 'practice' | 'assessed';

export type AssessmentPurpose = 'weekly_quiz' | 'midterm' | 'final' | 'other';

/** `published`, or `cancelled` for an assessment cancelled after its publication. */
export type ResultAssessmentStatus = 'published' | 'cancelled';

export type QuestionType = 'single_choice' | 'multiple_choice' | 'true_false' | 'fill_blank';

export type AttemptStatus = 'in_progress' | 'submitted' | 'auto_submitted' | 'cancelled';

export type ResultBasis = 'auto' | 'manual' | 'regrade' | 'review';

export type ResultLevel = 'marks' | 'responses' | 'answers';

export interface PersonRef {
  id: string;
  fullName: string;
}

export interface StudentRef extends PersonRef {
  studentCode: string;
}

/** One version of a result. */
export interface ResultSummary {
  id: string;
  versionNo: number;
  status: 'graded' | 'cancelled';
  totalMarks: number | null;
  basis: ResultBasis;
  changeReason: string | null;
  createdBy: PersonRef | null;
  createdAt: string;
  publishedAt: string | null;
}

export interface AssessmentResultsOverview {
  assessment: {
    id: string;
    title: string;
    kind: AssessmentKind;
    purpose: AssessmentPurpose;
    status: ResultAssessmentStatus;
    openAt: string;
    closeAt: string;
  };
  maxTotal: number;
  attempts: { submitted: number; inProgress: number; cancelled: number };
  results: { published: number; unpublished: number; notGraded: number };
  figures: {
    studentsWithScore: number;
    average: number | null;
    highest: number | null;
    lowest: number | null;
  };
  responsesReleasedAt: string | null;
  answersReleasedAt: string | null;
}

export interface AttemptResultRow {
  attemptId: string;
  student: StudentRef;
  attemptNo: number;
  attemptStatus: AttemptStatus;
  finalizedAt: string | null;
  /** The current version; null = no result, and always null for a cancelled attempt. */
  result: ResultSummary | null;
  publishedVersionNo: number | null;
  counts: boolean;
  replaced: boolean;
}

export interface ResultOption {
  position: number;
  content: string;
}

export interface ResultItemResponse {
  selectedPosition: number | null;
  textAnswer: string | null;
  /** Multiple answers: the positions of all ticked options, ascending. */
  selectedPositions?: number[];
}

/**
 * One question of a result. A student sees only the fields of the level of the release
 * (contract, "Level for a student"): a field above that level is absent.
 */
export interface ResultItem {
  assessmentItemId: string;
  position: number;
  maxMark: number;
  questionType?: QuestionType;
  prompt?: string;
  options?: ResultOption[];
  response?: ResultItemResponse;
  awardedMark?: number | null;
  correctPosition?: number | null;
  /** Multiple answers: the positions of all correct options, ascending. */
  correctPositions?: number[];
  acceptedAnswers?: string[];
  feedback?: string | null;
  /** Lecturer only. */
  markingVersionNo?: number;
}

export interface AttemptResultDetail {
  attemptId: string;
  attemptNo: number;
  attemptStatus: AttemptStatus;
  startedAt: string;
  finalizedAt: string | null;
  student: StudentRef;
  assessment: { id: string; title: string; classId: string };
  maxTotal: number;
  counts: boolean;
  replaced: boolean;
  /** Newest first. */
  versions: ResultSummary[];
  items: ResultItem[];
}

export interface MyResultSummary {
  attemptId: string;
  attemptNo: number;
  cancelled: boolean;
  class: { id: string; classCode: string };
  assessment: { id: string; title: string; kind: AssessmentKind };
  versionNo: number;
  totalMarks: number | null;
  maxTotal: number;
  publishedAt: string;
  corrected: boolean;
  counts: boolean;
}

export interface PublishedVersion {
  versionNo: number;
  totalMarks: number | null;
  publishedAt: string;
  changeReason: string | null;
}

export interface MyResultDetail extends MyResultSummary {
  level: ResultLevel;
  responsesReleasedAt: string | null;
  answersReleasedAt: string | null;
  /** Published versions, newest first; empty when `cancelled`. */
  history: PublishedVersion[];
  /** Empty when `cancelled`. */
  items: ResultItem[];
}

export interface PublishOutcome {
  publishedCount: number;
  publishedAt: string | null;
}

export interface ReleaseState {
  id: string;
  responsesReleasedAt: string | null;
  answersReleasedAt: string | null;
}

export interface PagedResult<T> {
  items: T[];
  meta: ApiMeta;
}

export const ASSESSMENT_KIND_LABELS: Record<AssessmentKind, string> = {
  practice: 'Practice',
  assessed: 'Assessed',
};

export const ATTEMPT_STATUS_LABELS: Record<AttemptStatus, string> = {
  in_progress: 'In progress',
  submitted: 'Submitted',
  auto_submitted: 'Auto-submitted',
  cancelled: 'Cancelled',
};

export const RESULT_BASIS_LABELS: Record<ResultBasis, string> = {
  auto: 'Automatic marking',
  manual: 'Manual correction',
  regrade: 'Regrade',
  review: 'Review',
};

/** Marks with at most two decimals and no trailing zeros: 5, 2.5, 1,284.25. */
export function formatMarks(marks: number): string {
  return marks.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

/** "7 / 10". */
export function marksOf(marks: number, max: number): string {
  return `${formatMarks(marks)} / ${formatMarks(max)}`;
}

/** The four release states of the class table (plan D9; DESIGN.md). */
export function releaseStateLabel(state: {
  responsesReleasedAt: string | null;
  answersReleasedAt: string | null;
}): string {
  const responses = state.responsesReleasedAt !== null;
  const answers = state.answersReleasedAt !== null;
  if (responses && answers) return 'Responses and answers released';
  if (responses) return 'Responses released';
  if (answers) return 'Answers released';
  return 'Not released';
}

// --- Feature 010: review requests, regrading (specs/010-review-regrade-exceptions/contracts/api.md) ---

export type ReviewStatus = 'open' | 'accepted' | 'rejected' | 'withdrawn';

export interface ReviewRequest {
  id: string;
  attemptId: string;
  attemptNo: number;
  assessment: { id: string; title: string };
  /** Present for a lecturer, absent for the student. */
  student?: StudentRef;
  /** `null` = the whole result. */
  item: { assessmentItemId: string; position: number } | null;
  reason: string;
  status: ReviewStatus;
  submittedAt: string;
  closedAt: string | null;
  decidedBy: PersonRef | null;
  decisionNote: string | null;
  resultingVersionNo: number | null;
}

export interface AttemptReviewState {
  reviewDeadline: string;
  windowOpen: boolean;
  assessmentCancelled: boolean;
  /** Newest first. */
  requests: ReviewRequest[];
}

export interface RequestReviewBody {
  reason: string;
  assessmentItemId?: string;
}

export interface DecideReviewBody {
  requestId: string;
  decision: 'accepted' | 'rejected';
  note: string;
  /** Only the changed marks; required for `accepted`, absent for `rejected`. */
  itemMarks?: { assessmentItemId: string; awardedMark: number }[];
  /** The `versionNo` of the newest version whose marks the lecturer saw; only for `accepted`. */
  baseVersionNo?: number;
}

export interface VersionKey {
  questionVersionId: string;
  versionNo: number;
  questionType: QuestionType;
  prompt: string;
  options: { position: number; content: string; isCorrect: boolean }[];
  acceptedAnswers: string[];
  caseSensitive: boolean;
  normalizeWhitespace: boolean;
  reviewedAt: string;
}

export interface RegradeItem {
  assessmentItemId: string;
  position: number;
  maxMark: number;
  questionType: QuestionType;
  /** The first 200 characters. */
  prompt: string;
  deliveredVersionNo: number;
  versionInUseNo: number;
}

export interface RegradeDecision {
  id: string;
  item: { assessmentItemId: string; position: number };
  fromVersionNo: number;
  toVersionNo: number;
  reason: string;
  decidedBy: PersonRef;
  decidedAt: string;
  resultsCreated: number;
}

export interface RegradeOverview {
  items: RegradeItem[];
  /** Newest first. */
  decisions: RegradeDecision[];
}

export interface RegradeOptions {
  item: RegradeItem;
  inUse: VersionKey;
  candidates: VersionKey[];
}

export interface RegradeBody {
  assessmentItemId: string;
  toQuestionVersionId: string;
  reason: string;
}

export interface RegradeOutcome {
  decision: RegradeDecision;
  resultsCreated: number;
  totalsChanged: number;
}

export type ReviewFilter = 'open' | 'accepted' | 'rejected';

export const REVIEW_STATUS_LABELS: Record<ReviewStatus, string> = {
  open: 'Open',
  accepted: 'Accepted',
  rejected: 'Rejected',
  withdrawn: 'Withdrawn',
};

/** "The whole result" or "Question 3". */
export function reviewTargetLabel(item: ReviewRequest['item']): string {
  return item === null ? 'The whole result' : `Question ${item.position}`;
}

/** "N result versions created, M totals changed." (singular "1 total changed"). */
export function regradeOutcomeText(outcome: RegradeOutcome): string {
  const versions = outcome.resultsCreated === 1 ? 'result version' : 'result versions';
  const totals = outcome.totalsChanged === 1 ? 'total' : 'totals';
  return `${outcome.resultsCreated} ${versions} created, ${outcome.totalsChanged} ${totals} changed.`;
}

/** The text after "Correct answer:": the correct option or options, or the accepted answers. */
export function keyOf(item: ResultItem): string {
  const options = item.options ?? [];
  const contentAt = (position: number) =>
    options.find((option) => option.position === position)?.content;
  const positions =
    item.correctPositions !== undefined && item.correctPositions.length > 0
      ? item.correctPositions
      : item.correctPosition != null
        ? [item.correctPosition]
        : [];
  const chosen = positions.map(contentAt).filter((text): text is string => text !== undefined);
  if (chosen.length > 0) {
    return chosen.join(', ');
  }
  return (item.acceptedAnswers ?? []).join(', ');
}

// --- Hooks ---

const LIST_LIMIT = 100;
const REVIEW_LIST_LIMIT = 20;

function buildQuery(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      search.set(key, String(value));
    }
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}

/** One overview per assessment of the class that is published or was cancelled after that. */
export function useClassResults(classId: string | undefined) {
  return useQuery<AssessmentResultsOverview[]>({
    queryKey: ['class-results', classId],
    enabled: Boolean(classId),
    queryFn: async () => {
      const res = await http.get<AssessmentResultsOverview[]>(`/classes/${classId}/results`);
      return res.data;
    },
  });
}

export function useAssessmentResults(assessmentId: string | undefined, page = 1) {
  return useQuery<PagedResult<AttemptResultRow>>({
    queryKey: ['assessment-results', assessmentId, page],
    enabled: Boolean(assessmentId),
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const qs = buildQuery({ page, limit: LIST_LIMIT });
      const res = await http.get<AttemptResultRow[]>(`/assessments/${assessmentId}/results${qs}`);
      return {
        items: res.data,
        meta: res.meta ?? { total: res.data.length, page, limit: LIST_LIMIT },
      };
    },
  });
}

export function useAttemptResult(attemptId: string | undefined) {
  return useQuery<AttemptResultDetail>({
    queryKey: ['attempt-result', attemptId],
    enabled: Boolean(attemptId),
    queryFn: async () => {
      const res = await http.get<AttemptResultDetail>(`/attempts/${attemptId}/result`);
      return res.data;
    },
  });
}

/** After a publication or a release: the overview, the lines and the attempt pages read again. */
function invalidateResults(qc: QueryClient, assessmentId: string): void {
  void qc.invalidateQueries({ queryKey: ['class-results'] });
  void qc.invalidateQueries({ queryKey: ['assessment-results', assessmentId] });
  void qc.invalidateQueries({ queryKey: ['attempt-result'] });
}

export function usePublishResults(assessmentId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const res = await http.post<PublishOutcome>(`/assessments/${assessmentId}/results/publish`);
      return res.data;
    },
    onSuccess: () => invalidateResults(qc, assessmentId),
  });
}

function useRelease(assessmentId: string, action: 'release-responses' | 'release-answers') {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const res = await http.post<ReleaseState>(`/assessments/${assessmentId}/${action}`);
      return res.data;
    },
    onSuccess: () => invalidateResults(qc, assessmentId),
  });
}

export function useReleaseResponses(assessmentId: string) {
  return useRelease(assessmentId, 'release-responses');
}

export function useReleaseAnswers(assessmentId: string) {
  return useRelease(assessmentId, 'release-answers');
}

export function useMyResults(page = 1, classId?: string) {
  return useQuery<PagedResult<MyResultSummary>>({
    queryKey: ['my-results', page, classId],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const qs = buildQuery({ classId, page, limit: LIST_LIMIT });
      const res = await http.get<MyResultSummary[]>(`/me/results${qs}`);
      return {
        items: res.data,
        meta: res.meta ?? { total: res.data.length, page, limit: LIST_LIMIT },
      };
    },
  });
}

export function useMyResult(attemptId: string | undefined) {
  return useQuery<MyResultDetail>({
    queryKey: ['my-result', attemptId],
    enabled: Boolean(attemptId),
    queryFn: async () => {
      const res = await http.get<MyResultDetail>(`/me/results/${attemptId}`);
      return res.data;
    },
  });
}

/** After a correction: every list and page that shows a total or a version reads again. */
function invalidateEveryResult(qc: QueryClient): void {
  void qc.invalidateQueries({ queryKey: ['class-results'] });
  void qc.invalidateQueries({ queryKey: ['assessment-results'] });
  void qc.invalidateQueries({ queryKey: ['attempt-result'] });
  void qc.invalidateQueries({ queryKey: ['my-results'] });
  void qc.invalidateQueries({ queryKey: ['my-result'] });
}

export function useAttemptReviewState(attemptId: string | undefined) {
  return useQuery<AttemptReviewState>({
    queryKey: ['attempt-review', attemptId],
    enabled: Boolean(attemptId),
    queryFn: async () => {
      const res = await http.get<AttemptReviewState>(`/attempts/${attemptId}/review-requests`);
      return res.data;
    },
  });
}

export function useRequestReview(attemptId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: RequestReviewBody) => {
      const res = await http.post<ReviewRequest>(`/attempts/${attemptId}/review-requests`, body);
      return res.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['attempt-review', attemptId] });
    },
  });
}

/** `status` undefined = all states. */
export function useClassReviewRequests(
  classId: string | undefined,
  status: ReviewFilter | undefined,
  page = 1,
) {
  return useQuery<PagedResult<ReviewRequest>>({
    queryKey: ['class-review-requests', classId, status ?? 'all', page],
    enabled: Boolean(classId),
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const qs = buildQuery({ status, page, limit: REVIEW_LIST_LIMIT });
      const res = await http.get<ReviewRequest[]>(`/classes/${classId}/review-requests${qs}`);
      return {
        items: res.data,
        meta: res.meta ?? { total: res.data.length, page, limit: REVIEW_LIST_LIMIT },
      };
    },
  });
}

export function useDecideReview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ requestId, ...body }: DecideReviewBody) => {
      const res = await http.post<ReviewRequest>(`/review-requests/${requestId}/decision`, body);
      return res.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['class-review-requests'] });
      void qc.invalidateQueries({ queryKey: ['attempt-review'] });
      invalidateEveryResult(qc);
    },
  });
}

export function useRegrades(assessmentId: string | undefined) {
  return useQuery<RegradeOverview>({
    queryKey: ['regrades', assessmentId],
    enabled: Boolean(assessmentId),
    queryFn: async () => {
      const res = await http.get<RegradeOverview>(`/assessments/${assessmentId}/regrades`);
      return res.data;
    },
  });
}

export function useRegradeOptions(itemId: string | undefined) {
  return useQuery<RegradeOptions>({
    queryKey: ['regrade-options', itemId],
    enabled: Boolean(itemId),
    queryFn: async () => {
      const res = await http.get<RegradeOptions>(`/assessment-items/${itemId}/regrade-options`);
      return res.data;
    },
  });
}

export function useRegrade(assessmentId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: RegradeBody) => {
      const res = await http.post<RegradeOutcome>(`/assessments/${assessmentId}/regrades`, body);
      return res.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['regrades', assessmentId] });
      void qc.invalidateQueries({ queryKey: ['regrade-options'] });
      invalidateEveryResult(qc);
    },
  });
}
