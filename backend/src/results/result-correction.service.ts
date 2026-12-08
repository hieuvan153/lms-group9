import { Injectable } from '@nestjs/common';
import { ruleRefused } from '../common/api-error.js';
import { Prisma } from '../generated/prisma/client.js';
import { RULE_MESSAGES } from '../prisma/rule-messages.js';

/** One mark to change: the question, its new mark and, for a regrade, the version that marked it. */
export interface CorrectionChange {
  assessmentItemId: string;
  awardedMark: number | Prisma.Decimal;
  markingVersionId?: string;
}

export interface CorrectionInput {
  attemptId: string;
  changes: readonly CorrectionChange[];
  /** The version the lecturer saw; a review sends it, a regrading does not. */
  baseVersionNo?: number;
  basis: 'review' | 'regrade';
  reviewRequestId?: string;
  regradeDecisionId?: string;
  reason: string;
  actor: { id: string; ip?: string | null };
  /** True for a review: an acceptance must change at least one mark. */
  requireChange?: boolean;
  /** Default true. A regrading writes one `regrade.decide` row instead of one row per attempt. */
  audit?: boolean;
}

export interface VersionSummary {
  id: string;
  versionNo: number;
  totalMarks: number;
  published: boolean;
}

export interface CorrectionOutcome {
  previous: VersionSummary;
  created: VersionSummary;
}

/**
 * "Correct score" (specs/010 plan.md D5): the only code that inserts a result version after the
 * first one. A correction never updates a version: it copies the marks of the current one, with
 * the changed items replaced, as the next version, published at once when the replaced one was.
 *
 * The caller holds the results lock of the assessment and has read the attempt row `FOR SHARE`
 * (plan.md "Lock order"), and never calls this for a cancelled attempt.
 */
@Injectable()
export class ResultCorrectionService {
  async correct(tx: Prisma.TransactionClient, input: CorrectionInput): Promise<CorrectionOutcome> {
    const current = await tx.results.findFirst({
      where: { attempt_id: input.attemptId },
      orderBy: { version_no: 'desc' },
      include: { result_item_marks: true },
    });
    if (!current) {
      throw ruleRefused('result_not_graded', 'This attempt has no result to correct yet.');
    }
    if (input.baseVersionNo !== undefined && input.baseVersionNo !== current.version_no) {
      throw ruleRefused('result_changed', RULE_MESSAGES.result_changed);
    }

    const marks = this.newMarks(current.result_item_marks, input.changes);
    if (input.requireChange && !marks.some((mark) => mark.changed)) {
      throw ruleRefused('review_no_change', 'An accepted review must change at least one mark.');
    }

    const total = marks.reduce((sum, mark) => sum.add(mark.awardedMark), new Prisma.Decimal(0));
    const published = current.published_at !== null;
    const created = await tx.results.create({
      data: {
        attempt_id: input.attemptId,
        version_no: current.version_no + 1,
        status: 'graded',
        total_marks: total,
        basis: input.basis,
        review_request_id: input.reviewRequestId ?? null,
        regrade_decision_id: input.regradeDecisionId ?? null,
        change_reason: input.reason,
        created_by: input.actor.id,
        // `published_at` is set by the database when `published_by` is given (rule R12).
        published_by: published ? input.actor.id : null,
      },
    });
    await tx.result_item_marks.createMany({
      data: marks.map((mark) => ({
        result_id: created.id,
        assessment_item_id: mark.assessmentItemId,
        awarded_mark: mark.awardedMark,
        marking_version_id: mark.markingVersionId,
      })),
    });

    const outcome: CorrectionOutcome = {
      previous: {
        id: current.id,
        versionNo: current.version_no,
        totalMarks: Number(current.total_marks),
        published,
      },
      created: {
        id: created.id,
        versionNo: created.version_no,
        totalMarks: total.toNumber(),
        published: created.published_at !== null,
      },
    };
    if (input.audit !== false) await this.audit(tx, input, outcome);
    return outcome;
  }

  /** The current marks with the changed items replaced; an item of another assessment is refused. */
  private newMarks(
    current: readonly {
      assessment_item_id: string;
      awarded_mark: Prisma.Decimal;
      marking_version_id: string;
    }[],
    changes: readonly CorrectionChange[],
  ) {
    const changeOf = new Map(changes.map((change) => [change.assessmentItemId, change]));
    const known = new Set(current.map((mark) => mark.assessment_item_id));
    if (changes.some((change) => !known.has(change.assessmentItemId))) {
      throw ruleRefused('result_item_marks_valid', RULE_MESSAGES.result_item_marks_valid);
    }
    return current.map((mark) => {
      const change = changeOf.get(mark.assessment_item_id);
      const awardedMark = change ? new Prisma.Decimal(change.awardedMark) : mark.awarded_mark;
      return {
        assessmentItemId: mark.assessment_item_id,
        awardedMark,
        markingVersionId: change?.markingVersionId ?? mark.marking_version_id,
        changed: change !== undefined && !awardedMark.equals(mark.awarded_mark),
      };
    });
  }

  /** One `result.correct` row: the version numbers and the basis, never a mark (plan.md D10). */
  private audit(tx: Prisma.TransactionClient, input: CorrectionInput, outcome: CorrectionOutcome) {
    return tx.audit_logs.create({
      data: {
        actor_id: input.actor.id,
        action: 'result.correct',
        entity_type: 'result',
        entity_id: outcome.created.id,
        old_data: { result_id: outcome.previous.id, version_no: outcome.previous.versionNo },
        new_data: { version_no: outcome.created.versionNo, basis: input.basis },
        reason: input.reason,
        ip_address: input.actor.ip ?? null,
      },
    });
  }
}
