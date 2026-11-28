import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, http } from '../../shared/api/http';
import { renderWithProviders } from '../../test/render';
import type { BankPermission, QuestionBank, QuestionSummary } from './api';
import { QuestionBankPage } from './QuestionBankPage';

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

function bank(myPermission: BankPermission | null): QuestionBank {
  return {
    id: 'b1',
    name: 'SE101 question bank',
    description: null,
    course: { id: 'course-1', code: 'SE101', title: 'Software Engineering' },
    createdAt: '2026-11-20T03:00:00.000Z',
    myPermission,
  };
}

const approvedQuestion: QuestionSummary = {
  id: 'q1',
  topic: 'Process models',
  questionType: 'single_choice',
  archivedAt: null,
  versionCount: 1,
  latestVersion: {
    id: 'v1',
    versionNo: 1,
    status: 'approved',
    promptPreview: 'Which process model delivers the system in a series of increments?',
  },
  latestApprovedVersion: {
    id: 'v1',
    versionNo: 1,
    promptPreview: 'Which process model delivers the system in a series of increments?',
  },
};

const draftQuestion: QuestionSummary = {
  id: 'q4',
  topic: 'UML',
  questionType: 'true_false',
  archivedAt: null,
  versionCount: 2,
  latestVersion: {
    id: 'v4b',
    versionNo: 2,
    status: 'draft',
    promptPreview: 'Which UML diagram shows the order of messages between objects?',
  },
  latestApprovedVersion: null,
};

function answerGet(
  myPermission: BankPermission | null,
  questions: () => Promise<unknown> = () =>
    Promise.resolve({
      data: [draftQuestion, approvedQuestion],
      meta: { total: 2, page: 1, limit: 100 },
    }),
): void {
  vi.mocked(http.get).mockImplementation((path: string) => {
    if (path === '/question-banks/b1') {
      return Promise.resolve({ data: bank(myPermission) }) as never;
    }
    if (path.startsWith('/question-banks/b1/questions')) {
      return questions() as never;
    }
    if (path === '/question-banks/b1/grants') {
      return Promise.resolve({ data: [] }) as never;
    }
    return new Promise(() => undefined) as never;
  });
}

function renderPage(): void {
  renderWithProviders(
    <Routes>
      <Route path="/question-banks/:bankId" element={<QuestionBankPage />} />
    </Routes>,
    { route: '/question-banks/b1' },
  );
}

async function rowOf(topic: string): Promise<HTMLElement> {
  return (await screen.findByText(topic)).closest('tr')!;
}

describe('QuestionBankPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each(['author', 'manage'] as const)(
    'AC-005-US2-08 shows "New question" with the permission %s',
    async (permission) => {
      answerGet(permission);
      renderPage();

      expect(await screen.findByRole('link', { name: 'New question' })).toHaveAttribute(
        'href',
        '/question-banks/b1/questions/new',
      );
    },
  );

  it('AC-005-US2-08 hides "New question" with the permission use', async () => {
    answerGet('use');
    renderPage();

    await rowOf('Process models');
    expect(screen.queryByRole('link', { name: 'New question' })).not.toBeInTheDocument();
  });

  it('AC-005-US2-01 shows the newest version of each question with its state label', async () => {
    answerGet('author');
    renderPage();

    const draftRow = await rowOf('UML');
    expect(within(draftRow).getByText('Version 2')).toBeInTheDocument();
    expect(within(draftRow).getByText('Draft')).toBeInTheDocument();
    expect(within(draftRow).getByText('True/false')).toBeInTheDocument();

    const approvedRow = await rowOf('Process models');
    expect(within(approvedRow).getByText('Approved')).toBeInTheDocument();
    expect(within(approvedRow).getByText('Single choice')).toBeInTheDocument();
  });

  it('AC-005-US3-05 asks for questions with an approved version when "Available for assessments" is ticked', async () => {
    answerGet('manage');
    renderPage();

    await rowOf('Process models');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Available for assessments' }));

    await waitFor(() =>
      expect(http.get).toHaveBeenCalledWith(expect.stringMatching(/hasApproved=true/)),
    );
  });

  it('AC-005-US1-11 shows "Access" to a holder of manage and opens the grant dialog', async () => {
    answerGet('manage');
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Access' }));
    expect(
      screen.getByRole('dialog', { name: 'Access to SE101 question bank' }),
    ).toBeInTheDocument();
  });

  it('AC-005-US1-11 shows no "Access" with the permission author', async () => {
    answerGet('author');
    renderPage();

    await rowOf('Process models');
    expect(screen.queryByRole('button', { name: 'Access' })).not.toBeInTheDocument();
  });

  it('AC-005-US1-04 AC-005-US1-09 answers "Not allowed" when the question list is refused', async () => {
    answerGet(null, () => Promise.reject(new ApiError(403, 'not_allowed', 'Not allowed.')));
    renderPage();

    expect(await screen.findByText('Access Denied (403)')).toBeInTheDocument();
  });

  it('AC-005-US2-12 offers "Multiple answers" in the type filter and names the type in the list', async () => {
    const multiple: QuestionSummary = {
      ...draftQuestion,
      id: 'q7',
      topic: 'Scrum events',
      questionType: 'multiple_choice',
    };
    answerGet('author', () =>
      Promise.resolve({ data: [multiple], meta: { total: 1, page: 1, limit: 100 } }),
    );
    renderPage();

    const row = await rowOf('Scrum events');
    expect(within(row).getByText('Multiple answers')).toBeInTheDocument();

    const filter = screen.getByRole('combobox', { name: 'Type' });
    fireEvent.change(filter, { target: { value: 'multiple_choice' } });
    await waitFor(() =>
      expect(http.get).toHaveBeenCalledWith(expect.stringMatching(/type=multiple_choice/)),
    );
  });
});
