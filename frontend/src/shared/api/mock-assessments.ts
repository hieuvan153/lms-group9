import { ApiError, type ApiMeta } from './http';
import type {
  ApprovalRequest,
  ApprovalStatus,
  AssessmentDetail,
  AssessmentItem,
  AssessmentSettingsRequest,
  AssessmentSummary,
  ExamWindowRow,
  PersonRef,
  QuestionVersion,
} from '../../features/assessments/api';

/**
 * In-memory mock of feature 006 (specs/006-assessment-setup/contracts/api.md) for
 * `npm run dev:mock`: the seed assessments AS1 and AS2 of data-model.md section 6 and the rules
 * the screens show. The mock user is the responsible lecturer of every class, as in
 * `buildClassDetail`, and also leads the subject group, so every screen can be previewed.
 * Adding questions needs the question bank endpoints of feature 005, which have no mock.
 */

/** The class of an assessment, as the mock of feature 003 knows it. */
export interface MockClassRef {
  id: string;
  classCode: string;
  status: string;
  course: { id: string; code: string; title: string };
}

type StoredAssessment = Omit<
  AssessmentDetail,
  'itemCount' | 'maxTotal' | 'approvals' | 'myClassRole' | 'canDecideApproval'
>;

interface StoredApproval {
  id: string;
  assessmentId: string;
  requestedBy: PersonRef;
  requestedAt: string;
  status: ApprovalStatus;
  decidedBy: PersonRef | null;
  decidedAt: string | null;
  decisionNote: string | null;
}

const L1: PersonRef = { id: 'user-l1', fullName: 'Lecturer One' };
const L2: PersonRef = { id: 'user-l2', fullName: 'Lecturer Two' };

function version(
  id: string,
  questionType: QuestionVersion['questionType'],
  prompt: string,
  key: Pick<QuestionVersion, 'options' | 'acceptedAnswers'>,
): QuestionVersion {
  return {
    id,
    versionNo: 1,
    status: 'approved',
    questionType,
    prompt,
    feedback: null,
    caseSensitive: false,
    normalizeWhitespace: true,
    author: L2,
    createdAt: '2026-09-10T08:00:00.000Z',
    reviewer: L1,
    reviewedAt: '2026-09-11T08:00:00.000Z',
    ...key,
  };
}

function options(contents: string[], correct: number) {
  return contents.map((content, i) => ({
    id: `opt-${content}`,
    position: i + 1,
    content,
    isCorrect: i === correct,
  }));
}

/** Q1 to Q3 of the seed of feature 005, approved. */
const QUESTIONS = [
  {
    question: { id: 'q-1', topic: 'Process models', questionType: 'single_choice' as const },
    version: version(
      'qv-1',
      'single_choice',
      'Which process model delivers the system in a series of increments?',
      {
        options: options(
          ['Waterfall', 'Incremental development', 'Big-bang integration', 'Code-and-fix'],
          1,
        ),
        acceptedAnswers: [],
      },
    ),
  },
  {
    question: { id: 'q-2', topic: 'Scrum', questionType: 'true_false' as const },
    version: version(
      'qv-2',
      'true_false',
      'In Scrum, the Product Owner orders the product backlog.',
      {
        options: options(['True', 'False'], 0),
        acceptedAnswers: [],
      },
    ),
  },
  {
    question: { id: 'q-3', topic: 'Scrum', questionType: 'fill_blank' as const },
    version: version(
      'qv-3',
      'fill_blank',
      'The Scrum event held every working day is the daily ____.',
      { options: [], acceptedAnswers: ['scrum', 'stand-up', 'standup'] },
    ),
  },
];

function item(assessmentId: string, question: number, position: number, maxMark: number) {
  return { id: `${assessmentId}-item-${position}`, position, maxMark, ...QUESTIONS[question] };
}

