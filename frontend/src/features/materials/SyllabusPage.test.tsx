import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, http } from '../../shared/api/http';
import type { CurrentUser } from '../../shared/api/session';
import { renderWithProviders } from '../../test/render';
import type { Material, MaterialVersion } from './api';
import { SyllabusPage } from './SyllabusPage';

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

const version = (versionNo: number, fileName: string): MaterialVersion => ({
  id: `ver-${versionNo}`,
  versionNo,
  kind: 'file',
  fileName,
  mimeType: 'application/pdf',
  sizeBytes: 1024,
  externalUrl: null,
  changeNote: versionNo > 1 ? 'Updated dates' : null,
  createdBy: { id: 'user-a1', fullName: 'Admin One' },
  createdAt: '2026-11-0' + versionNo + 'T00:00:00.000Z',
});

const syllabus: Material = {
  id: 'mat-s',
  courseId: 'course-1',
  title: 'SE101 syllabus',
  category: 'syllabus',
  description: null,
  createdBy: { id: 'user-a1', fullName: 'Admin One' },
  createdAt: '2026-11-01T00:00:00.000Z',
  latestVersion: version(2, 'syllabus-v2.pdf'),
  versionCount: 2,
};
const lecture: Material = { ...syllabus, id: 'mat-l', title: 'Week 1 slides', category: 'lecture' };

function answer(materials: () => Promise<unknown>): void {
  vi.mocked(http.get).mockImplementation((path: string) => {
    if (path === '/auth/me') return Promise.resolve({ data: admin }) as never;
    if (path === '/courses/course-1/materials') return materials() as never;
    if (path === '/materials/mat-s') {
      return Promise.resolve({
        data: {
          ...syllabus,
          versions: [version(2, 'syllabus-v2.pdf'), version(1, 'syllabus.pdf')],
        },
      }) as never;
    }
    return Promise.resolve({ data: [] }) as never;
  });
}

function renderPage(): void {
  renderWithProviders(
    <Routes>
      <Route path="/admin/courses/:courseId/syllabus" element={<SyllabusPage />} />
    </Routes>,
    { route: '/admin/courses/course-1/syllabus' },
  );
}

describe('SyllabusPage', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
  });

  it('lists the syllabus materials of the course with their latest version', async () => {
    answer(() => Promise.resolve({ data: [syllabus, lecture] }));
    renderPage();
    expect(await screen.findByText('SE101 syllabus')).toBeInTheDocument();
    expect(screen.getByText(/v2 · syllabus-v2\.pdf/)).toBeInTheDocument();
    expect(screen.queryByText('Week 1 slides')).not.toBeInTheDocument();
  });

  it('shows every version with a link to its file', async () => {
    answer(() => Promise.resolve({ data: [syllabus] }));
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Versions' }));
    const first = await screen.findByRole('link', { name: /syllabus\.pdf/ });
    expect(first).toHaveAttribute('href', '/api/material-versions/ver-1/file');
    expect(screen.getByText('Updated dates')).toBeInTheDocument();
  });

  it('uploads a syllabus without a category choice', async () => {
    answer(() => Promise.resolve({ data: [] }));
    vi.mocked(http.upload).mockResolvedValue({ data: syllabus } as never);
    renderPage();
    expect(
      await screen.findByText('No syllabus has been uploaded for this course yet.'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Upload syllabus' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByLabelText('Category')).not.toBeInTheDocument();

    fireEvent.change(within(dialog).getByLabelText('Title'), { target: { value: 'New syllabus' } });
    const file = new File(['%PDF'], 'syllabus.pdf', { type: 'application/pdf' });
    fireEvent.change(dialog.querySelector('input[type="file"]')!, { target: { files: [file] } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Upload' }));

    await waitFor(() => expect(http.upload).toHaveBeenCalled());
    const [path, form] = vi.mocked(http.upload).mock.calls[0] as [string, FormData];
    expect(path).toBe('/courses/course-1/materials');
    expect(form.get('category')).toBe('syllabus');
    expect(form.get('title')).toBe('New syllabus');
  });

  it('shows not allowed when the server refuses the list', async () => {
    answer(() =>
      Promise.reject(new ApiError(403, 'not_allowed', 'You are not allowed to do this.')),
    );
    renderPage();
    expect(await screen.findByText('Access Denied (403)')).toBeInTheDocument();
  });
});
