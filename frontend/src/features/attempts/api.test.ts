import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { http } from '../../shared/api/http';
import {
  answersEqual,
  fetchMyAssessments,
  useRecordException,
  useSubmitAttempt,
  type StudentAssessment,
} from './api';

function makeAssessment(id: string): StudentAssessment {
  return {
    id,
    title: `Assessment ${id}`,
    instructions: null,
    class: { id: 'c1', classCode: 'SE101-A', courseTitle: 'SE' },
    kind: 'practice',
    purpose: 'weekly_quiz',
    openAt: '2026-11-28T08:00:00.000Z',
    closeAt: '2026-11-29T08:00:00.000Z',
    durationMinutes: 20,
    scorePolicy: 'highest',
    attemptsAllowed: 3,
    attemptsUsed: 0,
    attemptsLeft: 3,
    state: 'open',
    inProgressAttempt: null,
    lastAttempt: null,
  };
}

describe('attempts api helpers', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('AC-007-US4-01 fetches all pages of /me/assessments using limit=100 and meta.total', async () => {
    const getSpy = vi
      .spyOn(http, 'get')
      .mockResolvedValueOnce({
        data: [makeAssessment('a1'), makeAssessment('a2')],
        meta: { total: 3, page: 1, limit: 2 },
      })
      .mockResolvedValueOnce({
        data: [makeAssessment('a3')],
        meta: { total: 3, page: 2, limit: 2 },
      });

    const result = await fetchMyAssessments({ classId: 'c1' });

    expect(getSpy).toHaveBeenCalledTimes(2);
    expect(getSpy).toHaveBeenNthCalledWith(1, '/me/assessments?classId=c1&page=1&limit=100');
    expect(getSpy).toHaveBeenNthCalledWith(2, '/me/assessments?classId=c1&page=2&limit=100');
    expect(result.data.map((a) => a.id)).toEqual(['a1', 'a2', 'a3']);
  });

  it('AC-007-US2-10 compares single_choice by selectedOptionId even when selectedOptionIds is []', () => {
    expect(
      answersEqual(
        'single_choice',
        { selectedOptionId: 'opt-a', textAnswer: null, selectedOptionIds: [] },
        { selectedOptionId: 'opt-b', textAnswer: null, selectedOptionIds: [] },
      ),
    ).toBe(false);

    expect(
      answersEqual(
        'multiple_choice',
        { selectedOptionIds: ['opt-1', 'opt-2'] },
        { selectedOptionIds: ['opt-2', 'opt-1'] },
      ),
    ).toBe(true);
  });

  describe('useSubmitAttempt (T069)', () => {
    const confirmation = {
      attempt: {
        id: 'att-1',
        attemptNo: 1,
        status: 'auto_submitted',
        startedAt: '2026-11-28T10:00:00.000Z',
        deadlineAt: '2026-11-28T10:20:00.000Z',
        finalizedAt: '2026-11-28T10:20:00.000Z',
      },
      serverNow: '2026-11-28T10:20:01.000Z',
      assessment: { id: 'asm-1', title: 'Quiz 1', status: 'published' },
      answeredCount: 1,
      itemCount: 2,
    };

    function renderSubmitHook() {
      const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
      });
      const wrapper = ({ children }: { children: ReactNode }) =>
        createElement(QueryClientProvider, { client: queryClient }, children);
      return renderHook(() => useSubmitAttempt(), { wrapper });
    }

    it('AC-010-US4-20 posts { automatic: true } for an automatic submission', async () => {
      const postSpy = vi.spyOn(http, 'post').mockResolvedValue({ data: confirmation });
      const { result } = renderSubmitHook();

      await result.current.mutateAsync({ attemptId: 'att-1', automatic: true });

      expect(postSpy).toHaveBeenCalledTimes(1);
      expect(postSpy).toHaveBeenCalledWith('/attempts/att-1/submit', { automatic: true });
    });

    it('AC-007-US3-01 posts no `automatic` for the button "Submit"', async () => {
      const postSpy = vi.spyOn(http, 'post').mockResolvedValue({ data: confirmation });
      const { result } = renderSubmitHook();

      await result.current.mutateAsync({ attemptId: 'att-1' });

      expect(postSpy).toHaveBeenCalledTimes(1);
      const [path, body] = postSpy.mock.calls[0] as [string, { automatic?: boolean } | undefined];
      expect(path).toBe('/attempts/att-1/submit');
      expect(body?.automatic).toBeUndefined();
    });

    it('AC-007-US3-01 `automatic: false` is not sent as true', async () => {
      const postSpy = vi.spyOn(http, 'post').mockResolvedValue({ data: confirmation });
      const { result } = renderSubmitHook();

      await result.current.mutateAsync({ attemptId: 'att-1', automatic: false });

      const [, body] = postSpy.mock.calls[0] as [string, { automatic?: boolean } | undefined];
      expect(body?.automatic).not.toBe(true);
    });
  });
});

describe('useRecordException', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('AC-010-US4-09 recording an exception invalidates the exceptions, the attempt lines and the results', async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    const postSpy = vi.spyOn(http, 'post').mockResolvedValue({ data: {} } as never);
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, children);
    const { result } = renderHook(() => useRecordException('as3'), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        type: 'cancellation',
        reason: 'Cheating.',
        attemptId: 'att-9',
      });
    });

    expect(postSpy).toHaveBeenCalledWith('/assessments/as3/exceptions', {
      type: 'cancellation',
      reason: 'Cheating.',
      attemptId: 'att-9',
    });
    const keys = invalidate.mock.calls.map(([f]) => (f as { queryKey: unknown }).queryKey);
    expect(keys).toEqual(
      expect.arrayContaining([
        ['assessment-exceptions', 'as3'],
        ['assessment-attempts', 'as3'],
        ['assessment-results'],
        ['class-results'],
        ['attempt-result'],
      ]),
    );
  });
});
