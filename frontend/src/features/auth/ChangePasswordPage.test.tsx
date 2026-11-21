import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, http } from '../../shared/api/http';
import type { CurrentUser } from '../../shared/api/session';
import { renderWithProviders } from '../../test/render';
import { ChangePasswordPage } from './ChangePasswordPage';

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

const admin: CurrentUser = {
  id: 'user-a1',
  email: 'admin@lms.test',
  fullName: 'Admin One',
  roles: ['ADMIN'],
  mustChangePassword: true,
  hasLocalPassword: true,
  csrfToken: 'token',
};

function fill(current: string, next: string, confirm: string): void {
  fireEvent.change(screen.getByLabelText('Current password'), { target: { value: current } });
  fireEvent.change(screen.getByLabelText('New password'), { target: { value: next } });
  fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: confirm } });
}

function submit(): void {
  fireEvent.submit(screen.getByLabelText('Current password').closest('form')!);
}

describe('ChangePasswordPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(http.get).mockResolvedValue({ data: admin } as never);
    renderWithProviders(<ChangePasswordPage />, { route: '/change-password' });
  });

  it('requires the three fields and limits the new password to 10 to 128 characters', () => {
    expect(screen.getByLabelText('Current password')).toBeRequired();
    for (const label of ['New password', 'Confirm new password']) {
      const input = screen.getByLabelText(label);
      expect(input).toBeRequired();
      expect(input).toHaveAttribute('minLength', '10');
      expect(input).toHaveAttribute('maxLength', '128');
    }
  });

  it('refuses an empty current password without calling the server', async () => {
    fill('', 'new-password-1', 'new-password-1');
    submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('Current password is required.');
    expect(http.post).not.toHaveBeenCalled();
  });

  it('refuses a new password shorter than 10 characters', async () => {
    fill('temporary-1', 'short-pw1', 'short-pw1');
    expect(screen.getByText('New password must be at least 10 characters.')).toBeInTheDocument();
    submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('at least 10 characters');
    expect(http.post).not.toHaveBeenCalled();
  });

  it('refuses a new password longer than 128 characters', async () => {
    const long = 'x'.repeat(129);
    fill('temporary-1', long, long);
    submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('at most 128 characters');
    expect(http.post).not.toHaveBeenCalled();
  });

  it('refuses two new passwords that do not match', async () => {
    fill('temporary-1', 'new-password-1', 'new-password-2');
    expect(screen.getByText('The two passwords do not match.')).toBeInTheDocument();
    submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('The two passwords do not match.');
    expect(http.post).not.toHaveBeenCalled();
  });

  it('refuses a new password equal to the current one', async () => {
    fill('same-password-1', 'same-password-1', 'same-password-1');
    submit();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'different from the temporary password',
    );
    expect(http.post).not.toHaveBeenCalled();
  });

  it('sends the current and the new password, and shows the server message when refused', async () => {
    vi.mocked(http.post).mockRejectedValue(
      new ApiError(400, 'current_password_incorrect', 'The current password is not correct.'),
    );
    fill('temporary-1', 'new-password-1', 'new-password-1');
    submit();
    await waitFor(() =>
      expect(http.post).toHaveBeenCalledWith('/auth/change-password', {
        currentPassword: 'temporary-1',
        newPassword: 'new-password-1',
      }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The current password is not correct.',
    );
  });
});
