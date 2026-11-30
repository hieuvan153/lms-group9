import { ApiError } from '../../shared/api/errors';
import {
  answerFromResponse,
  answersEqual,
  buildSavePayload,
  emptyAnswerFor,
  type AnswerValue,
  type AttemptItem,
  type AttemptResponse,
  type QuestionType,
  type SaveResponsePayload,
  type SaveResult,
} from './api';

export type ItemSaveStatus = 'idle' | 'saving' | 'saved' | 'not_saved';
export type OverallSaveStatus = 'idle' | 'saving' | 'saved' | 'not_saved';

export interface ItemSaveState {
  itemId: string;
  questionType: QuestionType;
  value: AnswerValue;
  revision: number;
  status: ItemSaveStatus;
  inFlight: boolean;
  dirty: boolean;
  savedAt: string | null;
  errorMessage: string | null;
  retrying: boolean;
}

export interface OverallStatusInfo {
  status: OverallSaveStatus;
  lastSavedAt: string | null;
  retrying: boolean;
  errorMessage: string | null;
}

export type SaveTransport = (itemId: string, payload: SaveResponsePayload) => Promise<SaveResult>;

export interface QueueTimers {
  setTimeout: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  clearTimeout: (handle: ReturnType<typeof setTimeout>) => void;
}

export interface SaveQueueOptions {
  transport: SaveTransport;
  timers?: QueueTimers;
  retryDelaysMs?: readonly number[];
  onChange?: () => void;
  onServerClock?: (deadlineAt: string, serverNow: string) => void;
  onAttemptClosed?: (code: string, message: string) => void;
}

/** Backoff schedule from plan D9: 1 s, 2 s, 4 s, 8 s, then every 15 s. */
export const DEFAULT_RETRY_DELAYS_MS: readonly number[] = [1000, 2000, 4000, 8000, 15000];

const CLOSED_ATTEMPT_CODES = new Set([
  'responses_attempt_open',
  'attempt_assessment_cancelled',
  'response_options_attempt_open',
]);

function defaultTimers(): QueueTimers {
  return {
    setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
    clearTimeout: (handle) => globalThis.clearTimeout(handle),
  };
}

function cloneAnswer(value: AnswerValue): AnswerValue {
  if (value.selectedOptionIds !== undefined) {
    return {
      selectedOptionId: null,
      textAnswer: null,
      selectedOptionIds: [...value.selectedOptionIds],
    };
  }
  return {
    selectedOptionId: value.selectedOptionId ?? null,
    textAnswer: value.textAnswer ?? null,
  };
}

function extractResultAnswer(questionType: QuestionType, result: SaveResult): AnswerValue {
  if (questionType === 'multiple_choice') {
    return {
      selectedOptionId: null,
      textAnswer: null,
      selectedOptionIds: [...(result.selectedOptionIds ?? [])],
    };
  }
  return {
    selectedOptionId: result.selectedOptionId ?? null,
    textAnswer: result.textAnswer ?? null,
  };
}

function inferQuestionType(value?: AnswerValue): QuestionType {
  if (value?.selectedOptionIds !== undefined) return 'multiple_choice';
  if (value?.textAnswer !== undefined && value?.textAnswer !== null) return 'fill_blank';
  return 'single_choice';
}

function isRetryableError(error: unknown): boolean {
  if (error instanceof ApiError) {
    return error.status === 0 || error.status === 429 || error.status >= 500;
  }
  return true;
}

/**
 * Pure per-question autosave queue implementing specs/007-exam-taking/plan.md (D9)
 * and contracts/api.md ("How the client must read the answers of a save").
 * Zero React or DOM dependencies so every state transition can be unit-tested deterministically.
 */
export class SaveQueue {
  private readonly transport: SaveTransport;
  private readonly timers: QueueTimers;
  private readonly retryDelaysMs: readonly number[];
  private readonly onChange?: () => void;
  private readonly onServerClock?: (deadlineAt: string, serverNow: string) => void;
  private readonly onAttemptClosed?: (code: string, message: string) => void;

  private readonly items = new Map<string, ItemSaveState>();
  private readonly retryAttempts = new Map<string, number>();
  private readonly retryHandles = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly inflightWaiters = new Set<() => void>();

