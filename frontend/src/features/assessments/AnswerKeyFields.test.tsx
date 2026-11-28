import { fireEvent, screen, waitFor } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { http } from '../../shared/api/http';
import { renderWithProviders } from '../../test/render';
import type { Question, QuestionBank, QuestionVersion } from './api';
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

const bank: QuestionBank = {
  id: 'b1',
  name: 'SE101 question bank',
  description: null,
  course: { id: 'course-1', code: 'SE101', title: 'Software Engineering' },
  createdAt: '2026-11-20T03:00:00.000Z',
  myPermission: 'author',
};

const created: Question = {
  id: 'q9',
  bankId: 'b1',
  topic: null,
  questionType: 'single_choice',
  createdAt: '2026-11-28T03:00:00.000Z',
  archivedAt: null,
  versions: [],
};

const PROMPT = 'Which role owns the sprint backlog?';

function renderNewQuestion(): void {
  renderWithProviders(
    <Routes>
      <Route path="/question-banks/:bankId/questions/new" element={<QuestionEditorPage />} />
      <Route path="/questions/:questionId" element={<div>Question page</div>} />
    </Routes>,
    { route: '/question-banks/b1/questions/new' },
  );
}

function renderEditQuestion(): void {
  renderWithProviders(
    <Routes>
      <Route path="/questions/:questionId/edit" element={<QuestionEditorPage />} />
    </Routes>,
    { route: '/questions/q7/edit' },
  );
}

const multipleVersion: QuestionVersion = {
  id: 'v7',
  versionNo: 1,
  status: 'draft',
  questionType: 'multiple_choice',
  prompt: 'Which of these are Scrum events?',
  feedback: null,
  options: [
    { id: 'o1', position: 1, content: 'Sprint planning', isCorrect: true },
    { id: 'o2', position: 2, content: 'Daily Scrum', isCorrect: true },
    { id: 'o3', position: 3, content: 'Code freeze', isCorrect: false },
  ],
  acceptedAnswers: [],
  caseSensitive: false,
  normalizeWhitespace: true,
  author: { id: 'user-l2', fullName: 'Lecturer Two' },
  createdAt: '2026-11-28T03:00:00.000Z',
  reviewer: null,
  reviewedAt: null,
};

async function chooseType(label: string): Promise<void> {
  const select = await screen.findByRole('combobox', { name: 'Type' });
  const option = screen.getByRole<HTMLOptionElement>('option', { name: label });
  fireEvent.change(select, { target: { value: option.value } });
}

function type(name: string, value: string): void {
  fireEvent.change(screen.getByRole('textbox', { name }), { target: { value } });
}

function save(): void {
  fireEvent.click(screen.getByRole('button', { name: 'Save question' }));
}

async function expectRefused(message: string): Promise<void> {
  expect(await screen.findByText(message)).toBeInTheDocument();
  expect(http.post).not.toHaveBeenCalled();
}

