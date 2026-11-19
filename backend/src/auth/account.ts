import { ApiError, ruleRefused } from '../common/api-error.js';
import type { Prisma, user_status } from '../generated/prisma/client.js';
import { ROLE_TYPES, type RoleType } from './current-user.js';

/** The acting Admin or lecturer, written to `granted_by`, `revoked_by` and `audit_logs`. */
export interface Actor {
  id: string;
  ip?: string | null;
}

export interface Account {
  id: string;
  email: string;
  fullName: string;
  status: user_status;
  roles: RoleType[];
  studentCode: string | null;
  staffCode: string | null;
  department: { id: string; code: string; name: string } | null;
  signInMethod: 'microsoft' | 'local';
  mustChangePassword: boolean;
  createdAt: Date;
}

interface PersonRef {
  id: string;
  fullName: string;
}

export interface RoleHistoryEntry {
  role: string;
  grantedBy: PersonRef | null;
  grantedAt: Date;
  revokedBy: PersonRef | null;
  revokedAt: Date | null;
}

export const activeRoles = {
  where: { revoked_at: null },
  select: { role_code: true },
} satisfies Prisma.users$user_roles_user_roles_user_idTousersArgs;

export const accountSelect = {
  id: true,
  email: true,
  full_name: true,
  status: true,
  password_hash: true,
  must_change_password: true,
  created_at: true,
  user_roles_user_roles_user_idTousers: activeRoles,
  student_profiles: { select: { student_code: true } },
  lecturer_profiles: {
    select: {
      staff_code: true,
      departments_lecturer_profiles_department_idTodepartments: {
        select: { id: true, code: true, name: true },
      },
    },
  },
} satisfies Prisma.usersSelect;

type AccountRow = Prisma.usersGetPayload<{ select: typeof accountSelect }>;

export function toRoles(rows: readonly { role_code: string }[]): RoleType[] {
  const held = new Set(rows.map((row) => row.role_code));
  return ROLE_TYPES.filter((role) => held.has(role));
}

/** Maps a row to the Account object of contracts/api.md; never exposes the hash. */
export function toAccount(row: AccountRow): Account {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    status: row.status,
    roles: toRoles(row.user_roles_user_roles_user_idTousers),
    studentCode: row.student_profiles?.student_code ?? null,
    staffCode: row.lecturer_profiles?.staff_code ?? null,
    department:
      row.lecturer_profiles?.departments_lecturer_profiles_department_idTodepartments ?? null,
    signInMethod: row.password_hash ? 'local' : 'microsoft',
    mustChangePassword: row.must_change_password,
    createdAt: row.created_at,
  };
}

export const roleHistorySelect = {
  role_code: true,
  granted_at: true,
  revoked_at: true,
  users_user_roles_granted_byTousers: { select: { id: true, full_name: true } },
  users_user_roles_revoked_byTousers: { select: { id: true, full_name: true } },
} satisfies Prisma.user_rolesSelect;

type RoleHistoryRow = Prisma.user_rolesGetPayload<{ select: typeof roleHistorySelect }>;

const toPerson = (row: { id: string; full_name: string } | null): PersonRef | null =>
  row ? { id: row.id, fullName: row.full_name } : null;

export function toRoleHistory(row: RoleHistoryRow): RoleHistoryEntry {
  return {
    role: row.role_code,
    grantedBy: toPerson(row.users_user_roles_granted_byTousers),
    grantedAt: row.granted_at,
    revokedBy: toPerson(row.users_user_roles_revoked_byTousers),
    revokedAt: row.revoked_at,
  };
}

/** One `audit_logs` row about an account, in the transaction of the change (plan.md D9). */
export function auditUser(
  db: Prisma.TransactionClient,
  actor: Actor,
  action: string,
  userId: string,
  change: { old_data?: object; new_data?: object },
) {
  return db.audit_logs.create({
    data: {
      actor_id: actor.id,
      action,
      entity_type: 'user',
      entity_id: userId,
      ip_address: actor.ip ?? null,
      ...change,
    },
  });
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export const invalidInput = (message: string) => new ApiError(400, 'validation_failed', message);

export const cannotChangeOwnAccess = () =>
  ruleRefused(
    'cannot_change_own_access',
    'You cannot suspend your own account or remove your own Admin role.',
  );

export const lastActiveAdmin = () =>
  ruleRefused(
    'last_active_admin',
    'At least one active Admin must remain. Give another account the Admin role first.',
  );

export const localPasswordNotAllowed = () =>
  ruleRefused(
    'local_password_not_allowed',
    'Only Admin accounts can have a local password while test accounts are off.',
  );
