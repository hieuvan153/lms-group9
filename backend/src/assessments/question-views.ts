/*
 * Rows → the shared objects of specs/005-question-bank/contracts/api.md. Feature 006 builds
 * its AssessmentItem with `questionVersionInclude` and `toQuestionVersion`.
 */
import type { Prisma } from '../generated/prisma/client.js';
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
