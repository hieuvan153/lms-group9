import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, http } from '../shared/api/http';
import type { CurrentUser } from '../shared/api/session';
import { renderWithProviders } from '../test/render';
import type { ClassDetail } from '../features/classes/api';
import { ClassLayout } from '../features/classes/ClassLayout';
import { AppLayout } from './AppLayout';

vi.mock('../shared/api/http', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../shared/api/http')>();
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
  classCode: 'CS101-01',
  status: 'active',
  course: { id: 'course-1', code: 'CS101', title: 'Intro to CS' },
  term: { id: 'term-1', code: '2026.1', name: 'Term 1' },
  myRole: 'responsible',
  readOnly: false,
  canManageRoster: true,
  responsibleLecturer: { id: 'user-l1', fullName: 'Lecturer One' },
  rosterDelegated: false,
};

/** Answers by path; a path that is missing never answers (still loading). */
function answerGet(answers: Record<string, unknown>): void {
  vi.mocked(http.get).mockImplementation((path: string) => {
    if (!(path in answers)) {
      return new Promise(() => undefined);
    }
    return Promise.resolve({ data: answers[path] }) as never;
  });
}

/** Shows the state the page was opened with, as the Change password page would receive it. */
function LocationProbe() {
  const { state } = useLocation();
  return <div data-testid="probe">{JSON.stringify(state)}</div>;
}

function renderAt(route: string): void {
  renderWithProviders(
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/classes" element={<div>Class list</div>} />
        <Route path="/classes/:classId/materials" element={<div>Materials page</div>} />
        <Route path="/classes/:classId/materials/:postId" element={<div>Post page</div>} />
        <Route path="/question-banks/:bankId" element={<div>Bank page</div>} />
        <Route path="/change-password" element={<LocationProbe />} />
        <Route path="/classes/:classId/roster" element={<div>Roster page</div>} />
        <Route path="/classes/:classId/announcements" element={<div>Announcements page</div>} />
        <Route path="/classes/:classId/participation" element={<div>Participation page</div>} />
        <Route path="/assessments/:assessmentId/edit" element={<div>Editor page</div>} />
        <Route path="/my-progress" element={<div>My progress page</div>} />
        <Route path="/my-results" element={<div>My results page</div>} />
        <Route path="/notifications" element={<div>Notifications page</div>} />
        <Route path="/admin/classes" element={<div>Admin class list</div>} />
      </Route>
    </Routes>,
    { route },
  );
}

function breadcrumb(): HTMLElement {
  return screen.getByRole('navigation', { name: 'Header breadcrumb' });
}

