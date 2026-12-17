import { fireEvent, screen, waitFor } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, http } from '../../shared/api/http';
import { renderWithProviders } from '../../test/render';
import type { BankPermission, Question, QuestionBank, QuestionVersion } from './api';
import { QuestionEditorPage } from './QuestionEditorPage';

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

function version(id: string, versionNo: number, prompt: string): QuestionVersion {
  return {
    id,
    versionNo,
    status: 'draft',
    questionType: 'true_false',
    prompt,
    feedback: null,
    options: [
      { id: `${id}-t`, position: 1, content: 'True', isCorrect: false },
      { id: `${id}-f`, position: 2, content: 'False', isCorrect: true },
    ],
    acceptedAnswers: [],
    caseSensitive: false,
    normalizeWhitespace: true,
    author: { id: 'user-l2', fullName: 'Lecturer Two' },
    createdAt: '2026-11-21T03:00:00.000Z',
    reviewer: null,
    reviewedAt: null,
  };
}

function question(versions: QuestionVersion[]): Question {
  return {
    id: 'q4',
    bankId: 'b1',
    topic: 'Testing',
    questionType: 'true_false',
    createdAt: '2026-11-21T03:00:00.000Z',
    archivedAt: null,
    versions,
  };
}

const CONFLICT = 'Another version of this question was just saved. Reload and try again.';

describe('QuestionEditorPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('AC-005-US2-10 shows the refusal of a concurrent save, says that "Reload" replaces the edits, and reloads the newest version', async () => {
    const v1 = version('v1', 1, 'A unit test checks the whole system.');
    const v2 = version('v2', 2, 'A unit test checks one unit in isolation.');
    let reads = 0;
    vi.mocked(http.get).mockImplementation((path: string) => {
      if (path === '/questions/q4') {
        reads += 1;
        return Promise.resolve({ data: question(reads === 1 ? [v1] : [v2, v1]) }) as never;
      }
      if (path === '/question-banks/b1') {
        return Promise.resolve({ data: bank('author') }) as never;
      }
      return new Promise(() => undefined) as never;
    });
    vi.mocked(http.post).mockRejectedValue(new ApiError(409, 'uq_question_versions_no', CONFLICT));
    renderWithProviders(
      <Routes>
        <Route path="/questions/:questionId/edit" element={<QuestionEditorPage />} />
      </Routes>,
      { route: '/questions/q4/edit' },
    );

    const prompt = await screen.findByRole('textbox', { name: 'Prompt' });
    fireEvent.change(prompt, { target: { value: 'My own edit' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save new version' }));

    expect(await screen.findByText(CONFLICT)).toBeInTheDocument();
    expect(
      screen.getByText('Reload shows the newest version and replaces the changes you made here.'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));

    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: 'Prompt' })).toHaveValue(
        'A unit test checks one unit in isolation.',
      ),
    );
    expect(reads).toBe(2);
    expect(screen.queryByText(CONFLICT)).not.toBeInTheDocument();
  });

  it('AC-005-US2-08 shows no editor to a lecturer with the permission use, also while the bank loads', async () => {
    let answerBank: (value: unknown) => void = () => undefined;
    vi.mocked(http.get).mockImplementation((path: string) => {
      if (path === '/question-banks/b1') {
        return new Promise((resolve) => {
          answerBank = resolve;
        }) as never;
      }
      return new Promise(() => undefined) as never;
    });
    renderWithProviders(
      <Routes>
        <Route path="/question-banks/:bankId/questions/new" element={<QuestionEditorPage />} />
      </Routes>,
      { route: '/question-banks/b1/questions/new' },
    );

    expect(await screen.findByText('Loading question bank...')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save question' })).not.toBeInTheDocument();

    answerBank({ data: bank('use') });

    expect(await screen.findByText('Access Denied (403)')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save question' })).not.toBeInTheDocument();
  });

  it('AC-005-US5-03 shows the 409 question_archived refusal message in the form without the Reload action', async () => {
    const archivedMsg = 'This question is archived. It takes no new version and no approval.';
    const v1 = version('v1', 1, 'A unit test checks one unit in isolation.');
    vi.mocked(http.get).mockImplementation((path: string) => {
      if (path === '/questions/q4') {
        return Promise.resolve({ data: question([v1]) }) as never;
      }
      if (path === '/question-banks/b1') {
        return Promise.resolve({ data: bank('author') }) as never;
      }
      return new Promise(() => undefined) as never;
    });
    vi.mocked(http.post).mockRejectedValue(new ApiError(409, 'question_archived', archivedMsg));
    renderWithProviders(
      <Routes>
        <Route path="/questions/:questionId/edit" element={<QuestionEditorPage />} />
      </Routes>,
      { route: '/questions/q4/edit' },
    );

    const prompt = await screen.findByRole('textbox', { name: 'Prompt' });
    fireEvent.change(prompt, { target: { value: 'Edited prompt' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save new version' }));

    expect(await screen.findByText(archivedMsg)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reload' })).not.toBeInTheDocument();
  });
});
