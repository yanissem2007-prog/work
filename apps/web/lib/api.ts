import axios from 'axios';
import { useAuthStore } from '@/stores/authStore';
import { useServerStore } from '@/stores/serverStore';

declare module 'axios' {
  interface InternalAxiosRequestConfig {
    /** Tells the server store this request is over. */
    settled?: () => void;
  }
}

export const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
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
    if (err.response?.status === 401 && !original._retry) {
      original._retry = true;
      refreshing ??= refresh();
      const token = await refreshing;
      refreshing = null;
      if (token) {
        original.headers.Authorization = `Bearer ${token}`;
        return api(original);
      }
    }
    return Promise.reject(err);
  }
);

async function refresh(): Promise<string | null> {
  try {
    const { data } = await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/auth/refresh`, {}, { withCredentials: true });
    const token = data.data.accessToken as string;
    useAuthStore.getState().setAccessToken(token);
    return token;
  } catch {
    useAuthStore.getState().logout();
    return null;
  }
}
