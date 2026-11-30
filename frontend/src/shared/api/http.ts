import { queryClient } from './query-client';
import { navigateTo } from './navigation';
import { ApiError } from './errors';
export { ApiError } from './errors';

export interface ApiMeta {
  total: number;
  page: number;
  limit: number;
}

export interface ApiResult<T> {
  data: T;
  meta?: ApiMeta;
}

interface ApiEnvelope {
  success?: boolean;
  data?: unknown;
  error?: { code?: string; message?: string } | null;
  meta?: ApiMeta;
}

let currentCsrfToken = '';

export function setCsrfToken(token: string): void {
  currentCsrfToken = token;
}

export function getCsrfToken(): string {
  return currentCsrfToken;
}

export interface RequestOptions {
  timeoutMs?: number;
  signal?: AbortSignal;
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  isFormData = false,
  options?: RequestOptions,
): Promise<ApiResult<T>> {
  // Demo data is used only by `npm run dev:mock`. The condition starts with the build-time
  // constant DEV, so a production build drops this branch and the mock module with it.
  if (import.meta.env.DEV && import.meta.env.MODE === 'mock') {
    const { handleMockRequest } = await import('./mock-backend');
    return handleMockRequest<T>(method, path, body, isFormData);
  }

  const url = path.startsWith('/api') ? path : `/api${path.startsWith('/') ? path : `/${path}`}`;
  const headers: Record<string, string> = {};

  if (!isFormData && body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (!['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase()) && currentCsrfToken) {
    headers['X-CSRF-Token'] = currentCsrfToken;
  }

  let timeoutController: AbortController | undefined;
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  let signal = options?.signal;
  if (options?.timeoutMs && options.timeoutMs > 0) {
    timeoutController = new AbortController();
    timeoutId = setTimeout(() => timeoutController?.abort(), options.timeoutMs);
    if (signal) {
      const upstream = signal;
      if (upstream.aborted) {
        timeoutController.abort();
      } else {
        upstream.addEventListener('abort', () => timeoutController?.abort(), { once: true });
      }
    }
    signal = timeoutController.signal;
  }

  let response: Response;
  let parsed: ApiEnvelope;
  try {
    try {
      response = await fetch(url, {
        method,
        headers,
        credentials: 'same-origin',
        signal,
        body: isFormData ? (body as FormData) : body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new ApiError(0, 'network_error', 'The server cannot be reached.');
    }

    if (response.status === 204) {
      return { data: undefined as unknown as T };
    }

    try {
      parsed = (await response.json()) as ApiEnvelope;
    } catch {
      if (signal?.aborted) {
        throw new ApiError(0, 'network_error', 'The server cannot be reached.');
      }
      throw new ApiError(response.status, 'http_error', response.statusText || 'Request failed');
    }
  } finally {
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
    }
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
  get<T>(path: string, options?: RequestOptions): Promise<ApiResult<T>> {
    return request<T>('GET', path, undefined, false, options);
  },
  post<T>(path: string, body?: unknown, options?: RequestOptions): Promise<ApiResult<T>> {
    return request<T>('POST', path, body, false, options);
  },
  put<T>(path: string, body?: unknown, options?: RequestOptions): Promise<ApiResult<T>> {
    return request<T>('PUT', path, body, false, options);
  },
  patch<T>(path: string, body?: unknown, options?: RequestOptions): Promise<ApiResult<T>> {
    return request<T>('PATCH', path, body, false, options);
  },
  delete<T = void>(path: string, options?: RequestOptions): Promise<ApiResult<T>> {
    return request<T>('DELETE', path, undefined, false, options);
  },
  upload<T>(path: string, formData: FormData, options?: RequestOptions): Promise<ApiResult<T>> {
    return request<T>('POST', path, formData, true, options);
  },
};

