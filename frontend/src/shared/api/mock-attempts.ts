import { ApiError } from './errors';
import {
  isAnswerFilled,
  type AttemptConfirmation,
  type AttemptDetail,
  type AttemptItem,
  type AttemptResponse,
  type AttemptView,
  type SaveResponsePayload,
  type SaveResult,
  type StudentAssessment,
} from '../../features/attempts/api';

/**
 * In-memory dev mock for BP4 (Exam taking). Loaded ONLY in `npm run dev:mock`
 * via mock-backend.ts and never included in production bundles.
 */

interface MockAttemptRecord {
  id: string;
  assessmentId: string;
  attemptNo: number;
  status: 'in_progress' | 'submitted' | 'auto_submitted' | 'cancelled';
  startedAt: string;
  deadlineAt: string;
  finalizedAt: string | null;
  items: AttemptItem[];
  responses: Map<string, AttemptResponse>;
}

const now = Date.now();
const mins = (m: number) => new Date(now + m * 60_000).toISOString();
const hours = (h: number) => new Date(now + h * 3_600_000).toISOString();

const sampleItems: AttemptItem[] = [
  {
    itemId: 'item-1',
    maxMark: 2,
    questionType: 'single_choice',
    prompt: 'Which UML diagram best captures actor goals and system boundaries during requirements analysis?',
    options: [
      { id: 'opt-1-a', content: 'Use Case Diagram' },
      { id: 'opt-1-b', content: 'Deployment Diagram' },
      { id: 'opt-1-c', content: 'Package Diagram' },
      { id: 'opt-1-d', content: 'Timing Diagram' },
    ],
  },
  {
    itemId: 'item-2',
    maxMark: 2,
    questionType: 'true_false',
    prompt: 'A non-functional requirement describes system qualities such as latency, durability, and accessibility rather than specific user operations.',
    options: [
      { id: 'opt-2-t', content: 'True' },
      { id: 'opt-2-f', content: 'False' },
    ],
  },
  {
    itemId: 'item-3',
    maxMark: 3,
    questionType: 'multiple_choice',
    prompt: 'Which of the following are core Scrum artifacts?',
    options: [
      { id: 'opt-3-a', content: 'Product Backlog' },
      { id: 'opt-3-b', content: 'Sprint Backlog' },
      { id: 'opt-3-c', content: 'Gantt Chart' },
      { id: 'opt-3-d', content: 'Increment' },
    ],
  },
  {
    itemId: 'item-4',
    maxMark: 3,
    questionType: 'fill_blank',
    prompt: 'What is the short name of the normal form that removes transitive dependencies on non-key attributes?',
    options: [],
  },
];

let mockAssessments: StudentAssessment[] = [
  {
    id: 'asm-se101-w3',
    title: 'Week 3 Quiz: Requirements, Use Cases and User Stories',
    instructions: 'Answer all questions independently. Your answers are saved automatically as you work.',
    class: {
      id: 'class-se101-a',
      classCode: 'SE101-A',
      courseTitle: 'Introduction to Software Engineering',
    },
    kind: 'practice',
    purpose: 'weekly_quiz',
    openAt: hours(-6),
    closeAt: hours(18),
    durationMinutes: 25,
    scorePolicy: 'highest',
    attemptsAllowed: 3,
    attemptsUsed: 2,
    attemptsLeft: 1,
    state: 'open',
    inProgressAttempt: {
      id: 'att-running-1',
      attemptNo: 2,
      deadlineAt: mins(18),
    },
    lastAttempt: {
      id: 'att-prev-1',
      attemptNo: 1,
      status: 'submitted',
      finalizedAt: hours(-3),
    },
  },
  {
    id: 'asm-db101-norm',
    title: 'Database Normalization Exercise',
    instructions: 'Review functional dependencies carefully before starting. You have 30 minutes once started.',
    class: {
      id: 'class-db101-a',
      classCode: 'DB101-A',
      courseTitle: 'Databases',
    },
    kind: 'practice',
    purpose: 'weekly_quiz',
    openAt: hours(-2),
    closeAt: hours(12),
    durationMinutes: 30,
    scorePolicy: 'highest',
    attemptsAllowed: 5,
    attemptsUsed: 0,
    attemptsLeft: 5,
    state: 'open',
    inProgressAttempt: null,
    lastAttempt: null,
  },
  {
    id: 'asm-se101-midterm',
    title: 'Midterm Examination: Software Engineering Foundations',
    instructions: 'Single attempt only. Ensure a stable internet connection before beginning.',
    class: {
      id: 'class-se101-a',
      classCode: 'SE101-A',
      courseTitle: 'Introduction to Software Engineering',
    },
    kind: 'assessed',
    purpose: 'midterm',
    openAt: hours(48),
    closeAt: hours(50),
    durationMinutes: 60,
    scorePolicy: 'latest',
    attemptsAllowed: 1,
    attemptsUsed: 0,
    attemptsLeft: 1,
    state: 'upcoming',
    inProgressAttempt: null,
    lastAttempt: null,
  },
  {
    id: 'asm-se101-w1',
    title: 'Week 1 Quiz: Software Process Models',
    instructions: null,
    class: {
      id: 'class-se101-a',
      classCode: 'SE101-A',
      courseTitle: 'Introduction to Software Engineering',
    },
    kind: 'practice',
    purpose: 'weekly_quiz',
    openAt: hours(-120),
    closeAt: hours(-48),
    durationMinutes: 15,
    scorePolicy: 'highest',
    attemptsAllowed: 3,
    attemptsUsed: 1,
    attemptsLeft: 2,
    state: 'open',
    // A make-up window of feature 010: the assessment has closed, the student may still start.
    makeupUntil: hours(24),
    inProgressAttempt: null,
    lastAttempt: {
      id: 'att-closed-1',
      attemptNo: 1,
      status: 'submitted',
      finalizedAt: hours(-72),
    },
  },
];

