import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { http } from '../../shared/api/http';
import { RoleType } from '../../shared/api/session';

interface AuditActor {
  id: string;
  fullName: string;
  email: string;
}

export interface AuditEntry {
  id: string;
  occurredAt: string;
  actor: AuditActor | null;
  action: string;
  entityType: string;
  entityId: string | null;
  oldData: unknown;
  newData: unknown;
  reason: string | null;
  ipAddress: string | null;
}

export interface AuditLogFilter {
  from?: string;
  to?: string;
  actor?: string;
  actions: readonly string[];
}

export interface Backup {
  name: string;
  createdAt: string;
  createdBy: AuditActor;
  databaseBytes: number;
  filesBytes: number;
}

export const AUDIT_AREAS = {
  'Accounts and roles': [
    'account.create',
    'account.suspend',
    'account.reactivate',
    'account.reset_password',
    'role.grant',
    'role.revoke',
  ],
  'Enrollment and teaching': [
    'enrollment.create',
    'enrollment.status_change',
    'teaching_assignment.assign',
    'teaching_assignment.replace_responsible',
    'teaching_assignment.end',
    'roster_delegation.grant',
    'roster_delegation.remove',
  ],
  'Publication of materials': [
    'publication.publish',
    'publication.hide',
    'publication.show',
    'publication.switch_version',
    'publication.update',
  ],
  'Question banks': [
    'question_bank.grant',
    'question_bank.revoke',
    'question_version.retire',
    'question.archive',
  ],
  Assessments: [
    'assessment.publish',
    'assessment.cancel',
    'assessment.replace',
    'assessment.submit_for_approval',
    'assessment.withdraw_from_approval',
    'assessment.approve',
    'assessment.reject',
    'assessment.return_to_draft',
    'assessment.exam_window',
    'assessment_exception.record',
    'attempt.finalized_enrollment_inactive',
    'assessment.release_responses',
    'assessment.release_answers',
  ],
  Results: ['result.publish', 'result.correct', 'review_request.decide', 'regrade.decide'],
  Operations: ['backup.create', 'backup.restore'],
} as const;

export const ENTITY_TYPE_LABELS: Readonly<Record<string, string>> = {
  user: 'Account',
  enrollment: 'Enrollment',
  teaching_assignment: 'Teaching assignment',
  material_publication: 'Material publication',
  question_bank_grant: 'Question bank permission',
  question_version: 'Question version',
  question: 'Question',
  assessment: 'Assessment',
  attempt: 'Attempt',
  review_request: 'Review request',
  result: 'Result',
  regrade_decision: 'Regrading',
  assessment_exception: 'Assessment exception',
  backup: 'Backup',
};

export function useAuditLog(filter: AuditLogFilter, page: number, enabled = true) {
  return useQuery({
    queryKey: ['audit-log', filter, page],
    enabled,
    queryFn: ({ signal }) => {
      const query = new URLSearchParams({ page: String(page) });
      if (filter.from) query.set('from', filter.from);
      if (filter.to) query.set('to', filter.to);
      if (filter.actor) query.set('actor', filter.actor);
      filter.actions.forEach((action) => query.append('action', action));
      return http.get<AuditEntry[]>('/audit-logs?' + query.toString(), { signal });
    },
  });
}

export function useBackups() {
  return useQuery({
    queryKey: ['backups'],
    queryFn: async () => (await http.get<Backup[]>('/backups')).data,
  });
}

export function useCreateBackup() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async () => (await http.post<Backup>('/backups')).data,
    onSuccess: () => client.invalidateQueries({ queryKey: ['backups'] }),
  });
}

export interface RoleHistoryEntry {
  role: RoleType;
  grantedBy: { id: string; fullName: string } | null;
  grantedAt: string;
  revokedBy: { id: string; fullName: string } | null;
  revokedAt: string | null;
}

export interface Account {
  id: string;
  email: string;
  fullName: string;
  status: 'active' | 'suspended';
  roles: RoleType[];
  studentCode: string | null;
  staffCode: string | null;
  department: { id: string; code: string; name: string } | null;
  signInMethod: 'microsoft' | 'local';
  mustChangePassword: boolean;
  createdAt: string;
  roleHistory?: RoleHistoryEntry[];
}

export function useAccounts(filter: { search?: string; role?: string; status?: string } = {}) {
  return useQuery<Account[]>({
    queryKey: ['accounts', filter],
    queryFn: async () => {
      const sp = new URLSearchParams();
      if (filter.search) sp.set('search', filter.search);
      if (filter.role) sp.set('role', filter.role);
      if (filter.status) sp.set('status', filter.status);
      sp.set('limit', '100');
      const res = await http.get<Account[]>(`/users?${sp.toString()}`);
      return res.data;
    },
  });
}

export function useAccount(userId: string | undefined) {
  return useQuery<Account | null>({
    queryKey: ['account', userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const res = await http.get<Account>(`/users/${userId}`);
      return res.data;
    },
  });
}

export function useCreateAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: {
      email: string;
      fullName: string;
      roles: RoleType[];
      studentCode?: string;
      staffCode?: string;
      departmentId?: string;
      temporaryPassword?: string;
    }) => (await http.post<Account>('/users', body)).data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['accounts'] }),
  });
}

export function useSuspendAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (userId: string) =>
      (await http.post<Account>(`/users/${userId}/suspend`)).data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['accounts'] }),
  });
}

export function useReactivateAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (userId: string) =>
      (await http.post<Account>(`/users/${userId}/reactivate`)).data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['accounts'] }),
  });
}

export function useResetPassword() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      userId,
      temporaryPassword,
    }: {
      userId: string;
      temporaryPassword: string;
    }) => {
      await http.post(`/users/${userId}/reset-password`, { temporaryPassword });
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['accounts'] }),
  });
}

export function useGrantRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      userId,
      role,
      studentCode,
      staffCode,
      departmentId,
    }: {
      userId: string;
      role: RoleType;
      studentCode?: string;
      staffCode?: string;
      departmentId?: string;
    }) =>
      (
        await http.post<Account>(`/users/${userId}/roles`, {
          role,
          studentCode,
          staffCode,
          departmentId,
        })
      ).data,
    onSuccess: (_data, variables) => {
      void qc.invalidateQueries({ queryKey: ['accounts'] });
      void qc.invalidateQueries({ queryKey: ['account', variables.userId] });
      void qc.invalidateQueries({ queryKey: ['session'] });
    },
  });
}

export function useRevokeRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: RoleType }) => {
      await http.delete(`/users/${userId}/roles/${role}`);
    },
    onSuccess: (_data, variables) => {
      void qc.invalidateQueries({ queryKey: ['accounts'] });
      void qc.invalidateQueries({ queryKey: ['account', variables.userId] });
      void qc.invalidateQueries({ queryKey: ['session'] });
    },
  });
}
