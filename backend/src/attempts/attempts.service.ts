/*
 * Exam taking (specs/007-exam-taking/plan.md D2 to D6, D11 to D13)
 * ----------------------------------------------------------------
 * Every state change is one statement of `attempt-statements.ts` whose outcome the database
 * decides (rules R7 and R8, `uq_attempts_one_active`); this service adds no lock, no cache and
 * no time of its own. It checks only what the database does not know: whose attempt it is,
 * whether the caller may know the assessment exists, the conflict of interest of BR17, and
 * that the assessment of a running attempt was cancelled.
 */
import { Injectable } from '@nestjs/common';
import type { CurrentUser } from '../auth/current-user.js';
import { notAllowed, ruleRefused } from '../common/api-error.js';
import type { Page } from '../common/pagination.js';
import type { Prisma, assessment_status, enrollment_status } from '../generated/prisma/client.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { BankPolicy } from '../policy/bank-policy.service.js';
import { DbClock } from '../prisma/db-clock.js';
import { ruleIdOf } from '../prisma/db-error.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  cancelForCancelledAssessment,
  finalizeAttempt,
  finalizeOverdue,
  insertAttempt,
  replaceResponseOptions,
  upsertResponse,
  type FinalizedAttempt,
} from './attempt-statements.js';
import {
  buildAttemptView,
  buildConfirmation,
  readResponses,
  makeupUntil,
  studentAssessmentSelect,
  toStudentAssessment,
  type AttemptRow,
  type AttemptView,
  type StudentAssessment,
} from './attempt-views.js';
import type { ListMyAssessmentsDto } from './dto/list-my-assessments.dto.js';
import type { SaveResponseDto } from './dto/save-response.dto.js';
import type { SubmitAttemptDto } from './dto/submit-attempt.dto.js';

type Student = Pick<CurrentUser, 'id'>;

const DEADLINE_EXTENDED = 'The deadline of this attempt was extended. Keep working.';

/** An attempt of the caller, with the state of its assessment and the database time. */
interface OwnAttempt extends AttemptRow {
  enrollment_id: string;
  assessment_status: assessment_status;
  now: Date;
}

const attemptColumns = {
  id: true,
  assessment_id: true,
  attempt_no: true,
  status: true,
  started_at: true,
  deadline_at: true,
  finalized_at: true,
} as const satisfies Prisma.attemptsSelect;

