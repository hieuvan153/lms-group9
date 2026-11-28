import { Injectable, Logger } from '@nestjs/common';
import { Prisma, type attempt_status } from '../generated/prisma/client.js';
import { ruleIdOf } from '../prisma/db-error.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { loadGradingInput } from './grading-input.js';
import { gradeItem } from './grading.rules.js';

export type GradeOutcome = 'graded' | 'already_graded' | 'skipped';

export interface GradingRun {
  graded: number;
  failed: number;
}

const GRADABLE: attempt_status[] = ['submitted', 'auto_submitted'];

/** Grades finalized attempts (feature 008, plan.md D3 and D4). */
@Injectable()
export class GradingService {
  private readonly logger = new Logger(GradingService.name);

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

  /**
   * Grades the finalized attempts that have no result, oldest finalization first, one after
   * the other. A fault is logged with the attempt id and the error text only (never answers or
   * keys, FR-020); the attempt stays without a result and is taken again by the next run.
   */
  async gradePending(limit = 200): Promise<GradingRun> {
    const pending = await this.prisma.attempts.findMany({
      where: { status: { in: GRADABLE }, results: { none: {} } },
      orderBy: [{ finalized_at: 'asc' }, { id: 'asc' }],
      take: limit,
      select: { id: true },
    });
    let graded = 0;
    let failed = 0;
    for (const { id } of pending) {
      try {
        if ((await this.grade(id)) === 'graded') graded += 1;
      } catch (error) {
        failed += 1;
        this.logger.error(`Grading of attempt ${id} failed: ${(error as Error).message}`);
      }
    }
    return { graded, failed };
  }
}
