import { ruleRefused } from '../common/api-error.js';
import type { Prisma } from '../generated/prisma/client.js';
import { type Actor, auditUser, normalizeEmail } from './account.js';

type Db = Prisma.TransactionClient;

export interface StudentRef {
  id: string;
  email: string;
  fullName: string;
}

const refSelect = { id: true, email: true, full_name: true } satisfies Prisma.usersSelect;
const toRef = (row: { id: string; email: string; full_name: string }): StudentRef => ({
  id: row.id,
  email: row.email,
  fullName: row.full_name,
});

/**
 * Grants STUDENT to an account that never held it. A role an Admin revoked stays revoked: the
 * import refuses the row (409 `student_role_revoked`) instead of undoing that decision. An Admin
 * account gets the role only from an Admin on the Accounts page (BR1), never from a roster file
 * (409 `admin_account`).
 */
async function ensureStudentRole(db: Db, userId: string, actor: Actor): Promise<void> {
  const rows = await db.user_roles.findMany({
    where: { user_id: userId, role_code: { in: ['STUDENT', 'ADMIN'] } },
    select: { role_code: true, revoked_at: true },
  });
  const holds = (role: string) =>
    rows.some((row) => row.role_code === role && row.revoked_at === null);
  if (holds('STUDENT')) return;
  if (rows.some((row) => row.role_code === 'STUDENT')) {
    throw ruleRefused(
      'student_role_revoked',
      'The Student role of this account was revoked; an Admin must grant it again.',
    );
  }
  if (holds('ADMIN')) {
    throw ruleRefused(
      'admin_account',
      'This is an Admin account; an Admin must grant it the Student role first.',
    );
  }
  await db.user_roles.create({
    data: { user_id: userId, role_code: 'STUDENT', granted_by: actor.id },
  });
  await auditUser(db, actor, 'role.grant', userId, { new_data: { role_code: 'STUDENT' } });
}

/** An existing account without a student profile becomes a student too. */
async function addStudentProfile(db: Db, email: string, code: string, actor: Actor) {
  const user = await db.users.findUnique({
    where: { email },
    select: { ...refSelect, student_profiles: { select: { student_code: true } } },
  });
  if (!user) return undefined;
  if (user.student_profiles) {
    throw ruleRefused(
      'email_belongs_to_other_student',
      'The e-mail is already used by another student code.',
    );
  }
  await db.student_profiles.create({ data: { user_id: user.id, student_code: code } });
  await ensureStudentRole(db, user.id, actor);
  return toRef(user);
}

/**
 * Feature 003 roster import (plan.md D6): by student code; else by e-mail; else a new account
 * with the Student role, a profile and no password (it signs in with Microsoft).
 */
export async function findOrCreateStudentIn(
  db: Db,
  studentCode: string,
  fullName: string,
  email: string,
  actor: Actor,
): Promise<{ user: StudentRef; created: boolean }> {
  const code = studentCode.trim();
  const byCode = await db.student_profiles.findUnique({
    where: { student_code: code },
    select: { users: { select: refSelect } },
  });
  if (byCode) {
    await ensureStudentRole(db, byCode.users.id, actor);
    return { user: toRef(byCode.users), created: false };
  }

  const address = normalizeEmail(email);
  const byEmail = await addStudentProfile(db, address, code, actor);
  if (byEmail) return { user: byEmail, created: false };

  const created = await db.users.create({
    data: {
      email: address,
      full_name: fullName.trim(),
      user_roles_user_roles_user_idTousers: {
        create: { role_code: 'STUDENT', granted_by: actor.id },
      },
      student_profiles: { create: { student_code: code } },
    },
    select: refSelect,
  });
  await auditUser(db, actor, 'account.create', created.id, {
    new_data: {
      email: address,
      full_name: created.full_name,
      roles: ['STUDENT'],
      sign_in: 'microsoft',
    },
  });
  return { user: toRef(created), created: true };
}
