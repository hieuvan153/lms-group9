import { screen } from '@testing-library/react';
import { Outlet, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { http } from '../../shared/api/http';
import type { CurrentUser } from '../../shared/api/session';
import { renderWithProviders } from '../../test/render';
import type { ClassDetail } from './api';
import { ClassIndexRedirect } from './ClassIndexRedirect';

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

function classDetail(canManageRoster: boolean): ClassDetail {
  return {
    id: 'c1',
    classCode: 'SE101-A',
    status: 'active',
    course: { id: 'course-1', code: 'SE101', title: 'Software Engineering' },
    term: { id: 'term-1', code: '2026.1', name: 'Term 1' },
    myRole: 'supporting',
    readOnly: false,
    canManageRoster,
    responsibleLecturer: { id: 'user-l1', fullName: 'Lecturer One' },
    rosterDelegated: canManageRoster,
  };
}

/** Renders the class index route with a layout that supplies the outlet context. */
function renderIndex(detail: ClassDetail, currentUser: CurrentUser): void {
  vi.mocked(http.get).mockImplementation((path: string) => {
    if (path === '/auth/me') {
      return Promise.resolve({ data: currentUser }) as never;
    }
    return new Promise(() => undefined);
  });

  renderWithProviders(
    <Routes>
      <Route element={<Outlet context={detail} />}>
        <Route path="/classes/:classId" element={<ClassIndexRedirect />} />
        <Route path="/classes/:classId/roster" element={<div>Roster screen</div>} />
        <Route path="/classes/:classId/materials" element={<div>Materials screen</div>} />
      </Route>
    </Routes>,
    { route: '/classes/c1' },
  );
}

describe('ClassIndexRedirect', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('sends a supporting lecturer without roster delegation to Materials', async () => {
    renderIndex(classDetail(false), user(['LECTURER']));
    expect(await screen.findByText('Materials screen')).toBeInTheDocument();
  });

  it('sends a lecturer with roster delegation to Roster', async () => {
    renderIndex(classDetail(true), user(['LECTURER']));
    expect(await screen.findByText('Roster screen')).toBeInTheDocument();
  });

  it('sends an Admin to Roster', async () => {
    renderIndex(classDetail(false), user(['ADMIN', 'LECTURER']));
    expect(await screen.findByText('Roster screen')).toBeInTheDocument();
  });
});
