import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axios, { AxiosError, type AxiosAdapter, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { api, renewSession, restoreSession } from './api';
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

  it('signs out when the server refuses to renew the session', async () => {
    useAuthStore.getState().setAccessToken('stale');
    const refused = { status: 401 } as AxiosResponse;
    vi.spyOn(axios, 'post').mockRejectedValue(new AxiosError('401', undefined, undefined, null, refused));
    await expect(api.get('/jobs')).rejects.toBeInstanceOf(AxiosError);
    expect(useAuthStore.getState().accessToken).toBeNull();
  });

  it('keeps the session when the server is asleep or the network drops', async () => {
    useAuthStore.getState().setAccessToken('stale');
    vi.spyOn(axios, 'post').mockRejectedValue(new AxiosError('Network Error'));
    await expect(api.get('/jobs')).rejects.toBeInstanceOf(AxiosError);
    expect(useAuthStore.getState().accessToken).toBe('stale');
  });

  it('reuses the token another tab has just obtained', async () => {
    useAuthStore.getState().setAccessToken('fresh');
    const post = vi.spyOn(axios, 'post');
    expect(await renewSession('stale')).toBe('fresh');
    expect(post).not.toHaveBeenCalled();
  });
});

describe('restoreSession', () => {
  const refused = () => new AxiosError('401', undefined, undefined, null, { status: 401 } as AxiosResponse);
  beforeEach(() => {
    api.defaults.adapter = adapter([]);
    useAuthStore.getState().logout();
  });
  afterEach(() => vi.restoreAllMocks());

  it('signs the member back in from the refresh cookie', async () => {
    vi.spyOn(axios, 'post').mockResolvedValue({ data: { data: { accessToken: 'fresh' } } });
    expect(await restoreSession()).toBe('restored');
    expect(useAuthStore.getState().accessToken).toBe('fresh');
  });

  it('removes what is left of a session the server refuses', async () => {
    const post = vi.spyOn(axios, 'post').mockRejectedValueOnce(refused()).mockResolvedValueOnce({ data: {} });
    expect(await restoreSession()).toBe('ended');
    expect(post.mock.calls[1][0]).toContain('/auth/logout');
    expect(document.cookie).not.toContain('work_auth=1');
  });

  it('gives up without signing out when the server cannot be reached', async () => {
    const post = vi.spyOn(axios, 'post').mockRejectedValue(new AxiosError('Network Error'));
    expect(await restoreSession()).toBe('unreachable');
    expect(post).toHaveBeenCalledTimes(1);
  });
});