const mockAttempts = new Map<string, MockAttemptRecord>([
  [
    'att-running-1',
    {
      id: 'att-running-1',
      assessmentId: 'asm-se101-w3',
      attemptNo: 2,
      status: 'in_progress',
      startedAt: mins(-7),
      deadlineAt: mins(18),
      finalizedAt: null,
      items: sampleItems,
      responses: new Map<string, AttemptResponse>([
        [
          'item-1',
          {
            itemId: 'item-1',
            selectedOptionId: 'opt-1-a',
            textAnswer: null,
            revision: 1,
            savedAt: mins(-5),
          },
        ],
      ]),
    },
  ],
  [
    'att-prev-1',
    {
      id: 'att-prev-1',
      assessmentId: 'asm-se101-w3',
      attemptNo: 1,
      status: 'submitted',
      startedAt: hours(-4),
      deadlineAt: hours(-3),
      finalizedAt: hours(-3),
      items: sampleItems,
      responses: new Map(),
    },
  ],
]);

function buildAttemptView(record: MockAttemptRecord): AttemptView {
  const asm = mockAssessments.find((a) => a.id === record.assessmentId);
  return {
    attempt: {
      id: record.id,
      attemptNo: record.attemptNo,
      status: 'in_progress',
      startedAt: record.startedAt,
      deadlineAt: record.deadlineAt,
    },
    serverNow: new Date().toISOString(),
    assessment: {
      id: record.assessmentId,
      title: asm?.title ?? 'Assessment',
      instructions: asm?.instructions ?? null,
    },
    items: record.items,
    responses: Array.from(record.responses.values()),
  };
}

function buildConfirmation(record: MockAttemptRecord): AttemptConfirmation {
  const asm = mockAssessments.find((a) => a.id === record.assessmentId);
  let answeredCount = 0;
  for (const item of record.items) {
    const resp = record.responses.get(item.itemId);
    if (
      resp &&
      isAnswerFilled(item.questionType, {
        selectedOptionId: resp.selectedOptionId,
        textAnswer: resp.textAnswer,
        selectedOptionIds: resp.selectedOptionIds,
      })
    ) {
      answeredCount += 1;
    }
  }
  return {
    attempt: {
      id: record.id,
      attemptNo: record.attemptNo,
      status: record.status === 'in_progress' ? 'submitted' : record.status,
      startedAt: record.startedAt,
      deadlineAt: record.deadlineAt,
      finalizedAt: record.finalizedAt ?? new Date().toISOString(),
    },
    serverNow: new Date().toISOString(),
    assessment: {
      id: record.assessmentId,
      title: asm?.title ?? 'Assessment',
      status: record.status === 'cancelled' ? 'cancelled' : 'published',
    },
    answeredCount,
    itemCount: record.items.length,
  };
}

