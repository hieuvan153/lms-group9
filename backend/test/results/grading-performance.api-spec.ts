import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import type { question_type } from '../../src/generated/prisma/client.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { GradingService } from '../../src/results/grading.service.js';
import { createTestApp } from '../helpers/app.js';
import {
  addGradingAttempt,
  createGradingAssessment,
  type GradingAnswer,
} from '../helpers/factories.js';

const ATTEMPTS = 30;
const ITEMS = 20;
const BOUND_MS = 60_000;
const TYPES: question_type[] = ['single_choice', 'true_false', 'fill_blank'];

describe('grading 30 attempts of 20 questions (SC-006)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let grading: GradingService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    grading = app.get(GradingService);
  });
  afterAll(() => app.close());

  it(
    `AC-008-US3-08 AC-008-US3-07 ${ATTEMPTS} attempts finalized together are graded within 60 seconds`,
    async () => {
      const types = Array.from({ length: ITEMS }, (_, index) => TYPES[index % TYPES.length]);
      const assessment = await createGradingAssessment(prisma, {
        items: types.map((type) => ({
          type,
          maxMark: 0.5,
          key: type === 'fill_blank' ? { accepted: ['Scrum'] } : { correct: [1] },
        })),
      });
      // Attempt k answers item i right when i + k is even, and wrong otherwise.
      const answer = (type: question_type, right: boolean): GradingAnswer =>
        type === 'fill_blank' ? { text: right ? ' scrum ' : 'Kanban' } : { option: right ? 1 : 2 };
      while ((await grading.gradePending()).graded > 0);
      const attempts = [];
      for (let k = 0; k < ATTEMPTS; k += 1) {
        attempts.push(
          await addGradingAttempt(prisma, {
            assessment,
            answers: types.map((type, i) => answer(type, (i + k) % 2 === 0)),
          }),
        );
      }

      const started = Date.now();
      const run = await grading.gradePending();
      const elapsed = Date.now() - started;

      expect(run).toEqual({ graded: ATTEMPTS, failed: 0 });
      expect(elapsed).toBeLessThan(BOUND_MS);
      const results = await prisma.results.findMany({
        where: { attempt_id: { in: attempts.map(({ id }) => id) } },
        include: { _count: { select: { result_item_marks: true } } },
      });
      expect(results).toHaveLength(ATTEMPTS);
      for (const result of results) {
        expect(result._count.result_item_marks).toBe(ITEMS);
        expect(result.total_marks?.toFixed(2)).toBe('5.00');
      }
    },
    5 * BOUND_MS,
  );
});
