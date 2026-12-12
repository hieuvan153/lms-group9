import { ApiError } from './errors';
import type { ApiMeta } from './http';
import type {
  AssessmentResultsOverview,
  AttemptResultDetail,
  AttemptResultRow,
  MyResultDetail,
  MyResultSummary,
  PublishedVersion,
  ResultItem,
  ResultLevel,
  ResultSummary,
} from '../../features/results/api';

/**
 * In-memory dev mock for feature 009 (specs/009-result-publishing/contracts/api.md), loaded ONLY
 * by `npm run dev:mock` through mock-backend.ts. One practice quiz of the seed class ("Week 3
 * quiz" of the mock of feature 006, maximum 5) has four attempts: a published result, a result
 * that waits for publication, an attempt that is not graded and a cancelled one. The mock user is
 * the responsible lecturer of the class and, in the Student view, Student One.
 */

export type MockResultsOutcome =
  { matched: true; data: unknown; meta?: ApiMeta } | { matched: false };

const L1 = { id: 'user-l1', fullName: 'Lecturer One' };
const CLASS_ID = 'class-se101-a';
const ASSESSMENT = {
  id: 'as-1',
  title: 'Week 3 quiz',
  kind: 'practice' as const,
  purpose: 'weekly_quiz' as const,
  openAt: '2026-11-27T01:00:00.000Z',
  closeAt: '2026-12-28T15:00:00.000Z',
};
const MAX_TOTAL = 5;
const STUDENT_ONE_ID = 'user-s1';

/** The lecturer's items of the quiz, with the answer of Student One in attempt 1 and 2. */
const LECTURER_ITEMS: ResultItem[] = [
  {
    assessmentItemId: 'as-1-item-1',
    position: 1,
    maxMark: 2,
    questionType: 'single_choice',
    prompt: 'Which process model delivers the system in a series of increments?',
    options: [
      { position: 1, content: 'Waterfall' },
      { position: 2, content: 'Incremental development' },
      { position: 3, content: 'Big-bang integration' },
    ],
    response: { selectedPosition: 2, textAnswer: null },
    awardedMark: 2,
    correctPosition: 2,
    acceptedAnswers: [],
    feedback: 'Each increment adds working functionality.',
    markingVersionNo: 1,
  },
  {
    assessmentItemId: 'as-1-item-2',
    position: 2,
    maxMark: 1,
    questionType: 'true_false',
    prompt: 'In Scrum, the Product Owner orders the product backlog.',
    options: [
      { position: 1, content: 'True' },
      { position: 2, content: 'False' },
    ],
    response: { selectedPosition: 2, textAnswer: null },
    awardedMark: 0,
    correctPosition: 1,
    acceptedAnswers: [],
    feedback: null,
    markingVersionNo: 1,
  },
  {
    assessmentItemId: 'as-1-item-3',
    position: 3,
    maxMark: 2,
    questionType: 'fill_blank',
    prompt: 'The Scrum event held every working day is the daily ____.',
    options: [],
    response: { selectedPosition: null, textAnswer: 'standup' },
    awardedMark: 1,
    correctPosition: null,
    acceptedAnswers: ['scrum', 'stand-up', 'standup'],
    feedback: null,
    markingVersionNo: 1,
  },
];

export interface StoredAttempt {
  attemptId: string;
  studentId: string;
  student: AttemptResultRow['student'];
  attemptNo: number;
  attemptStatus: AttemptResultRow['attemptStatus'];
  /** Newest first. */
  versions: ResultSummary[];
}

function version(versionNo: number, totalMarks: number, publishedAt: string | null): ResultSummary {
  return {
    id: `res-${versionNo}-${totalMarks}`,
    versionNo,
    status: 'graded',
    totalMarks,
    basis: versionNo === 1 ? 'auto' : 'regrade',
    changeReason: versionNo === 1 ? null : 'Accepted rubric clarification',
    createdBy: versionNo === 1 ? null : L1,
    createdAt: '2026-12-08T02:00:00.000Z',
    publishedAt,
  };
}