describe('AnswerKeyFields (in the question editor)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(http.get).mockImplementation((path: string) => {
      if (path === '/question-banks/b1') {
        return Promise.resolve({ data: bank }) as never;
      }
      return new Promise(() => undefined) as never;
    });
    vi.mocked(http.post).mockResolvedValue({ data: created });
  });

  describe('single choice', () => {
    it('AC-005-US2-02 refuses fewer than two options without sending a request', async () => {
      renderNewQuestion();
      await chooseType('Single choice');
      type('Prompt', PROMPT);
      type('Option 1', 'Developers');
      fireEvent.click(screen.getByRole('radio', { name: 'Option 1 is correct' }));
      fireEvent.click(screen.getByRole('button', { name: 'Remove option 2' }));
      save();

      await expectRefused('Add at least two options.');
    });

    it('AC-005-US2-02 refuses a key without a correct option without sending a request', async () => {
      renderNewQuestion();
      await chooseType('Single choice');
      type('Prompt', PROMPT);
      type('Option 1', 'Developers');
      type('Option 2', 'Scrum Master');
      save();

      await expectRefused('Mark exactly one option as correct.');
    });

    it('AC-005-US2-02 refuses an option without text without sending a request', async () => {
      renderNewQuestion();
      await chooseType('Single choice');
      type('Prompt', PROMPT);
      type('Option 1', 'Developers');
      fireEvent.click(screen.getByRole('radio', { name: 'Option 1 is correct' }));
      save();

      await expectRefused('Enter the text of the option.');
    });

    it('AC-005-US2-01 sends a valid single-choice key and shows no message', async () => {
      renderNewQuestion();
      await chooseType('Single choice');
      type('Prompt', PROMPT);
      type('Option 1', 'Developers');
      type('Option 2', 'Scrum Master');
      fireEvent.click(screen.getByRole('radio', { name: 'Option 1 is correct' }));
      save();

      expect(await screen.findByText('Question page')).toBeInTheDocument();
      expect(http.post).toHaveBeenCalledWith('/question-banks/b1/questions', {
        questionType: 'single_choice',
        prompt: PROMPT,
        options: [
          { content: 'Developers', isCorrect: true },
          { content: 'Scrum Master', isCorrect: false },
        ],
      });
    });
  });

  describe('true/false', () => {
    it('AC-005-US2-03 asks to choose one of the two answers without sending a request', async () => {
      renderNewQuestion();
      await chooseType('True/false');
      type('Prompt', 'A sprint can be extended when work is not finished.');
      save();

      await expectRefused('Choose the correct answer.');
    });

    it('AC-005-US2-03 sends a valid true/false key and shows no message', async () => {
      renderNewQuestion();
      await chooseType('True/false');
      type('Prompt', 'A sprint can be extended when work is not finished.');
      fireEvent.click(screen.getByRole('radio', { name: 'False' }));
      save();

      await waitFor(() =>
        expect(http.post).toHaveBeenCalledWith('/question-banks/b1/questions', {
          questionType: 'true_false',
          prompt: 'A sprint can be extended when work is not finished.',
          correctAnswer: false,
        }),
      );
      expect(screen.queryByText('Choose the correct answer.')).not.toBeInTheDocument();
    });
  });

  describe('fill in the blank', () => {
    it('AC-005-US2-05 refuses a key without an accepted answer without sending a request', async () => {
      renderNewQuestion();
      await chooseType('Fill in the blank');
      type('Prompt', 'The list of work for one sprint is the sprint ____.');
      save();

      await expectRefused('Add at least one accepted answer.');
    });

    it('AC-005-US2-05 refuses the same accepted answer twice without sending a request', async () => {
      renderNewQuestion();
      await chooseType('Fill in the blank');
      type('Prompt', 'The list of work for one sprint is the sprint ____.');
      type('Accepted answer 1', 'backlog');
      fireEvent.click(screen.getByRole('button', { name: 'Add answer' }));
      type('Accepted answer 2', 'backlog');
      save();

      await expectRefused('This answer is already in the list.');
    });

    it('AC-005-US2-04 sends a valid fill-in-the-blank key with both rules and shows no message', async () => {
      renderNewQuestion();
      await chooseType('Fill in the blank');
      type('Prompt', 'The list of work for one sprint is the sprint ____.');
      type('Accepted answer 1', 'backlog');
      fireEvent.click(screen.getByRole('button', { name: 'Add answer' }));
      type('Accepted answer 2', 'Backlog list');
      expect(screen.getByRole('checkbox', { name: 'Match case' })).not.toBeChecked();
      expect(screen.getByRole('checkbox', { name: 'Ignore extra spaces' })).toBeChecked();
      save();

      await waitFor(() =>
        expect(http.post).toHaveBeenCalledWith('/question-banks/b1/questions', {
          questionType: 'fill_blank',
          prompt: 'The list of work for one sprint is the sprint ____.',
          acceptedAnswers: ['backlog', 'Backlog list'],
          caseSensitive: false,
          normalizeWhitespace: true,
        }),
      );
      expect(screen.queryByText('This answer is already in the list.')).not.toBeInTheDocument();
    });
  });

  describe('multiple answers', () => {
    it('AC-005-US2-13 gives each option row a check box "Correct" and no radio button', async () => {
      renderNewQuestion();
      await chooseType('Multiple answers');

      expect(screen.getByRole('checkbox', { name: 'Option 1 is correct' })).toBeInTheDocument();
      expect(screen.getByRole('checkbox', { name: 'Option 2 is correct' })).toBeInTheDocument();
      expect(screen.queryByRole('radio')).not.toBeInTheDocument();
      expect(
        screen.getByText(
          'Tick every correct option. A student gets the mark only by ticking exactly these.',
        ),
      ).toBeInTheDocument();
    });

    it('AC-005-US2-13 refuses a key without a ticked option without sending a request', async () => {
      renderNewQuestion();
      await chooseType('Multiple answers');
      type('Prompt', 'Which of these are Scrum events?');
      type('Option 1', 'Sprint planning');
      type('Option 2', 'Code freeze');
      save();

      await expectRefused('Mark at least one option as correct.');
    });

    it('AC-005-US2-13 offers no sixth option', async () => {
      renderNewQuestion();
      await chooseType('Multiple answers');
      const add = screen.getByRole('button', { name: 'Add option' });
      fireEvent.click(add);
      fireEvent.click(add);
      fireEvent.click(add);

      expect(screen.getByRole('textbox', { name: 'Option 5' })).toBeInTheDocument();
      expect(add).toBeDisabled();
    });

    it('AC-005-US2-12 sends several ticked options as correct', async () => {
      renderNewQuestion();
      await chooseType('Multiple answers');
      type('Prompt', 'Which of these are Scrum events?');
      type('Option 1', 'Sprint planning');
      type('Option 2', 'Daily Scrum');
      fireEvent.click(screen.getByRole('button', { name: 'Add option' }));
      type('Option 3', 'Code freeze');
      fireEvent.click(screen.getByRole('checkbox', { name: 'Option 1 is correct' }));
      fireEvent.click(screen.getByRole('checkbox', { name: 'Option 2 is correct' }));
      save();

      await waitFor(() =>
        expect(http.post).toHaveBeenCalledWith('/question-banks/b1/questions', {
          questionType: 'multiple_choice',
          prompt: 'Which of these are Scrum events?',
          options: [
            { content: 'Sprint planning', isCorrect: true },
            { content: 'Daily Scrum', isCorrect: true },
            { content: 'Code freeze', isCorrect: false },
          ],
        }),
      );
    });

    it('AC-005-US2-14 shows the type of a new version as fixed text, with the ticks of the newest version', async () => {
      vi.mocked(http.get).mockImplementation((path: string) => {
        if (path === '/questions/q7') {
          return Promise.resolve({
            data: {
              ...created,
              id: 'q7',
              questionType: 'multiple_choice',
              versions: [multipleVersion],
            },
          }) as never;
        }
        if (path === '/question-banks/b1') {
          return Promise.resolve({ data: bank }) as never;
        }
        return new Promise(() => undefined) as never;
      });
      renderEditQuestion();

      expect(await screen.findByText('Multiple answers')).toBeInTheDocument();
      expect(screen.queryByRole('combobox', { name: 'Type' })).not.toBeInTheDocument();
      expect(screen.getByRole('textbox', { name: 'Option 3' })).toHaveValue('Code freeze');
      expect(screen.getByRole('checkbox', { name: 'Option 1 is correct' })).toBeChecked();
      expect(screen.getByRole('checkbox', { name: 'Option 2 is correct' })).toBeChecked();
      expect(screen.getByRole('checkbox', { name: 'Option 3 is correct' })).not.toBeChecked();
    });
  });
});
