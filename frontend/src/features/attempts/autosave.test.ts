import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../shared/api/errors';
import type { SaveResponsePayload, SaveResult } from './api';
import { SaveQueue, type SaveTransport } from './autosave';

function makeResult(overrides: Partial<SaveResult> = {}): SaveResult {
  return {
    itemId: 'item-1',
    applied: true,
    revision: 1,
    selectedOptionId: 'opt-a',
    textAnswer: null,
    savedAt: '2026-11-28T10:05:00.000Z',
    deadlineAt: '2026-11-28T10:30:00.000Z',
    serverNow: '2026-11-28T10:05:00.000Z',
    ...overrides,
  };
}

async function flushPromises(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

describe('SaveQueue', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('AC-007-US2-01 transitions saving to saved on 200 applied: true and reports server clock', async () => {
    let resolveSave!: (r: SaveResult) => void;
    const transport = vi.fn<SaveTransport>(
      () => new Promise<SaveResult>((resolve) => { resolveSave = resolve; }),
    );
    const onServerClock = vi.fn();

    const queue = new SaveQueue({ transport, onServerClock });
    queue.change('item-1', { selectedOptionId: 'opt-a', textAnswer: null });

    expect(queue.statusOf('item-1')).toBe('saving');
    expect(queue.overallStatus()).toBe('saving');

    resolveSave(makeResult({ applied: true, revision: 1, selectedOptionId: 'opt-a' }));
    await flushPromises();

    expect(queue.statusOf('item-1')).toBe('saved');
    expect(queue.overallStatus()).toBe('saved');
    expect(onServerClock).toHaveBeenCalledWith(
      '2026-11-28T10:30:00.000Z',
      '2026-11-28T10:05:00.000Z',
    );
  });

  it('AC-007-US2-06 confirms saved when 200 applied: false returns the same revision and same answer', async () => {
    const transport = vi.fn<SaveTransport>().mockResolvedValue(
      makeResult({ applied: false, revision: 1, selectedOptionId: 'opt-a' }),
    );
    const queue = new SaveQueue({ transport });

    queue.change('item-1', { selectedOptionId: 'opt-a', textAnswer: null });
    await flushPromises();

    expect(transport).toHaveBeenCalledTimes(1);
    expect(queue.statusOf('item-1')).toBe('saved');
  });

  it('AC-007-US2-10 resends local change with returned revision + 1 when server holds another answer', async () => {
    const transport = vi
      .fn<SaveTransport>()
      .mockResolvedValueOnce(
        makeResult({ applied: false, revision: 4, selectedOptionId: 'opt-other' }),
      )
      .mockResolvedValueOnce(
        makeResult({ applied: true, revision: 5, selectedOptionId: 'opt-a' }),
      );

    const queue = new SaveQueue({ transport });
    queue.change('item-1', { selectedOptionId: 'opt-a', textAnswer: null });
    await flushPromises();

    expect(transport).toHaveBeenCalledTimes(2);
    expect(transport.mock.calls[0][1]).toMatchObject({ revision: 1, selectedOptionId: 'opt-a' });
    expect(transport.mock.calls[1][1]).toMatchObject({ revision: 5, selectedOptionId: 'opt-a' });
    expect(queue.statusOf('item-1')).toBe('saved');
  });

  it('AC-007-US2-04 stops retries and calls reload callback once on 409 responses_attempt_open', async () => {
    const transport = vi
      .fn<SaveTransport>()
      .mockRejectedValue(
        new ApiError(409, 'responses_attempt_open', 'This attempt is no longer open for answers.'),
      );
    const onAttemptClosed = vi.fn();

    const queue = new SaveQueue({ transport, onAttemptClosed });
    queue.change('item-1', { selectedOptionId: 'opt-a', textAnswer: null });
    await flushPromises();

    expect(queue.statusOf('item-1')).toBe('not_saved');
    expect(onAttemptClosed).toHaveBeenCalledTimes(1);
    expect(onAttemptClosed).toHaveBeenCalledWith(
      'responses_attempt_open',
      'This attempt is no longer open for answers.',
    );

    vi.advanceTimersByTime(60_000);
    await flushPromises();
    expect(transport).toHaveBeenCalledTimes(1);
  });

  it('AC-007-US2-13 stops retries and calls reload callback once on 409 attempt_assessment_cancelled', async () => {
    const transport = vi
      .fn<SaveTransport>()
      .mockRejectedValue(
        new ApiError(409, 'attempt_assessment_cancelled', 'This assessment was cancelled.'),
      );
    const onAttemptClosed = vi.fn();

    const queue = new SaveQueue({ transport, onAttemptClosed });
    queue.change('item-1', { selectedOptionId: 'opt-a', textAnswer: null });
    await flushPromises();

    expect(queue.statusOf('item-1')).toBe('not_saved');
    expect(onAttemptClosed).toHaveBeenCalledTimes(1);
    expect(onAttemptClosed).toHaveBeenCalledWith(
      'attempt_assessment_cancelled',
      'This assessment was cancelled.',
    );

    vi.advanceTimersByTime(60_000);
    await flushPromises();
    expect(transport).toHaveBeenCalledTimes(1);
  });

  it('AC-007-US2-03 retries network, 5xx, and 429 failures with the same revision after 1, 2, 4, 8, and 15 seconds and immediately on online', async () => {
    const transport = vi
      .fn<SaveTransport>()
      .mockRejectedValueOnce(new ApiError(0, 'network_error', 'Offline'))
      .mockRejectedValueOnce(new ApiError(503, 'unavailable', 'Unavailable'))
      .mockRejectedValueOnce(new ApiError(429, 'rate_limited', 'Too many requests'))
      .mockRejectedValueOnce(new ApiError(500, 'internal', 'Error'))
      .mockRejectedValueOnce(new ApiError(500, 'internal', 'Error'))
      .mockRejectedValueOnce(new ApiError(500, 'internal', 'Error'))
      .mockResolvedValueOnce(makeResult({ applied: true, revision: 1, selectedOptionId: 'opt-a' }));

    const queue = new SaveQueue({ transport });
    queue.change('item-1', { selectedOptionId: 'opt-a', textAnswer: null });
    await flushPromises();

    expect(queue.statusOf('item-1')).toBe('not_saved');
    expect(queue.overallStatusInfo().retrying).toBe(true);
    expect(transport).toHaveBeenCalledTimes(1);

    // 1 s backoff
    vi.advanceTimersByTime(999);
    expect(transport).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    await flushPromises();
    expect(transport).toHaveBeenCalledTimes(2);

    // 2 s backoff
    vi.advanceTimersByTime(2000);
    await flushPromises();
    expect(transport).toHaveBeenCalledTimes(3);

    // 4 s backoff
    vi.advanceTimersByTime(4000);
    await flushPromises();
    expect(transport).toHaveBeenCalledTimes(4);

    // 8 s backoff
    vi.advanceTimersByTime(8000);
    await flushPromises();
    expect(transport).toHaveBeenCalledTimes(5);

    // 15 s backoff
    vi.advanceTimersByTime(15000);
    await flushPromises();
    expect(transport).toHaveBeenCalledTimes(6);

    // Browser comes back online -> retries immediately without waiting another 15 s
    queue.handleOnline();
    await flushPromises();
    expect(transport).toHaveBeenCalledTimes(7);
    expect(queue.statusOf('item-1')).toBe('saved');

    // Every retry kept revision 1
    for (const call of transport.mock.calls) {
      expect(call[1].revision).toBe(1);
    }
  });

  it('AC-007-US2-08 marks not_saved without retrying on non-retryable 4xx errors', async () => {
    const transport = vi
      .fn<SaveTransport>()
      .mockRejectedValue(
        new ApiError(400, 'validation_failed', 'Answer exceeds 1,000 characters.'),
      );

    const queue = new SaveQueue({ transport });
    queue.change('item-1', { selectedOptionId: null, textAnswer: 'abc' });
    await flushPromises();

    expect(queue.statusOf('item-1')).toBe('not_saved');
    expect(queue.overallStatusInfo().retrying).toBe(false);
    expect(queue.overallStatusInfo().errorMessage).toBe('Answer exceeds 1,000 characters.');

    vi.advanceTimersByTime(30_000);
    await flushPromises();
    expect(transport).toHaveBeenCalledTimes(1);
  });

  it('AC-007-US2-05 sends the newest value with the newest revision after an in-flight request completes', async () => {
    const pending: Array<{ payload: SaveResponsePayload; resolve: (r: SaveResult) => void }> = [];
    const transport = vi.fn<SaveTransport>(
      (_itemId, payload) =>
        new Promise<SaveResult>((resolve) => {
          pending.push({ payload, resolve });
        }),
    );

    const queue = new SaveQueue({ transport });
    queue.change('item-1', { selectedOptionId: 'opt-a', textAnswer: null });
    // Second and third rapid changes while first is still in flight
    queue.change('item-1', { selectedOptionId: 'opt-b', textAnswer: null });
    queue.change('item-1', { selectedOptionId: 'opt-c', textAnswer: null });

    expect(transport).toHaveBeenCalledTimes(1);
    expect(pending[0].payload).toMatchObject({ revision: 1, selectedOptionId: 'opt-a' });

    pending[0].resolve(makeResult({ applied: true, revision: 1, selectedOptionId: 'opt-a' }));
    await flushPromises();

    expect(transport).toHaveBeenCalledTimes(2);
    expect(pending[1].payload).toMatchObject({ revision: 3, selectedOptionId: 'opt-c' });
    expect(queue.statusOf('item-1')).toBe('saving');

    pending[1].resolve(makeResult({ applied: true, revision: 3, selectedOptionId: 'opt-c' }));
    await flushPromises();

    expect(queue.statusOf('item-1')).toBe('saved');
    expect(queue.getItemState('item-1')?.value.selectedOptionId).toBe('opt-c');
  });

  it('AC-007-US2-07 sends null option and null text when clearing a selection', async () => {
    const transport = vi.fn<SaveTransport>().mockResolvedValue(
      makeResult({ applied: true, revision: 1, selectedOptionId: null, textAnswer: null }),
    );
    const queue = new SaveQueue({ transport });

    queue.change('item-1', { selectedOptionId: null, textAnswer: null });
    await flushPromises();

    expect(transport).toHaveBeenCalledWith('item-1', {
      revision: 1,
      selectedOptionId: null,
      textAnswer: null,
    });
    expect(queue.statusOf('item-1')).toBe('saved');
  });

  it('AC-007-US2-01 prioritizes overallStatus as not_saved before saving before saved', async () => {
    const pendingQ2: Array<(r: SaveResult) => void> = [];
    const transport = vi.fn<SaveTransport>((itemId) => {
      if (itemId === 'q1') {
        return Promise.resolve(makeResult({ itemId: 'q1', applied: true, revision: 1 }));
      }
      if (itemId === 'q2') {
        return new Promise<SaveResult>((resolve) => { pendingQ2.push(resolve); });
      }
      return Promise.reject(new ApiError(0, 'network_error', 'Offline'));
    });

    const queue = new SaveQueue({ transport });
    queue.change('q1', { selectedOptionId: 'opt-a', textAnswer: null });
    await flushPromises();
    expect(queue.overallStatus()).toBe('saved');

    queue.change('q2', { selectedOptionId: 'opt-b', textAnswer: null });
    expect(queue.overallStatus()).toBe('saving');

    queue.change('q3', { selectedOptionId: 'opt-c', textAnswer: null });
    await flushPromises();
    expect(queue.overallStatus()).toBe('not_saved');

    queue.stop();
  });

  it('AC-007-US2-14 treats same multiple_choice option ids in a different order as already saved', async () => {
    const transport = vi.fn<SaveTransport>().mockResolvedValue(
      makeResult({
        applied: false,
        revision: 1,
        selectedOptionId: null,
        selectedOptionIds: ['opt-2', 'opt-1'],
      }),
    );

    const queue = new SaveQueue({ transport });
    queue.change('item-mc', { selectedOptionIds: ['opt-1', 'opt-2'] });
    await flushPromises();

    expect(transport).toHaveBeenCalledTimes(1);
    expect(queue.statusOf('item-mc')).toBe('saved');
  });

  it('AC-007-US2-14 resends local multiple_choice set with returned revision + 1 when server holds a different set', async () => {
    const transport = vi
      .fn<SaveTransport>()
      .mockResolvedValueOnce(
        makeResult({
          applied: false,
          revision: 3,
          selectedOptionId: null,
          selectedOptionIds: ['opt-1', 'opt-3'],
        }),
      )
      .mockResolvedValueOnce(
        makeResult({
          applied: true,
          revision: 4,
          selectedOptionId: null,
          selectedOptionIds: ['opt-1', 'opt-2'],
        }),
      );

    const queue = new SaveQueue({ transport });
    queue.change('item-mc', { selectedOptionIds: ['opt-1', 'opt-2'] });
    await flushPromises();

    expect(transport).toHaveBeenCalledTimes(2);
    expect(transport.mock.calls[1][1]).toEqual({
      revision: 4,
      selectedOptionIds: ['opt-1', 'opt-2'],
    });
    expect(queue.statusOf('item-mc')).toBe('saved');
  });

  it('AC-007-US2-10 resends single_choice when applied: false has a different selectedOptionId even if SaveResult includes selectedOptionIds: []', async () => {
    const transport = vi
      .fn<SaveTransport>()
      .mockResolvedValueOnce(
        makeResult({
          itemId: 'item-sc',
          applied: false,
          revision: 1,
          selectedOptionId: 'opt-other',
          textAnswer: null,
          selectedOptionIds: [],
        }),
      )
      .mockResolvedValueOnce(
        makeResult({
          itemId: 'item-sc',
          applied: true,
          revision: 2,
          selectedOptionId: 'opt-a',
          textAnswer: null,
          selectedOptionIds: [],
        }),
      );

    const queue = new SaveQueue({ transport });
    queue.init(
      [
        {
          itemId: 'item-sc',
          maxMark: 2,
          questionType: 'single_choice',
          prompt: 'Pick one',
          options: [
            { id: 'opt-a', content: 'A' },
            { id: 'opt-other', content: 'B' },
          ],
        },
      ],
      [],
    );

    queue.change('item-sc', { selectedOptionId: 'opt-a', textAnswer: null });
    await flushPromises();

    expect(transport).toHaveBeenCalledTimes(2);
    expect(transport.mock.calls[0][1]).toMatchObject({ revision: 1, selectedOptionId: 'opt-a' });
    expect(transport.mock.calls[1][1]).toMatchObject({ revision: 2, selectedOptionId: 'opt-a' });
    expect(queue.statusOf('item-sc')).toBe('saved');
  });

  it('AC-007-US2-07 sends null for a whitespace-only fill_blank answer so server and UI agree it is unanswered', async () => {
    const transport = vi.fn<SaveTransport>().mockResolvedValue(
      makeResult({
        itemId: 'item-fb',
        applied: true,
        revision: 1,
        selectedOptionId: null,
        textAnswer: null,
        selectedOptionIds: [],
      }),
    );

    const queue = new SaveQueue({ transport });
    queue.init(
      [
        {
          itemId: 'item-fb',
          maxMark: 2,
          questionType: 'fill_blank',
          prompt: 'Fill in',
          options: [],
        },
      ],
      [],
    );

    queue.change('item-fb', { selectedOptionId: null, textAnswer: '   ' });
    await flushPromises();

    expect(transport).toHaveBeenCalledWith('item-fb', {
      revision: 1,
      selectedOptionId: null,
      textAnswer: null,
    });
    expect(queue.statusOf('item-fb')).toBe('saved');
  });

  it('AC-007-US2-01 restarts saving via start() after a StrictMode stop() but stays closed after 409', async () => {
    const transport = vi
      .fn<SaveTransport>()
      .mockResolvedValueOnce(makeResult({ applied: true, revision: 1, selectedOptionId: 'opt-a' }))
      .mockRejectedValueOnce(
        new ApiError(409, 'responses_attempt_open', 'This attempt is no longer open for answers.'),
      );

    const queue = new SaveQueue({ transport });
    // Simulate StrictMode cleanup followed by remount start()
    queue.stop();
    queue.start();

    queue.change('item-1', { selectedOptionId: 'opt-a', textAnswer: null });
    await flushPromises();
    expect(transport).toHaveBeenCalledTimes(1);
    expect(queue.statusOf('item-1')).toBe('saved');

    // Now hit 409 closed -> start() must NOT reopen a closed attempt
    queue.change('item-1', { selectedOptionId: 'opt-b', textAnswer: null });
    await flushPromises();
    expect(transport).toHaveBeenCalledTimes(2);

    queue.start();
    queue.change('item-1', { selectedOptionId: 'opt-c', textAnswer: null });
    await flushPromises();
    expect(transport).toHaveBeenCalledTimes(2);
  });
});
