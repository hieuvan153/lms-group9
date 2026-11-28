import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, http } from '../../shared/api/http';
import { renderWithProviders } from '../../test/render';
import type { BankGrant, GrantCandidate, QuestionBank } from './api';
import { BankGrantsDialog } from './BankGrantsDialog';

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

const bank: QuestionBank = {
  id: 'b1',
  name: 'SE101 exam questions',
  description: null,
  course: { id: 'course-1', code: 'SE101', title: 'Software Engineering' },
  createdAt: '2026-11-20T03:00:00.000Z',
  myPermission: null,
};

const admin = { id: 'user-a1', fullName: 'Admin One' };

const currentGrant: BankGrant = {
  id: 'g1',
  lecturer: { id: 'user-l2', fullName: 'Lecturer Two', staffCode: 'GV002', email: 'l2@lms.test' },
  permission: 'author',
  grantedBy: admin,
  grantedAt: '2026-11-21T03:00:00.000Z',
  revokedBy: null,
  revokedAt: null,
};

const pastGrant: BankGrant = {
  id: 'g0',
  lecturer: {
    id: 'user-l3',
    fullName: 'Lecturer Three',
    staffCode: 'GV003',
    email: 'l3@lms.test',
  },
  permission: 'use',
  grantedBy: admin,
  grantedAt: '2026-11-20T03:00:00.000Z',
  revokedBy: admin,
  revokedAt: '2026-11-20T05:00:00.000Z',
};

const lecturerThree: GrantCandidate = {
  id: 'user-l3',
  fullName: 'Lecturer Three',
  staffCode: 'GV003',
  email: 'l3@lms.test',
};

function answerGet(grants: BankGrant[]): void {
  vi.mocked(http.get).mockImplementation((path: string) => {
    if (path === '/question-banks/b1/grants') {
      return Promise.resolve({ data: grants }) as never;
    }
    if (path.startsWith('/question-banks/b1/grant-candidates?')) {
      return Promise.resolve({ data: [lecturerThree] }) as never;
    }
    return new Promise(() => undefined) as never;
  });
}

function renderDialog(): HTMLElement {
  renderWithProviders(<BankGrantsDialog bank={bank} onClose={vi.fn()} />);
  return screen.getByRole('dialog', { name: 'Access to SE101 exam questions' });
}

describe('BankGrantsDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // The server answers current grants first; the dialog must not rely on that order.
    answerGet([pastGrant, currentGrant]);
  });

  it('AC-005-US1-03 AC-005-US1-05 lists current grants before past ones, with who granted or revoked and when', async () => {
    renderDialog();

    const current = await screen.findByRole('region', { name: 'Current' });
    const past = screen.getByRole('region', { name: 'Past' });
    expect(current.compareDocumentPosition(past) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    expect(within(current).getByText('Lecturer Two')).toBeInTheDocument();
    expect(within(current).getByText(/Granted by Admin One/)).toBeInTheDocument();
    expect(within(current).queryByText('Lecturer Three')).not.toBeInTheDocument();

    expect(within(past).getByText('Lecturer Three')).toBeInTheDocument();
    expect(within(past).getByText(/Revoked by Admin One/)).toBeInTheDocument();
  });

  it('AC-005-US1-05 shows "Revoke" only on a current grant', async () => {
    renderDialog();

    const current = await screen.findByRole('region', { name: 'Current' });
    const past = screen.getByRole('region', { name: 'Past' });
    expect(within(current).getByRole('button', { name: 'Revoke' })).toBeInTheDocument();
    expect(within(past).queryByRole('button', { name: 'Revoke' })).not.toBeInTheDocument();
  });

  it('AC-005-US1-05 asks for confirmation before "Revoke" sends the request', async () => {
    vi.mocked(http.post).mockResolvedValue({
      data: { ...currentGrant, revokedBy: admin, revokedAt: '2026-11-22T03:00:00.000Z' },
    });
    renderDialog();

    const current = await screen.findByRole('region', { name: 'Current' });
    fireEvent.click(within(current).getByRole('button', { name: 'Revoke' }));

    expect(
      screen.getByText('Lecturer Two will lose access to this bank at once.'),
    ).toBeInTheDocument();
    expect(http.post).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Revoke access' }));
    await waitFor(() =>
      expect(http.post).toHaveBeenCalledWith('/question-banks/b1/grants/g1/revoke'),
    );
  });

  it('AC-005-US1-03 offers the permissions use, author and manage with one explaining line each', async () => {
    const dialog = renderDialog();

    const group = within(dialog).getByRole('radiogroup', { name: 'Permission' });
    for (const [label, line] of [
      ['Use', 'Read approved questions and select them into assessments.'],
      ['Author', 'Use, plus read every version and write questions.'],
      ['Manage', 'Author, plus approve versions and grant or revoke access to this bank.'],
    ]) {
      const radio = within(group).getByRole('radio', { name: label });
      expect(radio).toHaveAccessibleDescription(line);
    }
  });

  it('AC-005-US1-06 shows the message of a 409 answer to "Grant access" inside the dialog', async () => {
    vi.mocked(http.post).mockRejectedValue(
      new ApiError(
        409,
        'uq_question_bank_grants_active',
        'This lecturer already has a permission on the bank. Revoke it first.',
      ),
    );
    const dialog = renderDialog();

    fireEvent.change(within(dialog).getByRole('searchbox', { name: 'Search lecturer' }), {
      target: { value: 'Lecturer Three' },
    });
    const lecturer = within(dialog).getByRole('combobox', { name: 'Lecturer' });
    await within(dialog).findByRole('option', { name: 'Lecturer Three (GV003)' });
    fireEvent.change(lecturer, { target: { value: 'user-l3' } });
    fireEvent.click(within(dialog).getByRole('radio', { name: 'Manage' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Grant access' }));

    expect(
      await within(dialog).findByText(
        'This lecturer already has a permission on the bank. Revoke it first.',
      ),
    ).toBeInTheDocument();
    expect(http.post).toHaveBeenCalledWith('/question-banks/b1/grants', {
      lecturerId: 'user-l3',
      permission: 'manage',
    });
  });
});
