import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, type AxiosResponse } from 'axios';
import type { ReactNode } from 'react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import { useSaveJob } from './useSaveJob';
import { useStudio } from './useStudio';

const error = vi.fn();
const push = vi.fn();
vi.mock('sonner', () => ({ toast: { error: (m: string) => error(m) } }));
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key, useLocale: () => 'fr' }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }), usePathname: () => '/jobs/42' }));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);
const failure = (status: number) =>
  new AxiosError('failed', undefined, undefined, undefined, { status } as AxiosResponse);

beforeEach(() => {
  error.mockClear();
  push.mockClear();
  useAuthStore.setState({ accessToken: 'token' });
});

describe('useSaveJob', () => {
  it('keeps the state the API returns', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({ data: { data: { saved: true } } });
    const { result } = renderHook(() => useSaveJob('42'), { wrapper });
    await act(async () => result.current.toggle());
    expect(post).toHaveBeenCalledWith('/jobs/42/save');
    expect(result.current.saved).toBe(true);
  });

  it('puts the bookmark back when saving fails', async () => {
    vi.spyOn(api, 'post').mockRejectedValue(failure(500));
    const { result } = renderHook(() => useSaveJob('42', true), { wrapper });
    await act(async () => result.current.toggle());
    expect(result.current.saved).toBe(true);
    expect(error).toHaveBeenCalledWith('actionFailed');
  });

  it('sends visitors to sign in, then back to the job', async () => {
    useAuthStore.setState({ accessToken: null });
    const { result } = renderHook(() => useSaveJob('42'), { wrapper });
    await act(async () => result.current.toggle());
    expect(push).toHaveBeenCalledWith('/login?next=%2Fjobs%2F42');
  });
});

describe('useStudio', () => {
  it('asks in the reader’s language', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({ data: { data: { letter: 'Bonjour' } } });
    const { result } = renderHook(() => useStudio<{ jobId: string }, { letter: string }>('cover-letter'), { wrapper });
    await act(async () => {
      expect(await result.current.mutateAsync({ jobId: '42' })).toEqual({ letter: 'Bonjour' });
    });
    expect(post).toHaveBeenCalledWith('/ai/studio/cover-letter', { jobId: '42', language: 'fr' });
  });

  it.each([
    [503, 'unavailable'],
    [429, 'tooMany'],
    [502, 'failed']
  ])('explains a %i', async (status, message) => {
    vi.spyOn(api, 'post').mockRejectedValue(failure(status));
    const { result } = renderHook(() => useStudio('cv-analysis'), { wrapper });
    act(() => result.current.mutate({}));
    await waitFor(() => expect(error).toHaveBeenCalledWith(message));
  });
});
