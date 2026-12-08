import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { createTestApp } from '../../test/helpers/app.js';
import { loginAs, type SignedIn } from '../../test/helpers/auth.js';
import { createResultsClass, type ResultsClass } from '../../test/results/helpers.js';
import {
  furtherVersion,
  gradedAttempt,
  regradeBody,
  versionsOf,
} from '../../test/results/regrade-helpers.js';
import type { CurrentUser } from '../auth/current-user.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RegradeService } from './regrade.service.js';
import { ResultCorrectionService } from './result-correction.service.js';

/** `RegradeService.regrade` on a small class (feature 010, T033; plan.md D7). */
describe('RegradeService.regrade', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let service: RegradeService;
  let corrections: ResultCorrectionService;
  let cls: ResultsClass;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    service = app.get(RegradeService);
    corrections = app.get(ResultCorrectionService);
    const admin: SignedIn = await loginAs(app, 'admin@lms.test');
    cls = await createResultsClass(app, prisma, admin);
  }, 60_000);
  afterAll(() => app.close());

  const actor = (): CurrentUser => ({
    id: cls.responsible.user.id,
    email: cls.responsible.user.email,
    fullName: 'Test lecturer',
    roles: ['LECTURER'],
    mustChangePassword: false,
    hasLocalPassword: false,
    ip: null,
  });

  it('AC-010-US3-02 a forced failure in the middle leaves no decision and no new version', async () => {
    const assessment = await cls.exam.publish();
    const [, , fill] = assessment.assessment_items;
    const v2 = await furtherVersion(prisma, cls, assessment, 3, {
      accepted: ['answer', 'stand up'],
    });
    const attempts = [
      await gradedAttempt(prisma, cls, assessment, {
        marks: [2, 0, 0],
        answers: [{ position: 3, text: 'stand up' }],
      }),
      await gradedAttempt(prisma, cls, assessment, {
        marks: [0, 2, 0],
        answers: [{ position: 3, text: 'stand up' }],
      }),
    ];
    const real = corrections.correct.bind(corrections);
    let calls = 0;
    const spy = jest.spyOn(corrections, 'correct').mockImplementation((tx, input) => {
      calls += 1;
      if (calls === 2) throw new Error('forced failure');
      return real(tx, input);
    });

    try {
      await expect(
        service.regrade(assessment.id, regradeBody(fill.id, v2.id), actor()),
      ).rejects.toThrow('forced failure');
    } finally {
      spy.mockRestore();
    }

    expect(calls).toBe(2);
    await expect(
      prisma.regrade_decisions.count({ where: { assessment_item_id: fill.id } }),
    ).resolves.toBe(0);
    for (const { attemptId } of attempts) {
      await expect(versionsOf(prisma, attemptId)).resolves.toHaveLength(1);
    }
    await expect(
      prisma.notification_events.count({
        where: {
          event_type: 'result_corrected',
          entity_id: { in: attempts.map((a) => a.attemptId) },
        },
      }),
    ).resolves.toBe(0);
    await expect(
      prisma.audit_logs.count({ where: { action: 'regrade.decide', entity_id: assessment.id } }),
    ).resolves.toBe(0);
  });

  it('AC-010-US3-02 without a graded attempt a regrading records the decision and creates no version', async () => {
    const assessment = await cls.exam.publish();
    const [, , fill] = assessment.assessment_items;
    const v2 = await furtherVersion(prisma, cls, assessment, 3, {
      accepted: ['answer', 'stand up'],
    });

    const outcome = await service.regrade(assessment.id, regradeBody(fill.id, v2.id), actor());

    expect(outcome).toMatchObject({ resultsCreated: 0, totalsChanged: 0 });
    expect(outcome.decision).toMatchObject({ fromVersionNo: 1, toVersionNo: 2, resultsCreated: 0 });
  });
});
