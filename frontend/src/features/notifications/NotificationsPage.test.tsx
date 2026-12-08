import { fireEvent, screen, waitFor } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../test/render';
import { type Notification, useMarkRead, useNotifications } from './api';
import { NotificationsPage } from './NotificationsPage';

vi.mock('./api', () => ({
  useNotifications: vi.fn(),
  useMarkRead: vi.fn(),
}));

const unreadAnnouncement: Notification = {
  id: 'n-1',
  kind: 'announcement',
  eventType: null,
  title: 'Welcome to SE101-A',
  classId: 'c1',
  classCode: 'SE101-A',
  entityType: null,
  entityId: 'a1',
  payload: {},
  createdAt: '2026-12-10T09:00:00.000Z',
  readAt: null,
};

describe('NotificationsPage', () => {
  const mutateAsync = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mutateAsync.mockResolvedValue({ ...unreadAnnouncement, readAt: '2026-12-10T10:00:00.000Z' });
    vi.mocked(useMarkRead).mockReturnValue({
      mutateAsync,
      isPending: false,
    } as never);
  });

  it('AC-011-US1-09 shows "No notifications." when list is empty', () => {
    vi.mocked(useNotifications).mockReturnValue({
      data: { data: [], meta: { total: 0, page: 1, limit: 20 } },
      isLoading: false,
      error: null,
    } as never);

    renderWithProviders(<NotificationsPage />);
    expect(screen.getByText('No notifications.')).toBeInTheDocument();
  });

  it('AC-011-US1-04 AC-011-US1-08 marks notification as read and toggles Unread only filter', async () => {
    vi.mocked(useNotifications).mockReturnValue({
      data: { data: [unreadAnnouncement], meta: { total: 1, page: 1, limit: 20 } },
      isLoading: false,
      error: null,
    } as never);

    renderWithProviders(<NotificationsPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Mark as read' }));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledWith('n-1'));

    fireEvent.click(screen.getByLabelText('Unread only'));
    expect(vi.mocked(useNotifications)).toHaveBeenLastCalledWith(1, true);
  });

  it('AC-011-US1-10 selecting a notification marks it read and navigates to its target route', async () => {
    vi.mocked(useNotifications).mockReturnValue({
      data: { data: [unreadAnnouncement], meta: { total: 1, page: 1, limit: 20 } },
      isLoading: false,
      error: null,
    } as never);

    renderWithProviders(
      <Routes>
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/classes/c1/announcements" element={<div>Announcements target</div>} />
      </Routes>,
      { route: '/notifications' },
    );

    fireEvent.click(screen.getByRole('button', { name: /Announcement: Welcome to SE101-A/i }));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledWith('n-1'));
    expect(await screen.findByText('Announcements target')).toBeInTheDocument();
  });

  it('AC-011-US1-09 shows ErrorBanner without "No notifications." when loading fails', () => {
    vi.mocked(useNotifications).mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new Error('Server unavailable'),
    } as never);

    renderWithProviders(<NotificationsPage />);
    expect(screen.getByRole('alert')).toHaveTextContent('Server unavailable');
    expect(screen.queryByText('No notifications.')).not.toBeInTheDocument();
  });

  it('AC-011-US1-08 steps back to the previous page when Unread only empties the current page while meta.total > 0', async () => {
    vi.mocked(useNotifications).mockImplementation((page) => {
      if (page === 1) {
        return {
          data: {
            data: [unreadAnnouncement],
            meta: { total: 21, page: 1, limit: 20 },
          },
          isLoading: false,
          error: null,
        } as never;
      }
      return {
        data: {
          data: [],
          meta: { total: 20, page: 2, limit: 20 },
        },
        isLoading: false,
        error: null,
      } as never;
    });

    renderWithProviders(<NotificationsPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    await waitFor(() => {
      expect(vi.mocked(useNotifications)).toHaveBeenLastCalledWith(1, false);
    });
  });
});
