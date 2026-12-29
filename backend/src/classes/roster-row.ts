import type { enrollment_status } from '../generated/prisma/client.js';

export type RosterValidationReason =
  | 'missing_student_code'
  | 'invalid_student_code'
  | 'missing_email'
  | 'invalid_email'
  | 'missing_full_name'
  | 'email_belongs_to_other_student'
  | 'email_mismatch';

type SkippedReason = 'already_enrolled' | 'enrollment_not_active';
/** Reasons with which `findOrCreateStudent` refuses an account. */
const ACCOUNT_REFUSALS = ['student_role_revoked', 'admin_account'] as const;
type AccountRefusal = (typeof ACCOUNT_REFUSALS)[number];

export function isAccountRefusal(code: string): code is AccountRefusal {
  return ACCOUNT_REFUSALS.some((refusal) => refusal === code);
}

type RejectedReason =
  RosterValidationReason | 'teaches_class' | 'class_closed' | AccountRefusal | 'could_not_import';

export interface RosterRow {
  row: number;
  studentCode: string;
  fullName: string;
  email: string;
  rejection?: RosterValidationReason;
}

export type EnrollResult =
  | { outcome: 'enrolled'; enrollmentId: string }
  | { outcome: 'skipped'; reason: 'already_enrolled' }
  | {
      outcome: 'skipped';
      reason: 'enrollment_not_active';
      status: Exclude<enrollment_status, 'active'>;
    }
  | { outcome: 'rejected'; reason: 'teaches_class' };

export type ImportDetail = Pick<RosterRow, 'row' | 'studentCode'> & { message: string } & (
    { outcome: 'skipped'; reason: SkippedReason } | { outcome: 'rejected'; reason: RejectedReason }
  );

export interface ImportSummary {
  totalRows: number;
  enrolled: number;
  created: number;
  skipped: number;
  rejected: number;
  details: ImportDetail[];
}

export const ROSTER_REASON_MESSAGES: Record<SkippedReason | RejectedReason, string> = {
  missing_student_code: 'The student code is missing.',
  invalid_student_code: 'The student code must contain 1 to 20 letters and digits.',
  missing_email: 'The e-mail is missing.',
  invalid_email: 'The e-mail is invalid.',
  missing_full_name: 'A full name is required to create a new account.',
  email_belongs_to_other_student: 'The e-mail is already used by another student code.',
  email_mismatch: 'E-mail differs from the account of this student code.',
  teaches_class: 'This person is currently teaching the class.',
  class_closed: 'The class closed during import; this row was not imported.',
  student_role_revoked:
    'The Student role of this account was revoked; an Admin must grant it again.',
  admin_account: 'This is an Admin account; an Admin must grant it the Student role first.',
  could_not_import: 'The row could not be imported.',
  already_enrolled: 'The student is already enrolled.',
  enrollment_not_active: 'The existing enrollment was not reactivated.',
};
