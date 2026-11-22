import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, http } from '../../shared/api/http';
import type { CurrentUser } from '../../shared/api/session';
import { renderWithProviders } from '../../test/render';
import { TermsPage } from './TermsPage';
import type { Term } from './api';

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

const term1: Term = {
  id: 'term-2026-1',
  code: '2026-1',
  name: 'Semester 1',
  startDate: '2026-09-01',
  endDate: '2027-01-15',
};

function answer(
  list: () => Promise<unknown> = () =>
    Promise.resolve({ data: [term1], meta: { total: 1, page: 1, limit: 100 } }),
  user: CurrentUser = admin,
): void {
  vi.mocked(http.get).mockImplementation((path: string) => {
    if (path === '/auth/me') return Promise.resolve({ data: user }) as never;
    if (path.startsWith('/terms')) return list() as never;
    return Promise.resolve({ data: [] }) as never;
  });
}

async function rowOf(code: string): Promise<HTMLElement> {
  return (await screen.findByText(code)).closest('tr')!;
}

async function openNewTerm(): Promise<HTMLElement> {
  fireEvent.click(await screen.findByRole('button', { name: 'New term' }));
  return screen.getByRole('dialog', { name: 'New term' });
}

interface TermValues {
  code: string;
  name: string;
  startDate: string;
  endDate: string;
}

function fillTerm(dialog: HTMLElement, change: Partial<TermValues> = {}): void {
  const values: TermValues = {
    code: '2026-2',
    name: 'Semester 2',
    startDate: '2027-02-01',
    endDate: '2027-06-30',
    ...change,
  };
  fireEvent.change(within(dialog).getByLabelText('Code'), { target: { value: values.code } });
  fireEvent.change(within(dialog).getByLabelText('Name'), { target: { value: values.name } });
  fireEvent.change(within(dialog).getByLabelText('Start date'), {
    target: { value: values.startDate },
  });
  fireEvent.change(within(dialog).getByLabelText('End date'), {
    target: { value: values.endDate },
  });
}

function submit(dialog: HTMLElement, label: string): void {
  fireEvent.click(within(dialog).getByRole('button', { name: label }));
}

describe('TermsPage', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
  });

  it('lists code, name, start and end date as given', async () => {
    answer();
    renderWithProviders(<TermsPage />, { route: '/admin/terms' });

    const row = await rowOf('2026-1');
    expect(within(row).getByText('Semester 1')).toBeInTheDocument();
    expect(within(row).getByText('2026-09-01')).toBeInTheDocument();
    expect(within(row).getByText('2027-01-15')).toBeInTheDocument();
  });

  it.each([
    ['before', '2027-01-31'],
    ['equal to', '2027-02-01'],
  ])('refuses an end date %s the start date and sends nothing', async (_case, endDate) => {
    answer();
    renderWithProviders(<TermsPage />, { route: '/admin/terms' });

    const dialog = await openNewTerm();
    fillTerm(dialog, { startDate: '2027-02-01', endDate });
    submit(dialog, 'Create');

    expect(
      within(dialog).getByText('The end date must be after the start date.'),
    ).toBeInTheDocument();
    expect(within(dialog).getByLabelText('End date')).toHaveAttribute('aria-invalid', 'true');
    expect(http.post).not.toHaveBeenCalled();
  });

  it.each([
    ['Code', { code: '' }],
    ['Code', { code: '2026 2' }],
    ['Name', { name: '  ' }],
    ['Start date', { startDate: '' }],
    ['End date', { endDate: '' }],
  ])('marks the field %s and sends nothing for %o', async (field, change) => {
    answer();
    renderWithProviders(<TermsPage />, { route: '/admin/terms' });

    const dialog = await openNewTerm();
    fillTerm(dialog, change);
    submit(dialog, 'Create');

    expect(within(dialog).getByLabelText(field)).toHaveAttribute('aria-invalid', 'true');
    expect(http.post).not.toHaveBeenCalled();
  });

  it('sends a valid form with POST /terms and closes the dialog', async () => {
    answer();
    vi.mocked(http.post).mockResolvedValue({
      data: { ...term1, id: 'term-2026-2', code: '2026-2' },
    } as never);
    renderWithProviders(<TermsPage />, { route: '/admin/terms' });

    const dialog = await openNewTerm();
    fillTerm(dialog);
    submit(dialog, 'Create');

    await waitFor(() =>
      expect(http.post).toHaveBeenCalledWith('/terms', {
        code: '2026-2',
        name: 'Semester 2',
        startDate: '2027-02-01',
        endDate: '2027-06-30',
      }),
    );
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'New term' })).not.toBeInTheDocument(),
    );
  });

  it('shows the message of a 409 answer in the dialog, which stays open', async () => {
    answer();
    vi.mocked(http.post).mockRejectedValue(
      new ApiError(409, 'uq_academic_terms_code', 'This term code is already used.'),
    );
    renderWithProviders(<TermsPage />, { route: '/admin/terms' });

    const dialog = await openNewTerm();
    fillTerm(dialog, { code: '2026-1' });
    submit(dialog, 'Create');

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'This term code is already used.',
    );
    expect(screen.getByRole('dialog', { name: 'New term' })).toBeInTheDocument();
  });

  it('edits a term with PATCH /terms/:id', async () => {
    answer();
    vi.mocked(http.patch).mockResolvedValue({ data: term1 } as never);
    renderWithProviders(<TermsPage />, { route: '/admin/terms' });

    fireEvent.click(within(await rowOf('2026-1')).getByRole('button', { name: 'Edit' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit term' });
    expect(within(dialog).getByLabelText('Start date')).toHaveValue('2026-09-01');
    fireEvent.change(within(dialog).getByLabelText('Name'), {
      target: { value: 'First semester' },
    });
    submit(dialog, 'Save');

    await waitFor(() =>
      expect(http.patch).toHaveBeenCalledWith('/terms/term-2026-1', {
        code: '2026-1',
        name: 'First semester',
        startDate: '2026-09-01',
        endDate: '2027-01-15',
      }),
    );
  });

  it('deletes a term only after the confirmation and shows a refusal there', async () => {
    answer();
    vi.mocked(http.delete).mockRejectedValue(
      new ApiError(409, 'classes_term_id_fkey', 'The term has classes and cannot be deleted.'),
    );
    renderWithProviders(<TermsPage />, { route: '/admin/terms' });

    fireEvent.click(within(await rowOf('2026-1')).getByRole('button', { name: 'Delete' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete this term?' });
    expect(http.delete).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(http.delete).toHaveBeenCalledWith('/terms/term-2026-1'));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'The term has classes and cannot be deleted.',
    );
  });

  it('shows not allowed when the server answers 403', async () => {
    answer(() =>
      Promise.reject(new ApiError(403, 'not_allowed', 'You are not allowed to do this.')),
    );
    renderWithProviders(<TermsPage />, { route: '/admin/terms' });

    expect(await screen.findByText('Access Denied (403)')).toBeInTheDocument();
  });

  it('shows not allowed to a user who views the site as a student', async () => {
    answer(undefined, { ...admin, roles: ['STUDENT'] });
    renderWithProviders(<TermsPage />, { route: '/admin/terms' });

    expect(await screen.findByText('Access Denied (403)')).toBeInTheDocument();
  });
});
