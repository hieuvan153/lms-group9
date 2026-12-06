import { fireEvent, screen, waitFor } from '@testing-library/react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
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

function visitor(
  email: string,
  roles: CurrentUser['roles'],
  mustChangePassword: boolean,
): CurrentUser {
  return {
    id: 'user-v1',
    email,
    fullName: 'Visitor',
    roles,
    mustChangePassword,
    hasLocalPassword: true,
    csrfToken: 'token',
  };
}

function ClassesHome() {
  const { pathname, search } = useLocation();
  return (
    <div>
      <div>Classes home</div>
      <span data-testid="where">{`${pathname}|${search}`}</span>
    </div>
  );
}

/** The page inside a small app: a start page that links to it, and the home pages. */
function renderInApp(route: string, state?: unknown): void {
  renderWithProviders(
    <Routes>
      <Route path="/start" element={<Link to="/change-password">Open change password</Link>} />
      <Route path="/change-password" element={<ChangePasswordPage />} />
      <Route path="/classes" element={<ClassesHome />} />
      <Route path="/accounts" element={<div>Accounts home</div>} />
      <Route path="/question-banks" element={<div>Question banks page</div>} />
    </Routes>,
    { route, state },
  );
}

function asUser(current: CurrentUser): void {
  vi.mocked(http.get).mockResolvedValue({ data: current } as never);
}

const lecturer = visitor('lecturer@lms.test', ['LECTURER'], false);
const voluntaryAdmin = visitor('admin@lms.test', ['ADMIN'], false);

describe('ChangePasswordPage Cancel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('R2-4 voluntary visit with state.from: Cancel goes to that page and posts nothing', async () => {
    asUser(lecturer);
    renderInApp('/change-password', { from: '/question-banks' });

    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));

    expect(await screen.findByText('Question banks page')).toBeInTheDocument();
    expect(http.post).not.toHaveBeenCalled();
  });

  it('R2-4 history is not used: arriving from another page without state.from goes to the home of the role', async () => {
    asUser(lecturer);
    renderInApp('/start');
    fireEvent.click(screen.getByRole('link', { name: 'Open change password' }));

    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));

    expect(await screen.findByText('Classes home')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Open change password' })).not.toBeInTheDocument();
    expect(http.post).not.toHaveBeenCalled();
  });

  it('AC-3.1 without state.from a lecturer goes to /classes and nothing is posted', async () => {
    asUser(lecturer);
    renderInApp('/change-password');

    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));

    expect(await screen.findByText('Classes home')).toBeInTheDocument();
    expect(http.post).not.toHaveBeenCalled();
  });

  it('AC-3.1 without state.from an Admin goes to /accounts and nothing is posted', async () => {
    asUser(voluntaryAdmin);
    renderInApp('/change-password');

    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));

    expect(await screen.findByText('Accounts home')).toBeInTheDocument();
    expect(http.post).not.toHaveBeenCalled();
  });

  it('R2-4 state.from = /change-password is refused: an Admin goes to /accounts', async () => {
    asUser(voluntaryAdmin);
    renderInApp('/change-password', { from: '/change-password' });

    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));

    expect(await screen.findByText('Accounts home')).toBeInTheDocument();
  });

  it('R2-4 an external state.from is refused: a lecturer goes to /classes', async () => {
    asUser(lecturer);
    renderInApp('/change-password', { from: 'https://evil.example/phish' });

    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));

    expect(await screen.findByText('Classes home')).toBeInTheDocument();
  });

  it('R2-4 a protocol-relative state.from (//host) is refused: a lecturer goes to /classes, nothing posted', async () => {
    asUser(lecturer);
    renderInApp('/change-password', { from: '//evil.example/phish' });

    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));

    expect(await screen.findByText('Classes home')).toBeInTheDocument();
    expect(http.post).not.toHaveBeenCalled();
  });

  it.each(['/change-password/', '/CHANGE-PASSWORD', '/classes/../change-password'])(
    'R3-3 state.from = %s reopens this form, so it is refused: a lecturer goes to /classes',
    async (from) => {
      asUser(lecturer);
      renderInApp('/change-password', { from });

      fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));

      expect(await screen.findByText('Classes home')).toBeInTheDocument();
    },
  );

  it('R3-3 state.from = /classes?term=t1 keeps the path and the query string', async () => {
    asUser(lecturer);
    renderInApp('/change-password', { from: '/classes?term=t1' });

    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));

    expect(await screen.findByTestId('where')).toHaveTextContent('/classes|?term=t1');
  });

  it('R2-4 a state.from that is not a string is refused: a lecturer goes to /classes', async () => {
    asUser(lecturer);
    renderInApp('/change-password', { from: { path: '/question-banks' } });

    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));

    expect(await screen.findByText('Classes home')).toBeInTheDocument();
  });

  it('AC-3.1 Cancel is a plain button next to Save, a different control from Sign out', async () => {
    asUser(lecturer);
    renderInApp('/change-password');

    const cancel = await screen.findByRole('button', { name: 'Cancel' });
    expect(cancel).toHaveAttribute('type', 'button');
    expect(screen.getByRole('button', { name: 'Save and continue' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Sign out' })).not.toContain(cancel);
  });

  it('R2-4 Cancel is disabled while the change is being saved', async () => {
    asUser(lecturer);
    vi.mocked(http.post).mockReturnValue(new Promise(() => undefined) as never);
    renderInApp('/change-password', { from: '/question-banks' });
    const cancel = await screen.findByRole('button', { name: 'Cancel' });
    expect(cancel).toBeEnabled();

    fill('temporary-1', 'new-password-1', 'new-password-1');
    submit();

    expect(await screen.findByRole('button', { name: 'Saving...' })).toBeDisabled();
    expect(cancel).toBeDisabled();
  });

  it('AC-3.2 forced change (temporary password): there is no Cancel', async () => {
    asUser(visitor('forced@lms.test', ['LECTURER'], true));
    renderInApp('/change-password');

    await screen.findByText('forced@lms.test');
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save and continue' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Sign out' }).length).toBeGreaterThan(0);
  });
});