  private lastSavedAt: string | null = null;
  private stopped = false;
  private closed = false;
  private closedNotified = false;

  constructor(options: SaveQueueOptions) {
    this.transport = options.transport;
    this.timers = options.timers ?? defaultTimers();
    this.retryDelaysMs = options.retryDelaysMs ?? DEFAULT_RETRY_DELAYS_MS;
    this.onChange = options.onChange;
    this.onServerClock = options.onServerClock;
    this.onAttemptClosed = options.onAttemptClosed;
  }

  /**
   * Seeds the queue from the server's AttemptView.
   * Existing responses start as `saved`; unanswered items start as `idle` (never `saved`).
   */
  init(attemptItems: readonly AttemptItem[], responses: readonly AttemptResponse[]): void {
    this.clearAllTimers();
    this.items.clear();
    this.retryAttempts.clear();
    this.stopped = false;
    this.closed = false;
    this.closedNotified = false;
    this.lastSavedAt = null;

    const responseByItem = new Map<string, AttemptResponse>();
    for (const r of responses) {
      responseByItem.set(r.itemId, r);
      if (r.savedAt && (!this.lastSavedAt || r.savedAt > this.lastSavedAt)) {
        this.lastSavedAt = r.savedAt;
      }
    }

    for (const item of attemptItems) {
      const existing = responseByItem.get(item.itemId);
      this.items.set(item.itemId, {
        itemId: item.itemId,
        questionType: item.questionType,
        value: answerFromResponse(item.questionType, existing),
        revision: existing?.revision ?? 0,
        status: existing ? 'saved' : 'idle',
        inFlight: false,
        dirty: false,
        savedAt: existing?.savedAt ?? null,
        errorMessage: null,
        retrying: false,
      });
    }

    this.notify();
  }

  /**
   * Reconciles fresh server responses after a window-focus refetch (plan D9 "Leaving and returning").
   * Replaces local value only when locally saved/idle and the server holds a higher revision.
   */
  reconcileFromServer(responses: readonly AttemptResponse[]): void {
    let changed = false;
    for (const response of responses) {
      const entry = this.items.get(response.itemId);
      if (!entry) continue;
      if (entry.status !== 'saved' && entry.status !== 'idle') continue;
      if (response.revision > entry.revision) {
        entry.value = answerFromResponse(entry.questionType, response);
        entry.revision = response.revision;
        entry.status = 'saved';
        entry.savedAt = response.savedAt;
        if (response.savedAt && (!this.lastSavedAt || response.savedAt > this.lastSavedAt)) {
          this.lastSavedAt = response.savedAt;
        }
        changed = true;
      }
    }
    if (changed) {
      this.notify();
    }
  }

  /**
   * Records a local change without dispatching yet (used for fill-in-the-blank typing so the UI
   * immediately shows "Saving…" before the 800 ms debounce fires, satisfying FR-019).
   */
  markPending(itemId: string, value: AnswerValue): void {
    if (this.stopped) return;
    const entry = this.ensureEntry(itemId, value);
    entry.value = cloneAnswer(value);
    entry.status = 'saving';
    entry.errorMessage = null;
    entry.retrying = false;
    this.clearRetryTimer(itemId);
    this.notify();
  }

  /**
   * Stores a new answer value, increments the revision, sets status to `saving`,
   * and sends immediately (or marks `dirty` if a request for this question is in flight).
   */
  change(itemId: string, value: AnswerValue): void {
    if (this.stopped) return;
    const entry = this.ensureEntry(itemId, value);
    entry.value = cloneAnswer(value);
    entry.revision += 1;
    entry.status = 'saving';
    entry.errorMessage = null;
    entry.retrying = false;
    this.retryAttempts.set(itemId, 0);
    this.clearRetryTimer(itemId);

    if (entry.inFlight) {
      entry.dirty = true;
      this.notify();
      return;
    }

    this.notify();
    void this.dispatch(entry);
  }

  /** Retries every item waiting in retryable `not_saved` state (e.g., on browser `online`). */
  handleOnline(): void {
    if (this.stopped) return;
    for (const entry of this.items.values()) {
      if (entry.status === 'not_saved' && entry.retrying && !entry.inFlight) {
        this.clearRetryTimer(entry.itemId);
        entry.status = 'saving';
        this.notify();
        void this.dispatch(entry);
      }
    }
  }

