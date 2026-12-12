import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DbClock } from '../../src/prisma/db-clock.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { pause } from '../attempts/helpers.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { createSubmittedAttempt, setEnrollmentStatus } from '../helpers/factories.js';
import { codeOf, createResultsClass, type ResultsClass } from './helpers.js';
import {
  deadlineOf,
  firstPublishedAt,
  publishedAttemptOf,
  publishedCorrection,
} from './review-helpers.js';

const CANCELLED_MESSAGE = 'This assessment was cancelled. A review cannot be requested.';
const WINDOW_MESSAGE =
  'The review period of 7 days after the first publication of the result has ended.';

describe('review requests of a published result (US-5.7, feature 010)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: SignedIn;
  let cls: ResultsClass;
  /** When set, the server clock of the API is this instant (the review period is checked with it). */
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

  const post = (session: SignedIn, attemptId: string, body: object) =>
    session.post(`/api/attempts/${attemptId}/review-requests`, body);
  const state = (session: SignedIn, attemptId: string) =>
    session.get(`/api/attempts/${attemptId}/review-requests`);
  const countOf = (attemptId: string) =>
    prisma.review_requests.count({ where: { attempt_id: attemptId } });
  const cancelAssessment = (assessmentId: string) =>
    cls.responsible.session
      .post(`/api/assessments/${assessmentId}/cancel`, { reason: 'The answer key was wrong.' })
      .expect(200);

  describe('sending a request', () => {
    it('AC-010-US1-01 a request for the whole result is saved as open and assigned to the responsible lecturer; nobody is notified and no audit row is written (whole result)', async () => {
      const { student: x, assessment, attemptId } = await publishedAttemptOf(prisma, cls);
      const notificationsBefore = await prisma.notifications.count({
        where: { recipient_id: cls.responsible.user.id },
      });
      const auditBefore = await prisma.audit_logs.count({ where: { actor_id: x.user.id } });

      const response = await post(x.session, attemptId, {
        reason: '  My answer to question 3 was right.  ',
      }).expect(201);

      expect(response.body.data).toMatchObject({
        attemptId,
        attemptNo: 1,
        assessment: { id: assessment.id, title: assessment.title },
        item: null,
        reason: 'My answer to question 3 was right.',
        status: 'open',
        submittedAt: expect.any(String),
        closedAt: null,
        decidedBy: null,
        decisionNote: null,
        resultingVersionNo: null,
      });
      expect(response.body.data).not.toHaveProperty('student');
      const id = response.body.data.id as string;
      await expect(
        prisma.review_requests.findUniqueOrThrow({ where: { id } }),
      ).resolves.toMatchObject({
        attempt_id: attemptId,
        assessment_item_id: null,
        reason: 'My answer to question 3 was right.',
        status: 'open',
        assigned_to: cls.responsible.user.id,
        closed_at: null,
        decided_by: null,
      });
      await expect(prisma.notification_events.count({ where: { entity_id: id } })).resolves.toBe(0);
      await expect(prisma.audit_logs.count({ where: { entity_id: id } })).resolves.toBe(0);
      await expect(
        prisma.notifications.count({ where: { recipient_id: cls.responsible.user.id } }),
      ).resolves.toBe(notificationsBefore);
      await expect(prisma.audit_logs.count({ where: { actor_id: x.user.id } })).resolves.toBe(
        auditBefore,
      );
    });

    it('AC-010-US1-02 a request for one question is saved with the position of the question (item)', async () => {
      const { student: x, attemptId, itemIds } = await publishedAttemptOf(prisma, cls);
      const response = await post(x.session, attemptId, {
        reason: 'Please check question 2.',
        assessmentItemId: itemIds[1],
      }).expect(201);
      expect(response.body.data).toMatchObject({
        status: 'open',
        item: { assessmentItemId: itemIds[1], position: 2 },
      });
      await expect(
        prisma.review_requests.findUniqueOrThrow({ where: { id: response.body.data.id } }),
      ).resolves.toMatchObject({ assessment_item_id: itemIds[1] });
    });

    it('AC-010-US1-03 a second request for the same question, or for the whole result twice, is refused with uq_review_requests_open (duplicate)', async () => {
      const { student: x, attemptId, itemIds } = await publishedAttemptOf(prisma, cls);
      await post(x.session, attemptId, { reason: 'One', assessmentItemId: itemIds[2] }).expect(201);
      const again = await post(x.session, attemptId, {
        reason: 'Two',
        assessmentItemId: itemIds[2],
      }).expect(409);
      expect(codeOf(again)).toBe('uq_review_requests_open');
      expect(again.body.error.message).toBe(
        'A review request for this result or question is already open.',
      );

      await post(x.session, attemptId, { reason: 'Whole' }).expect(201);
      const wholeAgain = await post(x.session, attemptId, { reason: 'Whole again' }).expect(409);
      expect(codeOf(wholeAgain)).toBe('uq_review_requests_open');
      await expect(countOf(attemptId)).resolves.toBe(2);
    });

    it('AC-010-US1-03 the whole result and one question, or two different questions, are all accepted (other target)', async () => {
      const { student: x, attemptId, itemIds } = await publishedAttemptOf(prisma, cls);
      await post(x.session, attemptId, {
        reason: 'Question 1',
        assessmentItemId: itemIds[0],
      }).expect(201);
      await post(x.session, attemptId, {
        reason: 'Question 2',
        assessmentItemId: itemIds[1],
      }).expect(201);
      await post(x.session, attemptId, { reason: 'Whole result' }).expect(201);
      await expect(countOf(attemptId)).resolves.toBe(3);
    });

    it('AC-010-US1-05 a missing, empty or blank reason, a reason of 2,001 characters and an item that is not a UUID answer 400 and save nothing (400)', async () => {
      const { student: x, attemptId } = await publishedAttemptOf(prisma, cls);
      const bodies: object[] = [
        {},
        { reason: '' },
        { reason: '   ' },
        { reason: 'a'.repeat(2001) },
        { reason: 42 },
        { reason: 'Fine', assessmentItemId: 'not-a-uuid' },
      ];
      for (const body of bodies) {
        const response = await post(x.session, attemptId, body).expect(400);
        expect(codeOf(response)).toBe('validation_failed');
      }
      await expect(countOf(attemptId)).resolves.toBe(0);
    });

    it('AC-010-US1-05 a reason of exactly 2,000 characters is accepted (400)', async () => {
      const { student: x, attemptId } = await publishedAttemptOf(prisma, cls);
      await post(x.session, attemptId, { reason: 'a'.repeat(2000) }).expect(201);
    });

    it('AC-010-US1-06 a question of another assessment is refused with review_requests_item_in_assessment (item of another assessment)', async () => {
      const { student: x, attemptId } = await publishedAttemptOf(prisma, cls);
      const other = await cls.exam.publish();
      const response = await post(x.session, attemptId, {
        reason: 'Wrong item',
        assessmentItemId: other.assessment_items[0].id,
      }).expect(409);
      expect(codeOf(response)).toBe('review_requests_item_in_assessment');
      await expect(countOf(attemptId)).resolves.toBe(0);
    });

    it('AC-010-US1-06 a cancelled attempt with a published result is refused with review_requests_published_result (cancelled)', async () => {
      const { student: x, attemptId } = await publishedAttemptOf(prisma, cls, {
        status: 'cancelled',
      });
      const response = await post(x.session, attemptId, { reason: 'Please check.' }).expect(409);
      expect(codeOf(response)).toBe('review_requests_published_result');
      await expect(countOf(attemptId)).resolves.toBe(0);
    });

    it('AC-010-US1-12 after the assessment is cancelled a request within the 7 days is refused with assessment_not_published and nothing is saved, while a foreign attempt still answers 403 (cancelled assessment)', async () => {
      const { student: x, assessment, attemptId } = await publishedAttemptOf(prisma, cls);
      const y = await cls.student();
      await cancelAssessment(assessment.id);

      const refused = await post(x.session, attemptId, { reason: 'Please check.' }).expect(409);
      expect(codeOf(refused)).toBe('assessment_not_published');
      expect(refused.body.error.message).toBe(CANCELLED_MESSAGE);
      await expect(countOf(attemptId)).resolves.toBe(0);

      const foreign = await post(y.session, attemptId, { reason: 'Not mine.' }).expect(403);
      expect(codeOf(foreign)).toBe('not_allowed');
    });

    it('AC-010-US1-06 a foreign attempt, an unknown attempt and an own attempt without a published result answer 403 not_allowed with identical bodies (identical 403)', async () => {
      const { attemptId } = await publishedAttemptOf(prisma, cls);
      const y = await cls.student();
      const unpublished = await publishedAttemptOf(prisma, cls, { student: y, publish: false });
      const notGraded = await cls.exam.publish();
      const withoutResult = await createSubmittedAttempt(prisma, {
        assessmentId: notGraded.id,
        enrollmentId: y.enrollment.id,
      });

      const foreign = await post(y.session, attemptId, { reason: 'Not mine.' }).expect(403);
      const unknown = await post(y.session, randomUUID(), { reason: 'Nothing.' }).expect(403);
      const notUuid = await post(y.session, 'not-a-uuid', { reason: 'Nothing.' }).expect(403);
      const unpublishedOwn = await post(y.session, unpublished.attemptId, {
        reason: 'Not yet published.',
      }).expect(403);
      const noResult = await post(y.session, withoutResult.id, { reason: 'Not graded.' }).expect(
        403,
      );
      expect(codeOf(foreign)).toBe('not_allowed');
      for (const other of [unknown, notUuid, unpublishedOwn, noResult]) {
        expect(other.body).toEqual(foreign.body);
      }
      await expect(countOf(attemptId)).resolves.toBe(0);
      await expect(countOf(unpublished.attemptId)).resolves.toBe(0);
      await expect(countOf(withoutResult.id)).resolves.toBe(0);
    });

    it('AC-010-US1-07 a request is still accepted after the enrollment of the student was set to withdrawn (withdrawn)', async () => {
      const { student: x, attemptId } = await publishedAttemptOf(prisma, cls);
      await setEnrollmentStatus(prisma, {
        enrollmentId: x.enrollment.id,
        status: 'withdrawn',
        changedBy: admin.user.id,
      });
      await post(x.session, attemptId, { reason: 'I withdrew later.' }).expect(201);
    });

    it('AC-010-US1-06 a lecturer and an Admin get 403 not_allowed and a request without a session gets 401 (roles)', async () => {
      const { attemptId } = await publishedAttemptOf(prisma, cls);
      for (const session of [cls.responsible.session, cls.supporting.session, admin]) {
        const response = await post(session, attemptId, { reason: 'Not a student.' }).expect(403);
        expect(codeOf(response)).toBe('not_allowed');
      }
      await request(app.getHttpServer())
        .post(`/api/attempts/${attemptId}/review-requests`)
        .send({ reason: 'No session.' })
        .expect(401);
      await expect(countOf(attemptId)).resolves.toBe(0);
    });
  });

  describe('the review period', () => {
    it('AC-010-US1-04 a request one second before 7 days after the publication is accepted and at exactly 7 days it is refused with review_window_closed (after 7 days)', async () => {
      const inside = await publishedAttemptOf(prisma, cls);
      const published = await firstPublishedAt(prisma, inside.attemptId);
      clock = new Date(deadlineOf(published).getTime() - 1000);
      await post(inside.student.session, inside.attemptId, { reason: 'Just in time.' }).expect(201);

      const late = await publishedAttemptOf(prisma, cls);
      clock = deadlineOf(await firstPublishedAt(prisma, late.attemptId));
      const refused = await post(late.student.session, late.attemptId, {
        reason: 'Too late.',
      }).expect(409);
      expect(codeOf(refused)).toBe('review_window_closed');
      expect(refused.body.error.message).toBe(WINDOW_MESSAGE);
      await expect(countOf(late.attemptId)).resolves.toBe(0);
    });

    it('AC-010-US1-10 correction on day 6: a second version does not shorten the period; the same reviewDeadline is read before and after it and a request one millisecond before it is accepted (first publication: correction on day 6)', async () => {
      const { student: x, attemptId } = await publishedAttemptOf(prisma, cls);
      const first = await firstPublishedAt(prisma, attemptId);
      const before = await state(x.session, attemptId).expect(200);
      expect(before.body.data.reviewDeadline).toBe(deadlineOf(first).toISOString());

      await pause(20);
      await publishedCorrection(prisma, cls, attemptId, [2, 2, 0]);

      const after = await state(x.session, attemptId).expect(200);
      expect(after.body.data.reviewDeadline).toBe(before.body.data.reviewDeadline);
      expect(after.body.data.reviewDeadline).toBe(deadlineOf(first).toISOString());
      expect(after.body.data.windowOpen).toBe(true);

      clock = new Date(deadlineOf(first).getTime() - 1);
      await post(x.session, attemptId, { reason: 'About the corrected version.' }).expect(201);
    });

    it('AC-010-US1-04 AC-010-US1-11 correction on day 8: a second version does not reopen the period; at the first deadline a request is refused and windowOpen is false (first publication: correction on day 8)', async () => {
      const { student: x, attemptId } = await publishedAttemptOf(prisma, cls);
      const first = await firstPublishedAt(prisma, attemptId);
      await pause(20);
      await publishedCorrection(prisma, cls, attemptId, [2, 2, 2]);
      const second = await prisma.results.findFirstOrThrow({
        where: { attempt_id: attemptId, version_no: 2 },
      });
      expect(second.published_at!.getTime()).toBeGreaterThan(first.getTime());

      clock = deadlineOf(first);
      const refused = await post(x.session, attemptId, {
        reason: 'After the correction.',
      }).expect(409);
      expect(codeOf(refused)).toBe('review_window_closed');
      const read = await state(x.session, attemptId).expect(200);
      expect(read.body.data).toMatchObject({
        reviewDeadline: deadlineOf(first).toISOString(),
        windowOpen: false,
      });
      await expect(countOf(attemptId)).resolves.toBe(0);
    });
  });

  describe('reading the state of the attempt', () => {
    it('AC-010-US1-09 the owner reads the deadline, windowOpen, assessmentCancelled and her requests newest first without student (read: reviewDeadline)', async () => {
      const { student: x, attemptId, itemIds } = await publishedAttemptOf(prisma, cls);
      const first = await post(x.session, attemptId, { reason: 'First' }).expect(201);
      const second = await post(x.session, attemptId, {
        reason: 'Second',
        assessmentItemId: itemIds[0],
      }).expect(201);

      const read = await state(x.session, attemptId).expect(200);
      const published = await firstPublishedAt(prisma, attemptId);
      expect(read.body.data).toMatchObject({
        reviewDeadline: deadlineOf(published).toISOString(),
        windowOpen: true,
        assessmentCancelled: false,
      });
      expect(read.body.data.requests.map((r: { id: string }) => r.id)).toEqual([
        second.body.data.id,
        first.body.data.id,
      ]);
      for (const entry of read.body.data.requests) {
        expect(entry).not.toHaveProperty('student');
        expect(entry).toMatchObject({ attemptId, status: 'open' });
      }
    });

    it('AC-010-US1-12 assessmentCancelled is false before and true after the cancellation and the requests are still listed (read: assessmentCancelled)', async () => {
      const { student: x, assessment, attemptId } = await publishedAttemptOf(prisma, cls);
      await post(x.session, attemptId, { reason: 'Before the cancellation.' }).expect(201);
      expect((await state(x.session, attemptId).expect(200)).body.data.assessmentCancelled).toBe(
        false,
      );

      await cancelAssessment(assessment.id);

      const read = await state(x.session, attemptId).expect(200);
      expect(read.body.data.assessmentCancelled).toBe(true);
      expect(read.body.data.requests).toHaveLength(1);
    });

    it('AC-010-US1-09 both lecturers of the class read the same state with the student of each request (read: lecturer)', async () => {
      const { student: x, attemptId } = await publishedAttemptOf(prisma, cls);
      await post(x.session, attemptId, { reason: 'Please check.' }).expect(201);
      const profile = await prisma.student_profiles.findUniqueOrThrow({
        where: { user_id: x.user.id },
      });
      for (const lecturer of [cls.responsible.session, cls.supporting.session]) {
        const read = await state(lecturer, attemptId).expect(200);
        expect(read.body.data.requests).toHaveLength(1);
        expect(read.body.data.requests[0].student).toEqual({
          id: x.user.id,
          studentCode: profile.student_code,
          fullName: x.user.full_name,
        });
      }
    });

    it('AC-010-US1-08 a decided request shows status, note and time, and a new request for the same target is accepted (read)', async () => {
      const { student: x, attemptId } = await publishedAttemptOf(prisma, cls);
      const sent = await post(x.session, attemptId, { reason: 'Please check.' }).expect(201);
      await prisma.review_requests.update({
        where: { id: sent.body.data.id },
        data: {
          status: 'rejected',
          decided_by: cls.responsible.user.id,
          decision_note: 'The key is right.',
        },
      });

      const read = await state(x.session, attemptId).expect(200);
      expect(read.body.data.requests[0]).toMatchObject({
        id: sent.body.data.id,
        status: 'rejected',
        decisionNote: 'The key is right.',
        closedAt: expect.any(String),
        decidedBy: { id: cls.responsible.user.id, fullName: expect.any(String) },
      });
      await post(x.session, attemptId, { reason: 'Please look again.' }).expect(201);
    });

    it('AC-010-US1-06 another student, a lecturer of another class and an Admin get 403 not_allowed; so does the owner of an attempt without a published result; no session gets 401 (read: 403)', async () => {
      const { attemptId } = await publishedAttemptOf(prisma, cls);
      const y = await cls.student();
      for (const session of [y.session, cls.other.lecturer.session, admin]) {
        const response = await state(session, attemptId).expect(403);
        expect(codeOf(response)).toBe('not_allowed');
      }
      const unpublished = await publishedAttemptOf(prisma, cls, { publish: false });
      const response = await state(unpublished.student.session, unpublished.attemptId).expect(403);
      expect(codeOf(response)).toBe('not_allowed');
      await request(app.getHttpServer())
        .get(`/api/attempts/${attemptId}/review-requests`)
        .expect(401);
    });
  });
});
