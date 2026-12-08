import { ApiError } from './errors';
import type { ApiMeta } from './http';
import {
  MOCK_ASSESSMENT_ID,
  MOCK_CLASS_ID,
  MOCK_ITEMS,
  MOCK_STUDENT_ONE_ID,
  mockAttempt,
  mockAttemptRows,
  mockCancelAttempt,
  mockCorrectAttempt,
} from './mock-results';
import type {
  AttemptReviewState,
  RegradeDecision,
  RegradeItem,
  RegradeOptions,
  RegradeOutcome,
  ResultItem,
  ReviewRequest,
  VersionKey,
} from '../../features/results/api';
import type { AssessmentException } from '../../features/attempts/api';

/**
 * In-memory dev mock for feature 010 (specs/010-review-regrade-exceptions/contracts/api.md),
 * loaded ONLY by `npm run dev:mock` through mock-backend.ts. It works on the attempts of
 * mock-results.ts: an acceptance or a regrading gives an attempt its next result version, a
 * cancellation cancels it. The mock user is the responsible lecturer and, in the Student view,
 * Student One.
 */

export type MockCorrectionsOutcome =
  { matched: true; data: unknown; meta?: ApiMeta } | { matched: false };

const L1 = { id: 'user-l1', fullName: 'Lecturer One' };
const DAY_MS = 86_400_000;
/** The review period of the demo ends five days from the start of the mock. */
const REVIEW_DEADLINE = new Date(Date.now() + 5 * DAY_MS).toISOString();

const refuse = (code: string, message: string): never => {
  throw new ApiError(409, code, message);
};
const notAllowed = (): never => {
  throw new ApiError(403, 'not_allowed', 'You are not allowed to do this.');
};
const nowIso = () => new Date().toISOString();

// --- Review requests ---

const STUDENT_ONE = { id: MOCK_STUDENT_ONE_ID, studentCode: '20260001', fullName: 'Student One' };

let reviewRequests: ReviewRequest[] = [
  {
    id: 'rr-1',
    attemptId: 'att-r1',
    attemptNo: 1,
    assessment: { id: MOCK_ASSESSMENT_ID, title: 'Week 3 quiz' },
    student: STUDENT_ONE,
    item: { assessmentItemId: 'as-1-item-3', position: 3 },
    reason: 'The daily meeting is called "stand-up" in the lecture notes.',
    status: 'open',
    submittedAt: '2026-12-09T03:15:00.000Z',
    closedAt: null,
    decidedBy: null,
    decisionNote: null,
    resultingVersionNo: null,
  },
];

/** The student does not see who asked: the field `student` is absent (contract, ReviewRequest). */
function forStudent(request: ReviewRequest): ReviewRequest {
  const copy = { ...request };
  delete copy.student;
  return copy;
}

function publishedAttempt(attemptId: string) {
  const found = mockAttempt(attemptId);
  if (!found || !found.versions.some((v) => v.publishedAt !== null)) return notAllowed();
  return found;
}

function reviewState(attemptId: string): AttemptReviewState {
  publishedAttempt(attemptId);
  return {
    reviewDeadline: REVIEW_DEADLINE,
    windowOpen: Date.parse(REVIEW_DEADLINE) > Date.now(),
    assessmentCancelled: false,
    requests: reviewRequests
      .filter((r) => r.attemptId === attemptId)
      .map(forStudent)
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)),
  };
}

