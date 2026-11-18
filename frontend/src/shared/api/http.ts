import { queryClient } from './query-client';
import { handleMockRequest } from './mock-backend';
import { navigateTo } from './navigation';

export interface ApiMeta {
  total: number;
  page: number;
  limit: number;
}

export interface ApiResult<T> {
  data: T;
  meta?: ApiMeta;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

let currentCsrfToken = '';

export function setCsrfToken(token: string): void {
  currentCsrfToken = token;
}

export function getCsrfToken(): string {
  return currentCsrfToken;
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  isFormData = false,
): Promise<ApiResult<T>> {
  const url = path.startsWith('/api') ? path : `/api${path.startsWith('/') ? path : `/${path}`}`;
  const headers: Record<string, string> = {};

  if (!isFormData && body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (!['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase()) && currentCsrfToken) {
    headers['X-CSRF-Token'] = currentCsrfToken;
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      credentials: 'same-origin',
      body: isFormData ? (body as FormData) : body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    return handleMockRequest<T>(method, path, body, isFormData);
  }

  if (response.status === 204) {
    return { data: undefined as unknown as T };
  }

  let parsed: {
    success?: boolean;
    data?: T;
    meta?: ApiMeta;
    error?: { code?: string; message?: string };
  };
  try {
    parsed = await response.json();
  } catch {
    if (response.status >= 500) {
      return handleMockRequest<T>(method, path, body, isFormData);
    }
    throw new ApiError(response.status, 'http_error', response.statusText || 'Request failed');
  }

  if (!response.ok || parsed?.success === false) {
    const code = parsed?.error?.code ?? 'http_error';
    const message = parsed?.error?.message ?? 'Request failed';

    if (response.status === 401 && code === 'unauthenticated') {
      queryClient.setQueryData(['session'], null);
      if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/sign-in')) {
        navigateTo('/sign-in', { replace: true });
      }
    } else if (response.status === 403 && code === 'password_change_required') {
      if (
        typeof window !== 'undefined' &&
        !window.location.pathname.startsWith('/change-password')
      ) {
        navigateTo('/change-password', { replace: true });
      }
    }

    throw new ApiError(response.status, code, message);
  }

  return {
    data: parsed.data as T,
    meta: parsed.meta,
  };
}

export const http = {
  get<T>(path: string): Promise<ApiResult<T>> {
    return request<T>('GET', path);
  },
  post<T>(path: string, body?: unknown): Promise<ApiResult<T>> {
    return request<T>('POST', path, body);
  },
  put<T>(path: string, body?: unknown): Promise<ApiResult<T>> {
    return request<T>('PUT', path, body);
  },
  patch<T>(path: string, body?: unknown): Promise<ApiResult<T>> {
    return request<T>('PATCH', path, body);
  },
  delete<T = void>(path: string): Promise<ApiResult<T>> {
    return request<T>('DELETE', path);
  },
  upload<T>(path: string, formData: FormData): Promise<ApiResult<T>> {
    return request<T>('POST', path, formData, true);
  },
};

