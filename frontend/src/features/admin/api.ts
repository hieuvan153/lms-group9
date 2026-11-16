import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { http } from '../../shared/api/http';
import { RoleType } from '../../shared/api/session';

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

export function useToggleAccountStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, suspend }: { id: string; suspend: boolean }) =>
      (await http.post<Account>(`/users/${id}/${suspend ? 'suspend' : 'reactivate'}`)).data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['accounts'] }),
  });
}

