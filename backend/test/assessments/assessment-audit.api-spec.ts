import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { createQuestionVersion } from '../helpers/factories.js';
import { createAssessmentScenario } from './helpers.js';

type Scenario = Awaited<ReturnType<typeof createAssessmentScenario>>;

/** Question text that must never reach the audit trail (plan.md D12). */
const MARKER = `audit-${randomBytes(6).toString('hex')}`;

describe('audit trail of feature 006 (T056, FR-036)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: SignedIn;
  let scenario: Scenario;
  const prompts: string[] = [];

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    admin = await loginAs(app, 'admin@lms.test');
    scenario = await createAssessmentScenario(app, prisma, admin);
  });
  afterAll(() => app.close());

  const path = (id: string, action = '') => `/api/assessments/${id}${action}`;
  const auditOf = async (id: string) =>
    (
      await prisma.audit_logs.findMany({
        where: { entity_id: id },
        orderBy: [{ occurred_at: 'asc' }, { id: 'asc' }],
      })
    ).map(({ actor_id, action, entity_type, old_data, new_data, reason }) => ({
      actor_id,
      action,
      entity_type,
      old_data,
      new_data,
      reason,
    }));
  /** Adds a new approved version whose options carry MARKER, through the API. */
  const addItem = async (assessmentId: string) => {
    const version = await createQuestionVersion(prisma, {
      bankId: scenario.bank.id,
      authorId: scenario.supporting.user.id,
      type: 'single_choice',
      approvedBy: scenario.responsible.user.id,
      options: [`${MARKER} right`, `${MARKER} wrong`],
    });
    prompts.push(version.prompt);
    const response = await scenario.supporting.session
      .post(path(assessmentId, '/items'), { questionVersionId: version.id, maxMark: 2 })
      .expect(201);
    return response.body.data.id as string;
  };
  const create = async (body: object) =>
    (
      await scenario.supporting.session
        .post(`/api/classes/${scenario.klass.id}/assessments`, body)
        .expect(201)
    ).body.data as { id: string; openAt: string; closeAt: string };

  it('AC-006-US2-09 a quiz: drafting, item changes and reorders write nothing; publish and cancel write one row each (publish)', async () => {
    const quiz = await create({
      title: `${MARKER} quiz`,
      kind: 'practice',
      purpose: 'weekly_quiz',
      openAt: '2026-11-01T08:00:00Z',
      closeAt: '2027-01-01T08:00:00Z',
      durationMinutes: 20,
    });
    const first = await addItem(quiz.id);
    const second = await addItem(quiz.id);
    const third = await addItem(quiz.id);
    const session = scenario.supporting.session;
    await session
      .put(path(quiz.id, '/items/order'), { itemIds: [third, first, second] })
      .expect(200);
    await session.patch(path(quiz.id, `/items/${first}`), { maxMark: 3 }).expect(200);
    await session.delete(path(quiz.id, `/items/${second}`)).expect(204);
    await session.patch(path(quiz.id), { instructions: `${MARKER} read carefully` }).expect(200);
    await expect(auditOf(quiz.id)).resolves.toEqual([]);

    const responsible = scenario.responsible.session;
    await responsible.post(path(quiz.id, '/publish')).expect(200);
    await responsible.post(path(quiz.id, '/cancel'), { reason: 'Wrong key' }).expect(200);
    const actor = scenario.responsible.user.id;
    await expect(auditOf(quiz.id)).resolves.toEqual([
      {
        actor_id: actor,
        action: 'assessment.publish',
        entity_type: 'assessment',
        old_data: { status: 'draft' },
        new_data: { status: 'published' },
        reason: null,
      },
      {
        actor_id: actor,
        action: 'assessment.cancel',
        entity_type: 'assessment',
        old_data: { status: 'published' },
        new_data: { status: 'cancelled' },
        reason: 'Wrong key',
      },
    ]);
  });

  it('AC-006-US3-10 a midterm: window, submit, withdraw, submit again, reject, submit, approve, return to draft, submit, approve, publish (withdraw)', async () => {
    const exam = await create({
      title: 'Midterm',
      kind: 'assessed',
      purpose: 'midterm',
      openAt: '2026-11-01T08:00:00Z',
      closeAt: '2027-01-01T08:00:00Z',
      durationMinutes: 60,
    });
    await addItem(exam.id);
    const window = { startsAt: '2026-10-31T08:00:00.000Z', endsAt: '2027-01-02T08:00:00.000Z' };
    const wider = { startsAt: '2026-10-30T08:00:00.000Z', endsAt: '2027-01-03T08:00:00.000Z' };
    await admin.put(path(exam.id, '/exam-window'), window).expect(200);
    await admin.put(path(exam.id, '/exam-window'), wider).expect(200);

    const supporting = scenario.supporting.session;
    const responsible = scenario.responsible.session;
    const lead = scenario.lead.session;
    const submit = async (session: SignedIn) =>
      (await session.post(path(exam.id, '/approval-requests')).expect(201)).body.data.id as string;
    const decide = (approvalId: string, body: object) =>
      lead.post(`/api/assessment-approvals/${approvalId}/decision`, body).expect(200);

    const first = await submit(supporting);
    await responsible.post(path(exam.id, '/withdraw-from-approval')).expect(200);
    expect(await submit(responsible)).toBe(first);
    await decide(first, { decision: 'rejected', note: 'Question 1 is unclear.' });
    const second = await submit(supporting);
    await decide(second, { decision: 'approved', note: 'Fine.' });
    await supporting.post(path(exam.id, '/return-to-draft')).expect(200);
    const third = await submit(supporting);
    await decide(third, { decision: 'approved' });
    await responsible.post(path(exam.id, '/publish')).expect(200);

    const [s, r, l, a] = [
      scenario.supporting.user.id,
      scenario.responsible.user.id,
      scenario.lead.user.id,
      admin.user.id,
    ];
    const row = (
      actor_id: string,
      action: string,
      data: { old_data?: object; new_data?: object; reason?: string },
    ) => ({
      actor_id,
      action,
      entity_type: 'assessment',
      old_data: data.old_data ?? null,
      new_data: data.new_data ?? null,
      reason: data.reason ?? null,
    });
    const nullWindow = { window_starts_at: null, window_ends_at: null };
    const asWindow = (w: typeof window) => ({
      window_starts_at: w.startsAt,
      window_ends_at: w.endsAt,
    });
    await expect(auditOf(exam.id)).resolves.toEqual([
      row(a, 'assessment.exam_window', { old_data: nullWindow, new_data: asWindow(window) }),
      row(a, 'assessment.exam_window', {
        old_data: asWindow(window),
        new_data: asWindow(wider),
      }),
      row(s, 'assessment.submit_for_approval', { new_data: { approval_id: first } }),
      row(r, 'assessment.withdraw_from_approval', {
        old_data: { status: 'pending_approval' },
        new_data: { status: 'draft', approval_id: first },
      }),
      row(r, 'assessment.submit_for_approval', {
        new_data: { approval_id: first, resubmitted: true },
      }),
      row(l, 'assessment.reject', {
        new_data: { approval_id: first, status: 'rejected' },
        reason: 'Question 1 is unclear.',
      }),
      row(s, 'assessment.submit_for_approval', { new_data: { approval_id: second } }),
      row(l, 'assessment.approve', {
        new_data: { approval_id: second, status: 'approved' },
        reason: 'Fine.',
      }),
      row(s, 'assessment.return_to_draft', {
        old_data: { status: 'approved' },
        new_data: { status: 'draft' },
      }),
      row(s, 'assessment.submit_for_approval', { new_data: { approval_id: third } }),
      row(l, 'assessment.approve', { new_data: { approval_id: third, status: 'approved' } }),
      row(r, 'assessment.publish', {
        old_data: { status: 'approved' },
        new_data: { status: 'published' },
      }),
    ]);
  });

  it('FR-036 a cancellation of a draft writes exactly one row with the reason', async () => {
    const draft = await scenario.draftWithItems(1);
    await scenario.responsible.session
      .post(path(draft.id, '/cancel'), { reason: 'Duplicate' })
      .expect(200);
    await expect(auditOf(draft.id)).resolves.toEqual([
      {
        actor_id: scenario.responsible.user.id,
        action: 'assessment.cancel',
        entity_type: 'assessment',
        old_data: { status: 'draft' },
        new_data: { status: 'cancelled' },
        reason: 'Duplicate',
      },
    ]);
  });

  it('FR-036 no audit row of an assessment contains question text', async () => {
    expect(prompts.length).toBeGreaterThan(0);
    const rows = await prisma.$queryRaw<{ text: string }[]>`
      SELECT coalesce(old_data::text, '') || coalesce(new_data::text, '') || coalesce(reason, '') AS text
        FROM audit_logs WHERE entity_type = 'assessment'`;
    expect(rows.length).toBeGreaterThan(0);
    for (const { text } of rows) {
      expect(text).not.toContain(MARKER);
      for (const prompt of prompts) expect(text).not.toContain(prompt);
    }
  });
});
