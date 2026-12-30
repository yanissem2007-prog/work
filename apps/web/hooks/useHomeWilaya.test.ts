import { beforeEach, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { User } from '@work/types';
import { useAuthStore } from '@/stores/authStore';
import { useHomeWilaya } from './useHomeWilaya';

const user = (over: Partial<User>) => act(() => useAuthStore.getState().setUser(over as User));
beforeEach(() => act(() => useAuthStore.getState().logout()));

it('prefers the location, falls back on the plate, and stays silent otherwise', () => {
  const { result } = renderHook(() => useHomeWilaya());
  expect(result.current).toBeNull();
  user({ plate: { serial: 1, series: '126', wilaya: '19' } });
  expect(result.current).toBe('19');
  user({ location: 'Oran', plate: { serial: 1, series: '126', wilaya: '19' } });
  expect(result.current).toBe('31');
});
