import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SLOW_AFTER_MS, useServerStore } from './serverStore';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());
const waking = () => useServerStore.getState().waking;

it('stays quiet for fast requests', () => {
  const done = useServerStore.getState().track();
  vi.advanceTimersByTime(SLOW_AFTER_MS - 1);
  done();
  vi.advanceTimersByTime(SLOW_AFTER_MS);
  expect(waking()).toBe(false);
});

it('reports a sleeping server until every slow request is back', () => {
  const a = useServerStore.getState().track();
  const b = useServerStore.getState().track();
  vi.advanceTimersByTime(SLOW_AFTER_MS);
  expect(waking()).toBe(true);
  a();
  a();
  expect(waking()).toBe(true);
  b();
  expect(waking()).toBe(false);
});
