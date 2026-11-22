import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, http } from '../../shared/api/http';
import type { CurrentUser } from '../../shared/api/session';
import { renderWithProviders } from '../../test/render';
import type { AdminClassSummary, Course, Term } from './api';
import { ClassesAdminPage } from './ClassesAdminPage';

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

const term: Term = {
  id: 'term-1',
  code: '2026-1',
  name: 'Semester 1',
  startDate: '2026-09-01',
  endDate: '2027-01-31',
};

function course(change: Partial<Course>): Course {
  return {
    id: 'course-1',
    code: 'SE101',
    title: 'Software Engineering',
    credits: 3,
    department: { id: 'dep-1', code: 'SE', name: 'Software Engineering' },
    archivedAt: null,
    createdAt: '2026-08-01T03:00:00.000Z',
    ...change,
  };
}

function klass(change: Partial<AdminClassSummary>): AdminClassSummary {
  return {
    id: 'c1',
    classCode: 'SE101-A',
    status: 'active',
    course: { id: 'course-1', code: 'SE101', title: 'Software Engineering' },
    term: { id: term.id, code: term.code, name: term.name },
    myRole: null,
    readOnly: false,
    responsibleLecturer: { id: 'user-l1', fullName: 'Lecturer One' },
    ...change,
  };
}

const classA = klass({});
const classB = klass({
  id: 'c2',
  classCode: 'SE101-B',
  status: 'draft',
  responsibleLecturer: null,
});
const classZ = klass({ id: 'c3', classCode: 'SE100-Z', status: 'closed', readOnly: true });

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

function list<T>(items: T[]): () => Promise<unknown> {
  return () => Promise.resolve({ data: items, meta: { total: items.length, page: 1, limit: 100 } });
}

function answerDefaults(user: CurrentUser = admin): void {
  answerGet({
    '/auth/me': () => Promise.resolve({ data: user }),
    '/classes': list([classA, classB, classZ]),
    '/terms': list([term]),
    '/courses': list([
      course({}),
      course({
        id: 'course-9',
        code: 'SE900',
        title: 'Old Course',
        archivedAt: '2026-10-01T03:00:00.000Z',
      }),
    ]),
  });
}

async function rowOf(classCode: string): Promise<HTMLElement> {
  return (await screen.findByText(classCode)).closest('tr')!;
}

/** Query strings of every GET /classes request so far. */
function classRequests(): URLSearchParams[] {
  return vi
    .mocked(http.get)
    .mock.calls.map(([path]) => String(path))
    .filter((path) => path === '/classes' || path.startsWith('/classes?'))
    .map((path) => new URLSearchParams(path.split('?')[1] ?? ''));
}

function renderPage(): void {
  renderWithProviders(<ClassesAdminPage />, { route: '/admin/classes' });
}

