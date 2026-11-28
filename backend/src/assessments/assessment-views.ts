/*
 * Rows → the shared objects of specs/006-assessment-setup/contracts/api.md. Marks are
 * `numeric` in the database and JSON numbers here; times are Date objects (ISO strings in JSON).
 */
import type { Prisma } from '../generated/prisma/client.js';
import type { ClassRole } from '../policy/class-policy.service.js';
import { questionVersionInclude, toQuestionVersion } from './question-views.js';

const person = { select: { id: true, full_name: true } } as const;
type PersonRow = { id: string; full_name: string } | null;

function toPerson(row: PersonRow) {
  return row ? { id: row.id, fullName: row.full_name } : null;
}

export interface Totals {
  itemCount: number;
  maxTotal: number;
}
const NO_ITEMS: Totals = { itemCount: 0, maxTotal: 0 };

/** `item_count` and `max_total` of `v_assessment_totals`; an assessment without items has no row. */
export async function totalsOf(
  db: Pick<Prisma.TransactionClient, '$queryRaw'>,
  assessmentIds: string[],
): Promise<Map<string, Totals>> {
  if (!assessmentIds.length) return new Map();
  const rows = await db.$queryRaw<
    { assessment_id: string; item_count: number; max_total: number }[]
  >`
    SELECT assessment_id, item_count::int AS item_count, max_total::float8 AS max_total
      FROM v_assessment_totals
     WHERE assessment_id = ANY(${assessmentIds}::uuid[])
  `;
  return new Map(
    rows.map((row) => [row.assessment_id, { itemCount: row.item_count, maxTotal: row.max_total }]),
  );
}

export const assessmentItemInclude = {
  question_versions: {
    include: { ...questionVersionInclude, questions: { select: { id: true, topic: true } } },
  },
} as const satisfies Prisma.assessment_itemsInclude;
type AssessmentItemRow = Prisma.assessment_itemsGetPayload<{
  include: typeof assessmentItemInclude;
}>;

/** The AssessmentItem object, with the full QuestionVersion of feature 005 (answer key included). */
export function toAssessmentItem(row: AssessmentItemRow) {
  const version = row.question_versions;
  return {
    id: row.id,
    position: row.position,
    maxMark: row.max_mark.toNumber(),
    question: {
      id: version.questions.id,
      topic: version.questions.topic,
      questionType: version.question_type,
    },
    version: toQuestionVersion(version),
  };
}

export const assessmentSummaryInclude = {
  other_assessments: { select: { id: true } },
} as const satisfies Prisma.assessmentsInclude;
type AssessmentSummaryRow = Prisma.assessmentsGetPayload<{
  include: typeof assessmentSummaryInclude;
}>;

export function toAssessmentSummary(row: AssessmentSummaryRow, totals: Totals = NO_ITEMS) {
  return {
    id: row.id,
    classId: row.class_id,
    title: row.title,
    kind: row.kind,
    purpose: row.purpose,
    status: row.status,
    openAt: row.open_at,
    closeAt: row.close_at,
    durationMinutes: row.duration_minutes,
    maxAttempts: row.max_attempts,
    scorePolicy: row.score_policy,
    itemCount: totals.itemCount,
    maxTotal: totals.maxTotal,
    replacesAssessmentId: row.replaces_assessment_id,
    replacedByAssessmentId: row.other_assessments?.id ?? null,
    publishedAt: row.published_at,
  };
}

export const approvalRequestInclude = {
  assessments: {
    select: {
      id: true,
      title: true,
      purpose: true,
      status: true,
      classes: {
        select: {
          id: true,
          class_code: true,
          courses: { select: { id: true, code: true, title: true } },
        },
      },
    },
  },
  users_assessment_approvals_requested_byTousers: person,
  users_assessment_approvals_decided_byTousers: person,
} as const satisfies Prisma.assessment_approvalsInclude;
export type ApprovalRequestRow = Prisma.assessment_approvalsGetPayload<{
  include: typeof approvalRequestInclude;
}>;

/**
 * The ApprovalRequest object. `withdrawn`: the request is still pending but its exam is no
 * longer waiting for approval (plan.md D6); the next submission uses it again.
 */
export function toApprovalRequest(row: ApprovalRequestRow) {
  const assessment = row.assessments;
  return {
    id: row.id,
    assessment: {
      id: assessment.id,
      title: assessment.title,
      purpose: assessment.purpose,
      class: { id: assessment.classes.id, classCode: assessment.classes.class_code },
      course: assessment.classes.courses,
    },
    requestedBy: toPerson(row.users_assessment_approvals_requested_byTousers),
    requestedAt: row.requested_at,
    status: row.status,
    withdrawn: row.status === 'pending' && assessment.status !== 'pending_approval',
    decidedBy: toPerson(row.users_assessment_approvals_decided_byTousers),
    decidedAt: row.decided_at,
    decisionNote: row.decision_note,
  };
}

export const assessmentDetailInclude = {
  ...assessmentSummaryInclude,
  users_assessments_created_byTousers: person,
  users_assessments_published_byTousers: person,
  users_assessments_window_recorded_byTousers: person,
  assessment_items: { include: assessmentItemInclude, orderBy: { position: 'asc' } },
} as const satisfies Prisma.assessmentsInclude;
export type AssessmentDetailRow = Prisma.assessmentsGetPayload<{
  include: typeof assessmentDetailInclude;
}>;

export interface DetailContext {
  totals?: Totals;
  /** Newest first. */
  approvals: ApprovalRequestRow[];
  myClassRole: Extract<ClassRole, 'responsible' | 'supporting'> | null;
  canDecideApproval: boolean;
}

function toExamWindow(row: AssessmentDetailRow) {
  if (!row.window_starts_at || !row.window_ends_at) return null;
  return {
    startsAt: row.window_starts_at,
    endsAt: row.window_ends_at,
    recordedBy: toPerson(row.users_assessments_window_recorded_byTousers),
  };
}

export function toAssessmentDetail(row: AssessmentDetailRow, context: DetailContext) {
  return {
    ...toAssessmentSummary(row, context.totals),
    instructions: row.instructions,
    examWindow: toExamWindow(row),
    createdBy: toPerson(row.users_assessments_created_byTousers),
    publishedBy: toPerson(row.users_assessments_published_byTousers),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    items: row.assessment_items.map(toAssessmentItem),
    approvals: context.approvals.map(toApprovalRequest),
    myClassRole: context.myClassRole,
    canDecideApproval: context.canDecideApproval,
  };
}

export const examWindowInclude = {
  users_assessments_window_recorded_byTousers: person,
} as const satisfies Prisma.assessmentsInclude;
type ExamWindowSource = Prisma.assessmentsGetPayload<{ include: typeof examWindowInclude }>;

/** The ExamWindowRow object of the Admin: no items, no questions (BR12). */
export function toExamWindowRow(row: ExamWindowSource) {
  return {
    assessmentId: row.id,
    title: row.title,
    purpose: row.purpose,
    status: row.status,
    openAt: row.open_at,
    closeAt: row.close_at,
    windowStartsAt: row.window_starts_at,
    windowEndsAt: row.window_ends_at,
    recordedBy: toPerson(row.users_assessments_window_recorded_byTousers),
  };
}
