import { Injectable } from '@nestjs/common';
import { notAllowed, ruleRefused } from '../common/api-error.js';
import { Prisma, type question_type } from '../generated/prisma/client.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { ClassPolicy, type PolicyUser } from '../policy/class-policy.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RULE_MESSAGES } from '../prisma/rule-messages.js';
import type { RegradeDto } from './dto/regrade.dto.js';
import { loadGradingInput } from './grading-input.js';
import { gradeItem } from './grading.rules.js';
import { effectiveMarkingVersions } from './marking-basis.js';
import { ResultCorrectionService, type CorrectionOutcome } from './result-correction.service.js';
import { lockAssessmentResults } from './result-locks.js';
import type { ResultsActor } from './results.service.js';
import { loadVersionKeys } from './version-keys.js';

/** Transaction limit of a regrading: it may wait for the results lock behind another one. */
const REGRADE_TRANSACTION_MS = 30_000;
const PROMPT_LENGTH = 200;
const TYPES_WITH_OPTIONS: question_type[] = ['single_choice', 'true_false', 'multiple_choice'];

const MISMATCH =
  'The corrected version must have the same question type and the same number of options.';
const NOT_PUBLISHED = 'Only a published assessment can be regraded.';

const itemSelect = {
  id: true,
  position: true,
  max_mark: true,
  question_id: true,
  question_version_id: true,
  question_versions: { select: { version_no: true, question_type: true, prompt: true } },
} satisfies Prisma.assessment_itemsSelect;
type ItemRow = Prisma.assessment_itemsGetPayload<{ select: typeof itemSelect }>;

const versionKeySelect = {
  id: true,
  version_no: true,
  status: true,
  question_type: true,
  prompt: true,
  case_sensitive: true,
  normalize_whitespace: true,
  reviewed_at: true,
  question_options: { orderBy: { position: 'asc' as const } },
  question_accepted_answers: { select: { answer_text: true } },
} satisfies Prisma.question_versionsSelect;
type VersionRow = Prisma.question_versionsGetPayload<{ select: typeof versionKeySelect }>;

/** The `VersionKey` of contracts/api.md. */
const toVersionKey = (row: VersionRow) => ({
  questionVersionId: row.id,
  versionNo: row.version_no,
  questionType: row.question_type,
  prompt: row.prompt,
  options: row.question_options.map((option) => ({
    position: option.position,
    content: option.content,
    isCorrect: option.is_correct,
  })),
  acceptedAnswers: row.question_accepted_answers.map(({ answer_text }) => answer_text),
  caseSensitive: row.case_sensitive,
  normalizeWhitespace: row.normalize_whitespace,
  reviewedAt: row.reviewed_at?.toISOString() ?? null,
});

