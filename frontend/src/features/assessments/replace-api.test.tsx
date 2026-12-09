import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { http } from '../../shared/api/http';
import { assessment } from '../../test/assessment-fixtures';
import { useReplaceAssessment } from './api';

vi.mock('../../shared/api/http', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../shared/api/http')>();
  return {
    ...actual,
    http: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
  };
});

describe('useReplaceAssessment', () => {
  let client: QueryClient;

  function wrapper({ children }: { children: React.ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }

  beforeEach(() => {
    vi.clearAllMocks();
    client = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  it('AC-006-US5-01 AC-006-US5-03 the original and the lists of the class are read again, the replacement is stored', async () => {
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    const draft = assessment({ id: 'as-new', status: 'draft' });
    vi.mocked(http.post).mockResolvedValue({
      data: { assessment: draft, skippedItems: [] },
    } as never);
    const { result } = renderHook(() => useReplaceAssessment(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync('as-old');
    });

    expect(http.post).toHaveBeenCalledWith('/assessments/as-old/replacement');
    const keys = invalidate.mock.calls.map(
      ([filters]) => (filters as { queryKey: unknown }).queryKey,
    );
    expect(keys).toEqual(expect.arrayContaining([['assessment', 'as-old'], ['class-assessments']]));
    expect(client.getQueryData(['assessment', 'as-new'])).toEqual(draft);
  });
});
