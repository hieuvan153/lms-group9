import { fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, http } from '../../shared/api/http';
import type { CurrentUser } from '../../shared/api/session';
import { renderWithProviders } from '../../test/render';
import { AccountsPage } from './AccountsPage';
import type { Account } from './api';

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

const me: CurrentUser = {
  id: 'user-a1',
  email: 'admin@lms.test',
  fullName: 'Admin One',
  roles: ['ADMIN'],
  mustChangePassword: false,
  hasLocalPassword: true,
  csrfToken: 'token',
};

function account(change: Partial<Account>): Account {
  return {
    id: 'user-x',
    email: 'x@lms.test',
    fullName: 'Someone',
    status: 'active',
    roles: ['ADMIN'],
    studentCode: null,
    staffCode: null,
    department: null,
    signInMethod: 'local',
    mustChangePassword: false,
    createdAt: '2026-11-01T00:00:00.000Z',
    ...change,
  };
}

const own = account({ id: me.id, email: me.email, fullName: me.fullName });
const other = account({ id: 'user-a2', email: 'admin2@lms.test', fullName: 'Admin Two' });

function answer(list: () => Promise<unknown>, user: CurrentUser = me): void {
  vi.mocked(http.get).mockImplementation((path: string) => {
    if (path === '/auth/me') return Promise.resolve({ data: user }) as never;
    if (path.startsWith('/users')) return list() as never;
    return Promise.resolve({ data: [] }) as never;
  });
}

async function rowOf(name: string): Promise<HTMLElement> {
  return (await screen.findByText(name)).closest('tr')!;
}

describe('AccountsPage', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
  });

  it('does not let an Admin suspend the own account, but another one', async () => {
    answer(() => Promise.resolve({ data: [own, other] }));
    renderWithProviders(<AccountsPage />, { route: '/accounts' });

    const ownSuspend = within(await rowOf('Admin One')).getByRole('button', { name: 'Suspend' });
    expect(ownSuspend).toBeDisabled();
    expect(ownSuspend).toHaveAttribute('title', 'You cannot suspend your own account.');
    expect(within(await rowOf('Admin Two')).getByRole('button', { name: 'Suspend' })).toBeEnabled();
  });

  it('does not let an Admin remove the own Admin role', async () => {
    answer(() => Promise.resolve({ data: [own, other] }));
    renderWithProviders(<AccountsPage />, { route: '/accounts' });

    fireEvent.click(within(await rowOf('Admin One')).getByRole('button', { name: 'Roles' }));
    const adminRow = screen.getByText('own Admin role (cannot revoke)').closest('label')!;
    const ownAdmin = within(adminRow).getByRole('checkbox');
    expect(ownAdmin).toBeChecked();
    expect(ownAdmin).toBeDisabled();
  });

  it('lets an Admin remove the Admin role of another Admin', async () => {
    answer(() => Promise.resolve({ data: [own, other] }));
    renderWithProviders(<AccountsPage />, { route: '/accounts' });

    fireEvent.click(within(await rowOf('Admin Two')).getByRole('button', { name: 'Roles' }));
    expect(screen.queryByText('own Admin role (cannot revoke)')).not.toBeInTheDocument();
    const adminRow = screen.getByText('granted').closest('label')!;
    expect(within(adminRow).getByRole('checkbox')).toBeEnabled();
  });

  it('shows not allowed when the server answers 403', async () => {
    answer(() =>
      Promise.reject(new ApiError(403, 'not_allowed', 'You are not allowed to do this.')),
    );
    renderWithProviders(<AccountsPage />, { route: '/accounts' });

    expect(await screen.findByText('Access Denied (403)')).toBeInTheDocument();
    expect(screen.queryByText('Admin One')).not.toBeInTheDocument();
  });

  it('shows not allowed to a user who views the site as a lecturer', async () => {
    answer(() => Promise.resolve({ data: [own] }), { ...me, roles: ['LECTURER'] });
    renderWithProviders(<AccountsPage />, { route: '/accounts' });

    expect(await screen.findByText('Access Denied (403)')).toBeInTheDocument();
  });
});
