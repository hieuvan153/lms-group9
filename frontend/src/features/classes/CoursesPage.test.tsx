import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, http } from '../../shared/api/http';
import type { CurrentUser } from '../../shared/api/session';
import { renderWithProviders } from '../../test/render';
import { CoursesPage } from './CoursesPage';
import type { Course, Department } from './api';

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

const department: Department = {
  id: 'dept-se',
  code: 'SE',
  name: 'Software Engineering Department',
};

function course(change: Partial<Course>): Course {
  return {
    id: 'course-x',
    code: 'X101',
    title: 'Some course',
    credits: 3,
    department,
    archivedAt: null,
    createdAt: '2026-11-01T00:00:00.000Z',
    ...change,
  };
}

const se101 = course({ id: 'course-se101', code: 'SE101', title: 'Software Engineering' });
const db101 = course({
  id: 'course-db101',
  code: 'DB101',
  title: 'Databases',
  credits: 4,
  archivedAt: '2026-11-10T00:00:00.000Z',
});

function answer(
  list: () => Promise<unknown> = () =>
    Promise.resolve({ data: [db101, se101], meta: { total: 2, page: 1, limit: 100 } }),
  user: CurrentUser = admin,
): void {
  vi.mocked(http.get).mockImplementation((path: string) => {
    if (path === '/auth/me') return Promise.resolve({ data: user }) as never;
    if (path === '/departments') return Promise.resolve({ data: [department] }) as never;
    if (path.startsWith('/courses')) return list() as never;
    return Promise.resolve({ data: [] }) as never;
  });
}

async function rowOf(code: string): Promise<HTMLElement> {
  return (await screen.findByText(code)).closest('tr')!;
}

async function openNewCourse(): Promise<HTMLElement> {
  fireEvent.click(await screen.findByRole('button', { name: 'New course' }));
  return screen.getByRole('dialog', { name: 'New course' });
}

interface CourseValues {
  code: string;
  title: string;
  credits: string;
  departmentId: string;
}

async function fillCourse(dialog: HTMLElement, change: Partial<CourseValues> = {}): Promise<void> {
  const values: CourseValues = {
    code: 'SE102',
    title: 'Software Testing',
    credits: '3',
    departmentId: department.id,
    ...change,
  };
  await within(dialog).findByRole('option', { name: 'SE — Software Engineering Department' });
  fireEvent.change(within(dialog).getByLabelText('Code'), { target: { value: values.code } });
  fireEvent.change(within(dialog).getByLabelText('Title'), { target: { value: values.title } });
  fireEvent.change(within(dialog).getByLabelText('Credits'), {
    target: { value: values.credits },
  });
  fireEvent.change(within(dialog).getByLabelText('Department'), {
    target: { value: values.departmentId },
  });
}

function submit(dialog: HTMLElement, label: string): void {
  fireEvent.click(within(dialog).getByRole('button', { name: label }));
}

