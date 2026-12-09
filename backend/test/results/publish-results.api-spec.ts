import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { ruleIdOf } from '../../src/prisma/db-error.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { lockAssessmentResults } from '../../src/results/result-locks.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { createResult, createSubmittedAttempt, finalizeAttemptRow } from '../helpers/factories.js';
import { holdTransaction, waitForLockWaiters } from '../helpers/locks.js';
import {
  codeOf,
  createResultsClass,
  submittedWithResult,
  type ResultsClass,
  type Student,
} from './helpers.js';

const PUBLISH_MESSAGE = 'Only the results of a published assessment can be published.';

describe('publishing the results of an assessment (US-5.3, feature 009)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: SignedIn;
  let cls: ResultsClass;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    admin = await loginAs(app, 'admin@lms.test');
    cls = await createResultsClass(app, prisma, admin);
  }, 60_000);
  afterAll(() => app.close());

  const publish = (assessmentId: string, session: SignedIn = cls.responsible.session) =>
    session.post(`/api/assessments/${assessmentId}/results/publish`);
  const resultsOf = (attemptId: string) =>
    prisma.results.findMany({ where: { attempt_id: attemptId }, orderBy: { version_no: 'asc' } });
  const eventsOf = (assessmentId: string) =>
    prisma.notification_events.findMany({
      where: { entity_id: assessmentId, event_type: 'result_published' },
      include: { notifications: true },
      orderBy: { created_at: 'asc' },
    });
  const auditOf = (assessmentId: string) =>
    prisma.audit_logs.findMany({
      where: { entity_id: assessmentId, action: 'result.publish' },
      orderBy: [{ occurred_at: 'asc' }, { id: 'asc' }],
    });

  /**
   * An assessment of three items (2 marks each) with four attempts of four students:
   * a submitted with a result, b submitted with result versions 1 and 2, c in progress and
   * d submitted, graded and then cancelled.
   */
  const fourAttempts = async (target: ResultsClass = cls) => {
    const assessment = await target.exam.publish({ maxAttempts: 2 });
    const [a, b, c, d]: Student[] = [
      await target.student(),
      await target.student(),
      await target.student(),
      await target.student(),
    ];
    const attemptA = await submittedWithResult(prisma, {
      assessmentId: assessment.id,
      enrollmentId: a.enrollment.id,
      marks: [2, 0, 0],
    });
    const attemptB = await submittedWithResult(prisma, {
      assessmentId: assessment.id,
      enrollmentId: b.enrollment.id,
      marks: [1, 1, 0],
    });
    await createResult(prisma, {
      attemptId: attemptB.attempt.id,
      marksByPosition: [2, 1, 0],
      createdBy: target.responsible.user.id,
      changeReason: 'Answer key corrected',
    });
    const attemptC = await createSubmittedAttempt(prisma, {
      assessmentId: assessment.id,
      enrollmentId: c.enrollment.id,
      status: 'in_progress',
    });
    const attemptD = await submittedWithResult(prisma, {
      assessmentId: assessment.id,
      enrollmentId: d.enrollment.id,
      marks: [2, 2, 2],
      status: 'cancelled',
    });
    return {
      assessment,
      a: { student: a, attemptId: attemptA.attempt.id },
      b: { student: b, attemptId: attemptB.attempt.id },
      c: { student: c, attemptId: attemptC.id },
      d: { student: d, attemptId: attemptD.attempt.id },
    };
  };

  describe('the publication', () => {
    it('AC-009-US2-01 publishes the current version of every submitted attempt and nothing else', async () => {
      const f = await fourAttempts();
      const response = await publish(f.assessment.id).expect(200);
      expect(response.body.data).toEqual({
        publishedCount: 2,
        publishedAt: expect.any(String),
      });

      const [a1] = await resultsOf(f.a.attemptId);
      expect(a1).toMatchObject({ published_by: cls.responsible.user.id });
      expect(a1.published_at).toBeInstanceOf(Date);
      expect(a1.published_at!.toISOString()).toBe(response.body.data.publishedAt);

      const [b1, b2] = await resultsOf(f.b.attemptId);
      expect(b1.published_at).toBeNull();
      expect(b1.published_by).toBeNull();
      expect(b2).toMatchObject({ version_no: 2, published_by: cls.responsible.user.id });
      expect(b2.published_at).not.toBeNull();

      const [d1] = await resultsOf(f.d.attemptId);
      expect(d1.published_at).toBeNull();
      expect(d1.published_by).toBeNull();
      await expect(resultsOf(f.c.attemptId)).resolves.toEqual([]);
    });

    it('AC-009-US2-01 the list of the assessment shows the published version of each line', async () => {
      const f = await fourAttempts();
      await publish(f.assessment.id).expect(200);
      const rows = (
        await cls.responsible.session.get(`/api/assessments/${f.assessment.id}/results`).expect(200)
      ).body.data as { attemptId: string; publishedVersionNo: number | null }[];
      const versionOf = (attemptId: string) =>
        rows.find((row) => row.attemptId === attemptId)?.publishedVersionNo;
      expect(versionOf(f.a.attemptId)).toBe(1);
      expect(versionOf(f.b.attemptId)).toBe(2);
      expect(versionOf(f.c.attemptId)).toBeNull();
      expect(versionOf(f.d.attemptId)).toBeNull();
    });

    it('AC-009-US2-01 AC-009-US2-02 an attempt submitted by the clock (auto_submitted) is published, notified and read by its student like a submitted one', async () => {
      const [byHand, byClock] = [await cls.student(), await cls.student()];
      // The assessment closes seconds after the start, so that the attempt can be auto-submitted.
      const assessment = await cls.exam.publish({ closeInSeconds: 4 });
      const manual = await submittedWithResult(prisma, {
        assessmentId: assessment.id,
        enrollmentId: byHand.enrollment.id,
        marks: [2, 0, 0],
      });
      const automatic = await submittedWithResult(prisma, {
        assessmentId: assessment.id,
        enrollmentId: byClock.enrollment.id,
        marks: [2, 2, 0],
        status: 'auto_submitted',
      });
      expect(automatic.attempt.status).toBe('auto_submitted');

      const response = await publish(assessment.id).expect(200);

      expect(response.body.data).toMatchObject({ publishedCount: 2 });
      for (const { attempt } of [manual, automatic]) {
        const [row] = await resultsOf(attempt.id);
        expect(row.published_at).not.toBeNull();
      }
      const notified = (await eventsOf(assessment.id)).flatMap((event) =>
        event.notifications.map((n) => n.recipient_id),
      );
      expect(notified.sort()).toEqual([byHand.user.id, byClock.user.id].sort());
      const own = await byClock.session.get('/api/me/results').expect(200);
      expect(own.body.data).toHaveLength(1);
      expect(own.body.data[0]).toMatchObject({
        attemptId: automatic.attempt.id,
        totalMarks: 4,
      });
    });

    it('AC-009-US2-02 writes one event result_published and one notification each for the students of a and b, with no mark', async () => {
      const f = await fourAttempts();
      await publish(f.assessment.id).expect(200);

      const events = await eventsOf(f.assessment.id);
      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({
        event_type: 'result_published',
        entity_type: 'assessment',
        entity_id: f.assessment.id,
        actor_id: cls.responsible.user.id,
        payload: { title: f.assessment.title, classId: cls.klass.id },
      });
      expect(Object.keys(events[0].payload as object).sort()).toEqual(['classId', 'title']);
      expect(events[0].notifications.map((n) => n.recipient_id).sort()).toEqual(
        [f.a.student.user.id, f.b.student.user.id].sort(),
      );
    });

    it('AC-009-US2-03 writes one audit row result.publish with the count and no mark', async () => {
      const f = await fourAttempts();
      await publish(f.assessment.id).expect(200);

      const rows = await auditOf(f.assessment.id);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        actor_id: cls.responsible.user.id,
        action: 'result.publish',
        entity_type: 'assessment',
        entity_id: f.assessment.id,
        new_data: { results_published: 2 },
      });
      expect(rows[0].new_data).toEqual({ results_published: 2 });
    });

    it('AC-009-US2-06 a second call publishes nothing and adds no event and no audit row', async () => {
      const f = await fourAttempts();
      await publish(f.assessment.id).expect(200);
      const second = await publish(f.assessment.id).expect(200);

      expect(second.body.data).toEqual({ publishedCount: 0, publishedAt: null });
      await expect(eventsOf(f.assessment.id)).resolves.toHaveLength(1);
      await expect(auditOf(f.assessment.id)).resolves.toHaveLength(1);
    });

    it('AC-009-US2-05 a later publication takes only the results that were not yet published and notifies only their students', async () => {
      const f = await fourAttempts();
      await publish(f.assessment.id).expect(200);
      // c submits and is graded after the first publication.
      await finalizeAttemptRow(prisma, { attemptId: f.c.attemptId, status: 'submitted' });
      await createResult(prisma, { attemptId: f.c.attemptId, marksByPosition: [2, 2, 0] });

      const third = await publish(f.assessment.id).expect(200);
      expect(third.body.data).toEqual({ publishedCount: 1, publishedAt: expect.any(String) });
      const [c1] = await resultsOf(f.c.attemptId);
      expect(c1).toMatchObject({ published_by: cls.responsible.user.id });

      const events = await eventsOf(f.assessment.id);
      expect(events).toHaveLength(2);
      expect(events[1].notifications.map((n) => n.recipient_id)).toEqual([f.c.student.user.id]);
      const audit = await auditOf(f.assessment.id);
      expect(audit.map((row) => row.new_data)).toEqual([
        { results_published: 2 },
        { results_published: 1 },
      ]);
    });
  });

  describe('a closed class and a cancelled assessment', () => {
    it('AC-009-US2-09 a closed class refuses with class_closed and publishes nothing', async () => {
      const closed = await createResultsClass(app, prisma, admin);
      const f = await fourAttempts(closed);
      await prisma.classes.update({ where: { id: closed.klass.id }, data: { status: 'closed' } });

      const response = await publish(f.assessment.id, closed.responsible.session).expect(409);
      expect(codeOf(response)).toBe('class_closed');
      expect(response.body.error.message).toBe('The class is closed. It is read-only.');
      await expect(
        prisma.results.count({
          where: { attempts: { assessment_id: f.assessment.id }, published_at: { not: null } },
        }),
      ).resolves.toBe(0);
      await expect(eventsOf(f.assessment.id)).resolves.toEqual([]);
      await expect(auditOf(f.assessment.id)).resolves.toEqual([]);
    });

    it('AC-009-US2-10 a cancelled assessment refuses with assessment_not_published, publishes nothing, and its results stay readable', async () => {
      const assessment = await cls.exam.publish();
      const s1 = await cls.student();
      const s2 = await cls.student();
      for (const student of [s1, s2]) {
        await submittedWithResult(prisma, {
          assessmentId: assessment.id,
          enrollmentId: student.enrollment.id,
          marks: [2, 1, 0],
        });
      }
      await cls.responsible.session
        .post(`/api/assessments/${assessment.id}/cancel`, { reason: 'Replaced by a new test' })
        .expect(200);

      const response = await publish(assessment.id).expect(409);
      expect(codeOf(response)).toBe('assessment_not_published');
      expect(response.body.error.message).toBe(PUBLISH_MESSAGE);
      await expect(
        prisma.results.count({
          where: { attempts: { assessment_id: assessment.id }, published_at: { not: null } },
        }),
      ).resolves.toBe(0);
      await expect(eventsOf(assessment.id)).resolves.toEqual([]);
      await expect(auditOf(assessment.id)).resolves.toEqual([]);

      for (const session of [cls.responsible.session, cls.supporting.session]) {
        const rows = await session.get(`/api/assessments/${assessment.id}/results`).expect(200);
        expect(rows.body.data).toHaveLength(2);
      }
    });
  });

  describe('two lecturers at the same moment, the database guard and the routes that do not exist', () => {
    it('AC-009-US2-01 AC-009-US2-02 two publications at the same moment publish each result once and notify each student once', async () => {
      const assessment = await cls.exam.publish();
      const students = [await cls.student(), await cls.student(), await cls.student()];
      for (const student of students) {
        await submittedWithResult(prisma, {
          assessmentId: assessment.id,
          enrollmentId: student.enrollment.id,
          marks: [2, 0, 0],
        });
      }

      const answers = await Promise.all([
        publish(assessment.id).then((r) => r),
        publish(assessment.id).then((r) => r),
      ]);
      expect(answers.map((answer) => answer.status)).toEqual([200, 200]);
      const counts = answers.map((answer) => answer.body.data.publishedCount as number);
      expect(counts.reduce((sum, count) => sum + count, 0)).toBe(3);

      const published = await prisma.results.count({
        where: { attempts: { assessment_id: assessment.id }, published_at: { not: null } },
      });
      expect(published).toBe(3);
      const notified = (await eventsOf(assessment.id)).flatMap((event) =>
        event.notifications.map((n) => n.recipient_id),
      );
      expect(notified.sort()).toEqual(students.map((s) => s.user.id).sort());
    });

    it('AC-009-US2-07 the database refuses to clear or change a publication (results_published_once)', async () => {
      const assessment = await cls.exam.publish();
      const student = await cls.student();
      const { result } = await submittedWithResult(prisma, {
        assessmentId: assessment.id,
        enrollmentId: student.enrollment.id,
        marks: [2, 0, 0],
        publishedBy: cls.responsible.user.id,
      });
      const refusal = (statement: Promise<unknown>) =>
        statement.then(
          () => undefined,
          (error: unknown) => ruleIdOf(error),
        );

      await expect(
        refusal(
          prisma.$executeRaw`UPDATE results SET published_at = NULL WHERE id = ${result!.id}::uuid`,
        ),
      ).resolves.toBe('results_published_once');
      await expect(
        refusal(
          prisma.$executeRaw`UPDATE results SET published_at = now() - interval '1 day' WHERE id = ${result!.id}::uuid`,
        ),
      ).resolves.toBe('results_published_once');
    });

    it('AC-009-US2-07 offers no route that withdraws a publication', async () => {
      const assessment = await cls.exam.publish();
      const session = cls.responsible.session;
      await session.delete(`/api/assessments/${assessment.id}/results/publish`).expect(404);
      await session.post(`/api/assessments/${assessment.id}/results/unpublish`).expect(404);
    });

    it('AC-009-US2-01 a cancellation that holds the attempt first leaves it out: no publication, no notification for it', async () => {
      const assessment = await cls.exam.publish();
      const [a, b] = [await cls.student(), await cls.student()];
      const attemptA = await submittedWithResult(prisma, {
        assessmentId: assessment.id,
        enrollmentId: a.enrollment.id,
        marks: [2, 2, 0],
      });
      const attemptB = await submittedWithResult(prisma, {
        assessmentId: assessment.id,
        enrollmentId: b.enrollment.id,
        marks: [1, 0, 0],
      });

      // The trigger of a cancellation of feature 010 sets the attempt to cancelled in its own transaction.
      const held = await holdTransaction(
        prisma,
        (tx) =>
          tx.$executeRaw`UPDATE attempts SET status = 'cancelled' WHERE id = ${attemptA.attempt.id}::uuid`,
      );
      const publishing = publish(assessment.id).then((response) => response);
      const outcome = await waitForLockWaiters(prisma, 1, 3000)
        .then(
          () => 'waiting' as const,
          () => 'not waiting' as const,
        )
        .finally(() => held.commit());
      const answer = await publishing;

      expect(answer.status).toBe(200);
      expect(outcome).toBe('waiting');
      expect(answer.body.data).toMatchObject({ publishedCount: 1 });
      const [rowA] = await resultsOf(attemptA.attempt.id);
      expect(rowA.published_at).toBeNull();
      expect(rowA.published_by).toBeNull();
      const [rowB] = await resultsOf(attemptB.attempt.id);
      expect(rowB.published_at).not.toBeNull();
      const events = await eventsOf(assessment.id);
      expect(events.flatMap((event) => event.notifications.map((n) => n.recipient_id))).toEqual([
        b.user.id,
      ]);
    });
  });
  describe('the checks inside the transaction decide (plan.md D4 step 1, "Lock order" of feature 010)', () => {
    /** A class of its own, with one published assessment and one submitted attempt with a result. */
    const ownClassWithAttempt = async () => {
      const own = await createResultsClass(app, prisma, admin);
      const assessment = await own.exam.publish();
      const student = await own.student();
      const { attempt } = await submittedWithResult(prisma, {
        assessmentId: assessment.id,
        enrollmentId: student.enrollment.id,
        marks: [2, 0, 0],
      });
      return { own, assessment, student, attemptId: attempt.id };
    };
    const nothingPublished = async (assessmentId: string, attemptId: string) => {
      const [row] = await resultsOf(attemptId);
      expect(row.published_at).toBeNull();
      expect(row.published_by).toBeNull();
      await expect(eventsOf(assessmentId)).resolves.toEqual([]);
      await expect(auditOf(assessmentId)).resolves.toEqual([]);
    };

    it('AC-009-US2-01 a change of the responsible lecturer that holds the class row first: the former lecturer is refused, and nothing is published', async () => {
      const f = await ownClassWithAttempt();
      // The change of the responsible lecturer of ClassesService locks the class row (FOR NO KEY UPDATE).
      const held = await holdTransaction(prisma, async (tx) => {
        await tx.$queryRaw`
          SELECT id FROM classes WHERE id = ${f.own.klass.id}::uuid FOR NO KEY UPDATE`;
        const at = new Date();
        await tx.teaching_assignments.updateMany({
          where: {
            class_id: f.own.klass.id,
            lecturer_id: { in: [f.own.responsible.user.id, f.own.supporting.user.id] },
            valid_to: null,
          },
          data: { valid_to: at, end_reason: 'Replaced as responsible lecturer' },
        });
        await tx.teaching_assignments.create({
          data: {
            class_id: f.own.klass.id,
            lecturer_id: f.own.supporting.user.id,
            teaching_role: 'responsible',
            assigned_by: admin.user.id,
            valid_from: at,
          },
        });
      });
      // The early check, before the transaction, still sees the former lecturer as responsible.
      const publishing = publish(f.assessment.id, f.own.responsible.session).then((r) => r);
      const outcome = await waitForLockWaiters(prisma, 1, 3000)
        .then(
          () => 'waiting' as const,
          () => 'not waiting' as const,
        )
        .finally(() => held.commit());
      const answer = await publishing;

      expect(outcome).toBe('waiting');
      expect(answer.status).toBe(403);
      expect(codeOf(answer)).toBe('not_allowed');
      await nothingPublished(f.assessment.id, f.attemptId);
    });

    it('AC-009-US2-01 the results lock of the assessment (the one of the regrading of feature 010) makes the publication wait, and it completes when the lock is released', async () => {
      const f = await ownClassWithAttempt();
      const held = await holdTransaction(prisma, (tx) =>
        lockAssessmentResults(tx, f.assessment.id),
      );
      let answered = false;
      const publishing = publish(f.assessment.id, f.own.responsible.session).then((r) => {
        answered = true;
        return r;
      });
      const outcome = await waitForLockWaiters(prisma, 1, 3000)
        .then(
          () => 'waiting' as const,
          () => 'not waiting' as const,
        )
        .finally(() => held.commit());
      const stillWaiting = !answered;
      const answer = await publishing;

      expect(outcome).toBe('waiting');
      expect(stillWaiting).toBe(true);
      expect(answer.status).toBe(200);
      expect(answer.body.data.publishedCount).toBe(1);
      const [row] = await resultsOf(f.attemptId);
      expect(row.published_at).not.toBeNull();
    });

    it('AC-009-US2-10 a cancellation of the assessment that holds its row first: nothing is published, with the refusal assessment_not_published', async () => {
      const f = await ownClassWithAttempt();
      const held = await holdTransaction(
        prisma,
        (tx) =>
          tx.$executeRaw`
            UPDATE assessments SET status = 'cancelled' WHERE id = ${f.assessment.id}::uuid`,
      );
      const publishing = publish(f.assessment.id, f.own.responsible.session).then((r) => r);
      const outcome = await waitForLockWaiters(prisma, 1, 3000)
        .then(
          () => 'waiting' as const,
          () => 'not waiting' as const,
        )
        .finally(() => held.commit());
      const answer = await publishing;

      expect(outcome).toBe('waiting');
      expect(answer.status).toBe(409);
      expect(codeOf(answer)).toBe('assessment_not_published');
      expect(answer.body.error.message).toBe(PUBLISH_MESSAGE);
      await nothingPublished(f.assessment.id, f.attemptId);
    });
  });
});