let assessments: StoredAssessment[] = [
  {
    id: 'as-1',
    classId: 'class-se101-a',
    title: 'Week 3 quiz',
    kind: 'practice',
    purpose: 'weekly_quiz',
    status: 'published',
    openAt: '2026-11-27T01:00:00.000Z',
    closeAt: '2026-12-28T15:00:00.000Z',
    durationMinutes: 20,
    maxAttempts: 3,
    scorePolicy: 'highest',
    replacesAssessmentId: null,
    replacedByAssessmentId: null,
    publishedAt: '2026-11-27T02:00:00.000Z',
    instructions: null,
    examWindow: null,
    createdBy: L2,
    publishedBy: L1,
    createdAt: '2026-11-26T08:00:00.000Z',
    updatedAt: '2026-11-27T02:00:00.000Z',
    items: [item('as-1', 0, 1, 2), item('as-1', 1, 2, 1), item('as-1', 2, 3, 2)],
  },
  {
    id: 'as-2',
    classId: 'class-se101-a',
    title: 'Midterm exam',
    kind: 'assessed',
    purpose: 'midterm',
    status: 'draft',
    openAt: null,
    closeAt: null,
    durationMinutes: null,
    maxAttempts: 1,
    scorePolicy: 'highest',
    replacesAssessmentId: null,
    replacedByAssessmentId: null,
    publishedAt: null,
    instructions: null,
    examWindow: null,
    createdBy: L2,
    publishedBy: null,
    createdAt: '2026-11-26T09:00:00.000Z',
    updatedAt: '2026-11-26T09:00:00.000Z',
    items: [item('as-2', 0, 1, 5), item('as-2', 1, 2, 5)],
  },
];

let approvals: StoredApproval[] = [];

let nextId = 1;
const newId = (prefix: string) => `${prefix}-mock-${nextId++}`;
const now = () => new Date().toISOString();
const isExam = (a: StoredAssessment) => a.purpose === 'midterm' || a.purpose === 'final';

function refuse(code: string, message: string): never {
  throw new ApiError(409, code, message);
}

const NOT_IN_STATE = 'The assessment is not in the right state for this action.';
const ITEMS_LOCKED =
  'The questions of this assessment are fixed. Create a replacement to change them.';
const IN_WINDOW = 'The opening and closing times must lie inside the exam window.';

function findAssessment(id: string): StoredAssessment {
  const found = assessments.find((a) => a.id === id);
  if (!found) {
    throw new ApiError(403, 'not_allowed', 'You are not allowed to do this.');
  }
  return found;
}

function timesInside(
  openAt: string | null,
  closeAt: string | null,
  startsAt: string,
  endsAt: string,
): boolean {
  const t = (iso: string) => new Date(iso).getTime();
  return (
    (!openAt || (t(openAt) >= t(startsAt) && t(openAt) <= t(endsAt))) &&
    (!closeAt || (t(closeAt) >= t(startsAt) && t(closeAt) <= t(endsAt)))
  );
}

function toSummary(a: StoredAssessment): AssessmentSummary {
  return {
    id: a.id,
    classId: a.classId,
    title: a.title,
    kind: a.kind,
    purpose: a.purpose,
    status: a.status,
    openAt: a.openAt,
    closeAt: a.closeAt,
    durationMinutes: a.durationMinutes,
    maxAttempts: a.maxAttempts,
    scorePolicy: a.scorePolicy,
    itemCount: a.items.length,
    maxTotal: totalOf(a),
    replacesAssessmentId: a.replacesAssessmentId,
    replacedByAssessmentId: a.replacedByAssessmentId,
    publishedAt: a.publishedAt,
  };
}

function totalOf(a: StoredAssessment): number {
  return Math.round(a.items.reduce((sum, i) => sum + i.maxMark, 0) * 100) / 100;
}

