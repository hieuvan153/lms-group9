import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, http } from '../../shared/api/http';
import type { CurrentUser } from '../../shared/api/session';
import { renderWithProviders } from '../../test/render';
import type { ClassDetail, LecturerOption, TeachingAssignment } from './api';
import { TeachingAssignmentsPage } from './TeachingAssignmentsPage';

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

const classA: ClassDetail = {
  id: 'c1',
  classCode: 'SE101-A',
  status: 'active',
  course: { id: 'course-1', code: 'SE101', title: 'Software Engineering' },
  term: { id: 'term-1', code: '2026-1', name: 'Semester 1' },
  myRole: null,
  readOnly: false,
  canManageRoster: true,
  responsibleLecturer: { id: 'user-l1', fullName: 'Lecturer One' },
  rosterDelegated: true,
};

function assignment(change: Partial<TeachingAssignment>): TeachingAssignment {
  return {
    id: 'a1',
    lecturer: { id: 'user-l1', fullName: 'Lecturer One', staffCode: 'GV001', email: 'l1@lms.test' },
    teachingRole: 'responsible',
    canManageRoster: false,
    assignedBy: { id: admin.id, fullName: admin.fullName },
    validFrom: '2026-09-01T03:00:00.000Z',
    validTo: null,
    endReason: null,
    ...change,
  };
}

const responsible = assignment({ canManageRoster: true });
const supporting = assignment({
  id: 'a2',
  lecturer: { id: 'user-l2', fullName: 'Lecturer Two', staffCode: 'GV002', email: 'l2@lms.test' },
  teachingRole: 'supporting',
  validFrom: '2026-09-05T03:00:00.000Z',
});
const past = assignment({
  id: 'a3',
  lecturer: { id: 'user-l3', fullName: 'Lecturer Three', staffCode: 'GV003', email: 'l3@lms.test' },
  validFrom: '2026-08-01T03:00:00.000Z',
  validTo: '2026-08-31T03:00:00.000Z',
  endReason: 'Replaced as responsible lecturer.',
});

const lecturerFour: LecturerOption = {
  id: 'user-l4',
  fullName: 'Lecturer Four',
  email: 'l4@lms.test',
  staffCode: 'GV004',
};

/** Answers GET by path (with or without a query string); a path that is missing never answers. */
function answerGet(answers: Record<string, () => Promise<unknown>>): void {
  vi.mocked(http.get).mockImplementation((path: string) => {
    const key = Object.keys(answers).find((k) => path === k || path.startsWith(`${k}?`));
    if (!key) {
      return new Promise(() => undefined) as never;
    }
    return answers[key]() as never;
  });
}

function answerDefaults(user: CurrentUser = admin): void {
  answerGet({
    '/auth/me': () => Promise.resolve({ data: user }),
    '/classes/c1': () => Promise.resolve({ data: classA }),
    '/classes/c1/teaching-assignments': () =>
      Promise.resolve({ data: [responsible, supporting, past] }),
    '/users': () => Promise.resolve({ data: [lecturerFour] }),
  });
}

function renderPage(): void {
  renderWithProviders(
    <Routes>
      <Route path="/admin/classes/:classId/lecturers" element={<TeachingAssignmentsPage />} />
    </Routes>,
    { route: '/admin/classes/c1/lecturers' },
  );
}

async function section(name: 'Current' | 'Past'): Promise<HTMLElement> {
  return screen.findByRole('region', { name });
}

async function rowIn(name: 'Current' | 'Past', lecturer: string): Promise<HTMLElement> {
  return (await within(await section(name)).findByText(lecturer)).closest('tr')!;
}

async function openDialog(button: string): Promise<HTMLElement> {
  await rowIn('Current', 'Lecturer One');
  fireEvent.click(screen.getByRole('button', { name: button }));
  const dialog = screen.getByRole('dialog', { name: button });
  await within(dialog).findByRole('option', { name: 'Lecturer Four (GV004)' });
  return dialog;
}

