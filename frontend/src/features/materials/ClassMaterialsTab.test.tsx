import { screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, http } from '../../shared/api/http';
import type { CurrentUser } from '../../shared/api/session';
import { renderWithProviders } from '../../test/render';
import type { ClassDetail } from '../classes/api';
import { ClassMaterialsTab } from './ClassMaterialsTab';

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

const lecturer: CurrentUser = {
  id: 'user-l1',
  email: 'lecturer1@lms.test',
  fullName: 'Lecturer One',
  roles: ['LECTURER'],
  mustChangePassword: false,
  hasLocalPassword: false,
  csrfToken: 'token',
};

function renderWhenClassFails(error: ApiError): void {
  vi.mocked(http.get).mockImplementation((path: string) => {
    if (path === '/auth/me') return Promise.resolve({ data: lecturer }) as never;
    return Promise.reject(error);
  });
  renderWithProviders(
    <Routes>
      <Route path="/classes/:classId/materials" element={<ClassMaterialsTab />} />
    </Routes>,
    { route: '/classes/c1/materials' },
  );
}

describe('ClassMaterialsTab', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
  });

  it('shows the error instead of loading forever when the class cannot be loaded', async () => {
    renderWhenClassFails(new ApiError(500, 'internal_error', 'Server error'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Server error');
    expect(screen.queryByText('Loading class...')).not.toBeInTheDocument();
  });

  it('shows not allowed when the server refuses the class', async () => {
    renderWhenClassFails(new ApiError(403, 'not_allowed', 'You are not allowed to do this.'));
    expect(await screen.findByText('Access Denied (403)')).toBeInTheDocument();
  });

  it('chooses the page by the role in the class, which decides what the server answers', async () => {
    // A user who holds both roles and views the site as a student, in a class they teach:
    // the server answers the lecturer list, so the lecturer page must show it.
    window.localStorage.setItem('lms.roleView', 'STUDENT');
    const both: CurrentUser = { ...lecturer, roles: ['LECTURER', 'STUDENT'] };
    vi.mocked(http.get).mockImplementation((path: string) => {
      if (path === '/auth/me') return Promise.resolve({ data: both }) as never;
      if (path === '/classes/c1') return Promise.resolve({ data: supportingClass }) as never;
      return Promise.resolve({ data: [] }) as never;
    });
    renderWithProviders(
      <Routes>
        <Route path="/classes/:classId/materials" element={<ClassMaterialsTab />} />
      </Routes>,
      { route: '/classes/c1/materials' },
    );
    expect(await screen.findByText('Published in this class')).toBeInTheDocument();
  });
});

const supportingClass: ClassDetail = {
  id: 'c1',
  classCode: 'SE101-A',
  status: 'active',
  course: { id: 'course-1', code: 'SE101', title: 'Software Engineering' },
  term: { id: 'term-1', code: '2026.1', name: 'Term 1' },
  myRole: 'supporting',
  readOnly: false,
  canManageRoster: false,
  responsibleLecturer: null,
  rosterDelegated: false,
};