function requestReview(attemptId: string, body: Record<string, unknown>): ReviewRequest {
  const found = publishedAttempt(attemptId);
  if (found.studentId !== MOCK_STUDENT_ONE_ID) return notAllowed();
  if (found.attemptStatus === 'cancelled') {
    refuse(
      'review_requests_published_result',
      'A review can be requested only for a submitted attempt whose result is published.',
    );
  }
  const reason = String(body.reason ?? '').trim();
  if (reason.length === 0 || reason.length > 2000) {
    throw new ApiError(400, 'validation_failed', 'The reason must have 1 to 2,000 characters.');
  }
  const itemId = typeof body.assessmentItemId === 'string' ? body.assessmentItemId : null;
  const item = itemId ? MOCK_ITEMS.find((entry) => entry.assessmentItemId === itemId) : null;
  if (itemId && !item) {
    refuse(
      'review_requests_item_in_assessment',
      'The question does not belong to this assessment.',
    );
  }
  const duplicate = reviewRequests.some(
    (r) =>
      r.attemptId === attemptId &&
      r.status === 'open' &&
      (r.item?.assessmentItemId ?? null) === itemId,
  );
  if (duplicate) {
    refuse(
      'uq_review_requests_open',
      'A review request for this result or question is already open.',
    );
  }
  const created: ReviewRequest = {
    id: `rr-${reviewRequests.length + 1}`,
    attemptId,
    attemptNo: found.attemptNo,
    assessment: { id: MOCK_ASSESSMENT_ID, title: 'Week 3 quiz' },
    student: found.student,
    item: item ? { assessmentItemId: item.assessmentItemId, position: item.position } : null,
    reason,
    status: 'open',
    submittedAt: nowIso(),
    closedAt: null,
    decidedBy: null,
    decisionNote: null,
    resultingVersionNo: null,
  };
  reviewRequests = [created, ...reviewRequests];
  return forStudent(created);
}

function decideReview(requestId: string, body: Record<string, unknown>): ReviewRequest {
  const request = reviewRequests.find((r) => r.id === requestId);
  if (!request) return notAllowed();
  if (request.status !== 'open') {
    refuse('review_requests_final', 'This review request has already been decided.');
  }
  const decision = body.decision;
  const note = String(body.note ?? '').trim();
  if ((decision !== 'accepted' && decision !== 'rejected') || note.length === 0) {
    throw new ApiError(400, 'validation_failed', 'A decision and a note are required.');
  }
  let resultingVersionNo: number | null = null;
  if (decision === 'accepted') {
    const found = mockAttempt(request.attemptId);
    if (found?.attemptStatus === 'cancelled') {
      refuse('attempt_cancelled', 'The attempt was cancelled; its result is not corrected.');
    }
    if (found?.versions[0]?.versionNo !== body.baseVersionNo) {
      refuse('result_changed', 'The result was changed. Reload the page.');
    }
    const marks = (body.itemMarks ?? []) as { assessmentItemId: string; awardedMark: number }[];
    const changes: Record<string, number> = {};
    for (const entry of marks) {
      const item = MOCK_ITEMS.find(
        (candidate) => candidate.assessmentItemId === entry.assessmentItemId,
      );
      if (!item || entry.awardedMark < 0 || entry.awardedMark > item.maxMark) {
        refuse(
          'result_item_marks_valid',
          'A mark must belong to a question of this assessment and cannot be higher than its maximum.',
        );
      }
      changes[entry.assessmentItemId] = entry.awardedMark;
    }
    resultingVersionNo = mockCorrectAttempt(request.attemptId, 'review', note, L1, changes);
  }
  const decided: ReviewRequest = {
    ...request,
    status: decision,
    closedAt: nowIso(),
    decidedBy: L1,
    decisionNote: note,
    resultingVersionNo,
  };
  reviewRequests = reviewRequests.map((r) => (r.id === requestId ? decided : r));
  return decided;
}

// --- Regrading ---

function versionKey(item: ResultItem, versionNo: number, change: Partial<VersionKey>): VersionKey {
  return {
    questionVersionId: `${item.assessmentItemId}-v${versionNo}`,
    versionNo,
    questionType: item.questionType ?? 'single_choice',
    prompt: item.prompt ?? '',
    options: (item.options ?? []).map((option) => ({
      position: option.position,
      content: option.content,
      isCorrect: option.position === item.correctPosition,
    })),
    acceptedAnswers: item.acceptedAnswers ?? [],
    caseSensitive: false,
    normalizeWhitespace: true,
    reviewedAt: '2026-11-21T03:00:00.000Z',
    ...change,
  };
}

/** The approved versions of each question; version 1 is the one delivered. */
const VERSIONS: Record<string, VersionKey[]> = Object.fromEntries(
  MOCK_ITEMS.map((item) => {
    const first = versionKey(item, 1, {});
    const second =
      item.questionType === 'fill_blank'
        ? versionKey(item, 2, { acceptedAnswers: [...(item.acceptedAnswers ?? []), 'daily scrum'] })
        : item.questionType === 'true_false'
          ? versionKey(item, 2, {
              options: first.options.map((option) => ({ ...option, isCorrect: !option.isCorrect })),
            })
          : null;
    return [item.assessmentItemId, second ? [first, second] : [first]];
  }),
);
let inUse: Record<string, number> = {};
let regradeDecisions: RegradeDecision[] = [];

