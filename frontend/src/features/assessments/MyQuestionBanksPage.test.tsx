import { fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { http } from '../../shared/api/http';
import { renderWithProviders } from '../../test/render';
import type { QuestionBank } from './api';
import { MyQuestionBanksPage } from './MyQuestionBanksPage';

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

const course = { id: 'course-1', code: 'SE101', title: 'Software Engineering' };

const authorBank: QuestionBank = {
  id: 'b1',
  name: 'SE101 exam questions',
  description: 'Questions for the final exam',
  course,
  createdAt: '2026-11-20T03:00:00.000Z',
  myPermission: 'author',
};

const manageBank: QuestionBank = {
  id: 'b2',
  name: 'SE101 question bank',
  description: null,
  course,
  createdAt: '2026-11-19T03:00:00.000Z',
  myPermission: 'manage',
};

function answerBanks(banks: QuestionBank[]): void {
  vi.mocked(http.get).mockImplementation((path: string) => {
    if (path.startsWith('/question-banks?') && path.includes('mine=true')) {
      return Promise.resolve({
        data: banks,
        meta: { total: banks.length, page: 1, limit: 100 },
      }) as never;
    }
    return new Promise(() => undefined) as never;
  });
}

describe('MyQuestionBanksPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('AC-005-US1-03 lists each bank with my permission', async () => {
    answerBanks([authorBank, manageBank]);
    renderWithProviders(<MyQuestionBanksPage />);

    const authorRow = (await screen.findByText('SE101 exam questions')).closest('tr')!;
    expect(within(authorRow).getByText('Author')).toBeInTheDocument();
    expect(within(authorRow).getByText('SE101')).toBeInTheDocument();
    expect(within(authorRow).getByRole('link', { name: 'Open' })).toHaveAttribute(
      'href',
      '/question-banks/b1',
    );

    const manageRow = screen.getByText('SE101 question bank').closest('tr')!;
    expect(within(manageRow).getByText('Manage')).toBeInTheDocument();
  });

  it('AC-005-US1-04 tells a lecturer without a permission to ask an administrator', async () => {
    answerBanks([]);
    renderWithProviders(<MyQuestionBanksPage />);

    expect(
      await screen.findByText('You have no question bank yet. Ask an administrator for access.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('AC-005-US1-03 pages through my banks with "Next"', async () => {
    vi.mocked(http.get).mockImplementation((path: string) => {
      if (path.includes('mine=true')) {
        return Promise.resolve(
          path.includes('page=2')
            ? { data: [manageBank], meta: { total: 101, page: 2, limit: 100 } }
            : { data: [authorBank], meta: { total: 101, page: 1, limit: 100 } },
        ) as never;
      }
      return new Promise(() => undefined) as never;
    });
    renderWithProviders(<MyQuestionBanksPage />);

    await screen.findByText('SE101 exam questions');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    expect(await screen.findByText('SE101 question bank')).toBeInTheDocument();
    expect(screen.getByText('Showing 101–101 of 101 banks')).toBeInTheDocument();
  });
});
