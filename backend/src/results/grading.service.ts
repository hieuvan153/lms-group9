import { Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { ruleIdOf } from '../prisma/db-error.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { loadGradingInput } from './grading-input.js';
import { gradeItem } from './grading.rules.js';

export type GradeOutcome = 'graded' | 'already_graded' | 'skipped';

const GRADABLE = ['submitted', 'auto_submitted'];

/** Grades finalized attempts (feature 008, plan.md D3 and D4). */
@Injectable()
export class GradingService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Writes result version 1 of a finalized attempt, graded against the versions frozen in its
   * assessment. Nothing is written for an attempt in progress or cancelled (FR-002), nor when
   * a result exists, also when another call grades the same attempt at the same moment.
   */
  async grade(attemptId: string): Promise<GradeOutcome> {
    try {
      return await this.prisma.transaction(async (tx) => {
        const attempt = await tx.attempts.findUnique({
          where: { id: attemptId },
          select: { status: true },
        });
        if (!attempt || !GRADABLE.includes(attempt.status)) return 'skipped';
        const existing = await tx.results.findFirst({
          where: { attempt_id: attemptId },
          select: { id: true },
        });
        if (existing) return 'already_graded';

        const marks = (await loadGradingInput(tx, attemptId)).map((entry) => ({
          assessment_item_id: entry.itemId,
          awarded_mark: gradeItem(entry.key, entry.answer, entry.maxMark),
          marking_version_id: entry.versionId,
        }));
        const total = marks.reduce(
          (sum, { awarded_mark }) => sum.add(awarded_mark),
          new Prisma.Decimal(0),
        );
        const { id } = await tx.results.create({
          data: {
            attempt_id: attemptId,
            version_no: 1,
            status: 'graded',
            total_marks: total,
            basis: 'auto',
            created_by: null,
          },
          select: { id: true },
        });
        await tx.result_item_marks.createMany({
          data: marks.map((row) => ({ ...row, result_id: id })),
        });
        return 'graded';
      });
    } catch (error) {
      if (ruleIdOf(error) === 'uq_results_version') return 'already_graded';
      throw error;
    }
  }
}