function inUseNo(itemId: string): number {
  return inUse[itemId] ?? 1;
}

function regradeItem(item: ResultItem): RegradeItem {
  return {
    assessmentItemId: item.assessmentItemId,
    position: item.position,
    maxMark: item.maxMark,
    questionType: item.questionType ?? 'single_choice',
    prompt: (item.prompt ?? '').slice(0, 200),
    deliveredVersionNo: 1,
    versionInUseNo: inUseNo(item.assessmentItemId),
  };
}

function regradeOptions(itemId: string): RegradeOptions {
  const item = MOCK_ITEMS.find((entry) => entry.assessmentItemId === itemId);
  if (!item) return notAllowed();
  const versions = VERSIONS[itemId] ?? [];
  const current = inUseNo(itemId);
  return {
    item: regradeItem(item),
    inUse: versions.find((v) => v.versionNo === current) ?? versions[0],
    candidates: versions.filter((v) => v.versionNo !== current),
  };
}

function regrade(body: Record<string, unknown>): RegradeOutcome {
  const itemId = String(body.assessmentItemId ?? '');
  const item = MOCK_ITEMS.find((entry) => entry.assessmentItemId === itemId);
  const target = (VERSIONS[itemId] ?? []).find(
    (v) => v.questionVersionId === body.toQuestionVersionId,
  );
  const reason = String(body.reason ?? '').trim();
  if (!item || reason.length === 0) {
    throw new ApiError(
      400,
      'validation_failed',
      'A question, a version and a reason are required.',
    );
  }
  if (!target) {
    refuse(
      'regrade_decisions_versions',
      'The corrected version must be an approved version of the same question.',
    );
  }
  if (target!.versionNo === inUseNo(itemId)) {
    refuse('ck_regrade_decisions_versions', 'This version is already used for marking.');
  }
  const from = inUseNo(itemId);
  const graded = mockAttemptRows().filter((row) => row.attemptStatus !== 'cancelled' && row.result);
  graded.forEach((row) => mockCorrectAttempt(row.attemptId, 'regrade', reason, L1, {}));
  inUse = { ...inUse, [itemId]: target!.versionNo };
  const decision: RegradeDecision = {
    id: `rd-${regradeDecisions.length + 1}`,
    item: { assessmentItemId: itemId, position: item.position },
    fromVersionNo: from,
    toVersionNo: target!.versionNo,
    reason,
    decidedBy: L1,
    decidedAt: nowIso(),
    resultsCreated: graded.length,
  };
  regradeDecisions = [decision, ...regradeDecisions];
  return { decision, resultsCreated: graded.length, totalsChanged: 0 };
}

// --- Exceptions ---

let exceptions: AssessmentException[] = [
  {
    id: 'ex-1',
    type: 'time_extension',
    student: STUDENT_ONE,
    reason: 'Approved accommodation.',
    extraMinutes: 15,
    scorePolicy: null,
    effectiveFrom: null,
    effectiveUntil: null,
    attempt: null,
    approvedBy: L1,
    approvedAt: '2026-12-08T07:00:00.000Z',
  },
];

