import { useEffect, useState } from 'react';

export const LOW_TIME_THRESHOLD_MS = 5 * 60_000;

export interface CountdownState {
  remainingMs: number;
  formatted: string;
  isLowTime: boolean;
  isExpired: boolean;
}

export interface CountdownOptions {
  /** Monotonic clock source; defaults to `performance.now()`. Never uses `Date.now()`. */
  getMonotonicNow?: () => number;
  /** Tick interval in milliseconds; defaults to 250 ms. */
  tickMs?: number;
}

/**
 * Formats a remaining duration in milliseconds as `mm:ss` or `h:mm:ss` (plan D9).
 * Uses Math.ceil so `00:01` stays visible until the final millisecond elapses.
 */
export function formatCountdown(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

/**
 * Computes remaining milliseconds strictly from server timestamps plus monotonic time elapsed
 * since arrival. Changing the device wall clock (`Date.now()`) has zero effect (BR5, FR-021).
 */
export function computeRemainingMs(
  deadlineMs: number,
  serverNowMs: number,
  arrivedAtMonotonicMs: number,
  currentMonotonicMs: number,
): number {
  const elapsed = Math.max(0, currentMonotonicMs - arrivedAtMonotonicMs);
  return Math.max(0, deadlineMs - (serverNowMs + elapsed));
}

const defaultMonotonicNow = (): number => performance.now();

export function useCountdown(
  deadlineAt: string | null | undefined,
  serverNow: string | null | undefined,
  options?: CountdownOptions,
): CountdownState {
  const getNow = options?.getMonotonicNow ?? defaultMonotonicNow;
  const tickMs = options?.tickMs ?? 250;

  const deadlineMs = deadlineAt ? Date.parse(deadlineAt) : NaN;
  const serverNowMs = serverNow ? Date.parse(serverNow) : NaN;
  const valid = Number.isFinite(deadlineMs) && Number.isFinite(serverNowMs);

  const [anchor, setAnchor] = useState<{
    deadlineAt: string | null | undefined;
    serverNow: string | null | undefined;
    arrivedAt: number;
  }>(() => ({
    deadlineAt,
    serverNow,
    arrivedAt: getNow(),
  }));

  let arrivedAt = anchor.arrivedAt;
  if (anchor.deadlineAt !== deadlineAt || anchor.serverNow !== serverNow) {
    arrivedAt = getNow();
    setAnchor({ deadlineAt, serverNow, arrivedAt });
  }

  const [monotonicNow, setMonotonicNow] = useState<number>(() => getNow());

  useEffect(() => {
    if (!valid) return;
    setMonotonicNow(getNow());
    const id = setInterval(() => {
      setMonotonicNow(getNow());
    }, tickMs);
    return () => clearInterval(id);
  }, [valid, deadlineAt, serverNow, tickMs, getNow]);

  const remainingMs = valid
    ? computeRemainingMs(deadlineMs, serverNowMs, arrivedAt, Math.max(monotonicNow, arrivedAt))
    : 0;

  return {
    remainingMs,
    formatted: formatCountdown(remainingMs),
    isLowTime: valid && remainingMs > 0 && remainingMs <= LOW_TIME_THRESHOLD_MS,
    isExpired: valid && remainingMs <= 0,
  };
}
