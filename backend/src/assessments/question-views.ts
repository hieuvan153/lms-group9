/*
 * Rows → the shared objects of specs/005-question-bank/contracts/api.md. Feature 006 builds
 * its AssessmentItem with `questionVersionInclude` and `toQuestionVersion`.
 */
import type { Prisma, questions } from '../generated/prisma/client.js';
import type { BankPermission } from '../policy/bank-policy.service.js';

const person = { select: { id: true, full_name: true } } as const;
type PersonRow = { id: string; full_name: string } | null;

function toPerson(row: PersonRow) {
  return row ? { id: row.id, fullName: row.full_name } : null;
}

export const questionBankInclude = {
  courses: { select: { id: true, code: true, title: true } },
} as const satisfies Prisma.question_banksInclude;
type QuestionBankRow = Prisma.question_banksGetPayload<{ include: typeof questionBankInclude }>;

export function toQuestionBank(row: QuestionBankRow, myPermission: BankPermission | null) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    course: row.courses,
    createdAt: row.created_at,
    myPermission,
  };
}

export const bankGrantInclude = {
  lecturer_profiles: {
    select: { staff_code: true, users: { select: { id: true, full_name: true, email: true } } },
  },
  users_question_bank_grants_granted_byTousers: person,
  users_question_bank_grants_revoked_byTousers: person,
} as const satisfies Prisma.question_bank_grantsInclude;
type BankGrantRow = Prisma.question_bank_grantsGetPayload<{ include: typeof bankGrantInclude }>;

export function toBankGrant(row: BankGrantRow) {
  const lecturer = row.lecturer_profiles.users;
  return {
    id: row.id,
    lecturer: {
      id: lecturer.id,
      fullName: lecturer.full_name,
      staffCode: row.lecturer_profiles.staff_code,
      email: lecturer.email,
    },
    permission: row.permission,
    grantedBy: toPerson(row.users_question_bank_grants_granted_byTousers),
    grantedAt: row.granted_at,
    revokedBy: toPerson(row.users_question_bank_grants_revoked_byTousers),
    revokedAt: row.revoked_at,
  };
}

export const grantCandidateSelect = {
  id: true,
  full_name: true,
  email: true,
  lecturer_profiles: { select: { staff_code: true } },
} as const satisfies Prisma.usersSelect;
type GrantCandidateRow = Prisma.usersGetPayload<{ select: typeof grantCandidateSelect }>;

export function toGrantCandidate(row: GrantCandidateRow) {
  return {
    id: row.id,
    fullName: row.full_name,
    staffCode: row.lecturer_profiles?.staff_code ?? null,
    email: row.email,
  };
}

export const questionVersionInclude = {
  question_options: {
    select: { id: true, position: true, content: true, is_correct: true },
    orderBy: { position: 'asc' },
  },
  question_accepted_answers: { select: { answer_text: true }, orderBy: { id: 'asc' } },
  users_question_versions_created_byTousers: person,
  users_question_versions_reviewed_byTousers: person,
} as const satisfies Prisma.question_versionsInclude;
export type QuestionVersionRow = Prisma.question_versionsGetPayload<{
  include: typeof questionVersionInclude;
}>;

/** The QuestionVersion object, with its full answer key. */
export function toQuestionVersion(row: QuestionVersionRow) {
  return {
    id: row.id,
    versionNo: row.version_no,
    status: row.status,
    questionType: row.question_type,
    prompt: row.prompt,
    feedback: row.feedback,
    options: row.question_options.map((option) => ({
      id: option.id,
      position: option.position,
      content: option.content,
      isCorrect: option.is_correct,
    })),
    acceptedAnswers: row.question_accepted_answers.map((answer) => answer.answer_text),
    caseSensitive: row.case_sensitive,
    normalizeWhitespace: row.normalize_whitespace,
    author: toPerson(row.users_question_versions_created_byTousers),
    createdAt: row.created_at,
    reviewer: toPerson(row.users_question_versions_reviewed_byTousers),
    reviewedAt: row.reviewed_at,
  };
}

type QuestionRow = Pick<questions, 'id' | 'bank_id' | 'topic' | 'created_at' | 'archived_at'>;

/** The Question object: `versions` are the visible versions, newest first (at least one). */
export function toQuestion(row: QuestionRow, versions: QuestionVersionRow[]) {
  return {
    id: row.id,
    bankId: row.bank_id,
    topic: row.topic,
    questionType: versions[0].question_type,
    createdAt: row.created_at,
    archivedAt: row.archived_at,
    versions: versions.map(toQuestionVersion),
  };
}

export const summaryVersionSelect = {
  id: true,
  version_no: true,
  status: true,
  question_type: true,
  prompt: true,
} as const satisfies Prisma.question_versionsSelect;
type SummaryVersionRow = Prisma.question_versionsGetPayload<{
  select: typeof summaryVersionSelect;
}>;

const preview = (prompt: string) => [...prompt].slice(0, 200).join('');

/** The QuestionSummary object of the list: `versions` are the visible versions, newest first. */
export function toQuestionSummary(row: QuestionRow, versions: SummaryVersionRow[]) {
  const [latest] = versions;
  const approved = versions.find((version) => version.status === 'approved');
  return {
    id: row.id,
    topic: row.topic,
    questionType: latest.question_type,
    archivedAt: row.archived_at,
    versionCount: versions.length,
    latestVersion: {
      id: latest.id,
      versionNo: latest.version_no,
      status: latest.status,
      promptPreview: preview(latest.prompt),
    },
    latestApprovedVersion: approved
      ? { id: approved.id, versionNo: approved.version_no, promptPreview: preview(approved.prompt) }
      : null,
  };
}
