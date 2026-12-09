import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { notAllowed, ruleRefused } from '../common/api-error.js';
import { ClassPolicy } from '../policy/class-policy.service.js';
import { DbClock } from '../prisma/db-clock.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  type AssessmentActor,
  AssessmentsService,
  auditAssessment,
} from './assessments.service.js';

export interface ReleaseState {
  id: string;
  responsesReleasedAt: string | null;
  answersReleasedAt: string | null;
}

type Which = 'responses' | 'answers';

/**
 * Transaction limit of a release: the assessment row `FOR NO KEY UPDATE` can wait behind a
 * regrading of feature 010 that holds it `FOR SHARE` (plan.md D8, plan review of 9 Dec 2026).
 */
const RELEASE_TRANSACTION_MS = 30_000;

const toState = (id: string, released: Record<Which, Date | null>): ReleaseState => ({
  id,
  responsesReleasedAt: released.responses?.toISOString() ?? null,
  answersReleasedAt: released.answers?.toISOString() ?? null,
});

interface LockedAssessment {
  status: string;
  responses_released_at: Date | null;
  answers_released_at: Date | null;
}

/** The two releases of the responses and the answers (feature 009, story 5, plan.md D8). */
@Injectable()
export class AssessmentReleaseService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: DbClock,
    private readonly classes: ClassPolicy,
    private readonly assessments: AssessmentsService,
  ) {}

  releaseResponses(assessmentId: string, actor: AssessmentActor): Promise<ReleaseState> {
    return this.release(assessmentId, actor, 'responses');
  }

  releaseAnswers(assessmentId: string, actor: AssessmentActor): Promise<ReleaseState> {
    return this.release(assessmentId, actor, 'answers');
  }

  private async release(
    assessmentId: string,
    actor: AssessmentActor,
    which: Which,
  ): Promise<ReleaseState> {
    // The early answer; the check inside the transaction decides.
    const { classId } = await this.assessments.responsibleAccess(assessmentId, actor);
    const now = await this.clock.now();
    return this.prisma.$transaction(
      (tx) => this.releaseIn(tx, assessmentId, classId, actor, which, now),
      { timeout: RELEASE_TRANSACTION_MS },
    );
  }

  /**
   * Lock order of plan.md D4 and D8: the class row `FOR SHARE`, the responsible check again,
   * then the assessment row `FOR NO KEY UPDATE`. Two releases of one assessment then queue
   * instead of both holding the row `FOR SHARE` and waiting for each other.
   */
  private async releaseIn(
    tx: Prisma.TransactionClient,
    assessmentId: string,
    classId: string,
    actor: AssessmentActor,
    which: Which,
    now: Date,
  ): Promise<ReleaseState> {
    const [klass] = await tx.$queryRaw<{ status: string }[]>`
      SELECT status::text AS status FROM classes WHERE id = ${classId}::uuid FOR SHARE`;
    if (!(await this.classes.isResponsibleLecturer(actor, classId, tx))) throw notAllowed();
    const [row] = await tx.$queryRaw<LockedAssessment[]>`
      SELECT status::text AS status, responses_released_at, answers_released_at
        FROM assessments WHERE id = ${assessmentId}::uuid FOR NO KEY UPDATE`;
    if (!row) throw notAllowed();
    if (row.status !== 'published') {
      throw ruleRefused(
        'assessment_not_published',
        'Only a published assessment can release responses or answers.',
      );
    }
    if (klass.status === 'closed') {
      throw ruleRefused('class_closed', 'The class is closed. It is read-only.');
    }

    // The database does not set a release time: the service writes the database time.
    const { count } =
      which === 'responses'
        ? await tx.assessments.updateMany({
            where: { id: assessmentId, status: 'published', responses_released_at: null },
            data: { responses_released_by: actor.id, responses_released_at: now, updated_at: now },
          })
        : await tx.assessments.updateMany({
            where: { id: assessmentId, status: 'published', answers_released_at: null },
            data: { answers_released_by: actor.id, answers_released_at: now, updated_at: now },
          });
    const released = { responses: row.responses_released_at, answers: row.answers_released_at };
    if (count === 0) return toState(assessmentId, released);
    await auditAssessment(tx, actor, `assessment.release_${which}`, assessmentId, {
      new_data: { [`${which}_released_at`]: now.toISOString() },
    });
    return toState(assessmentId, { ...released, [which]: now });
  }
}
