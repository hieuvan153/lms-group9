import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setStoredRoleView } from '../../app/role-view';
import { http } from '../../shared/api/http';
import type { CurrentUser } from '../../shared/api/session';
import { renderWithProviders } from '../../test/render';
import type { ClassDetail, Enrollment, ImportSummary } from './api';
import { RosterPage } from './RosterPage';

vi.mock('../../shared/api/http', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../shared/api/http')>();
  return {
    ...actual,
    http: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn(), upload: vi.fn() },
  };
});

const admin: CurrentUser = {
  id: 'user-a1',
  email: 'admin@lms.test',
  fullName: 'Admin One',
  roles: ['ADMIN', 'STUDENT'],
  mustChangePassword: false,
  hasLocalPassword: true,
  csrfToken: 'token',
};

const classA: ClassDetail = {
  id: 'c1',
  classCode: 'SE101-A',
  status: 'active',
  course: { id: 'course-1', code: 'SE101', title: 'Software Engineering' },
  term: { id: 'term-1', code: '2026.1', name: 'Term 1' },
  myRole: null,
  readOnly: false,
  canManageRoster: true,
  responsibleLecturer: { id: 'user-l1', fullName: 'Lecturer One' },
  rosterDelegated: false,
};

const enrollment: Enrollment = {
  id: 'enr-1',
  classId: 'c1',
  student: { id: 'user-s1', studentCode: '20260001', fullName: 'Student One', email: 's1@lms.test' },
  status: 'active',
  statusSince: '2026-11-01T00:00:00.000Z',
  enrolledAt: '2026-11-01T00:00:00.000Z',
  endedAt: null,
};

/** Answers of the API by path; a path that is missing never answers (still loading). */
function answerGet(answers: Record<string, unknown>): void {
  vi.mocked(http.get).mockImplementation((path: string) => {
    const key = Object.keys(answers).find((k) => path === k || path.startsWith(`${k}?`));
    if (!key) {
      return new Promise(() => undefined);
    }
    return Promise.resolve({ data: answers[key], meta: { total: 1, page: 1, limit: 100 } }) as never;
  });
}

function renderRoster(): void {
  renderWithProviders(
    <Routes>
      <Route path="/classes/:classId/roster" element={<RosterPage />} />
    </Routes>,
    { route: '/classes/c1/roster' },
  );
}

describe('RosterPage', () => {
  beforeEach(() => {
    window.localStorage.clear();
    answerGet({
      '/auth/me': admin,
      '/classes/c1': classA,
      '/classes/c1/enrollments': [enrollment],
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('offers the Excel import but no manual enrollment of a single student', async () => {
    renderRoster();

    expect(await screen.findByRole('button', { name: /import from excel/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /add student/i })).not.toBeInTheDocument();
  });

  it('shows no import result before a file is imported', async () => {
    renderRoster();

    await screen.findByText('Student One');
    expect(screen.queryByRole('region', { name: /import from excel - result/i })).not.toBeInTheDocument();
  });

  it('shows the result the server returns for an imported file', async () => {
    const scrollIntoView = vi.fn();
    const originalScroll = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView');
    Object.defineProperty(Element.prototype, 'scrollIntoView', {
      configurable: true,
      value: scrollIntoView,
    });
    const summary: ImportSummary = {
      totalRows: 2,
      enrolled: 1,
      created: 1,
      skipped: 0,
      rejected: 1,
      details: [
        {
          row: 3,
          studentCode: '20260001',
          outcome: 'rejected',
          reason: 'email_mismatch',
          message: 'Row 3: the e-mail differs from the account of this student code.',
        },
      ],
    };
    try {
      vi.mocked(http.upload).mockResolvedValue({ data: summary });
      renderRoster();
      await screen.findByRole('button', { name: /import from excel/i });

      const file = new File(['x'], 'class-a.xlsx');
      fireEvent.change(screen.getByLabelText('Import from Excel file'), { target: { files: [file] } });

      const result = await screen.findByRole('region', { name: /import from excel - result/i });
      expect(result).toHaveTextContent('class-a.xlsx');
      expect(result).toHaveTextContent('Row 3: the e-mail differs from the account of this student code.');
      await waitFor(() =>
        expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' }),
      );
    } finally {
      if (originalScroll) Object.defineProperty(Element.prototype, 'scrollIntoView', originalScroll);
      else Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
    }
  });

  it('does not offer the import while the class is still loading', async () => {
    answerGet({ '/auth/me': admin, '/classes/c1/enrollments': [enrollment] });
    renderRoster();

    await screen.findByText('Student One');
    expect(screen.queryByRole('button', { name: /import from excel/i })).not.toBeInTheDocument();
  });

  it('shows "access denied" when the user switches the role view to Student', async () => {
    renderRoster();
    await screen.findByRole('button', { name: /import from excel/i });

    act(() => {
      setStoredRoleView('STUDENT');
    });

    expect(await screen.findByRole('heading', { name: /access denied/i })).toBeInTheDocument();
  });

  it('hides the roster import in a closed class while keeping "Change status" available', async () => {
    answerGet({
      '/auth/me': admin,
      '/classes/c1': { ...classA, status: 'closed', readOnly: true },
      '/classes/c1/enrollments': [enrollment],
    });
    renderRoster();

    await screen.findByText('Student One');
    expect(screen.queryByRole('button', { name: /import from excel/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /change status/i })).toBeInTheDocument();
  });
});
