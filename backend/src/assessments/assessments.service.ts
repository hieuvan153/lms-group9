import { Injectable } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { ApiError, notAllowed, notFound, ruleRefused } from '../common/api-error.js';
import type { assessments, Prisma } from '../generated/prisma/client.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { AssessmentPolicy } from '../policy/assessment-policy.service.js';
import { BankPolicy } from '../policy/bank-policy.service.js';
import { ClassPolicy, type ClassRole, type PolicyUser } from '../policy/class-policy.service.js';
import { DbClock } from '../prisma/db-clock.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RULE_MESSAGES } from '../prisma/rule-messages.js';
import {
  approvalRequestInclude,
  assessmentDetailInclude,
  assessmentItemInclude,
  assessmentSummaryInclude,
  examWindowInclude,
  toAssessmentDetail,
  toAssessmentItem,
  toAssessmentSummary,
  toExamWindowRow,
  totalsOf,
} from './assessment-views.js';
import type { CreateAssessmentDto } from './dto/create-assessment.dto.js';
import { settingsErrors } from './dto/create-assessment.dto.js';
import type { ListAssessmentsDto } from './dto/list-assessments.dto.js';
import type { RecordExamWindowDto } from './dto/record-exam-window.dto.js';
import type { UpdateAssessmentDto } from './dto/update-assessment.dto.js';

export interface AssessmentActor extends PolicyUser {
  ip?: string | null;
}

export type LecturerRole = Extract<ClassRole, 'responsible' | 'supporting'>;
const isLecturerRole = (role: ClassRole | null): role is LecturerRole =>
  role === 'responsible' || role === 'supporting';
const isExam = (purpose: string) => purpose === 'midterm' || purpose === 'final';

/** Codes raised by the application (plan.md "Errors raised by the application"). */
const MESSAGES = {
  assessment_not_draft: 'Only a draft can be changed. This assessment is no longer a draft.',
  assessment_items_changed: 'The questions of this assessment have changed. Reload and try again.',
  question_archived: 'This question is archived and can no longer be added to an assessment.',
  exam_window_exam_only: 'Only a midterm or final exam has an exam window.',
  exam_window_locked: 'The exam window of a published or cancelled exam cannot be changed.',
  assessment_not_published: 'Only a published assessment can be replaced.',
} as const;

/** The reason written on the original that the publication of its replacement cancels (FR-031). */
const REPLACED_REASON = 'Replaced by a corrected assessment';

export const refuse = (code: keyof typeof MESSAGES) => ruleRefused(code, MESSAGES[code]);
/** 409 with the id and message of a database rule that the service checks first. */
export const refuseRule = (ruleId: string) => ruleRefused(ruleId, RULE_MESSAGES[ruleId]);

/** One `audit_logs` row of plan.md D12, in the transaction of the change. */
export function auditAssessment(
  tx: Prisma.TransactionClient,
  actor: AssessmentActor,
  action: string,
  assessmentId: string,
  change: { old_data?: object; new_data?: object; reason?: string | null },
) {
  return tx.audit_logs.create({
    data: {
      actor_id: actor.id,
      action,
      entity_type: 'assessment',
      entity_id: assessmentId,
      ip_address: actor.ip ?? null,
      ...change,
    },
  });
}

type LockedSettings = Pick<
  assessments,
  'status' | 'kind' | 'purpose' | 'open_at' | 'close_at' | 'max_attempts' | 'score_policy'
>;

const time = (value: string | null | undefined) =>
  value === undefined ? undefined : value === null ? null : new Date(value);

/** The columns of the settings present in a request; absent ones stay `undefined`. */
function settingsData(dto: UpdateAssessmentDto) {
  return {
    title: dto.title,
    instructions: dto.instructions === undefined ? undefined : dto.instructions || null,
    kind: dto.kind,
    purpose: dto.purpose,
    open_at: time(dto.openAt),
    close_at: time(dto.closeAt),
    duration_minutes: dto.durationMinutes,
    max_attempts: dto.maxAttempts,
    score_policy: dto.scorePolicy,
  };
}

