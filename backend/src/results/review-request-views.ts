import type { Prisma } from '../generated/prisma/client.js';

/** What a `ReviewRequest` of contracts/api.md is read with. */
export const reviewRequestInclude = {
  attempts: {
    select: {
      id: true,
      attempt_no: true,
      assessments: { select: { id: true, title: true, class_id: true, status: true } },
      enrollments: {
        select: {
          student_id: true,
          student_profiles: {
            select: { user_id: true, student_code: true, users: { select: { full_name: true } } },
          },
        },
      },
    },
  },
  assessment_items: { select: { id: true, position: true } },
  users_review_requests_decided_byTousers: { select: { id: true, full_name: true } },
  results: { select: { version_no: true }, orderBy: { version_no: 'asc' as const }, take: 1 },
} satisfies Prisma.review_requestsInclude;

export type ReviewRequestRow = Prisma.review_requestsGetPayload<{
  include: typeof reviewRequestInclude;
}>;

/** The `ReviewRequest` of contracts/api.md; `student` is present for lecturers only. */
export function toReviewRequest(row: ReviewRequestRow, options: { withStudent: boolean }) {
  const student = row.attempts.enrollments.student_profiles;
  const decider = row.users_review_requests_decided_byTousers;
  return {
    id: row.id,
    attemptId: row.attempt_id,
    attemptNo: row.attempts.attempt_no,
    assessment: { id: row.attempts.assessments.id, title: row.attempts.assessments.title },
    ...(options.withStudent
      ? {
          student: {
            id: student.user_id,
            studentCode: student.student_code,
            fullName: student.users.full_name,
          },
        }
      : {}),
    item: row.assessment_items
      ? { assessmentItemId: row.assessment_items.id, position: row.assessment_items.position }
      : null,
    reason: row.reason,
    status: row.status,
    submittedAt: row.submitted_at.toISOString(),
    closedAt: row.closed_at?.toISOString() ?? null,
    decidedBy: decider ? { id: decider.id, fullName: decider.full_name } : null,
    decisionNote: row.decision_note,
    resultingVersionNo: row.results[0]?.version_no ?? null,
  };
}