function recordException(body: Record<string, unknown>, closedClass: boolean): AssessmentException {
  const type = body.type;
  const reason = String(body.reason ?? '').trim();
  if (
    (type !== 'time_extension' && type !== 'extra_attempt' && type !== 'cancellation') ||
    !reason
  ) {
    throw new ApiError(400, 'validation_failed', 'A type and a reason are required.');
  }
  if (closedClass && type !== 'cancellation') {
    refuse('class_closed', 'The class is closed. It is read-only.');
  }
  const rows = mockAttemptRows();
  let student: AssessmentException['student'] | undefined;
  let attempt: AssessmentException['attempt'] = null;
  if (type === 'cancellation') {
    const row = rows.find((entry) => entry.attemptId === body.attemptId);
    if (!row) return notAllowed();
    if (row.attemptStatus === 'cancelled') {
      refuse(
        'exception_attempts_state',
        'The exception cannot be applied to the attempt in its present state.',
      );
    }
    student = row.student;
    attempt = {
      id: row.attemptId,
      attemptNo: row.attemptNo,
      status: 'cancelled',
      deadlineAt: null,
    };
    mockCancelAttempt(row.attemptId);
  } else {
    student = rows.find((entry) => entry.student.studentCode === body.studentCode)?.student;
    if (!student) {
      refuse('student_not_in_class', 'The student is not enrolled in this class.');
    }
    const replaced = rows.find((entry) => entry.attemptId === body.attemptId);
    if (type === 'extra_attempt' && replaced) {
      attempt = {
        id: replaced.attemptId,
        attemptNo: replaced.attemptNo,
        status: replaced.attemptStatus,
        deadlineAt: null,
      };
    }
  }
  const created: AssessmentException = {
    id: `ex-${exceptions.length + 1}`,
    type,
    student: student as AssessmentException['student'],
    reason,
    extraMinutes: type === 'time_extension' ? Number(body.extraMinutes) : null,
    scorePolicy: type === 'extra_attempt' ? (body.scorePolicy as 'highest' | 'latest') : null,
    effectiveFrom: type === 'extra_attempt' ? ((body.effectiveFrom as string) ?? null) : null,
    effectiveUntil: type === 'extra_attempt' ? ((body.effectiveUntil as string) ?? null) : null,
    attempt,
    approvedBy: L1,
    approvedAt: nowIso(),
  };
  exceptions = [created, ...exceptions];
  return created;
}

function pageOf<T>(rows: T[], searchParams: URLSearchParams): { data: T[]; meta: ApiMeta } {
  const page = Number(searchParams.get('page') ?? 1) || 1;
  const limit = Number(searchParams.get('limit') ?? 20) || 20;
  return {
    data: rows.slice((page - 1) * limit, page * limit),
    meta: { total: rows.length, page, limit },
  };
}

export function handleMockCorrectionsRequest(
  upperMethod: string,
  pathname: string,
  searchParams: URLSearchParams,
  body: Record<string, unknown> | undefined,
  isClassClosed: (classId: string) => boolean,
): MockCorrectionsOutcome {
  const input = body ?? {};

  const attemptReview = pathname.match(/^\/attempts\/([^/]+)\/review-requests$/);
  if (attemptReview) {
    if (upperMethod === 'GET') return { matched: true, data: reviewState(attemptReview[1]) };
    if (upperMethod === 'POST')
      return { matched: true, data: requestReview(attemptReview[1], input) };
  }

  const classReview = pathname.match(/^\/classes\/([^/]+)\/review-requests$/);
  if (classReview && upperMethod === 'GET') {
    if (classReview[1] !== MOCK_CLASS_ID)
      return { matched: true, data: [], meta: pageOf([], searchParams).meta };
    const status = searchParams.get('status');
    const rows = reviewRequests
      .filter((r) => status === null || r.status === status)
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
    const { data, meta } = pageOf(rows, searchParams);
    return { matched: true, data, meta };
  }

  const decision = pathname.match(/^\/review-requests\/([^/]+)\/decision$/);
  if (decision && upperMethod === 'POST') {
    return { matched: true, data: decideReview(decision[1], input) };
  }

  const regrades = pathname.match(/^\/assessments\/([^/]+)\/regrades$/);
  if (regrades) {
    if (regrades[1] !== MOCK_ASSESSMENT_ID) return notAllowed();
    if (upperMethod === 'GET') {
      return {
        matched: true,
        data: { items: MOCK_ITEMS.map(regradeItem), decisions: regradeDecisions },
      };
    }
    if (upperMethod === 'POST') return { matched: true, data: regrade(input) };
  }

  const options = pathname.match(/^\/assessment-items\/([^/]+)\/regrade-options$/);
  if (options && upperMethod === 'GET') {
    return { matched: true, data: regradeOptions(options[1]) };
  }

  const exceptionsPath = pathname.match(/^\/assessments\/([^/]+)\/exceptions$/);
  if (exceptionsPath) {
    if (exceptionsPath[1] !== MOCK_ASSESSMENT_ID) return notAllowed();
    if (upperMethod === 'GET') {
      const { data, meta } = pageOf(exceptions, searchParams);
      return { matched: true, data, meta };
    }
    if (upperMethod === 'POST') {
      return { matched: true, data: recordException(input, isClassClosed(MOCK_CLASS_ID)) };
    }
  }

  return { matched: false };
}
