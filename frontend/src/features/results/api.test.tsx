import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { http } from '../../shared/api/http';
import {
  useDecideReview,
  usePublishResults,
  useRegrade,
  useReleaseAnswers,
  useReleaseResponses,
  useRequestReview,
} from './api';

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

describe('results api: the pages read again after a review request, a decision or a regrading', () => {
  let client: QueryClient;
  let invalidate: MockInstance<QueryClient['invalidateQueries']>;

  function wrapper({ children }: { children: React.ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }

  function invalidatedKeys(): unknown[] {
    return invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown }).queryKey);
  }

  const everyResultKeys = [
    ['class-results'],
    ['assessment-results'],
    ['attempt-result'],
    ['my-results'],
    ['my-result'],
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    client = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    invalidate = vi.spyOn(client, 'invalidateQueries');
    vi.mocked(http.post).mockResolvedValue({ data: {} } as never);
  });

  it('AC-010-US1-01 requesting a review invalidates the review state of that attempt', async () => {
    const { result } = renderHook(() => useRequestReview('att-1'), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ reason: 'Question 3 was marked wrong.' });
    });

    expect(http.post).toHaveBeenCalledWith('/attempts/att-1/review-requests', {
      reason: 'Question 3 was marked wrong.',
    });
    expect(invalidatedKeys()).toEqual(expect.arrayContaining([['attempt-review', 'att-1']]));
  });

  it('AC-010-US2-02 a decision invalidates the request list, the review state and every result', async () => {
    const { result } = renderHook(() => useDecideReview(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ requestId: 'rr-1', decision: 'rejected', note: 'No.' });
    });

    expect(http.post).toHaveBeenCalledWith('/review-requests/rr-1/decision', {
      decision: 'rejected',
      note: 'No.',
    });
    expect(invalidatedKeys()).toEqual(
      expect.arrayContaining([
        ['class-review-requests'],
        ['attempt-review'],
        ...everyResultKeys,
      ]),
    );
  });

  it('AC-010-US3-02 a regrading invalidates the regrades, the options and every result', async () => {
    const { result } = renderHook(() => useRegrade('as3'), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        assessmentItemId: 'ai-1',
        toQuestionVersionId: 'qv-2',
        reason: 'Wrong key.',
      });
    });

    expect(http.post).toHaveBeenCalledWith('/assessments/as3/regrades', {
      assessmentItemId: 'ai-1',
      toQuestionVersionId: 'qv-2',
      reason: 'Wrong key.',
    });
    expect(invalidatedKeys()).toEqual(
      expect.arrayContaining([['regrades', 'as3'], ['regrade-options'], ...everyResultKeys]),
    );
  });
});
