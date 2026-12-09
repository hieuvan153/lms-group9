import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { http } from '../../shared/api/http';
import { usePublishResults, useReleaseAnswers, useReleaseResponses } from './api';

vi.mock('../../shared/api/http', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../shared/api/http')>();
  return {
    ...actual,
    http: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
  };
});

describe('results api: the pages read again after a publication or a release', () => {
  let client: QueryClient;
  let invalidate: MockInstance<QueryClient['invalidateQueries']>;

  function wrapper({ children }: { children: React.ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }

  /** The keys the overview, the lines of the assessment and the attempt pages are read with. */
  function invalidatedKeys(): unknown[] {
    return invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown }).queryKey);
  }

  beforeEach(() => {
    vi.clearAllMocks();
    client = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    invalidate = vi.spyOn(client, 'invalidateQueries');
    vi.mocked(http.post).mockResolvedValue({ data: {} } as never);
  });

  it('AC-009-US2-01 publishing invalidates the class results, the lines of the assessment and the attempt results', async () => {
    const { result } = renderHook(() => usePublishResults('as3'), { wrapper });

    await act(async () => {
      await result.current.mutateAsync();
    });

    expect(http.post).toHaveBeenCalledWith('/assessments/as3/results/publish');
    expect(invalidatedKeys()).toEqual(
      expect.arrayContaining([
        ['class-results'],
        ['assessment-results', 'as3'],
        ['attempt-result'],
      ]),
    );
  });

  it.each([
    ['AC-009-US5-01 responses', useReleaseResponses, '/assessments/as3/release-responses'],
    ['AC-009-US5-02 answers', useReleaseAnswers, '/assessments/as3/release-answers'],
  ])('%s: a release invalidates the same queries', async (_name, useHook, path) => {
    const { result } = renderHook(() => useHook('as3'), { wrapper });

    await act(async () => {
      await result.current.mutateAsync();
    });

    expect(http.post).toHaveBeenCalledWith(path);
    expect(invalidatedKeys()).toEqual(
      expect.arrayContaining([
        ['class-results'],
        ['assessment-results', 'as3'],
        ['attempt-result'],
      ]),
    );
  });
});
