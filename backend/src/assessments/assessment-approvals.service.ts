import { Injectable } from '@nestjs/common';
import { notAllowed } from '../common/api-error.js';
import type { assessment_purpose, assessment_status, Prisma } from '../generated/prisma/client.js';
import { AssessmentPolicy } from '../policy/assessment-policy.service.js';
import type { PolicyUser } from '../policy/class-policy.service.js';
import { DbClock } from '../prisma/db-clock.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { approvalRequestInclude, toApprovalRequest } from './assessment-views.js';
import {
  type AssessmentActor,
  AssessmentsService,
  auditAssessment,
  refuseRule,
} from './assessments.service.js';
import type { Decision } from './dto/decide-approval.dto.js';
import type { ListApprovalsDto } from './dto/list-approvals.dto.js';

const isExam = (purpose: assessment_purpose) => purpose === 'midterm' || purpose === 'final';
const FINAL_STATES: readonly assessment_status[] = ['approved', 'published', 'cancelled'];

/**
 * `AssessmentApprovalsService` of plan.md D1 and D6: submit, withdraw, decide, return to draft
 * and the list of the lead lecturer. Each state change is one conditional statement in one
 * transaction; the database keeps the order of requests and decisions.
 */
@Injectable()
export class AssessmentApprovalsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: DbClock,
    private readonly leads: AssessmentPolicy,
    private readonly assessments: AssessmentsService,
  ) {}

  private async request(approvalId: string) {
    const row = await this.prisma.assessment_approvals.findUniqueOrThrow({
      where: { id: approvalId },
      include: approvalRequestInclude,
    });
    return toApprovalRequest(row);
  }

  /**
   * The assessment row is locked first, so that two submissions at the same moment queue
   * instead of deadlocking on the unique index. After a withdrawal the pending request of the
   * earlier submission is used again (plan.md D6).
   */
  async submitForApproval(assessmentId: string, actor: AssessmentActor) {
    await this.assessments.lecturerAccess(assessmentId, actor);
    const schedule = await this.prisma.assessments.findUniqueOrThrow({
      where: { id: assessmentId },
      select: { open_at: true, close_at: true, duration_minutes: true },
    });
    if (!schedule.open_at || !schedule.close_at || schedule.duration_minutes === null) {
      throw refuseRule('ck_assessments_publish_ready');
    }
    const now = await this.clock.now();
    const approvalId = await this.prisma.transaction(async (tx) => {
      const [row] = await tx.$queryRaw<
        { status: assessment_status; purpose: assessment_purpose }[]
      >`SELECT status, purpose FROM assessments WHERE id = ${assessmentId}::uuid FOR UPDATE`;
      if (FINAL_STATES.includes(row.status)) throw refuseRule('assessments_status_transition');
      const pending = await tx.assessment_approvals.findFirst({
        where: { assessment_id: assessmentId, status: 'pending' },
        select: { id: true },
      });
      if (pending && row.status === 'pending_approval') {
        throw refuseRule('uq_assessment_approvals_pending');
      }
      if (pending && !isExam(row.purpose)) throw refuseRule('assessment_approvals_exam_only');
      const id =
        pending?.id ??
        (
          await tx.assessment_approvals.create({
            data: { assessment_id: assessmentId, requested_by: actor.id },
            select: { id: true },
          })
        ).id;
      const { count } = await tx.assessments.updateMany({
        where: { id: assessmentId, status: 'draft' },
        data: { status: 'pending_approval', updated_at: now },
      });
      if (count === 0) throw refuseRule('assessments_status_transition');
      await auditAssessment(tx, actor, 'assessment.submit_for_approval', assessmentId, {
        new_data: pending ? { approval_id: id, resubmitted: true } : { approval_id: id },
      });
      return id;
    });
    return this.request(approvalId);
  }

  /** The request row is not written: it stays pending and is used by the next submission. */
  async withdraw(assessmentId: string, actor: AssessmentActor) {
    const { role } = await this.assessments.lecturerAccess(assessmentId, actor);
    const now = await this.clock.now();
    await this.prisma.transaction(async (tx) => {
      const { count } = await tx.assessments.updateMany({
        where: { id: assessmentId, status: 'pending_approval' },
        data: { status: 'draft', updated_at: now },
      });
      if (count === 0) throw refuseRule('assessments_status_transition');
      const request = await tx.assessment_approvals.findFirstOrThrow({
        where: { assessment_id: assessmentId, status: 'pending' },
        select: { id: true },
      });
      await auditAssessment(tx, actor, 'assessment.withdraw_from_approval', assessmentId, {
        old_data: { status: 'pending_approval' },
        new_data: { status: 'draft', approval_id: request.id },
      });
    });
    return this.assessments.detail(assessmentId, actor, role);
  }

  async returnToDraft(assessmentId: string, actor: AssessmentActor) {
    const { role } = await this.assessments.lecturerAccess(assessmentId, actor);
    const now = await this.clock.now();
    await this.prisma.transaction(async (tx) => {
      const { count } = await tx.assessments.updateMany({
        where: { id: assessmentId, status: 'approved' },
        data: { status: 'draft', updated_at: now },
      });
      if (count === 0) throw refuseRule('assessments_status_transition');
      await auditAssessment(tx, actor, 'assessment.return_to_draft', assessmentId, {
        old_data: { status: 'approved' },
        new_data: { status: 'draft' },
      });
    });
    return this.assessments.detail(assessmentId, actor, role);
  }

  /**
   * The request is decided first: the database accepts a decision only while the exam is
   * pending, and the state `approved` only when the newest request is approved.
   */
  async decide(
    approvalId: string,
    decision: Decision,
    note: string | null | undefined,
    actor: AssessmentActor,
  ) {
    const request = await this.prisma.assessment_approvals.findUnique({
      where: { id: approvalId },
      select: { assessment_id: true, assessments: { select: { class_id: true } } },
    });
    if (!request || !(await this.leads.isLeadLecturerOfClass(actor, request.assessments.class_id)))
      throw notAllowed();
    const decisionNote = note || null;
    const now = await this.clock.now();
    await this.prisma.transaction(async (tx) => {
      const decided = await tx.$executeRaw`
        UPDATE assessment_approvals
           SET status = ${decision}::approval_status, decided_by = ${actor.id}::uuid,
               decided_at = statement_timestamp(), decision_note = ${decisionNote}
         WHERE id = ${approvalId}::uuid AND status = 'pending'`;
      if (decided === 0) throw refuseRule('assessment_approvals_final');
      const { count } = await tx.assessments.updateMany({
        where: { id: request.assessment_id, status: 'pending_approval' },
        data: { status: decision === 'approved' ? 'approved' : 'draft', updated_at: now },
      });
      if (count === 0) throw refuseRule('assessment_approvals_state');
      const action = decision === 'approved' ? 'assessment.approve' : 'assessment.reject';
      await auditAssessment(tx, actor, action, request.assessment_id, {
        new_data: { approval_id: approvalId, status: decision },
        reason: decisionNote,
      });
    });
    return this.request(approvalId);
  }

  /** Requests of the subject groups the caller leads; a withdrawn request is never listed. */
  async listForLead(user: PolicyUser, query: ListApprovalsDto) {
    const { status, page, limit } = query;
    const departments = await this.leads.ledDepartmentIds(user);
    if (!departments.length) return { items: [], total: 0, page, limit };
    const where: Prisma.assessment_approvalsWhereInput = {
      AND: [
        { assessments: { classes: { courses: { department_id: { in: departments } } } } },
        { OR: [{ status: { not: 'pending' } }, { assessments: { status: 'pending_approval' } }] },
        status === 'all' ? {} : { status },
      ],
    };
    const [rows, total] = await Promise.all([
      this.prisma.assessment_approvals.findMany({
        where,
        include: approvalRequestInclude,
        orderBy: [{ requested_at: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.assessment_approvals.count({ where }),
    ]);
    return { items: rows.map(toApprovalRequest), total, page, limit };
  }
}