describe('AppLayout header breadcrumb', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
  });

  it('AC-2.2/2.3 class page: My classes and the class code are links, Materials is the current page', async () => {
    answerGet({ '/auth/me': user(['LECTURER']), '/classes/c1': classA });
    renderAt('/classes/c1/materials');

    const classLink = await within(breadcrumb()).findByRole('link', { name: 'CS101-01' });
    expect(classLink).toHaveAttribute('href', '/classes/c1');
    expect(within(breadcrumb()).getByRole('link', { name: 'My classes' })).toHaveAttribute(
      'href',
      '/classes',
    );
    const current = within(breadcrumb()).getByText('Materials');
    expect(current).toHaveAttribute('aria-current', 'page');
    expect(within(breadcrumb()).queryByRole('link', { name: 'Materials' })).not.toBeInTheDocument();
  });

  it('AC-2.2 segments are joined by " / "', async () => {
    answerGet({ '/auth/me': user(['LECTURER']), '/classes/c1': classA });
    renderAt('/classes/c1/materials');

    await within(breadcrumb()).findByRole('link', { name: 'CS101-01' });
    expect(breadcrumb()).toHaveTextContent('My classes / CS101-01 / Materials');
  });

  it('AC-2.2 on /classes the segments are plain text (the target equals the current path)', async () => {
    answerGet({ '/auth/me': user(['LECTURER']) });
    renderAt('/classes');

    const current = await within(breadcrumb()).findByText('My classes');
    expect(current).toHaveAttribute('aria-current', 'page');
    expect(within(breadcrumb()).queryByRole('link')).not.toBeInTheDocument();
    expect(breadcrumb()).toHaveTextContent('Home / My classes');
    // R2-3: only the last segment carries aria-current, not "Home" as well
    expect(breadcrumb().querySelectorAll('[aria-current]')).toHaveLength(1);
  });

  it('AC-2.3 while the class is not loaded the label stays "Class" with no link', async () => {
    answerGet({ '/auth/me': user(['LECTURER']) });
    renderAt('/classes/c1/materials');

    await within(breadcrumb()).findByRole('link', { name: 'My classes' });
    expect(within(breadcrumb()).getByText('Class')).toBeInTheDocument();
    expect(within(breadcrumb()).queryByRole('link', { name: 'Class' })).not.toBeInTheDocument();
  });

  it('AC-2.3 a page without the class id in its path shows "Class" and does not fetch a class', async () => {
    answerGet({ '/auth/me': user(['LECTURER']) });
    renderAt('/assessments/a1/edit');

    await within(breadcrumb()).findByRole('link', { name: 'My classes' });
    expect(within(breadcrumb()).getByText('Class')).toBeInTheDocument();
    expect(within(breadcrumb()).queryByRole('link', { name: 'Class' })).not.toBeInTheDocument();
    expect(breadcrumb()).toHaveTextContent('My classes / Class / Assessments');
    const classRequests = vi
      .mocked(http.get)
      .mock.calls.filter(([path]) => String(path).startsWith('/classes/'));
    expect(classRequests).toEqual([]);
  });

  it('AC-2.1/2.2 Admin roster: Classes goes to /admin/classes, the class code to the class', async () => {
    answerGet({ '/auth/me': user(['ADMIN']), '/classes/c1': classA });
    renderAt('/classes/c1/roster');

    const classLink = await within(breadcrumb()).findByRole('link', { name: 'CS101-01' });
    expect(classLink).toHaveAttribute('href', '/classes/c1');
    expect(within(breadcrumb()).getByRole('link', { name: 'Classes' })).toHaveAttribute(
      'href',
      '/admin/classes',
    );
    expect(within(breadcrumb()).getByText('Roster')).toHaveAttribute('aria-current', 'page');
  });

  it('AC-2.2 Admin on /admin/classes: Classes is the current page, Administration has no link', async () => {
    answerGet({ '/auth/me': user(['ADMIN']) });
    renderAt('/admin/classes');

    const current = await within(breadcrumb()).findByText('Classes');
    expect(current).toHaveAttribute('aria-current', 'page');
    expect(within(breadcrumb()).getByText('Administration')).toBeInTheDocument();
    expect(within(breadcrumb()).queryByRole('link')).not.toBeInTheDocument();
  });

  it('AC-002-US4-07 a user with one role sees no "View as" menu', async () => {
    answerGet({ '/auth/me': user(['STUDENT']) });
    renderAt('/classes');

    expect(await screen.findByText('Test User')).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'View as' })).not.toBeInTheDocument();
  });

  it('AC-002-US4-07 "View as" offers only the roles the user holds', async () => {
    answerGet({ '/auth/me': user(['STUDENT', 'LECTURER']) });
    renderAt('/classes');

    await screen.findByText('Test User');
    const menu = screen.getByRole('combobox', { name: 'View as' });
    expect(within(menu).getAllByRole('option').map((option) => option.textContent)).toEqual([
      'View as Lecturer',
      'View as Student',
    ]);
  });

  it('AC-2.4 the other header controls are unchanged', async () => {
    answerGet({ '/auth/me': user(['LECTURER', 'STUDENT']) });
    renderAt('/classes');

    expect(await screen.findByRole('link', { name: 'Change password' })).toHaveAttribute(
      'href',
      '/change-password',
    );
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
    expect(await screen.findByRole('combobox', { name: 'View as' })).toBeInTheDocument();
  });

  it('R2-3 the header landmark is named "Header breadcrumb", so a page breadcrumb can be told apart', async () => {
    answerGet({ '/auth/me': user(['LECTURER']) });
    renderAt('/classes');

    await within(breadcrumb()).findByText('My classes');
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).not.toBeInTheDocument();
  });

  it('R2-3/R2-2 deep class page /classes/c1/materials/p1: code, Materials link, no aria-current', async () => {
    answerGet({ '/auth/me': user(['LECTURER']), '/classes/c1': classA });
    renderAt('/classes/c1/materials/p1');

    await within(breadcrumb()).findByRole('link', { name: 'CS101-01' });
    expect(within(breadcrumb()).getByRole('link', { name: 'Materials' })).toHaveAttribute(
      'href',
      '/classes/c1/materials',
    );
    expect(breadcrumb().querySelectorAll('[aria-current]')).toHaveLength(0);
  });

  it('R2-3 /question-banks/qb1: the last segment is a link, so no segment has aria-current', async () => {
    answerGet({ '/auth/me': user(['LECTURER']) });
    renderAt('/question-banks/qb1');

    const link = await within(breadcrumb()).findByRole('link', { name: 'Question banks' });
    expect(link).toHaveAttribute('href', '/question-banks');
    expect(breadcrumb().querySelectorAll('[aria-current]')).toHaveLength(0);
  });

  it('R2-2 before the class is loaded the Materials tab segment already links to its path from a deeper page', async () => {
    answerGet({ '/auth/me': user(['LECTURER']) });
    renderAt('/classes/c1/materials/p1');

    const link = await within(breadcrumb()).findByRole('link', { name: 'Materials' });
    expect(link).toHaveAttribute('href', '/classes/c1/materials');
    expect(within(breadcrumb()).queryByRole('link', { name: 'Class' })).not.toBeInTheDocument();
  });

  it('R2-5 View as Student on /classes/c1/roster goes to /classes/c1/materials', async () => {
    answerGet({ '/auth/me': user(['ADMIN', 'STUDENT']), '/classes/c1': classA });
    renderAt('/classes/c1/roster');

    expect(await screen.findByText('Roster page')).toBeInTheDocument();
    await screen.findByText('Test User');
    fireEvent.change(screen.getByRole('combobox', { name: 'View as' }), {
      target: { value: 'STUDENT' },
    });

    expect(await screen.findByText('Materials page')).toBeInTheDocument();
  });

  it('R2-5 View as Admin on /classes/c1/materials goes to /classes/c1/roster', async () => {
    window.localStorage.setItem('lms.roleView', 'LECTURER');
    answerGet({ '/auth/me': user(['ADMIN', 'LECTURER']), '/classes/c1': classA });
    renderAt('/classes/c1/materials');

    expect(await screen.findByText('Materials page')).toBeInTheDocument();
    await screen.findByText('Test User');
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'View as' })).toHaveValue('LECTURER'));
    fireEvent.change(screen.getByRole('combobox', { name: 'View as' }), {
      target: { value: 'ADMIN' },
    });

    expect(await screen.findByText('Roster page')).toBeInTheDocument();
  });

  it('R2-4 the header link Change password passes the current page as state.from', async () => {
    answerGet({ '/auth/me': user(['LECTURER']) });
    renderAt('/classes?term=t1');

    fireEvent.click(await screen.findByRole('link', { name: 'Change password' }));

    expect(await screen.findByTestId('probe')).toHaveTextContent('{"from":"/classes?term=t1"}');
  });

  it('R2-5 AppLayout and ClassLayout mounted together fetch the class once and both show its code', async () => {
    answerGet({ '/auth/me': user(['LECTURER']), '/classes/c1': classA });
    renderWithProviders(
      <Routes>
        <Route element={<AppLayout />}>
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
        </Route>
      </Routes>,
      { route: '/classes/c1/roster' },
    );

    await within(breadcrumb()).findByRole('link', { name: 'CS101-01' });
    const classNav = await screen.findByRole('navigation', { name: 'Class breadcrumb' });
    expect(within(classNav).getByText('CS101-01')).toBeInTheDocument();
    const classRequests = vi.mocked(http.get).mock.calls.filter(([path]) => path === '/classes/c1');
    expect(classRequests).toHaveLength(1);
  });

  it('R3-1 after a 403 on the class the header drops the cached code: "Class" without a link', async () => {
    answerGet({ '/auth/me': user(['LECTURER']) });
    vi.mocked(http.get).mockImplementation((path: string) => {
      if (path === '/auth/me') return Promise.resolve({ data: user(['LECTURER']) }) as never;
      if (path === '/classes/c1') return Promise.reject(new ApiError(403, 'forbidden', 'No.')) as never;
      return new Promise(() => undefined);
    });
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    // The class is already in the cache; the refetch on mount then fails with 403.
    client.setQueryData(['class', 'c1'], classA);
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/classes/c1/materials']}>
          <Routes>
            <Route element={<AppLayout />}>
              <Route path="/classes/:classId/materials" element={<div>Materials page</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => expect(client.getQueryState(['class', 'c1'])?.status).toBe('error'));
    await waitFor(() => expect(within(breadcrumb()).getByText('Class')).toBeInTheDocument());
    expect(within(breadcrumb()).queryByText('CS101-01')).not.toBeInTheDocument();
    expect(within(breadcrumb()).queryByRole('link', { name: 'CS101-01' })).not.toBeInTheDocument();
  });

  it('R3-2 the class link goes to the id of the path', async () => {
    answerGet({ '/auth/me': user(['LECTURER']), '/classes/c2': { ...classA, id: 'other' } });
    renderAt('/classes/c2/materials');

    const link = await within(breadcrumb()).findByRole('link', { name: 'CS101-01' });
    expect(link).toHaveAttribute('href', '/classes/c2');
  });

  it('R3-3 Admin on /admin/classes: exactly one aria-current', async () => {
    answerGet({ '/auth/me': user(['ADMIN']) });
    renderAt('/admin/classes');

    await within(breadcrumb()).findByText('Classes');
    expect(breadcrumb().querySelectorAll('[aria-current]')).toHaveLength(1);
  });

  it('R3-3 /classes/c1/materials before the class loads: exactly one aria-current, on "Materials"', async () => {
    answerGet({ '/auth/me': user(['LECTURER']) });
    renderAt('/classes/c1/materials');

    await within(breadcrumb()).findByRole('link', { name: 'My classes' });
    const marked = breadcrumb().querySelectorAll('[aria-current]');
    expect(marked).toHaveLength(1);
    expect(marked[0]).toHaveTextContent('Materials');
  });

  it('R3-3 /classes/c1/materials/p1 before the class loads: no aria-current', async () => {
    answerGet({ '/auth/me': user(['LECTURER']) });
    renderAt('/classes/c1/materials/p1');

    await within(breadcrumb()).findByRole('link', { name: 'Materials' });
    expect(breadcrumb().querySelectorAll('[aria-current]')).toHaveLength(0);
  });

  it('AC-011-US1-02 AC-011-US4-01 shows Notifications in every role view, My progress only in Student view, and leaves /my-progress on role change', async () => {
    window.localStorage.setItem('lms.roleView', 'STUDENT');
    answerGet({
      '/auth/me': user(['ADMIN', 'LECTURER', 'STUDENT']),
      '/notifications/unread-count': { count: 2 },
    });
    renderAt('/my-progress');

    expect(await screen.findByText('My progress page')).toBeInTheDocument();
    const sidebar = screen.getByRole('complementary', { name: 'Sidebar navigation' });
    expect(within(sidebar).getByRole('link', { name: 'My progress' })).toHaveAttribute('href', '/my-progress');
    expect(within(sidebar).getByRole('link', { name: 'Notifications' })).toHaveAttribute('href', '/notifications');
    expect(await screen.findByRole('link', { name: 'Notifications (2 unread)' })).toHaveAttribute(
      'href',
      '/notifications',
    );

    fireEvent.change(screen.getByRole('combobox', { name: 'View as' }), {
      target: { value: 'ADMIN' },
    });

    expect(await screen.findByText('Class list')).toBeInTheDocument();
    expect(within(sidebar).queryByRole('link', { name: 'My progress' })).not.toBeInTheDocument();
    expect(within(sidebar).getByRole('link', { name: 'Notifications' })).toHaveAttribute('href', '/notifications');
  });

  it('AC-011-US5-04 View as Student on /classes/c1/participation goes to /classes/c1/materials', async () => {
    window.localStorage.setItem('lms.roleView', 'LECTURER');
    answerGet({ '/auth/me': user(['ADMIN', 'LECTURER', 'STUDENT']), '/classes/c1': classA });
    renderAt('/classes/c1/participation');

    expect(await screen.findByText('Participation page')).toBeInTheDocument();
    await screen.findByText('Test User');
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'View as' })).toHaveValue('LECTURER'));
    fireEvent.change(screen.getByRole('combobox', { name: 'View as' }), {
      target: { value: 'STUDENT' },
    });
    expect(await screen.findByText('Materials page')).toBeInTheDocument();
  });

  it('AC-011-US3-06 View as Admin on /classes/c1/announcements goes to /classes/c1/roster', async () => {
    window.localStorage.setItem('lms.roleView', 'LECTURER');
    answerGet({ '/auth/me': user(['ADMIN', 'LECTURER']), '/classes/c1': classA });
    renderAt('/classes/c1/announcements');

    expect(await screen.findByText('Announcements page')).toBeInTheDocument();
    await screen.findByText('Test User');
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'View as' })).toHaveValue('LECTURER'));
    fireEvent.change(screen.getByRole('combobox', { name: 'View as' }), {
      target: { value: 'ADMIN' },
    });
    expect(await screen.findByText('Roster page')).toBeInTheDocument();
  });

  it('AC-011-US5-04 View as Admin on /classes/c1/participation goes to /classes/c1/roster', async () => {
    window.localStorage.setItem('lms.roleView', 'LECTURER');
    answerGet({ '/auth/me': user(['ADMIN', 'LECTURER']), '/classes/c1': classA });
    renderAt('/classes/c1/participation');

    expect(await screen.findByText('Participation page')).toBeInTheDocument();
    await screen.findByText('Test User');
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'View as' })).toHaveValue('LECTURER'));
    fireEvent.change(screen.getByRole('combobox', { name: 'View as' }), {
      target: { value: 'ADMIN' },
    });
    expect(await screen.findByText('Roster page')).toBeInTheDocument();
  });

  it('AC-009-US3-01 shows My results only in Student view and leaves /my-results on role change', async () => {
    window.localStorage.setItem('lms.roleView', 'STUDENT');
    answerGet({
      '/auth/me': user(['ADMIN', 'LECTURER', 'STUDENT']),
      '/notifications/unread-count': { count: 0 },
    });
    renderAt('/my-results');

    expect(await screen.findByText('My results page')).toBeInTheDocument();
    const sidebar = screen.getByRole('complementary', { name: 'Sidebar navigation' });
    expect(within(sidebar).getByRole('link', { name: 'My results' })).toHaveAttribute(
      'href',
      '/my-results',
    );

    fireEvent.change(await screen.findByRole('combobox', { name: 'View as' }), {
      target: { value: 'LECTURER' },
    });

    expect(await screen.findByText('Class list')).toBeInTheDocument();
    expect(within(sidebar).queryByRole('link', { name: 'My results' })).not.toBeInTheDocument();
  });
});