export function handleMockAttemptsRequest(
  upperMethod: string,
  pathname: string,
  searchParams: URLSearchParams,
  rawBody: unknown,
): { matched: true; data: unknown; meta?: { total: number; page: number; limit: number } } | { matched: false } {
  if (pathname === '/me/assessments' && upperMethod === 'GET') {
    const classId = searchParams.get('classId');
    const filtered = classId
      ? mockAssessments.filter((a) => a.class.id === classId)
      : mockAssessments;
    return {
      matched: true,
      data: filtered,
      meta: { total: filtered.length, page: 1, limit: 100 },
    };
  }

  const singleAssessmentMatch = pathname.match(/^\/me\/assessments\/([^/]+)$/);
  if (singleAssessmentMatch && upperMethod === 'GET') {
    const found = mockAssessments.find((a) => a.id === singleAssessmentMatch[1]);
    if (!found) {
      throw new ApiError(403, 'forbidden', 'Not allowed.');
    }
    return { matched: true, data: found };
  }

  const startMatch = pathname.match(/^\/assessments\/([^/]+)\/attempts$/);
  if (startMatch && upperMethod === 'POST') {
    const assessmentId = startMatch[1];
    const asm = mockAssessments.find((a) => a.id === assessmentId);
    if (!asm) {
      throw new ApiError(403, 'forbidden', 'Not allowed.');
    }
    if (asm.inProgressAttempt) {
      const existing = mockAttempts.get(asm.inProgressAttempt.id);
      if (existing) {
        return { matched: true, data: { ...buildAttemptView(existing), resumed: true } };
      }
    }
    if (asm.state !== 'open') {
      throw new ApiError(409, 'attempts_window', 'This assessment is not open.');
    }
    if (asm.attemptsLeft <= 0) {
      throw new ApiError(409, 'attempts_limit', 'You have used all attempts for this assessment.');
    }

    const startedMs = Date.now();
    const closeMs = Date.parse(asm.closeAt);
    const deadlineMs = Math.min(startedMs + asm.durationMinutes * 60_000, closeMs);
    const newId = `att-${startedMs}`;
    const newRecord: MockAttemptRecord = {
      id: newId,
      assessmentId: asm.id,
      attemptNo: asm.attemptsUsed + 1,
      status: 'in_progress',
      startedAt: new Date(startedMs).toISOString(),
      deadlineAt: new Date(deadlineMs).toISOString(),
      finalizedAt: null,
      items: sampleItems,
      responses: new Map(),
    };
    mockAttempts.set(newId, newRecord);
    mockAssessments = mockAssessments.map((item) =>
      item.id === asm.id
        ? {
            ...item,
            attemptsUsed: item.attemptsUsed + 1,
            attemptsLeft: Math.max(0, item.attemptsLeft - 1),
            inProgressAttempt: {
              id: newId,
              attemptNo: newRecord.attemptNo,
              deadlineAt: newRecord.deadlineAt,
            },
          }
        : item,
    );
    return { matched: true, data: { ...buildAttemptView(newRecord), resumed: false } };
  }

  const responseSaveMatch = pathname.match(/^\/attempts\/([^/]+)\/responses\/([^/]+)$/);
  if (responseSaveMatch && upperMethod === 'PUT') {
    const [, attemptId, itemId] = responseSaveMatch;
    const record = mockAttempts.get(attemptId);
    if (!record) throw new ApiError(403, 'forbidden', 'Not allowed.');
    if (record.status !== 'in_progress' || Date.now() > Date.parse(record.deadlineAt)) {
      throw new ApiError(409, 'responses_attempt_open', 'This attempt is no longer open for answers.');
    }
    const payload = (rawBody ?? {}) as SaveResponsePayload;
    const existing = record.responses.get(itemId);
    const nowIso = new Date().toISOString();

    if (!existing || payload.revision > existing.revision) {
      const saved: AttemptResponse = {
        itemId,
        selectedOptionId: payload.selectedOptionId ?? null,
        textAnswer: payload.textAnswer ?? null,
        selectedOptionIds: payload.selectedOptionIds ?? undefined,
        revision: payload.revision,
        savedAt: nowIso,
      };
      record.responses.set(itemId, saved);
      const result: SaveResult = {
        itemId,
        applied: true,
        revision: saved.revision,
        selectedOptionId: saved.selectedOptionId,
        textAnswer: saved.textAnswer,
        selectedOptionIds: saved.selectedOptionIds,
        savedAt: saved.savedAt,
        deadlineAt: record.deadlineAt,
        serverNow: nowIso,
      };
      return { matched: true, data: result };
    }

    const result: SaveResult = {
      itemId,
      applied: false,
      revision: existing.revision,
      selectedOptionId: existing.selectedOptionId,
      textAnswer: existing.textAnswer,
      selectedOptionIds: existing.selectedOptionIds,
      savedAt: existing.savedAt,
      deadlineAt: record.deadlineAt,
      serverNow: nowIso,
    };
    return { matched: true, data: result };
  }

  const submitMatch = pathname.match(/^\/attempts\/([^/]+)\/submit$/);
  if (submitMatch && upperMethod === 'POST') {
    const attemptId = submitMatch[1];
    const record = mockAttempts.get(attemptId);
    if (!record) throw new ApiError(403, 'forbidden', 'Not allowed.');
    if (record.status === 'in_progress') {
      const nowMs = Date.now();
      record.status = nowMs > Date.parse(record.deadlineAt) ? 'auto_submitted' : 'submitted';
      record.finalizedAt = new Date(nowMs).toISOString();
      mockAssessments = mockAssessments.map((item) =>
        item.id === record.assessmentId
          ? {
              ...item,
              inProgressAttempt: null,
              lastAttempt: {
                id: record.id,
                attemptNo: record.attemptNo,
                status: record.status === 'auto_submitted' ? 'auto_submitted' : 'submitted',
                finalizedAt: record.finalizedAt!,
              },
            }
          : item,
      );
    }
    return { matched: true, data: buildConfirmation(record) };
  }

  const detailMatch = pathname.match(/^\/attempts\/([^/]+)$/);
  if (detailMatch && upperMethod === 'GET') {
    const record = mockAttempts.get(detailMatch[1]);
    if (!record) throw new ApiError(403, 'forbidden', 'Not allowed.');
    const detail: AttemptDetail =
      record.status === 'in_progress' ? buildAttemptView(record) : buildConfirmation(record);
    return { matched: true, data: detail };
  }

  return { matched: false };
}
