import { Injectable } from '@nestjs/common';
import type { CurrentUser } from '../auth/current-user.js';
import { notAllowed, ruleRefused } from '../common/api-error.js';
import type { Page } from '../common/pagination.js';
import type { Prisma } from '../generated/prisma/client.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { ClassPolicy } from '../policy/class-policy.service.js';
import { DbClock } from '../prisma/db-clock.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RULE_MESSAGES } from '../prisma/rule-messages.js';
import type { ListExceptionsDto } from './dto/list-exceptions.dto.js';
import type { RecordExceptionDto } from './dto/record-exception.dto.js';

type Actor = Pick<CurrentUser, 'id' | 'roles'> & { ip?: string | null };

const NOT_PUBLISHED = 'Exceptions can be recorded only for a published assessment.';
const CLASS_CLOSED = 'The class is closed. It is read-only.';
const NOT_IN_CLASS = 'No student with this code is enrolled in the class.';
const WINDOW_REQUIRED = 'The assessment is closed. An extra attempt needs its own time window.';
const WINDOW_PAST = 'The time window of this extra attempt has already ended.';

const exceptionInclude = {
  users: { select: { id: true, full_name: true } },
  enrollments: {
    select: {
      student_id: true,
      student_profiles: {
        select: { user_id: true, student_code: true, users: { select: { full_name: true } } },
      },
    },
  },
  exception_attempts: {
    select: {
      attempts: {
        select: { id: true, attempt_no: true, status: true, deadline_at: true },
      },
    },
  },
} satisfies Prisma.assessment_exceptionsInclude;
type ExceptionRow = Prisma.assessment_exceptionsGetPayload<{ include: typeof exceptionInclude }>;

/** The `AssessmentException` of contracts/api.md. */
function toException(row: ExceptionRow) {
  const student = row.enrollments.student_profiles;
  const attempt = row.exception_attempts?.attempts;
  return {
    id: row.id,
    type: row.exception_type,
    student: {
      id: student.user_id,
      studentCode: student.student_code,
      fullName: student.users.full_name,
    },
    reason: row.reason,
    extraMinutes: row.extra_minutes,
    scorePolicy: row.score_policy,
    effectiveFrom: row.effective_from?.toISOString() ?? null,
    effectiveUntil: row.effective_until?.toISOString() ?? null,
    attempt: attempt
      ? {
          id: attempt.id,
          attemptNo: attempt.attempt_no,
          status: attempt.status,
          deadlineAt: attempt.deadline_at.toISOString(),
        }
      : null,
    approvedBy: { id: row.users.id, fullName: row.users.full_name },
    approvedAt: row.approved_at.toISOString(),
  };
}

/** What `record` found before it took a lock. */
interface Target {
  classId: string;
  title: string;
  enrollmentId: string | null;
}

/**
 * Exceptions for one student (feature 010, plan.md D8): time extension, extra attempt and
 * cancellation. The service inserts the exception and its link to an attempt; the database
 * triggers apply the effect (deadline, status, attempt limit), never this code.
 */
