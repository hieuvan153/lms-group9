import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, MemoryRouter, Route, RouterProvider, Routes } from 'react-router-dom';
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
const mockedSaveResponseRequest = vi.mocked(api.saveResponseRequest);

function makeAttemptView(overrides: Partial<api.AttemptView> = {}): api.AttemptView {
  return {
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
    ...overrides,
  };
}

function renderAttemptRoute(attemptId = 'att-1') {
  const testQueryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const Wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <QueryClientProvider client={testQueryClient}>
      <MemoryRouter initialEntries={[`/attempts/${attemptId}`]}>{children}</MemoryRouter>
    </QueryClientProvider>
  );
  return render(
    <Routes>
      <Route path="/attempts/:attemptId" element={<AttemptPage />} />
    </Routes>,
    { wrapper: Wrapper },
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
      expect(mutateAsync).toHaveBeenCalledWith({ attemptId: 'att-exp', automatic: true });
    });
  });

  it('AC-007-US3-01 the button "Submit" and the dialog submit without `automatic`', async () => {
    const mutateAsync = vi.fn().mockResolvedValue({});
    mockedUseSubmitAttempt.mockReturnValue({
      mutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof api.useSubmitAttempt>);
    mockedUseAttempt.mockReturnValue({
      data: makeAttemptView(),
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof api.useAttempt>);

    renderAttemptRoute('att-1');

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Submit attempt' }),
    );

    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
    const argument = mutateAsync.mock.calls[0][0] as { attemptId: string; automatic?: boolean };
    expect(argument.attemptId).toBe('att-1');
    expect(argument.automatic).toBeUndefined();
  });

  it('AC-010-US4-20 deadline_extended: the screen stays open with the new time, no error, no retry, and submits again at the new deadline', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const deadlineExtended = new ApiError(
        409,
        'deadline_extended',
        'The deadline of this attempt was extended. Keep working.',
      );
      const mutateAsync = vi
        .fn()
        .mockRejectedValueOnce(deadlineExtended)
        .mockResolvedValue({});
      mockedUseSubmitAttempt.mockReturnValue({
        mutateAsync,
        isPending: false,
      } as unknown as ReturnType<typeof api.useSubmitAttempt>);

      const expiredView = makeAttemptView({
        attempt: {
          id: 'att-1',
          attemptNo: 1,
          status: 'in_progress',
          startedAt: '2026-11-28T10:00:00.000Z',
          deadlineAt: '2026-11-28T10:10:00.000Z',
        },
        serverNow: '2026-11-28T10:10:00.000Z', // the old deadline has been reached
      });
      // A time extension of ten minutes was recorded after the screen last read the attempt.
      const extendedView = makeAttemptView({
        attempt: { ...expiredView.attempt, deadlineAt: '2026-11-28T10:20:00.000Z' },
        serverNow: '2026-11-28T10:10:00.000Z',
      });
      const refetch = vi.fn().mockImplementation(async () => {
        mockedUseAttempt.mockReturnValue({
          data: extendedView,
          isLoading: false,
          isError: false,
          error: null,
          refetch,
        } as unknown as ReturnType<typeof api.useAttempt>);
        return { data: extendedView };
      });
      mockedUseAttempt.mockReturnValue({
        data: expiredView,
        isLoading: false,
        isError: false,
        error: null,
        refetch,
      } as unknown as ReturnType<typeof api.useAttempt>);

      const { rerender } = renderAttemptRoute('att-1');

      // The timer sends the automatic submission; the answer 409 reads the attempt again.
      await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
      expect(mutateAsync).toHaveBeenNthCalledWith(1, { attemptId: 'att-1', automatic: true });
      await waitFor(() => expect(refetch).toHaveBeenCalled());
      rerender(
        <Routes>
          <Route path="/attempts/:attemptId" element={<AttemptPage />} />
        </Routes>,
      );

      // The screen stays open: the new time left, the answers unlocked, no error and no banner.
      await waitFor(() => expect(screen.getByRole('timer')).toHaveTextContent(/^(10:00|09:59)/));
      expect(screen.getByDisplayValue('opt-3')).toBeEnabled();
      expect(screen.getByRole('textbox')).toBeEnabled();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.queryByText(/Time is up/)).not.toBeInTheDocument();
      expect(screen.queryByText(/deadline of this attempt was extended/i)).not.toBeInTheDocument();

      // Nothing is retried after the old retry interval (5 seconds) has passed.
      await act(async () => {
        await vi.advanceTimersByTimeAsync(12_000);
      });
      expect(mutateAsync).toHaveBeenCalledTimes(1);

      // At the new deadline the automatic submission is sent again.
      await act(async () => {
        await vi.advanceTimersByTimeAsync(10 * 60_000);
      });
      await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(2));
      expect(mutateAsync).toHaveBeenNthCalledWith(2, { attemptId: 'att-1', automatic: true });
    } finally {
      vi.useRealTimers();
    }
  });

  it('AC-010-US4-20 deadline_extended: a failed re-read keeps the answers locked, keeps the old clock, and retries after the retry interval', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const mutateAsync = vi
        .fn()
        .mockRejectedValueOnce(
          new ApiError(409, 'deadline_extended', 'The deadline of this attempt was extended.'),
        )
        .mockResolvedValue({});
      mockedUseSubmitAttempt.mockReturnValue({
        mutateAsync,
        isPending: false,
      } as unknown as ReturnType<typeof api.useSubmitAttempt>);

      const expiredView = makeAttemptView({
        attempt: {
          id: 'att-1',
          attemptNo: 1,
          status: 'in_progress',
          startedAt: '2026-11-28T10:00:00.000Z',
          deadlineAt: '2026-11-28T10:10:00.000Z',
        },
        serverNow: '2026-11-28T10:10:00.000Z',
      });
      // TanStack's refetch() does not reject when the request fails: it resolves with the
      // data cached from the first read of the page (earlier serverNow) and isError true.
      const cachedView = makeAttemptView({
        attempt: expiredView.attempt,
        serverNow: '2026-11-28T10:00:00.000Z',
      });
      const refetch = vi
        .fn()
        .mockResolvedValue({ data: cachedView, isError: true, status: 'error' });
      mockedUseAttempt.mockReturnValue({
        data: expiredView,
        isLoading: false,
        isError: false,
        error: null,
        refetch,
      } as unknown as ReturnType<typeof api.useAttempt>);

      renderAttemptRoute('att-1');

      await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(refetch).toHaveBeenCalledTimes(1));

      // The old data must not be taken as a new clock: the answers stay locked, no resubmit yet.
      await act(async () => {
        await vi.advanceTimersByTimeAsync(2_000);
      });
      expect(mutateAsync).toHaveBeenCalledTimes(1);
      expect(screen.getByDisplayValue('opt-3')).toBeDisabled();
      expect(screen.getByRole('timer')).not.toHaveTextContent(/^(10:00|09:59)/);

      // After the retry interval the automatic submission is sent again (existing retry path).
      await act(async () => {
        await vi.advanceTimersByTimeAsync(4_000);
      });
      await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(2));
      expect(mutateAsync).toHaveBeenNthCalledWith(2, { attemptId: 'att-1', automatic: true });
    } finally {
      vi.useRealTimers();
    }
  });

  it('AC-007-US2-03 keeps the exam workspace mounted with local answers intact when a background refetch fails', async () => {
    const refetch = vi.fn();
    mockedSaveResponseRequest.mockRejectedValue(
      new ApiError(0, 'network_error', 'The server cannot be reached.'),
    );

    const view = makeAttemptView();
    mockedUseAttempt.mockReturnValue({
      data: view,
      isLoading: false,
      isError: false,
      error: null,
      refetch,
    } as unknown as ReturnType<typeof api.useAttempt>);

    const { rerender } = renderAttemptRoute('att-1');

    // Select an answer that fails to save so it stays marked Not saved
    fireEvent.click(screen.getByDisplayValue('opt-3'));
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('Not saved');
    });

    // Simulate a background refetch failure (data still present, isError true)
    mockedUseAttempt.mockReturnValue({
      data: view,
      isLoading: false,
      isError: true,
      error: new ApiError(503, 'unavailable', 'Service unavailable'),
      refetch,
    } as unknown as ReturnType<typeof api.useAttempt>);

    rerender(
      <Routes>
        <Route path="/attempts/:attemptId" element={<AttemptPage />} />
      </Routes>,
    );

    // Exam stays mounted, unsaved answer is preserved, and non-blocking banner appears
    expect(screen.queryByRole('heading', { name: 'Unable to load attempt' })).not.toBeInTheDocument();
    expect(screen.getByDisplayValue('opt-3')).toBeChecked();
    expect(screen.getByText(/Could not refresh attempt status/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('AC-007-US2-01 dispatches saves and shows Saved under React.StrictMode', async () => {
    mockedSaveResponseRequest.mockResolvedValue({
      itemId: 'item-z',
      applied: true,
      revision: 1,
      selectedOptionId: 'opt-3',
      textAnswer: null,
      selectedOptionIds: [],
      savedAt: '2026-11-28T10:06:00.000Z',
      deadlineAt: '2026-11-28T10:25:00.000Z',
      serverNow: '2026-11-28T10:06:00.000Z',
    });

    mockedUseAttempt.mockReturnValue({
      data: makeAttemptView(),
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof api.useAttempt>);

    renderWithProviders(
      <React.StrictMode>
        <Routes>
          <Route path="/attempts/:attemptId" element={<AttemptPage />} />
        </Routes>
      </React.StrictMode>,
      { route: '/attempts/att-1' },
    );

    fireEvent.click(screen.getByDisplayValue('opt-3'));

    await waitFor(() => {
      expect(mockedSaveResponseRequest).toHaveBeenCalledWith('att-1', 'item-z', {
        revision: 1,
        selectedOptionId: 'opt-3',
        textAnswer: null,
      });
    });

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/^Saved \d{2}:\d{2}:\d{2}$/);
    });
  });

  it('AC-007-US2-10 reconciles higher-revision server responses and updated deadline on refetch without overwriting locally unsaved answers', async () => {
    mockedSaveResponseRequest.mockRejectedValue(
      new ApiError(0, 'network_error', 'Offline'),
    );

    const initialView = makeAttemptView({
      responses: [
        {
          itemId: 'item-a',
          selectedOptionId: null,
          textAnswer: 'old answer',
          selectedOptionIds: [],
          revision: 1,
          savedAt: '2026-11-28T10:04:00.000Z',
        },
      ],
    });

    mockedUseAttempt.mockReturnValue({
      data: initialView,
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof api.useAttempt>);

    const { rerender } = renderAttemptRoute('att-1');

    // Make item-z locally unsaved
    fireEvent.click(screen.getByDisplayValue('opt-3'));
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('Not saved');
    });

    // Refetch returns a newer revision for both items and an extended deadline
    const updatedView = makeAttemptView({
      attempt: {
        ...initialView.attempt,
        deadlineAt: '2026-11-28T10:35:00.000Z',
      },
      serverNow: '2026-11-28T10:05:00.000Z',
      responses: [
        {
          itemId: 'item-z',
          selectedOptionId: 'opt-1',
          textAnswer: null,
          selectedOptionIds: [],
          revision: 5,
          savedAt: '2026-11-28T10:05:00.000Z',
        },
        {
          itemId: 'item-a',
          selectedOptionId: null,
          textAnswer: 'updated from other tab',
          selectedOptionIds: [],
          revision: 3,
          savedAt: '2026-11-28T10:05:00.000Z',
        },
      ],
    });

    mockedUseAttempt.mockReturnValue({
      data: updatedView,
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof api.useAttempt>);

    rerender(
      <Routes>
        <Route path="/attempts/:attemptId" element={<AttemptPage />} />
      </Routes>,
    );

    // Saved item-a adopts newer server answer; unsaved item-z keeps student's local choice; timer adopts 30:00
    expect(screen.getByRole('textbox')).toHaveValue('updated from other tab');
    expect(screen.getByDisplayValue('opt-3')).toBeChecked();
    expect(screen.getByRole('timer')).toHaveTextContent('30:00');
  });

  it('AC-007-US2-11 attaches beforeunload while a save is pending and removes it once saved', async () => {
    let resolveSave!: (r: api.SaveResult) => void;
    mockedSaveResponseRequest.mockImplementation(
      () => new Promise<api.SaveResult>((resolve) => { resolveSave = resolve; }),
    );

    mockedUseAttempt.mockReturnValue({
      data: makeAttemptView(),
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof api.useAttempt>);

    renderAttemptRoute('att-1');

    // Clean initial state -> beforeunload is not prevented
    const cleanEvent = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(cleanEvent);
    expect(cleanEvent.defaultPrevented).toBe(false);

    // Trigger an in-flight save -> beforeunload IS prevented
    fireEvent.click(screen.getByDisplayValue('opt-3'));
    const pendingEvent = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(pendingEvent);
    expect(pendingEvent.defaultPrevented).toBe(true);

    // Confirm the save -> beforeunload is no longer prevented
    resolveSave({
      itemId: 'item-z',
      applied: true,
      revision: 1,
      selectedOptionId: 'opt-3',
      textAnswer: null,
      selectedOptionIds: [],
      savedAt: '2026-11-28T10:06:00.000Z',
      deadlineAt: '2026-11-28T10:25:00.000Z',
      serverNow: '2026-11-28T10:06:00.000Z',
    });

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/^Saved /);
      const savedEvent = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(savedEvent);
      expect(savedEvent.defaultPrevented).toBe(false);
    });
  });

  it('AC-007-US2-04 AC-007-US2-13 reloads the attempt once when a save returns 409 attempt_assessment_cancelled', async () => {
    const refetch = vi.fn().mockResolvedValue(undefined);
    mockedSaveResponseRequest.mockRejectedValue(
      new ApiError(409, 'attempt_assessment_cancelled', 'This assessment was cancelled.'),
    );

    mockedUseAttempt.mockReturnValue({
      data: makeAttemptView(),
      isLoading: false,
      isError: false,
      error: null,
      refetch,
    } as unknown as ReturnType<typeof api.useAttempt>);

    renderAttemptRoute('att-1');

    fireEvent.click(screen.getByDisplayValue('opt-3'));

    await waitFor(() => {
      expect(refetch).toHaveBeenCalledTimes(1);
    });
  });

  it('AC-007-US2-11 blocks in-app navigation when answers are unsaved and allows staying or leaving', async () => {
    // jsdom's AbortSignal differs from Node undici's AbortSignal checked by new Request() inside React Router.
    const OriginalRequest = globalThis.Request;
    class CompatibleRequest extends OriginalRequest {
      constructor(input: RequestInfo | URL, init?: RequestInit) {
        if (init && 'signal' in init) {
          const rest: RequestInit = { ...init };
          delete rest.signal;
          super(input, rest);
        } else {
          super(input, init);
        }
      }
    }
    vi.stubGlobal('Request', CompatibleRequest);

    try {
      mockedSaveResponseRequest.mockImplementation(
        () => new Promise<api.SaveResult>(() => {}),
      );

      mockedUseAttempt.mockReturnValue({
        data: makeAttemptView(),
        isLoading: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
      } as unknown as ReturnType<typeof api.useAttempt>);

      const memoryRouter = createMemoryRouter(
        [
          { path: '/my-assessments', element: <div>Assessments list</div> },
          { path: '/attempts/:attemptId', element: <AttemptPage /> },
        ],
        { initialEntries: ['/my-assessments', '/attempts/att-1'], initialIndex: 1 },
      );

      const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
      });

      render(
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={memoryRouter} />
        </QueryClientProvider>,
      );

      // Start typing a fill-in answer (pending in 800 ms debounce)
      fireEvent.change(screen.getByRole('textbox'), { target: { value: 'draft' } });

      // Simulate browser Back navigation in the Data Router
      await act(async () => {
        await memoryRouter.navigate(-1);
      });

      const leaveDialog = screen.getByRole('alertdialog');
      expect(within(leaveDialog).getByText('Leave this exam?')).toBeInTheDocument();

      // Choosing "Stay on exam" keeps us on the attempt page
      fireEvent.click(within(leaveDialog).getByRole('button', { name: 'Stay on exam' }));
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
      expect(memoryRouter.state.location.pathname).toBe('/attempts/att-1');

      // Navigating back again and choosing "Leave anyway" completes the navigation
      await act(async () => {
        await memoryRouter.navigate(-1);
      });
      fireEvent.click(screen.getByRole('button', { name: 'Leave anyway' }));
      await waitFor(() => {
        expect(screen.getByText('Assessments list')).toBeInTheDocument();
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('AC-007-US3-01 keeps keyboard focus on the jumped question when clicking a chip in SubmitDialog', () => {
    mockedUseAttempt.mockReturnValue({
      data: makeAttemptView(),
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof api.useAttempt>);

    renderAttemptRoute('att-1');

    const headerSubmitBtn = screen.getByRole('button', { name: 'Submit' });
    headerSubmitBtn.focus();
    fireEvent.click(headerSubmitBtn);

    const dialog = screen.getByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Q2' }));

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(document.getElementById('q-2'));
  });
});
