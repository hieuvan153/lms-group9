import { Injectable } from '@nestjs/common';
import { notAllowed, ruleRefused } from '../common/api-error.js';
import type { Page } from '../common/pagination.js';
import type { Prisma } from '../generated/prisma/client.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { ClassPolicy, type PolicyUser } from '../policy/class-policy.service.js';
import { DbClock } from '../prisma/db-clock.js';
import { RULE_MESSAGES } from '../prisma/rule-messages.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { DecideReviewDto } from './dto/decide-review.dto.js';
import type { ListReviewRequestsDto } from './dto/list-review-requests.dto.js';
import type { RequestReviewDto } from './dto/request-review.dto.js';
import { lockAssessmentResults } from './result-locks.js';
import { ResultCorrectionService } from './result-correction.service.js';
import { reviewDeadline } from './review-window.js';
import {
  reviewRequestInclude,
  toReviewRequest,
  type ReviewRequestRow,
} from './review-request-views.js';
import type { ResultsActor } from './results.service.js';

/** Transaction limit of a decision: an acceptance may wait for the results lock behind a regrading. */
const DECISION_TRANSACTION_MS = 30_000;

const CANCELLED_ASSESSMENT = 'This assessment was cancelled. A review cannot be requested.';
const WINDOW_CLOSED =
  'The review period of 7 days after the first publication of the result has ended.';
const ATTEMPT_CANCELLED =
  'The attempt was cancelled. Its result does not count and is not corrected.';

