// The bell reloads the notification list when the unread count changes and when it is clicked.
// Real hooks and a real QueryClient with a fake `http`, so that the invalidation is observed as requests.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { http } from '../../shared/api/http';
import { useNotifications } from './api';
import { NotificationBell } from './NotificationBell';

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

const ListProbe = () => {
  useNotifications(1, false);
  return null;
};

const listRequests = () =>
  vi.mocked(http.get).mock.calls.filter(([url]) => String(url).startsWith('/notifications?')).length;

describe('NotificationBell list refresh', () => {
  let unreadCount: number;
  let client: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    unreadCount = 3;
    client = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    vi.mocked(http.get).mockImplementation(((url: string) =>
      url === '/notifications/unread-count'
        ? Promise.resolve({ data: { count: unreadCount } })
        : Promise.resolve({ data: [], meta: { total: 0, page: 1, limit: 20 } })) as never);
  });

  const mount = () =>
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/']}>
          <NotificationBell />
          <ListProbe />
        </MemoryRouter>
      </QueryClientProvider>,
    );

  it('AC-011-US1-03 reloads the open list when a poll finds a different unread count, not when it is the same', async () => {
    mount();
    await screen.findByRole('link', { name: 'Notifications (3 unread)' });
    await waitFor(() => expect(listRequests()).toBe(1));

    await act(async () => {
      await client.refetchQueries({ queryKey: ['notifications', 'unread-count'] });
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 100));
    });
    expect(listRequests()).toBe(1);

    unreadCount = 4;
    await act(async () => {
      await client.refetchQueries({ queryKey: ['notifications', 'unread-count'] });
    });
    await screen.findByRole('link', { name: 'Notifications (4 unread)' });
    await waitFor(() => expect(listRequests()).toBe(2));
  });

  it('AC-011-US1-01 reloads the list when the bell is clicked, even if the count did not change', async () => {
    mount();
    await screen.findByRole('link', { name: 'Notifications (3 unread)' });
    await waitFor(() => expect(listRequests()).toBe(1));

    fireEvent.click(screen.getByRole('link', { name: 'Notifications (3 unread)' }));

    await waitFor(() => expect(listRequests()).toBe(2));
  });
});
