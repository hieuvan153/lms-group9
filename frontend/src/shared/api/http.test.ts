import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, http } from './http';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('http', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('sends the request to /api + path with same-origin credentials', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { success: true, data: { ok: true }, error: null }));

    await http.get('/health');

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/health',
      expect.objectContaining({ method: 'GET', credentials: 'same-origin' }),
    );
  });

  it('returns data and meta of a list answer', async () => {
    const meta = { total: 1, page: 1, limit: 20 };
    fetchMock.mockResolvedValue(jsonResponse(200, { success: true, data: [{ id: 'c1' }], error: null, meta }));

    const result = await http.get<{ id: string }[]>('/classes');

    expect(result).toEqual({ data: [{ id: 'c1' }], meta });
  });

  it('throws ApiError with status, code and message for a failure envelope', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(409, {
        success: false,
        data: null,
        error: { code: 'class_closed', message: 'The class is closed.' },
      }),
    );

    const error = await http.post('/classes/c1/roster').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 409, code: 'class_closed', message: 'The class is closed.' });
  });

  it('throws ApiError when the server cannot be reached, instead of answering with demo data', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    const error = await http.get('/auth/me').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 0, code: 'network_error' });
  });

  it('throws ApiError for a 5xx answer that is not JSON, instead of answering with demo data', async () => {
    fetchMock.mockResolvedValue(new Response('<html>Bad Gateway</html>', { status: 502 }));

    const error = await http.get('/auth/me').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 502, code: 'http_error' });
  });

  it('answers from the mock backend without calling the server in mock mode', async () => {
    vi.stubEnv('MODE', 'mock');

    await http.post('/auth/login', { email: 'admin@lms.test', password: 'any' });
    const result = await http.get<{ email: string }>('/auth/me');

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.data.email).toBe('admin@lms.test');
  });

  it('aborts with retryable network_error when reading the response body exceeds timeoutMs', async () => {
    vi.useFakeTimers();
    try {
      fetchMock.mockImplementation((_url, init) => {
        const signal = init?.signal as AbortSignal | undefined;
        const stalledResponse = {
          ok: true,
          status: 200,
          statusText: 'OK',
          json: () =>
            new Promise((_resolve, reject) => {
              signal?.addEventListener('abort', () => {
                reject(new DOMException('Aborted', 'AbortError'));
              });
            }),
        } as unknown as Response;
        return Promise.resolve(stalledResponse);
      });

      const pending = http.put('/attempts/a1/responses/i1', { revision: 1 }, { timeoutMs: 50 }).catch(
        (e: unknown) => e,
      );

      await vi.advanceTimersByTimeAsync(50);
      const error = await pending;

      expect(error).toBeInstanceOf(ApiError);
      expect(error).toMatchObject({ status: 0, code: 'network_error' });
    } finally {
      vi.useRealTimers();
    }
  });
});
