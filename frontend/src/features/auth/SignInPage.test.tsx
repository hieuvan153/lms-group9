import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ApiError, http } from '../../shared/api/http';
import type { CurrentUser } from '../../shared/api/session';
import { renderWithProviders } from '../../test/render';
import { NEUTRAL_SIGNIN_MESSAGE, SignInPage } from './SignInPage';

vi.mock('../../shared/api/http', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../shared/api/http')>();
  return {
    ...actual,
    http: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn(), upload: vi.fn() },
  };
});

const signedIn: CurrentUser = {
  id: 'user-a1',
  email: 'admin@lms.test',
  fullName: 'Admin One',
  roles: ['ADMIN'],
  mustChangePassword: false,
  hasLocalPassword: true,
  csrfToken: 'token',
};

describe('SignInPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders the Microsoft sign-in button', () => {
    render(
      <MemoryRouter>
        <SignInPage />
      </MemoryRouter>,
    );
    expect(
      screen.getByRole('button', { name: /sign in with microsoft/i }),
    ).toBeInTheDocument();
  });

  it('redirects to the backend Microsoft endpoint when clicking the Microsoft button', () => {
    const assignSpy = vi.fn();
    Object.defineProperty(window, 'location', {
      value: { ...window.location, assign: assignSpy },
      writable: true,
    });

    render(
      <MemoryRouter>
        <SignInPage />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getAllByText(/sign in with microsoft/i)[0].closest('button')!);

    expect(assignSpy).toHaveBeenCalledWith('/api/auth/microsoft');
  });
});

describe('SignInPage local sign-in form', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  function renderAt(state?: unknown): void {
    renderWithProviders(
      <Routes>
        <Route path="/sign-in" element={<SignInPage />} />
        <Route path="/accounts" element={<div>Accounts screen</div>} />
        <Route path="/classes/c1/materials" element={<div>Materials screen</div>} />
      </Routes>,
      { route: '/sign-in', state },
    );
  }

  function signIn(email: string, password: string): void {
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: email } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: password } });
    fireEvent.submit(screen.getByLabelText('E-mail').closest('form')!);
  }

  it('starts empty and requires the e-mail and a password of at most 128 characters', () => {
    renderAt();
    const email = screen.getByLabelText('E-mail');
    const password = screen.getByLabelText('Password');
    expect(email).toHaveValue('');
    expect(email).toBeRequired();
    expect(password).toBeRequired();
    expect(password).toHaveAttribute('maxLength', '128');
  });

  it('sends the trimmed, lower-cased e-mail and shows the neutral message when refused', async () => {
    vi.mocked(http.post).mockRejectedValue(
      new ApiError(401, 'invalid_credentials', NEUTRAL_SIGNIN_MESSAGE),
    );
    renderAt();
    signIn('  Admin@LMS.Test ', 'wrong-password');
    await waitFor(() =>
      expect(http.post).toHaveBeenCalledWith('/auth/login', {
        email: 'admin@lms.test',
        password: 'wrong-password',
      }),
    );
    expect(await screen.findByText(NEUTRAL_SIGNIN_MESSAGE)).toBeInTheDocument();
  });

  it('returns to the page the user asked for after signing in', async () => {
    vi.mocked(http.post).mockResolvedValue({ data: signedIn } as never);
    renderAt({ from: { pathname: '/classes/c1/materials' } });
    signIn('admin@lms.test', 'local-password-1');
    expect(await screen.findByText('Materials screen')).toBeInTheDocument();
  });

  it('opens the accounts page for an Admin who asked for no page', async () => {
    vi.mocked(http.post).mockResolvedValue({ data: signedIn } as never);
    renderAt();
    signIn('admin@lms.test', 'local-password-1');
    expect(await screen.findByText('Accounts screen')).toBeInTheDocument();
  });

  it('AC-002-US1-01 opens the accounts page for an Admin who was sent to sign-in from the start page', async () => {
    vi.mocked(http.post).mockResolvedValue({ data: signedIn } as never);
    renderAt({ from: { pathname: '/' } });
    signIn('admin@lms.test', 'local-password-1');
    expect(await screen.findByText('Accounts screen')).toBeInTheDocument();
  });
});
