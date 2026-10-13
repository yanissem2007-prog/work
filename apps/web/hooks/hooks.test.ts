import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useDebounce } from './useDebounce';
import { useCountdown } from './useCountdown';

describe('useDebounce', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('only publishes the latest value after the delay', () => {
    const { result, rerender } = renderHook(({ v }) => useDebounce(v, 200), { initialProps: { v: 'a' } });
    rerender({ v: 'al' });
    rerender({ v: 'alg' });
    expect(result.current).toBe('a');
    act(() => vi.advanceTimersByTime(200));
    expect(result.current).toBe('alg');
  });
});

describe('useCountdown', () => {
  const NOW = new Date('2026-10-13T10:00:00Z');
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  it('is past without a target', () => {
    const { result } = renderHook(() => useCountdown(undefined));
    expect(result.current.status).toBe('past');
  });

  it('splits the remaining time for an upcoming event', () => {
    const start = new Date(NOW.getTime() + 86_400_000 + 3_600_000 + 60_000 + 5_000);
    const { result } = renderHook(() => useCountdown(start));
    expect(result.current).toMatchObject({ status: 'upcoming', days: 1, hours: 1, minutes: 1, seconds: 5 });
  });

  it('counts down to the end while live, then becomes past', () => {
    const start = new Date(NOW.getTime() - 1000);
    const end = new Date(NOW.getTime() + 2000);
    const { result } = renderHook(() => useCountdown(start, end));
    expect(result.current.status).toBe('live');
    act(() => vi.advanceTimersByTime(3000));
    expect(result.current).toMatchObject({ status: 'past', totalMs: 0 });
  });
});