/** Requests for a review of a result and their decisions (feature 010, plan.md D2 to D4). */
@Injectable()
export class ReviewRequestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly classes: ClassPolicy,
    private readonly clock: DbClock,
    private readonly notifications: NotificationsService,
    private readonly corrections: ResultCorrectionService,
  ) {}

  /** The earliest publication of a result of the attempt: the start of the review period (D3). */
  private async firstPublishedAt(
    db: Pick<Prisma.TransactionClient, 'results'>,
    attemptId: string,
  ): Promise<Date | null> {
    const { _min } = await db.results.aggregate({
      where: { attempt_id: attemptId, published_at: { not: null } },
      _min: { published_at: true },
    });
    return _min.published_at;
  }

  /** The student files a request for the whole result or one question (plan.md D3). */
  async requestReview(attemptId: string, dto: RequestReviewDto, student: PolicyUser) {
    return this.prisma.transaction(async (tx) => {
      // Ownership and a published version in one query: a foreign, unknown or unpublished
      // attempt is answered the same way.
      const [owned] = await tx.$queryRaw<{ assessment_id: string }[]>`
        SELECT t.assessment_id
          FROM v_published_results pr
          JOIN attempts t ON t.id = pr.attempt_id
          JOIN enrollments e ON e.id = t.enrollment_id
         WHERE t.id = ${attemptId}::uuid AND e.student_id = ${student.id}::uuid`;
      if (!owned) throw notAllowed();

      const [assessment] = await tx.$queryRaw<{ status: string; class_id: string }[]>`
        SELECT status::text AS status, class_id FROM assessments
         WHERE id = ${owned.assessment_id}::uuid FOR SHARE`;
      if (assessment.status !== 'published') {
        throw ruleRefused('assessment_not_published', CANCELLED_ASSESSMENT);
      }

      const firstPublishedAt = await this.firstPublishedAt(tx, attemptId);
      if (!firstPublishedAt || (await this.clock.now(tx)) >= reviewDeadline(firstPublishedAt)) {
        throw ruleRefused('review_window_closed', WINDOW_CLOSED);
      }

      const responsible = await tx.teaching_assignments.findFirst({
        where: { class_id: assessment.class_id, teaching_role: 'responsible', valid_to: null },
        select: { lecturer_id: true },
      });
      // The database refuses a duplicate, a cancelled attempt and a question of another assessment.
      const { id } = await tx.review_requests.create({
        data: {
          attempt_id: attemptId,
          assessment_item_id: dto.assessmentItemId ?? null,
          reason: dto.reason,
          assigned_to: responsible?.lecturer_id ?? null,
        },
        select: { id: true },
      });
      const row = await tx.review_requests.findUniqueOrThrow({
        where: { id },
        include: reviewRequestInclude,
      });
      return toReviewRequest(row, { withStudent: false });
    });
  }

  /** The period, the state of the assessment and the requests of one attempt (plan.md D3). */
  async listForAttempt(attemptId: string, user: PolicyUser) {
    const attempt = await this.prisma.attempts.findUnique({
      where: { id: attemptId },
      select: {
        assessments: { select: { class_id: true, status: true } },
        enrollments: { select: { student_id: true } },
      },
    });
    if (!attempt) throw notAllowed();
    const isOwner = user.roles.includes('STUDENT') && attempt.enrollments.student_id === user.id;
    if (!isOwner) await this.requireLecturer(attempt.assessments.class_id, user);

    // A result that was never published has no period: the same answer for everyone.
    const firstPublishedAt = await this.firstPublishedAt(this.prisma, attemptId);
    if (!firstPublishedAt) throw notAllowed();
    const deadline = reviewDeadline(firstPublishedAt);
    const rows = await this.prisma.review_requests.findMany({
      where: { attempt_id: attemptId },
      include: reviewRequestInclude,
      orderBy: [{ submitted_at: 'desc' }, { id: 'desc' }],
    });
    return {
      reviewDeadline: deadline.toISOString(),
      windowOpen: (await this.clock.now()) < deadline,
      assessmentCancelled: attempt.assessments.status === 'cancelled',
      requests: rows.map((row) => toReviewRequest(row, { withStudent: !isOwner })),
    };
  }

  /** The requests of the class, newest first, for its responsible and supporting lecturers. */
  async listForClass(
    classId: string,
    actor: PolicyUser,
    query: Pick<ListReviewRequestsDto, 'status' | 'page' | 'limit'>,
  ): Promise<Page<ReturnType<typeof toReviewRequest>>> {
    await this.requireLecturer(classId, actor);
    const where: Prisma.review_requestsWhereInput = {
      attempts: { assessments: { class_id: classId } },
      ...(query.status ? { status: query.status } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.review_requests.findMany({
        where,
        include: reviewRequestInclude,
        orderBy: [{ submitted_at: 'desc' }, { id: 'desc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.review_requests.count({ where }),
    ]);
    return {
      items: rows.map((row) => toReviewRequest(row, { withStudent: true })),
      total,
      page: query.page,
      limit: query.limit,
    };
  }

  /**
   * The responsible lecturer accepts or rejects a request (plan.md D4). An acceptance creates the
   * next result version through `ResultCorrectionService`, in the same transaction as the closing
   * of the request, the notification and the audit rows.
   */
  async decideReview(requestId: string, dto: DecideReviewDto, actor: ResultsActor) {
    const request = await this.prisma.review_requests.findUnique({
      where: { id: requestId },
      include: reviewRequestInclude,
    });
    if (!request) throw notAllowed();
    const classId = request.attempts.assessments.class_id;
    if (!(await this.classes.isResponsibleLecturer(actor, classId))) throw notAllowed();

    return this.prisma.$transaction((tx) => this.decideIn(tx, request, classId, dto, actor), {
      timeout: DECISION_TRANSACTION_MS,
    });
  }

  private async decideIn(
    tx: Prisma.TransactionClient,
    request: ReviewRequestRow,
    classId: string,
    dto: DecideReviewDto,
    actor: ResultsActor,
  ) {
    const attemptId = request.attempt_id;
    const assessment = request.attempts.assessments;
    // The class row first ("Lock order", step 1): a change of the responsible lecturer holds it,
    // so the check below sees the new lecturer or waits for this transaction.
    await tx.$queryRaw`SELECT id FROM classes WHERE id = ${classId}::uuid FOR SHARE`;
    if (!(await this.classes.isResponsibleLecturer(actor, classId, tx))) throw notAllowed();

    if (dto.decision === 'accepted') {
      await lockAssessmentResults(tx, assessment.id);
      // Read again under the lock: a cancellation that committed while this waited is seen.
      const [attempt] = await tx.$queryRaw<{ status: string }[]>`
        SELECT status::text AS status FROM attempts WHERE id = ${attemptId}::uuid FOR SHARE`;
      if (attempt?.status === 'cancelled') {
        throw ruleRefused('attempt_cancelled', ATTEMPT_CANCELLED);
      }
    }

    // The conditional update is what stops two decisions of one request at the same moment.
    const closed = await tx.review_requests.updateMany({
      where: { id: request.id, status: 'open' },
      data: { status: dto.decision, decided_by: actor.id, decision_note: dto.note },
    });
    if (closed.count === 0) {
      throw ruleRefused('review_requests_final', RULE_MESSAGES.review_requests_final);
    }

    const corrected =
      dto.decision === 'accepted'
        ? await this.corrections.correct(tx, {
            attemptId,
            changes: dto.itemMarks ?? [],
            baseVersionNo: dto.baseVersionNo,
            basis: 'review',
            reviewRequestId: request.id,
            reason: dto.note,
            actor,
            requireChange: true,
          })
        : undefined;

    await this.notifications.notify(
      tx,
      {
        eventType: 'review_decision',
        entityType: 'review_request',
        entityId: request.id,
        payload: {
          title: assessment.title,
          classId,
          attemptId,
          decision: dto.decision,
        },
        actorId: actor.id,
      },
      [request.attempts.enrollments.student_id],
    );
    await tx.audit_logs.create({
      data: {
        actor_id: actor.id,
        action: 'review_request.decide',
        entity_type: 'review_request',
        entity_id: request.id,
        old_data: { status: 'open' },
        new_data: {
          status: dto.decision,
          ...(corrected ? { result_id: corrected.created.id } : {}),
        },
        reason: dto.note,
        ip_address: actor.ip ?? null,
      },
    });

    const row = await tx.review_requests.findUniqueOrThrow({
      where: { id: request.id },
      include: reviewRequestInclude,
    });
    return toReviewRequest(row, { withStudent: true });
  }

  /** A lecturer of the class, responsible or supporting; everyone else is not allowed. */
  private async requireLecturer(classId: string, actor: PolicyUser) {
    const role = await this.classes.classRoleOf(actor, classId);
    if (role !== 'responsible' && role !== 'supporting') throw notAllowed();
  }
}
