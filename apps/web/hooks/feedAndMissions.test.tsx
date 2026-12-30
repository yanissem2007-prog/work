import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider, useMutation } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useInfiniteFeed } from './useInfiniteFeed';
import { useMissionTracker } from './useMissionTracker';
import { useOnboardingStore } from '@/stores/onboardingStore';
import { api } from '@/lib/api';

const success = vi.fn();
vi.mock('sonner', () => ({ toast: { success: (m: string) => success(m) } }));
vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, v?: Record<string, unknown>) => (v ? `${key}:${JSON.stringify(v)}` : key)
}));

function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
  return { wrapper };
}

describe('useInfiniteFeed', () => {
  it('pages through the feed with the cursor returned by the API', async () => {
    const get = vi
      .spyOn(api, 'get')
      .mockResolvedValueOnce({ data: { data: [{ _id: 'p1' }], meta: { cursor: 'c1' } } })
      .mockResolvedValueOnce({ data: { data: [{ _id: 'p2' }], meta: {} } });
    const { wrapper } = setup();
    const { result } = renderHook(() => useInfiniteFeed('following'), { wrapper });

    await waitFor(() => expect(result.current.data?.pages).toHaveLength(1));
    expect(result.current.hasNextPage).toBe(true);
    await act(() => result.current.fetchNextPage());

    await waitFor(() => expect(result.current.data?.pages).toHaveLength(2));
    expect(result.current.hasNextPage).toBe(false);
    expect(get).toHaveBeenLastCalledWith('/posts/feed', {
      params: { scope: 'following', topic: undefined, cursor: 'c1' }
    });
  });
});

describe('useMissionTracker', () => {
  beforeEach(() => {
    success.mockReset();
    useOnboardingStore.getState().start();
  });

  function runMutation(mutationKey: string[], meta?: Record<string, unknown>) {
    const { wrapper } = setup();
    const { result } = renderHook(
      () => {
        useMissionTracker();
        return useMutation({ mutationKey, meta, mutationFn: async () => 'ok' });
      },
      { wrapper }
    );
    return result;
  }

  it('unlocks a mission from the endpoint of a successful mutation', async () => {
    const m = runMutation(['/cv']);
    await act(() => m.current.mutateAsync());
    await waitFor(() => expect(useOnboardingStore.getState().missions.cv).toBe(true));
    expect(useOnboardingStore.getState().xp).toBe(25);
    expect(success).toHaveBeenCalledWith('unlocked:{"label":"cv","xp":25}');
  });

  it('prefers the mission declared in mutation meta', async () => {
    const m = runMutation(['custom'], { mission: 'aiInteract' });
    await act(() => m.current.mutateAsync());
    await waitFor(() => expect(useOnboardingStore.getState().missions.aiInteract).toBe(true));
  });

  it('ignores unrelated mutations and missions already done', async () => {
    useOnboardingStore.getState().completeMission('firstPost');
    const unrelated = runMutation(['/jobs/save']);
    await act(() => unrelated.current.mutateAsync());
    const repeat = runMutation(['/posts']);
    await act(() => repeat.current.mutateAsync());
    await new Promise((r) => setTimeout(r, 20));
    expect(success).not.toHaveBeenCalled();
  });
});
