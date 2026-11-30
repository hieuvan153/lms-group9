import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { createApprovedExam } from '../helpers/factories.js';
import { codeOf, createAssessmentScenario } from './helpers.js';

type Scenario = Awaited<ReturnType<typeof createAssessmentScenario>>;

const HOUR = 60 * 60 * 1000;
const at = (base: Date, hours: number) => new Date(base.getTime() + hours * HOUR).toISOString();

describe('exam window (US-3.5, feature 006)', () => {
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

  const windowOf = (id: string) => `/api/assessments/${id}/exam-window`;
  const record = (id: string, startsAt: string, endsAt: string, session = admin) =>
    session.put(windowOf(id), { startsAt, endsAt });
  /** A window from one hour before the opening to one hour after the closing. */
  const around = (exam: { open_at: Date | null; close_at: Date | null }) =>
    [at(exam.open_at!, -1), at(exam.close_at!, 1)] as const;
  const midterm = (options = {}) => scenario.draftWithItems(1, { purpose: 'midterm', ...options });

  describe('record', () => {
    it('AC-006-US4-01 the Admin records a window on a draft midterm; the lecturers see it on the exam (record)', async () => {
      const exam = await midterm();
      const [startsAt, endsAt] = around(exam);
      const response = await record(exam.id, startsAt, endsAt).expect(200);
      expect(response.body.data).toEqual({
        assessmentId: exam.id,
        title: exam.title,
        purpose: 'midterm',
        status: 'draft',
        openAt: exam.open_at!.toISOString(),
        closeAt: exam.close_at!.toISOString(),
        windowStartsAt: startsAt,
        windowEndsAt: endsAt,
        recordedBy: { id: admin.user.id, fullName: admin.user.fullName },
      });
      const detail = await scenario.supporting.session.get(`/api/assessments/${exam.id}`);
      expect(detail.body.data.examWindow).toEqual({
        startsAt,
        endsAt,
        recordedBy: { id: admin.user.id, fullName: admin.user.fullName },
      });
      await expect(
        prisma.audit_logs.findMany({
          where: { entity_id: exam.id, action: 'assessment.exam_window' },
        }),
      ).resolves.toMatchObject([
        {
          actor_id: admin.user.id,
          old_data: { window_starts_at: null, window_ends_at: null },
          new_data: { window_starts_at: startsAt, window_ends_at: endsAt },
        },
      ]);
    });

    it('AC-006-US4-02 with a window, lecturer times outside it are refused and times inside accepted (lecturer times)', async () => {
      const exam = await midterm();
      const [startsAt, endsAt] = around(exam);
      await record(exam.id, startsAt, endsAt).expect(200);
      const path = `/api/assessments/${exam.id}`;
      const session = scenario.supporting.session;
      for (const body of [
        { openAt: at(new Date(startsAt), -1) },
        { closeAt: at(new Date(endsAt), 1) },
      ]) {
        const response = await session.patch(path, body).expect(409);
        expect(response.body.error).toEqual({
          code: 'ck_assessments_in_window',
          message: 'The opening and closing times must lie inside the exam window.',
        });
      }
      await session.patch(path, { openAt: startsAt, closeAt: endsAt }).expect(200);
    });

    it('AC-006-US4-03 a window that does not contain the scheduled times is refused (ck_assessments_in_window)', async () => {
      const exam = await midterm();
      const response = await record(exam.id, at(exam.open_at!, 1), at(exam.close_at!, 1)).expect(
        409,
      );
      expect(codeOf(response)).toBe('ck_assessments_in_window');
      await expect(
        prisma.assessments.findUniqueOrThrow({ where: { id: exam.id } }),
      ).resolves.toMatchObject({ window_starts_at: null, window_recorded_by: null });
    });

    it('AC-006-US4-01 an end that is not after the start or a time without offset is refused with 400', async () => {
      const exam = await midterm();
      const [startsAt, endsAt] = around(exam);
      for (const body of [
        { startsAt, endsAt: startsAt },
        { startsAt: endsAt, endsAt: startsAt },
        { startsAt: startsAt.replace('Z', ''), endsAt },
        { startsAt },
        {},
      ]) {
        const response = await admin.put(windowOf(exam.id), body).expect(400);
        expect(codeOf(response)).toBe('validation_failed');
      }
    });

    it('AC-006-US4-05 a weekly quiz or a practice assessment gets no window (exam_window_exam_only)', async () => {
      for (const options of [{}, { purpose: 'other' as const, kind: 'assessed' as const }]) {
        const quiz = await scenario.draftWithItems(1, options);
        const [startsAt, endsAt] = around(quiz);
        expect(codeOf(await record(quiz.id, startsAt, endsAt).expect(409))).toBe(
          'exam_window_exam_only',
        );
      }
    });

    it('AC-006-US4-08 a published or a cancelled exam keeps its window (exam_window_locked)', async () => {
      const options = {
        classId: scenario.klass.id,
        lecturerId: scenario.supporting.user.id,
        leaderId: scenario.lead.user.id,
        window: { recordedBy: admin.user.id },
      };
      const published = await createApprovedExam(prisma, options);
      await scenario.responsible.session
        .post(`/api/assessments/${published.id}/publish`)
        .expect(200);
      const cancelled = await midterm();
      await prisma.assessments.update({
        where: { id: cancelled.id },
        data: { status: 'cancelled' },
      });
      for (const exam of [published, cancelled]) {
        const [startsAt, endsAt] = around(exam);
        const response = await record(exam.id, at(new Date(startsAt), -1), endsAt).expect(409);
        expect(codeOf(response)).toBe('exam_window_locked');
      }
    });

    it('AC-006-US4-01 a window can be recorded while the exam is pending approval or approved', async () => {
      const pending = await scenario.assessmentIn('pending_approval');
      const approved = await scenario.assessmentIn('approved');
      for (const exam of [pending, approved]) {
        const [startsAt, endsAt] = around(exam);
        const response = await record(exam.id, startsAt, endsAt).expect(200);
        expect(response.body.data).toMatchObject({ status: exam.status, windowStartsAt: startsAt });
      }
    });

    it('AC-006-US4-04 an approved midterm without a window cannot be published, with one it can (ck_assessments_exam_window)', async () => {
      const exam = await scenario.assessmentIn('approved');
      const publish = () =>
        scenario.responsible.session.post(`/api/assessments/${exam.id}/publish`);
      const refused = await publish().expect(409);
      expect(refused.body.error).toEqual({
        code: 'ck_assessments_exam_window',
        message: 'The exam window has not been recorded by an administrator.',
      });
      const [startsAt, endsAt] = around(exam);
      await record(exam.id, startsAt, endsAt).expect(200);
      await publish().expect(200);
    });
  });

  describe('at the same moment', () => {
    it('AC-006-US4-01 two windows recorded at the same moment: each audit row names the window it replaced', async () => {
      for (let round = 0; round < 10; round += 1) {
        const exam = await midterm();
        const [startsAt, endsAt] = around(exam);
        const wider = [at(new Date(startsAt), -1), at(new Date(endsAt), 1)] as const;
        await Promise.all([record(exam.id, startsAt, endsAt), record(exam.id, ...wider)]).then(
          (responses) => responses.forEach(({ status }) => expect(status).toBe(200)),
        );
        const rows = await prisma.audit_logs.findMany({
          where: { entity_id: exam.id, action: 'assessment.exam_window' },
          orderBy: [{ occurred_at: 'asc' }, { id: 'asc' }],
        });
        expect(rows).toHaveLength(2);
        expect(rows[0].old_data).toEqual({ window_starts_at: null, window_ends_at: null });
        expect(rows[1].old_data).toEqual(rows[0].new_data);
        const stored = await prisma.assessments.findUniqueOrThrow({ where: { id: exam.id } });
        expect(rows[1].new_data).toEqual({
          window_starts_at: stored.window_starts_at?.toISOString(),
          window_ends_at: stored.window_ends_at?.toISOString(),
        });
      }
    });
  });

  describe('list', () => {
    it('AC-006-US4-06 the Admin lists the midterm and final exams of a class that are not cancelled, without questions (list)', async () => {
      const own = await scenario.newClass(scenario.responsible.user.id);
      const options = { classId: own.id };
      const mid = await midterm(options);
      const final = await scenario.draftWithItems(1, { ...options, purpose: 'final' });
      await scenario.draftWithItems(1, options);
      const cancelled = await midterm(options);
      await prisma.assessments.update({
        where: { id: cancelled.id },
        data: { status: 'cancelled' },
      });
      const [startsAt, endsAt] = around(final);
      await record(final.id, startsAt, endsAt).expect(200);

      const response = await admin.get(`/api/classes/${own.id}/exam-windows`).expect(200);
      expect(response.body).not.toHaveProperty('meta');
      const rows = response.body.data as Record<string, unknown>[];
      expect(rows.map(({ assessmentId }) => assessmentId).sort()).toEqual(
        [mid.id, final.id].sort(),
      );
      for (const row of rows) {
        expect(Object.keys(row).sort()).toEqual(
          [
            'assessmentId',
            'closeAt',
            'openAt',
            'purpose',
            'recordedBy',
            'status',
            'title',
            'windowEndsAt',
            'windowStartsAt',
          ].sort(),
        );
      }
      expect(rows.find(({ assessmentId }) => assessmentId === mid.id)).toMatchObject({
        windowStartsAt: null,
        windowEndsAt: null,
        recordedBy: null,
      });
      expect(rows.find(({ assessmentId }) => assessmentId === final.id)).toMatchObject({
        windowStartsAt: startsAt,
        recordedBy: { id: admin.user.id },
      });
    });

    it('AC-006-US4-06 an unknown class or assessment answers 404 to the Admin; the Admin never reads an exam (403)', async () => {
      await admin.get(`/api/classes/${randomUUID()}/exam-windows`).expect(404);
      await admin.get('/api/classes/not-a-uuid/exam-windows').expect(404);
      const unknown = await record(randomUUID(), '2026-12-01T08:00:00Z', '2026-12-01T10:00:00Z');
      expect([unknown.status, codeOf(unknown)]).toEqual([404, 'not_found']);
      await record('not-a-uuid', '2026-12-01T08:00:00Z', '2026-12-01T10:00:00Z').expect(404);
      const exam = await midterm();
      const read = await admin.get(`/api/assessments/${exam.id}`).expect(403);
      expect(codeOf(read)).toBe('not_allowed');
    });

    it('AC-006-US4-07 a lecturer or a student cannot list or record a window (403)', async () => {
      const exam = await midterm();
      const [startsAt, endsAt] = around(exam);
      for (const session of [
        scenario.responsible.session,
        scenario.supporting.session,
        scenario.lead.session,
        scenario.student.session,
      ]) {
        expect(codeOf(await record(exam.id, startsAt, endsAt, session).expect(403))).toBe(
          'not_allowed',
        );
        await session.get(`/api/classes/${scenario.klass.id}/exam-windows`).expect(403);
      }
      await expect(
        prisma.assessments.findUniqueOrThrow({ where: { id: exam.id } }),
      ).resolves.toMatchObject({ window_starts_at: null });
    });
  });
});
