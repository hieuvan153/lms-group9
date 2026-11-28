import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { GradingService } from '../../src/results/grading.service.js';
import { createTestApp } from '../helpers/app.js';
import { addGradingAttempt, createGradingAssessment } from '../helpers/factories.js';

const REPETITIONS = 20;
const CALLS = 4;

describe('grading triggered at the same moment', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let grading: GradingService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    grading = app.get(GradingService);
  });
  afterAll(() => app.close());

  it(`AC-008-US1-06 ${CALLS} calls at once give exactly one result, in each of ${REPETITIONS} repetitions`, async () => {
    const assessment = await createGradingAssessment(prisma, {
      items: [
        { type: 'single_choice', maxMark: 2 },
        { type: 'true_false', maxMark: 1 },
      ],
    });

    for (let repetition = 0; repetition < REPETITIONS; repetition += 1) {
      const attempt = await addGradingAttempt(prisma, {
        assessment,
        answers: [{ option: 1 }, { option: 1 }],
      });

      const outcomes = await Promise.all(
        Array.from({ length: CALLS }, () => grading.grade(attempt.id)),
      );

      expect(outcomes.filter((outcome) => outcome === 'graded')).toHaveLength(1);
      expect(outcomes.filter((outcome) => outcome === 'already_graded')).toHaveLength(CALLS - 1);
      const results = await prisma.results.findMany({ where: { attempt_id: attempt.id } });
      expect(results).toHaveLength(1);
      expect(results[0].total_marks?.toFixed(2)).toBe('3.00');
    }
  }, 60_000);
});
