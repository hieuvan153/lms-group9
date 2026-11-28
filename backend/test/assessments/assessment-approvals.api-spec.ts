import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import type { assessment_status } from '../../src/generated/prisma/client.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { createApprovedExam, publishAssessment } from '../helpers/factories.js';
import { codeOf, createAssessmentScenario } from './helpers.js';

type Scenario = Awaited<ReturnType<typeof createAssessmentScenario>>;
interface RequestBody {
  id: string;
  status: string;
  withdrawn: boolean;
  requestedBy: { id: string };
  requestedAt: string;
  decidedBy: { id: string } | null;
  decisionNote: string | null;
}

describe('approval of midterm and final exams (US-3.7, feature 006)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: SignedIn;
  let scenario: Scenario;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    admin = await loginAs(app, 'admin@lms.test');
    scenario = await createAssessmentScenario(app, prisma, admin);
  });
  afterAll(() => app.close());

  const path = (id: string, action = '') => `/api/assessments/${id}${action}`;
  const submit = (id: string, session = scenario.supporting.session) =>
    session.post(path(id, '/approval-requests'));
  const withdraw = (id: string, session = scenario.supporting.session) =>
    session.post(path(id, '/withdraw-from-approval'));
  const returnToDraft = (id: string, session = scenario.supporting.session) =>
    session.post(path(id, '/return-to-draft'));
  const decide = (approvalId: string, body: object, session = scenario.lead.session) =>
    session.post(`/api/assessment-approvals/${approvalId}/decision`, body);
  const approve = (approvalId: string, session = scenario.lead.session) =>
    decide(approvalId, { decision: 'approved' }, session);
  const publish = (id: string) => scenario.responsible.session.post(path(id, '/publish'));
  const read = async (id: string, session = scenario.supporting.session) =>
    (await session.get(path(id)).expect(200)).body.data;
  const statusOf = async (id: string) =>
    (await prisma.assessments.findUniqueOrThrow({ where: { id } })).status;
  const listed = async (session: SignedIn, status = 'pending') =>
    (
      (await session.get(`/api/assessment-approvals?status=${status}&limit=100`).expect(200)).body
        .data as RequestBody[]
    ).map(({ id }) => id);
  /** A draft midterm with one item, times, a duration and a recorded exam window. */
  const exam = (options = {}) =>
    scenario.draftWithItems(1, {
      purpose: 'midterm',
      window: { recordedBy: admin.user.id },
      ...options,
    });
  const pendingExam = async () => {
    const draft = await exam();
    const request = (await submit(draft.id).expect(201)).body.data as RequestBody;
    return { exam: draft, request };
  };
  const auditOf = (id: string, action: string) =>
    prisma.audit_logs.findMany({ where: { entity_id: id, action } });

  describe('submit', () => {
    it('AC-006-US3-01 a lecturer of the class submits a midterm; the lead lecturer sees the request (submit)', async () => {
      const draft = await exam();
      const response = await submit(draft.id).expect(201);
      expect(response.body.data).toMatchObject({
        status: 'pending',
        withdrawn: false,
        requestedBy: { id: scenario.supporting.user.id, fullName: 'Test user' },
        decidedBy: null,
        decidedAt: null,
        decisionNote: null,
        assessment: {
          id: draft.id,
          title: draft.title,
          purpose: 'midterm',
          class: { id: scenario.klass.id, classCode: scenario.klass.class_code },
          course: { id: scenario.course.id, code: scenario.course.code },
        },
      });
      expect(Number.isNaN(Date.parse(response.body.data.requestedAt))).toBe(false);
      await expect(statusOf(draft.id)).resolves.toBe('pending_approval');
      await expect(listed(scenario.lead.session)).resolves.toContain(response.body.data.id);
      await expect(auditOf(draft.id, 'assessment.submit_for_approval')).resolves.toMatchObject([
        { actor_id: scenario.supporting.user.id, new_data: { approval_id: response.body.data.id } },
      ]);
    });

    it('AC-006-US3-08 an exam without items, times or duration is refused (assessments_have_items, ck_assessments_publish_ready)', async () => {
      const empty = await scenario.draft({ purpose: 'midterm' });
      expect(codeOf(await submit(empty.id).expect(409))).toBe('assessments_have_items');
      for (const missing of [{ openAt: null }, { closeAt: null }, { durationMinutes: null }]) {
        const incomplete = await scenario.draftWithItems(1, { purpose: 'midterm', ...missing });
        const response = await submit(incomplete.id).expect(409);
        expect(codeOf(response)).toBe('ck_assessments_publish_ready');
      }
      await expect(statusOf(empty.id)).resolves.toBe('draft');
      await expect(
        prisma.assessment_approvals.count({ where: { assessment_id: empty.id } }),
      ).resolves.toBe(0);
    });

    it('AC-006-US3-07 a weekly quiz is not submitted and can be published directly (assessment_approvals_exam_only)', async () => {
      const quiz = await scenario.draftWithItems(1);
      const response = await submit(quiz.id).expect(409);
      expect(response.body.error).toEqual({
        code: 'assessment_approvals_exam_only',
        message:
          'Only midterm and final exams are submitted for approval. This assessment can be published directly.',
      });
      await publish(quiz.id).expect(200);
    });

    it('AC-006-US3-07 a weekly quiz without times is refused as not an exam first (assessment_approvals_exam_only)', async () => {
      const quiz = await scenario.draftWithItems(1, { openAt: null, closeAt: null });
      expect(codeOf(await submit(quiz.id).expect(409))).toBe('assessment_approvals_exam_only');
    });

    it('AC-006-US3-01 a second submission while pending is refused (uq_assessment_approvals_pending)', async () => {
      const { exam: pending } = await pendingExam();
      const again = await submit(pending.id, scenario.responsible.session).expect(409);
      expect(codeOf(again)).toBe('uq_assessment_approvals_pending');
      await expect(
        prisma.assessment_approvals.count({ where: { assessment_id: pending.id } }),
      ).resolves.toBe(1);
    });

    it('AC-006-US3-01 an approved, a published and a cancelled exam answer assessments_status_transition', async () => {
      const options = {
        classId: scenario.klass.id,
        lecturerId: scenario.supporting.user.id,
        leaderId: scenario.lead.user.id,
        window: { recordedBy: admin.user.id },
      };
      const approved = await createApprovedExam(prisma, options);
      const published = await createApprovedExam(prisma, options);
      await publishAssessment(prisma, {
        assessmentId: published.id,
        publishedBy: scenario.responsible.user.id,
      });
      const cancelled = await exam();
      await prisma.assessments.update({
        where: { id: cancelled.id },
        data: { status: 'cancelled' },
      });
      for (const { id } of [approved, published, cancelled]) {
        const response = await submit(id).expect(409);
        expect(codeOf(response)).toBe('assessments_status_transition');
      }
    });

    it('AC-006-US3-04 a lecturer of another class, the lead lecturer, a student and an Admin cannot submit', async () => {
      const draft = await exam();
      for (const session of [
        scenario.outsider.session,
        scenario.lead.session,
        scenario.student.session,
        admin,
      ]) {
        expect(codeOf(await submit(draft.id, session).expect(403))).toBe('not_allowed');
      }
      await expect(statusOf(draft.id)).resolves.toBe('draft');
    });
  });

  describe('lead lecturer', () => {
    it('AC-006-US3-14 the lead lecturer without assignment or bank permission reads the submitted exam with its answer keys; never submitted 403', async () => {
      const { exam: pending, request } = await pendingExam();
      const detail = await read(pending.id, scenario.lead.session);
      expect(detail).toMatchObject({
        id: pending.id,
        status: 'pending_approval',
        myClassRole: null,
        canDecideApproval: true,
        approvals: [{ id: request.id, status: 'pending', withdrawn: false }],
      });
      expect(detail.items[0].version.options.some((o: { isCorrect: boolean }) => o.isCorrect)).toBe(
        true,
      );
      const never = await exam();
      expect(codeOf(await scenario.lead.session.get(path(never.id)).expect(403))).toBe(
        'not_allowed',
      );
      const madeUp = await scenario.lead.session.get(path(randomUUID())).expect(403);
      expect(madeUp.body).toEqual(
        (await scenario.lead.session.get(path(never.id)).expect(403)).body,
      );
      await expect(read(pending.id)).resolves.toMatchObject({ canDecideApproval: false });
    });

    it('AC-006-US3-02 the lead lecturer approves; the exam is approved and the responsible lecturer can publish it (approve)', async () => {
      const { exam: pending, request } = await pendingExam();
      const response = await approve(request.id).expect(200);
      expect(response.body.data).toMatchObject({
        id: request.id,
        status: 'approved',
        withdrawn: false,
        decidedBy: { id: scenario.lead.user.id },
        decisionNote: null,
      });
      expect(Number.isNaN(Date.parse(response.body.data.decidedAt))).toBe(false);
      await expect(statusOf(pending.id)).resolves.toBe('approved');
      await expect(auditOf(pending.id, 'assessment.approve')).resolves.toMatchObject([
        {
          actor_id: scenario.lead.user.id,
          new_data: { approval_id: request.id, status: 'approved' },
        },
      ]);
      await expect(read(pending.id, scenario.lead.session)).resolves.toMatchObject({
        canDecideApproval: false,
      });
      await publish(pending.id).expect(200);
    });

    it('AC-006-US3-03 a rejection needs a reason; with one the exam is a draft and the class lecturers see the reason (reject)', async () => {
      const { exam: pending, request } = await pendingExam();
      for (const body of [
        { decision: 'rejected' },
        { decision: 'rejected', note: '   ' },
        { decision: 'rejected', note: 'x'.repeat(2001) },
        { decision: 'maybe' },
        {},
      ]) {
        expect(codeOf(await decide(request.id, body).expect(400))).toBe('validation_failed');
      }
      await expect(statusOf(pending.id)).resolves.toBe('pending_approval');
      const rejected = await decide(request.id, {
        decision: 'rejected',
        note: ' Question 2 is ambiguous. ',
      }).expect(200);
      expect(rejected.body.data).toMatchObject({
        status: 'rejected',
        decisionNote: 'Question 2 is ambiguous.',
        decidedBy: { id: scenario.lead.user.id },
      });
      await expect(statusOf(pending.id)).resolves.toBe('draft');
      for (const person of [scenario.supporting, scenario.responsible]) {
        await expect(read(pending.id, person.session)).resolves.toMatchObject({
          status: 'draft',
          approvals: [
            { id: request.id, status: 'rejected', decisionNote: 'Question 2 is ambiguous.' },
          ],
        });
      }
      await expect(auditOf(pending.id, 'assessment.reject')).resolves.toMatchObject([
        { reason: 'Question 2 is ambiguous.', new_data: { approval_id: request.id } },
      ]);
    });

    it('AC-006-US3-09 a decided request cannot be decided again (assessment_approvals_final)', async () => {
      const { request } = await pendingExam();
      await approve(request.id).expect(200);
      for (const body of [{ decision: 'approved' }, { decision: 'rejected', note: 'Late' }]) {
        const response = await decide(request.id, body).expect(409);
        expect(response.body.error).toEqual({
          code: 'assessment_approvals_final',
          message: 'This request has already been decided.',
        });
      }
      const stored = await prisma.assessment_approvals.findUniqueOrThrow({
        where: { id: request.id },
      });
      expect(stored).toMatchObject({ status: 'approved', decision_note: null });
    });

    it('AC-006-US3-04 a lecturer who leads another group, a class lecturer, a student and an Admin cannot decide and see no request (403)', async () => {
      const { exam: pending, request } = await pendingExam();
      for (const session of [
        scenario.otherLead.session,
        scenario.supporting.session,
        scenario.responsible.session,
        scenario.outsider.session,
        scenario.student.session,
        admin,
      ]) {
        const response = await approve(request.id, session).expect(403);
        expect(codeOf(response)).toBe('not_allowed');
      }
      expect(codeOf(await approve(randomUUID()).expect(403))).toBe('not_allowed');
      expect(codeOf(await approve('not-a-uuid').expect(403))).toBe('not_allowed');
      for (const session of [scenario.otherLead.session, scenario.supporting.session]) {
        for (const status of ['pending', 'all']) {
          await expect(listed(session, status)).resolves.toEqual([]);
        }
      }
      for (const session of [scenario.student.session, admin]) {
        await session.get('/api/assessment-approvals').expect(403);
      }
      await scenario.lead.session.get('/api/assessment-approvals?status=open').expect(400);
      await expect(statusOf(pending.id)).resolves.toBe('pending_approval');
    });

    it('AC-006-US3-05 while pending or approved every change of settings, items or order is refused (locked)', async () => {
      const { exam: pending } = await pendingExam();
      const approved = await createApprovedExam(prisma, {
        classId: scenario.klass.id,
        lecturerId: scenario.supporting.user.id,
        leaderId: scenario.lead.user.id,
      });
      const session = scenario.supporting.session;
      for (const { id } of [pending, approved]) {
        const [item] = (await read(id)).items as { id: string }[];
        for (const body of [
          { title: 'Changed' },
          { instructions: 'New' },
          { openAt: '2026-12-20T08:00:00Z' },
          { durationMinutes: 99 },
        ]) {
          expect(codeOf(await session.patch(path(id), body).expect(409))).toBe(
            'assessment_not_draft',
          );
        }
        const version = await scenario.approvedVersion();
        const itemCalls = [
          session.post(path(id, '/items'), { questionVersionId: version.id, maxMark: 1 }),
          session.patch(path(id, `/items/${item.id}`), { maxMark: 3 }),
          session.delete(path(id, `/items/${item.id}`)),
          session.put(path(id, '/items/order'), { itemIds: [item.id] }),
        ];
        for (const call of itemCalls) {
          expect(codeOf(await call.expect(409))).toBe('assessment_items_locked');
        }
      }
    });

    it('AC-006-US3-06 return to draft: the old approval no longer counts until a new request is approved (return to draft)', async () => {
      const { exam: pending, request: first } = await pendingExam();
      await approve(first.id).expect(200);
      expect(codeOf(await returnToDraft(pending.id, scenario.lead.session).expect(403))).toBe(
        'not_allowed',
      );
      const back = await returnToDraft(pending.id).expect(200);
      expect(back.body.data).toMatchObject({ id: pending.id, status: 'draft' });
      await expect(auditOf(pending.id, 'assessment.return_to_draft')).resolves.toMatchObject([
        { old_data: { status: 'approved' }, new_data: { status: 'draft' } },
      ]);
      expect(codeOf(await returnToDraft(pending.id).expect(409))).toBe(
        'assessments_status_transition',
      );
      expect(codeOf(await publish(pending.id).expect(409))).toBe('assessments_need_approval');
      await scenario.supporting.session
        .patch(path(pending.id), { title: 'Midterm v2' })
        .expect(200);
      const second = (await submit(pending.id, scenario.responsible.session).expect(201)).body
        .data as RequestBody;
      expect(second.id).not.toBe(first.id);
      await approve(second.id).expect(200);
      await publish(pending.id).expect(200);
      const history = (await read(pending.id)).approvals as RequestBody[];
      expect(history.map(({ id, status }) => [id, status])).toEqual([
        [second.id, 'approved'],
        [first.id, 'approved'],
      ]);
    });

    it('AC-006-US3-02 a pending request is listed under pending and all, a decided one under its status', async () => {
      const { request: approvedRequest } = await pendingExam();
      await approve(approvedRequest.id).expect(200);
      const { request: rejectedRequest } = await pendingExam();
      await decide(rejectedRequest.id, { decision: 'rejected', note: 'No' }).expect(200);
      const { request: pendingRequest } = await pendingExam();
      const lead = scenario.lead.session;
      const pending = await listed(lead, 'pending');
      expect(pending).toContain(pendingRequest.id);
      expect(pending).not.toContain(approvedRequest.id);
      await expect(listed(lead, 'approved')).resolves.toContain(approvedRequest.id);
      await expect(listed(lead, 'rejected')).resolves.toEqual(
        expect.arrayContaining([rejectedRequest.id]),
      );
      const all = await listed(lead, 'all');
      expect(all.indexOf(pendingRequest.id)).toBeLessThan(all.indexOf(rejectedRequest.id));
      expect(all.indexOf(rejectedRequest.id)).toBeLessThan(all.indexOf(approvedRequest.id));
      const page = await lead.get('/api/assessment-approvals?limit=1').expect(200);
      expect(page.body.meta).toMatchObject({ page: 1, limit: 1 });
      expect(page.body.data).toHaveLength(1);
    });
  });

  describe('withdraw', () => {
    it('AC-006-US3-10 a lecturer of the class withdraws a pending exam; it is a draft again and leaves the lead lecturer list (withdraw)', async () => {
      for (const person of [scenario.supporting, scenario.responsible]) {
        const { exam: pending, request } = await pendingExam();
        const response = await withdraw(pending.id, person.session).expect(200);
        expect(response.body.data).toMatchObject({
          id: pending.id,
          status: 'draft',
          approvals: [{ id: request.id, status: 'pending', withdrawn: true }],
        });
        await expect(
          prisma.assessment_approvals.findUniqueOrThrow({ where: { id: request.id } }),
        ).resolves.toMatchObject({ status: 'pending', decided_by: null });
        await expect(
          auditOf(pending.id, 'assessment.withdraw_from_approval'),
        ).resolves.toMatchObject([
          {
            actor_id: person.user.id,
            old_data: { status: 'pending_approval' },
            new_data: { status: 'draft', approval_id: request.id },
            reason: null,
          },
        ]);
        await person.session.patch(path(pending.id), { title: 'Corrected midterm' }).expect(200);
        const version = await scenario.approvedVersion();
        await person.session
          .post(path(pending.id, '/items'), { questionVersionId: version.id, maxMark: 2 })
          .expect(201);
        for (const status of ['pending', 'all']) {
          await expect(listed(scenario.lead.session, status)).resolves.not.toContain(request.id);
        }
        await expect(read(pending.id, scenario.lead.session)).resolves.toMatchObject({
          canDecideApproval: false,
          approvals: [{ id: request.id, withdrawn: true }],
        });
      }
    });

    it('AC-006-US3-12 a decision on a withdrawn request is refused (assessment_approvals_state)', async () => {
      const { exam: pending, request } = await pendingExam();
      await withdraw(pending.id).expect(200);
      for (const body of [{ decision: 'approved' }, { decision: 'rejected', note: 'Late' }]) {
        const response = await decide(request.id, body).expect(409);
        expect(response.body.error).toEqual({
          code: 'assessment_approvals_state',
          message: 'The exam is not waiting for approval.',
        });
      }
      await expect(statusOf(pending.id)).resolves.toBe('draft');
    });

    it('AC-006-US3-11 submit again: the same request is used again and can be approved (submit again)', async () => {
      const { exam: pending, request } = await pendingExam();
      await withdraw(pending.id).expect(200);
      const again = await submit(pending.id, scenario.responsible.session).expect(201);
      expect(again.body.data).toMatchObject({
        id: request.id,
        status: 'pending',
        withdrawn: false,
        requestedBy: { id: scenario.supporting.user.id },
        requestedAt: request.requestedAt,
      });
      await expect(
        prisma.assessment_approvals.count({ where: { assessment_id: pending.id } }),
      ).resolves.toBe(1);
      await expect(listed(scenario.lead.session)).resolves.toContain(request.id);
      const submissions = await auditOf(pending.id, 'assessment.submit_for_approval');
      expect(submissions.map(({ actor_id, new_data }) => [actor_id, new_data])).toEqual(
        expect.arrayContaining([
          [scenario.supporting.user.id, { approval_id: request.id }],
          [scenario.responsible.user.id, { approval_id: request.id, resubmitted: true }],
        ]),
      );
      await approve(request.id).expect(200);
      await expect(statusOf(pending.id)).resolves.toBe('approved');
      await publish(pending.id).expect(200);
    });

    it('AC-006-US3-13 a draft, an approved, a published and a cancelled exam cannot be withdrawn (withdraw wrong state)', async () => {
      const approved = await createApprovedExam(prisma, {
        classId: scenario.klass.id,
        lecturerId: scenario.supporting.user.id,
        leaderId: scenario.lead.user.id,
        window: { recordedBy: admin.user.id },
      });
      const published = await createApprovedExam(prisma, {
        classId: scenario.klass.id,
        lecturerId: scenario.supporting.user.id,
        leaderId: scenario.lead.user.id,
        window: { recordedBy: admin.user.id },
      });
      await publishAssessment(prisma, {
        assessmentId: published.id,
        publishedBy: scenario.responsible.user.id,
      });
      const cancelled = await exam();
      await prisma.assessments.update({
        where: { id: cancelled.id },
        data: { status: 'cancelled' },
      });
      const states: [string, assessment_status][] = [
        [(await exam()).id, 'draft'],
        [approved.id, 'approved'],
        [published.id, 'published'],
        [cancelled.id, 'cancelled'],
      ];
      for (const [id, status] of states) {
        const response = await withdraw(id);
        expect({ status, http: response.status, code: codeOf(response) }).toEqual({
          status,
          http: 409,
          code: 'assessments_status_transition',
        });
        await expect(statusOf(id)).resolves.toBe(status);
      }
    });

    it('AC-006-US3-07 AC-006-US3-11 a withdrawn exam changed to a weekly quiz cannot be submitted and is published directly', async () => {
      const { exam: pending } = await pendingExam();
      await withdraw(pending.id).expect(200);
      await scenario.supporting.session
        .patch(path(pending.id), { purpose: 'weekly_quiz' })
        .expect(200);
      expect(codeOf(await submit(pending.id).expect(409))).toBe('assessment_approvals_exam_only');
      await publish(pending.id).expect(200);
    });

    it('AC-006-US3-13 a lecturer of another class, the lead lecturer without assignment, a student and an Admin cannot withdraw (403)', async () => {
      const { exam: pending } = await pendingExam();
      for (const session of [
        scenario.outsider.session,
        scenario.lead.session,
        scenario.student.session,
        admin,
      ]) {
        expect(codeOf(await withdraw(pending.id, session).expect(403))).toBe('not_allowed');
      }
      await expect(statusOf(pending.id)).resolves.toBe('pending_approval');
    });
  });

  describe('at the same moment', () => {
    it('AC-006-US3-08 a submission against a change that removes the closing time never leaves a pending exam without it', async () => {
      for (let round = 0; round < 20; round += 1) {
        const draft = await exam();
        const [submitted, changed] = await Promise.all([
          submit(draft.id),
          scenario.responsible.session.patch(path(draft.id), { closeAt: null }),
        ]);
        const outcome = [submitted, changed].map(({ status, body }) => [
          status,
          body.error?.code ?? null,
        ]);
        expect([
          [
            [201, null],
            [409, 'assessment_not_draft'],
          ],
          [
            [409, 'ck_assessments_publish_ready'],
            [200, null],
          ],
        ]).toContainEqual(outcome);
        const row = await prisma.assessments.findUniqueOrThrow({ where: { id: draft.id } });
        expect(row.status === 'draft' || row.close_at !== null).toBe(true);
      }
    });

    it('AC-006-US3-01 two submissions at the same moment give one 201 and one 409, never a 500', async () => {
      for (let round = 0; round < 20; round += 1) {
        const draft = await exam();
        const responses = await Promise.all([
          submit(draft.id, scenario.supporting.session),
          submit(draft.id, scenario.responsible.session),
        ]);
        const statuses = responses.map(({ status }) => status).sort();
        expect(statuses).toEqual([201, 409]);
        const refused = responses.find(({ status }) => status === 409)!;
        expect(codeOf(refused)).toBe('uq_assessment_approvals_pending');
        await expect(
          prisma.assessment_approvals.count({ where: { assessment_id: draft.id } }),
        ).resolves.toBe(1);
      }
    });

    it('AC-006-US3-09 two decisions at the same moment give one 200 and one 409 (parallel decisions)', async () => {
      for (let round = 0; round < 20; round += 1) {
        const { exam: pending, request } = await pendingExam();
        const responses = await Promise.all([
          approve(request.id),
          decide(request.id, { decision: 'rejected', note: 'No' }),
        ]);
        expect(responses.map(({ status }) => status).sort()).toEqual([200, 409]);
        const winner = responses.find(({ status }) => status === 200)!;
        const expected = winner.body.data.status === 'approved' ? 'approved' : 'draft';
        await expect(statusOf(pending.id)).resolves.toBe(expected);
      }
    });

    it('AC-006-US3-12 a withdrawal against a decision at the same moment: exactly one succeeds, never a 500 (withdrawal against decision)', async () => {
      for (let round = 0; round < 20; round += 1) {
        const { exam: pending, request } = await pendingExam();
        const [withdrawn, decided] = await Promise.all([withdraw(pending.id), approve(request.id)]);
        expect([withdrawn.status, decided.status].sort()).toEqual([200, 409]);
        const stored = await prisma.assessment_approvals.findUniqueOrThrow({
          where: { id: request.id },
        });
        if (withdrawn.status === 200) {
          expect(codeOf(decided)).toBe('assessment_approvals_state');
          expect(stored.status).toBe('pending');
          await expect(statusOf(pending.id)).resolves.toBe('draft');
        } else {
          expect(codeOf(withdrawn)).toBe('assessments_status_transition');
          expect(stored.status).toBe('approved');
          await expect(statusOf(pending.id)).resolves.toBe('approved');
        }
      }
    });
  });
});
