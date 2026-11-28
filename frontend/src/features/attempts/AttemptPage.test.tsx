import { screen, waitFor } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../shared/api/errors';
import { renderWithProviders } from '../../test/render';
import * as api from './api';
import { AttemptPage } from './AttemptPage';

vi.mock('./api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./api')>();
  return {
    ...actual,
    useAttempt: vi.fn(),
    useSubmitAttempt: vi.fn(),
    saveResponseRequest: vi.fn(),
  };
});

const mockedUseAttempt = vi.mocked(api.useAttempt);
const mockedUseSubmitAttempt = vi.mocked(api.useSubmitAttempt);

function renderAttemptRoute(attemptId = 'att-1') {
  return renderWithProviders(
    <Routes>
      <Route path="/attempts/:attemptId" element={<AttemptPage />} />
    </Routes>,
    { route: `/attempts/${attemptId}` },
  );
}

describe('AttemptPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedUseSubmitAttempt.mockReturnValue({
      mutateAsync: vi.fn().mockResolvedValue({
        attempt: {
          id: 'att-1',
          attemptNo: 1,
          status: 'auto_submitted',
          startedAt: '2026-11-28T10:00:00.000Z',
          deadlineAt: '2026-11-28T10:15:00.000Z',
          finalizedAt: '2026-11-28T10:15:00.000Z',
        },
        serverNow: '2026-11-28T10:15:01.000Z',
        assessment: { id: 'asm-1', title: 'Quiz 1', status: 'published' },
        answeredCount: 0,
        itemCount: 2,
      }),
      isPending: false,
    } as unknown as ReturnType<typeof api.useSubmitAttempt>);
  });

  it('AC-007-US1-16 renders questions and options strictly in the order received numbered 1 to n', () => {
    const view: api.AttemptView = {
      attempt: {
        id: 'att-1',
        attemptNo: 1,
        status: 'in_progress',
        startedAt: '2026-11-28T10:00:00.000Z',
        deadlineAt: '2026-11-28T10:25:00.000Z',
      },
      serverNow: '2026-11-28T10:05:00.000Z',
      assessment: {
        id: 'asm-1',
        title: 'Software Process Quiz',
        instructions: 'Answer carefully.',
      },
      items: [
        {
          itemId: 'item-z',
          maxMark: 2,
          questionType: 'single_choice',
          prompt: 'Zebra question comes first',
          options: [
            { id: 'opt-3', content: 'Option Zulu' },
            { id: 'opt-1', content: 'Option Alpha' },
            { id: 'opt-2', content: 'Option Bravo' },
          ],
        },
        {
          itemId: 'item-a',
          maxMark: 3,
          questionType: 'fill_blank',
          prompt: 'Alpha question comes second',
          options: [],
        },
      ],
      responses: [],
    };

    mockedUseAttempt.mockReturnValue({
      data: view,
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof api.useAttempt>);

    renderAttemptRoute('att-1');

    const articles = screen.getAllByRole('article');
    expect(articles).toHaveLength(2);
    expect(articles[0]).toHaveAttribute('aria-label', 'Question 1');
    expect(articles[0]).toHaveTextContent('Zebra question comes first');
    expect(articles[1]).toHaveAttribute('aria-label', 'Question 2');
    expect(articles[1]).toHaveTextContent('Alpha question comes second');

    // Options inside Question 1 stay in exact server order (Zulu, Alpha, Bravo)
    const radios = screen.getAllByRole('radio');
    expect(radios.map((el) => el.getAttribute('value'))).toEqual(['opt-3', 'opt-1', 'opt-2']);
  });

  it('AC-007-US3-08 renders the confirmation and no questions for a finalized attempt', () => {
    const confirmation: api.AttemptConfirmation = {
      attempt: {
        id: 'att-done',
        attemptNo: 1,
        status: 'submitted',
        startedAt: '2026-11-28T10:00:00.000Z',
        deadlineAt: '2026-11-28T10:20:00.000Z',
        finalizedAt: '2026-11-28T10:12:00.000Z',
      },
      serverNow: '2026-11-28T10:12:05.000Z',
      assessment: {
        id: 'asm-1',
        title: 'Software Process Quiz',
        status: 'published',
      },
      answeredCount: 2,
      itemCount: 2,
    };

    mockedUseAttempt.mockReturnValue({
      data: confirmation,
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof api.useAttempt>);

    renderAttemptRoute('att-done');

    expect(screen.getByRole('heading', { name: 'Submitted' })).toBeInTheDocument();
    expect(screen.getByText('2 of 2 answered')).toBeInTheDocument();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });

  it('AC-007-US1-11 renders "Not allowed" when loading the attempt fails with 403', () => {
    mockedUseAttempt.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new ApiError(403, 'forbidden', 'Not allowed.'),
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof api.useAttempt>);

    renderAttemptRoute('att-other');

    expect(screen.getByRole('heading', { name: 'Not allowed' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to assessments' })).toBeInTheDocument();
  });

  it('AC-007-US3-03 disables inputs, displays the time-up banner, and submits automatically when time reaches zero', async () => {
    const mutateAsync = vi.fn().mockResolvedValue({
      attempt: {
        id: 'att-exp',
        attemptNo: 1,
        status: 'auto_submitted',
        startedAt: '2026-11-28T10:00:00.000Z',
        deadlineAt: '2026-11-28T10:10:00.000Z',
        finalizedAt: '2026-11-28T10:10:00.000Z',
      },
      serverNow: '2026-11-28T10:10:01.000Z',
      assessment: { id: 'asm-1', title: 'Expired Quiz', status: 'published' },
      answeredCount: 0,
      itemCount: 1,
    });
    mockedUseSubmitAttempt.mockReturnValue({
      mutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof api.useSubmitAttempt>);

    const expiredView: api.AttemptView = {
      attempt: {
        id: 'att-exp',
        attemptNo: 1,
        status: 'in_progress',
        startedAt: '2026-11-28T10:00:00.000Z',
        deadlineAt: '2026-11-28T10:10:00.000Z',
      },
      serverNow: '2026-11-28T10:10:00.000Z', // 0 ms remaining
      assessment: {
        id: 'asm-1',
        title: 'Expired Quiz',
        instructions: null,
      },
      items: [
        {
          itemId: 'item-1',
          maxMark: 1,
          questionType: 'fill_blank',
          prompt: 'Type something',
          options: [],
        },
      ],
      responses: [],
    };

    mockedUseAttempt.mockReturnValue({
      data: expiredView,
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof api.useAttempt>);

    renderAttemptRoute('att-exp');

    expect(
      screen.getByText('Time is up. Your saved answers are being submitted.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('textbox')).toBeDisabled();

    await waitFor(() => {
      expect(mutateAsync).toHaveBeenCalledWith('att-exp');
    });
  });
});
