import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatCountdown, useCountdown } from './useCountdown';

describe('useCountdown', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('AC-007-US1-14 computes remaining time from serverNow plus monotonic elapsed time and ignores Date.now() changes', () => {
    let monoMs = 10_000;
    const getMonotonicNow = () => monoMs;

    const serverNow = '2026-11-28T10:00:00.000Z';
    const deadlineAt = '2026-11-28T10:10:00.000Z'; // 10 minutes left

    const dateNowSpy = vi.spyOn(Date, 'now').mockReturnValue(Date.parse(serverNow));

    const { result } = renderHook(() =>
      useCountdown(deadlineAt, serverNow, { getMonotonicNow, tickMs: 250 }),
    );

    expect(result.current.remainingMs).toBe(600_000);
    expect(result.current.formatted).toBe('10:00');
    expect(result.current.isLowTime).toBe(false);
    expect(result.current.isExpired).toBe(false);

    // Move the device wall clock forward by 2 hours; countdown must remain unaffected.
    dateNowSpy.mockReturnValue(Date.parse(serverNow) + 2 * 3_600_000);
    monoMs += 5_000; // 5 real seconds elapsed

    act(() => {
      vi.advanceTimersByTime(250);
    });

    expect(result.current.remainingMs).toBe(595_000);
    expect(result.current.formatted).toBe('09:55');
    expect(result.current.isExpired).toBe(false);

    // Move the device wall clock backwards by 5 hours; countdown still follows monotonic time.
    dateNowSpy.mockReturnValue(Date.parse(serverNow) - 5 * 3_600_000);
    monoMs += 300_000; // 5 more minutes elapsed -> 4:55 left (<= 5 min low time)

    act(() => {
      vi.advanceTimersByTime(250);
    });

    expect(result.current.remainingMs).toBe(295_000);
    expect(result.current.formatted).toBe('04:55');
    expect(result.current.isLowTime).toBe(true);
    expect(result.current.isExpired).toBe(false);
  });

  it('AC-007-US1-14 adopts updated serverNow and deadlineAt immediately', () => {
    let monoMs = 5_000;
    const getMonotonicNow = () => monoMs;

    const { result, rerender } = renderHook(
      ({ deadlineAt, serverNow }) =>
        useCountdown(deadlineAt, serverNow, { getMonotonicNow, tickMs: 250 }),
      {
        initialProps: {
          serverNow: '2026-11-28T10:00:00.000Z',
          deadlineAt: '2026-11-28T10:20:00.000Z',
        },
      },
    );

    expect(result.current.formatted).toBe('20:00');

    monoMs += 30_000;
    // Server grants a 10-minute extension and sends a fresh serverNow.
    rerender({
      serverNow: '2026-11-28T10:00:30.000Z',
      deadlineAt: '2026-11-28T10:30:00.000Z',
    });

    expect(result.current.remainingMs).toBe(1_770_000);
    expect(result.current.formatted).toBe('29:30');
  });

  it('AC-007-US1-14 clamps at zero and formats hours as h:mm:ss', () => {
    let monoMs = 1_000;
    const getMonotonicNow = () => monoMs;

    expect(formatCountdown(3_665_000)).toBe('1:01:05');
    expect(formatCountdown(-5000)).toBe('00:00');

    const { result } = renderHook(() =>
      useCountdown('2026-11-28T10:00:10.000Z', '2026-11-28T10:00:00.000Z', {
        getMonotonicNow,
        tickMs: 250,
      }),
    );

    expect(result.current.formatted).toBe('00:10');

    monoMs += 25_000; // 15 seconds past deadline
    act(() => {
      vi.advanceTimersByTime(250);
    });

    expect(result.current.remainingMs).toBe(0);
    expect(result.current.formatted).toBe('00:00');
    expect(result.current.isExpired).toBe(true);
    expect(result.current.isLowTime).toBe(false);
  });
});
