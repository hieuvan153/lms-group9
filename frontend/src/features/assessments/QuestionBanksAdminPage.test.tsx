import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { http } from '../../shared/api/http';
import type { CurrentUser } from '../../shared/api/session';
import { renderWithProviders } from '../../test/render';
import type { CourseOption, QuestionBank } from './api';
import { QuestionBanksAdminPage } from './QuestionBanksAdminPage';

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
  mustChangePassword: false,
  hasLocalPassword: true,
  csrfToken: 'token',
};

const se101: CourseOption = {
  id: 'course-1',
  code: 'SE101',
  title: 'Software Engineering',
  archivedAt: null,
};
const old101: CourseOption = {
  id: 'course-9',
  code: 'OLD101',
  title: 'Old course',
  archivedAt: '2026-01-01T00:00:00.000Z',
};

function bank(id: string, name: string): QuestionBank {
  return {
    id,
    name,
    description: null,
    course: { id: se101.id, code: se101.code, title: se101.title },
    createdAt: '2026-11-20T03:00:00.000Z',
    myPermission: null,
  };
}

function answerGet(): void {
  vi.mocked(http.get).mockImplementation((path: string) => {
    if (path === '/auth/me') {
      return Promise.resolve({ data: admin }) as never;
    }
    if (path.startsWith('/question-banks?')) {
      return Promise.resolve(
        path.includes('page=2')
          ? { data: [bank('b101', 'Bank 101')], meta: { total: 101, page: 2, limit: 100 } }
          : { data: [bank('b1', 'Bank 1')], meta: { total: 101, page: 1, limit: 100 } },
      ) as never;
    }
    if (path.startsWith('/courses?')) {
      return Promise.resolve({ data: [se101, old101] }) as never;
    }
    return new Promise(() => undefined) as never;
  });
}

describe('QuestionBanksAdminPage', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
    answerGet();
  });

  it('AC-005-US1-01 pages through the banks with "Next" and "Previous"', async () => {
    renderWithProviders(<QuestionBanksAdminPage />);

    await screen.findByText('Bank 1');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    expect(await screen.findByText('Bank 101')).toBeInTheDocument();
    expect(screen.getByText('Showing 101–101 of 101 banks')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(await screen.findByText('Bank 1')).toBeInTheDocument();
  });

  it('AC-005-US1-01 offers only courses that are not archived in "New bank"', async () => {
    renderWithProviders(<QuestionBanksAdminPage />);

    fireEvent.click(await screen.findByRole('button', { name: 'New bank' }));
    const dialog = screen.getByRole('dialog', { name: 'New bank' });

    await waitFor(() =>
      expect(http.get).toHaveBeenCalledWith(expect.stringMatching(/^\/courses\?archived=false/)),
    );
    expect(
      await within(dialog).findByRole('option', { name: 'SE101 — Software Engineering' }),
    ).toBeInTheDocument();
    expect(within(dialog).queryByRole('option', { name: /OLD101/ })).not.toBeInTheDocument();
  });
});