/** `AssessmentsService` of plan.md D1 and D3 to D9. */
@Injectable()
export class AssessmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: DbClock,
    private readonly classes: ClassPolicy,
    private readonly banks: BankPolicy,
    private readonly leads: AssessmentPolicy,
    private readonly notifications: NotificationsService,
  ) {}

  /** The class lecturer's role; 403 for anyone else, also for an unknown assessment. */
  async lecturerAccess(assessmentId: string, user: PolicyUser) {
    const row = await this.prisma.assessments.findUnique({
      where: { id: assessmentId },
      select: { class_id: true },
    });
    const role = row ? await this.classes.classRoleOf(user, row.class_id) : null;
    if (!row || !isLecturerRole(role)) throw notAllowed();
    return { classId: row.class_id, role };
  }

  async responsibleAccess(assessmentId: string, user: PolicyUser) {
    const access = await this.lecturerAccess(assessmentId, user);
    if (access.role !== 'responsible') throw notAllowed();
    return access;
  }

  /** AssessmentDetail with items, totals, approval requests and the caller's rights. */
  async detail(assessmentId: string, user: PolicyUser, myClassRole: LecturerRole | null) {
    const row = await this.prisma.assessments.findUniqueOrThrow({
      where: { id: assessmentId },
      include: assessmentDetailInclude,
    });
    const [totals, approvals, lead] = await Promise.all([
      totalsOf(this.prisma, [assessmentId]),
      this.prisma.assessment_approvals.findMany({
        where: { assessment_id: assessmentId },
        include: approvalRequestInclude,
        orderBy: [{ requested_at: 'desc' }, { id: 'desc' }],
      }),
      this.leads.isLeadLecturerOfClass(user, row.class_id),
    ]);
    return toAssessmentDetail(row, {
      totals: totals.get(assessmentId),
      approvals,
      myClassRole,
      canDecideApproval: lead && row.status === 'pending_approval',
    });
  }

  async createDraft(classId: string, dto: CreateAssessmentDto, actor: AssessmentActor) {
    const role = await this.classes.classRoleOf(actor, classId);
    if (!isLecturerRole(role)) throw notAllowed();
    const { status } = await this.prisma.classes.findUniqueOrThrow({
      where: { id: classId },
      select: { status: true },
    });
    if (status === 'closed') throw refuseRule('assessments_class_closed');
    const { id } = await this.prisma.assessments.create({
      data: {
        class_id: classId,
        title: dto.title,
        instructions: dto.instructions || null,
        kind: dto.kind,
        purpose: dto.purpose,
        open_at: time(dto.openAt) ?? null,
        close_at: time(dto.closeAt) ?? null,
        duration_minutes: dto.durationMinutes ?? null,
        max_attempts: dto.maxAttempts,
        score_policy: dto.scorePolicy,
        created_by: actor.id,
      },
      select: { id: true },
    });
    return this.detail(id, actor, role);
  }

  async listForClass(classId: string, user: PolicyUser, query: ListAssessmentsDto) {
    if (!isLecturerRole(await this.classes.classRoleOf(user, classId))) throw notAllowed();
    const { status, page, limit } = query;
    const where = { class_id: classId, status };
    const [rows, total] = await Promise.all([
      this.prisma.assessments.findMany({
        where,
        include: assessmentSummaryInclude,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.assessments.count({ where }),
    ]);
    const totals = await totalsOf(
      this.prisma,
      rows.map(({ id }) => id),
    );
    const items = rows.map((row) => toAssessmentSummary(row, totals.get(row.id)));
    return { items, total, page, limit };
  }

  /**
   * Lecturers of the class read every assessment; the lead lecturer reads a midterm or final
   * exam that was submitted at least once (AC-006-US3-14). Everyone else gets 403.
   */
  async get(assessmentId: string, user: PolicyUser) {
    const row = await this.prisma.assessments.findUnique({
      where: { id: assessmentId },
      select: { class_id: true, purpose: true },
    });
    if (!row) throw notAllowed();
    const role = await this.classes.classRoleOf(user, row.class_id);
    if (isLecturerRole(role)) return this.detail(assessmentId, user, role);
    const submitted =
      isExam(row.purpose) &&
      (await this.prisma.assessment_approvals.count({ where: { assessment_id: assessmentId } })) >
        0;
    if (submitted && (await this.leads.isLeadLecturerOfClass(user, row.class_id))) {
      return this.detail(assessmentId, user, null);
    }
    throw notAllowed();
  }

  /**
   * The rules of the settings are checked on the stored row merged with the request, under the
   * row lock, so that two changes at the same moment are checked one after the other; the
   * update is conditional on the draft state, which also freezes the columns the database
   * leaves open after publication (plan.md D3, Complexity Tracking).
   */
  async updateDraft(assessmentId: string, dto: UpdateAssessmentDto, actor: AssessmentActor) {
    const { role } = await this.lecturerAccess(assessmentId, actor);
    const data = settingsData(dto);
    const now = await this.clock.now();
    await this.prisma.transaction(async (tx) => {
      const [row] = await tx.$queryRaw<LockedSettings[]>`
        SELECT status, kind, purpose, open_at, close_at, max_attempts, score_policy
          FROM assessments WHERE id = ${assessmentId}::uuid FOR UPDATE`;
      if (row.status !== 'draft') throw refuse('assessment_not_draft');
      const errors = settingsErrors({
        kind: data.kind ?? row.kind,
        purpose: data.purpose ?? row.purpose,
        openAt: data.open_at === undefined ? row.open_at : data.open_at,
        closeAt: data.close_at === undefined ? row.close_at : data.close_at,
        maxAttempts: data.max_attempts ?? row.max_attempts,
        scorePolicy: data.score_policy ?? row.score_policy,
      });
      if (errors.length) throw new ApiError(400, 'validation_failed', errors.join(' '));
      const { count } = await tx.assessments.updateMany({
        where: { id: assessmentId, status: 'draft' },
        data: { ...data, updated_at: now },
      });
      if (count === 0) throw refuse('assessment_not_draft');
    });
    return this.detail(assessmentId, actor, role);
  }

  /**
   * The bank permission is checked here; "approved version of this course", "question once",
   * "draft only" and "position free" are decided by the database (plan.md D4).
   */
  async addItem(
    assessmentId: string,
    input: { questionVersionId: string; maxMark: number },
    actor: PolicyUser,
  ) {
    await this.lecturerAccess(assessmentId, actor);
    const version = await this.prisma.question_versions.findUnique({
      where: { id: input.questionVersionId },
      select: { question_id: true, questions: { select: { bank_id: true, archived_at: true } } },
    });
    if (!version) throw notAllowed();
    await this.banks.require(actor, version.questions.bank_id, 'use');
    if (version.questions.archived_at) throw refuse('question_archived');
    const { _max } = await this.prisma.assessment_items.aggregate({
      where: { assessment_id: assessmentId },
      _max: { position: true },
    });
    const row = await this.prisma.assessment_items.create({
      data: {
        assessment_id: assessmentId,
        question_id: version.question_id,
        question_version_id: input.questionVersionId,
        position: (_max.position ?? 0) + 1,
        max_mark: input.maxMark,
      },
      include: assessmentItemInclude,
    });
    return toAssessmentItem(row);
  }

  async updateItem(assessmentId: string, itemId: string, maxMark: number, actor: PolicyUser) {
    await this.lecturerAccess(assessmentId, actor);
    if (!isUUID(itemId)) throw notFound();
    const { count } = await this.prisma.assessment_items.updateMany({
      where: { id: itemId, assessment_id: assessmentId },
      data: { max_mark: maxMark },
    });
    if (count === 0) throw notFound();
    const row = await this.prisma.assessment_items.findUniqueOrThrow({
      where: { id: itemId },
      include: assessmentItemInclude,
    });
    return toAssessmentItem(row);
  }

  async removeItem(assessmentId: string, itemId: string, actor: PolicyUser): Promise<void> {
    await this.lecturerAccess(assessmentId, actor);
    if (!isUUID(itemId)) throw notFound();
    const { count } = await this.prisma.assessment_items.deleteMany({
      where: { id: itemId, assessment_id: assessmentId },
    });
    if (count === 0) throw notFound();
  }

  /**
   * Two passes because `uq_assessment_items_position` is checked row by row: every position
   * first moves above the highest one in use, then the request's order gets 1..n. The rows
   * are locked in id order so that two reorders wait for each other (plan.md D4).
   */
  async reorderItems(assessmentId: string, itemIds: string[], actor: PolicyUser) {
    await this.lecturerAccess(assessmentId, actor);
    await this.prisma.transaction(async (tx) => {
      const rows = await tx.$queryRaw<{ id: string; position: number }[]>`
        SELECT id, position FROM assessment_items
         WHERE assessment_id = ${assessmentId}::uuid ORDER BY id FOR UPDATE
      `;
      const current = new Set(rows.map(({ id }) => id));
      if (rows.length !== itemIds.length || !itemIds.every((id) => current.has(id))) {
        throw refuse('assessment_items_changed');
      }
      const highest = Math.max(...rows.map(({ position }) => position));
      await tx.$executeRaw`
        UPDATE assessment_items SET position = position + ${highest}::smallint
         WHERE assessment_id = ${assessmentId}::uuid
      `;
      await tx.$executeRaw`
        UPDATE assessment_items i SET position = v.ord
          FROM unnest(${itemIds}::uuid[]) WITH ORDINALITY AS v(id, ord)
         WHERE i.id = v.id AND i.assessment_id = ${assessmentId}::uuid
      `;
    });
    const rows = await this.prisma.assessment_items.findMany({
      where: { assessment_id: assessmentId },
      include: assessmentItemInclude,
      orderBy: { position: 'asc' },
    });
    return rows.map(toAssessmentItem);
  }

  /**
   * D5 step 3: the published original of a replacement becomes `cancelled`. The audit row is
   * written only when the update changed it; an original that was already cancelled is left
   * as it is. No notification: the publication of the replacement carries `replacesAssessmentId`.
   */
  private async cancelReplaced(
    tx: Prisma.TransactionClient,
    originalId: string,
    actor: AssessmentActor,
    now: Date,
  ) {
    const { count } = await tx.assessments.updateMany({
      where: { id: originalId, status: 'published' },
      data: { status: 'cancelled', updated_at: now },
    });
    if (count === 0) return;
    await auditAssessment(tx, actor, 'assessment.cancel', originalId, {
      old_data: { status: 'published' },
      new_data: { status: 'cancelled' },
      reason: REPLACED_REASON,
    });
  }

  /**
   * D8: a new draft that copies the settings and the items of a published assessment. An item
   * whose version is no longer approved is not copied and is listed in `skippedItems`; an item
   * whose question was archived since is copied. The original is untouched until the
   * replacement is published.
   */
  async replace(assessmentId: string, actor: AssessmentActor) {
    const { classId } = await this.responsibleAccess(assessmentId, actor);
    const { newId, skippedItems } = await this.prisma.transaction(async (tx) => {
      const [klass] = await tx.$queryRaw<{ status: string }[]>`
        SELECT status::text AS status FROM classes WHERE id = ${classId}::uuid FOR SHARE`;
      if (!klass || !(await this.classes.isResponsibleLecturer(actor, classId, tx))) {
        throw notAllowed();
      }
      if (klass.status === 'closed') throw refuseRule('assessments_class_closed');
      await tx.$queryRaw`SELECT id FROM assessments WHERE id = ${assessmentId}::uuid FOR SHARE`;
      const original = await tx.assessments.findUniqueOrThrow({ where: { id: assessmentId } });
      if (original.status !== 'published') throw refuse('assessment_not_published');
      const { id } = await tx.assessments.create({
        data: {
          class_id: original.class_id,
          title: original.title,
          instructions: original.instructions,
          kind: original.kind,
          purpose: original.purpose,
          open_at: original.open_at,
          close_at: original.close_at,
          duration_minutes: original.duration_minutes,
          max_attempts: original.max_attempts,
          score_policy: original.score_policy,
          window_starts_at: original.window_starts_at,
          window_ends_at: original.window_ends_at,
          window_recorded_by: original.window_recorded_by,
          replaces_assessment_id: original.id,
          created_by: actor.id,
        },
        select: { id: true },
      });
      await tx.$executeRaw`
        INSERT INTO assessment_items (assessment_id, question_id, question_version_id, position, max_mark)
        SELECT ${id}::uuid, i.question_id, i.question_version_id, i.position, i.max_mark
          FROM assessment_items i
          JOIN question_versions v ON v.id = i.question_version_id
         WHERE i.assessment_id = ${assessmentId}::uuid AND v.status = 'approved'`;
      const skipped = await tx.$queryRaw<
        { position: number; topic: string | null; version_no: number }[]
      >`
        SELECT i.position, q.topic, v.version_no
          FROM assessment_items i
          JOIN question_versions v ON v.id = i.question_version_id
          JOIN questions q ON q.id = i.question_id
         WHERE i.assessment_id = ${assessmentId}::uuid AND v.status <> 'approved'
         ORDER BY i.position`;
      await auditAssessment(tx, actor, 'assessment.replace', assessmentId, {
        new_data: { replacement_id: id },
      });
      return {
        newId: id,
        skippedItems: skipped.map((row) => ({
          position: row.position,
          topic: row.topic,
          versionNo: row.version_no,
        })),
      };
    });
    return { assessment: await this.detail(newId, actor, 'responsible'), skippedItems };
  }

  /** The students with an active enrollment in the class (plan.md D5 step 4, D9). */
  private async activeStudents(tx: Prisma.TransactionClient, classId: string) {
    const rows = await tx.enrollments.findMany({
      where: { class_id: classId, status: 'active' },
      select: { student_id: true },
    });
    return rows.map(({ student_id }) => student_id);
  }

  /**
   * One conditional update; the database refuses with the rule that fails and sets
   * `published_at` (plan.md D5). The original of a replacement is cancelled in the same
   * transaction (step 3, `cancelReplaced`).
   */
  async publish(assessmentId: string, actor: AssessmentActor) {
    await this.responsibleAccess(assessmentId, actor);
    const now = await this.clock.now();
    await this.prisma.transaction(async (tx) => {
      const row = await tx.assessments.findUniqueOrThrow({ where: { id: assessmentId } });
      const { count } = await tx.assessments.updateMany({
        where: { id: assessmentId, status: { in: ['draft', 'approved'] } },
        data: { status: 'published', published_by: actor.id, updated_at: now },
      });
      if (count === 0) {
        throw refuseRule(
          row.status === 'pending_approval'
            ? 'assessments_need_approval'
            : 'assessments_status_transition',
        );
      }
      if (row.replaces_assessment_id) {
        await this.cancelReplaced(tx, row.replaces_assessment_id, actor, now);
      }
      await this.notifications.notify(
        tx,
        {
          eventType: 'assessment_change',
          entityType: 'assessment',
          entityId: assessmentId,
          payload: {
            change: 'published',
            title: row.title,
            classId: row.class_id,
            openAt: row.open_at?.toISOString() ?? null,
            closeAt: row.close_at?.toISOString() ?? null,
            replacesAssessmentId: row.replaces_assessment_id,
          },
          actorId: actor.id,
        },
        await this.activeStudents(tx, row.class_id),
      );
      await auditAssessment(tx, actor, 'assessment.publish', assessmentId, {
        old_data: { status: row.status },
        new_data: { status: 'published' },
      });
    });
    return this.detail(assessmentId, actor, 'responsible');
  }

  /** Admin only (route); no items or questions are read (BR12, plan.md D7). */
  async listExamWindows(classId: string) {
    const klass = await this.prisma.classes.findUnique({
      where: { id: classId },
      select: { id: true },
    });
    if (!klass) throw notFound();
    const rows = await this.prisma.assessments.findMany({
      where: {
        class_id: classId,
        purpose: { in: ['midterm', 'final'] },
        status: { not: 'cancelled' },
      },
      include: examWindowInclude,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    });
    return rows.map(toExamWindowRow);
  }

  /** `ck_assessments_in_window` refuses a window that does not contain the scheduled times. */
  async recordExamWindow(assessmentId: string, dto: RecordExamWindowDto, actor: AssessmentActor) {
    const startsAt = new Date(dto.startsAt);
    const endsAt = new Date(dto.endsAt);
    const now = await this.clock.now();
    await this.prisma.transaction(async (tx) => {
      // Locked, so that the audit row names the window this change replaces.
      const [row] = await tx.$queryRaw<
        Pick<assessments, 'status' | 'purpose' | 'window_starts_at' | 'window_ends_at'>[]
      >`
        SELECT status, purpose, window_starts_at, window_ends_at
          FROM assessments WHERE id = ${assessmentId}::uuid FOR UPDATE`;
      if (!row) throw notFound();
      if (!isExam(row.purpose)) throw refuse('exam_window_exam_only');
      if (row.status === 'published' || row.status === 'cancelled') {
        throw refuse('exam_window_locked');
      }
      const { count } = await tx.assessments.updateMany({
        where: { id: assessmentId, status: { in: ['draft', 'pending_approval', 'approved'] } },
        data: {
          window_starts_at: startsAt,
          window_ends_at: endsAt,
          window_recorded_by: actor.id,
          updated_at: now,
        },
      });
      if (count === 0) throw refuse('exam_window_locked');
      await auditAssessment(tx, actor, 'assessment.exam_window', assessmentId, {
        old_data: {
          window_starts_at: row.window_starts_at?.toISOString() ?? null,
          window_ends_at: row.window_ends_at?.toISOString() ?? null,
        },
        new_data: {
          window_starts_at: startsAt.toISOString(),
          window_ends_at: endsAt.toISOString(),
        },
      });
    });
    return toExamWindowRow(
      await this.prisma.assessments.findUniqueOrThrow({
        where: { id: assessmentId },
        include: examWindowInclude,
      }),
    );
  }

  /**
   * Never refused because of attempts in progress: feature 007 acts on the state `cancelled`
   * (plan.md D9). Students are notified only when the assessment was published.
   */
  async cancel(assessmentId: string, reason: string, actor: AssessmentActor) {
    await this.responsibleAccess(assessmentId, actor);
    const now = await this.clock.now();
    await this.prisma.transaction(async (tx) => {
      const row = await tx.assessments.findUniqueOrThrow({ where: { id: assessmentId } });
      const cancellable = ['draft', 'approved', 'published'].includes(row.status);
      const { count } = cancellable
        ? await tx.assessments.updateMany({
            where: { id: assessmentId, status: row.status },
            data: { status: 'cancelled', updated_at: now },
          })
        : { count: 0 };
      if (count === 0) throw refuseRule('assessments_status_transition');
      await auditAssessment(tx, actor, 'assessment.cancel', assessmentId, {
        old_data: { status: row.status },
        new_data: { status: 'cancelled' },
        reason,
      });
      if (row.status === 'published') {
        await this.notifications.notify(
          tx,
          {
            eventType: 'assessment_change',
            entityType: 'assessment',
            entityId: assessmentId,
            payload: { change: 'cancelled', title: row.title, classId: row.class_id },
            actorId: actor.id,
          },
          await this.activeStudents(tx, row.class_id),
        );
      }
    });
    return this.detail(assessmentId, actor, 'responsible');
  }
}
