import { Injectable } from '@nestjs/common';
import { notAllowed, ruleRefused } from '../common/api-error.js';
import type { Page } from '../common/pagination.js';
import { Prisma } from '../generated/prisma/client.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { ClassPolicy, type PolicyUser } from '../policy/class-policy.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ListOwnResultsDto } from './dto/list-own-results.dto.js';
import type { ListResultsDto } from './dto/list-results.dto.js';
import {
  attemptRows,
  figures,
  overview,
  ownPublished,
  ownPublishedOne,
  selectedAttemptIds,
} from './result-queries.js';
import { lockAssessmentResults } from './result-locks.js';
import {
  toAttemptRow,
  toLecturerItem,
  toMyResultSummary,
  toOverview,
  toResultSummary,
  toStudentDetail,
  type LecturerItemInput,
  type VersionInput,
} from './result-views.js';

/** The policy user plus the address of the request, for the audit row. */
export interface ResultsActor extends PolicyUser {
  ip?: string | null;
}

export interface PublishOutcome {
  publishedCount: number;
  publishedAt: string | null;
}

/** Transaction limit of a publication: it may wait for the results lock behind a regrading. */
const PUBLISH_TRANSACTION_MS = 30_000;

/** An assessment item with its delivered question version, and a response of the attempt. */
interface ItemRow {
  id: string;
  position: number;
  max_mark: Prisma.Decimal;
  question_versions: unknown;
}
type ResponseRow = NonNullable<LecturerItemInput['response']> & { assessment_item_id: string };

const questionVersionInclude = {
  question_options: { orderBy: { position: 'asc' as const } },
  question_accepted_answers: true,
};

