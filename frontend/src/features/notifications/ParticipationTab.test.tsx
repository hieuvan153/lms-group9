import { fireEvent, screen, within } from '@testing-library/react';
import { Outlet, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ClassDetail } from '../classes/api';
import { renderWithProviders } from '../../test/render';
import { useNotSubmitted, useParticipation } from './api';
import { ParticipationTab } from './ParticipationTab';

vi.mock('./api', () => ({
  useParticipation: vi.fn(),
  useNotSubmitted: vi.fn(),
}));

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

function renderTab() {
  function Wrapper() {
    return <Outlet context={classDetail} />;
  }
  return renderWithProviders(
    <Routes>
      <Route element={<Wrapper />}>
        <Route path="/" element={<ParticipationTab />} />
      </Route>
    </Routes>,
    { route: '/' },
  );
}

describe('ParticipationTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useNotSubmitted).mockReturnValue({
      data: { data: [], meta: { total: 0, page: 1, limit: 20 } },
      isLoading: false,
      error: null,
    } as never);
  });

  it('AC-011-US5-01 shows "No published assessment yet." when empty and displays counts with "of 4 students"', () => {
    vi.mocked(useParticipation).mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    } as never);

    const { unmount } = renderTab();
    expect(screen.getByText('No published assessment yet.')).toBeInTheDocument();
    unmount();

    vi.mocked(useParticipation).mockReturnValue({
      data: [
        {
          assessment: {
            id: 'as-1',
            title: 'Week 3 quiz',
            kind: 'practice',
            openAt: '2026-12-06T02:00:00.000Z',
            closeAt: '2026-12-14T23:59:00.000Z',
          },
          activeStudents: 4,
          submitted: 2,
          inProgress: 1,
          notSubmitted: 1,
        },
      ],
      isLoading: false,
      error: null,
    } as never);

    renderTab();
    const row = screen.getByText('Week 3 quiz').closest('tr')!;
    expect(within(row).getByText('2')).toBeInTheDocument();
    expect(within(row).getAllByText('1')).toHaveLength(2);
    expect(within(row).getByText('of 4 students')).toBeInTheDocument();
  });

  it('AC-011-US5-02 shows "In progress", "Not started", and "Everyone has submitted." in the Not submitted list', () => {
    vi.mocked(useParticipation).mockReturnValue({
      data: [
        {
          assessment: {
            id: 'as-1',
            title: 'Week 3 quiz',
            kind: 'practice',
            openAt: '2026-12-06T02:00:00.000Z',
            closeAt: '2026-12-14T23:59:00.000Z',
          },
          activeStudents: 4,
          submitted: 2,
          inProgress: 1,
          notSubmitted: 1,
        },
        {
          assessment: {
            id: 'as-2',
            title: 'Week 2 test',
            kind: 'assessed',
            openAt: '2026-12-01T02:00:00.000Z',
            closeAt: '2026-12-05T23:59:00.000Z',
          },
          activeStudents: 4,
          submitted: 4,
          inProgress: 0,
          notSubmitted: 0,
        },
      ],
      isLoading: false,
      error: null,
    } as never);

    vi.mocked(useNotSubmitted).mockImplementation((assessmentId) => {
      if (assessmentId === 'as-1') {
        return {
          data: {
            data: [
              {
                enrollmentId: 'e-c',
                studentCode: '20260003',
                fullName: 'Student Three',
                state: 'in_progress',
              },
              {
                enrollmentId: 'e-d',
                studentCode: '20260004',
                fullName: 'Student Four',
                state: 'not_started',
              },
            ],
            meta: { total: 2, page: 1, limit: 20 },
          },
          isLoading: false,
          error: null,
        } as never;
      }
      return {
        data: { data: [], meta: { total: 0, page: 1, limit: 20 } },
        isLoading: false,
        error: null,
      } as never;
    });

    renderTab();

    const row1 = screen.getByText('Week 3 quiz').closest('tr')!;
    fireEvent.click(within(row1).getByRole('button', { name: 'Not submitted' }));

    const panel = screen.getByRole('region', { name: 'Not submitted students' });
    expect(within(panel).getByText('20260003')).toBeInTheDocument();
    expect(within(panel).getByText('Student Three')).toBeInTheDocument();
    expect(within(panel).getByText('In progress')).toBeInTheDocument();
    expect(within(panel).getByText('20260004')).toBeInTheDocument();
    expect(within(panel).getByText('Student Four')).toBeInTheDocument();
    expect(within(panel).getByText('Not started')).toBeInTheDocument();

    const row2 = screen.getByText('Week 2 test').closest('tr')!;
    fireEvent.click(within(row2).getByRole('button', { name: 'Not submitted' }));
    expect(within(panel).getByText('Everyone has submitted.')).toBeInTheDocument();
  });

  it('AC-011-US5-01 AC-011-US5-02 hides empty states when participation or Not submitted fails to load', () => {
    vi.mocked(useParticipation).mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new Error('Load failed'),
    } as never);

    const { unmount } = renderTab();
    expect(screen.getByRole('alert')).toHaveTextContent('Load failed');
    expect(screen.queryByText('No published assessment yet.')).not.toBeInTheDocument();
    unmount();

    vi.mocked(useParticipation).mockReturnValue({
      data: [
        {
          assessment: {
            id: 'as-1',
            title: 'Week 3 quiz',
            kind: 'practice',
            openAt: '2026-12-06T02:00:00.000Z',
            closeAt: '2026-12-14T23:59:00.000Z',
          },
          activeStudents: 4,
          submitted: 2,
          inProgress: 1,
          notSubmitted: 1,
        },
      ],
      isLoading: false,
      error: null,
    } as never);
    vi.mocked(useNotSubmitted).mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new Error('Not allowed.'),
    } as never);

    renderTab();
    fireEvent.click(screen.getByRole('button', { name: 'Not submitted' }));
    const panel = screen.getByRole('region', { name: 'Not submitted students' });
    expect(within(panel).getByRole('alert')).toHaveTextContent('Not allowed.');
    expect(within(panel).queryByText('Everyone has submitted.')).not.toBeInTheDocument();
  });
});
