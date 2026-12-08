// Integration tests with the REAL hooks of ./api and a fake `http`.
// They cover what the page tests (which mock ./api) cannot: TanStack Query keeps the last data
// after a failed refetch, and keeps the previous page as placeholder data while the next page loads.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type React from 'react';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../shared/api/errors';
import { http } from '../../shared/api/http';
import type { ClassDetail } from '../classes/api';
import { AnnouncementsTab } from './AnnouncementsTab';
import { MyProgressPage } from './MyProgressPage';
import { NotificationsPage } from './NotificationsPage';
import { ParticipationTab } from './ParticipationTab';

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

const BOOM = 'BOOM-LOAD-FAILED';

const classDetail: ClassDetail = {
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

const notification = (i: number) => ({
  id: `n-${i}`,
  kind: 'announcement',
  eventType: null,
  title: `Title ${i}`,
  classId: 'class-1',
  classCode: 'SE101-A',
  entityType: null,
  entityId: `a${i}`,
  payload: {},
  createdAt: '2026-12-10T09:00:00.000Z',
  readAt: null,
});

const student = (i: number) => ({
  enrollmentId: `e${i}`,
  studentCode: `S${String(i).padStart(4, '0')}`,
  fullName: `Name ${i}`,
  state: 'not_started',
});

const participationRow = {
  assessment: {
    id: 'as-1',
    title: 'Quiz',
    kind: 'practice',
    openAt: '2026-12-01T00:00:00Z',
    closeAt: '2026-12-20T00:00:00Z',
  },
  activeStudents: 41,
  submitted: 0,
  inProgress: 0,
  notSubmitted: 41,
};

function mount(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/']}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
  return { client, ...view };
}

function mountInClass(ui: React.ReactElement) {
  return mount(
    <Routes>
      <Route element={<Outlet context={classDetail} />}>
        <Route path="/" element={ui} />
      </Route>
    </Routes>,
  );
}

function pageOf(url: string) {
  const params = new URL(url, 'http://x').searchParams;
  return { page: Number(params.get('page') ?? '1'), limit: Number(params.get('limit') ?? '20') };
}

function paged<T>(all: T[], url: string) {
  const { page, limit } = pageOf(url);
  return {
    data: all.slice((page - 1) * limit, page * limit),
    meta: { total: all.length, page, limit },
  };
}

function refetchAll(client: QueryClient, key: string) {
  return act(async () => {
    await client.refetchQueries({ queryKey: [key] });
  });
}

describe('a list that cannot reload shows the ErrorBanner and no list (DESIGN.md)', () => {
  let fail: boolean;

  beforeEach(() => {
    vi.clearAllMocks();
    fail = false;
  });

  const failing = (ok: (url: string) => unknown) => {
    vi.mocked(http.get).mockImplementation(((url: string) =>
      fail
        ? Promise.reject(new ApiError(500, 'server_error', BOOM))
        : Promise.resolve(ok(url))) as never);
  };

  it('AC-011-US1-09 Notifications: an empty list that failed to reload shows no "No notifications."', async () => {
    failing(() => ({ data: [], meta: { total: 0, page: 1, limit: 20 } }));
    const { client } = mount(<NotificationsPage />);
    await screen.findByText('No notifications.');

    fail = true;
    await refetchAll(client, 'notifications');

    await screen.findByText(BOOM);
    expect(screen.queryByText('No notifications.')).not.toBeInTheDocument();
  });

  it('AC-011-US1-01 Notifications: a list with rows that failed to reload shows no rows', async () => {
    failing(() => ({ data: [notification(1)], meta: { total: 1, page: 1, limit: 20 } }));
    const { client } = mount(<NotificationsPage />);
    await screen.findByText(/Title 1/);

    fail = true;
    await refetchAll(client, 'notifications');

    await screen.findByText(BOOM);
    expect(screen.queryByText(/Title 1/)).not.toBeInTheDocument();
    expect(screen.queryByText('No notifications.')).not.toBeInTheDocument();
  });

  it('AC-011-US3-02 Announcements: neither the old announcements nor "No announcements yet." show after a failed reload', async () => {
    const announcement = {
      id: 'a-1',
      classId: 'class-1',
      title: 'Old notice',
      body: 'Old body',
      author: { id: 'l1', fullName: 'Lecturer One' },
      publishedAt: '2026-12-10T09:00:00.000Z',
    };
    failing(() => ({ data: [announcement], meta: { total: 1, page: 1, limit: 20 } }));
    const { client, unmount } = mountInClass(<AnnouncementsTab />);
    await screen.findByText('Old notice');
    fail = true;
    await refetchAll(client, 'announcements');
    await screen.findByText(BOOM);
    expect(screen.queryByText('Old notice')).not.toBeInTheDocument();
    expect(screen.queryByText('No announcements yet.')).not.toBeInTheDocument();
    unmount();

    fail = false;
    failing(() => ({ data: [], meta: { total: 0, page: 1, limit: 20 } }));
    const second = mountInClass(<AnnouncementsTab />);
    await screen.findByText('No announcements yet.');
    fail = true;
    await refetchAll(second.client, 'announcements');
    await screen.findByText(BOOM);
    expect(screen.queryByText('No announcements yet.')).not.toBeInTheDocument();
  });

  it('AC-011-US4-01 My progress: neither the old classes nor the empty sentence show after a failed reload', async () => {
    const entry = {
      class: { id: 'class-1', classCode: 'SE101-A', course: { code: 'SE101', title: 'Software Engineering' } },
      publishedAssessments: 1,
      submittedAssessments: 0,
      assessments: [
        {
          id: 'as-1',
          title: 'Week 3 quiz',
          kind: 'practice',
          purpose: 'weekly_quiz',
          openAt: '2026-12-06T02:00:00.000Z',
          closeAt: '2027-01-06T02:00:00.000Z',
          state: 'upcoming',
          open: true,
          publishedScore: null,
        },
      ],
    };
    failing(() => ({ data: [entry] }));
    const { client, unmount } = mount(<MyProgressPage />);
    await screen.findByText('Week 3 quiz');
    fail = true;
    await refetchAll(client, 'progress');
    await screen.findByText(BOOM);
    expect(screen.queryByText('Week 3 quiz')).not.toBeInTheDocument();
    expect(screen.queryByText('You are not enrolled in a class.')).not.toBeInTheDocument();
    unmount();

    fail = false;
    failing(() => ({ data: [] }));
    const second = mount(<MyProgressPage />);
    await screen.findByText('You are not enrolled in a class.');
    fail = true;
    await refetchAll(second.client, 'progress');
    await screen.findByText(BOOM);
    expect(screen.queryByText('You are not enrolled in a class.')).not.toBeInTheDocument();
  });

  it('AC-011-US5-01 Participation: neither the old table nor the empty sentence show after a failed reload', async () => {
    failing(() => ({ data: [participationRow] }));
    const { client, unmount } = mountInClass(<ParticipationTab />);
    await screen.findByText('Quiz');
    fail = true;
    await refetchAll(client, 'participation');
    await screen.findByText(BOOM);
    expect(screen.queryByText('Quiz')).not.toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    unmount();

    fail = false;
    failing(() => ({ data: [] }));
    const second = mountInClass(<ParticipationTab />);
    await screen.findByText('No published assessment yet.');
    fail = true;
    await refetchAll(second.client, 'participation');
    await screen.findByText(BOOM);
    expect(screen.queryByText('No published assessment yet.')).not.toBeInTheDocument();
  });

  it('AC-011-US5-02 Not submitted: after a failed reload the frame shows no students and no "Everyone has submitted."', async () => {
    failing((url) =>
      url.includes('/participation/not-submitted')
        ? paged([student(1)], url)
        : { data: [participationRow] },
    );
    const { client } = mountInClass(<ParticipationTab />);
    fireEvent.click(await screen.findByRole('button', { name: 'Not submitted' }));
    await screen.findByText('S0001');

    fail = true;
    await refetchAll(client, 'participation');

    await screen.findAllByText(BOOM);
    expect(screen.queryByText('S0001')).not.toBeInTheDocument();
    expect(screen.queryByText('Everyone has submitted.')).not.toBeInTheDocument();
  });

  it('AC-011-US5-02 Not submitted: an empty list that failed to reload shows no "Everyone has submitted."', async () => {
    failing((url) =>
      url.includes('/participation/not-submitted')
        ? paged([], url)
        : { data: [participationRow] },
    );
    const { client } = mountInClass(<ParticipationTab />);
    fireEvent.click(await screen.findByRole('button', { name: 'Not submitted' }));
    await screen.findByText('Everyone has submitted.');

    fail = true;
    await refetchAll(client, 'participation');

    await screen.findAllByText(BOOM);
    expect(screen.queryByText('Everyone has submitted.')).not.toBeInTheDocument();
  });
});

describe('stepping back from an emptied last page lands on the last page that still has rows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('AC-011-US1-04 AC-011-US1-08 Notifications: 41 unread, page 3, page 2 not cached, last row marked read ends on page 2 (requests 3, 2, never 1 again)', async () => {
    let unread = 41;
    const all = () => Array.from({ length: unread }, (_, i) => notification(i + 1));
    vi.mocked(http.get).mockImplementation(((url: string) =>
      Promise.resolve(paged(all(), url))) as never);
    vi.mocked(http.post).mockImplementation((() => {
      unread -= 1;
      return Promise.resolve({ data: { ...notification(41), readAt: '2026-12-10T10:00:00.000Z' } });
    }) as never);

    const { client } = mount(<NotificationsPage />);
    fireEvent.click(await screen.findByLabelText('Unread only'));
    await screen.findByText('Showing 1–20 of 41 notifications');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByText('Showing 21–40 of 41 notifications');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByText('Showing 41–41 of 41 notifications');
    client.removeQueries({ queryKey: ['notifications', 'list', { page: 2, unreadOnly: true }] });
    vi.mocked(http.get).mockClear();

    fireEvent.click(screen.getByRole('button', { name: 'Mark as read' }));
    await screen.findByText('Showing 21–40 of 40 notifications');
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 200));
    });

    expect(screen.getByText('Showing 21–40 of 40 notifications')).toBeInTheDocument();
    const pagesRequested = vi
      .mocked(http.get)
      .mock.calls.filter(([url]) => String(url).startsWith('/notifications?'))
      .map(([url]) => pageOf(String(url)).page);
    expect(pagesRequested).not.toContain(1);
    expect(pagesRequested).toContain(2);
  });

  it('AC-011-US5-02 Not submitted: 41 students, page 3, page 2 not cached, one submits, ends on page 2', async () => {
    let count = 41;
    vi.mocked(http.get).mockImplementation(((url: string) =>
      url.includes('/participation/not-submitted')
        ? Promise.resolve(
            paged(
              Array.from({ length: count }, (_, i) => student(i + 1)),
              url,
            ),
          )
        : Promise.resolve({ data: [participationRow] })) as never);

    const { client } = mountInClass(<ParticipationTab />);
    fireEvent.click(await screen.findByRole('button', { name: 'Not submitted' }));
    await screen.findByText('Showing 1–20 of 41 students');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByText('Showing 21–40 of 41 students');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByText('Showing 41–41 of 41 students');
    client.removeQueries({ queryKey: ['participation', 'not-submitted', 'as-1', { page: 2 }] });
    vi.mocked(http.get).mockClear();

    count = 40;
    await act(async () => {
      await client.invalidateQueries({ queryKey: ['participation', 'not-submitted'] });
    });

    await waitFor(() =>
      expect(screen.getByText('Showing 21–40 of 40 students')).toBeInTheDocument(),
    );
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 200));
    });
    expect(screen.getByText('Showing 21–40 of 40 students')).toBeInTheDocument();
    const pagesRequested = vi
      .mocked(http.get)
      .mock.calls.filter(([url]) => String(url).includes('/participation/not-submitted'))
      .map(([url]) => pageOf(String(url)).page);
    expect(pagesRequested).not.toContain(1);
  });

  it('AC-011-US5-02 Not submitted: when page 3 empties and page 2 is cached, steps back one page to page 2', async () => {
    let count = 41;
    vi.mocked(http.get).mockImplementation(((url: string) =>
      url.includes('/participation/not-submitted')
        ? Promise.resolve(
            paged(
              Array.from({ length: count }, (_, i) => student(i + 1)),
              url,
            ),
          )
        : Promise.resolve({ data: [participationRow] })) as never);

    const { client } = mountInClass(<ParticipationTab />);
    fireEvent.click(await screen.findByRole('button', { name: 'Not submitted' }));
    await screen.findByText('Showing 1–20 of 41 students');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByText('Showing 21–40 of 41 students');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByText('Showing 41–41 of 41 students');

    count = 40;
    await act(async () => {
      await client.invalidateQueries({ queryKey: ['participation', 'not-submitted'] });
    });

    await waitFor(() =>
      expect(screen.getByText('Showing 21–40 of 40 students')).toBeInTheDocument(),
    );
  });
});
