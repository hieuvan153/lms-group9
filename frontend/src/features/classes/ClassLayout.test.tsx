import { screen, within } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, http } from '../../shared/api/http';
import type { CurrentUser } from '../../shared/api/session';
import { renderWithProviders } from '../../test/render';
import type { ClassDetail } from './api';
import { ClassLayout } from './ClassLayout';

vi.mock('../../shared/api/http', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../shared/api/http')>();
  return {
    ...actual,
    http: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn(), upload: vi.fn() },
  };
});

function user(roles: CurrentUser['roles']): CurrentUser {
  return {
    id: 'user-1',
    email: 'user@lms.test',
    fullName: 'Test User',
    roles,
    mustChangePassword: false,
    hasLocalPassword: true,
    csrfToken: 'token',
  };
}

const classA: ClassDetail = {
  id: 'c1',
  classCode: 'SE101-A',
  status: 'active',
  course: { id: 'course-1', code: 'SE101', title: 'Software Engineering' },
  term: { id: 'term-1', code: '2026.1', name: 'Term 1' },
  myRole: 'responsible',
  readOnly: false,
  canManageRoster: true,
  responsibleLecturer: { id: 'user-l1', fullName: 'Lecturer One' },
  rosterDelegated: false,
};

type Answer = { resolve: unknown } | { reject: Error } | 'pending';

/** Answers by path; a path that is missing never answers (still loading). */
function answerGet(answers: Record<string, Answer>): void {
  vi.mocked(http.get).mockImplementation((path: string) => {
    const answer = answers[path];
    if (answer === undefined || answer === 'pending') {
      return new Promise(() => undefined);
    }
    if ('reject' in answer) {
      return Promise.reject(answer.reject) as never;
    }
    return Promise.resolve({ data: answer.resolve }) as never;
  });
}

function renderClass(): void {
  renderWithProviders(
    <Routes>
      <Route
        path="/classes/:classId"
        element={
          <ClassLayout
            tabs={[{ path: 'roster', label: 'Roster', element: null, visible: () => true }]}
          />
        }
      >
        <Route path="roster" element={<div>Roster tab</div>} />
      </Route>
    </Routes>,
    { route: '/classes/c1/roster' },
  );
}

describe('ClassLayout breadcrumb', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
  });

  it('AC-1.1 Lecturer: My classes links to /classes, then the class code as the current page', async () => {
    answerGet({ '/auth/me': { resolve: user(['LECTURER']) }, '/classes/c1': { resolve: classA } });
    renderClass();

    const nav = await screen.findByRole('navigation', { name: 'Class breadcrumb' });
    const link = await within(nav).findByRole('link', { name: 'My classes' });
    expect(link).toHaveAttribute('href', '/classes');
    const code = within(nav).getByText('SE101-A');
    expect(code).toHaveAttribute('aria-current', 'page');
    expect(within(nav).queryByRole('link', { name: 'SE101-A' })).not.toBeInTheDocument();
    expect(nav).toHaveTextContent('My classes / SE101-A');
  });

  it('AC-1.1 Student: My classes links to /classes', async () => {
    answerGet({ '/auth/me': { resolve: user(['STUDENT']) }, '/classes/c1': { resolve: classA } });
    renderClass();

    const nav = await screen.findByRole('navigation', { name: 'Class breadcrumb' });
    const link = await within(nav).findByRole('link', { name: 'My classes' });
    expect(link).toHaveAttribute('href', '/classes');
    expect(within(nav).getByText('SE101-A')).toHaveAttribute('aria-current', 'page');
  });

  it('AC-1.1 the breadcrumb sits in the hero card above the h1', async () => {
    answerGet({ '/auth/me': { resolve: user(['LECTURER']) }, '/classes/c1': { resolve: classA } });
    renderClass();

    const nav = await screen.findByRole('navigation', { name: 'Class breadcrumb' });
    const heading = screen.getByRole('heading', { level: 1 });
    expect(nav.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('AC-1.2 Admin: the link is Classes to /admin/classes, then the class code', async () => {
    answerGet({ '/auth/me': { resolve: user(['ADMIN']) }, '/classes/c1': { resolve: classA } });
    renderClass();

    const nav = await screen.findByRole('navigation', { name: 'Class breadcrumb' });
    const link = await within(nav).findByRole('link', { name: 'Classes' });
    expect(link).toHaveAttribute('href', '/admin/classes');
    expect(within(nav).queryByRole('link', { name: 'My classes' })).not.toBeInTheDocument();
    expect(within(nav).getByText('SE101-A')).toHaveAttribute('aria-current', 'page');
    expect(nav).toHaveTextContent('Classes / SE101-A');
  });

  it('AC-1.3 role view not resolved (session still loading): link is My classes to /classes', async () => {
    answerGet({ '/auth/me': 'pending', '/classes/c1': { resolve: classA } });
    renderClass();

    const nav = await screen.findByRole('navigation', { name: 'Class breadcrumb' });
    const link = within(nav).getByRole('link', { name: 'My classes' });
    expect(link).toHaveAttribute('href', '/classes');
    expect(within(nav).getByText('SE101-A')).toHaveAttribute('aria-current', 'page');
  });

  it('AC-1.4 loading state has no breadcrumb', () => {
    answerGet({ '/auth/me': { resolve: user(['LECTURER']) }, '/classes/c1': 'pending' });
    renderClass();

    expect(screen.getByText('Loading class...')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Class breadcrumb' })).not.toBeInTheDocument();
  });

  it('AC-1.4 not allowed state has no breadcrumb', async () => {
    answerGet({
      '/auth/me': { resolve: user(['STUDENT']) },
      '/classes/c1': { reject: new ApiError(403, 'forbidden', 'Not allowed.') },
    });
    renderClass();

    expect(await screen.findByText('Access Denied (403)')).toBeInTheDocument();
    expect(screen.getByText(/^You do not have permission to open this page\./)).toBeInTheDocument();
    expect(screen.queryByText(/roster/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Class breadcrumb' })).not.toBeInTheDocument();
  });

  it('AC-1.4 not found state (Admin) has no breadcrumb', async () => {
    answerGet({
      '/auth/me': { resolve: user(['ADMIN']) },
      '/classes/c1': { reject: new ApiError(404, 'not_found', 'Not found.') },
    });
    renderClass();

    expect(await screen.findByText('Class Not Found')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Class breadcrumb' })).not.toBeInTheDocument();
  });
});