describe('ChangePasswordPage texts by mode', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('R3-4 voluntary change: texts speak of the current password and there is no gate box', async () => {
    asUser(lecturer);
    renderInApp('/change-password');
    await screen.findByRole('button', { name: 'Cancel' });

    expect(screen.getByText('Choose a new password for your account.')).toBeInTheDocument();
    expect(screen.queryByText(/Your password is temporary/)).not.toBeInTheDocument();
    expect(
      screen.queryByText('No menu and no other page opens until the new password is saved.'),
    ).not.toBeInTheDocument();
    expect(screen.getByText('Current password')).toBeInTheDocument();
    expect(screen.queryByText('Current (temporary) password')).not.toBeInTheDocument();
    expect(screen.getByPlaceholderText('Enter your current password')).toBeInTheDocument();
    expect(
      screen.getByText('At least 10 characters, different from the current one'),
    ).toBeInTheDocument();
    expect(screen.getByText('Different from the current password')).toBeInTheDocument();
    expect(screen.queryByText('Different from the temporary password')).not.toBeInTheDocument();
  });

  it('R3-4 voluntary change: the same new and current password gives the "current password" error', async () => {
    asUser(lecturer);
    renderInApp('/change-password');
    await screen.findByRole('button', { name: 'Cancel' });

    fill('same-password-1', 'same-password-1', 'same-password-1');
    submit();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'New password must be different from the current password.',
    );
    expect(http.post).not.toHaveBeenCalled();
  });

  it('R3-4 forced change keeps every old text and the gate box', async () => {
    asUser(visitor('forced@lms.test', ['LECTURER'], true));
    renderInApp('/change-password');
    await screen.findByText('forced@lms.test');

    expect(
      screen.getByText('Your password is temporary. Set a new one before you continue.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('No menu and no other page opens until the new password is saved.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Current (temporary) password')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Enter your temporary password')).toBeInTheDocument();
    expect(
      screen.getByText('At least 10 characters, different from the temporary one'),
    ).toBeInTheDocument();
    expect(screen.getByText('Different from the temporary password')).toBeInTheDocument();
  });

  it('R3-4 forced change: the same new and current password gives the "temporary password" error', async () => {
    asUser(visitor('forced@lms.test', ['LECTURER'], true));
    renderInApp('/change-password');
    await screen.findByText('forced@lms.test');

    fill('same-password-1', 'same-password-1', 'same-password-1');
    submit();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'New password must be different from the temporary password.',
    );
  });
});