/** Regrading after a correction of an answer key (feature 010, plan.md D6 and D7). */
@Injectable()
export class RegradeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly classes: ClassPolicy,
    private readonly notifications: NotificationsService,
    private readonly corrections: ResultCorrectionService,
  ) {}

  /** A lecturer of the class, responsible or supporting; everyone else is not allowed. */
  private async requireLecturer(classId: string, actor: PolicyUser) {
    const role = await this.classes.classRoleOf(actor, classId);
    if (role !== 'responsible' && role !== 'supporting') throw notAllowed();
  }

  /** The assessment's class, or not allowed (an unknown id is answered like a foreign one). */
  private async classOf(assessmentId: string): Promise<string> {
    const assessment = await this.prisma.assessments.findUnique({
      where: { id: assessmentId },
      select: { class_id: true },
    });
    if (!assessment) throw notAllowed();
    return assessment.class_id;
  }

  /** The items with the version in use and the decisions so far (plan.md D7). */
  async listForAssessment(assessmentId: string, actor: PolicyUser) {
    await this.requireLecturer(await this.classOf(assessmentId), actor);
    const [items, effective, decisions] = await Promise.all([
      this.prisma.assessment_items.findMany({
        where: { assessment_id: assessmentId },
        orderBy: { position: 'asc' },
        select: itemSelect,
      }),
      effectiveMarkingVersions(this.prisma, assessmentId),
      this.prisma.regrade_decisions.findMany({
        where: { assessment_items: { assessment_id: assessmentId } },
        orderBy: [{ decided_at: 'desc' }, { id: 'desc' }],
        include: {
          assessment_items: { select: { id: true, position: true } },
          users: { select: { id: true, full_name: true } },
          question_versions_regrade_decisions_from_question_version_idToquestion_versions: {
            select: { version_no: true },
          },
          question_versions_regrade_decisions_to_question_version_idToquestion_versions: {
            select: { version_no: true },
          },
          _count: { select: { results: true } },
        },
      }),
    ]);
    const inUse = await this.versionNumbers([...effective.values()]);
    return {
      items: items.map((item) => this.toItem(item, inUse.get(effective.get(item.id)!)!)),
      decisions: decisions.map((row) => ({
        id: row.id,
        item: {
          assessmentItemId: row.assessment_items.id,
          position: row.assessment_items.position,
        },
        fromVersionNo:
          row.question_versions_regrade_decisions_from_question_version_idToquestion_versions
            .version_no,
        toVersionNo:
          row.question_versions_regrade_decisions_to_question_version_idToquestion_versions
            .version_no,
        reason: row.reason,
        decidedBy: { id: row.users.id, fullName: row.users.full_name },
        decidedAt: row.decided_at.toISOString(),
        resultsCreated: row._count.results,
      })),
    };
  }

  /** The version in use and the candidate versions of one item, with their keys (plan.md D7). */
  async listOptions(itemId: string, actor: PolicyUser) {
    const item = await this.prisma.assessment_items.findUnique({
      where: { id: itemId },
      select: { ...itemSelect, assessments: { select: { id: true, class_id: true } } },
    });
    if (!item || !(await this.classes.isResponsibleLecturer(actor, item.assessments.class_id))) {
      throw notAllowed();
    }
    const effective = await effectiveMarkingVersions(this.prisma, item.assessments.id);
    const inUseId = effective.get(item.id)!;
    const delivered = await this.prisma.question_versions.findUniqueOrThrow({
      where: { id: item.question_version_id },
      select: { question_type: true, question_options: { select: { id: true } } },
    });
    const versions = await this.prisma.question_versions.findMany({
      where: { question_id: item.question_id, OR: [{ id: inUseId }, { status: 'approved' }] },
      orderBy: { version_no: 'asc' },
      select: versionKeySelect,
    });
    const inUse = versions.find((row) => row.id === inUseId)!;
    const fits = (row: VersionRow) =>
      row.id !== inUseId &&
      row.question_type === delivered.question_type &&
      (!TYPES_WITH_OPTIONS.includes(row.question_type) ||
        row.question_options.length === delivered.question_options.length);
    const candidates = versions.filter((row) => row.status === 'approved' && fits(row));
    return {
      item: this.toItem(item, inUse.version_no),
      inUse: toVersionKey(inUse),
      candidates: candidates.map(toVersionKey),
    };
  }

  /**
   * One decision and one new result version for every graded attempt of the assessment
   * (plan.md D7): one transaction, locks in the order of "Lock order".
   */
  async regrade(assessmentId: string, dto: RegradeDto, actor: ResultsActor) {
    const classId = await this.classOf(assessmentId);
    const item = await this.prisma.assessment_items.findUnique({
      where: { id: dto.assessmentItemId },
      select: { ...itemSelect, assessment_id: true },
    });
    if (
      !item ||
      item.assessment_id !== assessmentId ||
      !(await this.classes.isResponsibleLecturer(actor, classId))
    ) {
      throw notAllowed();
    }
    return this.prisma.$transaction(
      (tx) => this.regradeIn(tx, assessmentId, classId, item, dto, actor),
      {
        timeout: REGRADE_TRANSACTION_MS,
      },
    );
  }

  private async regradeIn(
    tx: Prisma.TransactionClient,
    assessmentId: string,
    classId: string,
    item: ItemRow,
    dto: RegradeDto,
    actor: ResultsActor,
  ) {
    // Step 1: the class row, then the assessment row, both `FOR SHARE` and kept to the commit.
    // A change of the responsible lecturer or a cancellation either commits before and is seen
    // here, or waits for this transaction.
    await tx.$queryRaw`SELECT id FROM classes WHERE id = ${classId}::uuid FOR SHARE`;
    if (!(await this.classes.isResponsibleLecturer(actor, classId, tx))) throw notAllowed();
    const [assessment] = await tx.$queryRaw<{ status: string; title: string }[]>`
      SELECT status::text AS status, title FROM assessments
       WHERE id = ${assessmentId}::uuid FOR SHARE`;
    if (assessment.status !== 'published') {
      throw ruleRefused('assessment_not_published', NOT_PUBLISHED);
    }

    // Step 2: regradings, acceptances and publications of this assessment run one after the
    // other; the item is locked against a first grading at the same moment.
    await lockAssessmentResults(tx, assessmentId);
    await tx.$queryRaw`SELECT id FROM assessment_items WHERE id = ${item.id}::uuid FOR NO KEY UPDATE`;

    // Step 3: the version in use, and the checks of the corrected version.
    const from = (await effectiveMarkingVersions(tx, assessmentId)).get(item.id)!;
    await this.checkCorrectedVersion(tx, item, dto.toQuestionVersionId);

    // Step 4: the decision. `decided_at` is the time of this statement, after the locks.
    const [decision] = await tx.$queryRaw<{ id: string; decided_at: Date }[]>`
      INSERT INTO regrade_decisions
             (assessment_item_id, from_question_version_id, to_question_version_id, reason,
              decided_by, decided_at)
      VALUES (${item.id}::uuid, ${from}::uuid, ${dto.toQuestionVersionId}::uuid, ${dto.reason},
              ${actor.id}::uuid, statement_timestamp())
      RETURNING id, decided_at`;

    // Step 5: every graded attempt gets the next version, marked with the corrected version.
    const attempts = await tx.$queryRaw<{ id: string; student_id: string }[]>`
      SELECT t.id, e.student_id FROM attempts t
        JOIN enrollments e ON e.id = t.enrollment_id
       WHERE t.assessment_id = ${assessmentId}::uuid
         AND t.status IN ('submitted', 'auto_submitted')
         AND EXISTS (SELECT 1 FROM results r WHERE r.attempt_id = t.id)
       ORDER BY t.id
         FOR SHARE OF t`;
    const outcomes: { studentId: string; attemptId: string; outcome: CorrectionOutcome }[] = [];
    for (const attempt of attempts) {
      const entry = (await loadGradingInput(tx, attempt.id)).find(
        ({ itemId }) => itemId === item.id,
      )!;
      const outcome = await this.corrections.correct(tx, {
        attemptId: attempt.id,
        changes: [
          {
            assessmentItemId: item.id,
            awardedMark: gradeItem(entry.key, entry.answer, entry.maxMark),
            markingVersionId: dto.toQuestionVersionId,
          },
        ],
        basis: 'regrade',
        regradeDecisionId: decision.id,
        reason: dto.reason,
        actor,
        requireChange: false,
        audit: false,
      });
      outcomes.push({ studentId: attempt.student_id, attemptId: attempt.id, outcome });
    }

    // Steps 6 and 7: the students whose published total changed, and the audit row.
    const changed = outcomes.filter(
      ({ outcome }) => outcome.created.totalMarks !== outcome.previous.totalMarks,
    );
    for (const { studentId, attemptId, outcome } of changed) {
      if (!outcome.created.published) continue;
      await this.notifications.notify(
        tx,
        {
          eventType: 'result_corrected',
          entityType: 'attempt',
          entityId: attemptId,
          payload: { title: assessment.title, classId, assessmentId, attemptId, cause: 'regrade' },
          actorId: actor.id,
        },
        [studentId],
      );
    }
    await tx.audit_logs.create({
      data: {
        actor_id: actor.id,
        action: 'regrade.decide',
        entity_type: 'regrade_decision',
        entity_id: decision.id,
        new_data: {
          assessment_item_id: item.id,
          from_question_version_id: from,
          to_question_version_id: dto.toQuestionVersionId,
          results_created: outcomes.length,
        },
        reason: dto.reason,
        ip_address: actor.ip ?? null,
      },
    });

    // Step 8.
    const versions = await this.versionNumbers([from, dto.toQuestionVersionId], tx);
    const decider = await tx.users.findUniqueOrThrow({
      where: { id: actor.id },
      select: { id: true, full_name: true },
    });
    return {
      decision: {
        id: decision.id,
        item: { assessmentItemId: item.id, position: item.position },
        fromVersionNo: versions.get(from)!,
        toVersionNo: versions.get(dto.toQuestionVersionId)!,
        reason: dto.reason,
        decidedBy: { id: decider.id, fullName: decider.full_name },
        decidedAt: decision.decided_at.toISOString(),
        resultsCreated: outcomes.length,
      },
      resultsCreated: outcomes.length,
      totalsChanged: changed.length,
    };
  }

  /**
   * Plan.md D7 step 3, in this order: a version that is not an approved version of the item's
   * question is named as such whatever its type; then the type and the number of options must be
   * those of the delivered version.
   */
  private async checkCorrectedVersion(tx: Prisma.TransactionClient, item: ItemRow, toId: string) {
    const to = await tx.question_versions.findUnique({
      where: { id: toId },
      select: { question_id: true, status: true, question_type: true },
    });
    if (!to || to.question_id !== item.question_id || to.status !== 'approved') {
      throw ruleRefused('regrade_decisions_versions', RULE_MESSAGES.regrade_decisions_versions);
    }
    if (to.question_type !== item.question_versions.question_type) {
      throw ruleRefused('regrade_version_mismatch', MISMATCH);
    }
    if (TYPES_WITH_OPTIONS.includes(to.question_type)) {
      const keys = await loadVersionKeys(tx, [item.question_version_id, toId]);
      if (keys.get(item.question_version_id)!.options.length !== keys.get(toId)!.options.length) {
        throw ruleRefused('regrade_version_mismatch', MISMATCH);
      }
    }
  }

  /** The version numbers of the given question versions. */
  private async versionNumbers(
    ids: readonly string[],
    db: Pick<Prisma.TransactionClient, 'question_versions'> = this.prisma,
  ): Promise<Map<string, number>> {
    const rows = await db.question_versions.findMany({
      where: { id: { in: [...new Set(ids)] } },
      select: { id: true, version_no: true },
    });
    return new Map(rows.map((row) => [row.id, row.version_no]));
  }

  /** The `RegradeItem` of contracts/api.md. */
  private toItem(item: ItemRow, versionInUseNo: number) {
    return {
      assessmentItemId: item.id,
      position: item.position,
      maxMark: item.max_mark.toNumber(),
      questionType: item.question_versions.question_type,
      prompt: item.question_versions.prompt.slice(0, PROMPT_LENGTH),
      deliveredVersionNo: item.question_versions.version_no,
      versionInUseNo,
    };
  }
}
