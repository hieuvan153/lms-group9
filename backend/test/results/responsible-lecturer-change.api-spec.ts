import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import type { Prisma } from '../../src/generated/prisma/client.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { NOTHING, REASON, studentCodeOf, writtenBy } from '../attempts/exception-helpers.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { createAttempt, createReviewRequest } from '../helpers/factories.js';
import { holdTransaction, waitForLockWaitersWhile } from '../helpers/locks.js';
import { codeOf, createResultsClass, type ResultsClass } from './helpers.js';
import { furtherVersion, gradedAttempt, regradeBody, versionsOf } from './regrade-helpers.js';
import { publishedAttemptOf } from './review-helpers.js';

const WAIT_MS = 15_000;

describe('a change of the responsible lecturer that holds the class row first (BR16, "Lock order" of feature 010)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: SignedIn;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    admin = await loginAs(app, 'admin@lms.test');
  }, 60_000);
  afterAll(() => app.close());

  /** The change of ClassesService: locks the class row, then moves the responsible role. */
  const replaceResponsible = (tx: Prisma.TransactionClient, cls: ResultsClass) =>
    (async () => {
      await tx.$queryRaw`
        SELECT id FROM classes WHERE id = ${cls.klass.id}::uuid FOR NO KEY UPDATE`;
      const at = new Date();
      await tx.teaching_assignments.updateMany({
        where: {
          class_id: cls.klass.id,
          lecturer_id: { in: [cls.responsible.user.id, cls.supporting.user.id] },
          valid_to: null,
        },
        data: { valid_to: at, end_reason: 'Replaced as responsible lecturer' },
      });
      await tx.teaching_assignments.create({
        data: {
          class_id: cls.klass.id,
          lecturer_id: cls.supporting.user.id,
          teaching_role: 'responsible',
          assigned_by: admin.user.id,
          valid_from: at,
        },
      });
    })();

  /**
   * Holds the change open, sends the former responsible lecturer's request (the early check
   * before the transaction still sees them as responsible), waits until the request waits for
   * the class row, then commits the change and returns the answer.
   */
  const sentWhileReplacing = async <T extends { status: number }>(
    cls: ResultsClass,
    send: () => Promise<T>,
  ): Promise<T> => {
    const held = await holdTransaction(prisma, (tx) => replaceResponsible(tx, cls));
    const sending = send().then((response) => response);
    try {
      await waitForLockWaitersWhile(prisma, 1, [sending], WAIT_MS);
    } finally {
      await held.commit();
    }
    return sending;
  };

  it('AC-010-US4-13 an exception of the former lecturer waits for the change, then gets 403 not_allowed and nothing is written (exception)', async () => {
    const own = await createResultsClass(app, prisma, admin);
    const assessment = await own.exam.publish({ durationMinutes: 30 });
    const student = await own.student('A');
    await createAttempt(prisma, {
      enrollmentId: student.enrollment.id,
      assessmentId: assessment.id,
    });
    const body = {
      type: 'time_extension',
      studentCode: await studentCodeOf(prisma, student),
      extraMinutes: 10,
      reason: REASON,
    };

    const answer = await sentWhileReplacing(own, () =>
      own.responsible.session.post(`/api/assessments/${assessment.id}/exceptions`, body),
    );

    expect(answer.status).toBe(403);
    expect(codeOf(answer)).toBe('not_allowed');
    await expect(writtenBy(prisma, assessment.id)).resolves.toEqual(NOTHING);
  }, 60_000);

  it('AC-010-US2-06 a decision of the former lecturer waits for the change, then gets 403 not_allowed and the request stays open (decision)', async () => {
    const own = await createResultsClass(app, prisma, admin);
    const f = await publishedAttemptOf(prisma, own, { marks: [0, 1, 0] });
    const request = await createReviewRequest(prisma, { attemptId: f.attemptId });

    const answer = await sentWhileReplacing(own, () =>
      own.responsible.session.post(`/api/review-requests/${request.id}/decision`, {
        decision: 'accepted',
        note: 'The answer is accepted.',
        itemMarks: [{ assessmentItemId: f.itemIds[2], awardedMark: 2 }],
        baseVersionNo: 1,
      }),
    );

    expect(answer.status).toBe(403);
    expect(codeOf(answer)).toBe('not_allowed');
    await expect(
      prisma.review_requests.findUniqueOrThrow({ where: { id: request.id } }),
    ).resolves.toMatchObject({ status: 'open', decided_by: null });
    await expect(prisma.results.count({ where: { attempt_id: f.attemptId } })).resolves.toBe(1);
  }, 60_000);

  it('AC-010-US3-09 a regrading of the former lecturer waits for the change, then gets 403 not_allowed and no decision or result version is written (regrade)', async () => {
    const own = await createResultsClass(app, prisma, admin);
    const assessment = await own.exam.publish();
    const items = assessment.assessment_items;
    const v2 = await furtherVersion(prisma, own, assessment, 3, {
      accepted: ['answer', 'stand up'],
    });
    const graded = await gradedAttempt(prisma, own, assessment, {
      marks: [2, 0, 0],
      answers: [{ position: 3, text: 'stand up' }],
    });

    const answer = await sentWhileReplacing(own, () =>
      own.responsible.session.post(
        `/api/assessments/${assessment.id}/regrades`,
        regradeBody(items[2].id, v2.id),
      ),
    );

    expect(answer.status).toBe(403);
    expect(codeOf(answer)).toBe('not_allowed');
    await expect(
      prisma.regrade_decisions.count({
        where: { assessment_items: { assessment_id: assessment.id } },
      }),
    ).resolves.toBe(0);
    const versions = await versionsOf(prisma, graded.attemptId);
    expect(versions.map((row) => row.version_no)).toEqual([1]);
  }, 60_000);
});
