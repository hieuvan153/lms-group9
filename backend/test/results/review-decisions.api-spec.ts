import { afterAll, afterEach, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { lockAssessmentResults } from '../../src/results/result-locks.js';
import { ruleIdOf } from '../../src/prisma/db-error.js';
import { DbClock } from '../../src/prisma/db-clock.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { createReviewRequest, finalizeAttemptRow } from '../helpers/factories.js';
import { holdTransaction, waitForLockWaiters } from '../helpers/locks.js';
import { codeOf, createResultsClass, type ResultsClass } from './helpers.js';
import {
  DAY_MS,
  deadlineOf,
  firstPublishedAt,
  publishedAttemptOf,
  publishedCorrection,
} from './review-helpers.js';

describe('deciding a review request and correcting the score (US-5.8, feature 010)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: SignedIn;
  let cls: ResultsClass;
  let clock: Date | null = null;

  beforeAll(async () => {
    app = await createTestApp((builder) => {
      builder.overrideProvider(DbClock).useValue({ now: async () => clock ?? new Date() });
    });
    prisma = app.get(PrismaService);
    admin = await loginAs(app, 'admin@lms.test');
    cls = await createResultsClass(app, prisma, admin);
  }, 60_000);
  afterEach(() => {
    clock = null;
  });
  afterAll(() => app.close());

  /** A student with a published result [0, 1, 0] (items of 2 marks) and an open request. */
  const openRequest = async (options: { target?: 'whole' | number; klass?: ResultsClass } = {}) => {
    const klass = options.klass ?? cls;
    const attempt = await publishedAttemptOf(prisma, klass, { marks: [0, 1, 0] });
    const request = await createReviewRequest(prisma, {
      attemptId: attempt.attemptId,
      assessmentItemId:
        options.target === undefined || options.target === 'whole'
          ? undefined
          : attempt.itemIds[options.target - 1],
      reason: 'Please check my answer.',
    });
    return { ...attempt, request };
  };
  type Open = Awaited<ReturnType<typeof openRequest>>;

  const decide = (session: SignedIn, requestId: string, body: object) =>
    session.post(`/api/review-requests/${requestId}/decision`, body);
  const accept = (f: Open, mark = 2, body: object = {}) =>
    decide(cls.responsible.session, f.request.id, {
      decision: 'accepted',
      note: 'The answer is accepted.',
      itemMarks: [{ assessmentItemId: f.itemIds[2], awardedMark: mark }],
      baseVersionNo: 1,
      ...body,
    });
  const reject = (f: Open, body: object = {}) =>
    decide(cls.responsible.session, f.request.id, {
      decision: 'rejected',
      note: 'The answer is wrong.',
      ...body,
    });
  const versionsOf = (attemptId: string) =>
    prisma.results.findMany({
      where: { attempt_id: attemptId },
      orderBy: { version_no: 'asc' },
      include: { result_item_marks: { orderBy: { assessment_items: { position: 'asc' } } } },
    });
  const eventsOf = (requestId: string) =>
    prisma.notification_events.findMany({
      where: { entity_id: requestId },
      include: { notifications: true },
    });
  const auditOf = (entityId: string, action: string) =>
    prisma.audit_logs.findMany({ where: { entity_id: entityId, action } });

  /** A refused decision leaves the request open and writes no version, no notification, no audit row. */
  const expectNothingWritten = async (f: Open, versions = 1) => {
    await expect(
      prisma.review_requests.findUniqueOrThrow({ where: { id: f.request.id } }),
    ).resolves.toMatchObject({
      status: 'open',
      decided_by: null,
      decision_note: null,
      closed_at: null,
    });
    const rows = await versionsOf(f.attemptId);
    expect(rows).toHaveLength(versions);
    await expect(eventsOf(f.request.id)).resolves.toEqual([]);
    await expect(auditOf(f.request.id, 'review_request.decide')).resolves.toEqual([]);
    for (const row of rows) {
      await expect(auditOf(row.id, 'result.correct')).resolves.toEqual([]);
    }
  };

  describe('the list of the class', () => {
    it('AC-010-US2-01 both lecturers list the requests of the class newest first with student, assessment and target; the status filter and the pagination work (class list)', async () => {
      const own = await createResultsClass(app, prisma, admin);
      const first = await openRequest({ klass: own });
      const second = await openRequest({ klass: own, target: 2 });
      const third = await openRequest({ klass: own });
      await prisma.review_requests.update({
        where: { id: first.request.id },
        data: {
          status: 'rejected',
          decided_by: own.responsible.user.id,
          decision_note: 'The key is right.',
        },
      });
      const path = `/api/classes/${own.klass.id}/review-requests`;

      for (const lecturer of [own.responsible.session, own.supporting.session]) {
        const all = await lecturer.get(path).expect(200);
        expect(all.body.data.map((r: { id: string }) => r.id)).toEqual([
          third.request.id,
          second.request.id,
          first.request.id,
        ]);
        expect(all.body.meta).toMatchObject({ total: 3, page: 1 });
        const profile = await prisma.student_profiles.findUniqueOrThrow({
          where: { user_id: second.student.user.id },
        });
        expect(all.body.data[1]).toMatchObject({
          id: second.request.id,
          attemptId: second.attemptId,
          assessment: { id: second.assessment.id, title: second.assessment.title },
          student: {
            id: second.student.user.id,
            studentCode: profile.student_code,
            fullName: second.student.user.full_name,
          },
          item: { assessmentItemId: second.itemIds[1], position: 2 },
          reason: 'Please check my answer.',
          status: 'open',
        });
        expect(all.body.data[0].item).toBeNull();
      }

      const open = await own.responsible.session.get(`${path}?status=open`).expect(200);
      expect(open.body.data.map((r: { id: string }) => r.id)).toEqual([
        third.request.id,
        second.request.id,
      ]);
      const rejected = await own.responsible.session.get(`${path}?status=rejected`).expect(200);
      expect(rejected.body.data.map((r: { id: string }) => r.id)).toEqual([first.request.id]);
      expect(rejected.body.data[0]).toMatchObject({
        decisionNote: 'The key is right.',
        decidedBy: { id: own.responsible.user.id },
      });

      const page2 = await own.responsible.session.get(`${path}?limit=2&page=2`).expect(200);
      expect(page2.body.data.map((r: { id: string }) => r.id)).toEqual([first.request.id]);
      expect(page2.body.meta).toEqual({ total: 3, page: 2, limit: 2 });
      await own.responsible.session.get(`${path}?status=withdrawn`).expect(400);
    });
  });

  describe('accepting a request', () => {
    it('AC-010-US2-02 an acceptance creates the published version 2 with the new marks and the note, closes the request, notifies the student and writes the audit rows (accepted)', async () => {
      const f = await openRequest({ target: 3 });

      const response = await accept(f, 2, { note: '  "stand up" is the same answer.  ' }).expect(
        200,
      );

      expect(response.body.data).toMatchObject({
        id: f.request.id,
        status: 'accepted',
        decidedBy: { id: cls.responsible.user.id },
        decisionNote: '"stand up" is the same answer.',
        closedAt: expect.any(String),
        resultingVersionNo: 2,
      });
      const [v1, v2] = await versionsOf(f.attemptId);
      expect(v1.total_marks?.toFixed(2)).toBe('1.00');
      expect(v2).toMatchObject({
        version_no: 2,
        basis: 'review',
        review_request_id: f.request.id,
        change_reason: '"stand up" is the same answer.',
        created_by: cls.responsible.user.id,
        published_by: cls.responsible.user.id,
      });
      expect(v2.total_marks?.toFixed(2)).toBe('3.00');
      expect(v2.published_at).toBeInstanceOf(Date);
      expect(v2.result_item_marks.map((row) => row.awarded_mark.toFixed(2))).toEqual([
        '0.00',
        '1.00',
        '2.00',
      ]);
      await expect(
        prisma.review_requests.findUniqueOrThrow({ where: { id: f.request.id } }),
      ).resolves.toMatchObject({
        status: 'accepted',
        decided_by: cls.responsible.user.id,
        decision_note: '"stand up" is the same answer.',
        closed_at: expect.any(Date),
      });

      const events = await eventsOf(f.request.id);
      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({
        event_type: 'review_decision',
        entity_type: 'review_request',
        actor_id: cls.responsible.user.id,
        payload: {
          title: f.assessment.title,
          classId: cls.klass.id,
          attemptId: f.attemptId,
          decision: 'accepted',
        },
      });
      expect(Object.keys(events[0].payload as object).sort()).toEqual(
        ['attemptId', 'classId', 'decision', 'title'].sort(),
      );
      expect(events[0].notifications.map((n) => n.recipient_id)).toEqual([f.student.user.id]);

      const [decideRow] = await auditOf(f.request.id, 'review_request.decide');
      expect(decideRow).toMatchObject({
        actor_id: cls.responsible.user.id,
        entity_type: 'review_request',
        old_data: { status: 'open' },
        new_data: { status: 'accepted', result_id: v2.id },
        reason: '"stand up" is the same answer.',
      });
      const correctRows = await auditOf(v2.id, 'result.correct');
      expect(correctRows).toHaveLength(1);
      expect(correctRows[0]).toMatchObject({
        actor_id: cls.responsible.user.id,
        entity_type: 'result',
        old_data: { result_id: v1.id, version_no: 1 },
        new_data: { version_no: 2, basis: 'review' },
      });
      await expect(auditOf(f.request.id, 'result.correct')).resolves.toEqual([]);
    });

    it('AC-010-US2-08 the audit rows of an acceptance hold the version numbers and the reason and no mark (audit)', async () => {
      const f = await openRequest({ target: 3 });
      await accept(f, 2).expect(200);
      const [, v2] = await versionsOf(f.attemptId);
      const rows = [
        ...(await auditOf(f.request.id, 'review_request.decide')),
        ...(await auditOf(v2.id, 'result.correct')),
      ];
      expect(rows).toHaveLength(2);
      for (const row of rows) {
        const text = JSON.stringify([row.old_data, row.new_data]);
        expect(text).not.toMatch(/mark|total|awarded/i);
        expect(row.reason).toBe('The answer is accepted.');
      }
    });

    it('AC-010-US1-08 the student reads the decision, the note, the time and the resulting version, and may send a new request for the same target (accepted)', async () => {
      const f = await openRequest({ target: 3 });
      await accept(f, 2).expect(200);

      const read = await f.student.session
        .get(`/api/attempts/${f.attemptId}/review-requests`)
        .expect(200);
      expect(read.body.data.requests[0]).toMatchObject({
        id: f.request.id,
        status: 'accepted',
        decisionNote: 'The answer is accepted.',
        closedAt: expect.any(String),
        resultingVersionNo: 2,
      });
      await f.student.session
        .post(`/api/attempts/${f.attemptId}/review-requests`, {
          reason: 'And question 2?',
          assessmentItemId: f.itemIds[1],
        })
        .expect(201);
    });

    it('AC-010-US1-10 the reviewDeadline is the same before and after an acceptance (reviewDeadline unchanged)', async () => {
      const f = await openRequest({ target: 3 });
      const path = `/api/attempts/${f.attemptId}/review-requests`;
      const before = await f.student.session.get(path).expect(200);
      await accept(f, 2).expect(200);
      const after = await f.student.session.get(path).expect(200);
      expect(after.body.data.reviewDeadline).toBe(before.body.data.reviewDeadline);
      expect(after.body.data.reviewDeadline).toBe(
        deadlineOf(await firstPublishedAt(prisma, f.attemptId)).toISOString(),
      );
      expect(after.body.data.windowOpen).toBe(true);
    });

    it('AC-010-US2-03 a rejection with a note keeps the result, notifies the student and writes one review_request.decide row (rejected)', async () => {
      const f = await openRequest();

      const response = await reject(f).expect(200);

      expect(response.body.data).toMatchObject({
        status: 'rejected',
        decidedBy: { id: cls.responsible.user.id },
        decisionNote: 'The answer is wrong.',
        closedAt: expect.any(String),
        resultingVersionNo: null,
      });
      await expect(versionsOf(f.attemptId)).resolves.toHaveLength(1);
      const events = await eventsOf(f.request.id);
      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({
        event_type: 'review_decision',
        payload: {
          title: f.assessment.title,
          classId: cls.klass.id,
          attemptId: f.attemptId,
          decision: 'rejected',
        },
      });
      expect(events[0].notifications.map((n) => n.recipient_id)).toEqual([f.student.user.id]);
      const rows = await auditOf(f.request.id, 'review_request.decide');
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        old_data: { status: 'open' },
        new_data: { status: 'rejected' },
        reason: 'The answer is wrong.',
      });
      for (const row of await versionsOf(f.attemptId)) {
        await expect(auditOf(row.id, 'result.correct')).resolves.toEqual([]);
      }
    });
  });

  describe('earlier versions stay readable (SC-003)', () => {
    it('AC-010-US2-09 after an acceptance versions 1 and 2 are readable through the lecturer view with their totals and reasons, and version 1 is what it was (versions)', async () => {
      const f = await openRequest({ target: 3 });
      const snapshot = await versionsOf(f.attemptId);

      await accept(f, 2).expect(200);

      const after = await versionsOf(f.attemptId);
      expect(after).toHaveLength(2);
      expect(after[0]).toEqual(snapshot[0]);
      const { body } = await cls.responsible.session
        .get(`/api/attempts/${f.attemptId}/result`)
        .expect(200);
      expect(
        body.data.versions.map(
          (v: {
            versionNo: number;
            totalMarks: number;
            basis: string;
            changeReason: string | null;
          }) => [v.versionNo, v.totalMarks, v.basis, v.changeReason],
        ),
      ).toEqual([
        [2, 3, 'review', 'The answer is accepted.'],
        [1, 1, 'auto', null],
      ]);
    });
  });

  describe('refusals', () => {
    it('AC-010-US2-04 a body that does not fit the decision answers 400 and writes nothing (400)', async () => {
      const f = await openRequest({ target: 3 });
      const mark = (awardedMark: unknown) => ({ assessmentItemId: f.itemIds[2], awardedMark });
      const bodies: object[] = [
        { decision: 'accepted', note: 'Ok', baseVersionNo: 1 },
        { decision: 'accepted', note: 'Ok', itemMarks: [], baseVersionNo: 1 },
        { decision: 'accepted', note: 'Ok', itemMarks: [mark(2)] },
        { decision: 'accepted', note: 'Ok', itemMarks: [mark(2)], baseVersionNo: 0 },
        { decision: 'rejected', note: 'No', itemMarks: [mark(2)] },
        { decision: 'rejected', note: 'No', baseVersionNo: 1 },
        { decision: 'rejected' },
        { decision: 'rejected', note: '   ' },
        { decision: 'rejected', note: 'a'.repeat(2001) },
        { decision: 'accepted', itemMarks: [mark(2)], baseVersionNo: 1 },
        { decision: 'maybe', note: 'Ok' },
        { decision: 'accepted', note: 'Ok', itemMarks: [mark(2), mark(1)], baseVersionNo: 1 },
        { decision: 'accepted', note: 'Ok', itemMarks: [mark(1.001)], baseVersionNo: 1 },
        { decision: 'accepted', note: 'Ok', itemMarks: [mark(0.0000001)], baseVersionNo: 1 },
        { decision: 'accepted', note: 'Ok', itemMarks: [mark('2')], baseVersionNo: 1 },
        {
          decision: 'accepted',
          note: 'Ok',
          itemMarks: [{ assessmentItemId: 'not-a-uuid', awardedMark: 2 }],
          baseVersionNo: 1,
        },
      ];
      for (const body of bodies) {
        const response = await decide(cls.responsible.session, f.request.id, body);
        expect({ body, status: response.status }).toEqual({ body, status: 400 });
        expect(codeOf(response)).toBe('validation_failed');
      }
      await expectNothingWritten(f);
    });

    it('AC-010-US2-05 a negative mark answers 400 (negative)', async () => {
      const f = await openRequest({ target: 3 });
      const response = await accept(f, -1).expect(400);
      expect(codeOf(response)).toBe('validation_failed');
      await expectNothingWritten(f);
    });

    it('AC-010-US2-05 a mark above the maximum of its question answers 409 result_item_marks_valid and the request stays open (above maximum)', async () => {
      const f = await openRequest({ target: 3 });
      const response = await accept(f, 3).expect(409);
      expect(codeOf(response)).toBe('result_item_marks_valid');
      await expectNothingWritten(f);
    });

    it('AC-010-US2-05 a question of another assessment answers 409 result_item_marks_valid and writes nothing (item of another assessment)', async () => {
      const f = await openRequest({ target: 3 });
      const other = await cls.exam.publish();
      const response = await decide(cls.responsible.session, f.request.id, {
        decision: 'accepted',
        note: 'Ok',
        itemMarks: [{ assessmentItemId: other.assessment_items[0].id, awardedMark: 1 }],
        baseVersionNo: 1,
      }).expect(409);
      expect(codeOf(response)).toBe('result_item_marks_valid');
      await expectNothingWritten(f);
    });

    it('AC-010-US2-04 an acceptance with the marks the result already has answers 409 review_no_change (no change)', async () => {
      const f = await openRequest({ target: 3 });
      const response = await accept(f, 0).expect(409);
      expect(codeOf(response)).toBe('review_no_change');
      expect(response.body.error.message).toBe('An accepted review must change at least one mark.');
      await expectNothingWritten(f);
    });

    it('AC-010-US2-07 a decided request cannot be decided again, by an acceptance or a rejection (decided twice)', async () => {
      const f = await openRequest({ target: 3 });
      await accept(f, 2).expect(200);
      for (const again of [() => accept(f, 1), () => reject(f)]) {
        const response = await again().expect(409);
        expect(codeOf(response)).toBe('review_requests_final');
        expect(response.body.error.message).toBe('This review request has already been decided.');
      }
      await expect(versionsOf(f.attemptId)).resolves.toHaveLength(2);
      await expect(eventsOf(f.request.id)).resolves.toHaveLength(1);
      await expect(auditOf(f.request.id, 'review_request.decide')).resolves.toHaveLength(1);

      const g = await openRequest();
      await reject(g).expect(200);
      const accepted = await accept(g, 2).expect(409);
      expect(codeOf(accepted)).toBe('review_requests_final');
      await expect(versionsOf(g.attemptId)).resolves.toHaveLength(1);
    });

    it('AC-010-US2-10 after the attempt is cancelled an acceptance answers 409 attempt_cancelled and adds no version, while a rejection works (attempt cancelled)', async () => {
      const f = await openRequest({ target: 3 });
      await finalizeAttemptRow(prisma, { attemptId: f.attemptId, status: 'cancelled' });

      const refused = await accept(f, 2).expect(409);
      expect(codeOf(refused)).toBe('attempt_cancelled');
      await expectNothingWritten(f);

      await reject(f).expect(200);
      await expect(versionsOf(f.attemptId)).resolves.toHaveLength(1);
    });
  });

  describe('the review period and the cancellation of the assessment', () => {
    it('AC-010-US2-11 a request sent in time is decided after the review period has ended (decided after the period)', async () => {
      const f = await openRequest({ target: 3 });
      clock = new Date(deadlineOf(await firstPublishedAt(prisma, f.attemptId)).getTime() + DAY_MS);

      const response = await accept(f, 2).expect(200);

      expect(response.body.data).toMatchObject({ status: 'accepted', resultingVersionNo: 2 });
      const [, v2] = await versionsOf(f.attemptId);
      expect(v2.published_at).toBeInstanceOf(Date);
    });

    it('AC-010-US2-12 a request sent before the assessment was cancelled is accepted afterwards: version 2 is published at once and the student is notified (sent before the cancellation)', async () => {
      const f = await openRequest({ target: 3 });
      await cls.responsible.session
        .post(`/api/assessments/${f.assessment.id}/cancel`, { reason: 'The answer key was wrong.' })
        .expect(200);

      const response = await accept(f, 2).expect(200);

      expect(response.body.data).toMatchObject({ status: 'accepted', resultingVersionNo: 2 });
      const [, v2] = await versionsOf(f.attemptId);
      expect(v2.published_at).toBeInstanceOf(Date);
      expect(v2.published_by).toBe(cls.responsible.user.id);
      const events = await eventsOf(f.request.id);
      expect(events.flatMap((e) => e.notifications.map((n) => n.recipient_id))).toEqual([
        f.student.user.id,
      ]);
    });
  });

  describe('two operations at the same moment (plan.md "Lock order")', () => {
    it('AC-010-US2-02 two acceptances of two requests of one attempt with the same baseVersionNo: one answers 200 with version 2 and the other 409 result_changed, and the refused request stays open (stale version)', async () => {
      const f = await openRequest({ target: 3 });
      const second = await createReviewRequest(prisma, {
        attemptId: f.attemptId,
        assessmentItemId: f.itemIds[1],
        reason: 'And question 2.',
      });
      const send = (requestId: string, itemId: string, mark: number) =>
        decide(cls.responsible.session, requestId, {
          decision: 'accepted',
          note: 'Accepted.',
          itemMarks: [{ assessmentItemId: itemId, awardedMark: mark }],
          baseVersionNo: 1,
        }).then((response) => response);

      const answers = await Promise.all([
        send(f.request.id, f.itemIds[2], 2),
        send(second.id, f.itemIds[1], 2),
      ]);

      expect(answers.map((a) => a.status).sort()).toEqual([200, 409]);
      const refused = answers.find((a) => a.status === 409)!;
      const accepted = answers.find((a) => a.status === 200)!;
      expect(codeOf(refused)).toBe('result_changed');
      expect(refused.body.error.message).toBe('The result was changed. Reload the page.');
      expect(accepted.body.data.resultingVersionNo).toBe(2);
      await expect(versionsOf(f.attemptId)).resolves.toHaveLength(2);
      const refusedId = accepted.body.data.id === f.request.id ? second.id : f.request.id;
      await expect(
        prisma.review_requests.findUniqueOrThrow({ where: { id: refusedId } }),
      ).resolves.toMatchObject({ status: 'open', decided_by: null, closed_at: null });
      await expect(eventsOf(refusedId)).resolves.toEqual([]);
      await expect(auditOf(refusedId, 'review_request.decide')).resolves.toEqual([]);
      const versions = await versionsOf(f.attemptId);
      await expect(auditOf(versions[1].id, 'result.correct')).resolves.toHaveLength(1);
    });

    it('AC-010-US2-02 a version 2 made after the lecturer read version 1 (as a regrading does) makes an acceptance with baseVersionNo 1 answer 409 result_changed and the request stays open (stale version)', async () => {
      const f = await openRequest({ target: 3 });
      await publishedCorrection(prisma, cls, f.attemptId, [0, 1, 1]);

      const response = await accept(f, 2).expect(409);

      expect(codeOf(response)).toBe('result_changed');
      await expectNothingWritten(f, 2);

      const retry = await accept(f, 2, { baseVersionNo: 2 }).expect(200);
      expect(retry.body.data.resultingVersionNo).toBe(3);
    });

    it('AC-010-US2-10 an attempt cancelled while the acceptance waits for the results lock is seen: 409 attempt_cancelled, no version, no notification, the request stays open (cancelled while waiting)', async () => {
      const f = await openRequest({ target: 3 });
      const held = await holdTransaction(prisma, (tx) =>
        lockAssessmentResults(tx, f.assessment.id),
      );
      const pending = accept(f, 2).then((response) => response);
      let answer: Awaited<typeof pending>;
      try {
        await waitForLockWaiters(prisma, 1, 5000);
        await finalizeAttemptRow(prisma, { attemptId: f.attemptId, status: 'cancelled' });
      } finally {
        await held.commit();
        answer = await pending;
      }

      expect(answer.status).toBe(409);
      expect(codeOf(answer)).toBe('attempt_cancelled');
      await expectNothingWritten(f);
    });

    it('AC-010-US2-07 a direct update of a decided request is refused by the rule review_requests_final (direct update)', async () => {
      const f = await openRequest();
      await reject(f).expect(200);

      const error = await prisma.$executeRaw`
        UPDATE review_requests SET decision_note = 'x' WHERE id = ${f.request.id}::uuid`.then(
        () => undefined,
        (caught: unknown) => caught,
      );

      expect(ruleIdOf(error)).toBe('review_requests_final');
      await expect(
        prisma.review_requests.findUniqueOrThrow({ where: { id: f.request.id } }),
      ).resolves.toMatchObject({ decision_note: 'The answer is wrong.' });
    });
  });
});
