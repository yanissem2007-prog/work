import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useAuth } from './useAuth';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import type { User } from '@work/types';

const replace = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }));

const recruiter = { _id: 'u1', name: 'Yanis Berrouba', handle: 'yanis', role: 'recruiter' } as unknown as User;

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

describe('useAuth', () => {
  beforeEach(async () => {
    replace.mockReset();
    useAuthStore.getState().logout();
    await useAuthStore.persist.rehydrate();
  });

  it('sends signed-out visitors of a protected page to login', async () => {
    renderHook(() => useAuth({ required: true }), { wrapper });
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/login'));
  });

  it('keeps a signed-in user on the page and refreshes their profile', async () => {
    useAuthStore.getState().setAccessToken('tok');
    vi.spyOn(api, 'get').mockResolvedValue({ data: { data: recruiter } });

    const { result } = renderHook(() => useAuth({ required: true, roles: ['recruiter'] }), { wrapper });

    await waitFor(() => expect(result.current.user).toEqual(recruiter));
    expect(replace).not.toHaveBeenCalled();
    expect(useAuthStore.getState().user).toEqual(recruiter);
  });

  it('sends users without the required role to the feed', async () => {
    useAuthStore.getState().setAccessToken('tok');
    useAuthStore.getState().setUser({ ...recruiter, role: 'student' } as User);
    vi.spyOn(api, 'get').mockResolvedValue({ data: { data: { ...recruiter, role: 'student' } } });

    renderHook(() => useAuth({ required: true, roles: ['recruiter'] }), { wrapper });

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/feed'));
  });

  it('does nothing on public pages', async () => {
    renderHook(() => useAuth(), { wrapper });
    await new Promise((r) => setTimeout(r, 20));
    expect(replace).not.toHaveBeenCalled();
  });
});
