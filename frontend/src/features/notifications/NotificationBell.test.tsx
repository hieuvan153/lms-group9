import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../test/render';
import { useUnreadCount } from './api';
import { NotificationBell } from './NotificationBell';

vi.mock('./api', () => ({
  useUnreadCount: vi.fn(),
}));

describe('NotificationBell', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('AC-011-US1-02 shows no number when unread count is 0 or missing', () => {
    vi.mocked(useUnreadCount).mockReturnValue({ data: { count: 0 } } as never);
    const { unmount } = renderWithProviders(<NotificationBell />);

    const link = screen.getByRole('link', { name: 'Notifications' });
    expect(link).toHaveAttribute('href', '/notifications');
    expect(screen.queryByText('0')).not.toBeInTheDocument();
    unmount();

    vi.mocked(useUnreadCount).mockReturnValue({ data: undefined } as never);
    renderWithProviders(<NotificationBell />);
    expect(screen.getByRole('link', { name: 'Notifications' })).toBeInTheDocument();
    expect(screen.queryByText(/\d+/)).not.toBeInTheDocument();
  });

  it('AC-011-US1-02 shows exact count for 1 and 99', () => {
    vi.mocked(useUnreadCount).mockReturnValue({ data: { count: 1 } } as never);
    const { unmount } = renderWithProviders(<NotificationBell />);
    expect(screen.getByText('1')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Notifications (1 unread)' })).toHaveAttribute(
      'href',
      '/notifications',
    );
    unmount();

    vi.mocked(useUnreadCount).mockReturnValue({ data: { count: 99 } } as never);
    renderWithProviders(<NotificationBell />);
    expect(screen.getByText('99')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Notifications (99 unread)' })).toBeInTheDocument();
  });

  it('AC-011-US1-02 shows "99+" for counts above 99', () => {
    vi.mocked(useUnreadCount).mockReturnValue({ data: { count: 100 } } as never);
    renderWithProviders(<NotificationBell />);
    expect(screen.getByText('99+')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Notifications (99+ unread)' })).toBeInTheDocument();
  });
});
