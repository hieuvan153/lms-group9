import { useQuery } from '@tanstack/react-query';
import { http, setCsrfToken } from './http';
import { queryClient } from './query-client';

export type RoleType = 'STUDENT' | 'LECTURER' | 'ADMIN';

export interface CurrentUser {
  id: string;
  email: string;
  fullName: string;
  roles: RoleType[];
  mustChangePassword: boolean;
  hasLocalPassword: boolean;
  csrfToken: string;
}

export function useSession() {
  return useQuery<CurrentUser | null>({
    queryKey: ['session'],
    queryFn: async () => {
      try {
        const res = await http.get<CurrentUser>('/auth/me');
        if (res.data?.csrfToken) {
          setCsrfToken(res.data.csrfToken);
        }
        return res.data;
      } catch {
        setCsrfToken('');
        return null;
      }
    },
    staleTime: 60_000,
  });
}

export async function signOut(): Promise<void> {
  try {
    await http.post('/auth/sign-out');
  } finally {
    setCsrfToken('');
    queryClient.setQueryData(['session'], null);
    queryClient.clear();
  }
}