  /** Waits until no requests are currently in flight or `maxMs` elapses (plan D9 submit wait). */
  waitForInFlight(maxMs = 5000): Promise<void> {
    if (!this.hasInFlight()) {
      return Promise.resolve();
    }
    return new Promise<void>((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        this.inflightWaiters.delete(check);
        this.timers.clearTimeout(timer);
        resolve();
      };
      const check = () => {
        if (!this.hasInFlight()) {
          done();
        }
      };
      const timer = this.timers.setTimeout(done, maxMs);
      this.inflightWaiters.add(check);
    });
  }

  hasInFlight(): boolean {
    for (const entry of this.items.values()) {
      if (entry.inFlight || entry.dirty) return true;
    }
    return false;
  }

  hasPendingWork(): boolean {
    for (const entry of this.items.values()) {
      if (entry.status === 'saving' || entry.status === 'not_saved') return true;
    }
    return false;
  }

  statusOf(itemId: string): ItemSaveStatus {
    return this.items.get(itemId)?.status ?? 'idle';
  }

  getItemState(itemId: string): Readonly<ItemSaveState> | undefined {
    const entry = this.items.get(itemId);
    return entry ? { ...entry, value: cloneAnswer(entry.value) } : undefined;
  }

  getSnapshot(): Map<string, ItemSaveState> {
    const copy = new Map<string, ItemSaveState>();
    for (const [id, entry] of this.items.entries()) {
      copy.set(id, { ...entry, value: cloneAnswer(entry.value) });
    }
    return copy;
  }

  getNotSavedItemIds(): string[] {
    const ids: string[] = [];
    for (const entry of this.items.values()) {
      if (entry.status === 'not_saved') ids.push(entry.itemId);
    }
    return ids;
  }

  getSavingItemIds(): string[] {
    const ids: string[] = [];
    for (const entry of this.items.values()) {
      if (entry.status === 'saving') ids.push(entry.itemId);
    }
    return ids;
  }

  overallStatus(): OverallSaveStatus {
    let hasSaving = false;
    let hasSaved = Boolean(this.lastSavedAt);
    for (const entry of this.items.values()) {
      if (entry.status === 'not_saved') return 'not_saved';
      if (entry.status === 'saving') hasSaving = true;
      if (entry.status === 'saved') hasSaved = true;
    }
    if (hasSaving) return 'saving';
    return hasSaved ? 'saved' : 'idle';
  }

  overallStatusInfo(): OverallStatusInfo {
    const status = this.overallStatus();
    let retrying = false;
    let errorMessage: string | null = null;
    if (status === 'not_saved') {
      for (const entry of this.items.values()) {
        if (entry.status === 'not_saved') {
          if (entry.retrying) retrying = true;
          if (!errorMessage && entry.errorMessage) errorMessage = entry.errorMessage;
        }
      }
    }
    return {
      status,
      lastSavedAt: this.lastSavedAt,
      retrying,
      errorMessage,
    };
  }

  /** Re-enables saving after a StrictMode effect cleanup/remount unless permanently closed. */
  start(): void {
    if (this.closed) return;
    this.stopped = false;
  }

  /** Stops all pending retries and ignores subsequent late replies. */
  stop(): void {
    this.stopped = true;
    this.clearAllTimers();
    this.resolveInFlightWaiters();
  }

  private ensureEntry(itemId: string, value?: AnswerValue): ItemSaveState {
    let entry = this.items.get(itemId);
    if (!entry) {
      const inferredType = inferQuestionType(value);
      entry = {
        itemId,
        questionType: inferredType,
        value: emptyAnswerFor(inferredType),
        revision: 0,
        status: 'idle',
        inFlight: false,
        dirty: false,
        savedAt: null,
        errorMessage: null,
        retrying: false,
      };
      this.items.set(itemId, entry);
    }
    return entry;
  }

  private async dispatch(entry: ItemSaveState): Promise<void> {
    if (this.stopped) return;

    const sentValue = cloneAnswer(entry.value);
    const sentRevision = entry.revision;
    const payload = buildSavePayload(entry.questionType, sentValue, sentRevision);
    entry.inFlight = true;
    entry.dirty = false;

    try {
      const result = await this.transport(entry.itemId, payload);
      entry.inFlight = false;
      if (this.stopped) return;

      if (result.deadlineAt && result.serverNow) {
        this.onServerClock?.(result.deadlineAt, result.serverNow);
      }

      if (entry.dirty) {
        if (result.revision >= entry.revision) {
          entry.revision = result.revision + 1;
        }
        entry.status = 'saving';
        this.notify();
        void this.dispatch(entry);
        return;
      }

      if (result.applied) {
        this.markConfirmed(entry, result.savedAt);
        return;
      }

      const serverAnswer = extractResultAnswer(entry.questionType, result);
      if (result.revision === sentRevision && answersEqual(entry.questionType, serverAnswer, sentValue)) {
        // The same save had already arrived earlier (e.g., confirmation lost on retry).
        this.markConfirmed(entry, result.savedAt);
        return;
      }

      // Another tab or device wrote a different answer at an equal or higher revision:
      // the change the student just made here wins (contracts/api.md, plan D9).
      entry.revision = Math.max(entry.revision, result.revision) + 1;
      entry.status = 'saving';
      this.notify();
      void this.dispatch(entry);
    } catch (error) {
      entry.inFlight = false;
      if (this.stopped) return;

      if (error instanceof ApiError) {
        if (error.status === 409 && CLOSED_ATTEMPT_CODES.has(error.code)) {
          entry.status = 'not_saved';
          entry.retrying = false;
          entry.errorMessage = error.message;
          this.closed = true;
          this.stop();
          this.notify();
          if (!this.closedNotified) {
            this.closedNotified = true;
            this.onAttemptClosed?.(error.code, error.message);
          }
          return;
        }

        if (error.status === 401) {
          entry.status = 'not_saved';
          entry.retrying = false;
          entry.errorMessage = error.message;
          this.closed = true;
          this.stop();
          this.notify();
          return;
        }

        if (!isRetryableError(error)) {
          entry.status = 'not_saved';
          entry.retrying = false;
          entry.errorMessage = error.message;
          this.notify();
          this.resolveInFlightWaiters();
          return;
        }
      }

      // Network error, timeout, 5xx, or 429: keep answer, show "Not saved", retry with same revision.
      entry.status = 'not_saved';
      entry.retrying = true;
      entry.errorMessage = null;
      this.scheduleRetry(entry);
      this.notify();
      this.resolveInFlightWaiters();
    }
  }

  private markConfirmed(entry: ItemSaveState, savedAt: string): void {
    entry.status = 'saved';
    entry.savedAt = savedAt;
    entry.errorMessage = null;
    entry.retrying = false;
    this.retryAttempts.set(entry.itemId, 0);
    if (savedAt && (!this.lastSavedAt || savedAt > this.lastSavedAt)) {
      this.lastSavedAt = savedAt;
    }
    this.notify();
    this.resolveInFlightWaiters();
  }

  private scheduleRetry(entry: ItemSaveState): void {
    this.clearRetryTimer(entry.itemId);
    const attemptIndex = this.retryAttempts.get(entry.itemId) ?? 0;
    const delayMs =
      this.retryDelaysMs[Math.min(attemptIndex, this.retryDelaysMs.length - 1)] ?? 15000;
    this.retryAttempts.set(entry.itemId, attemptIndex + 1);

    const handle = this.timers.setTimeout(() => {
      this.retryHandles.delete(entry.itemId);
      if (this.stopped || entry.inFlight || entry.status !== 'not_saved') return;
      entry.status = 'saving';
      this.notify();
      void this.dispatch(entry);
    }, delayMs);

    this.retryHandles.set(entry.itemId, handle);
  }

  private clearRetryTimer(itemId: string): void {
    const handle = this.retryHandles.get(itemId);
    if (handle !== undefined) {
      this.timers.clearTimeout(handle);
      this.retryHandles.delete(itemId);
    }
  }

  private clearAllTimers(): void {
    for (const handle of this.retryHandles.values()) {
      this.timers.clearTimeout(handle);
    }
    this.retryHandles.clear();
  }

  private resolveInFlightWaiters(): void {
    for (const check of Array.from(this.inflightWaiters)) {
      check();
    }
  }

  private notify(): void {
    this.onChange?.();
  }
}
