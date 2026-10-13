import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axios, { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios';
import { api } from './api';
import { useAuthStore } from '@/stores/authStore';

/** Fake transport: answers 401 until the request carries `Bearer fresh`. */
function adapter(seen: string[]): AxiosAdapter {
  return async (config: InternalAxiosRequestConfig) => {
    const auth = String(config.headers.Authorization ?? '');
    seen.push(auth);
    if (auth !== 'Bearer fresh') {
      const res = { status: 401, statusText: 'Unauthorized', data: {}, headers: {}, config };
      throw new AxiosError('401', 'ERR_BAD_REQUEST', config, null, res);
    }
    return { status: 200, statusText: 'OK', data: { ok: true }, headers: {}, config };
  };
}

describe('api client', () => {
  let seen: string[];
  beforeEach(() => {
    seen = [];
    api.defaults.adapter = adapter(seen);
    useAuthStore.getState().logout();
  });
  afterEach(() => vi.restoreAllMocks());

  it('attaches the bearer token from the auth store', async () => {
    useAuthStore.getState().setAccessToken('fresh');
    await api.get('/jobs');
    expect(seen).toEqual(['Bearer fresh']);
  });

  it('refreshes once on 401 and replays the request with the new token', async () => {
    useAuthStore.getState().setAccessToken('stale');
    const post = vi.spyOn(axios, 'post').mockResolvedValue({ data: { data: { accessToken: 'fresh' } } });

    const res = await api.get('/jobs');

    expect(res.data).toEqual({ ok: true });
    expect(post).toHaveBeenCalledTimes(1);
    expect(seen).toEqual(['Bearer stale', 'Bearer fresh']);
    expect(useAuthStore.getState().accessToken).toBe('fresh');
  });

  it('logs out and rejects when the refresh fails', async () => {
    useAuthStore.getState().setAccessToken('stale');
    vi.spyOn(axios, 'post').mockRejectedValue(new Error('expired'));

    await expect(api.get('/jobs')).rejects.toBeInstanceOf(AxiosError);
    expect(useAuthStore.getState().accessToken).toBeNull();
  });
});