let attempts: StoredAttempt[] = [
  {
    attemptId: 'att-r1',
    studentId: STUDENT_ONE_ID,
    student: { id: STUDENT_ONE_ID, studentCode: '20260001', fullName: 'Student One' },
    attemptNo: 1,
    attemptStatus: 'submitted',
    versions: [
      version(2, 4, '2026-12-09T05:20:00.000Z'),
      version(1, 3, '2026-12-08T03:12:44.101Z'),
    ],
  },
  {
    attemptId: 'att-r2',
    studentId: STUDENT_ONE_ID,
    student: { id: STUDENT_ONE_ID, studentCode: '20260001', fullName: 'Student One' },
    attemptNo: 2,
    attemptStatus: 'submitted',
    versions: [version(1, 5, null)],
  },
  {
    attemptId: 'att-r3',
    studentId: 'user-s2',
    student: { id: 'user-s2', studentCode: '20260002', fullName: 'Student Two' },
    attemptNo: 1,
    attemptStatus: 'auto_submitted',
    versions: [],
  },
  {
    attemptId: 'att-r4',
    studentId: 'user-s3',
    student: { id: 'user-s3', studentCode: '20260003', fullName: 'Student Three' },
    attemptNo: 1,
    attemptStatus: 'cancelled',
    versions: [version(1, 2, null)],
  },
];

/** The marks per question that a decision of feature 010 changed, by attempt (mock-corrections.ts). */
let markOverrides: Record<string, Record<string, number>> = {};

let responsesReleasedAt: string | null = null;
let answersReleasedAt: string | null = null;

const nowIso = () => new Date().toISOString();
const refuse = (code: string, message: string): never => {
  throw new ApiError(409, code, message);
};
const notAllowed = (): never => {
  throw new ApiError(403, 'not_allowed', 'You are not allowed to do this.');
};

/** The score that counts among a student's attempts: the highest total, the latest on a tie. */
function countingAttemptId(studentId: string, published: boolean): string | null {
  const candidates = attempts
    .filter((a) => a.studentId === studentId && a.attemptStatus !== 'cancelled')
    .map((a) => ({
      attemptNo: a.attemptNo,
      attemptId: a.attemptId,
      total: published
        ? (a.versions.find((v) => v.publishedAt !== null)?.totalMarks ?? null)
        : (a.versions[0]?.totalMarks ?? null),
    }))
    .filter((c): c is typeof c & { total: number } => c.total !== null);
  candidates.sort((x, y) => y.total - x.total || y.attemptNo - x.attemptNo);
  return candidates[0]?.attemptId ?? null;
}

function toRow(a: StoredAttempt): AttemptResultRow {
  const cancelled = a.attemptStatus === 'cancelled';
  const current = cancelled ? null : (a.versions[0] ?? null);
  const published = a.versions.find((v) => v.publishedAt !== null);
  return {
    attemptId: a.attemptId,
    student: a.student,
    attemptNo: a.attemptNo,
    attemptStatus: a.attemptStatus,
    finalizedAt: '2026-12-08T01:30:00.000Z',
    result: current,
    publishedVersionNo: cancelled ? null : (published?.versionNo ?? null),
    counts: countingAttemptId(a.studentId, false) === a.attemptId,
    replaced: false,
  };
}

function overview(): AssessmentResultsOverview {
  const rows = attempts.map(toRow);
  const submitted = rows.filter(
    (r) => r.attemptStatus === 'submitted' || r.attemptStatus === 'auto_submitted',
  );
  const scores = rows
    .filter((r) => r.counts && r.result?.totalMarks != null)
    .map((r) => r.result?.totalMarks as number);
  const sum = scores.reduce((total, mark) => total + mark, 0);
  return {
    assessment: { ...ASSESSMENT, status: 'published' },
    maxTotal: MAX_TOTAL,
    attempts: {
      submitted: submitted.length,
      inProgress: 0,
      cancelled: rows.length - submitted.length,
    },
    results: {
      published: submitted.filter((r) => r.result?.publishedAt).length,
      unpublished: submitted.filter((r) => r.result && !r.result.publishedAt).length,
      notGraded: submitted.filter((r) => !r.result).length,
    },
    figures: {
      studentsWithScore: scores.length,
      average: scores.length ? Math.round((sum / scores.length) * 100) / 100 : null,
      highest: scores.length ? Math.max(...scores) : null,
      lowest: scores.length ? Math.min(...scores) : null,
    },
    responsesReleasedAt,
    answersReleasedAt,
  };
}

function detailOf(a: StoredAttempt): AttemptResultDetail {
  const row = toRow(a);
  return {
    attemptId: a.attemptId,
    attemptNo: a.attemptNo,
    attemptStatus: a.attemptStatus,
    startedAt: '2026-12-08T01:00:00.000Z',
    finalizedAt: row.finalizedAt,
    student: a.student,
    assessment: { id: ASSESSMENT.id, title: ASSESSMENT.title, classId: CLASS_ID },
    maxTotal: MAX_TOTAL,
    counts: row.counts,
    replaced: false,
    versions: a.versions,
    items: LECTURER_ITEMS.map((item) => withOverride(a.attemptId, item)),
  };
}