describe('CoursesPage', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
  });

  it('lists code, title, credits and department, and labels an archived course', async () => {
    answer();
    renderWithProviders(<CoursesPage />, { route: '/admin/courses' });

    const active = await rowOf('SE101');
    expect(within(active).getByText('Software Engineering')).toBeInTheDocument();
    expect(within(active).getByText('3')).toBeInTheDocument();
    expect(within(active).getByText('Software Engineering Department')).toBeInTheDocument();
    expect(within(active).queryByText('Archived')).not.toBeInTheDocument();

    const archived = await rowOf('DB101');
    expect(within(archived).getByText('Archived')).toBeInTheDocument();
    expect(within(archived).queryByRole('button', { name: 'Archive' })).not.toBeInTheDocument();
  });

  it('links each course to its syllabus page', async () => {
    answer();
    renderWithProviders(<CoursesPage />, { route: '/admin/courses' });

    expect(within(await rowOf('SE101')).getByRole('link', { name: 'Syllabus' })).toHaveAttribute(
      'href',
      '/admin/courses/course-se101/syllabus',
    );
  });

  it('sends the search text to GET /courses', async () => {
    answer();
    renderWithProviders(<CoursesPage />, { route: '/admin/courses' });

    fireEvent.change(await screen.findByLabelText('Search courses'), { target: { value: 'DB' } });
    await waitFor(() =>
      expect(http.get).toHaveBeenCalledWith(expect.stringMatching(/^\/courses\?search=DB/)),
    );
  });

  it.each([
    ['Code', { code: '' }],
    ['Code', { code: '   ' }],
    ['Code', { code: 'SE 102' }],
    ['Title', { title: '' }],
    ['Credits', { credits: '' }],
    ['Credits', { credits: '0' }],
    ['Credits', { credits: '21' }],
    ['Credits', { credits: '2.5' }],
    ['Department', { departmentId: '' }],
  ])('marks the field %s and sends nothing for %o', async (field, change) => {
    answer();
    renderWithProviders(<CoursesPage />, { route: '/admin/courses' });

    const dialog = await openNewCourse();
    await fillCourse(dialog, change);
    submit(dialog, 'Create');

    expect(within(dialog).getByLabelText(field)).toHaveAttribute('aria-invalid', 'true');
    expect(http.post).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: 'New course' })).toBeInTheDocument();
  });

  it('sends a valid form with POST /courses and closes the dialog', async () => {
    answer();
    vi.mocked(http.post).mockResolvedValue({
      data: course({ id: 'course-se102', code: 'SE102', title: 'Software Testing' }),
    } as never);
    renderWithProviders(<CoursesPage />, { route: '/admin/courses' });

    const dialog = await openNewCourse();
    await fillCourse(dialog, { code: ' SE102 ' });
    submit(dialog, 'Create');

    await waitFor(() =>
      expect(http.post).toHaveBeenCalledWith('/courses', {
        code: 'SE102',
        title: 'Software Testing',
        credits: 3,
        departmentId: 'dept-se',
      }),
    );
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'New course' })).not.toBeInTheDocument(),
    );
  });

  it('shows the message of a 409 uq_courses_code in the dialog, which stays open', async () => {
    answer();
    vi.mocked(http.post).mockRejectedValue(
      new ApiError(409, 'uq_courses_code', 'This course code is already used.'),
    );
    renderWithProviders(<CoursesPage />, { route: '/admin/courses' });

    const dialog = await openNewCourse();
    await fillCourse(dialog, { code: 'SE101', title: 'Copy' });
    submit(dialog, 'Create');

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'This course code is already used.',
    );
    expect(screen.getByRole('dialog', { name: 'New course' })).toBeInTheDocument();
  });

  it('edits a course with PATCH /courses/:id', async () => {
    answer();
    vi.mocked(http.patch).mockResolvedValue({ data: se101 } as never);
    renderWithProviders(<CoursesPage />, { route: '/admin/courses' });

    fireEvent.click(within(await rowOf('SE101')).getByRole('button', { name: 'Edit' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit course' });
    expect(within(dialog).getByLabelText('Code')).toHaveValue('SE101');
    fireEvent.change(within(dialog).getByLabelText('Title'), {
      target: { value: 'Software Engineering and QA' },
    });
    await within(dialog).findByRole('option', { name: 'SE — Software Engineering Department' });
    submit(dialog, 'Save');

    await waitFor(() =>
      expect(http.patch).toHaveBeenCalledWith('/courses/course-se101', {
        code: 'SE101',
        title: 'Software Engineering and QA',
        credits: 3,
        departmentId: 'dept-se',
      }),
    );
  });

  it('archives a course only after the confirmation', async () => {
    answer();
    vi.mocked(http.post).mockResolvedValue({
      data: { ...se101, archivedAt: '2026-11-22T00:00:00.000Z' },
    } as never);
    renderWithProviders(<CoursesPage />, { route: '/admin/courses' });

    fireEvent.click(within(await rowOf('SE101')).getByRole('button', { name: 'Archive' }));
    const dialog = screen.getByRole('dialog', { name: 'Archive this course?' });
    expect(http.post).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Archive' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/courses/course-se101/archive'));
  });

  it('deletes a course only after the confirmation', async () => {
    answer();
    vi.mocked(http.delete).mockResolvedValue({ data: undefined } as never);
    renderWithProviders(<CoursesPage />, { route: '/admin/courses' });

    const row = await rowOf('SE101');
    fireEvent.click(within(row).getByRole('button', { name: 'Delete' }));
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Delete this course?' })).getByRole('button', {
        name: 'Cancel',
      }),
    );
    expect(screen.queryByRole('dialog', { name: 'Delete this course?' })).not.toBeInTheDocument();
    expect(http.delete).not.toHaveBeenCalled();

    fireEvent.click(within(row).getByRole('button', { name: 'Delete' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete this course?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(http.delete).toHaveBeenCalledWith('/courses/course-se101'));
  });

  it('shows the message of a refused delete in the confirmation', async () => {
    answer();
    vi.mocked(http.delete).mockRejectedValue(
      new ApiError(
        409,
        'classes_course_id_fkey',
        'The course is in use and cannot be deleted. Archive it instead.',
      ),
    );
    renderWithProviders(<CoursesPage />, { route: '/admin/courses' });

    fireEvent.click(within(await rowOf('SE101')).getByRole('button', { name: 'Delete' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete this course?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'The course is in use and cannot be deleted. Archive it instead.',
    );
    expect(screen.getByRole('dialog', { name: 'Delete this course?' })).toBeInTheDocument();
  });

  it('shows not allowed when the server answers 403', async () => {
    answer(() =>
      Promise.reject(new ApiError(403, 'not_allowed', 'You are not allowed to do this.')),
    );
    renderWithProviders(<CoursesPage />, { route: '/admin/courses' });

    expect(await screen.findByText('Access Denied (403)')).toBeInTheDocument();
  });

  it('shows not allowed to a user who views the site as a lecturer', async () => {
    answer(undefined, { ...admin, roles: ['LECTURER'] });
    renderWithProviders(<CoursesPage />, { route: '/admin/courses' });

    expect(await screen.findByText('Access Denied (403)')).toBeInTheDocument();
  });
});
