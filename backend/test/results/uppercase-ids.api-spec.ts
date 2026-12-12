import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { REASON, recordException } from '../attempts/exception-helpers.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { createReviewRequest } from '../helpers/factories.js';
import { createResultsClass, type ResultsClass } from './helpers.js';
import { furtherVersion, gradedAttempt, marksOf, regradeBody } from './regrade-helpers.js';
import { publishedAttemptOf } from './review-helpers.js';

/**
 * A UUID in upper case is the same UUID (feature 010 review of 9 Dec 2026, C2): the ids of the
 * paths and bodies of the routes of the feature answer as their lower-case form does.
 */
describe('ids of the review, regrading and exception routes in upper case (feature 010)', () => {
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

  const regrade = (assessmentId: string, body: object) =>
    cls.responsible.session.post(`/api/assessments/${assessmentId}/regrades`, body);

  it('AC-010-US3-01 a corrected version of a choice question given in upper case answers 201 with toVersionNo 2 (regrade choice)', async () => {
    const assessment = await cls.exam.publish();
    const v2 = await furtherVersion(prisma, cls, assessment, 1, { correct: [2] });
    const graded = await gradedAttempt(prisma, cls, assessment, {
      marks: [0, 0, 0],
      answers: [{ position: 1, optionPosition: 2 }],
    });

    const answer = await regrade(
      assessment.id,
      regradeBody(assessment.assessment_items[0].id, v2.id.toUpperCase()),
    );

    expect(answer.status).toBe(201);
    expect(answer.body.data.decision).toMatchObject({ fromVersionNo: 1, toVersionNo: 2 });
    expect(await marksOf(prisma, graded.attemptId, 2)).toEqual([2, 0, 0]);
  });

  it('AC-010-US3-01 a corrected version of a fill-in question given in upper case answers 201 with toVersionNo 2 (regrade fill)', async () => {
    const assessment = await cls.exam.publish();
    const v2 = await furtherVersion(prisma, cls, assessment, 3, {
      accepted: ['answer', 'stand up'],
    });
    await gradedAttempt(prisma, cls, assessment, {
      marks: [0, 0, 0],
      answers: [{ position: 3, text: 'stand up' }],
    });

    const answer = await regrade(
      assessment.id,
      regradeBody(assessment.assessment_items[2].id.toUpperCase(), v2.id.toUpperCase()),
    );

    expect(answer.status).toBe(201);
    expect(answer.body.data.decision).toMatchObject({ fromVersionNo: 1, toVersionNo: 2 });
  });

  it('AC-010-US3-01 the assessment and the item in upper case in the paths of the list and the options answer 200, and a regrading 201 (regrade paths)', async () => {
    const assessment = await cls.exam.publish();
    const item = assessment.assessment_items[2];
    const v2 = await furtherVersion(prisma, cls, assessment, 3, {
      accepted: ['answer', 'stand up'],
    });
    await gradedAttempt(prisma, cls, assessment, {
      marks: [0, 0, 0],
      answers: [{ position: 3, text: 'stand up' }],
    });
    const session = cls.responsible.session;

    await session.get(`/api/assessments/${assessment.id.toUpperCase()}/regrades`).expect(200);
    await session.get(`/api/assessment-items/${item.id.toUpperCase()}/regrade-options`).expect(200);
    const answer = await regrade(assessment.id.toUpperCase(), regradeBody(item.id, v2.id));

    expect(answer.status).toBe(201);
    expect(answer.body.data.decision.toVersionNo).toBe(2);
  });

  it('AC-010-US2-02 an acceptance whose question is given in upper case answers 200 and corrects the mark (decision)', async () => {
    const attempt = await publishedAttemptOf(prisma, cls, { marks: [0, 1, 0] });
    const request = await createReviewRequest(prisma, {
      attemptId: attempt.attemptId,
      reason: 'Please check my answer.',
    });

    const answer = await cls.responsible.session.post(
      `/api/review-requests/${request.id.toUpperCase()}/decision`,
      {
        decision: 'accepted',
        note: 'The answer is accepted.',
        itemMarks: [{ assessmentItemId: attempt.itemIds[2].toUpperCase(), awardedMark: 2 }],
        baseVersionNo: 1,
      },
    );

    expect(answer.status).toBe(200);
    expect(await marksOf(prisma, attempt.attemptId, 2)).toEqual([0, 1, 2]);
  });

  it('AC-010-US1-02 a request for a question given in upper case answers 201 and is saved for that question (request item)', async () => {
    const { student, attemptId, itemIds } = await publishedAttemptOf(prisma, cls);

    const answer = await student.session.post(
      `/api/attempts/${attemptId.toUpperCase()}/review-requests`,
      { reason: 'Please check question 2.', assessmentItemId: itemIds[1].toUpperCase() },
    );

    expect(answer.status).toBe(201);
    expect(answer.body.data.item).toMatchObject({ assessmentItemId: itemIds[1], position: 2 });
    await expect(
      prisma.review_requests.findUniqueOrThrow({ where: { id: answer.body.data.id } }),
    ).resolves.toMatchObject({ assessment_item_id: itemIds[1] });
  });

  it('AC-010-US4-09 a cancellation whose attempt and assessment are given in upper case answers 201 and cancels the attempt (cancellation)', async () => {
    const row = await publishedAttemptOf(prisma, cls);
    const assessmentId = row.assessment.id;
    const attemptId = row.attemptId;

    const answer = await recordException(cls, assessmentId.toUpperCase(), {
      type: 'cancellation',
      attemptId: attemptId.toUpperCase(),
      reason: REASON,
    });

    expect(answer.status).toBe(201);
    expect(answer.body.data.attempt).toMatchObject({ id: attemptId, status: 'cancelled' });
    await cls.responsible.session
      .get(`/api/assessments/${assessmentId.toUpperCase()}/exceptions`)
      .expect(200);
  });
});
