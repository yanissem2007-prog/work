import axios, { isAxiosError } from 'axios';
import { API_URL } from '@/lib/apiUrl';
import { useAuthStore } from '@/stores/authStore';
import { useServerStore } from '@/stores/serverStore';

declare module 'axios' {
  interface InternalAxiosRequestConfig {
    /** Tells the server store this request is over. */
    settled?: () => void;
  }
}

export const api = axios.create({
  baseURL: API_URL,
  withCredentials: true
});

api.interceptors.request.use((cfg) => {
  const token = useAuthStore.getState().accessToken;
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  cfg.settled = useServerStore.getState().track();
  return cfg;
});

let refreshing: Promise<string | null> | null = null;
api.interceptors.response.use(
  (r) => {
    r.config.settled?.();
    return r;
  },
  async (err) => {
    err.config?.settled?.();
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
  // Safari before 15.4 has no Web Locks; a single tab is still covered above.
  return typeof navigator !== 'undefined' && navigator.locks
    ? await navigator.locks.request('work-session', run)
    : run();
}

async function refresh(): Promise<string | null> {
  try {
    const { data } = await axios.post(`${API_URL}/auth/refresh`, {}, { withCredentials: true });
    const token = data.data.accessToken as string;
    useAuthStore.getState().setAccessToken(token);
    return token;
  } catch (e) {
    // Only a refusal ends the session. A sleeping server or a dropped network
    // says nothing about it, and must not sign anyone out.
    if (isAxiosError(e) && (e.response?.status === 401 || e.response?.status === 403)) {
      useAuthStore.getState().logout();
    }
    return null;
  }
}
