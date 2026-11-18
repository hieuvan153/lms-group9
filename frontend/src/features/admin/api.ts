import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { http } from '../../shared/api/http';
import { RoleType } from '../../shared/api/session';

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
