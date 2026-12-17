import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, http } from '../../shared/api/http';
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

function question(versions: QuestionVersion[], archivedAt: string | null = null): Question {
  return {
    id: 'q4',
    bankId: 'b1',
    topic: 'UML',
    questionType: versions[0].questionType,
    createdAt: '2026-11-21T03:00:00.000Z',
    archivedAt,
    versions,
  };
}

function answerGet(
  viewer: { id: string; fullName: string },
  permission: BankPermission,
  versions: QuestionVersion[],
  archivedAt: string | null = null,
): void {
  vi.mocked(http.get).mockImplementation((path: string) => {
    if (path === '/auth/me') {
      return Promise.resolve({ data: session(viewer) }) as never;
    }
    if (path === '/questions/q4') {
      return Promise.resolve({ data: question(versions, archivedAt) }) as never;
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

  it('AC-005-US4-01 shows "Retire" only on approved versions for manage and asks for confirmation before sending', async () => {
    const retired = version({
      id: 'v0',
      versionNo: 1,
      status: 'retired',
      reviewer: lecturerOne,
      reviewedAt: '2026-11-21T05:00:00.000Z',
    });
    const approvedV2 = version({
      id: 'v2-app',
      versionNo: 2,
      status: 'approved',
      reviewer: lecturerOne,
      reviewedAt: '2026-11-22T03:00:00.000Z',
    });
    const draftV3 = version({ id: 'v3-draft', versionNo: 3, status: 'draft' });

    answerGet(lecturerOne, 'manage', [draftV3, approvedV2, retired]);
    vi.mocked(http.post).mockResolvedValue({
      data: { ...approvedV2, status: 'retired' },
    });
    renderPage();

    const approvedCard = await versionCard(2);
    const draftCard = await versionCard(3);
    const retiredCard = await versionCard(1);

    const retireBtn = await within(approvedCard).findByRole('button', { name: 'Retire' });
    expect(within(draftCard).queryByRole('button', { name: 'Retire' })).not.toBeInTheDocument();
    expect(within(retiredCard).queryByRole('button', { name: 'Retire' })).not.toBeInTheDocument();

    fireEvent.click(retireBtn);
    expect(http.post).not.toHaveBeenCalled();

    const dialog = screen.getByRole('dialog', { name: 'Retire version' });
    expect(dialog).toHaveTextContent(
      'A retired version can no longer be selected for new assessments. Assessments that already use it are not changed.',
    );

    fireEvent.click(within(dialog).getByRole('button', { name: 'Retire' }));
    await waitFor(() =>
      expect(http.post).toHaveBeenCalledWith('/question-versions/v2-app/retire'),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it.each(['author', 'use'] as const)(
    'AC-005-US4-04 hides "Retire" with the permission %s',
    async (permission) => {
      answerGet(lecturerOne, permission, [approved]);
      renderPage();

      const card = await versionCard(1);
      await screen.findByRole('link', { name: 'SE101 question bank' });
      expect(within(card).queryByRole('button', { name: 'Retire' })).not.toBeInTheDocument();
    },
  );

  it.each(['author', 'manage'] as const)(
    'AC-005-US5-01 shows "Archive" with the permission %s and asks for confirmation before sending',
    async (permission) => {
      answerGet(lecturerOne, permission, [approved]);
      vi.mocked(http.post).mockResolvedValue({
        data: question([approved], '2026-12-10T03:00:00.000Z'),
      });
      renderPage();

      fireEvent.click(await screen.findByRole('button', { name: 'Archive' }));
      expect(http.post).not.toHaveBeenCalled();

      const dialog = screen.getByRole('dialog', { name: 'Archive question' });
      expect(dialog).toHaveTextContent(
        'This question will no longer be listed or offered for new assessments. Assessments that already use it are not changed. This cannot be undone.',
      );

      fireEvent.click(within(dialog).getByRole('button', { name: 'Archive' }));
      await waitFor(() => expect(http.post).toHaveBeenCalledWith('/questions/q4/archive'));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    },
  );

  it('AC-005-US5-05 hides "Archive" with the permission use', async () => {
    answerGet(lecturerOne, 'use', [approved]);
    renderPage();

    await versionCard(1);
    await screen.findByRole('link', { name: 'SE101 question bank' });
    expect(screen.queryByRole('button', { name: 'Archive' })).not.toBeInTheDocument();
  });

  it('AC-005-US5-03 shows "Archived" with the time and hides "Edit", "Approve" and "Archive" for an archived question', async () => {
    answerGet(lecturerOne, 'manage', [draft, approved], '2026-12-10T03:00:00.000Z');
    renderPage();

    await versionCard(2);
    await screen.findByRole('link', { name: 'SE101 question bank' });

    expect(screen.getByText('Archived')).toBeInTheDocument();
    expect(screen.getByText(/2026-12-10/)).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Edit (saves a new version)' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Archive' })).not.toBeInTheDocument();
  });

  it('AC-005-US4-01 keeps the retire dialog open and shows a 409 refusal message inside it', async () => {
    const refusal = 'This version is not in the right state for this action.';
    answerGet(lecturerOne, 'manage', [approved]);
    vi.mocked(http.post).mockRejectedValue(
      new ApiError(409, 'question_versions_status_transition', refusal),
    );
    renderPage();

    const card = await versionCard(1);
    fireEvent.click(await within(card).findByRole('button', { name: 'Retire' }));
    const dialog = screen.getByRole('dialog', { name: 'Retire version' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Retire' }));

    expect(await within(dialog).findByText(refusal)).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Retire version' })).toBeInTheDocument();
  });
});