describe('TeachingAssignmentsPage', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
    answerDefaults();
  });

  it('shows the class code and a link back to the class list', async () => {
    renderPage();

    expect(await screen.findByRole('heading', { name: /SE101-A/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Classes' })).toHaveAttribute('href', '/admin/classes');
  });

  it('lists assignments with validTo null under "Current" and the others under "Past"', async () => {
    renderPage();

    const current = await section('Current');
    expect(await within(current).findByText('Lecturer One')).toBeInTheDocument();
    expect(within(current).getByText('Lecturer Two')).toBeInTheDocument();
    expect(within(current).queryByText('Lecturer Three')).not.toBeInTheDocument();
    expect(within(current).getByText('2026-09-01')).toBeInTheDocument();

    const pastRow = await rowIn('Past', 'Lecturer Three');
    expect(within(pastRow).getByText('2026-08-01')).toBeInTheDocument();
    expect(within(pastRow).getByText('2026-08-31')).toBeInTheDocument();
    expect(within(pastRow).getByText('Replaced as responsible lecturer.')).toBeInTheDocument();
    expect(within(await section('Past')).queryByText('Lecturer One')).not.toBeInTheDocument();
  });

  it('shows whether roster delegation is on for the responsible row', async () => {
    renderPage();

    expect(
      within(await rowIn('Current', 'Lecturer One')).getByText('Delegated'),
    ).toBeInTheDocument();
    const supportingRow = await rowIn('Current', 'Lecturer Two');
    expect(within(supportingRow).queryByText(/Delegated/)).not.toBeInTheDocument();
    expect(
      within(await rowIn('Past', 'Lecturer Three')).getByText('Not delegated'),
    ).toBeInTheDocument();
  });

  it('offers "End" on current rows only and sends it only after the confirmation', async () => {
    vi.mocked(http.post).mockResolvedValue({
      data: { ...supporting, validTo: '2026-11-22T03:00:00.000Z' },
    } as never);
    renderPage();

    await rowIn('Current', 'Lecturer One');
    expect(within(await section('Current')).getAllByRole('button', { name: 'End' })).toHaveLength(
      2,
    );
    expect(within(await section('Past')).queryByRole('button', { name: 'End' })).toBeNull();

    fireEvent.click(
      within(await rowIn('Current', 'Lecturer Two')).getByRole('button', { name: 'End' }),
    );
    expect(http.post).not.toHaveBeenCalled();

    const dialog = screen.getByRole('dialog', { name: 'End this assignment?' });
    fireEvent.change(within(dialog).getByLabelText('Reason (optional)'), {
      target: { value: 'Moved to another class' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'End assignment' }));

    await waitFor(() =>
      expect(http.post).toHaveBeenCalledWith('/teaching-assignments/a2/end', {
        reason: 'Moved to another class',
      }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('ends an assignment without a reason when none is given', async () => {
    vi.mocked(http.post).mockResolvedValue({ data: supporting } as never);
    renderPage();

    fireEvent.click(
      within(await rowIn('Current', 'Lecturer Two')).getByRole('button', { name: 'End' }),
    );
    const dialog = screen.getByRole('dialog', { name: 'End this assignment?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'End assignment' }));

    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/teaching-assignments/a2/end', {}));
  });

  it('sends nothing from "Assign lecturer" until a lecturer and a role are chosen', async () => {
    vi.mocked(http.post).mockResolvedValue({
      data: assignment({ id: 'a9', teachingRole: 'supporting' }),
    } as never);
    renderPage();

    const dialog = await openDialog('Assign lecturer');
    const form = within(dialog).getByLabelText('Lecturer').closest('form')!;
    const submit = within(dialog).getByRole('button', { name: 'Assign' });

    expect(submit).toBeDisabled();
    fireEvent.submit(form);
    expect(http.post).not.toHaveBeenCalled();

    fireEvent.change(within(dialog).getByLabelText('Lecturer'), { target: { value: 'user-l4' } });
    expect(submit).toBeDisabled();
    fireEvent.submit(form);
    expect(http.post).not.toHaveBeenCalled();

    fireEvent.change(within(dialog).getByLabelText('Role'), { target: { value: 'supporting' } });
    expect(submit).toBeEnabled();
    fireEvent.click(submit);

    await waitFor(() =>
      expect(http.post).toHaveBeenCalledWith('/classes/c1/teaching-assignments', {
        lecturerId: 'user-l4',
        teachingRole: 'supporting',
      }),
    );
  });

  it('searches lecturers with the text typed in the dialog', async () => {
    renderPage();

    const dialog = await openDialog('Assign lecturer');
    fireEvent.change(within(dialog).getByLabelText('Search lecturer'), {
      target: { value: 'Four' },
    });

    await waitFor(() => {
      const searches = vi
        .mocked(http.get)
        .mock.calls.map(([path]) => String(path))
        .filter((path) => path.startsWith('/users?'))
        .map((path) => new URLSearchParams(path.split('?')[1]));
      const last = searches.at(-1)!;
      expect(last.get('search')).toBe('Four');
      expect(last.get('role')).toBe('LECTURER');
    });
  });

  it('shows the message of a 409 answer in the dialog, which stays open', async () => {
    vi.mocked(http.post).mockRejectedValue(
      new ApiError(
        409,
        'uq_teaching_assignments_responsible',
        "The class already has a responsible lecturer. Use 'Replace responsible lecturer'.",
      ),
    );
    renderPage();

    const dialog = await openDialog('Assign lecturer');
    fireEvent.change(within(dialog).getByLabelText('Lecturer'), { target: { value: 'user-l4' } });
    fireEvent.change(within(dialog).getByLabelText('Role'), { target: { value: 'responsible' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Assign' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      "The class already has a responsible lecturer. Use 'Replace responsible lecturer'.",
    );
    expect(screen.getByRole('dialog', { name: 'Assign lecturer' })).toBeInTheDocument();
  });

  it('replaces the responsible lecturer with the chosen lecturer', async () => {
    vi.mocked(http.put).mockResolvedValue({
      data: assignment({ id: 'a9', lecturer: { ...lecturerFour, staffCode: 'GV004' } }),
    } as never);
    renderPage();

    const dialog = await openDialog('Replace responsible lecturer');
    const submit = within(dialog).getByRole('button', { name: 'Replace' });
    expect(submit).toBeDisabled();

    fireEvent.change(within(dialog).getByLabelText('Lecturer'), { target: { value: 'user-l4' } });
    fireEvent.click(submit);

    await waitFor(() =>
      expect(http.put).toHaveBeenCalledWith('/classes/c1/responsible-lecturer', {
        lecturerId: 'user-l4',
      }),
    );
  });

  it('shows not allowed when the server answers 403', async () => {
    answerGet({
      '/auth/me': () => Promise.resolve({ data: admin }),
      '/classes/c1': () =>
        Promise.reject(new ApiError(403, 'not_allowed', 'You are not allowed to do this.')),
      '/classes/c1/teaching-assignments': () =>
        Promise.reject(new ApiError(403, 'not_allowed', 'You are not allowed to do this.')),
    });
    renderPage();

    expect(await screen.findByText('Access Denied (403)')).toBeInTheDocument();
  });

  it('shows not allowed to a user who views the site as a lecturer', async () => {
    answerDefaults({ ...admin, roles: ['LECTURER'] });
    renderPage();

    expect(await screen.findByText('Access Denied (403)')).toBeInTheDocument();
    const requested = vi.mocked(http.get).mock.calls.map(([path]) => String(path));
    expect(requested.filter((path) => path.startsWith('/classes'))).toHaveLength(0);
  });
});