describe('ClassesAdminPage', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
    answerDefaults();
  });

  it('lists each class with course, term, status label, responsible lecturer and links', async () => {
    renderPage();

    const rowA = await rowOf('SE101-A');
    expect(within(rowA).getByText('SE101 Software Engineering')).toBeInTheDocument();
    expect(within(rowA).getByText('2026-1')).toBeInTheDocument();
    expect(within(rowA).getByText('Active')).toBeInTheDocument();
    expect(within(rowA).getByText('Lecturer One')).toBeInTheDocument();
    expect(within(rowA).getByRole('link', { name: 'Lecturers' })).toHaveAttribute(
      'href',
      '/admin/classes/c1/lecturers',
    );
    expect(within(rowA).getByRole('link', { name: 'Roster' })).toHaveAttribute(
      'href',
      '/classes/c1/roster',
    );

    const rowB = await rowOf('SE101-B');
    expect(within(rowB).getByText('Draft')).toBeInTheDocument();
    expect(within(rowB).getByText('—')).toBeInTheDocument();
    expect(within(await rowOf('SE100-Z')).getByText('Closed')).toBeInTheDocument();
  });

  it('offers "Activate" on draft classes only and "Close" on active classes only', async () => {
    renderPage();

    const draft = await rowOf('SE101-B');
    expect(within(draft).getByRole('button', { name: 'Activate' })).toBeInTheDocument();
    expect(within(draft).queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();

    const active = await rowOf('SE101-A');
    expect(within(active).getByRole('button', { name: 'Close' })).toBeInTheDocument();
    expect(within(active).queryByRole('button', { name: 'Activate' })).not.toBeInTheDocument();

    const closed = await rowOf('SE100-Z');
    expect(within(closed).queryByRole('button', { name: 'Activate' })).not.toBeInTheDocument();
    expect(within(closed).queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();
  });

  it('narrows the request with the term, status and search filters', async () => {
    renderPage();
    await rowOf('SE101-A');
    await screen.findByRole('option', { name: 'Term: 2026-1' });

    fireEvent.change(screen.getByLabelText('Term'), { target: { value: 'term-1' } });
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'draft' } });
    fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'SE101' } });

    await waitFor(() => {
      const last = classRequests().at(-1)!;
      expect(last.get('termId')).toBe('term-1');
      expect(last.get('status')).toBe('draft');
      expect(last.get('search')).toBe('SE101');
    });
  });

  it('activates a draft class only after the confirmation', async () => {
    vi.mocked(http.post).mockResolvedValue({ data: { ...classB, status: 'active' } } as never);
    renderPage();

    fireEvent.click(within(await rowOf('SE101-B')).getByRole('button', { name: 'Activate' }));
    expect(http.post).not.toHaveBeenCalled();

    const dialog = screen.getByRole('dialog', { name: 'Activate this class?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Activate' }));

    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/classes/c2/activate'));
  });

  it('closes an active class only after the confirmation, and not when cancelled', async () => {
    vi.mocked(http.post).mockResolvedValue({ data: { ...classA, status: 'closed' } } as never);
    renderPage();

    fireEvent.click(within(await rowOf('SE101-A')).getByRole('button', { name: 'Close' }));
    let dialog = screen.getByRole('dialog', { name: 'Close this class?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(http.post).not.toHaveBeenCalled();

    fireEvent.click(within(await rowOf('SE101-A')).getByRole('button', { name: 'Close' }));
    dialog = screen.getByRole('dialog', { name: 'Close this class?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close class' }));

    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/classes/c1/close'));
  });

  it('shows the message of a 409 answer (classes_active_has_responsible)', async () => {
    vi.mocked(http.post).mockRejectedValue(
      new ApiError(
        409,
        'classes_active_has_responsible',
        'An active class needs exactly one responsible lecturer.',
      ),
    );
    renderPage();

    fireEvent.click(within(await rowOf('SE101-B')).getByRole('button', { name: 'Activate' }));
    const dialog = screen.getByRole('dialog', { name: 'Activate this class?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Activate' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'An active class needs exactly one responsible lecturer.',
    );
  });

  it('lists only courses that are not archived in "New class" and sends POST /classes', async () => {
    vi.mocked(http.post).mockResolvedValue({
      data: { ...classB, id: 'c9', classCode: 'SE101-C' },
    } as never);
    renderPage();
    await rowOf('SE101-A');

    fireEvent.click(screen.getByRole('button', { name: 'New class' }));
    const dialog = screen.getByRole('dialog', { name: 'New class' });
    expect(
      await within(dialog).findByRole('option', { name: 'SE101 — Software Engineering' }),
    ).toBeInTheDocument();
    expect(within(dialog).queryByRole('option', { name: /SE900/ })).not.toBeInTheDocument();
    await within(dialog).findByRole('option', { name: '2026-1 — Semester 1' });

    fireEvent.change(within(dialog).getByLabelText('Course'), { target: { value: 'course-1' } });
    fireEvent.change(within(dialog).getByLabelText('Term'), { target: { value: 'term-1' } });
    fireEvent.change(within(dialog).getByLabelText('Class code'), {
      target: { value: ' SE101-C ' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create' }));

    await waitFor(() =>
      expect(http.post).toHaveBeenCalledWith('/classes', {
        courseId: 'course-1',
        termId: 'term-1',
        classCode: 'SE101-C',
      }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('shows the message of a 409 answer in "New class", which stays open', async () => {
    vi.mocked(http.post).mockRejectedValue(
      new ApiError(409, 'uq_classes_term_code', 'This class code is already used in the term.'),
    );
    renderPage();
    await rowOf('SE101-A');

    fireEvent.click(screen.getByRole('button', { name: 'New class' }));
    const dialog = screen.getByRole('dialog', { name: 'New class' });
    await within(dialog).findByRole('option', { name: 'SE101 — Software Engineering' });
    await within(dialog).findByRole('option', { name: '2026-1 — Semester 1' });
    fireEvent.change(within(dialog).getByLabelText('Course'), { target: { value: 'course-1' } });
    fireEvent.change(within(dialog).getByLabelText('Term'), { target: { value: 'term-1' } });
    fireEvent.change(within(dialog).getByLabelText('Class code'), {
      target: { value: 'SE101-A' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'This class code is already used in the term.',
    );
    expect(screen.getByRole('dialog', { name: 'New class' })).toBeInTheDocument();
  });

  it('shows not allowed when the server answers 403', async () => {
    answerGet({
      '/auth/me': () => Promise.resolve({ data: admin }),
      '/classes': () =>
        Promise.reject(new ApiError(403, 'not_allowed', 'You are not allowed to do this.')),
      '/terms': list([term]),
    });
    renderPage();

    expect(await screen.findByText('Access Denied (403)')).toBeInTheDocument();
  });

  it('shows not allowed to a user who views the site as a lecturer', async () => {
    answerDefaults({ ...admin, roles: ['LECTURER'] });
    renderPage();

    expect(await screen.findByText('Access Denied (403)')).toBeInTheDocument();
    expect(classRequests()).toHaveLength(0);
  });
});
