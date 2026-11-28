import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { http } from '../../shared/api/http';
import type { CurrentUser } from '../../shared/api/session';
import { renderWithProviders } from '../../test/render';
import type { BankPermission, Question, QuestionBank, QuestionVersion } from './api';
import { QuestionPage } from './QuestionPage';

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

const lecturerOne = { id: 'user-l1', fullName: 'Lecturer One' };
const lecturerTwo = { id: 'user-l2', fullName: 'Lecturer Two' };

function session(person: { id: string; fullName: string }): CurrentUser {
  return {
    id: person.id,
    email: `${person.id}@lms.test`,
    fullName: person.fullName,
    roles: ['LECTURER'],
    mustChangePassword: false,
    hasLocalPassword: true,
    csrfToken: 'token',
  };
}

function bank(myPermission: BankPermission): QuestionBank {
  return {
    id: 'b1',
    name: 'SE101 question bank',
    description: null,
    course: { id: 'course-1', code: 'SE101', title: 'Software Engineering' },
    createdAt: '2026-11-20T03:00:00.000Z',
    myPermission,
  };
}

function version(change: Partial<QuestionVersion>): QuestionVersion {
  return {
    id: 'v1',
    versionNo: 1,
    status: 'draft',
    questionType: 'single_choice',
    prompt: 'Which UML diagram shows the order of messages between objects?',
    feedback: null,
    options: [
      { id: 'o1', position: 1, content: 'Sequence diagram', isCorrect: true },
      { id: 'o2', position: 2, content: 'Class diagram', isCorrect: false },
    ],
    acceptedAnswers: [],
    caseSensitive: false,
    normalizeWhitespace: true,
    author: lecturerTwo,
    createdAt: '2026-11-21T03:00:00.000Z',
    reviewer: null,
    reviewedAt: null,
    ...change,
  };
}

const approved = version({
  status: 'approved',
  reviewer: lecturerOne,
  reviewedAt: '2026-11-22T03:00:00.000Z',
});
const draft = version({ id: 'v2', versionNo: 2, prompt: 'Which UML diagram shows messages?' });

function question(versions: QuestionVersion[]): Question {
  return {
    id: 'q4',
    bankId: 'b1',
    topic: 'UML',
    questionType: versions[0].questionType,
    createdAt: '2026-11-21T03:00:00.000Z',
    archivedAt: null,
    versions,
  };
}

function answerGet(
  viewer: { id: string; fullName: string },
  permission: BankPermission,
  versions: QuestionVersion[],
): void {
  vi.mocked(http.get).mockImplementation((path: string) => {
    if (path === '/auth/me') {
      return Promise.resolve({ data: session(viewer) }) as never;
    }
    if (path === '/questions/q4') {
      return Promise.resolve({ data: question(versions) }) as never;
    }
    if (path === '/question-banks/b1') {
      return Promise.resolve({ data: bank(permission) }) as never;
    }
    return new Promise(() => undefined) as never;
  });
}

function renderPage(): void {
  renderWithProviders(
    <Routes>
      <Route path="/questions/:questionId" element={<QuestionPage />} />
    </Routes>,
    { route: '/questions/q4' },
  );
}

async function versionCard(no: number): Promise<HTMLElement> {
  return screen.findByRole('region', { name: `Version ${no}` });
}

describe('QuestionPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('AC-005-US3-01 shows "Approve" on a draft of another lecturer to a holder of manage', async () => {
    answerGet(lecturerOne, 'manage', [draft, approved]);
    vi.mocked(http.post).mockResolvedValue({
      data: { ...draft, status: 'approved', reviewer: lecturerOne },
    });
    renderPage();

    const card = await versionCard(2);
    fireEvent.click(await within(card).findByRole('button', { name: 'Approve' }));

    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/question-versions/v2/approve'));
    expect(
      within(await versionCard(1)).queryByRole('button', { name: 'Approve' }),
    ).not.toBeInTheDocument();
  });

  it('AC-005-US3-02 hides "Approve" from the author and shows the hint', async () => {
    answerGet(lecturerTwo, 'manage', [draft]);
    renderPage();

    const card = await versionCard(2);
    expect(
      await within(card).findByText(
        'Written by you: another lecturer with the manage permission must approve it.',
      ),
    ).toBeInTheDocument();
    expect(within(card).queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
  });

  it.each(['author', 'use'] as const)(
    'AC-005-US3-03 shows no "Approve" with the permission %s',
    async (permission) => {
      answerGet(lecturerOne, permission, [draft]);
      renderPage();

      const card = await versionCard(2);
      await screen.findByRole('link', { name: 'SE101 question bank' });
      expect(within(card).queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
    },
  );

  it('AC-005-US3-01 shows the reviewer and the review time of an approved version', async () => {
    answerGet(lecturerTwo, 'author', [approved]);
    renderPage();

    const card = await versionCard(1);
    expect(within(card).getByText('Approved')).toBeInTheDocument();
    expect(within(card).getByText(/Approved by Lecturer One · 2026-11-22/)).toBeInTheDocument();
  });

  it('AC-005-US2-08 hides "Edit (saves a new version)" with the permission use', async () => {
    answerGet(lecturerOne, 'use', [approved]);
    renderPage();

    await versionCard(1);
    await screen.findByRole('link', { name: 'SE101 question bank' });
    expect(
      screen.queryByRole('link', { name: 'Edit (saves a new version)' }),
    ).not.toBeInTheDocument();
  });

  it('AC-005-US2-08 offers "Edit (saves a new version)" with the permission author', async () => {
    answerGet(lecturerTwo, 'author', [approved]);
    renderPage();

    expect(await screen.findByRole('link', { name: 'Edit (saves a new version)' })).toHaveAttribute(
      'href',
      '/questions/q4/edit',
    );
  });

  it('AC-005-US3-07 marks every correct option of a multiple-answers version and shows the note', async () => {
    const multiple = version({
      id: 'v7',
      questionType: 'multiple_choice',
      prompt: 'Which of these are Scrum events?',
      options: [
        { id: 'o1', position: 1, content: 'Sprint planning', isCorrect: true },
        { id: 'o2', position: 2, content: 'Daily Scrum', isCorrect: true },
        { id: 'o3', position: 3, content: 'Code freeze', isCorrect: false },
      ],
    });
    answerGet(lecturerOne, 'manage', [multiple]);
    renderPage();

    const card = await versionCard(1);
    expect(screen.getByText(/Multiple answers/)).toBeInTheDocument();
    const options = within(card).getAllByRole('listitem');
    expect(options.map((o) => o.textContent)).toEqual([
      '1.Sprint planningCorrect',
      '2.Daily ScrumCorrect',
      '3.Code freeze',
    ]);
    expect(
      within(card).getByText('Full mark only when exactly the marked options are ticked.'),
    ).toBeInTheDocument();
    expect(await within(card).findByRole('button', { name: 'Approve' })).toBeInTheDocument();
  });
});
