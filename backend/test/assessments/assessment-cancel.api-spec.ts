import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { createEnrollment, createUser } from '../helpers/factories.js';
import { codeOf, createAssessmentScenario } from './helpers.js';

type Scenario = Awaited<ReturnType<typeof createAssessmentScenario>>;

describe('assessment cancellation (ER7, feature 006)', () => {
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
  const cancel = (
    id: string,
    reason: unknown = 'Wrong questions',
    session = scenario.responsible.session,
  ) => session.post(path(id, '/cancel'), { reason });
  const stored = (id: string) => prisma.assessments.findUniqueOrThrow({ where: { id } });
  const eventsOf = (id: string) =>
    prisma.notification_events.findMany({
      where: { entity_id: id },
      include: { notifications: { select: { recipient_id: true } } },
      orderBy: { created_at: 'asc' },
    });
  const cancelAudit = (id: string) =>
    prisma.audit_logs.findMany({ where: { entity_id: id, action: 'assessment.cancel' } });
  /** An enrollment of a new active student of the class of the scenario. */
  const enrolled = async () => {
    const student = await createUser(prisma, { roles: ['STUDENT'], grantedBy: admin.user.id });
    return createEnrollment(prisma, {
      classId: scenario.klass.id,
      studentId: student.id,
      approvedBy: admin.user.id,
    });
  };
  const startAttempt = async (enrollmentId: string, assessmentId: string) => {
    const [row] = await prisma.$queryRaw<{ id: string }[]>`
      INSERT INTO attempts (enrollment_id, assessment_id, attempt_no)
      VALUES (${enrollmentId}::uuid, ${assessmentId}::uuid, 1) RETURNING id`;
    return row.id;
  };

  describe('published', () => {
    it('AC-006-US6-01 the responsible lecturer cancels a published assessment; students are notified and one audit row is written (published)', async () => {
      const quiz = await scenario.assessmentIn('published');
      const response = await cancel(quiz.id, '  The answer key was wrong.  ').expect(200);
      expect(response.body.data).toMatchObject({ id: quiz.id, status: 'cancelled' });
      await expect(stored(quiz.id)).resolves.toMatchObject({ status: 'cancelled' });
      const audit = await cancelAudit(quiz.id);
      expect(audit).toMatchObject([
        {
          actor_id: scenario.responsible.user.id,
          old_data: { status: 'published' },
          new_data: { status: 'cancelled' },
          reason: 'The answer key was wrong.',
        },
      ]);
      await expect(prisma.audit_logs.count({ where: { entity_id: quiz.id } })).resolves.toBe(1);
      const events = await eventsOf(quiz.id);
      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({
        event_type: 'assessment_change',
        entity_type: 'assessment',
        actor_id: scenario.responsible.user.id,
        payload: { change: 'cancelled', title: quiz.title, classId: scenario.klass.id },
      });
      const recipients = events[0].notifications.map(({ recipient_id }) => recipient_id);
      expect(recipients).toContain(scenario.student.user.id);
      expect(recipients).not.toContain(scenario.responsible.user.id);
      expect(recipients).not.toContain(scenario.supporting.user.id);
    });

    it('AC-006-US6-06 a published assessment with an attempt in progress is cancelled all the same; a submitted attempt is unchanged (not refused with an attempt in progress)', async () => {
      const quiz = await scenario.assessmentIn('published');
      const [running, done] = [await enrolled(), await enrolled()];
      await startAttempt(running.id, quiz.id);
      const submittedId = await startAttempt(done.id, quiz.id);
      await prisma.$executeRaw`UPDATE attempts SET status = 'submitted' WHERE id = ${submittedId}::uuid`;
      const before = await prisma.attempts.findUniqueOrThrow({ where: { id: submittedId } });
      await cancel(quiz.id).expect(200);
      await expect(stored(quiz.id)).resolves.toMatchObject({ status: 'cancelled' });
      await expect(
        prisma.attempts.findUniqueOrThrow({ where: { id: submittedId } }),
      ).resolves.toEqual(before);
      await expect(cancelAudit(quiz.id)).resolves.toHaveLength(1);
    });
  });

  describe('not published', () => {
    it('AC-006-US6-02 a draft and an approved exam are cancelled without a notification (draft, approved)', async () => {
      const draft = await scenario.assessmentIn('draft');
      const approved = await scenario.assessmentIn('approved');
      for (const assessment of [draft, approved]) {
        await cancel(assessment.id).expect(200);
        await expect(stored(assessment.id)).resolves.toMatchObject({
          status: 'cancelled',
          published_at: null,
        });
        await expect(eventsOf(assessment.id)).resolves.toEqual([]);
        await expect(cancelAudit(assessment.id)).resolves.toMatchObject([
          { old_data: { status: assessment.status }, reason: 'Wrong questions' },
        ]);
      }
    });

    it('AC-006-US6-04 a pending exam is refused until it is withdrawn (pending, after withdrawal)', async () => {
      const exam = await scenario.draftWithItems(1, { purpose: 'midterm' });
      await scenario.supporting.session.post(path(exam.id, '/approval-requests')).expect(201);
      const refused = await cancel(exam.id).expect(409);
      expect(codeOf(refused)).toBe('assessments_status_transition');
      await expect(stored(exam.id)).resolves.toMatchObject({ status: 'pending_approval' });
      await scenario.supporting.session.post(path(exam.id, '/withdraw-from-approval')).expect(200);
      await cancel(exam.id).expect(200);
      await expect(stored(exam.id)).resolves.toMatchObject({ status: 'cancelled' });
    });
  });

  describe('final', () => {
    it('AC-006-US6-03 a cancelled assessment cannot be cancelled, published, changed or submitted again (after cancel)', async () => {
      const quiz = await scenario.draftWithItems(1);
      const exam = await scenario.draftWithItems(1, { purpose: 'midterm' });
      for (const assessment of [quiz, exam]) await cancel(assessment.id).expect(200);
      expect(codeOf(await cancel(quiz.id).expect(409))).toBe('assessments_status_transition');
      expect(
        codeOf(await scenario.responsible.session.post(path(quiz.id, '/publish')).expect(409)),
      ).toBe('assessments_status_transition');
      expect(
        codeOf(await scenario.responsible.session.patch(path(quiz.id), { title: 'x' }).expect(409)),
      ).toBe('assessment_not_draft');
      expect(
        codeOf(
          await scenario.supporting.session.post(path(exam.id, '/approval-requests')).expect(409),
        ),
      ).toBe('assessments_status_transition');
      await expect(cancelAudit(quiz.id)).resolves.toHaveLength(1);
    });

    it('AC-006-US6-03 an assessment row cannot be deleted by a direct statement (no delete)', async () => {
      const quiz = await scenario.draft();
      await expect(
        prisma.$executeRaw`DELETE FROM assessments WHERE id = ${quiz.id}::uuid`,
      ).rejects.toThrow(/assessments_no_delete/);
      await expect(stored(quiz.id)).resolves.toMatchObject({ id: quiz.id });
    });
  });

  describe('at the same moment', () => {
    it('AC-006-US6-01 a cancellation against a publication: the state, the notifications and the audit rows agree, never a 500', async () => {
      for (let round = 0; round < 20; round += 1) {
        const quiz = await scenario.draftWithItems(1);
        const [published, cancelled] = await Promise.all([
          scenario.responsible.session.post(path(quiz.id, '/publish')),
          cancel(quiz.id),
        ]);
        const statuses = [published.status, cancelled.status];
        expect([
          [200, 200],
          [200, 409],
          [409, 200],
        ]).toContainEqual(statuses);
        for (const refused of [published, cancelled].filter(({ status }) => status === 409)) {
          expect(codeOf(refused)).toBe('assessments_status_transition');
        }
        const row = await stored(quiz.id);
        expect(row.status).toBe(cancelled.status === 200 ? 'cancelled' : 'published');
        const changes = (await eventsOf(quiz.id)).map(
          ({ payload }) => (payload as { change: string }).change,
        );
        const audit = await cancelAudit(quiz.id);
        if (published.status === 200 && cancelled.status === 200) {
          expect(changes).toEqual(['published', 'cancelled']);
          expect(audit).toMatchObject([{ old_data: { status: 'published' } }]);
        } else if (published.status === 200) {
          expect(changes).toEqual(['published']);
          expect(audit).toEqual([]);
        } else {
          expect(changes).toEqual([]);
          expect(audit).toMatchObject([{ old_data: { status: 'draft' } }]);
        }
      }
    });
  });

  describe('reason and roles', () => {
    it('AC-006-US6-05 an empty, blank or too long reason is refused with 400', async () => {
      const quiz = await scenario.draft();
      const bodies = [
        { reason: '' },
        { reason: '   ' },
        { reason: 'x'.repeat(501) },
        {},
        { reason: null },
        { reason: 5 },
      ];
      for (const body of bodies) {
        const response = await scenario.responsible.session
          .post(path(quiz.id, '/cancel'), body)
          .expect(400);
        expect(codeOf(response)).toBe('validation_failed');
      }
      await cancel(quiz.id, 'x'.repeat(500)).expect(200);
    });

    it('AC-006-US6-05 the supporting lecturer, a lecturer of another class, the lead lecturer, a student and an Admin are refused (403)', async () => {
      const quiz = await scenario.assessmentIn('published');
      for (const session of [
        scenario.supporting.session,
        scenario.outsider.session,
        scenario.lead.session,
        scenario.student.session,
        admin,
      ]) {
        expect(codeOf(await cancel(quiz.id, 'No', session).expect(403))).toBe('not_allowed');
      }
      await expect(stored(quiz.id)).resolves.toMatchObject({ status: 'published' });
    });
  });
});
