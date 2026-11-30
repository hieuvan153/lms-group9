import { useCallback, useEffect, useRef, useState } from 'react';
import {
  saveResponseRequest,
  type AnswerValue,
  type AttemptItem,
  type AttemptResponse,
  type SaveResult,
} from './api';
import {
  SaveQueue,
  type ItemSaveState,
  type OverallStatusInfo,
  type SaveTransport,
} from './autosave';

const FILL_BLANK_DEBOUNCE_MS = 800;

export interface UseAutosaveOptions {
  attemptId: string;
  items: readonly AttemptItem[];
  responses: readonly AttemptResponse[];
  transport?: SaveTransport;
  onServerClock?: (deadlineAt: string, serverNow: string) => void;
  onAttemptClosed?: (code: string, message: string) => void;
}

export interface UseAutosaveResult {
  states: Map<string, ItemSaveState>;
  overall: OverallStatusInfo;
  hasPendingWork: boolean;
  notSavedItemIds: string[];
  savingItemIds: string[];
  getNotSavedItemIds: () => string[];
  changeAnswer: (itemId: string, value: AnswerValue) => void;
  changeTextAnswer: (itemId: string, text: string) => void;
  flushTextAnswer: (itemId?: string) => void;
  reconcileFromServer: (responses: readonly AttemptResponse[]) => void;
  waitForInFlight: (maxMs?: number) => Promise<void>;
  stop: () => void;
}

/**
 * Binds `SaveQueue` to React state, handles 800 ms debounce + blur flush for fill-in-the-blank
 * answers, and retries immediately when the browser comes back online (plan D9).
 */
export function useAutosave({
  attemptId,
  items,
  responses,
  transport,
  onServerClock,
  onAttemptClosed,
}: UseAutosaveOptions): UseAutosaveResult {
  const onServerClockRef = useRef(onServerClock);
  onServerClockRef.current = onServerClock;
  const onAttemptClosedRef = useRef(onAttemptClosed);
  onAttemptClosedRef.current = onAttemptClosed;
  const transportRef = useRef(transport);
  transportRef.current = transport;

  const [, setVersion] = useState(0);
  const bump = useCallback(() => setVersion((v) => v + 1), []);

  const queueRef = useRef<SaveQueue | null>(null);
  const initializedAttemptRef = useRef<string | null>(null);
  const debounceTimersRef = useRef<
    Map<string, { handle: ReturnType<typeof setTimeout>; value: AnswerValue }>
  >(new Map());

  if (!queueRef.current || initializedAttemptRef.current !== attemptId) {
    queueRef.current?.stop();
    for (const pending of debounceTimersRef.current.values()) {
      clearTimeout(pending.handle);
    }
    debounceTimersRef.current.clear();

    const activeTransport: SaveTransport = (itemId, payload): Promise<SaveResult> => {
      if (transportRef.current) {
        return transportRef.current(itemId, payload);
      }
      return saveResponseRequest(attemptId, itemId, payload);
    };

    const queue = new SaveQueue({
      transport: activeTransport,
      onChange: bump,
      onServerClock: (deadlineAt, serverNow) => onServerClockRef.current?.(deadlineAt, serverNow),
      onAttemptClosed: (code, message) => onAttemptClosedRef.current?.(code, message),
    });
    queue.init(items, responses);
    queueRef.current = queue;
    initializedAttemptRef.current = attemptId;
  }

  useEffect(() => {
    const handleOnline = () => {
      queueRef.current?.handleOnline();
    };
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  useEffect(() => {
    queueRef.current?.start();
    const timers = debounceTimersRef.current;
    return () => {
      for (const pending of timers.values()) {
        clearTimeout(pending.handle);
      }
      timers.clear();
      queueRef.current?.stop();
    };
  }, [attemptId]);

  const flushTextAnswer = useCallback((itemId?: string) => {
    const queue = queueRef.current;
    if (!queue) return;

    if (itemId !== undefined) {
      const pending = debounceTimersRef.current.get(itemId);
      if (pending) {
        clearTimeout(pending.handle);
        debounceTimersRef.current.delete(itemId);
        queue.change(itemId, pending.value);
      }
      return;
    }

    for (const [id, pending] of Array.from(debounceTimersRef.current.entries())) {
      clearTimeout(pending.handle);
      debounceTimersRef.current.delete(id);
      queue.change(id, pending.value);
    }
  }, []);

  const changeAnswer = useCallback((itemId: string, value: AnswerValue) => {
    const pending = debounceTimersRef.current.get(itemId);
    if (pending) {
      clearTimeout(pending.handle);
      debounceTimersRef.current.delete(itemId);
    }
    queueRef.current?.change(itemId, value);
  }, []);

  const changeTextAnswer = useCallback((itemId: string, text: string) => {
    const queue = queueRef.current;
    if (!queue) return;
    const value: AnswerValue = {
      selectedOptionId: null,
      textAnswer: text.length > 0 ? text : null,
    };

    const prev = debounceTimersRef.current.get(itemId);
    if (prev) {
      clearTimeout(prev.handle);
    }

    // Immediately show "Saving…" so the UI never claims "Saved" for an unsent keystroke (FR-019).
    queue.markPending(itemId, value);

    const handle = setTimeout(() => {
      debounceTimersRef.current.delete(itemId);
      queue.change(itemId, value);
    }, FILL_BLANK_DEBOUNCE_MS);

    debounceTimersRef.current.set(itemId, { handle, value });
  }, []);

  const reconcileFromServer = useCallback((freshResponses: readonly AttemptResponse[]) => {
    queueRef.current?.reconcileFromServer(freshResponses);
  }, []);

  const waitForInFlight = useCallback(async (maxMs = 5000) => {
    flushTextAnswer();
    await queueRef.current?.waitForInFlight(maxMs);
  }, [flushTextAnswer]);

  const getNotSavedItemIds = useCallback(() => {
    return queueRef.current?.getNotSavedItemIds() ?? [];
  }, []);

  const stop = useCallback(() => {
    for (const pending of debounceTimersRef.current.values()) {
      clearTimeout(pending.handle);
    }
    debounceTimersRef.current.clear();
    queueRef.current?.stop();
  }, []);

  const queue = queueRef.current;
  return {
    states: queue.getSnapshot(),
    overall: queue.overallStatusInfo(),
    hasPendingWork: queue.hasPendingWork() || debounceTimersRef.current.size > 0,
    notSavedItemIds: queue.getNotSavedItemIds(),
    savingItemIds: queue.getSavingItemIds(),
    getNotSavedItemIds,
    changeAnswer,
    changeTextAnswer,
    flushTextAnswer,
    reconcileFromServer,
    waitForInFlight,
    stop,
  };
}
