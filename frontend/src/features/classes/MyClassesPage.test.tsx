import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { http } from '../../shared/api/http';
import type { CurrentUser } from '../../shared/api/session';
import { renderWithProviders } from '../../test/render';
import type { AdminClassSummary, ClassSummary } from './api';
import { MyClassesPage } from './MyClassesPage';

vi.mock('../../shared/api/http', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../shared/api/http')>();
  return {
    ...actual,
    http: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn(), upload: vi.fn() },
  };
});

const course = { id: 'course-1', code: 'SE101', title: 'Software Engineering' };
const term = { id: 'term-1', code: '2026.1', name: 'Term 1' };

const draftClass: AdminClassSummary = {
  id: 'c-draft',
  classCode: 'SE101-D',
  status: 'draft',
  course,
  term,
  myRole: null,
  readOnly: false,
  responsibleLecturer: null,
};

const taughtClass: ClassSummary = {
  id: 'c-a',
  classCode: 'SE101-A',
  status: 'active',
  course,
  term,
  myRole: 'responsible',
  readOnly: false,
};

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

function answerGet(currentUser: CurrentUser): void {
  vi.mocked(http.get).mockImplementation((path: string) => {
    if (path === '/auth/me') {
      return Promise.resolve({ data: currentUser }) as never;
    }
    if (path === '/me/classes') {
      return Promise.resolve({ data: [taughtClass] }) as never;
    }
    if (path === '/classes' || path.startsWith('/classes?')) {
      return Promise.resolve({ data: [draftClass], meta: { total: 1, page: 1, limit: 100 } }) as never;
    }
    return new Promise(() => undefined);
  });
}

describe('MyClassesPage', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('lists every class of the university, drafts included, for an Admin', async () => {
    answerGet(user(['ADMIN']));
    renderWithProviders(<MyClassesPage />);

    expect(await screen.findByText('SE101-D')).toBeInTheDocument();
    expect(screen.queryByText('SE101-A')).not.toBeInTheDocument();
  });

  it('lists only the own classes for a lecturer', async () => {
    answerGet(user(['LECTURER']));
    renderWithProviders(<MyClassesPage />);

    expect(await screen.findByText('SE101-A')).toBeInTheDocument();
    expect(screen.queryByText('SE101-D')).not.toBeInTheDocument();
    expect(vi.mocked(http.get).mock.calls.some(([path]) => path.startsWith('/classes'))).toBe(false);
  });

  it('B2 tells a lecturer about teaching and a student about enrollment', async () => {
    answerGet(user(['LECTURER']));
    const lecturerPage = renderWithProviders(<MyClassesPage />);
    expect(await screen.findByText(/^Classes you teach or support\./)).toBeInTheDocument();
    lecturerPage.unmount();

    answerGet(user(['STUDENT']));
    renderWithProviders(<MyClassesPage />);
    expect(await screen.findByText(/^Classes you are enrolled in\./)).toBeInTheDocument();
    expect(screen.queryByText(/teach or support/)).not.toBeInTheDocument();
  });

  it('shows "loading", not "no classes", while the session is still unknown', () => {
    vi.mocked(http.get).mockImplementation(() => new Promise(() => undefined));
    renderWithProviders(<MyClassesPage />);

    expect(screen.getByText('Loading classes...')).toBeInTheDocument();
    expect(screen.queryByText('You have no classes yet.')).not.toBeInTheDocument();
  });

  it('shows no invented lecturer name for a class without a responsible lecturer', async () => {
    answerGet(user(['ADMIN']));
    renderWithProviders(<MyClassesPage />);

    await screen.findByText('SE101-D');
    expect(screen.queryByText('Lecturer One')).not.toBeInTheDocument();
  });

  it('shows the student role for a student when /me/classes has no responsibleLecturer field', async () => {
    const enrolledClass: ClassSummary = {
      id: 'c-s',
      classCode: 'SE101-S',
      status: 'active',
      course,
      term,
      myRole: 'student',
      readOnly: false,
    };
    vi.mocked(http.get).mockImplementation((path: string) => {
      if (path === '/auth/me') {
        return Promise.resolve({ data: user(['STUDENT']) }) as never;
      }
      if (path === '/me/classes') {
        return Promise.resolve({ data: [enrolledClass] }) as never;
      }
      return new Promise(() => undefined);
    });

    renderWithProviders(<MyClassesPage />);

    expect(await screen.findByText('SE101-S')).toBeInTheDocument();
    expect(screen.getByText('My role')).toBeInTheDocument();
    expect(screen.getByText('Student')).toBeInTheDocument();
  });

  it('shows the error message instead of "You have no classes yet." when loading fails', async () => {
    vi.mocked(http.get).mockImplementation((path: string) => {
      if (path === '/auth/me') {
        return Promise.resolve({ data: user(['LECTURER']) }) as never;
      }
      if (path === '/me/classes') {
        return Promise.reject(new Error('Database unavailable')) as never;
      }
      return new Promise(() => undefined);
    });

    renderWithProviders(<MyClassesPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Database unavailable');
    expect(screen.queryByText('You have no classes yet.')).not.toBeInTheDocument();
  });
});
