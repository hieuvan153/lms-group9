import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { http } from '../../shared/api/http';
import {
  notificationKeys,
  useAnnouncements,
  useMarkRead,
  useMyProgress,
  useNotifications,
  useNotSubmitted,
  useParticipation,
  usePostAnnouncement,
  useUnreadCount,
} from './api';

vi.mock('../../shared/api/http', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../shared/api/http')>();
  return {
    ...actual,
    http: {
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
      upload: vi.fn(),
    },
  };
});

function createWrapper(client: QueryClient) {
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

describe('notifications api hooks', () => {
  let client: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    client = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  it('AC-011-US1-02 AC-011-US1-03 useUnreadCount requests /notifications/unread-count with 60s foreground polling and window-focus refetch', async () => {
    vi.mocked(http.get).mockResolvedValue({ data: { count: 3 } } as never);

    const { result } = renderHook(() => useUnreadCount(), {
      wrapper: createWrapper(client),
    });

    await waitFor(() => expect(result.current.data).toEqual({ count: 3 }));
    expect(http.get).toHaveBeenCalledWith('/notifications/unread-count');

    const query = client.getQueryCache().find({ queryKey: notificationKeys.unreadCount() });
    const observerOptions = query?.observers[0]?.options as
      | {
          refetchInterval?: number;
          refetchIntervalInBackground?: boolean;
          refetchOnWindowFocus?: boolean;
        }
      | undefined;
    expect(observerOptions?.refetchInterval).toBe(60_000);
    expect(observerOptions?.refetchIntervalInBackground).toBe(false);
    expect(observerOptions?.refetchOnWindowFocus).toBe(true);
  });

  it('AC-011-US1-01 AC-011-US1-08 useNotifications sends page, limit and optional unread=true query parameter', async () => {
    vi.mocked(http.get).mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 20 },
    } as never);

    const { rerender } = renderHook(
      ({ page, unreadOnly }: { page: number; unreadOnly: boolean }) =>
        useNotifications(page, unreadOnly),
      {
        initialProps: { page: 1, unreadOnly: false },
        wrapper: createWrapper(client),
      },
    );

    await waitFor(() =>
      expect(http.get).toHaveBeenCalledWith('/notifications?page=1&limit=20'),
    );

    rerender({ page: 2, unreadOnly: true });
    await waitFor(() =>
      expect(http.get).toHaveBeenCalledWith('/notifications?page=2&limit=20&unread=true'),
    );
  });

  it('AC-011-US1-04 useMarkRead posts to /notifications/:id/read and invalidates list and unread-count queries', async () => {
    vi.mocked(http.post).mockResolvedValue({ data: { id: 'n-1', readAt: '2026-12-10T10:00:00.000Z' } } as never);
    const invalidateSpy = vi.spyOn(client, 'invalidateQueries');

    const { result } = renderHook(() => useMarkRead(), {
      wrapper: createWrapper(client),
    });

    await act(async () => {
      await result.current.mutateAsync('n-1');
    });

    expect(http.post).toHaveBeenCalledWith('/notifications/n-1/read');
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: notificationKeys.all });
  });

  it('AC-011-US1-04 marking a notification as read also reloads the unread count of the bell', async () => {
    let count = 3;
    vi.mocked(http.get).mockImplementation(((url: string) =>
      url === '/notifications/unread-count'
        ? Promise.resolve({ data: { count } })
        : Promise.resolve({ data: [], meta: { total: 0, page: 1, limit: 20 } })) as never);
    vi.mocked(http.post).mockImplementation((() => {
      count -= 1;
      return Promise.resolve({ data: { id: 'n-1', readAt: '2026-12-10T10:00:00.000Z' } });
    }) as never);

    const { result } = renderHook(
      () => ({ unread: useUnreadCount(), list: useNotifications(1, false), mark: useMarkRead() }),
      { wrapper: createWrapper(client) },
    );
    await waitFor(() => expect(result.current.unread.data).toEqual({ count: 3 }));
    await waitFor(() => expect(result.current.list.data).toBeDefined());

    await act(async () => {
      await result.current.mark.mutateAsync('n-1');
    });

    await waitFor(() => expect(result.current.unread.data).toEqual({ count: 2 }));
  });

  it('AC-011-US3-01 AC-011-US3-02 announcements hooks call class endpoints and invalidate after posting', async () => {
    vi.mocked(http.get).mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 20 },
    } as never);
    vi.mocked(http.post).mockResolvedValue({ data: { id: 'a-1' } } as never);
    const invalidateSpy = vi.spyOn(client, 'invalidateQueries');

    renderHook(() => useAnnouncements('c-1', 2), { wrapper: createWrapper(client) });
    await waitFor(() =>
      expect(http.get).toHaveBeenCalledWith('/classes/c-1/announcements?page=2&limit=20'),
    );

    const { result } = renderHook(() => usePostAnnouncement('c-1'), {
      wrapper: createWrapper(client),
    });
    await act(async () => {
      await result.current.mutateAsync({ title: 'Notice', body: 'Details' });
    });

    expect(http.post).toHaveBeenCalledWith('/classes/c-1/announcements', {
      title: 'Notice',
      body: 'Details',
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: notificationKeys.announcements('c-1'),
    });
  });

  it('AC-011-US4-01 AC-011-US5-01 useMyProgress and useParticipation request exact contract paths', async () => {
    vi.mocked(http.get).mockResolvedValue({ data: [] } as never);

    renderHook(() => useMyProgress(), { wrapper: createWrapper(client) });
    await waitFor(() => expect(http.get).toHaveBeenCalledWith('/me/progress'));

    renderHook(() => useParticipation('class-9'), { wrapper: createWrapper(client) });
    await waitFor(() =>
      expect(http.get).toHaveBeenCalledWith('/classes/class-9/participation'),
    );
  });

  it('AC-011-US5-02 useNotSubmitted keeps previous data on page change but clears it when switching assessments', async () => {
    const assessmentAStudents = [
      { enrollmentId: 'e1', studentCode: '20260001', fullName: 'Student One', state: 'not_started' },
    ];
    let resolvePage2!: (value: unknown) => void;
    let resolveAssessmentB!: (value: unknown) => void;

    vi.mocked(http.get).mockImplementation((path: string) => {
      if (path === '/assessments/as-a/participation/not-submitted?page=1&limit=20') {
        return Promise.resolve({
          data: assessmentAStudents,
          meta: { total: 21, page: 1, limit: 20 },
        }) as never;
      }
      if (path === '/assessments/as-a/participation/not-submitted?page=2&limit=20') {
        return new Promise((resolve) => {
          resolvePage2 = resolve;
        }) as never;
      }
      if (path === '/assessments/as-b/participation/not-submitted?page=1&limit=20') {
        return new Promise((resolve) => {
          resolveAssessmentB = resolve;
        }) as never;
      }
      return Promise.resolve({ data: [], meta: { total: 0, page: 1, limit: 20 } }) as never;
    });

    const { result, rerender } = renderHook(
      ({ assessmentId, page }: { assessmentId: string; page: number }) =>
        useNotSubmitted(assessmentId, page),
      {
        initialProps: { assessmentId: 'as-a', page: 1 },
        wrapper: createWrapper(client),
      },
    );

    await waitFor(() => expect(result.current.data?.data).toEqual(assessmentAStudents));

    // Changing page within the same assessment keeps previous data while loading.
    rerender({ assessmentId: 'as-a', page: 2 });
    expect(result.current.data?.data).toEqual(assessmentAStudents);
    expect(result.current.isPlaceholderData).toBe(true);
    resolvePage2({ data: [], meta: { total: 21, page: 2, limit: 20 } });

    // Switching to another assessment MUST NOT show assessment A's students while B loads.
    rerender({ assessmentId: 'as-b', page: 1 });
    await waitFor(() => expect(result.current.isLoading).toBe(true));
    expect(result.current.data).toBeUndefined();
    expect(http.get).toHaveBeenCalledWith(
      '/assessments/as-b/participation/not-submitted?page=1&limit=20',
    );
    resolveAssessmentB({ data: [], meta: { total: 0, page: 1, limit: 20 } });
  });
});