/** Reading and publishing results (feature 009, plan.md D2 to D5). */
@Injectable()
export class ResultsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly classes: ClassPolicy,
    private readonly notifications: NotificationsService,
  ) {}

  /** A lecturer of the class, responsible or supporting; everyone else is not allowed. */
  private async requireLecturer(classId: string | undefined, actor: PolicyUser) {
    const role = classId ? await this.classes.classRoleOf(actor, classId) : null;
    if (role !== 'responsible' && role !== 'supporting') throw notAllowed();
  }

  private async classOfAssessment(assessmentId: string): Promise<string | undefined> {
    const row = await this.prisma.assessments.findUnique({
      where: { id: assessmentId },
      select: { class_id: true },
    });
    return row?.class_id;
  }

  /** One entry per published (or later cancelled) assessment of the class, newest first. */
  async listForClass(classId: string, actor: PolicyUser) {
    await this.requireLecturer(classId, actor);
    const rows = await overview(this.prisma, classId);
    const withFigures = await Promise.all(
      rows.map(async (row) => toOverview(row, await figures(this.prisma, row.assessment_id))),
    );
    return withFigures;
  }

  /** The attempts of one assessment, a page at a time, with the attempt that counts marked. */
  async listForAssessment(
    assessmentId: string,
    actor: PolicyUser,
    query: Pick<ListResultsDto, 'page' | 'limit'>,
  ): Promise<Page<ReturnType<typeof toAttemptRow>>> {
    await this.requireLecturer(await this.classOfAssessment(assessmentId), actor);
    const [{ rows, total }, selected] = await Promise.all([
      attemptRows(this.prisma, assessmentId, query),
      selectedAttemptIds(this.prisma, assessmentId),
    ]);
    const counting = new Set(selected);
    return {
      items: rows.map((row) => toAttemptRow(row, counting)),
      total,
      page: query.page,
      limit: query.limit,
    };
  }

  /**
   * The questions of an attempt with the marks of one result version, as the mappers read them.
   * Without a result there is no marking version: the key of the delivered one is shown.
   */
  private async itemInputs(
    items: ItemRow[],
    responses: ResponseRow[],
    resultId: string | undefined,
  ): Promise<LecturerItemInput[]> {
    const marks = resultId
      ? await this.prisma.result_item_marks.findMany({
          where: { result_id: resultId },
          include: { question_versions: { include: questionVersionInclude } },
        })
      : [];
    const markOf = new Map(marks.map((mark) => [mark.assessment_item_id, mark]));
    const responseOf = new Map(responses.map((row) => [row.assessment_item_id, row]));
    return items.map((item) => {
      const mark = markOf.get(item.id);
      return {
        item,
        delivered: item.question_versions as VersionInput,
        marking: (mark?.question_versions ?? item.question_versions) as VersionInput,
        response: responseOf.get(item.id),
        awardedMark: mark?.awarded_mark ?? null,
      };
    });
  }

  /** One attempt with its versions and, for the current version, every question (plan.md D5). */
  async getAttemptResult(attemptId: string, actor: PolicyUser) {
    const attempt = await this.prisma.attempts.findUnique({
      where: { id: attemptId },
      include: {
        assessments: { select: { id: true, title: true, class_id: true } },
        enrollments: { include: { student_profiles: { include: { users: true } } } },
      },
    });
    await this.requireLecturer(attempt?.assessments.class_id, actor);
    if (!attempt) throw notAllowed();

    const [versions, items, responses, selected, replacing] = await Promise.all([
      this.prisma.results.findMany({
        where: { attempt_id: attemptId },
        orderBy: { version_no: 'desc' },
        include: { users_results_created_byTousers: { select: { full_name: true } } },
      }),
      this.prisma.assessment_items.findMany({
        where: { assessment_id: attempt.assessment_id },
        orderBy: { position: 'asc' },
        include: { question_versions: { include: questionVersionInclude } },
      }),
      this.prisma.responses.findMany({
        where: { attempt_id: attemptId },
        include: { response_options: true },
      }),
      selectedAttemptIds(this.prisma, attempt.assessment_id),
      this.prisma.exception_attempts.count({
        where: {
          attempt_id: attemptId,
          assessment_exceptions: { exception_type: 'extra_attempt' },
        },
      }),
    ]);
    const inputs = await this.itemInputs(items, responses, versions[0]?.id);
    const student = attempt.enrollments.student_profiles;
    const replaced = replacing > 0;
    const cancelled = attempt.status === 'cancelled';

    return {
      attemptId: attempt.id,
      attemptNo: attempt.attempt_no,
      attemptStatus: attempt.status,
      startedAt: attempt.started_at,
      finalizedAt: attempt.finalized_at,
      student: {
        id: student.user_id,
        studentCode: student.student_code,
        fullName: student.users.full_name,
      },
      assessment: {
        id: attempt.assessments.id,
        title: attempt.assessments.title,
        classId: attempt.assessments.class_id,
      },
      maxTotal: items
        .reduce((sum, item) => sum.add(item.max_mark), new Prisma.Decimal(0))
        .toNumber(),
      counts: !cancelled && !replaced && selected.includes(attempt.id),
      replaced,
      versions: versions.map((version) =>
        toResultSummary({
          ...version,
          created_by_name: version.users_results_created_byTousers?.full_name ?? null,
        }),
      ),
      items: inputs.map(toLecturerItem),
    };
  }

  /** The caller's attempts that have a published result, newest publication first (plan.md D2, D3). */
  async listOwnResults(
    student: PolicyUser,
    query: Pick<ListOwnResultsDto, 'page' | 'limit' | 'classId'>,
  ): Promise<Page<ReturnType<typeof toMyResultSummary>>> {
    const { rows, total } = await ownPublished(this.prisma, student.id, query);
    return {
      items: rows.map(toMyResultSummary),
      total,
      page: query.page,
      limit: query.limit,
    };
  }

  /**
   * One own published result at the level the releases allow (plan.md D6). A foreign attempt, an
   * unknown one and an unpublished result are answered the same way. Marks come from the newest
   * published version, never from a later unpublished one; the history lists the published ones.
   */
  async getOwnResult(attemptId: string, student: PolicyUser) {
    const row = await ownPublishedOne(this.prisma, student.id, attemptId);
    if (!row) throw notAllowed();
    const published = await this.prisma.results.findMany({
      where: { attempt_id: attemptId, published_at: { not: null } },
      orderBy: { version_no: 'desc' },
      select: {
        id: true,
        version_no: true,
        total_marks: true,
        published_at: true,
        change_reason: true,
      },
    });
    const history = published.flatMap((version) =>
      version.published_at ? [{ ...version, published_at: version.published_at }] : [],
    );
    if (row.attempt_status === 'cancelled') return toStudentDetail(row, [], history);
    const [items, responses] = await Promise.all([
      this.prisma.assessment_items.findMany({
        where: { assessment_id: row.assessment_id },
        orderBy: { position: 'asc' },
        include: { question_versions: { include: questionVersionInclude } },
      }),
      this.prisma.responses.findMany({
        where: { attempt_id: attemptId },
        include: { response_options: true },
      }),
    ]);
    const shown = history.find((version) => version.version_no === row.version_no);
    return toStudentDetail(row, await this.itemInputs(items, responses, shown?.id), history);
  }

  /**
   * Publishes the current, unpublished result of every submitted attempt of the assessment, in
   * one transaction with its notification and its audit row (plan.md D4). The lock order is the
   * one of specs/010 "Lock order": class row, assessment row, the results lock, the attempts.
   */
  async publish(assessmentId: string, actor: ResultsActor): Promise<PublishOutcome> {
    const classId = await this.classOfAssessment(assessmentId);
    // The early answer; the check that decides is repeated inside the transaction.
    if (!classId || !(await this.classes.isResponsibleLecturer(actor, classId))) {
      throw notAllowed();
    }
    return this.prisma.$transaction((tx) => this.publishIn(tx, assessmentId, classId, actor), {
      timeout: PUBLISH_TRANSACTION_MS,
    });
  }

  private async publishIn(
    tx: Prisma.TransactionClient,
    assessmentId: string,
    classId: string,
    actor: ResultsActor,
  ): Promise<PublishOutcome> {
    const [klass] = await tx.$queryRaw<{ status: string }[]>`
      SELECT status::text AS status FROM classes WHERE id = ${classId}::uuid FOR SHARE`;
    if (!(await this.classes.isResponsibleLecturer(actor, classId, tx))) throw notAllowed();
    const [assessment] = await tx.$queryRaw<{ id: string; title: string; status: string }[]>`
      SELECT id, title, status::text AS status FROM assessments
       WHERE id = ${assessmentId}::uuid FOR SHARE`;
    if (!assessment) throw notAllowed();
    if (assessment.status !== 'published') {
      throw ruleRefused(
        'assessment_not_published',
        'Only the results of a published assessment can be published.',
      );
    }
    if (klass.status === 'closed') {
      throw ruleRefused('class_closed', 'The class is closed. It is read-only.');
    }
    await lockAssessmentResults(tx, assessment.id);

    // A cancellation of an attempt that commits first leaves it out; one that comes later waits.
    const locked = await tx.$queryRaw<{ id: string }[]>`
      SELECT t.id FROM attempts t
       WHERE t.assessment_id = ${assessment.id}::uuid AND t.status IN ('submitted', 'auto_submitted')
       ORDER BY t.id
         FOR SHARE`;
    const published = locked.length
      ? await tx.$queryRaw<{ id: string; attempt_id: string; published_at: Date }[]>`
          UPDATE results r SET published_by = ${actor.id}::uuid
           WHERE r.published_at IS NULL
             AND r.attempt_id = ANY(${locked.map((row) => row.id)}::uuid[])
             AND NOT EXISTS (SELECT 1 FROM results n
                              WHERE n.attempt_id = r.attempt_id AND n.version_no > r.version_no)
          RETURNING r.id, r.attempt_id, r.published_at`
      : [];
    if (!published.length) return { publishedCount: 0, publishedAt: null };

    const owners = await tx.attempts.findMany({
      where: { id: { in: published.map((row) => row.attempt_id) } },
      select: { enrollments: { select: { student_id: true } } },
    });
    await this.notifications.notify(
      tx,
      {
        eventType: 'result_published',
        entityType: 'assessment',
        entityId: assessment.id,
        payload: { title: assessment.title, classId },
        actorId: actor.id,
      },
      owners.map((owner) => owner.enrollments.student_id),
    );
    await tx.audit_logs.create({
      data: {
        actor_id: actor.id,
        action: 'result.publish',
        entity_type: 'assessment',
        entity_id: assessment.id,
        new_data: { results_published: published.length },
        ip_address: actor.ip ?? null,
      },
    });
    return {
      publishedCount: published.length,
      publishedAt: published[0].published_at.toISOString(),
    };
  }
}