function withOverride(attemptId: string, item: ResultItem): ResultItem {
  const changed = markOverrides[attemptId]?.[item.assessmentItemId];
  return changed === undefined ? item : { ...item, awardedMark: changed };
}

/** The level the releases allow a student (plan D6). */
function levelNow(): ResultLevel {
  return answersReleasedAt ? 'answers' : responsesReleasedAt ? 'responses' : 'marks';
}

/** A student's item: the fields above the level are left out of the object. */
function studentItem(item: ResultItem, level: ResultLevel): ResultItem {
  const marks: ResultItem = {
    assessmentItemId: item.assessmentItemId,
    position: item.position,
    maxMark: item.maxMark,
  };
  if (level === 'marks') return marks;
  const responses: ResultItem = {
    ...marks,
    questionType: item.questionType,
    prompt: item.prompt,
    options: item.options,
    response: item.response,
  };
  if (level === 'responses') return responses;
  const answers: ResultItem = { ...item };
  delete answers.markingVersionNo; // lecturer only
  return answers;
}

function publishedSummary(a: StoredAttempt): MyResultSummary | null {
  const published = a.versions.filter((v) => v.publishedAt !== null);
  const latest = published[0];
  if (!latest) return null;
  const cancelled = a.attemptStatus === 'cancelled';
  return {
    attemptId: a.attemptId,
    attemptNo: a.attemptNo,
    cancelled,
    class: { id: CLASS_ID, classCode: 'SE101-A' },
    assessment: { id: ASSESSMENT.id, title: ASSESSMENT.title, kind: ASSESSMENT.kind },
    versionNo: latest.versionNo,
    totalMarks: cancelled ? null : latest.totalMarks,
    maxTotal: MAX_TOTAL,
    publishedAt: latest.publishedAt as string,
    corrected: !cancelled && published.length > 1,
    counts: !cancelled && countingAttemptId(a.studentId, true) === a.attemptId,
  };
}

function myDetail(a: StoredAttempt): MyResultDetail {
  const summary = publishedSummary(a);
  if (!summary) return notAllowed();
  const level = levelNow();
  const history: PublishedVersion[] = summary.cancelled
    ? []
    : a.versions
        .filter((v) => v.publishedAt !== null)
        .map((v) => ({
          versionNo: v.versionNo,
          totalMarks: v.totalMarks,
          publishedAt: v.publishedAt as string,
          changeReason: v.changeReason,
        }));
  return {
    ...summary,
    level,
    responsesReleasedAt,
    answersReleasedAt,
    history,
    items: summary.cancelled
      ? []
      : LECTURER_ITEMS.map((item) => studentItem(withOverride(a.attemptId, item), level)),
  };
}

function publishAll(): { publishedCount: number; publishedAt: string | null } {
  const at = nowIso();
  let publishedCount = 0;
  attempts = attempts.map((a) => {
    const current = a.versions[0];
    const open = a.attemptStatus === 'submitted' || a.attemptStatus === 'auto_submitted';
    if (!open || !current || current.publishedAt) return a;
    publishedCount += 1;
    return { ...a, versions: [{ ...current, publishedAt: at }, ...a.versions.slice(1)] };
  });
  return { publishedCount, publishedAt: publishedCount > 0 ? at : null };
}

function pageOf<T>(rows: T[], searchParams: URLSearchParams): { data: T[]; meta: ApiMeta } {
  const page = Number(searchParams.get('page') ?? 1) || 1;
  const limit = Number(searchParams.get('limit') ?? 100) || 100;
  return {
    data: rows.slice((page - 1) * limit, page * limit),
    meta: { total: rows.length, page, limit },
  };
}

