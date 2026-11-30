import { Injectable } from '@nestjs/common';
import { ApiError, notAllowed, ruleRefused } from '../common/api-error.js';
import type { PageQueryDto } from '../common/pagination.js';
import type { Prisma, question_type } from '../generated/prisma/client.js';
import { BankPolicy } from '../policy/bank-policy.service.js';
import type { PolicyUser } from '../policy/class-policy.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RULE_MESSAGES } from '../prisma/rule-messages.js';
import { type AnswerKeyInput, toKeyRows, validateAnswerKey } from './answer-key.js';
import {
  questionVersionInclude,
  summaryVersionSelect,
  toQuestion,
  toQuestionSummary,
  toQuestionVersion,
} from './question-views.js';

export interface VersionInput extends AnswerKeyInput {
  prompt: string;
  feedback?: string;
}

export interface QuestionInput extends VersionInput {
  topic?: string;
  questionType: question_type;
}

export interface QuestionFilter extends PageQueryDto {
  search?: string;
  type?: question_type;
  hasApproved?: 'true' | 'false';
}

const approvedOnly = { status: 'approved' } as const;

/** 400 with every reason why the key does not fit the type. */
function checkKey(type: question_type, input: AnswerKeyInput) {
  const messages = validateAnswerKey(type, input);
  if (messages.length) throw new ApiError(400, 'validation_failed', messages.join(' '));
  return toKeyRows(type, input);
}

/** The version row to insert, with its answer key (plan.md D5). */
function versionData(type: question_type, input: VersionInput, authorId: string) {
  const key = checkKey(type, input);
  return {
    question_type: type,
    prompt: input.prompt,
    feedback: input.feedback || null,
    case_sensitive: key.caseSensitive,
    normalize_whitespace: key.normalizeWhitespace,
    created_by: authorId,
    question_options: { create: key.options },
    question_accepted_answers: { create: key.acceptedAnswers },
  };
}

/** `QuestionsService` of plan.md D1 and D5 (US-3.2, US-3.3). */
@Injectable()
export class QuestionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly policy: BankPolicy,
  ) {}

  /** With the permission use only approved versions are visible (decided 14 Nov 2026, C5). */
  async listForBank(bankId: string, user: PolicyUser, filter: QuestionFilter) {
    const { search, type, hasApproved, page, limit } = filter;
    const useOnly = (await this.policy.require(user, bankId, 'use')) === 'use';
    const and: Prisma.questionsWhereInput[] = [{ bank_id: bankId }];
    if (useOnly || hasApproved === 'true') and.push({ question_versions: { some: approvedOnly } });
    if (hasApproved === 'false') and.push({ question_versions: { none: approvedOnly } });
    if (type) and.push({ question_versions: { some: { question_type: type } } });
    if (search) and.push({ id: { in: await this.matching(bankId, search, useOnly) } });
    const where = { AND: and };
    const [rows, total] = await Promise.all([
      this.prisma.questions.findMany({
        where,
        include: {
          question_versions: {
            where: useOnly ? approvedOnly : undefined,
            select: summaryVersionSelect,
            orderBy: { version_no: 'desc' },
          },
        },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.questions.count({ where }),
    ]);
    const items = rows.map((row) => toQuestionSummary(row, row.question_versions));
    return { items, total, page, limit };
  }

  async get(questionId: string, user: PolicyUser) {
    const question = await this.prisma.questions.findUnique({ where: { id: questionId } });
    if (!question) throw notAllowed();
    const useOnly = (await this.policy.require(user, question.bank_id, 'use')) === 'use';
    const versions = await this.prisma.question_versions.findMany({
      where: { question_id: questionId, ...(useOnly ? approvedOnly : {}) },
      include: questionVersionInclude,
      orderBy: { version_no: 'desc' },
    });
    if (!versions.length) throw notAllowed();
    return toQuestion(question, versions);
  }

  async create(bankId: string, input: QuestionInput, actor: PolicyUser) {
    await this.policy.require(actor, bankId, 'author');
    const version = versionData(input.questionType, input, actor.id);
    // One nested create: the question, version 1 and its key in one transaction.
    const row = await this.prisma.questions.create({
      data: {
        bank_id: bankId,
        topic: input.topic || null,
        created_by: actor.id,
        question_versions: { create: { ...version, version_no: 1 } },
      },
      include: { question_versions: { include: questionVersionInclude } },
    });
    return toQuestion(row, row.question_versions);
  }

  /**
   * Every save is a new draft with the next number (C2); the type is that of version 1 (C3).
   * Two saves at the same moment meet at `uq_question_versions_no` (409).
   */
  async addVersion(questionId: string, input: VersionInput, actor: PolicyUser) {
    const question = await this.prisma.questions.findUnique({
      where: { id: questionId },
      select: {
        bank_id: true,
        question_versions: { where: { version_no: 1 }, select: { question_type: true } },
      },
    });
    if (!question) throw notAllowed();
    await this.policy.require(actor, question.bank_id, 'author');
    const version = versionData(question.question_versions[0].question_type, input, actor.id);
    const row = await this.prisma.transaction(async (tx) => {
      const { _max } = await tx.question_versions.aggregate({
        where: { question_id: questionId },
        _max: { version_no: true },
      });
      return tx.question_versions.create({
        data: { ...version, question_id: questionId, version_no: (_max.version_no ?? 0) + 1 },
        include: questionVersionInclude,
      });
    });
    return toQuestionVersion(row);
  }

  /**
   * A lecturer with manage approves a draft written by someone else (BR17). The service
   * answers with the ids of the database rules that guard the same facts (research.md R7);
   * the trigger checks the answer key (`question_versions_answer_key`).
   */
  async approve(versionId: string, reviewer: PolicyUser) {
    const version = await this.prisma.question_versions.findUnique({
      where: { id: versionId },
      select: { status: true, created_by: true, questions: { select: { bank_id: true } } },
    });
    if (!version) throw notAllowed();
    await this.policy.require(reviewer, version.questions.bank_id, 'manage');
    const refuse = (rule: string) => ruleRefused(rule, RULE_MESSAGES[rule]);
    // The state is reported first (AC-005-US3-04), also to the author of the version.
    if (version.status !== 'draft') throw refuse('question_versions_status_transition');
    if (version.created_by === reviewer.id)
      throw refuse('ck_question_versions_reviewer_not_author');
    const approved = await this.prisma.$executeRaw`
      UPDATE question_versions
         SET status = 'approved', reviewed_by = ${reviewer.id}::uuid,
             reviewed_at = statement_timestamp()
       WHERE id = ${versionId}::uuid AND status = 'draft'
    `;
    // A parallel approval came first.
    if (approved === 0) throw refuse('question_versions_status_transition');
    const row = await this.prisma.question_versions.findUniqueOrThrow({
      where: { id: versionId },
      include: questionVersionInclude,
    });
    return toQuestionVersion(row);
  }

  /** Ids of the questions whose topic or newest visible prompt contains `search`. */
  private async matching(bankId: string, search: string, useOnly: boolean): Promise<string[]> {
    const pattern = `%${search.replace(/[\\%_]/g, (character) => `\\${character}`)}%`;
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT q.id FROM questions q
       WHERE q.bank_id = ${bankId}::uuid
         AND (q.topic ILIKE ${pattern}
              OR (SELECT v.prompt FROM question_versions v
                   WHERE v.question_id = q.id AND (NOT ${useOnly}::boolean OR v.status = 'approved')
                   ORDER BY v.version_no DESC LIMIT 1) ILIKE ${pattern})
    `;
    return rows.map(({ id }) => id);
  }
}
