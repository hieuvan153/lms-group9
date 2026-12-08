import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import { createAssessmentFixture } from '../../test/assessments/unit-fixture.js';
import { createApprovedExam } from '../../test/helpers/factories.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { AssessmentPolicy } from '../policy/assessment-policy.service.js';
import { BankPolicy } from '../policy/bank-policy.service.js';
import { ClassPolicy } from '../policy/class-policy.service.js';
import { DbClock } from '../prisma/db-clock.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AssessmentApprovalsService } from './assessment-approvals.service.js';
import { AssessmentsService } from './assessments.service.js';

type Fixture = Awaited<ReturnType<typeof createAssessmentFixture>>;

describe('AssessmentApprovalsService', () => {
  const prisma = new PrismaService(new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }));
  const clock = new DbClock(prisma);
  const leads = new AssessmentPolicy(prisma);
  const classes = new ClassPolicy(prisma, clock);
  const assessments = new AssessmentsService(
    prisma,
    clock,
    classes,
    new BankPolicy(prisma),
    leads,
    new NotificationsService(prisma, clock),
  );
  const service = new AssessmentApprovalsService(prisma, clock, leads, assessments);
  const pendingOnly = { status: 'pending' as const, page: 1, limit: 100 };
  let f: Fixture;

  beforeAll(async () => {
    await prisma.$connect();
    f = await createAssessmentFixture(prisma);
  });
  afterAll(() => prisma.$disconnect());

  const refused = (code: string, status = 409) => expect.objectContaining({ code, status });
  const statusOf = async (id: string) =>
    (await prisma.assessments.findUniqueOrThrow({ where: { id } })).status;
  const exam = (items = 1) => f.draft(items, { purpose: 'midterm' });
  const listedFor = async (user: typeof f.lead, status: 'pending' | 'all' = 'pending') =>
    (await service.listForLead(user, { ...pendingOnly, status })).items.map(({ id }) => id);

  describe('submitForApproval', () => {
    it('AC-006-US3-01 submit inserts a pending request, sets pending_approval and audits it', async () => {
      const draft = await exam();
      const request = await service.submitForApproval(draft.id, f.supporting);
      expect(request).toMatchObject({
        status: 'pending',
        withdrawn: false,
        requestedBy: { id: f.supporting.id },
        assessment: { id: draft.id },
      });
      await expect(statusOf(draft.id)).resolves.toBe('pending_approval');
      await expect(
        prisma.audit_logs.findMany({ where: { entity_id: draft.id } }),
      ).resolves.toMatchObject([
        { action: 'assessment.submit_for_approval', new_data: { approval_id: request.id } },
      ]);
    });

    it('AC-006-US3-08 no schedule → ck_assessments_publish_ready; no item → assessments_have_items', async () => {
      const unscheduled = await f.draft(1, { purpose: 'midterm', durationMinutes: null });
      await expect(service.submitForApproval(unscheduled.id, f.supporting)).rejects.toEqual(
        refused('ck_assessments_publish_ready'),
      );
      const empty = await exam(0);
      await expect(service.submitForApproval(empty.id, f.supporting)).rejects.toThrow(
        /assessments_have_items/,
      );
      await expect(statusOf(empty.id)).resolves.toBe('draft');
    });

    it('AC-006-US3-07 not an exam → assessment_approvals_exam_only', async () => {
      for (const quiz of [await f.draft(1), await f.draft(1, { durationMinutes: null })]) {
        await expect(service.submitForApproval(quiz.id, f.supporting)).rejects.toEqual(
          refused('assessment_approvals_exam_only'),
        );
      }
    });

    it('AC-006-US3-01 already pending → uq_assessment_approvals_pending; approved → assessments_status_transition', async () => {
      const draft = await exam();
      await service.submitForApproval(draft.id, f.supporting);
      await expect(service.submitForApproval(draft.id, f.responsible)).rejects.toEqual(
        refused('uq_assessment_approvals_pending'),
      );
      const approved = await createApprovedExam(prisma, {
        classId: f.klass.id,
        lecturerId: f.supporting.id,
        leaderId: f.lead.id,
      });
      await expect(service.submitForApproval(approved.id, f.supporting)).rejects.toEqual(
        refused('assessments_status_transition'),
      );
      for (const user of [f.lead, f.outsider, f.student, f.admin]) {
        await expect(service.submitForApproval(draft.id, user)).rejects.toEqual(
          refused('not_allowed', 403),
        );
      }
    });
  });

  describe('decide', () => {
    it('AC-006-US3-02 approve sets approved with the decider and audits it', async () => {
      const draft = await exam();
      const request = await service.submitForApproval(draft.id, f.supporting);
      const decided = await service.decide(request.id, 'approved', undefined, f.lead);
      expect(decided).toMatchObject({
        status: 'approved',
        decidedBy: { id: f.lead.id },
        decisionNote: null,
      });
      expect(decided.decidedAt).toBeInstanceOf(Date);
      await expect(statusOf(draft.id)).resolves.toBe('approved');
      await expect(
        prisma.audit_logs.count({ where: { entity_id: draft.id, action: 'assessment.approve' } }),
      ).resolves.toBe(1);
    });

    it('AC-006-US3-03 reject keeps the note and returns the exam to draft', async () => {
      const draft = await exam();
      const request = await service.submitForApproval(draft.id, f.supporting);
      await expect(
        service.decide(request.id, 'rejected', 'Too long', f.lead),
      ).resolves.toMatchObject({ status: 'rejected', decisionNote: 'Too long' });
      await expect(statusOf(draft.id)).resolves.toBe('draft');
      await expect(
        prisma.audit_logs.findFirstOrThrow({
          where: { entity_id: draft.id, action: 'assessment.reject' },
        }),
      ).resolves.toMatchObject({ reason: 'Too long' });
    });

    it('AC-006-US3-09 already decided → assessment_approvals_final', async () => {
      const draft = await exam();
      const request = await service.submitForApproval(draft.id, f.supporting);
      await service.decide(request.id, 'approved', undefined, f.lead);
      await expect(service.decide(request.id, 'rejected', 'No', f.lead)).rejects.toEqual(
        refused('assessment_approvals_final'),
      );
    });

    it('AC-006-US3-04 not the lead lecturer → 403, also for an unknown request', async () => {
      const draft = await exam();
      const request = await service.submitForApproval(draft.id, f.supporting);
      for (const user of [f.responsible, f.supporting, f.outsider, f.student, f.admin]) {
        await expect(service.decide(request.id, 'approved', undefined, user)).rejects.toEqual(
          refused('not_allowed', 403),
        );
      }
      await expect(service.decide(randomUUID(), 'approved', undefined, f.lead)).rejects.toEqual(
        refused('not_allowed', 403),
      );
    });
  });

  describe('returnToDraft, withdraw and listForLead', () => {
    it('AC-006-US3-06 return to draft; the old approval no longer counts after a new submission', async () => {
      const draft = await exam();
      const first = await service.submitForApproval(draft.id, f.supporting);
      await service.decide(first.id, 'approved', undefined, f.lead);
      await expect(service.returnToDraft(draft.id, f.supporting)).resolves.toMatchObject({
        status: 'draft',
      });
      await expect(service.returnToDraft(draft.id, f.supporting)).rejects.toEqual(
        refused('assessments_status_transition'),
      );
      const second = await service.submitForApproval(draft.id, f.responsible);
      expect(second.id).not.toBe(first.id);
      await expect(assessments.publish(draft.id, f.responsible)).rejects.toEqual(
        refused('assessments_need_approval'),
      );
    });

    it('AC-006-US3-10 withdraw: the exam is a draft, the request stays pending and is not listed (withdrawn request not listed)', async () => {
      const draft = await exam();
      const request = await service.submitForApproval(draft.id, f.supporting);
      await expect(listedFor(f.lead)).resolves.toContain(request.id);
      const detail = await service.withdraw(draft.id, f.responsible);
      expect(detail).toMatchObject({
        status: 'draft',
        approvals: [{ id: request.id, status: 'pending', withdrawn: true }],
      });
      await expect(
        prisma.audit_logs.findFirstOrThrow({
          where: { entity_id: draft.id, action: 'assessment.withdraw_from_approval' },
        }),
      ).resolves.toMatchObject({ new_data: { status: 'draft', approval_id: request.id } });
      await expect(listedFor(f.lead)).resolves.not.toContain(request.id);
      await expect(listedFor(f.lead, 'all')).resolves.not.toContain(request.id);
      await expect(service.decide(request.id, 'approved', undefined, f.lead)).rejects.toThrow(
        /assessment_approvals_state/,
      );
      const again = await service.submitForApproval(draft.id, f.supporting);
      expect(again).toMatchObject({ id: request.id, withdrawn: false });
      await expect(
        prisma.audit_logs.findMany({
          where: { entity_id: draft.id, action: 'assessment.submit_for_approval' },
          orderBy: { occurred_at: 'asc' },
        }),
      ).resolves.toMatchObject([
        { new_data: { approval_id: request.id } },
        { new_data: { approval_id: request.id, resubmitted: true } },
      ]);
    });

    it('AC-006-US3-13 withdraw when not pending → assessments_status_transition; others → 403', async () => {
      const draft = await exam();
      await expect(service.withdraw(draft.id, f.supporting)).rejects.toEqual(
        refused('assessments_status_transition'),
      );
      for (const user of [f.lead, f.outsider, f.student, f.admin]) {
        await expect(service.withdraw(draft.id, user)).rejects.toEqual(refused('not_allowed', 403));
      }
    });

    it('AC-006-US3-04 the list for a lecturer who leads nothing is empty', async () => {
      const draft = await exam();
      await service.submitForApproval(draft.id, f.supporting);
      for (const user of [f.supporting, f.outsider, f.admin]) {
        await expect(service.listForLead(user, { ...pendingOnly, status: 'all' })).resolves.toEqual(
          { items: [], total: 0, page: 1, limit: 100 },
        );
      }
    });
  });
});
