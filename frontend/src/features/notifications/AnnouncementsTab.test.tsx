import { screen } from '@testing-library/react';
import { Outlet, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ClassDetail } from '../classes/api';
import { renderWithProviders } from '../../test/render';
import { useAnnouncements, usePostAnnouncement } from './api';
import { AnnouncementsTab } from './AnnouncementsTab';

vi.mock('./api', () => ({
  useAnnouncements: vi.fn(),
  usePostAnnouncement: vi.fn(),
}));

const baseClass: ClassDetail = {
  id: 'class-1',
  classCode: 'SE101-A',
  status: 'active',
  course: { id: 'c1', code: 'SE101', title: 'Software Engineering' },
  term: { id: 't1', code: '2026.1', name: 'Term 1' },
  myRole: 'responsible',
  readOnly: false,
  canManageRoster: true,
  responsibleLecturer: { id: 'l1', fullName: 'Lecturer One' },
  rosterDelegated: false,
};

function renderTab(classDetail: ClassDetail) {
  function ContextWrapper() {
    return <Outlet context={classDetail} />;
  }
  return renderWithProviders(
    <Routes>
      <Route element={<ContextWrapper />}>
        <Route path="/" element={<AnnouncementsTab />} />
      </Route>
    </Routes>,
    { route: '/' },
  );
}

describe('AnnouncementsTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAnnouncements).mockReturnValue({
      data: { data: [], meta: { total: 0, page: 1, limit: 20 } },
      isLoading: false,
      error: null,
    } as never);
    vi.mocked(usePostAnnouncement).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as never);
  });

  it('AC-011-US3-06 shows "Post announcement" for responsible and supporting lecturers, not for student or closed class', () => {
    const { unmount } = renderTab({ ...baseClass, myRole: 'responsible', readOnly: false });
    expect(screen.getByRole('button', { name: 'Post announcement' })).toBeInTheDocument();
    unmount();

    const supporting = renderTab({ ...baseClass, myRole: 'supporting', readOnly: false });
    expect(screen.getByRole('button', { name: 'Post announcement' })).toBeInTheDocument();
    supporting.unmount();

    const student = renderTab({ ...baseClass, myRole: 'student', readOnly: false });
    expect(screen.queryByRole('button', { name: 'Post announcement' })).not.toBeInTheDocument();
    student.unmount();

    const closed = renderTab({ ...baseClass, myRole: 'responsible', status: 'closed', readOnly: true });
    expect(screen.queryByRole('button', { name: 'Post announcement' })).not.toBeInTheDocument();
    closed.unmount();
  });

  it('AC-011-US3-02 shows "No announcements yet." when empty and displays posted announcements', () => {
    const { unmount } = renderTab(baseClass);
    expect(screen.getByText('No announcements yet.')).toBeInTheDocument();
    unmount();

    vi.mocked(useAnnouncements).mockReturnValue({
      data: {
        data: [
          {
            id: 'a1',
            classId: 'class-1',
            title: 'Welcome to SE101-A',
            body: 'Line 1\nLine 2',
            author: { id: 'l1', fullName: 'Lecturer One' },
            publishedAt: '2026-12-10T09:00:00.000Z',
          },
        ],
        meta: { total: 1, page: 1, limit: 20 },
      },
      isLoading: false,
      error: null,
    } as never);

    renderTab({ ...baseClass, myRole: 'student' });
    expect(screen.getByText('Welcome to SE101-A')).toBeInTheDocument();
    expect(screen.getByText(/Line 1/)).toBeInTheDocument();
    expect(screen.getByText('Lecturer One')).toBeInTheDocument();
  });

  it('AC-011-US3-02 shows ErrorBanner without "No announcements yet." when loading fails', () => {
    vi.mocked(useAnnouncements).mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new Error('Unable to reach server'),
    } as never);

    renderTab(baseClass);
    expect(screen.getByRole('alert')).toHaveTextContent('Unable to reach server');
    expect(screen.queryByText('No announcements yet.')).not.toBeInTheDocument();
  });
});
