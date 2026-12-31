import axios, { isAxiosError } from 'axios';
import { API_URL } from '@/lib/apiUrl';
import { useAuthStore } from '@/stores/authStore';

export const api = axios.create({
  baseURL: API_URL,
  withCredentials: true
});

api.interceptors.request.use((cfg) => {
  const token = useAuthStore.getState().accessToken;
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

let refreshing: Promise<string | null> | null = null;
api.interceptors.response.use(
  (r) => r,
  async (err) => {
    const original = err.config;
    if (err.response?.status === 401 && !original._retry && useAuthStore.getState().accessToken) {
      original._retry = true;
      refreshing ??= renewSession(sentToken(original)).finally(() => {
        refreshing = null;
      });
      const token = await refreshing;
      if (token) {
        original.headers.Authorization = `Bearer ${token}`;
        return api(original);
      }
    }
    return Promise.reject(err);
  }
);

const sentToken = (cfg: { headers?: { Authorization?: unknown } }) =>
  String(cfg.headers?.Authorization ?? '').replace('Bearer ', '');

/**
 * Exchanges the refresh cookie for a new access token. Each cookie works once,
 * so tabs take turns: whoever comes second finds the token the first one got.
 */
export async function renewSession(staleToken: string): Promise<string | null> {
  const run = async () => {
    await useAuthStore.persist.rehydrate();
    const current = useAuthStore.getState().accessToken;
    if (current && current !== staleToken) return current;
    return refresh();
  };
  return oneTabAtATime(run);
}

/** Safari before 15.4 has no Web Locks; there, a single tab is still covered by `refreshing`. */
async function oneTabAtATime<T>(run: () => Promise<T>): Promise<T> {
  return typeof navigator !== 'undefined' && navigator.locks
    ? await navigator.locks.request('work-session', run)
    : run();
}

/** A refusal, unlike a sleeping server or a dropped network, means the session is over. */
const isRefusal = (e: unknown) => isAxiosError(e) && (e.response?.status === 401 || e.response?.status === 403);

async function requestToken(): Promise<string> {
  const { data } = await axios.post(`${API_URL}/auth/refresh`, {}, { withCredentials: true });
  const token = data.data.accessToken as string;
  useAuthStore.getState().setAccessToken(token);
  return token;
}

/**
 * For a browser that has session cookies but no token, such as after its
 * storage was cleared. Either signs the member back in or removes what is left
 * of the session, so they are never stuck on empty pages.
 */
export async function restoreSession(): Promise<'restored' | 'ended' | 'unreachable'> {
  try {
    await oneTabAtATime(async () => {
      await useAuthStore.persist.rehydrate();
      if (!useAuthStore.getState().accessToken) await requestToken();
    });
    const { data } = await api.get('/auth/me');
    useAuthStore.getState().setUser(data.data);
    return 'restored';
  } catch (e) {
    if (!isRefusal(e)) return 'unreachable';
  }
  try {
    await axios.post(`${API_URL}/auth/logout`, {}, { withCredentials: true });
    useAuthStore.getState().logout();
    return 'ended';
  } catch {
    return 'unreachable';
  }
}

async function refresh(): Promise<string | null> {
  try {
    return await requestToken();
  } catch (e) {
    if (isRefusal(e)) useAuthStore.getState().logout();
    return null;
  }
}