@Injectable()
export class ExceptionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly classes: ClassPolicy,
    private readonly clock: DbClock,
    private readonly notifications: NotificationsService,
  ) {}

  /** The exceptions of an assessment, newest first, for its lecturers. */
  async listForAssessment(
    assessmentId: string,
    actor: Actor,
    query: Pick<ListExceptionsDto, 'page' | 'limit'>,
  ): Promise<Page<ReturnType<typeof toException>>> {
    const assessment = await this.prisma.assessments.findUnique({
      where: { id: assessmentId },
      select: { class_id: true },
    });
    const role = assessment ? await this.classes.classRoleOf(actor, assessment.class_id) : null;
    if (role !== 'responsible' && role !== 'supporting') throw notAllowed();

    const where = { assessment_id: assessmentId };
    const [rows, total] = await Promise.all([
      this.prisma.assessment_exceptions.findMany({
        where,
        include: exceptionInclude,
        orderBy: [{ approved_at: 'desc' }, { id: 'desc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.assessment_exceptions.count({ where }),
    ]);
    return { items: rows.map(toException), total, page: query.page, limit: query.limit };
  }

  async record(assessmentId: string, dto: RecordExceptionDto, actor: Actor) {
    const target = await this.findTarget(assessmentId, dto, actor);
    const id = await this.prisma.transaction((tx) =>
      this.recordIn(tx, assessmentId, target, dto, actor),
    );
    const row = await this.prisma.assessment_exceptions.findUniqueOrThrow({
      where: { id },
      include: exceptionInclude,
    });
    return toException(row);
  }

  /**
   * Plan.md D8 step 1, without a lock: the assessment and the early 403, and the enrollment of
   * the student (of the attempt for a cancellation, by student code otherwise, any status).
   */
  private async findTarget(
    assessmentId: string,
    dto: RecordExceptionDto,
    actor: Actor,
  ): Promise<Target> {
    const assessment = await this.prisma.assessments.findUnique({
      where: { id: assessmentId },
      select: { class_id: true, title: true },
    });
    if (!assessment || !(await this.classes.isResponsibleLecturer(actor, assessment.class_id))) {
      throw notAllowed();
    }
    const base = { classId: assessment.class_id, title: assessment.title };
    if (dto.type === 'cancellation') {
      const attempt = await this.prisma.attempts.findUnique({
        where: { id: dto.attemptId },
        select: { assessment_id: true, enrollment_id: true },
      });
      if (!attempt || attempt.assessment_id !== assessmentId) throw notAllowed();
      return { ...base, enrollmentId: attempt.enrollment_id };
    }
    const enrollment = await this.prisma.enrollments.findFirst({
      where: { class_id: assessment.class_id, student_profiles: { student_code: dto.studentCode } },
      select: { id: true },
    });
    return { ...base, enrollmentId: enrollment?.id ?? null };
  }

  private async recordIn(
    tx: Prisma.TransactionClient,
    assessmentId: string,
    target: Target,
    dto: RecordExceptionDto,
    actor: Actor,
  ): Promise<string> {
    // The locks in the order of "Lock order": enrollment, class, assessment (steps 0, 1, 2).
    if (target.enrollmentId) {
      await tx.$queryRaw`
        SELECT id FROM enrollments WHERE id = ${target.enrollmentId}::uuid FOR NO KEY UPDATE`;
    }
    const [klass] = await tx.$queryRaw<{ status: string }[]>`
      SELECT status::text AS status FROM classes WHERE id = ${target.classId}::uuid FOR SHARE`;
    // The check that decides: a change of the responsible lecturer holds the class row.
    if (!(await this.classes.isResponsibleLecturer(actor, target.classId, tx))) throw notAllowed();
    const [assessment] = await tx.$queryRaw<
      { status: string; kind: string; close_at: Date | null; answers_released_at: Date | null }[]
    >`
      SELECT status::text AS status, kind::text AS kind, close_at, answers_released_at
        FROM assessments WHERE id = ${assessmentId}::uuid FOR SHARE`;

    if (assessment.status !== 'published') {
      throw ruleRefused('assessment_not_published', NOT_PUBLISHED);
    }
    if (klass.status === 'closed' && dto.type !== 'cancellation') {
      throw ruleRefused('class_closed', CLASS_CLOSED);
    }
    if (!target.enrollmentId) throw ruleRefused('student_not_in_class', NOT_IN_CLASS);

    const now = await this.clock.now(tx);
    if (dto.type === 'extra_attempt') this.checkExtraAttempt(assessment, dto, now);

    const exception = await tx.assessment_exceptions.create({
      data: {
        assessment_id: assessmentId,
        enrollment_id: target.enrollmentId,
        exception_type: dto.type,
        reason: dto.reason,
        extra_minutes: dto.extraMinutes ?? null,
        score_policy: dto.scorePolicy ?? null,
        effective_from: dto.effectiveFrom ? new Date(dto.effectiveFrom) : null,
        effective_until: dto.effectiveUntil ? new Date(dto.effectiveUntil) : null,
        approved_by: actor.id,
        approved_at: now,
      },
      select: { id: true },
    });

    const attemptId = await this.linkedAttempt(tx, assessmentId, target.enrollmentId, dto);
    if (attemptId) {
      await tx.exception_attempts.create({
        data: { exception_id: exception.id, attempt_id: attemptId },
      });
    }
    await this.report(tx, exception.id, assessmentId, target, dto, attemptId, actor);
    return exception.id;
  }

  /** The rules of the service for an extra attempt (plan.md D8 step 3). */
  private checkExtraAttempt(
    assessment: { kind: string; close_at: Date | null; answers_released_at: Date | null },
    dto: RecordExceptionDto,
    now: Date,
  ) {
    if (assessment.kind === 'assessed' && assessment.answers_released_at) {
      throw ruleRefused('attempts_answers_released', RULE_MESSAGES.attempts_answers_released);
    }
    if (!dto.effectiveUntil) {
      if (assessment.close_at && now >= assessment.close_at) {
        throw ruleRefused('makeup_window_required', WINDOW_REQUIRED);
      }
    } else if (new Date(dto.effectiveUntil) <= now) {
      throw ruleRefused('makeup_window_past', WINDOW_PAST);
    }
  }

  /**
   * The attempt the exception is linked to (plan.md D8 step 5): the attempt in progress of a
   * time extension, locked `FOR UPDATE` so that a submission at the same moment is waited for
   * (an attempt it finalized is no longer found); the named attempt of a cancellation or of a
   * replacement; none for an extra attempt that replaces nothing.
   */
  private async linkedAttempt(
    tx: Prisma.TransactionClient,
    assessmentId: string,
    enrollmentId: string,
    dto: RecordExceptionDto,
  ): Promise<string | null> {
    if (dto.type !== 'time_extension') return dto.attemptId ?? null;
    const [running] = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM attempts
       WHERE enrollment_id = ${enrollmentId}::uuid AND assessment_id = ${assessmentId}::uuid
         AND status = 'in_progress'
         FOR UPDATE`;
    return running?.id ?? null;
  }

  /** The notification of the student and the audit row (plan.md D8 steps 6 and 7). */
  private async report(
    tx: Prisma.TransactionClient,
    exceptionId: string,
    assessmentId: string,
    target: Target,
    dto: RecordExceptionDto,
    attemptId: string | null,
    actor: Actor,
  ) {
    const enrollment = await tx.enrollments.findUniqueOrThrow({
      where: { id: target.enrollmentId! },
      select: { student_id: true },
    });
    await this.notifications.notify(
      tx,
      {
        eventType: 'exception_decision',
        entityType: 'assessment_exception',
        entityId: exceptionId,
        payload: {
          title: target.title,
          classId: target.classId,
          assessmentId,
          exceptionType: dto.type,
          ...(dto.extraMinutes !== undefined ? { extraMinutes: dto.extraMinutes } : {}),
          ...(dto.effectiveFrom ? { effectiveFrom: dto.effectiveFrom } : {}),
          ...(dto.effectiveUntil ? { effectiveUntil: dto.effectiveUntil } : {}),
        },
        actorId: actor.id,
      },
      [enrollment.student_id],
    );
    await tx.audit_logs.create({
      data: {
        actor_id: actor.id,
        action: 'assessment_exception.record',
        entity_type: 'assessment_exception',
        entity_id: exceptionId,
        new_data: {
          exception_type: dto.type,
          assessment_id: assessmentId,
          enrollment_id: target.enrollmentId,
          attempt_id: attemptId,
          extra_minutes: dto.extraMinutes ?? null,
          score_policy: dto.scorePolicy ?? null,
          effective_from: dto.effectiveFrom ?? null,
          effective_until: dto.effectiveUntil ?? null,
        },
        reason: dto.reason,
        ip_address: actor.ip ?? null,
      },
    });
  }
}