@Injectable()
export class AttemptsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: DbClock,
    private readonly bankPolicy: BankPolicy,
    private readonly notifications: NotificationsService,
  ) {}

  /** Plan D3: resume the attempt in progress, or start the next one. */
  async startOrResume(
    assessmentId: string,
    student: Student,
  ): Promise<{ resumed: boolean } & AttemptView> {
    const { assessment, enrollmentId } = await this.visibleAssessment(assessmentId, student);
    if (assessment.status === 'published') {
      const running = await this.attemptInProgress(enrollmentId, assessmentId);
      if (running) return { resumed: true, ...(await this.viewOf(running)) };
    }
    if (await this.bankPolicy.hasGrantInCourse(student.id, assessment.classes.course_id)) {
      throw ruleRefused(
        'attempt_conflict_of_interest',
        'You hold a permission on a question bank of this course, so you cannot take its assessments.',
      );
    }

    let startedId: string;
    try {
      startedId = (await insertAttempt(this.prisma, enrollmentId, assessmentId)).id;
    } catch (error) {
      const rule = ruleIdOf(error);
      const parallel = rule === 'uq_attempts_one_active' || rule === 'uq_attempts_no';
      if (!parallel && rule !== 'attempts_limit') throw error;
      // A parallel start of the same student created the attempt (D3 step 5).
      const running = await this.attemptInProgress(enrollmentId, assessmentId);
      if (running) return { resumed: true, ...(await this.viewOf(running)) };
      if (parallel) throw ruleRefused('attempt_start_conflict', 'Please try again.');
      throw error;
    }
    // Read after S1: a time extension is applied by a trigger after the insert.
    const started = await this.prisma.attempts.findUniqueOrThrow({
      where: { id: startedId },
      select: attemptColumns,
    });
    return { resumed: false, ...(await this.viewOf(started)) };
  }

  /** The attempt in progress as AttemptView; any other state as AttemptConfirmation. */
  async get(attemptId: string, student: Student) {
    const attempt = await this.findOwnAttempt(attemptId, student);
    return attempt.status === 'in_progress'
      ? buildAttemptView(this.prisma, attempt, attempt.now)
      : buildConfirmation(this.prisma, attempt, attempt.now);
  }

  /**
   * Plan D4: S2 alone, outside any transaction. A revision that is not higher than the stored
   * one changes nothing and is answered with the stored answer (`applied: false`); the rules
   * of `responses_guard` (attempt closed, deadline passed, wrong item or option) answer 409.
   * A set of options (D12), and an unanswered save, run S2 with both answer columns NULL and,
   * only when S2 wrote the row, S6 in the same transaction; a refusal of S6 undoes S2.
   */
  async saveResponse(attemptId: string, itemId: string, dto: SaveResponseDto, student: Student) {
    // A finalized attempt is refused by responses_guard (responses_attempt_open), also when its
    // assessment was cancelled later. No database rule ties a running attempt to the state of
    // its assessment (plan D11): such an attempt is cancelled here and the save refused.
    const attempt = await this.readOwnAttempt(attemptId, student);
    if (attempt.status === 'in_progress' && attempt.assessment_status === 'cancelled') {
      await cancelForCancelledAssessment(this.prisma, attemptId);
      throw ruleRefused('attempt_assessment_cancelled', 'This assessment was cancelled.');
    }
    const answer = {
      selectedOptionId: dto.selectedOptionId ?? null,
      textAnswer: dto.textAnswer ?? null,
    };
    const unanswered = answer.selectedOptionId === null && answer.textAnswer === null;
    const optionIds = dto.selectedOptionIds ?? (unanswered ? [] : undefined);
    const saved = optionIds
      ? await this.prisma.transaction(async (tx) => {
          const row = await upsertResponse(tx, attemptId, itemId, answer, dto.revision);
          if (row) await replaceResponseOptions(tx, attemptId, itemId, optionIds);
          return row && { ...row, selected_option_ids: [...optionIds] };
        })
      : await upsertResponse(this.prisma, attemptId, itemId, answer, dto.revision);
    // S2 also locks and checks the assessment: cancellation may have committed after our read.
    if (!saved && attempt.status === 'in_progress') {
      const current = await this.readOwnAttempt(attemptId, student);
      if (current.assessment_status === 'cancelled') {
        await cancelForCancelledAssessment(this.prisma, attemptId);
        throw ruleRefused('attempt_assessment_cancelled', 'This assessment was cancelled.');
      }
    }
    // The stored answer, its options and the time of the read come from one statement.
    const [stored] = saved ? [] : await readResponses(this.prisma, attemptId, itemId);
    const current = saved ?? stored;
    return {
      itemId,
      applied: saved !== undefined,
      revision: current.revision,
      selectedOptionId: current.selected_option_id,
      textAnswer: current.text_answer,
      selectedOptionIds: 'selected_option_ids' in current ? current.selected_option_ids : [],
      savedAt: current.saved_at,
      deadlineAt: attempt.deadline_at,
      // The time of S2 itself when this request stored the answer, else of the read after it.
      serverNow: saved ? saved.saved_at : stored.now,
    };
  }

  /**
   * Plan D5: S3 and, when this request finalized the attempt, its notification in the same
   * transaction. Every later call returns the same confirmation and changes nothing. An attempt
   * of a cancelled assessment is cancelled by `findOwnAttempt` or S3, without a notification.
   */
  async submit(attemptId: string, student: Student, { automatic = false }: SubmitAttemptDto = {}) {
    await this.findOwnAttempt(attemptId, student);
    await this.prisma.transaction(async (tx) => {
      const finalized = await finalizeAttempt(tx, attemptId, { automatic });
      if (finalized) await this.afterFinalize(tx, [finalized], student.id);
    });
    const attempt = await this.findOwnAttempt(attemptId, student);
    // An automatic submission that found the deadline still ahead (an extension was recorded
    // after the screen last read it) changed nothing (feature 010 plan.md D8, T068).
    if (automatic && attempt.status === 'in_progress') {
      throw ruleRefused('deadline_extended', DEADLINE_EXTENDED);
    }
    return buildConfirmation(this.prisma, attempt, attempt.now);
  }

  /**
   * Plan D6: finalize every overdue attempt as `auto_submitted`, `limit` at a time, each batch
   * with its notifications in one transaction. Returns the number finalized.
   */
  async finalizeOverdueAttempts(limit = 200): Promise<number> {
    let total = 0;
    for (;;) {
      const count = await this.prisma.transaction(async (tx) => {
        const finalized = await finalizeOverdue(tx, limit);
        await this.afterFinalize(tx, finalized, null);
        return finalized.length;
      });
      total += count;
      if (count < limit) return total;
    }
  }

  /** Plan D11: S5 for all attempts in progress of cancelled assessments; no notification, no audit row. */
  async cancelAttemptsOfCancelledAssessments(): Promise<number> {
    return (await cancelForCancelledAssessment(this.prisma, null)).length;
  }

  /**
   * Published assessments of the classes in which the caller has an active enrollment, plus
   * those with an attempt in progress of the caller; never a cancelled one (plan D11, D13).
   */
  async listMyAssessments(
    student: Student,
    query: ListMyAssessmentsDto,
  ): Promise<Page<StudentAssessment>> {
    const where = {
      ...this.listedFor(student),
      ...(query.classId ? { class_id: query.classId } : {}),
    };
    const [total, rows] = await Promise.all([
      this.prisma.assessments.count({ where }),
      this.prisma.assessments.findMany({
        where,
        select: studentAssessmentSelect,
        orderBy: [{ open_at: 'asc' }, { id: 'asc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);
    const items = await this.toStudentAssessments(rows, student);
    return { items, total, page: query.page, limit: query.limit };
  }

  /** One assessment listed for the caller by the rule of `listMyAssessments`, else 403. */
  async getMyAssessment(assessmentId: string, student: Student): Promise<StudentAssessment> {
    const row = await this.prisma.assessments.findFirst({
      where: { id: assessmentId, ...this.listedFor(student) },
      select: studentAssessmentSelect,
    });
    if (!row) throw notAllowed();
    const [assessment] = await this.toStudentAssessments([row], student);
    return assessment;
  }

  /** Plan D2: the assessment exists, was published, and the caller has an enrollment in its class. */
  private async visibleAssessment(assessmentId: string, student: Student) {
    const assessment = await this.prisma.assessments.findFirst({
      where: { id: assessmentId, published_at: { not: null } },
      select: { id: true, status: true, class_id: true, classes: { select: { course_id: true } } },
    });
    const enrollment = assessment
      ? await this.prisma.enrollments.findFirst({
          where: { class_id: assessment.class_id, student_id: student.id },
          select: { id: true },
        })
      : null;
    if (!assessment || !enrollment) throw notAllowed();
    return { assessment, enrollmentId: enrollment.id };
  }

  private attemptInProgress(enrollmentId: string, assessmentId: string) {
    return this.prisma.attempts.findFirst({
      where: { enrollment_id: enrollmentId, assessment_id: assessmentId, status: 'in_progress' },
      select: attemptColumns,
    });
  }

  private async viewOf(attempt: AttemptRow) {
    return buildAttemptView(this.prisma, attempt, await this.clock.now());
  }

  /**
   * Plan D2 and D11: the caller's attempt (any enrollment status), else 403. An attempt in
   * progress whose assessment was cancelled is cancelled here (S5) and read again.
   */
  private async findOwnAttempt(attemptId: string, student: Student): Promise<OwnAttempt> {
    const attempt = await this.readOwnAttempt(attemptId, student);
    if (attempt.status !== 'in_progress' || attempt.assessment_status !== 'cancelled') {
      return attempt;
    }
    await cancelForCancelledAssessment(this.prisma, attemptId);
    return this.readOwnAttempt(attemptId, student);
  }

  private async readOwnAttempt(attemptId: string, student: Student): Promise<OwnAttempt> {
    const [attempt] = await this.prisma.$queryRaw<OwnAttempt[]>`
      SELECT t.id, t.assessment_id, t.enrollment_id, t.attempt_no, t.status, t.started_at,
             t.deadline_at, t.finalized_at, a.status AS assessment_status,
             statement_timestamp() AS now
        FROM attempts t
        JOIN enrollments e ON e.id = t.enrollment_id
        JOIN assessments a ON a.id = t.assessment_id
       WHERE t.id = ${attemptId}::uuid AND e.student_id = ${student.id}::uuid`;
    if (!attempt) throw notAllowed();
    return attempt;
  }

  /**
   * Plan D6, for attempts that this transaction finalized as `submitted` or `auto_submitted`:
   * the `submission_confirmed` notification for the student and, when the enrollment is no
   * longer active (BR23, decision C15), the audit row and a notification to the responsible
   * lecturer of the class.
   */
  private async afterFinalize(
    tx: Prisma.TransactionClient,
    finalized: readonly FinalizedAttempt[],
    actorId: string | null,
  ) {
    if (!finalized.length) return;
    const { details, responsible } = await this.finalizationContext(tx, finalized);
    for (const attempt of finalized) {
      const { enrollments, assessments } = details.find(({ id }) => id === attempt.id)!;
      const context = {
        title: assessments.title,
        classId: assessments.class_id,
        assessmentId: attempt.assessment_id,
      };
      await this.notifications.notify(
        tx,
        {
          eventType: 'submission_confirmed',
          entityType: 'attempt',
          entityId: attempt.id,
          payload: {
            ...context,
            submittedAt: attempt.finalized_at.toISOString(),
            automatic: attempt.status === 'auto_submitted',
          },
          actorId,
        },
        [enrollments.student_id],
      );
      if (enrollments.status === 'active') continue;
      const lecturer = responsible.find(({ class_id }) => class_id === assessments.class_id);
      await this.recordInactiveEnrollment(tx, attempt, context, enrollments, lecturer?.lecturer_id);
    }
  }

  /** The student, enrollment status and assessment of each attempt, and the responsible lecturers. */
  private async finalizationContext(
    tx: Prisma.TransactionClient,
    finalized: readonly FinalizedAttempt[],
  ) {
    const details = await tx.attempts.findMany({
      where: { id: { in: finalized.map(({ id }) => id) } },
      select: {
        id: true,
        enrollments: { select: { student_id: true, status: true } },
        assessments: { select: { title: true, class_id: true } },
      },
    });
    const responsible = await tx.teaching_assignments.findMany({
      where: {
        class_id: { in: details.map(({ assessments }) => assessments.class_id) },
        teaching_role: 'responsible',
        valid_to: null,
      },
      select: { class_id: true, lecturer_id: true },
    });
    return { details, responsible };
  }

  /**
   * BR23 (decision C15): the audit row and, when the class has a responsible lecturer, a
   * notification to that lecturer, for an attempt finalized while its enrollment was not active.
   */
  private async recordInactiveEnrollment(
    tx: Prisma.TransactionClient,
    attempt: FinalizedAttempt,
    context: { title: string; classId: string; assessmentId: string },
    enrollment: { student_id: string; status: enrollment_status },
    lecturerId: string | undefined,
  ) {
    await tx.audit_logs.create({
      data: {
        actor_id: null,
        action: 'attempt.finalized_enrollment_inactive',
        entity_type: 'attempt',
        entity_id: attempt.id,
        new_data: {
          enrollment_id: attempt.enrollment_id,
          enrollment_status: enrollment.status,
          assessment_id: attempt.assessment_id,
          attempt_status: attempt.status,
        },
      },
    });
    if (!lecturerId) return;
    await this.notifications.notify(
      tx,
      {
        eventType: 'assessment_change',
        entityType: 'attempt',
        entityId: attempt.id,
        payload: {
          change: 'enrollment_changed_during_attempt',
          ...context,
          studentId: enrollment.student_id,
          attemptNo: attempt.attempt_no,
          enrollmentStatus: enrollment.status,
        },
        actorId: null,
      },
      [lecturerId],
    );
  }

  private listedFor(student: Student): Prisma.assessmentsWhereInput {
    return {
      status: 'published',
      OR: [
        { classes: { enrollments: { some: { student_id: student.id, status: 'active' } } } },
        {
          attempts: { some: { status: 'in_progress', enrollments: { student_id: student.id } } },
        },
      ],
    };
  }

  /** The caller's attempts and extra-attempt exceptions on the rows, one query each. */
  private async toStudentAssessments(
    rows: Prisma.assessmentsGetPayload<{ select: typeof studentAssessmentSelect }>[],
    student: Student,
  ) {
    const assessmentIds = rows.map(({ id }) => id);
    const [attempts, extras, now] = await Promise.all([
      this.prisma.attempts.findMany({
        where: { assessment_id: { in: assessmentIds }, enrollments: { student_id: student.id } },
        select: {
          id: true,
          assessment_id: true,
          attempt_no: true,
          status: true,
          deadline_at: true,
          finalized_at: true,
        },
      }),
      this.prisma.assessment_exceptions.findMany({
        where: {
          assessment_id: { in: assessmentIds },
          exception_type: 'extra_attempt',
          enrollments: { student_id: student.id },
        },
        select: { assessment_id: true, effective_from: true, effective_until: true },
      }),
      this.clock.now(),
    ]);
    return rows.map((row) => {
      const own = extras.filter((extra) => extra.assessment_id === row.id);
      return toStudentAssessment(
        row,
        attempts.filter((attempt) => attempt.assessment_id === row.id),
        own.length,
        now,
        makeupUntil(own, now),
      );
    });
  }
}