export function handleMockAssessmentsRequest(
  upperMethod: string,
  pathname: string,
  searchParams: URLSearchParams,
  rawBody: unknown,
  classRef: (classId: string) => MockClassRef | undefined,
  actor: PersonRef,
): { matched: true; data: unknown; meta?: ApiMeta } | { matched: false } {
  const body = (rawBody ?? {}) as Record<string, unknown>;

  const approvalView = (r: StoredApproval): ApprovalRequest => {
    const a = findAssessment(r.assessmentId);
    const cls = classRef(a.classId);
    return {
      id: r.id,
      requestedBy: r.requestedBy,
      requestedAt: r.requestedAt,
      status: r.status,
      decidedBy: r.decidedBy,
      decidedAt: r.decidedAt,
      decisionNote: r.decisionNote,
      assessment: {
        id: a.id,
        title: a.title,
        purpose: a.purpose,
        class: { id: a.classId, classCode: cls?.classCode ?? a.classId },
        course: cls?.course ?? { id: '', code: '', title: '' },
      },
      withdrawn: r.status === 'pending' && a.status !== 'pending_approval',
    };
  };

  const detail = (a: StoredAssessment): AssessmentDetail => ({
    ...a,
    ...toSummary(a),
    approvals: approvals
      .filter((r) => r.assessmentId === a.id)
      .sort((x, y) => y.requestedAt.localeCompare(x.requestedAt))
      .map(approvalView),
    myClassRole: 'responsible',
    canDecideApproval: a.status === 'pending_approval',
  });

  const windowRow = (a: StoredAssessment): ExamWindowRow => ({
    assessmentId: a.id,
    title: a.title,
    purpose: a.purpose as ExamWindowRow['purpose'],
    status: a.status,
    openAt: a.openAt,
    closeAt: a.closeAt,
    windowStartsAt: a.examWindow?.startsAt ?? null,
    windowEndsAt: a.examWindow?.endsAt ?? null,
    recordedBy: a.examWindow?.recordedBy ?? null,
  });

  /** Stores a changed copy of the assessment and answers its detail. */
  const update = (a: StoredAssessment, changes: Partial<StoredAssessment>) => {
    const changed = { ...a, ...changes, updatedAt: now() };
    assessments = assessments.map((x) => (x.id === a.id ? changed : x));
    return { matched: true as const, data: detail(changed) };
  };

  // --- Drafts and items ---

  const classListMatch = pathname.match(/^\/classes\/([^/]+)\/assessments$/);
  if (classListMatch && upperMethod === 'GET') {
    const status = searchParams.get('status');
    const list = assessments
      .filter((a) => a.classId === classListMatch[1] && (!status || a.status === status))
      .sort((x, y) => y.createdAt.localeCompare(x.createdAt))
      .map(toSummary);
    return { matched: true, data: list, meta: { total: list.length, page: 1, limit: 100 } };
  }
  if (classListMatch && upperMethod === 'POST') {
    if (classRef(classListMatch[1])?.status === 'closed') {
      refuse(
        'assessments_class_closed',
        'The class is closed. Nothing new can be published in it.',
      );
    }
    const settings = body as unknown as AssessmentSettingsRequest;
    const created: StoredAssessment = {
      id: newId('as'),
      classId: classListMatch[1],
      title: settings.title,
      kind: settings.kind,
      purpose: settings.purpose,
      status: 'draft',
      openAt: settings.openAt ?? null,
      closeAt: settings.closeAt ?? null,
      durationMinutes: settings.durationMinutes ?? null,
      maxAttempts: settings.maxAttempts ?? 1,
      scorePolicy: settings.scorePolicy ?? 'highest',
      replacesAssessmentId: null,
      replacedByAssessmentId: null,
      publishedAt: null,
      instructions: settings.instructions ?? null,
      examWindow: null,
      createdBy: actor,
      publishedBy: null,
      createdAt: now(),
      updatedAt: now(),
      items: [],
    };
    assessments = [...assessments, created];
    return { matched: true, data: detail(created) };
  }

  const assessmentMatch = pathname.match(/^\/assessments\/([^/]+)$/);
  if (assessmentMatch && upperMethod === 'GET') {
    return { matched: true, data: detail(findAssessment(assessmentMatch[1])) };
  }
  if (assessmentMatch && upperMethod === 'PATCH') {
    const a = findAssessment(assessmentMatch[1]);
    if (a.status !== 'draft') {
      refuse('assessment_not_draft', 'Only a draft can be changed.');
    }
    const settings = body as Partial<AssessmentSettingsRequest>;
    const openAt = settings.openAt !== undefined ? settings.openAt : a.openAt;
    const closeAt = settings.closeAt !== undefined ? settings.closeAt : a.closeAt;
    if (a.examWindow && !timesInside(openAt, closeAt, a.examWindow.startsAt, a.examWindow.endsAt)) {
      refuse('ck_assessments_in_window', IN_WINDOW);
    }
    return update(a, settings as Partial<StoredAssessment>);
  }

  const orderMatch = pathname.match(/^\/assessments\/([^/]+)\/items\/order$/);
  if (orderMatch && upperMethod === 'PUT') {
    const a = findAssessment(orderMatch[1]);
    if (a.status !== 'draft') {
      refuse('assessment_items_locked', ITEMS_LOCKED);
    }
    const ids = Array.isArray(body.itemIds) ? (body.itemIds as string[]) : [];
    const same = ids.length === a.items.length && a.items.every((i) => ids.includes(i.id));
    if (!same) {
      refuse(
        'assessment_items_changed',
        'The questions of this assessment have changed. Reload and try again.',
      );
    }
    const items: AssessmentItem[] = ids.map((id, index) => ({
      ...a.items.find((i) => i.id === id)!,
      position: index + 1,
    }));
    update(a, { items });
    return { matched: true, data: items };
  }

  const itemMatch = pathname.match(/^\/assessments\/([^/]+)\/items\/([^/]+)$/);
  if (itemMatch && (upperMethod === 'PATCH' || upperMethod === 'DELETE')) {
    const a = findAssessment(itemMatch[1]);
    const found = a.items.find((i) => i.id === itemMatch[2]);
    if (!found) {
      throw new ApiError(404, 'not_found', 'The question is not in this assessment.');
    }
    if (a.status !== 'draft') {
      refuse('assessment_items_locked', ITEMS_LOCKED);
    }
    if (upperMethod === 'DELETE') {
      const items = a.items
        .filter((i) => i.id !== found.id)
        .map((i, index) => ({ ...i, position: index + 1 }));
      update(a, { items });
      return { matched: true, data: undefined };
    }
    const changed = { ...found, maxMark: Number(body.maxMark) };
    update(a, { items: a.items.map((i) => (i.id === found.id ? changed : i)) });
    return { matched: true, data: changed };
  }

  // --- Replacement of a published assessment (feature 006 story 5, Sprint 3) ---

  const replacementMatch = pathname.match(/^\/assessments\/([^/]+)\/replacement$/);
  if (replacementMatch && upperMethod === 'POST') {
    const original = findAssessment(replacementMatch[1]);
    if (classRef(original.classId)?.status === 'closed') {
      refuse(
        'assessments_class_closed',
        'The class is closed. Nothing new can be published in it.',
      );
    }
    if (original.status !== 'published') {
      refuse('assessment_not_published', 'Only a published assessment can be replaced.');
    }
    if (original.replacedByAssessmentId) {
      refuse('uq_assessments_replaces', 'This assessment already has a replacement.');
    }
    const newAssessmentId = newId('as');
    const kept = original.items.filter((i) => i.version.status === 'approved');
    const skippedItems = original.items
      .filter((i) => i.version.status !== 'approved')
      .map((i) => ({
        position: i.position,
        topic: i.question.topic,
        versionNo: i.version.versionNo,
      }));
    const replacement: StoredAssessment = {
      ...original,
      id: newAssessmentId,
      status: 'draft',
      replacesAssessmentId: original.id,
      replacedByAssessmentId: null,
      publishedAt: null,
      publishedBy: null,
      createdBy: actor,
      createdAt: now(),
      updatedAt: now(),
      items: kept.map((i, index) => ({
        ...i,
        id: `${newAssessmentId}-item-${index + 1}`,
        position: index + 1,
      })),
    };
    assessments = [
      ...assessments.map((x) =>
        x.id === original.id ? { ...x, replacedByAssessmentId: newAssessmentId } : x,
      ),
      replacement,
    ];
    return { matched: true, data: { assessment: detail(replacement), skippedItems } };
  }

  // --- Publication and cancellation ---

  const actionMatch = pathname.match(
    /^\/assessments\/([^/]+)\/(publish|cancel|approval-requests|withdraw-from-approval|return-to-draft|exam-window)$/,
  );
  if (actionMatch) {
    const a = findAssessment(actionMatch[1]);
    const action = actionMatch[2];

    if (action === 'publish' && upperMethod === 'POST') {
      if (a.status !== 'draft' && a.status !== 'approved') {
        refuse('assessments_status_transition', NOT_IN_STATE);
      }
      if (!a.openAt || !a.closeAt || !a.durationMinutes) {
        refuse(
          'ck_assessments_publish_ready',
          'The assessment needs an opening time, a closing time and a duration.',
        );
      }
      if (a.items.length === 0) {
        refuse('assessments_have_items', 'The assessment needs at least one question.');
      }
      if (isExam(a) && a.status !== 'approved') {
        refuse(
          'assessments_need_approval',
          'A midterm or final exam must be approved by the lead lecturer before it is published.',
        );
      }
      if (isExam(a) && !a.examWindow) {
        refuse(
          'ck_assessments_exam_window',
          'The exam window has not been recorded by an administrator.',
        );
      }
      return update(a, { status: 'published', publishedBy: actor, publishedAt: now() });
    }

    if (action === 'cancel' && upperMethod === 'POST') {
      if (a.status === 'pending_approval' || a.status === 'cancelled') {
        refuse('assessments_status_transition', NOT_IN_STATE);
      }
      return update(a, { status: 'cancelled' });
    }

    // --- Approval of midterm and final exams ---

    if (action === 'approval-requests' && upperMethod === 'POST') {
      if (!isExam(a)) {
        refuse(
          'assessment_approvals_exam_only',
          'Only midterm and final exams are submitted for approval. This assessment can be published directly.',
        );
      }
      if (a.status === 'pending_approval') {
        refuse('uq_assessment_approvals_pending', 'This exam is already waiting for approval.');
      }
      if (a.status !== 'draft') {
        refuse('assessments_status_transition', NOT_IN_STATE);
      }
      if (a.items.length === 0) {
        refuse('assessments_have_items', 'The assessment needs at least one question.');
      }
      if (!a.openAt || !a.closeAt || !a.durationMinutes) {
        refuse(
          'ck_assessments_publish_ready',
          'The assessment needs an opening time, a closing time and a duration.',
        );
      }
      // After a withdrawal the undecided request is used again (plan D6).
      let request = approvals.find((r) => r.assessmentId === a.id && r.status === 'pending');
      if (!request) {
        request = {
          id: newId('approval'),
          assessmentId: a.id,
          requestedBy: actor,
          requestedAt: now(),
          status: 'pending',
          decidedBy: null,
          decidedAt: null,
          decisionNote: null,
        };
        approvals = [...approvals, request];
      }
      update(a, { status: 'pending_approval' });
      return { matched: true, data: approvalView(request) };
    }

    if (action === 'withdraw-from-approval' && upperMethod === 'POST') {
      if (a.status !== 'pending_approval') {
        refuse('assessments_status_transition', NOT_IN_STATE);
      }
      return update(a, { status: 'draft' });
    }

    if (action === 'return-to-draft' && upperMethod === 'POST') {
      if (a.status !== 'approved') {
        refuse('assessments_status_transition', NOT_IN_STATE);
      }
      return update(a, { status: 'draft' });
    }

    // --- Exam window (Admin) ---

    if (action === 'exam-window' && upperMethod === 'PUT') {
      if (!isExam(a)) {
        refuse('exam_window_exam_only', 'Only a midterm or final exam has an exam window.');
      }
      if (a.status === 'published' || a.status === 'cancelled') {
        refuse('exam_window_locked', 'The window of a published or cancelled exam is fixed.');
      }
      const startsAt = String(body.startsAt);
      const endsAt = String(body.endsAt);
      if (!timesInside(a.openAt, a.closeAt, startsAt, endsAt)) {
        refuse('ck_assessments_in_window', IN_WINDOW);
      }
      const { data } = update(a, { examWindow: { startsAt, endsAt, recordedBy: actor } });
      return { matched: true, data: windowRow(data) };
    }
  }

  if (pathname === '/assessment-approvals' && upperMethod === 'GET') {
    const status = searchParams.get('status') ?? 'pending';
    const list = approvals
      .map(approvalView)
      .filter((r) => !r.withdrawn && (status === 'all' || r.status === status))
      .sort((x, y) => y.requestedAt.localeCompare(x.requestedAt));
    return { matched: true, data: list, meta: { total: list.length, page: 1, limit: 100 } };
  }

  const decisionMatch = pathname.match(/^\/assessment-approvals\/([^/]+)\/decision$/);
  if (decisionMatch && upperMethod === 'POST') {
    const request = approvals.find((r) => r.id === decisionMatch[1]);
    if (!request) {
      throw new ApiError(403, 'not_allowed', 'You are not allowed to do this.');
    }
    if (request.status !== 'pending') {
      refuse('assessment_approvals_final', 'This request has already been decided.');
    }
    const a = findAssessment(request.assessmentId);
    if (a.status !== 'pending_approval') {
      refuse('assessment_approvals_state', 'The exam is not waiting for approval.');
    }
    const approved = body.decision === 'approved';
    const note = typeof body.note === 'string' ? body.note.trim() : '';
    if (!approved && !note) {
      throw new ApiError(400, 'validation_failed', 'Enter the reason for the rejection.');
    }
    const decided: StoredApproval = {
      ...request,
      status: approved ? 'approved' : 'rejected',
      decidedBy: actor,
      decidedAt: now(),
      decisionNote: note || null,
    };
    approvals = approvals.map((r) => (r.id === decided.id ? decided : r));
    update(a, { status: approved ? 'approved' : 'draft' });
    return { matched: true, data: approvalView(decided) };
  }

  const windowsMatch = pathname.match(/^\/classes\/([^/]+)\/exam-windows$/);
  if (windowsMatch && upperMethod === 'GET') {
    const rows = assessments
      .filter((a) => a.classId === windowsMatch[1] && isExam(a) && a.status !== 'cancelled')
      .map(windowRow);
    return { matched: true, data: rows };
  }

  return { matched: false };
}