export function handleMockResultsRequest(
  upperMethod: string,
  pathname: string,
  searchParams: URLSearchParams,
  isClassClosed: (classId: string) => boolean,
): MockResultsOutcome {
  const classResults = pathname.match(/^\/classes\/([^/]+)\/results$/);
  if (classResults && upperMethod === 'GET') {
    return { matched: true, data: classResults[1] === CLASS_ID ? [overview()] : [] };
  }

  const assessmentResults = pathname.match(/^\/assessments\/([^/]+)\/results$/);
  if (assessmentResults && upperMethod === 'GET') {
    if (assessmentResults[1] !== ASSESSMENT.id) return notAllowed();
    const { data, meta } = pageOf(attempts.map(toRow), searchParams);
    return { matched: true, data, meta };
  }

  const attemptResult = pathname.match(/^\/attempts\/([^/]+)\/result$/);
  if (attemptResult && upperMethod === 'GET') {
    const found = attempts.find((a) => a.attemptId === attemptResult[1]);
    return { matched: true, data: found ? detailOf(found) : notAllowed() };
  }

  const action = pathname.match(
    /^\/assessments\/([^/]+)\/(results\/publish|release-responses|release-answers)$/,
  );
  if (action && upperMethod === 'POST') {
    if (action[1] !== ASSESSMENT.id) return notAllowed();
    if (isClassClosed(CLASS_ID)) refuse('class_closed', 'The class is closed. It is read-only.');
    if (action[2] === 'results/publish') {
      return { matched: true, data: publishAll() };
    }
    if (action[2] === 'release-responses') {
      responsesReleasedAt = responsesReleasedAt ?? nowIso();
    } else {
      answersReleasedAt = answersReleasedAt ?? nowIso();
    }
    return {
      matched: true,
      data: { id: ASSESSMENT.id, responsesReleasedAt, answersReleasedAt },
    };
  }

  if (pathname === '/me/results' && upperMethod === 'GET') {
    const mine = attempts
      .filter((a) => a.studentId === STUDENT_ONE_ID)
      .map(publishedSummary)
      .filter((s): s is MyResultSummary => s !== null)
      .sort((x, y) => y.publishedAt.localeCompare(x.publishedAt));
    const { data, meta } = pageOf(mine, searchParams);
    return { matched: true, data, meta };
  }

  const mineOne = pathname.match(/^\/me\/results\/([^/]+)$/);
  if (mineOne && upperMethod === 'GET') {
    const found = attempts.find(
      (a) => a.attemptId === mineOne[1] && a.studentId === STUDENT_ONE_ID,
    );
    return { matched: true, data: found ? myDetail(found) : notAllowed() };
  }

  return { matched: false };
}

// --- Used by mock-corrections.ts (feature 010) ---

export const MOCK_CLASS_ID = CLASS_ID;
export const MOCK_ASSESSMENT_ID = ASSESSMENT.id;
export const MOCK_STUDENT_ONE_ID = STUDENT_ONE_ID;
export const MOCK_ITEMS: readonly ResultItem[] = LECTURER_ITEMS;

export function mockAttempt(attemptId: string): StoredAttempt | undefined {
  return attempts.find((a) => a.attemptId === attemptId);
}

export function mockAttemptRows(): AttemptResultRow[] {
  return attempts.map(toRow);
}

/** The mark a question has now in an attempt. */
export function mockCurrentMark(attemptId: string, itemId: string): number {
  const item = LECTURER_ITEMS.find((entry) => entry.assessmentItemId === itemId);
  return markOverrides[attemptId]?.[itemId] ?? item?.awardedMark ?? 0;
}

/**
 * Gives an attempt the next result version (published at once when the newest one was) with the
 * changed marks; a version without a change keeps the total. Returns the new version number.
 */
export function mockCorrectAttempt(
  attemptId: string,
  basis: 'review' | 'regrade',
  reason: string,
  by: { id: string; fullName: string },
  changes: Record<string, number>,
): number {
  const found = mockAttempt(attemptId);
  const head = found?.versions[0];
  if (!found || !head) return notAllowed();
  const delta = Object.entries(changes).reduce(
    (sum, [itemId, mark]) => sum + mark - mockCurrentMark(attemptId, itemId),
    0,
  );
  markOverrides = { ...markOverrides, [attemptId]: { ...markOverrides[attemptId], ...changes } };
  const next: ResultSummary = {
    ...head,
    id: `res-${attemptId}-${head.versionNo + 1}`,
    versionNo: head.versionNo + 1,
    totalMarks: Math.round(((head.totalMarks ?? 0) + delta) * 100) / 100,
    basis,
    changeReason: reason,
    createdBy: by,
    createdAt: nowIso(),
    publishedAt: head.publishedAt ? nowIso() : null,
  };
  attempts = attempts.map((a) =>
    a.attemptId === attemptId ? { ...a, versions: [next, ...a.versions] } : a,
  );
  return next.versionNo;
}

export function mockCancelAttempt(attemptId: string): void {
  attempts = attempts.map((a) =>
    a.attemptId === attemptId ? { ...a, attemptStatus: 'cancelled' } : a,
  );
}
